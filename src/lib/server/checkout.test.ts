import { createHmac } from "node:crypto";
import { describe, expect, it, vi } from "vitest";
import { completeCheckout, handlePaystackWebhook, startCheckout, type CheckoutDeps } from "./checkout";

const order = (over: Record<string, unknown> = {}) => ({
  id: "o-1",
  reference: "VP-20261217-ABCDEFGHJK",
  total: "1052.50",
  status: "pending",
  ...over,
});

function deps(over: Partial<CheckoutDeps> = {}): CheckoutDeps {
  return {
    rpc: vi.fn(async (fn: string) => {
      if (fn === "create_order") return { data: order(), error: null };
      if (fn === "fulfill_order") return { data: order({ status: "paid" }), error: null };
      if (fn === "fail_order") return { data: order({ status: "failed" }), error: null };
      return { data: null, error: { message: "unknown" } };
    }),
    initialize: vi.fn(async () => ({ authorizationUrl: "https://checkout.paystack.com/abc", reference: "VP-20261217-ABCDEFGHJK" })),
    verify: vi.fn(async () => ({ status: "success", amount: 1052.5, currency: "GHS", reference: "VP-20261217-ABCDEFGHJK", channel: "mobile_money" })),
    makeReference: () => "VP-20261217-ABCDEFGHJK",
    siteUrl: "https://vibepass.example",
    ...over,
  };
}

const user = { id: "11111111-1111-4111-8111-111111111111", email: "ama@example.com" };

describe("startCheckout", () => {
  it("rejects invalid bodies without touching the database", async () => {
    const d = deps();
    const r = await startCheckout({ kind: "primary", eventId: "x", cart: {}, email: "bad", phone: "1" }, user, d);
    expect(r).toMatchObject({ ok: false, status: 400 });
    expect(d.rpc).not.toHaveBeenCalled();
  });

  it("ignores any client-supplied price and lets the DB price the order", async () => {
    const d = deps();
    const r = await startCheckout(
      { kind: "primary", eventId: "neon", cart: { "neon-vip": 1 }, email: "ama@example.com", phone: "0241234567", total: 1 },
      user,
      d
    );
    expect(r).toEqual({ ok: true, authorizationUrl: "https://checkout.paystack.com/abc", reference: "VP-20261217-ABCDEFGHJK" });
    expect(d.rpc).toHaveBeenCalledWith("create_order", {
      p_user_id: user.id,
      p_reference: "VP-20261217-ABCDEFGHJK",
      p_email: "ama@example.com",
      p_phone: "+233241234567",
      p_event_id: "neon",
      p_items: [{ tier_id: "neon-vip", quantity: 1 }],
      p_listing_id: null,
    });
    expect(d.initialize).toHaveBeenCalledWith(
      expect.objectContaining({
        amount: 1052.5,
        email: "ama@example.com",
        callbackUrl: "https://vibepass.example/checkout/verify",
        metadata: { order_id: "o-1", user_id: user.id },
      })
    );
  });

  it("passes resale listing ids through", async () => {
    const d = deps();
    const listingId = "22222222-2222-4222-8222-222222222222";
    await startCheckout({ kind: "resale", listingId, email: "ama@example.com", phone: "0241234567" }, user, d);
    expect(d.rpc).toHaveBeenCalledWith("create_order", expect.objectContaining({ p_event_id: null, p_items: [], p_listing_id: listingId }));
  });

  it("maps DB errors to friendly 409s", async () => {
    const d = deps({ rpc: vi.fn(async () => ({ data: null, error: { message: "sold_out:neon-vip" } })) });
    const r = await startCheckout(
      { kind: "primary", eventId: "neon", cart: { "neon-vip": 1 }, email: "ama@example.com", phone: "0241234567" },
      user,
      d
    );
    expect(r).toEqual({ ok: false, status: 409, error: "Sorry — one of your tiers just sold out. Please adjust your selection." });
  });

  it("releases the hold when Paystack initialisation fails", async () => {
    const d = deps({ initialize: vi.fn(async () => Promise.reject(new Error("boom"))) });
    const r = await startCheckout(
      { kind: "primary", eventId: "neon", cart: { "neon-vip": 1 }, email: "ama@example.com", phone: "0241234567" },
      user,
      d
    );
    expect(r).toMatchObject({ ok: false, status: 502 });
    expect(d.rpc).toHaveBeenCalledWith("fail_order", { p_reference: "VP-20261217-ABCDEFGHJK" });
  });
});

describe("completeCheckout", () => {
  it("fulfils with the amount Paystack actually charged", async () => {
    const d = deps();
    const r = await completeCheckout("VP-20261217-ABCDEFGHJK", d);
    expect(d.rpc).toHaveBeenCalledWith("fulfill_order", {
      p_reference: "VP-20261217-ABCDEFGHJK",
      p_amount_paid: 1052.5,
      p_channel: "mobile_money",
    });
    expect(r).toEqual({ status: "paid", orderId: "o-1" });
  });

  it("never fulfils non-GHS payments", async () => {
    const d = deps({ verify: vi.fn(async () => ({ status: "success", amount: 9999, currency: "USD", reference: "r" })) });
    const r = await completeCheckout("VP-20261217-ABCDEFGHJK", d);
    expect(r.status).toBe("failed");
    expect(d.rpc).not.toHaveBeenCalledWith("fulfill_order", expect.anything());
  });

  it("marks failed/abandoned payments as failed", async () => {
    const d = deps({ verify: vi.fn(async () => ({ status: "abandoned", amount: 0, currency: "GHS", reference: "r" })) });
    expect(await completeCheckout("VP-20261217-ABCDEFGHJK", d)).toEqual({ status: "failed", orderId: "o-1" });
  });

  it("leaves pending payments pending", async () => {
    const d = deps({ verify: vi.fn(async () => ({ status: "ongoing", amount: 0, currency: "GHS", reference: "r" })) });
    expect((await completeCheckout("VP-20261217-ABCDEFGHJK", d)).status).toBe("pending");
    expect(d.rpc).not.toHaveBeenCalled();
  });

  it("rejects malformed references", async () => {
    const d = deps();
    expect((await completeCheckout("../../etc", d)).status).toBe("invalid");
    expect(d.verify).not.toHaveBeenCalled();
  });
});

describe("handlePaystackWebhook", () => {
  const secret = "sk_test_secret";
  const body = JSON.stringify({ event: "charge.success", data: { reference: "VP-20261217-ABCDEFGHJK" } });
  const sign = (b: string) => createHmac("sha512", secret).update(b).digest("hex");

  it("401s on bad signatures", async () => {
    const d = deps();
    expect(await handlePaystackWebhook(body, "nope", secret, d)).toBe(401);
    expect(d.verify).not.toHaveBeenCalled();
  });

  it("re-verifies charge.success with the API before fulfilling", async () => {
    const d = deps();
    expect(await handlePaystackWebhook(body, sign(body), secret, d)).toBe(200);
    expect(d.verify).toHaveBeenCalledWith("VP-20261217-ABCDEFGHJK");
    expect(d.rpc).toHaveBeenCalledWith("fulfill_order", expect.anything());
  });

  it("acknowledges unrelated events without work", async () => {
    const d = deps();
    const other = JSON.stringify({ event: "transfer.success", data: {} });
    expect(await handlePaystackWebhook(other, sign(other), secret, d)).toBe(200);
    expect(d.verify).not.toHaveBeenCalled();
  });
});
