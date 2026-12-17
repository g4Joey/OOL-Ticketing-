import { describe, expect, it } from "vitest";
import { signTicketCode, verifyTicketCode } from "./ticket-code";

const SECRET = "test-secret-with-enough-entropy-0123456789";
const ID = "6f9619ff-8b86-4d01-b42d-00cf4fc964ff";

describe("signed ticket codes", () => {
  it("round-trips a ticket id and transfer version", () => {
    const code = signTicketCode(ID, 0, SECRET);
    expect(code).toMatch(/^VP1\./);
    expect(verifyTicketCode(code, SECRET)).toEqual({ valid: true, ticketId: ID, version: 0 });
  });

  it("is deterministic (idempotent re-signing)", () => {
    expect(signTicketCode(ID, 2, SECRET)).toBe(signTicketCode(ID, 2, SECRET));
  });

  it("changes when the ticket is transferred (version bump invalidates old QR)", () => {
    expect(signTicketCode(ID, 0, SECRET)).not.toBe(signTicketCode(ID, 1, SECRET));
  });

  it("rejects tampered ids, versions and signatures", () => {
    const code = signTicketCode(ID, 0, SECRET);
    const [p, id, v, sig] = code.split(".");
    expect(verifyTicketCode([p, ID.replace("6f", "7f"), v, sig].join("."), SECRET).valid).toBe(false);
    expect(verifyTicketCode([p, id, "1", sig].join("."), SECRET).valid).toBe(false);
    expect(verifyTicketCode([p, id, v, sig.slice(0, -1) + (sig.endsWith("A") ? "B" : "A")].join("."), SECRET).valid).toBe(false);
  });

  it("rejects codes signed with another secret", () => {
    expect(verifyTicketCode(signTicketCode(ID, 0, "other-secret-xxxxxxxxxxxxxxxxxxxxxxxx"), SECRET).valid).toBe(false);
  });

  it("rejects the legacy unsigned JSON payload and garbage", () => {
    expect(verifyTicketCode('{"ticketId":"x","valid":true}', SECRET).valid).toBe(false);
    expect(verifyTicketCode("", SECRET).valid).toBe(false);
    expect(verifyTicketCode("VP1.a.b", SECRET).valid).toBe(false);
  });

  it("refuses to sign with a weak secret", () => {
    expect(() => signTicketCode(ID, 0, "short")).toThrow();
  });
});
