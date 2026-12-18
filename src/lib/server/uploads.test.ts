import { describe, expect, it, vi } from "vitest";
import { uploadEventImage, type UploadDeps } from "./uploads";

const JPEG = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, ...new Array(64).fill(1)]);
const ADMIN = { id: "00000000-0000-4000-8000-000000000001", role: "super_admin" as const };

function deps(over: Partial<UploadDeps> = {}): UploadDeps {
  return {
    put: vi.fn(async (path: string) => ({ url: `https://cdn.example/${path}`, error: null })),
    makeId: () => "11111111-2222-4333-8444-555555555555",
    now: () => new Date("2027-03-04T10:00:00Z"),
    ...over,
  };
}

describe("uploadEventImage", () => {
  it("requires a signed-in staff member", async () => {
    const d = deps();
    expect(await uploadEventImage(null, JPEG, d)).toMatchObject({ ok: false, status: 401 });
    expect(await uploadEventImage({ ...ADMIN, role: "attendee" }, JPEG, d)).toMatchObject({ ok: false, status: 403 });
    expect(d.put).not.toHaveBeenCalled();
  });

  it("rejects files that aren't JPEG, PNG or WebP by content", async () => {
    const d = deps();
    const svg = new TextEncoder().encode('<svg xmlns="http://www.w3.org/2000/svg"><script>alert(1)</script></svg>');
    expect(await uploadEventImage(ADMIN, svg, d)).toMatchObject({ ok: false, status: 415 });
    expect(d.put).not.toHaveBeenCalled();
  });

  it("rejects empty and oversized files", async () => {
    const d = deps();
    expect(await uploadEventImage(ADMIN, new Uint8Array(), d)).toMatchObject({ ok: false, status: 400 });
    const huge = new Uint8Array(5 * 1024 * 1024);
    huge.set([0xff, 0xd8, 0xff]);
    expect(await uploadEventImage(ADMIN, huge, d)).toMatchObject({ ok: false, status: 413 });
    expect(d.put).not.toHaveBeenCalled();
  });

  it("stores under a server-chosen name with the sniffed content type", async () => {
    const d = deps();
    const r = await uploadEventImage({ ...ADMIN, role: "organizer" }, JPEG, d);
    expect(d.put).toHaveBeenCalledWith("events/2027/03/11111111-2222-4333-8444-555555555555.jpg", JPEG, "image/jpeg");
    expect(r).toEqual({ ok: true, url: "https://cdn.example/events/2027/03/11111111-2222-4333-8444-555555555555.jpg" });
  });

  it("reports storage failures without leaking details", async () => {
    const d = deps({ put: vi.fn(async () => ({ url: null, error: "bucket not found: event-images (internal)" })) });
    const r = await uploadEventImage(ADMIN, JPEG, d);
    expect(r).toMatchObject({ ok: false, status: 502 });
    expect(JSON.stringify(r)).not.toContain("internal");
  });
});
