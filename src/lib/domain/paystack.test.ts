import { createHmac } from "node:crypto";
import { describe, expect, it, vi } from "vitest";
import { createOrderReference, initializeTransaction, verifyPaystackSignature, verifyTransaction } from "./paystack";

const SECRET = "sk_test_abc123";

describe("verifyPaystackSignature", () => {
  const body = JSON.stringify({ event: "charge.success", data: { reference: "VP-1" } });
  const good = createHmac("sha512", SECRET).update(body).digest("hex");

  it("accepts a valid HMAC-SHA512 signature", () => {
    expect(verifyPaystackSignature(body, good, SECRET)).toBe(true);
  });

  it("rejects tampered bodies, bad signatures and missing headers", () => {
    expect(verifyPaystackSignature(body + " ", good, SECRET)).toBe(false);
    expect(verifyPaystackSignature(body, good.replace(/^./, "0"), SECRET)).toBe(false);
    expect(verifyPaystackSignature(body, null, SECRET)).toBe(false);
    expect(verifyPaystackSignature(body, "short", SECRET)).toBe(false);
    expect(verifyPaystackSignature(body, good, "")).toBe(false);
  });
});

describe("createOrderReference", () => {
  it("is unique, url-safe and unguessable", () => {
    const refs = new Set(Array.from({ length: 200 }, () => createOrderReference(new Date("2026-10-24T00:00:00Z"))));
    expect(refs.size).toBe(200);
    for (const r of refs) expect(r).toMatch(/^VP-20261024-[A-Z0-9]{10}$/);
  });
});

describe("Paystack API client", () => {
  it("initialises a transaction in pesewas with the secret key server-side", async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(JSON.stringify({ status: true, data: { authorization_url: "https://checkout.paystack.com/x", reference: "VP-1" } }), { status: 200 })
    );
    const res = await initializeTransaction(
      { email: "a@b.co", amount: 1052.5, reference: "VP-1", callbackUrl: "https://app/checkout/verify", metadata: { orderId: "o1" } },
      { secretKey: SECRET, fetch: fetchMock }
    );
    expect(res.authorizationUrl).toBe("https://checkout.paystack.com/x");
    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe("https://api.paystack.co/transaction/initialize");
    expect(init.headers.Authorization).toBe(`Bearer ${SECRET}`);
    const sent = JSON.parse(init.body);
    expect(sent.amount).toBe(105250);
    expect(sent.currency).toBe("GHS");
    expect(sent.channels).toEqual(["card", "mobile_money", "bank_transfer", "ussd"]);
  });

  it("throws a safe error when Paystack rejects", async () => {
    const fetchMock = vi.fn().mockResolvedValue(new Response(JSON.stringify({ status: false, message: "Invalid key" }), { status: 401 }));
    await expect(
      initializeTransaction({ email: "a@b.co", amount: 1, reference: "r", callbackUrl: "https://x" }, { secretKey: SECRET, fetch: fetchMock })
    ).rejects.toThrow(/Payment provider error/);
  });

  it("verifies a transaction and normalises the amount back to cedis", async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(JSON.stringify({ status: true, data: { status: "success", amount: 105250, currency: "GHS", reference: "VP-1", channel: "mobile_money" } }), { status: 200 })
    );
    const v = await verifyTransaction("VP-1", { secretKey: SECRET, fetch: fetchMock });
    expect(v).toEqual({ status: "success", amount: 1052.5, currency: "GHS", reference: "VP-1", channel: "mobile_money" });
    expect(fetchMock.mock.calls[0][0]).toBe("https://api.paystack.co/transaction/verify/VP-1");
  });

  it("url-encodes references", async () => {
    const fetchMock = vi.fn().mockResolvedValue(new Response(JSON.stringify({ status: true, data: { status: "failed", amount: 0, currency: "GHS", reference: "a/b" } })));
    await verifyTransaction("a/b", { secretKey: SECRET, fetch: fetchMock });
    expect(fetchMock.mock.calls[0][0]).toBe("https://api.paystack.co/transaction/verify/a%2Fb");
  });
});
