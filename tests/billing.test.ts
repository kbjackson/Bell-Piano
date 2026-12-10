import { describe, it, expect } from "vitest";
import { formatCents, parseDollars } from "@/lib/billing/money";
import { addPeriod, clampRefund, prorate } from "@/lib/billing/proration";
import { isCompActive } from "@/lib/billing/subscriptions";

describe("money", () => {
  it("parses dollar amounts into cents", () => {
    expect(parseDollars("9.99")).toBe(999);
    expect(parseDollars("$1,299")).toBe(129900);
    expect(parseDollars("10.5")).toBe(1050);
    expect(parseDollars("0")).toBe(0);
  });
  it("rejects bad amounts", () => {
    for (const s of ["", "abc", "-5", "1.999", "1e3", "١٢"]) expect(parseDollars(s)).toBeNull();
    expect(parseDollars(undefined)).toBeNull();
  });
  it("formats cents", () => {
    expect(formatCents(999)).toBe("$9.99");
    expect(formatCents(-500)).toBe("−$5.00");
    expect(formatCents(250, { signed: true })).toBe("+$2.50");
    expect(formatCents(null)).toBe("—");
  });
});

describe("proration", () => {
  const start = new Date("2026-12-01T00:00:00Z");
  const end = new Date("2026-12-31T00:00:00Z");
  it("credits unused time and charges the rest of the period on an upgrade", () => {
    const p = prorate({ oldCents: 999, newCents: 1999, periodStart: start, periodEnd: end, now: new Date("2026-12-16T00:00:00Z") });
    expect(p.fractionRemaining).toBeCloseTo(0.5);
    expect(p.creditCents).toBe(500);
    expect(p.chargeCents).toBe(1000);
    expect(p.netCents).toBe(500);
  });
  it("gives a net credit on a downgrade", () => {
    const p = prorate({ oldCents: 3999, newCents: 999, periodStart: start, periodEnd: end, now: new Date("2026-12-16T00:00:00Z") });
    expect(p.netCents).toBeLessThan(0);
    expect(p.netCents).toBe(500 - 2000);
  });
  it("is zero outside the period", () => {
    expect(prorate({ oldCents: 999, newCents: 1999, periodStart: start, periodEnd: end, now: new Date("2027-01-05T00:00:00Z") }).netCents).toBe(0);
    expect(prorate({ oldCents: 999, newCents: 1999, periodStart: end, periodEnd: start }).netCents).toBe(0);
  });
  it("caps at a full period before it starts", () => {
    expect(prorate({ oldCents: 1000, newCents: 2000, periodStart: start, periodEnd: end, now: new Date("2026-11-01T00:00:00Z") }).netCents).toBe(1000);
  });
  it("adds months and years", () => {
    expect(addPeriod(new Date("2026-01-15T00:00:00Z"), false).toISOString()).toBe("2026-02-15T00:00:00.000Z");
    expect(addPeriod(new Date("2026-01-15T00:00:00Z"), true).toISOString()).toBe("2027-01-15T00:00:00.000Z");
  });
  it("never refunds more than was paid", () => {
    expect(clampRefund(5000, 999)).toBe(999);
    expect(clampRefund(-5, 999)).toBe(0);
    expect(clampRefund(500.4, 999)).toBe(500);
  });
});

describe("comps", () => {
  const now = new Date("2026-12-10T00:00:00Z");
  it("is active while open-ended or before the end date", () => {
    expect(isCompActive({ compedAt: now, compEndsAt: null }, now)).toBe(true);
    expect(isCompActive({ compedAt: now, compEndsAt: new Date("2027-01-01") }, now)).toBe(true);
    expect(isCompActive({ compedAt: now, compEndsAt: new Date("2026-12-01") }, now)).toBe(false);
    expect(isCompActive({ compedAt: null, compEndsAt: null }, now)).toBe(false);
  });
});
