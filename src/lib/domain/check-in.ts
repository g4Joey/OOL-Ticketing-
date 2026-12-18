/** UI copy + tone for results returned by the check_in_ticket RPC. */
export type CheckInResult = {
  result: "ok" | "already_used" | "invalid" | "forbidden" | "superseded" | "listed" | "void" | string;
  event_title?: string;
  tier_label?: string;
  checked_in_at?: string;
  holder?: string;
};

export function describeCheckIn(r: CheckInResult): { tone: "ok" | "warn" | "error"; title: string; detail: string } {
  const ev = r.event_title ? ` · ${r.event_title}` : "";
  switch (r.result) {
    case "ok":
      return { tone: "ok", title: "Admit", detail: `${r.tier_label ?? "Ticket"}${ev}${r.holder ? ` · ${r.holder}` : ""}` };
    case "already_used":
      return {
        tone: "warn",
        title: "Already scanned",
        detail: r.checked_in_at ? `Checked in at ${new Date(r.checked_in_at).toLocaleTimeString("en-GB", { timeZone: "Africa/Accra" })}${ev}` : `Used before${ev}`,
      };
    case "superseded":
      return { tone: "error", title: "Old code", detail: `This ticket was resold — ask for the latest QR${ev}` };
    case "listed":
      return { tone: "error", title: "Listed for resale", detail: `Holder must cancel the listing first${ev}` };
    case "void":
      return { tone: "error", title: "Void ticket", detail: `Do not admit${ev}` };
    case "forbidden":
      return { tone: "error", title: "Not your event", detail: "You can only check in tickets for events you manage." };
    default:
      return { tone: "error", title: "Invalid ticket", detail: "This code isn't a valid VibePass ticket." };
  }
}
