"use client";

import { useRouter } from "next/navigation";
import { useId, useState } from "react";
import type { EventItem } from "@/lib/types";
import { EVENT_CATEGORIES, eventInputSchema, firstError } from "@/lib/domain/validation";
import { CATEGORY_META } from "@/lib/categories";
import { getSupabaseBrowser } from "@/lib/supabase/client";
import { makeEventId, planTierChanges, randomSuffix, toEventRow, toLocalInput } from "@/lib/data/event-writes";
import { formatCurrency } from "@/lib/domain/money";
import { useToast } from "@/components/ui/Toast";
import { Dialog } from "@/components/ui/Dialog";
import { Icon } from "@/components/ui/Icon";
import { FormAlert } from "@/components/auth/Field";
import { CoverImageField } from "./CoverImageField";
import { buttonClass, cardClass, inputClass, labelClass } from "@/lib/ui";

interface TierState {
  key: string;
  id?: string;
  name: string;
  tierLabel: string;
  description: string;
  price: string;
  quantity: string;
  sold: number;
}

const blankTier = (): TierState => ({ key: randomSuffix(8), name: "", tierLabel: "", description: "", price: "", quantity: "", sold: 0 });

const DB_ERRORS: Record<string, string> = {
  capacity_below_sold: "Capacity can't be lower than tickets already sold.",
  event_has_orders: "This event has orders, so it can't be deleted. Unpublish it instead.",
};

function friendly(message: string) {
  const key = Object.keys(DB_ERRORS).find((k) => message.includes(k));
  return key ? DB_ERRORS[key] : "Something went wrong saving the event. Please try again.";
}

export function EventForm({ event, isAdmin }: { event?: EventItem; isAdmin: boolean }) {
  const router = useRouter();
  const toast = useToast();
  const uid = useId();
  const editing = !!event;
  const [v, setV] = useState({
    title: event?.title ?? "",
    description: event?.description ?? "",
    venue: event?.venue ?? "",
    venueAddress: event?.venueAddress ?? "",
    city: event?.city ?? "Accra",
    startsAt: toLocalInput(event?.startsAt ?? null),
    doorsOpen: event?.doorsOpen ?? "",
    category: event?.category ?? "music",
    imageUrl: event?.imageUrl ?? "",
    isSellingFast: event?.isSellingFast ?? false,
    isExternalListing: event?.isExternalListing ?? false,
    organizerName: event?.organizerName ?? "",
  });
  const [tiers, setTiers] = useState<TierState[]>(
    event?.tiers.length
      ? event.tiers.map((t) => ({
          key: t.id,
          id: t.id,
          name: t.name,
          tierLabel: t.tierLabel,
          description: t.description,
          price: String(t.price),
          quantity: String(t.quantity),
          sold: t.quantity - t.available,
        }))
      : [blankTier()]
  );
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);

  const set = <K extends keyof typeof v>(k: K, value: (typeof v)[K]) => setV((s) => ({ ...s, [k]: value }));
  const setTier = (key: string, patch: Partial<TierState>) => setTiers((list) => list.map((t) => (t.key === key ? { ...t, ...patch } : t)));
  const id = (name: string) => `${uid}-${name}`;

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const parsed = eventInputSchema.safeParse({
      ...v,
      tiers: tiers.map((t) => ({ id: t.id, name: t.name, tierLabel: t.tierLabel, description: t.description, price: t.price, quantity: t.quantity })),
    });
    if (!parsed.success) {
      setError(firstError(parsed.error));
      window.scrollTo({ top: 0, behavior: "smooth" });
      return;
    }
    const supabase = getSupabaseBrowser();
    if (!supabase) return;
    setBusy(true);
    setError(null);

    const { tiers: tierInput, ...fields } = parsed.data;
    const row = toEventRow(fields);
    const eventId = event?.id ?? makeEventId(fields.title, randomSuffix());

    const { error: evErr } = editing
      ? await supabase.from("events").update(row).eq("id", eventId)
      : await supabase.from("events").insert({ ...row, id: eventId, is_published: isAdmin });
    if (evErr) {
      setBusy(false);
      setError(friendly(evErr.message));
      return;
    }

    const plan = planTierChanges(eventId, event?.tiers ?? [], tierInput.map((t) => ({ ...t, description: t.description ?? "" })), () => randomSuffix(5));
    const ops = [
      ...(plan.insert.length ? [supabase.from("ticket_tiers").insert(plan.insert)] : []),
      ...plan.update.map((u) => supabase.from("ticket_tiers").update(u.patch).eq("id", u.id)),
      ...(plan.remove.length ? [supabase.from("ticket_tiers").delete().in("id", plan.remove)] : []),
    ];
    const results = await Promise.all(ops);
    setBusy(false);
    const failed = results.find((r) => r.error);
    if (failed?.error) {
      setError(friendly(failed.error.message));
      return;
    }
    if (plan.blocked.length) toast.show(`Kept ${plan.blocked.join(", ")} — tiers with sales can't be removed.`, "info");
    toast.show(editing ? "Event saved" : isAdmin ? "Event published" : "Event submitted for review", "success");
    router.push(editing ? `/admin/events/${eventId}` : "/admin");
    router.refresh();
  };

  const remove = async () => {
    const supabase = getSupabaseBrowser();
    if (!supabase || !event) return;
    setBusy(true);
    const { error: delErr } = await supabase.from("events").delete().eq("id", event.id);
    setBusy(false);
    setConfirmDelete(false);
    if (delErr) {
      setError(friendly(delErr.message));
      return;
    }
    toast.show("Event deleted", "success");
    router.push("/admin");
    router.refresh();
  };

  const text = (name: keyof typeof v, label: string, extra: React.InputHTMLAttributes<HTMLInputElement> = {}) => (
    <div>
      <label htmlFor={id(name)} className={labelClass}>
        {label}
      </label>
      <input id={id(name)} value={String(v[name])} onChange={(e) => set(name, e.target.value as never)} className={inputClass} {...extra} />
    </div>
  );

  return (
    <form onSubmit={submit} noValidate className="space-y-6">
      {error && <FormAlert>{error}</FormAlert>}
      {!isAdmin && !editing && <FormAlert tone="info">New events are reviewed by the VibePass team before they appear publicly.</FormAlert>}

      <div className="grid gap-6 lg:grid-cols-[1fr_20rem]">
        <div className="space-y-6">
          <fieldset className={`${cardClass} space-y-4 p-5`}>
            <legend className="float-left mb-2 w-full font-display text-lg font-bold">Event details</legend>
            {text("title", "Title", { required: true, maxLength: 120 })}
            <div>
              <label htmlFor={id("description")} className={labelClass}>
                Description
              </label>
              <textarea
                id={id("description")}
                value={v.description}
                onChange={(e) => set("description", e.target.value)}
                rows={5}
                maxLength={5000}
                className={`${inputClass} py-3`}
              />
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label htmlFor={id("category")} className={labelClass}>
                  Category
                </label>
                <select id={id("category")} value={v.category} onChange={(e) => set("category", e.target.value as typeof v.category)} className={inputClass}>
                  {EVENT_CATEGORIES.map((c) => (
                    <option key={c} value={c}>
                      {CATEGORY_META[c].label}
                    </option>
                  ))}
                </select>
              </div>
              <CoverImageField value={v.imageUrl} onChange={(url) => set("imageUrl", url)} />
            </div>
          </fieldset>

          <fieldset className={`${cardClass} space-y-4 p-5`}>
            <legend className="float-left mb-2 w-full font-display text-lg font-bold">When & where</legend>
            <div className="grid gap-4 sm:grid-cols-2">
              {text("startsAt", "Starts (Accra time)", { type: "datetime-local", required: true })}
              {text("doorsOpen", "Doors open", { placeholder: "6:30 PM" })}
              {text("venue", "Venue", { required: true })}
              {text("city", "City", { required: true })}
            </div>
            {text("venueAddress", "Address")}
          </fieldset>

          <fieldset className={`${cardClass} space-y-4 p-5`}>
            <legend className="float-left mb-2 w-full font-display text-lg font-bold">Ticket tiers</legend>
            <ul className="space-y-4">
              {tiers.map((t, i) => (
                <li key={t.key} className="rounded-2xl border border-outline-variant/70 p-4">
                  <div className="mb-3 flex items-center justify-between">
                    <p className="text-sm font-semibold">Tier {i + 1}</p>
                    {t.sold > 0 ? (
                      <span className="text-sm text-on-surface-variant">{t.sold} sold</span>
                    ) : (
                      tiers.length > 1 && (
                        <button
                          type="button"
                          onClick={() => setTiers((l) => l.filter((x) => x.key !== t.key))}
                          className="grid size-11 place-items-center rounded-full text-error hover:bg-error/8"
                          aria-label={`Remove tier ${i + 1}`}
                        >
                          <Icon name="delete" />
                        </button>
                      )
                    )}
                  </div>
                  <div className="grid gap-3 sm:grid-cols-2">
                    {(
                      [
                        ["name", "Name", "Front Row Access", {}],
                        ["tierLabel", "Badge", "VIP", {}],
                        ["price", "Price (GHS)", "150", { type: "number", inputMode: "decimal", min: 0, step: "0.01" }],
                        ["quantity", `Capacity${t.sold ? ` (min ${t.sold})` : ""}`, "100", { type: "number", inputMode: "numeric", min: Math.max(1, t.sold), step: 1 }],
                      ] as const
                    ).map(([field, label, placeholder, extra]) => (
                      <div key={field}>
                        <label htmlFor={`${uid}-${t.key}-${field}`} className={labelClass}>
                          {label}
                        </label>
                        <input
                          id={`${uid}-${t.key}-${field}`}
                          value={t[field]}
                          placeholder={placeholder}
                          onChange={(e) => setTier(t.key, { [field]: e.target.value })}
                          className={inputClass}
                          {...extra}
                        />
                      </div>
                    ))}
                    <div className="sm:col-span-2">
                      <label htmlFor={`${uid}-${t.key}-desc`} className={labelClass}>
                        What&apos;s included
                      </label>
                      <input id={`${uid}-${t.key}-desc`} value={t.description} onChange={(e) => setTier(t.key, { description: e.target.value })} className={inputClass} />
                    </div>
                  </div>
                </li>
              ))}
            </ul>
            {tiers.length < 10 && (
              <button type="button" onClick={() => setTiers((l) => [...l, blankTier()])} className={buttonClass("secondary", "md")}>
                <Icon name="add" /> Add tier
              </button>
            )}
          </fieldset>
        </div>

        <aside className="space-y-4 lg:sticky lg:top-24 lg:self-start">
          <fieldset className={`${cardClass} space-y-3 p-5`}>
            <legend className="float-left mb-2 w-full font-display text-base font-bold">Options</legend>
            {(
              [
                ["isSellingFast", "Show “Selling fast” badge"],
                ["isExternalListing", "Partner / external organizer"],
              ] as const
            ).map(([k, label]) => (
              <label key={k} className="flex min-h-11 cursor-pointer items-center gap-3 text-sm font-medium">
                <input type="checkbox" checked={v[k]} onChange={(e) => set(k, e.target.checked)} className="size-5 accent-primary" />
                {label}
              </label>
            ))}
            {text("organizerName", "Organizer display name")}
          </fieldset>

          {event && (
            <section className={`${cardClass} p-5`} aria-labelledby="sales-title">
              <h2 id="sales-title" className="mb-3 font-display text-base font-bold">
                Sales
              </h2>
              <ul className="space-y-3 text-sm">
                {event.tiers.map((t) => {
                  const sold = t.quantity - t.available;
                  const pct = t.quantity ? Math.round((sold / t.quantity) * 100) : 0;
                  return (
                    <li key={t.id}>
                      <div className="flex justify-between">
                        <span className="font-medium">{t.name}</span>
                        <span className="tabular-nums text-on-surface-variant">
                          {sold}/{t.quantity} · {formatCurrency(sold * t.price)}
                        </span>
                      </div>
                      <div className="mt-1 h-2 overflow-hidden rounded-full bg-surface-container-high" role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100} aria-label={`${t.name} sold`}>
                        <div className="h-full rounded-full bg-primary" style={{ width: `${pct}%` }} />
                      </div>
                    </li>
                  );
                })}
              </ul>
            </section>
          )}

          <button type="submit" disabled={busy} aria-busy={busy} className={buttonClass("primary", "lg", "w-full")}>
            {busy ? "Saving…" : editing ? "Save changes" : isAdmin ? "Publish event" : "Submit for review"}
          </button>
          {event && (
            <button type="button" onClick={() => setConfirmDelete(true)} className={buttonClass("ghost", "md", "w-full text-error")}>
              <Icon name="delete" /> Delete event
            </button>
          )}
        </aside>
      </div>

      <Dialog open={confirmDelete} title="Delete this event?" description="This can't be undone. Events with orders can only be unpublished." onClose={() => setConfirmDelete(false)}>
        <div className="flex gap-2">
          <button type="button" onClick={() => setConfirmDelete(false)} className={buttonClass("secondary", "md", "flex-1")}>
            Keep event
          </button>
          <button type="button" onClick={remove} disabled={busy} className={buttonClass("danger", "md", "flex-1")}>
            Delete
          </button>
        </div>
      </Dialog>
    </form>
  );
}
