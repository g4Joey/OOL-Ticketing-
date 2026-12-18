-- =============================================================================
-- 0002 — SECURE PLATFORM
-- -----------------------------------------------------------------------------
-- * Moves authentication to Supabase Auth (bcrypt, JWT sessions). The legacy
--   `profiles` table (plaintext passwords, world-readable) is quarantined as
--   `legacy_profiles` with the password column DROPPED.
-- * Replaces every permissive RLS policy with deny-by-default, role-aware rules.
-- * Orders / tickets are only ever written by server-side RPCs callable with the
--   service role after Paystack confirms payment. Inventory is held atomically.
-- * Ticket QR codes are HMAC-signed in the database; check-in is an RPC.
-- * Admin audit logs are written by triggers (clients cannot forge them).
--
-- Idempotent: safe to run more than once. Run in the Supabase SQL editor.
-- =============================================================================
begin;

create schema if not exists extensions;
create extension if not exists pgcrypto with schema extensions;

-- ─── 1. Close the doors ──────────────────────────────────────────────────────
do $$
declare r record;
begin
  for r in select policyname, tablename from pg_policies where schemaname = 'public' loop
    execute format('drop policy if exists %I on public.%I', r.policyname, r.tablename);
  end loop;
end $$;

revoke all on all tables in schema public from anon, authenticated;
revoke all on all sequences in schema public from anon, authenticated;
revoke execute on all functions in schema public from public, anon, authenticated;
alter default privileges in schema public revoke all on tables from anon, authenticated;
alter default privileges in schema public revoke all on sequences from anon, authenticated;
alter default privileges in schema public revoke execute on functions from public, anon, authenticated;

-- ─── 2. Quarantine legacy profiles (plaintext passwords) ─────────────────────
do $$
declare r record;
begin
  if exists (
    select 1 from information_schema.columns
    where table_schema = 'public' and table_name = 'profiles' and column_name = 'password_hash'
  ) then
    alter table public.profiles drop column password_hash;
    alter table public.profiles rename to legacy_profiles;
    for r in select indexname from pg_indexes
             where schemaname = 'public' and tablename = 'legacy_profiles' and indexname like 'profiles%' loop
      execute format('alter index public.%I rename to %I', r.indexname, 'legacy_' || r.indexname);
    end loop;
    comment on table public.legacy_profiles is
      'Pre-Supabase-Auth accounts. Passwords purged. Migrate with scripts/migrate-legacy-users.mjs, then drop.';
  end if;
end $$;

-- ─── 3. Private schema: secrets + internal helpers ───────────────────────────
create schema if not exists private;
revoke all on schema private from public, anon, authenticated;

create table if not exists private.app_secrets (
  name text primary key,
  value text not null
);
insert into private.app_secrets (name, value)
values ('ticket_signing', encode(extensions.gen_random_bytes(32), 'hex'))
on conflict (name) do nothing;

-- VP1.<uuid>.<version>.<base64url(hmac-sha256)[:22]> — byte-compatible with
-- src/lib/domain/ticket-code.ts so an offline scanner can verify too.
create or replace function private.ticket_code(p_id uuid, p_version int)
returns text language sql stable security definer set search_path = '' as $$
  select 'VP1.' || p_id::text || '.' || p_version::text || '.' ||
    left(rtrim(translate(encode(extensions.hmac(
      convert_to('VP1|' || p_id::text || '|' || p_version::text, 'UTF8'),
      convert_to(s.value, 'UTF8'), 'sha256'), 'base64'), '+/', '-_'), '='), 22)
  from private.app_secrets s where s.name = 'ticket_signing'
$$;

create or replace function private.parse_event_date(p text)
returns timestamptz language plpgsql immutable set search_path = '' as $$
declare d text; t text;
begin
  d := substring(p from '([A-Za-z]{3} +[0-9]{1,2},? +[0-9]{4})');
  if d is null then return null; end if;
  t := coalesce(substring(p from '([0-9]{1,2}:[0-9]{2} *[AaPp][Mm])'), '12:00 AM');
  -- Accra is GMT year-round, so wall-clock == UTC.
  return (to_timestamp(replace(d, ',', '') || ' ' || upper(t), 'Mon DD YYYY HH12:MI AM')::timestamp) at time zone 'UTC';
exception when others then
  return null;
end $$;

-- ─── 4. Profiles (keyed by auth.users) ───────────────────────────────────────
create table if not exists public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  email text not null unique,
  full_name text not null default '',
  phone text,
  avatar_url text,
  role text not null default 'attendee' check (role in ('attendee', 'organizer', 'admin', 'super_admin')),
  organization_name text,
  loyalty_points integer not null default 0 check (loyalty_points >= 0),
  status text not null default 'member' check (status in ('member', 'insider', 'vip')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
alter table public.profiles enable row level security;

create or replace function public.app_role()
returns text language sql stable security definer set search_path = '' as $$
  select role from public.profiles where id = auth.uid()
$$;
create or replace function public.is_staff()
returns boolean language sql stable security definer set search_path = '' as $$
  select coalesce(public.app_role() in ('organizer', 'admin', 'super_admin'), false)
$$;
create or replace function public.is_admin()
returns boolean language sql stable security definer set search_path = '' as $$
  select coalesce(public.app_role() in ('admin', 'super_admin'), false)
$$;
create or replace function public.is_super_admin()
returns boolean language sql stable security definer set search_path = '' as $$
  select coalesce(public.app_role() = 'super_admin', false)
$$;

-- New auth user -> profile. Only attendee/organizer can ever be self-assigned.
create or replace function private.handle_new_user()
returns trigger language plpgsql security definer set search_path = '' as $$
declare meta jsonb := coalesce(new.raw_user_meta_data, '{}'::jsonb);
begin
  insert into public.profiles (id, email, full_name, phone, role, organization_name)
  values (
    new.id,
    lower(new.email),
    left(coalesce(meta ->> 'full_name', ''), 100),
    left(meta ->> 'phone', 20),
    case when meta ->> 'account_type' = 'organizer' then 'organizer' else 'attendee' end,
    left(meta ->> 'org_name', 120)
  )
  on conflict (id) do nothing;
  return new;
end $$;
drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function private.handle_new_user();

create or replace function private.touch_updated_at()
returns trigger language plpgsql set search_path = '' as $$
begin new.updated_at := now(); return new; end $$;
drop trigger if exists profiles_touch on public.profiles;
create trigger profiles_touch before update on public.profiles
  for each row execute function private.touch_updated_at();

-- ─── 5. Events & tiers ───────────────────────────────────────────────────────
alter table public.events add column if not exists organizer_id uuid references auth.users (id) on delete set null;
alter table public.events add column if not exists starts_at timestamptz;
alter table public.events add column if not exists is_published boolean not null default true;
alter table public.events add column if not exists is_external_listing boolean not null default false;
alter table public.events add column if not exists organizer_name text;
update public.events set starts_at = private.parse_event_date(date_display) where starts_at is null;
create index if not exists events_starts_at_idx on public.events (starts_at);
create index if not exists events_organizer_idx on public.events (organizer_id);

do $$ begin
  alter table public.ticket_tiers add constraint ticket_tiers_available_nonneg check (available >= 0);
exception when duplicate_object then null; end $$;
do $$ begin
  alter table public.ticket_tiers add constraint ticket_tiers_price_nonneg check (price >= 0);
exception when duplicate_object then null; end $$;
create index if not exists ticket_tiers_event_idx on public.ticket_tiers (event_id);

create or replace function private.events_guard()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if tg_op = 'DELETE' then
    if exists (select 1 from public.orders o where o.event_id = old.id and o.status in ('paid', 'pending')) then
      raise exception 'event_has_orders' using hint = 'Unpublish the event instead of deleting it.';
    end if;
    return old;
  end if;

  new.updated_at := now();
  if new.starts_at is null then new.starts_at := private.parse_event_date(new.date_display); end if;
  if auth.uid() is null then return new; end if; -- service role / SQL editor

  if tg_op = 'INSERT' then
    if not public.is_admin() then
      new.organizer_id := auth.uid();
      new.is_published := false;          -- organizer events await admin review
      new.is_verified_seller := false;
    elsif new.organizer_id is null then
      new.organizer_id := auth.uid();
    end if;
  elsif not public.is_admin() then
    new.organizer_id := old.organizer_id;
    new.is_published := old.is_published;
    new.is_verified_seller := old.is_verified_seller;
  end if;
  return new;
end $$;
drop trigger if exists events_guard_ins_upd on public.events;
create trigger events_guard_ins_upd before insert or update on public.events
  for each row execute function private.events_guard();
drop trigger if exists events_guard_del on public.events;
create trigger events_guard_del before delete on public.events
  for each row execute function private.events_guard();

-- Tiers: `quantity` = capacity, `available` = remaining. Clients edit capacity;
-- remaining is derived and only the service role moves it during sales.
create or replace function private.tiers_guard()
returns trigger language plpgsql security definer set search_path = '' as $$
declare sold int;
begin
  if auth.uid() is null then return new; end if;
  if tg_op = 'INSERT' then
    new.available := new.quantity;
  else
    if new.quantity <> old.quantity then
      sold := old.quantity - old.available;
      if new.quantity < sold then
        raise exception 'capacity_below_sold' using detail = format('%s tickets already sold', sold);
      end if;
      new.available := new.quantity - sold;
    else
      new.available := old.available;
    end if;
  end if;
  return new;
end $$;
drop trigger if exists tiers_guard on public.ticket_tiers;
create trigger tiers_guard before insert or update on public.ticket_tiers
  for each row execute function private.tiers_guard();

-- ─── 6. Orders, tickets, resale ──────────────────────────────────────────────
alter table public.orders add column if not exists user_id uuid references auth.users (id) on delete set null;
alter table public.orders add column if not exists kind text not null default 'primary';
alter table public.orders add column if not exists items jsonb not null default '[]'::jsonb;
alter table public.orders add column if not exists resale_listing_id uuid;
alter table public.orders add column if not exists hold_expires_at timestamptz;
alter table public.orders add column if not exists paid_at timestamptz;
alter table public.orders add column if not exists updated_at timestamptz not null default now();
alter table public.orders alter column status set default 'pending';
alter table public.orders alter column payment_method drop not null;
alter table public.orders alter column phone_number drop not null;
alter table public.orders drop constraint if exists orders_status_check;
alter table public.orders add constraint orders_status_check
  check (status in ('pending', 'paid', 'failed', 'expired', 'cancelled', 'refunded', 'needs_refund'));
alter table public.orders drop constraint if exists orders_kind_check;
alter table public.orders add constraint orders_kind_check check (kind in ('primary', 'resale'));
create index if not exists orders_user_idx on public.orders (user_id, created_at desc);
create index if not exists orders_event_idx on public.orders (event_id);
create index if not exists orders_pending_idx on public.orders (hold_expires_at) where status = 'pending';

alter table public.tickets add column if not exists owner_id uuid references auth.users (id) on delete set null;
alter table public.tickets add column if not exists status text not null default 'valid';
alter table public.tickets add column if not exists transfer_version integer not null default 0;
alter table public.tickets add column if not exists face_value numeric(10, 2);
alter table public.tickets add column if not exists starts_at timestamptz;
alter table public.tickets add column if not exists checked_in_at timestamptz;
alter table public.tickets add column if not exists checked_in_by uuid references auth.users (id) on delete set null;
alter table public.tickets drop constraint if exists tickets_status_check;
alter table public.tickets add constraint tickets_status_check check (status in ('valid', 'listed', 'used', 'void'));
create index if not exists tickets_owner_idx on public.tickets (owner_id);
create index if not exists tickets_event_idx on public.tickets (event_id);

alter table public.resale_listings add column if not exists seller_id uuid references auth.users (id) on delete cascade;
alter table public.resale_listings add column if not exists buyer_id uuid references auth.users (id) on delete set null;
alter table public.resale_listings add column if not exists reviewed_by uuid references auth.users (id) on delete set null;
alter table public.resale_listings add column if not exists reviewed_at timestamptz;
alter table public.resale_listings add column if not exists sold_at timestamptz;
alter table public.resale_listings add column if not exists reserved_until timestamptz;
alter table public.resale_listings add column if not exists reserved_order_id uuid;
alter table public.resale_listings drop constraint if exists resale_listings_status_check;
alter table public.resale_listings add constraint resale_listings_status_check
  check (status in ('pending', 'approved', 'declined', 'sold', 'cancelled'));
drop index if exists resale_one_active_per_ticket;
create unique index resale_one_active_per_ticket on public.resale_listings (ticket_id)
  where status in ('pending', 'approved');

alter table public.admin_logs add column if not exists actor_id uuid references auth.users (id) on delete set null;
create index if not exists admin_logs_created_idx on public.admin_logs (created_at desc);

alter table public.orders enable row level security;
alter table public.tickets enable row level security;
alter table public.resale_listings enable row level security;
alter table public.admin_logs enable row level security;
alter table public.events enable row level security;
alter table public.ticket_tiers enable row level security;

-- Public marketplace: no seller email, seller shown as "Ama M.".
create or replace view public.marketplace_listings as
  select l.id, l.event_id, l.event_title, l.event_date, l.venue, l.tier_label,
         l.original_price, l.asking_price, l.currency, l.created_at,
         trim(split_part(l.seller_name, ' ', 1) || ' ' ||
              coalesce(nullif(left(split_part(l.seller_name, ' ', 2), 1), '') || '.', '')) as seller_display_name,
         t.starts_at
  from public.resale_listings l
  left join public.tickets t on t.id = l.ticket_id
  where l.status = 'approved'
    and (l.reserved_until is null or l.reserved_until < now())
    and (t.starts_at is null or t.starts_at > now());

-- ─── 7. Audit logging (trigger-written, tamper-resistant) ────────────────────
create or replace function private.audit()
returns trigger language plpgsql security definer set search_path = '' as $$
declare
  v_action text;
  v_details jsonb := '{}'::jsonb;
  v_ip text;
  v_row jsonb := to_jsonb(coalesce(new, old));
begin
  if auth.uid() is null then return coalesce(new, old); end if; -- system activity (sales, migrations)

  if tg_op = 'UPDATE' then
    select coalesce(jsonb_object_agg(n.key, jsonb_build_object('from', o.value, 'to', n.value)), '{}'::jsonb)
      into v_details
      from jsonb_each(to_jsonb(new)) n
      join jsonb_each(to_jsonb(old)) o using (key)
     where n.value is distinct from o.value and n.key not in ('updated_at', 'available');
    if v_details = '{}'::jsonb then return new; end if;
  else
    v_details := jsonb_build_object('title', coalesce(v_row ->> 'title', v_row ->> 'name', v_row ->> 'event_title'));
  end if;

  v_action := case tg_op when 'INSERT' then 'CREATE' when 'UPDATE' then 'UPDATE' else 'DELETE' end || '_' || tg_argv[0];
  if tg_op = 'UPDATE' and tg_argv[0] = 'RESALE' and v_details ? 'status' then
    v_action := 'RESALE_' || upper(v_row ->> 'status');
  elsif tg_op = 'UPDATE' and tg_argv[0] = 'EVENT' and v_details ? 'is_published' then
    v_action := case when (v_row ->> 'is_published')::boolean then 'PUBLISH_EVENT' else 'UNPUBLISH_EVENT' end;
  end if;

  begin
    v_ip := trim(split_part((nullif(current_setting('request.headers', true), '')::jsonb) ->> 'x-forwarded-for', ',', 1));
  exception when others then v_ip := null;
  end;

  insert into public.admin_logs (actor_id, admin_email, action, target_type, target_id, details, ip_address)
  values (
    auth.uid(),
    coalesce((select p.email from public.profiles p where p.id = auth.uid()), 'unknown'),
    v_action, tg_argv[0], v_row ->> 'id', v_details, nullif(v_ip, '')
  );
  return coalesce(new, old);
end $$;

drop trigger if exists audit_events on public.events;
create trigger audit_events after insert or update or delete on public.events
  for each row execute function private.audit('EVENT');
drop trigger if exists audit_tiers on public.ticket_tiers;
create trigger audit_tiers after insert or update or delete on public.ticket_tiers
  for each row execute function private.audit('TIER');
drop trigger if exists audit_resale on public.resale_listings;
create trigger audit_resale after update on public.resale_listings
  for each row when (old.status is distinct from new.status and new.status in ('approved', 'declined'))
  execute function private.audit('RESALE');

-- ─── 8. Checkout RPCs (service role only) ────────────────────────────────────
create or replace function private.release_hold(p_order public.orders)
returns void language plpgsql security definer set search_path = '' as $$
declare v_item jsonb;
begin
  if p_order.kind = 'resale' then
    update public.resale_listings
       set reserved_until = null, reserved_order_id = null
     where id = p_order.resale_listing_id and reserved_order_id = p_order.id;
  else
    for v_item in select value from jsonb_array_elements(p_order.items) loop
      update public.ticket_tiers
         set available = least(quantity, available + (v_item ->> 'quantity')::int)
       where id = v_item ->> 'tier_id';
    end loop;
  end if;
end $$;

create or replace function private.acquire_hold(p_order public.orders)
returns void language plpgsql security definer set search_path = '' as $$
declare v_item jsonb;
begin
  if p_order.kind = 'resale' then
    update public.resale_listings
       set reserved_until = now() + interval '15 minutes', reserved_order_id = p_order.id
     where id = p_order.resale_listing_id and status = 'approved'
       and (reserved_until is null or reserved_until < now() or reserved_order_id = p_order.id);
    if not found then raise exception 'listing_unavailable'; end if;
  else
    for v_item in select value from jsonb_array_elements(p_order.items) order by value ->> 'tier_id' loop
      update public.ticket_tiers
         set available = available - (v_item ->> 'quantity')::int
       where id = v_item ->> 'tier_id' and available >= (v_item ->> 'quantity')::int;
      if not found then raise exception 'sold_out:%', v_item ->> 'tier_id'; end if;
    end loop;
  end if;
end $$;

create or replace function public.release_expired_holds()
returns integer language plpgsql security definer set search_path = '' as $$
declare v_order public.orders; n int := 0;
begin
  for v_order in
    select * from public.orders
     where status = 'pending' and hold_expires_at < now()
     for update skip locked
  loop
    perform private.release_hold(v_order);
    update public.orders set status = 'expired', updated_at = now() where id = v_order.id;
    n := n + 1;
  end loop;
  return n;
end $$;

-- Prices come from the database, never from the client.
create or replace function public.create_order(
  p_user_id uuid, p_reference text, p_email text, p_phone text,
  p_event_id text, p_items jsonb, p_listing_id uuid default null
) returns public.orders language plpgsql security definer set search_path = '' as $$
declare
  v_order public.orders;
  v_event public.events;
  v_listing public.resale_listings;
  v_item jsonb;
  v_tier public.ticket_tiers;
  v_qty int;
  v_items jsonb := '[]'::jsonb;
  v_subtotal numeric(12, 2) := 0;
  v_count int := 0;
  v_fees numeric(12, 2);
  v_proc numeric(12, 2);
  v_summary text := '';
begin
  perform public.release_expired_holds();

  if p_listing_id is not null then
    select * into v_listing from public.resale_listings where id = p_listing_id for update;
    if not found or v_listing.status <> 'approved' then raise exception 'listing_unavailable'; end if;
    if v_listing.reserved_until is not null and v_listing.reserved_until > now() then raise exception 'listing_reserved'; end if;
    if v_listing.seller_id = p_user_id then raise exception 'own_listing'; end if;
    select * into v_event from public.events where id = v_listing.event_id;
    v_subtotal := v_listing.asking_price;
    v_count := 1;
    v_items := jsonb_build_array(jsonb_build_object(
      'ticket_id', v_listing.ticket_id, 'tier_label', v_listing.tier_label,
      'name', 'Resale ticket', 'quantity', 1, 'unit_price', v_listing.asking_price));
    v_summary := '1x ' || v_listing.tier_label || ' (resale)';
  else
    select * into v_event from public.events where id = p_event_id;
    if not found or not v_event.is_published then raise exception 'event_unavailable'; end if;
    if v_event.starts_at is not null and v_event.starts_at < now() then raise exception 'event_started'; end if;
    if jsonb_typeof(p_items) <> 'array' or jsonb_array_length(p_items) = 0 then raise exception 'empty_cart'; end if;

    -- Deterministic lock order prevents deadlocks between concurrent buyers.
    for v_item in select value from jsonb_array_elements(p_items) order by value ->> 'tier_id' loop
      v_qty := (v_item ->> 'quantity')::int;
      if v_qty is null or v_qty < 1 or v_qty > 10 then raise exception 'invalid_quantity'; end if;
      update public.ticket_tiers
         set available = available - v_qty
       where id = v_item ->> 'tier_id' and event_id = p_event_id and available >= v_qty
      returning * into v_tier;
      if not found then raise exception 'sold_out:%', v_item ->> 'tier_id'; end if;
      v_subtotal := v_subtotal + v_tier.price * v_qty;
      v_count := v_count + v_qty;
      v_items := v_items || jsonb_build_object(
        'tier_id', v_tier.id, 'tier_label', v_tier.tier_label, 'name', v_tier.name,
        'quantity', v_qty, 'unit_price', v_tier.price);
      v_summary := v_summary || case when v_summary = '' then '' else ', ' end || v_qty || 'x ' || v_tier.tier_label;
    end loop;
  end if;

  -- Mirrors src/lib/domain/pricing.ts (5% platform fee, ₵2.50 processing).
  v_fees := round(v_subtotal * 0.05, 2);
  v_proc := case when v_subtotal > 0 then 2.50 else 0 end;

  insert into public.orders (
    reference, user_id, kind, event_id, event_title, ticket_type, ticket_count,
    subtotal, fees, processing_fee, total, currency, receipt_email, phone_number,
    status, items, resale_listing_id, hold_expires_at
  ) values (
    p_reference, p_user_id, case when p_listing_id is null then 'primary' else 'resale' end,
    v_event.id, coalesce(v_event.title, v_listing.event_title), v_summary, v_count,
    v_subtotal, v_fees, v_proc, v_subtotal + v_fees + v_proc, 'GHS', p_email, p_phone,
    'pending', v_items, p_listing_id, now() + interval '15 minutes'
  ) returning * into v_order;

  if p_listing_id is not null then
    update public.resale_listings
       set reserved_until = v_order.hold_expires_at, reserved_order_id = v_order.id
     where id = p_listing_id;
  end if;
  return v_order;
end $$;

create or replace function public.fail_order(p_reference text)
returns public.orders language plpgsql security definer set search_path = '' as $$
declare v_order public.orders;
begin
  select * into v_order from public.orders where reference = p_reference for update;
  if not found then raise exception 'order_not_found'; end if;
  if v_order.status = 'pending' then
    perform private.release_hold(v_order);
    update public.orders set status = 'failed', updated_at = now() where id = v_order.id returning * into v_order;
  end if;
  return v_order;
end $$;

-- Idempotent: Paystack webhook and the redirect verifier may both call this.
create or replace function public.fulfill_order(p_reference text, p_amount_paid numeric, p_channel text default null)
returns public.orders language plpgsql security definer set search_path = '' as $$
declare
  v_order public.orders;
  v_event public.events;
  v_item jsonb;
  v_ticket_id uuid;
  v_listing public.resale_listings;
  i int;
begin
  select * into v_order from public.orders where reference = p_reference for update;
  if not found then raise exception 'order_not_found'; end if;
  if v_order.status = 'paid' then return v_order; end if;
  if v_order.status not in ('pending', 'expired') then raise exception 'order_not_payable:%', v_order.status; end if;

  if p_amount_paid is null or p_amount_paid < v_order.total then
    if v_order.status = 'pending' then perform private.release_hold(v_order); end if;
    update public.orders set status = 'failed', updated_at = now() where id = v_order.id returning * into v_order;
    return v_order;
  end if;

  if v_order.status = 'expired' then
    begin
      perform private.acquire_hold(v_order);
    exception when others then
      update public.orders
         set status = 'needs_refund', payment_method = p_channel, paystack_reference = p_reference,
             paid_at = now(), updated_at = now()
       where id = v_order.id returning * into v_order;
      return v_order;
    end;
  end if;

  select * into v_event from public.events where id = v_order.event_id;

  if v_order.kind = 'resale' then
    select * into v_listing from public.resale_listings where id = v_order.resale_listing_id for update;
    update public.tickets
       set owner_id = v_order.user_id,
           status = 'valid',
           transfer_version = transfer_version + 1,
           qr_code_payload = private.ticket_code(id, transfer_version + 1)
     where id = v_listing.ticket_id;
    update public.resale_listings
       set status = 'sold', buyer_id = v_order.user_id, sold_at = now(),
           reserved_until = null, reserved_order_id = null, updated_at = now()
     where id = v_listing.id;
  else
    for v_item in select value from jsonb_array_elements(v_order.items) loop
      for i in 1 .. (v_item ->> 'quantity')::int loop
        v_ticket_id := gen_random_uuid();
        insert into public.tickets (
          id, order_id, event_id, tier_id, event_title, date_display, venue,
          section, row_num, seat_num, tier_label, qr_code_payload, is_verified,
          owner_id, status, transfer_version, face_value, starts_at
        ) values (
          v_ticket_id, v_order.id, v_event.id, v_item ->> 'tier_id', v_order.event_title,
          coalesce(v_event.date_display, ''), coalesce(v_event.venue, ''),
          coalesce(v_item ->> 'name', 'General'), 'GA', 'Open', v_item ->> 'tier_label',
          private.ticket_code(v_ticket_id, 0), true,
          v_order.user_id, 'valid', 0, (v_item ->> 'unit_price')::numeric, v_event.starts_at
        );
      end loop;
    end loop;
  end if;

  update public.orders
     set status = 'paid', paid_at = now(), payment_method = p_channel,
         paystack_reference = p_reference, hold_expires_at = null, updated_at = now()
   where id = v_order.id returning * into v_order;

  update public.profiles
     set loyalty_points = loyalty_points + floor(v_order.total / 10)::int
   where id = v_order.user_id;

  return v_order;
end $$;

-- ─── 9. User-facing RPCs ─────────────────────────────────────────────────────
create or replace function public.create_resale_listing(p_ticket_id uuid, p_asking_price numeric)
returns uuid language plpgsql security definer set search_path = '' as $$
declare t public.tickets; v_cap numeric; v_id uuid; v_name text; v_email text;
begin
  if auth.uid() is null then raise exception 'not_authenticated' using errcode = '28000'; end if;
  select * into t from public.tickets where id = p_ticket_id and owner_id = auth.uid() for update;
  if not found then raise exception 'ticket_not_found'; end if;
  if t.status <> 'valid' then raise exception 'ticket_not_available'; end if;
  if t.starts_at is not null and t.starts_at < now() then raise exception 'event_started'; end if;
  v_cap := floor(coalesce(t.face_value, 0) * 110) / 100;   -- face value + 10%
  if p_asking_price is null or p_asking_price <= 0 or p_asking_price > v_cap then
    raise exception 'price_above_cap' using detail = v_cap::text;
  end if;
  select full_name, email into v_name, v_email from public.profiles where id = auth.uid();
  insert into public.resale_listings (
    ticket_id, seller_id, seller_email, seller_name, event_id, event_title, event_date,
    venue, tier_label, original_price, asking_price, currency, status
  ) values (
    t.id, auth.uid(), v_email, coalesce(nullif(v_name, ''), 'VibePass fan'), t.event_id, t.event_title,
    t.date_display, t.venue, t.tier_label, t.face_value, round(p_asking_price, 2), 'GHS', 'pending'
  ) returning id into v_id;
  update public.tickets set status = 'listed' where id = t.id;
  return v_id;
end $$;

create or replace function public.cancel_resale_listing(p_listing_id uuid)
returns void language plpgsql security definer set search_path = '' as $$
declare l public.resale_listings;
begin
  select * into l from public.resale_listings where id = p_listing_id and seller_id = auth.uid() for update;
  if not found then raise exception 'listing_not_found'; end if;
  if l.status not in ('pending', 'approved') then raise exception 'listing_closed'; end if;
  if l.reserved_until is not null and l.reserved_until > now() then raise exception 'listing_reserved'; end if;
  update public.resale_listings set status = 'cancelled', updated_at = now() where id = l.id;
  update public.tickets set status = 'valid' where id = l.ticket_id and status = 'listed';
end $$;

create or replace function public.review_resale_listing(p_listing_id uuid, p_approve boolean, p_notes text default null)
returns void language plpgsql security definer set search_path = '' as $$
declare l public.resale_listings;
begin
  if not public.is_admin() then raise exception 'forbidden' using errcode = '42501'; end if;
  select * into l from public.resale_listings where id = p_listing_id for update;
  if not found or l.status <> 'pending' then raise exception 'listing_not_pending'; end if;
  update public.resale_listings
     set status = case when p_approve then 'approved' else 'declined' end,
         admin_notes = left(p_notes, 500), reviewed_by = auth.uid(), reviewed_at = now(), updated_at = now()
   where id = l.id;
  if not p_approve then
    update public.tickets set status = 'valid' where id = l.ticket_id and status = 'listed';
  end if;
end $$;

-- Gate check-in. Returns a result code rather than raising so scanners can
-- show a clear red/green state.
create or replace function public.check_in_ticket(p_code text)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  parts text[];
  v_id uuid;
  v_version int;
  t public.tickets;
  e public.events;
  v_holder text;
begin
  if not public.is_staff() then return jsonb_build_object('result', 'forbidden'); end if;
  parts := string_to_array(trim(coalesce(p_code, '')), '.');
  if coalesce(array_length(parts, 1), 0) <> 4 or parts[1] <> 'VP1' or parts[3] !~ '^[0-9]{1,6}$'
     or parts[2] !~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' then
    return jsonb_build_object('result', 'invalid');
  end if;
  v_id := parts[2]::uuid;
  v_version := parts[3]::int;
  if private.ticket_code(v_id, v_version) <> trim(p_code) then
    return jsonb_build_object('result', 'invalid');
  end if;

  select * into t from public.tickets where id = v_id for update;
  if not found then return jsonb_build_object('result', 'invalid'); end if;
  select * into e from public.events where id = t.event_id;
  if not (public.is_admin() or coalesce(e.organizer_id = auth.uid(), false)) then
    return jsonb_build_object('result', 'forbidden');
  end if;
  select full_name into v_holder from public.profiles where id = t.owner_id;

  if t.transfer_version <> v_version then
    return jsonb_build_object('result', 'superseded', 'event_title', t.event_title);
  end if;
  if t.status = 'used' then
    return jsonb_build_object('result', 'already_used', 'event_title', t.event_title,
      'tier_label', t.tier_label, 'checked_in_at', t.checked_in_at, 'holder', v_holder);
  end if;
  if t.status <> 'valid' then
    return jsonb_build_object('result', t.status, 'event_title', t.event_title);
  end if;

  update public.tickets
     set status = 'used', is_used = true, checked_in_at = now(), checked_in_by = auth.uid()
   where id = t.id;
  return jsonb_build_object('result', 'ok', 'event_title', t.event_title,
    'tier_label', t.tier_label, 'holder', v_holder, 'checked_in_at', now());
end $$;

-- ─── 10. Row Level Security policies ─────────────────────────────────────────
create policy "profiles: read own or admin" on public.profiles
  for select to authenticated using (id = auth.uid() or public.is_admin());
create policy "profiles: update own" on public.profiles
  for update to authenticated using (id = auth.uid()) with check (id = auth.uid());

create policy "events: read published or own" on public.events
  for select to anon, authenticated
  using (is_published or organizer_id = auth.uid() or public.is_admin());
create policy "events: staff create" on public.events
  for insert to authenticated with check (public.is_staff());
create policy "events: owner or admin update" on public.events
  for update to authenticated
  using (public.is_admin() or (organizer_id = auth.uid() and public.is_staff()))
  with check (public.is_admin() or (organizer_id = auth.uid() and public.is_staff()));
create policy "events: owner or admin delete" on public.events
  for delete to authenticated
  using (public.is_admin() or (organizer_id = auth.uid() and public.is_staff()));

create policy "tiers: read with visible event" on public.ticket_tiers
  for select to anon, authenticated
  using (exists (select 1 from public.events e where e.id = event_id));
create policy "tiers: manage own event" on public.ticket_tiers
  for all to authenticated
  using (exists (select 1 from public.events e where e.id = event_id
                 and (public.is_admin() or (e.organizer_id = auth.uid() and public.is_staff()))))
  with check (exists (select 1 from public.events e where e.id = event_id
                 and (public.is_admin() or (e.organizer_id = auth.uid() and public.is_staff()))));

create policy "orders: own, admin or event organizer" on public.orders
  for select to authenticated
  using (user_id = auth.uid() or public.is_admin()
         or exists (select 1 from public.events e where e.id = event_id and e.organizer_id = auth.uid()));

create policy "tickets: own, admin or event organizer" on public.tickets
  for select to authenticated
  using (owner_id = auth.uid() or public.is_admin()
         or exists (select 1 from public.events e where e.id = event_id and e.organizer_id = auth.uid()));

create policy "resale: seller or admin" on public.resale_listings
  for select to authenticated using (seller_id = auth.uid() or public.is_admin());

create policy "audit: admins read" on public.admin_logs
  for select to authenticated using (public.is_admin());

-- ─── 11. Grants (least privilege) ────────────────────────────────────────────
grant usage on schema public to anon, authenticated, service_role;

grant select on public.events, public.ticket_tiers to anon, authenticated;
grant select on public.marketplace_listings to anon, authenticated;
grant insert (id, title, description, venue, venue_address, city, date_display, doors_open, category,
              image_url, is_selling_fast, starts_at, is_external_listing, organizer_name, is_published, organizer_id)
  on public.events to authenticated;
grant update (title, description, venue, venue_address, city, date_display, doors_open, category,
              image_url, is_selling_fast, starts_at, is_external_listing, organizer_name, is_published)
  on public.events to authenticated;
grant delete on public.events to authenticated;
grant insert (id, event_id, name, tier_label, description, price, currency, quantity)
  on public.ticket_tiers to authenticated;
grant update (name, tier_label, description, price, quantity) on public.ticket_tiers to authenticated;
grant delete on public.ticket_tiers to authenticated;

grant select on public.profiles to authenticated;
grant update (full_name, phone, avatar_url) on public.profiles to authenticated;
grant select on public.orders, public.tickets, public.resale_listings, public.admin_logs to authenticated;

grant execute on function public.app_role(), public.is_staff(), public.is_admin(), public.is_super_admin()
  to anon, authenticated;
grant execute on function public.create_resale_listing(uuid, numeric), public.cancel_resale_listing(uuid),
  public.review_resale_listing(uuid, boolean, text), public.check_in_ticket(text)
  to authenticated;

revoke execute on function public.create_order(uuid, text, text, text, text, jsonb, uuid),
  public.fulfill_order(text, numeric, text), public.fail_order(text), public.release_expired_holds()
  from public, anon, authenticated;

grant all on all tables in schema public to service_role;
grant all on all sequences in schema public to service_role;
grant execute on all functions in schema public to service_role;
do $$ begin
  if to_regclass('public.legacy_profiles') is not null then
    execute 'revoke all on public.legacy_profiles from anon, authenticated';
  end if;
end $$;

notify pgrst, 'reload schema';
commit;
