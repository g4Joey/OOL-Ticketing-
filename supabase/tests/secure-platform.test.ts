import { beforeAll, describe, expect, it } from "vitest";
import { createTestDb, type TestDb } from "./harness";
import { calculateOrderTotals } from "../../src/lib/domain/pricing";
import { verifyTicketCode } from "../../src/lib/domain/ticket-code";

let t: TestDb;
let attendee: string, attendee2: string, organizer: string, otherOrganizer: string, admin: string, superAdmin: string;
const EVENT = "future-fest";

const expectDenied = (p: Promise<unknown>) => expect(p).rejects.toThrow(/permission denied|row-level security|forbidden/i);

beforeAll(async () => {
  t = await createTestDb({
    beforeHardening: async (db) => {
      // Simulate a production account created by the old app (plaintext password).
      await db.exec(`insert into public.profiles (full_name, email, role, password_hash)
                     values ('Legacy Boss', 'boss@legacy.test', 'super_admin', 'hunter2')`);
    },
  });
  attendee = await t.createUser("ama@test.dev", { full_name: "Ama Mensah", account_type: "attendee" });
  attendee2 = await t.createUser("kofi@test.dev", { full_name: "Kofi Boateng" });
  organizer = await t.createUser("org@test.dev", { full_name: "Org One", account_type: "organizer", org_name: "Vibe Live" });
  otherOrganizer = await t.createUser("org2@test.dev", { full_name: "Org Two", account_type: "organizer" });
  admin = await t.createUser("admin@test.dev", { full_name: "Ada Admin", account_type: "admin" });
  superAdmin = await t.createUser("root@test.dev", { full_name: "Root" });
  await t.setRole(admin, "admin");
  await t.setRole(superAdmin, "super_admin");

  await t.admin(
    `insert into public.events (id, title, description, venue, city, date_display, category, image_url, starts_at, is_published)
     values ($1, 'Future Fest', 'A future event', 'Arena', 'Accra', 'TBA', 'music', 'https://x/y.png', now() + interval '30 days', true)`,
    [EVENT]
  );
  await t.admin(
    `insert into public.ticket_tiers (id, event_id, name, tier_label, description, price, quantity, available)
     values ('ff-vip', $1, 'Front Row', 'VIP', '', 850, 5, 5), ('ff-ga', $1, 'General', 'General', '', 150, 100, 100)`,
    [EVENT]
  );
}, 120_000);

const anon = { role: "anon" } as const;
const user = (uid: string) => ({ role: "authenticated", uid }) as const;
const service = { role: "service_role" } as const;

async function buy(uid: string, items: { tier_id: string; quantity: number }[], ref: string) {
  const [order] = await t.as<{ id: string; total: string; status: string }>(
    service,
    "select * from public.create_order($1, $2, 'a@b.co', '+233241234567', $3, $4::jsonb)",
    [uid, ref, EVENT, JSON.stringify(items)]
  );
  return order;
}

describe("legacy plaintext credentials", () => {
  it("drops the plaintext password column and quarantines old profiles", async () => {
    const cols = await t.admin<{ column_name: string }>(
      "select column_name from information_schema.columns where table_name = 'legacy_profiles'"
    );
    expect(cols.map((c) => c.column_name)).not.toContain("password_hash");
    const [legacy] = await t.admin<{ email: string; role: string }>("select email, role from public.legacy_profiles");
    expect(legacy).toEqual({ email: "boss@legacy.test", role: "super_admin" });
  });

  it("hides legacy and current profiles from anonymous clients", async () => {
    await expectDenied(t.as(anon, "select * from public.legacy_profiles"));
    await expectDenied(t.as(anon, "select * from public.profiles"));
    await expectDenied(t.as(user(attendee), "select * from public.legacy_profiles"));
  });
});

describe("signup & profiles", () => {
  it("never lets signup metadata grant privileged roles", async () => {
    const rows = await t.admin<{ email: string; role: string }>(
      "select email, role from public.profiles where email in ('ama@test.dev','org@test.dev') or id = $1 order by email",
      [admin]
    );
    // 'admin@test.dev' asked for account_type=admin but only got attendee until promoted by the test.
    const fresh = await t.createUser("sneaky@test.dev", { account_type: "super_admin" });
    const [sneaky] = await t.admin<{ role: string }>("select role from public.profiles where id = $1", [fresh]);
    expect(sneaky.role).toBe("attendee");
    expect(rows.find((r) => r.email === "org@test.dev")?.role).toBe("organizer");
  });

  it("lets users read and edit only their own profile, never their role", async () => {
    const mine = await t.as(user(attendee), "select id from public.profiles");
    expect(mine).toEqual([{ id: attendee }]);
    await t.as(user(attendee), "update public.profiles set full_name = 'Ama M' where id = $1", [attendee]);
    await expectDenied(t.as(user(attendee), "update public.profiles set role = 'super_admin' where id = $1", [attendee]));
    await expectDenied(t.as(user(attendee), "update public.profiles set loyalty_points = 99999 where id = $1", [attendee]));
    const other = await t.as(user(attendee), "update public.profiles set full_name = 'pwned' where id = $1 returning id", [attendee2]);
    expect(other).toEqual([]);
  });

  it("lets admins list all profiles", async () => {
    const rows = await t.as(user(superAdmin), "select id from public.profiles");
    expect(rows.length).toBeGreaterThanOrEqual(6);
  });
});

describe("events & tiers", () => {
  it("anon can read published events and tiers but not write", async () => {
    const events = await t.as<{ id: string }>(anon, "select id from public.events where id = $1", [EVENT]);
    expect(events).toHaveLength(1);
    expect(await t.as(anon, "select id from public.ticket_tiers where event_id = $1", [EVENT])).toHaveLength(2);
    await expectDenied(t.as(anon, "delete from public.events where id = $1", [EVENT]));
    await expectDenied(t.as(anon, "update public.ticket_tiers set price = 0"));
    await expectDenied(
      t.as(anon, "insert into public.events (id,title,description,venue,city,date_display,category,image_url) values ('x','x','x','x','x','x','music','x')")
    );
  });

  it("attendees cannot create events", async () => {
    await expectDenied(
      t.as(user(attendee), "insert into public.events (id,title,description,venue,city,date_display,category,image_url) values ('att','x','x','x','x','x','music','https://x')")
    );
  });

  it("organizer events are forced into review and owned by the organizer", async () => {
    await t.as(
      user(organizer),
      `insert into public.events (id,title,description,venue,city,date_display,category,image_url,is_published,organizer_id)
       values ('org-event','Org Event','desc','Hall','Accra','x','comedy','https://x',true,$1)`,
      [admin]
    );
    const [ev] = await t.admin<{ is_published: boolean; organizer_id: string }>(
      "select is_published, organizer_id from public.events where id = 'org-event'"
    );
    expect(ev).toEqual({ is_published: false, organizer_id: organizer });
    // Unpublished events are invisible to the public but visible to their owner.
    expect(await t.as(anon, "select id from public.events where id = 'org-event'")).toEqual([]);
    expect(await t.as(user(organizer), "select id from public.events where id = 'org-event'")).toHaveLength(1);
  });

  it("organizers cannot self-publish or edit other organizers' events", async () => {
    await t.as(user(organizer), "update public.events set is_published = true, title = 'Renamed' where id = 'org-event'");
    const [ev] = await t.admin<{ is_published: boolean; title: string }>("select is_published, title from public.events where id = 'org-event'");
    expect(ev).toEqual({ is_published: false, title: "Renamed" });
    const hijack = await t.as(user(otherOrganizer), "update public.events set title = 'Hijacked' where id = 'org-event' returning id");
    expect(hijack).toEqual([]);
  });

  it("admins can publish, and the action is audit-logged by trigger", async () => {
    await t.as(user(admin), "update public.events set is_published = true where id = 'org-event'");
    const logs = await t.admin<{ action: string; admin_email: string; actor_id: string }>(
      "select action, admin_email, actor_id from public.admin_logs where target_id = 'org-event' order by created_at"
    );
    expect(logs.map((l) => l.action)).toEqual(["CREATE_EVENT", "UPDATE_EVENT", "PUBLISH_EVENT"]);
    expect(logs[2]).toMatchObject({ admin_email: "admin@test.dev", actor_id: admin });
  });

  it("audit logs are admin-read-only and cannot be forged", async () => {
    expect(await t.as(user(attendee), "select * from public.admin_logs")).toEqual([]);
    await expectDenied(t.as(user(admin), "insert into public.admin_logs (admin_email, action) values ('x','FAKE')"));
    await expectDenied(t.as(user(admin), "delete from public.admin_logs"));
  });

  it("capacity edits keep sold tickets consistent", async () => {
    await t.admin("insert into public.ticket_tiers (id,event_id,name,tier_label,price,quantity,available) values ('org-ga','org-event','GA','GA',50,10,10)");
    await t.admin("update public.ticket_tiers set available = 6 where id = 'org-ga'"); // 4 sold
    await expectDenied(t.as(user(organizer), "update public.ticket_tiers set available = 999 where id = 'org-ga'"));
    await t.as(user(organizer), "update public.ticket_tiers set quantity = 20 where id = 'org-ga'");
    const [tier] = await t.admin<{ quantity: number; available: number }>("select quantity, available from public.ticket_tiers where id = 'org-ga'");
    expect(tier).toEqual({ quantity: 20, available: 16 });
    await expect(t.as(user(organizer), "update public.ticket_tiers set quantity = 3 where id = 'org-ga'")).rejects.toThrow(/capacity_below_sold/);
  });
});

describe("checkout: create_order / fulfill_order", () => {
  it("is not callable by browsers", async () => {
    await expectDenied(
      t.as(user(attendee), "select public.create_order($1,'R','a@b.co','x',$2,'[]'::jsonb)", [attendee, EVENT])
    );
    await expectDenied(t.as(user(attendee), "select public.fulfill_order('R', 1)"));
    await expectDenied(t.as(anon, "select public.fulfill_order('R', 1)"));
  });

  it("prices from the database, holds inventory, and matches the TS pricing engine", async () => {
    const order = await buy(attendee, [{ tier_id: "ff-vip", quantity: 1 }, { tier_id: "ff-ga", quantity: 2 }], "REF-1");
    const expected = calculateOrderTotals([{ unitPrice: 850, quantity: 1 }, { unitPrice: 150, quantity: 2 }]);
    expect(Number(order.total)).toBe(expected.total);
    expect(order.status).toBe("pending");
    const tiers = await t.admin<{ id: string; available: number }>("select id, available from public.ticket_tiers where event_id = $1 order by id", [EVENT]);
    expect(tiers).toEqual([{ id: "ff-ga", available: 98 }, { id: "ff-vip", available: 4 }]);
  });

  it("refuses to oversell and leaves inventory untouched", async () => {
    await expect(buy(attendee2, [{ tier_id: "ff-ga", quantity: 1 }, { tier_id: "ff-vip", quantity: 9 }], "REF-OVER")).rejects.toThrow(/invalid_quantity|sold_out/);
    await expect(buy(attendee2, [{ tier_id: "ff-vip", quantity: 5 }], "REF-OVER2")).rejects.toThrow(/sold_out/);
    const [vip] = await t.admin<{ available: number }>("select available from public.ticket_tiers where id = 'ff-vip'");
    expect(vip.available).toBe(4);
  });

  it("marks underpaid orders failed and releases the hold", async () => {
    await buy(attendee2, [{ tier_id: "ff-vip", quantity: 2 }], "REF-UNDER");
    const [o] = await t.as<{ status: string }>(service, "select status from public.fulfill_order('REF-UNDER', 1.00, 'card')");
    expect(o.status).toBe("failed");
    const [vip] = await t.admin<{ available: number }>("select available from public.ticket_tiers where id = 'ff-vip'");
    expect(vip.available).toBe(4);
  });

  it("issues signed tickets once (idempotent) and only the owner can see them", async () => {
    const [o1] = await t.as<{ status: string }>(service, "select status from public.fulfill_order('REF-1', 1210, 'mobile_money')");
    const [o2] = await t.as<{ status: string }>(service, "select status from public.fulfill_order('REF-1', 1210, 'mobile_money')");
    expect([o1.status, o2.status]).toEqual(["paid", "paid"]);

    const mine = await t.as<{ id: string; qr_code_payload: string; tier_label: string }>(
      user(attendee), "select id, qr_code_payload, tier_label from public.tickets order by tier_label"
    );
    expect(mine).toHaveLength(3);
    expect(await t.as(user(attendee2), "select id from public.tickets")).toEqual([]);

    // DB-signed codes verify with the TypeScript implementation (format parity).
    const [secret] = await t.admin<{ value: string }>("select value from private.app_secrets where name = 'ticket_signing'");
    const check = verifyTicketCode(mine[0].qr_code_payload, secret.value);
    expect(check).toEqual({ valid: true, ticketId: mine[0].id, version: 0 });

    const [profile] = await t.admin<{ loyalty_points: number }>("select loyalty_points from public.profiles where id = $1", [attendee]);
    expect(profile.loyalty_points).toBe(121); // floor(₵1,210 / 10)
  });

  it("users see their own orders only", async () => {
    expect((await t.as(user(attendee), "select reference from public.orders")).map((r) => r.reference)).toEqual(["REF-1"]);
    await expectDenied(t.as(user(attendee), "update public.orders set status = 'paid'"));
    await expectDenied(t.as(user(attendee), "insert into public.tickets (event_title, date_display, venue, tier_label, qr_code_payload) values ('x','x','x','x','x')"));
  });

  it("expired holds are released, and a late payment re-acquires or flags a refund", async () => {
    await buy(attendee2, [{ tier_id: "ff-vip", quantity: 4 }], "REF-LATE");
    await t.admin("update public.orders set hold_expires_at = now() - interval '1 minute' where reference = 'REF-LATE'");
    await t.as(service, "select public.release_expired_holds()");
    let [vip] = await t.admin<{ available: number }>("select available from public.ticket_tiers where id = 'ff-vip'");
    expect(vip.available).toBe(4);

    // Someone else buys the VIP tickets in the meantime…
    await buy(attendee, [{ tier_id: "ff-vip", quantity: 4 }], "REF-SNIPE");
    const [late] = await t.as<{ status: string }>(service, "select status from public.fulfill_order('REF-LATE', 99999, 'card')");
    expect(late.status).toBe("needs_refund");
    [vip] = await t.admin<{ available: number }>("select available from public.ticket_tiers where id = 'ff-vip'");
    expect(vip.available).toBe(0);
    await t.as(service, "select public.fail_order('REF-SNIPE')");
  });
});

describe("resale marketplace", () => {
  let ticketId: string;
  let listingId: string;
  let oldCode: string;

  beforeAll(async () => {
    const [ticket] = await t.as<{ id: string; qr_code_payload: string }>(
      user(attendee), "select id, qr_code_payload from public.tickets where tier_label = 'General' limit 1"
    );
    ticketId = ticket.id;
    oldCode = ticket.qr_code_payload;
  });

  it("enforces the face value + 10% cap and ownership", async () => {
    await expect(t.as(user(attendee), "select public.create_resale_listing($1, 166)", [ticketId])).rejects.toThrow(/price_above_cap/);
    await expect(t.as(user(attendee2), "select public.create_resale_listing($1, 100)", [ticketId])).rejects.toThrow(/ticket_not_found/);
    const [row] = await t.as<{ id: string }>(user(attendee), "select public.create_resale_listing($1, 165) as id", [ticketId]);
    listingId = row.id;
    await expect(t.as(user(attendee), "select public.create_resale_listing($1, 100)", [ticketId])).rejects.toThrow(/ticket_not_available/);
  });

  it("only admins can approve; pending listings are not public", async () => {
    expect(await t.as(anon, "select id from public.marketplace_listings")).toEqual([]);
    await expect(t.as(user(attendee2), "select public.review_resale_listing($1, true)", [listingId])).rejects.toThrow(/forbidden/);
    await t.as(user(admin), "select public.review_resale_listing($1, true, 'ok')", [listingId]);
    const [pub] = await t.as<Record<string, unknown>>(anon, "select * from public.marketplace_listings");
    expect(pub.seller_display_name).toBe("Ama M.");
    expect(pub).not.toHaveProperty("seller_email");
    const logs = await t.admin<{ action: string }>("select action from public.admin_logs where target_type = 'RESALE'");
    expect(logs.map((l) => l.action)).toContain("RESALE_APPROVED");
  });

  it("sellers cannot buy their own listing", async () => {
    await expect(
      t.as(service, "select public.create_order($1, 'REF-SELF', 'a@b.co', null, null, '[]'::jsonb, $2)", [attendee, listingId])
    ).rejects.toThrow(/own_listing/);
  });

  it("a paid resale transfers ownership and invalidates the seller's QR", async () => {
    const [order] = await t.as<{ total: string }>(
      service, "select total from public.create_order($1, 'REF-RESALE', 'k@b.co', null, null, '[]'::jsonb, $2)", [attendee2, listingId]
    );
    expect(Number(order.total)).toBe(calculateOrderTotals([{ unitPrice: 165, quantity: 1 }]).total);
    // Reserved while the buyer pays: hidden from the marketplace.
    expect(await t.as(anon, "select id from public.marketplace_listings")).toEqual([]);
    await t.as(service, "select public.fulfill_order('REF-RESALE', $1, 'card')", [order.total]);

    expect(await t.as(user(attendee), "select id from public.tickets where id = $1", [ticketId])).toEqual([]);
    const [mine] = await t.as<{ qr_code_payload: string; transfer_version: number }>(
      user(attendee2), "select qr_code_payload, transfer_version from public.tickets where id = $1", [ticketId]
    );
    expect(mine.transfer_version).toBe(1);
    expect(mine.qr_code_payload).not.toBe(oldCode);

    const [old] = await t.as<{ r: { result: string } }>(user(admin), "select public.check_in_ticket($1) as r", [oldCode]);
    expect(old.r.result).toBe("superseded");
    (globalThis as Record<string, unknown>).__newCode = mine.qr_code_payload;
  });
});

describe("gate check-in", () => {
  it("rejects non-staff and forged codes", async () => {
    const code = (globalThis as Record<string, unknown>).__newCode as string;
    const [a] = await t.as<{ r: { result: string } }>(user(attendee), "select public.check_in_ticket($1) as r", [code]);
    expect(a.r.result).toBe("forbidden");
    const forged = code.slice(0, -2) + (code.endsWith("AA") ? "BB" : "AA");
    const [f] = await t.as<{ r: { result: string } }>(user(admin), "select public.check_in_ticket($1) as r", [forged]);
    expect(f.r.result).toBe("invalid");
    const [j] = await t.as<{ r: { result: string } }>(user(admin), "select public.check_in_ticket($1) as r", ['{"ticketId":"x","valid":true}']);
    expect(j.r.result).toBe("invalid");
  });

  it("organizers can only scan tickets for their own events", async () => {
    const code = (globalThis as Record<string, unknown>).__newCode as string;
    const [o] = await t.as<{ r: { result: string } }>(user(otherOrganizer), "select public.check_in_ticket($1) as r", [code]);
    expect(o.r.result).toBe("forbidden");
  });

  it("admits once, then reports already used", async () => {
    const code = (globalThis as Record<string, unknown>).__newCode as string;
    const [first] = await t.as<{ r: { result: string; holder: string } }>(user(admin), "select public.check_in_ticket($1) as r", [code]);
    expect(first.r).toMatchObject({ result: "ok", holder: "Kofi Boateng" });
    const [second] = await t.as<{ r: { result: string } }>(user(admin), "select public.check_in_ticket($1) as r", [code]);
    expect(second.r.result).toBe("already_used");
  });
});

describe("destructive operations", () => {
  it("blocks deleting an event that has paid orders", async () => {
    await expect(t.as(user(admin), "delete from public.events where id = $1", [EVENT])).rejects.toThrow(/event_has_orders/);
  });

  it("backfills starts_at for legacy events from their display date", async () => {
    const [ev] = await t.admin<{ starts_at: Date }>("select starts_at from public.events where id = 'neon-nights-2026'");
    expect(new Date(ev.starts_at).toISOString()).toBe("2026-10-24T20:00:00.000Z");
  });
});

describe("seed refresh", () => {
  it("moves demo events to 2027 with display text the TS parser round-trips", async () => {
    const { readFileSync } = await import("node:fs");
    const { parseEventDate } = await import("../../src/lib/domain/event-dates");
    await t.db.exec(readFileSync(new URL("../seed.sql", import.meta.url), "utf8"));
    const rows = await t.admin<{ id: string; title: string; date_display: string; starts_at: Date }>(
      "select id, title, date_display, starts_at from public.events where id = 'neon-nights-2026'"
    );
    expect(rows[0].title).toBe("Neon Nights Festival 2027");
    expect(rows[0].date_display).toBe("Fri, Mar 19, 2027 • 8:00 PM");
    expect(parseEventDate(rows[0].date_display)?.getTime()).toBe(new Date(rows[0].starts_at).getTime());
  });
});
