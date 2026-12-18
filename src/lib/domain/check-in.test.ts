import { describe, expect, it } from "vitest";
import { describeCheckIn } from "./check-in";

describe("describeCheckIn", () => {
  it("admits valid tickets", () => {
    expect(describeCheckIn({ result: "ok", tier_label: "VIP", event_title: "Neon" })).toEqual({ tone: "ok", title: "Admit", detail: "VIP · Neon" });
  });
  it("warns on re-scans with the original time", () => {
    const d = describeCheckIn({ result: "already_used", checked_in_at: "2027-03-19T20:15:00Z" });
    expect(d.tone).toBe("warn");
    expect(d.detail).toContain("20:15");
  });
  it("rejects superseded, unknown and forbidden codes", () => {
    expect(describeCheckIn({ result: "superseded" }).tone).toBe("error");
    expect(describeCheckIn({ result: "weird" }).title).toBe("Invalid ticket");
    expect(describeCheckIn({ result: "forbidden" }).title).toBe("Not your event");
  });
});
