"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { getSupabaseBrowser } from "@/lib/supabase/client";
import { useToast } from "@/components/ui/Toast";

/** Admin-only (DB trigger ignores is_published changes from organizers). */
export function PublishToggle({ eventId, published }: { eventId: string; published: boolean }) {
  const router = useRouter();
  const toast = useToast();
  const [busy, setBusy] = useState(false);
  const toggle = async () => {
    const supabase = getSupabaseBrowser();
    if (!supabase) return;
    setBusy(true);
    const { error } = await supabase.from("events").update({ is_published: !published }).eq("id", eventId);
    setBusy(false);
    if (error) toast.show("Couldn't update the event.", "error");
    else {
      toast.show(published ? "Event unpublished" : "Event is live", "success");
      router.refresh();
    }
  };
  return (
    <button
      type="button"
      role="switch"
      aria-checked={published}
      aria-label={published ? "Published — unpublish" : "Draft — publish"}
      disabled={busy}
      onClick={toggle}
      className="inline-flex min-h-11 items-center gap-2 text-xs font-semibold"
    >
      <span className={`relative h-6 w-11 rounded-full transition ${published ? "bg-primary" : "bg-outline-variant"}`}>
        <span className={`absolute top-0.5 size-5 rounded-full bg-white shadow transition-all ${published ? "left-5.5" : "left-0.5"}`} />
      </span>
      {published ? "Live" : "Draft"}
    </button>
  );
}
