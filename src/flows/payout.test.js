import { describe, it, expect } from "vitest";
import { quote, shareOf, toMinor, naira, nairaExact, MINIMUM_MINOR, FEE_RATE } from "./payout.js";

describe("what a withdrawal costs", () => {
  it("takes 1 percent and hands over the rest", () => {
    const q = quote(2000000);
    expect(q.fee).toBe(20000);
    expect(q.lands).toBe(2000000 - 20000 - 5000);
  });

  it("adds the stamp duty at ₦10,000 and not a kobo below", () => {
    expect(quote(999900).duty).toBe(0);
    expect(quote(1000000).duty).toBe(5000);
  });

  it("never hands over more than was asked for", () => {
    for (const amount of [0, 1, 199999, 200000, 1000000, 50000000, 1e9]) {
      const q = quote(amount);
      expect(q.lands).toBeLessThanOrEqual(q.asked);
      expect(q.lands).toBeGreaterThanOrEqual(0);
      expect(q.fee + q.duty + q.lands).toBe(q.asked);
    }
  });

  it("flags anything under the minimum rather than quietly taking it", () => {
    expect(quote(MINIMUM_MINOR - 1).belowMinimum).toBe(true);
    expect(quote(MINIMUM_MINOR).belowMinimum).toBe(false);
    expect(quote(0).belowMinimum).toBe(false);
  });

  it("survives rubbish instead of a number", () => {
    for (const bad of [NaN, Infinity, -Infinity, null, undefined, "lots", {}, -500]) {
      const q = quote(bad);
      expect(Number.isFinite(q.lands)).toBe(true);
      expect(q.lands).toBe(0);
      expect(naira(q.lands)).toBe("₦0");
    }
  });

  it("takes its share of what is available, not of what was earned", () => {
    expect(shareOf(4000000, 25)).toBe(1000000);
    expect(shareOf(4000000, 100)).toBe(4000000);
    expect(shareOf(0, 100)).toBe(0);
  });

  it("prints naira without a decimal or a stray entity", () => {
    expect(naira(2000000)).toBe("₦20,000");
    expect(naira(5000)).toBe("₦50");
    expect(naira(199999)).toBe("₦2,000");
  });

  // A one percent fee lands on a half naira about half the time, and a
  // breakdown whose rows do not add up is a breakdown somebody can
  // prove wrong with a calculator.
  it("shows the kobo, so the rows add up on the page", () => {
    expect(nairaExact(1435000)).toBe("₦14,350.00");
    expect(nairaExact(14350)).toBe("₦143.50");
    expect(nairaExact(1415650)).toBe("₦14,156.50");
    expect(nairaExact(0)).toBe("₦0.00");
    expect(nairaExact(5)).toBe("₦0.05");
  });

  it("adds up exactly as printed, at every amount", () => {
    for (const amount of [200000, 999900, 1000000, 1435000, 3820000, 99999999]) {
      const q = quote(amount);
      const sum = q.fee + q.duty + q.lands;
      expect(nairaExact(sum)).toBe(nairaExact(q.asked));
    }
  });

  it("survives rubbish without printing one", () => {
    for (const bad of [NaN, Infinity, null, undefined, "lots", -5]) {
      expect(nairaExact(bad)).toBe("₦0.00");
    }
  });

  it("is one percent, so a change to the rate is a change to this test", () => {
    expect(FEE_RATE).toBe(0.01);
  });
});

describe("reading an amount somebody typed", () => {
  it("keeps the kobo after a decimal point instead of eating it", () => {
    expect(toMinor("100.00")).toBe(10000);
    expect(toMinor("100.5")).toBe(10050);
    expect(toMinor("100.55")).toBe(10055);
    expect(toMinor("100")).toBe(10000);
  });

  it("reads a figure copied off the screen above it", () => {
    expect(toMinor("₦5,000.00")).toBe(500000);
    expect(toMinor("₦14,350.00")).toBe(1435000);
  });

  it("is zero for nothing, letters and a bare point", () => {
    for (const nonsense of ["", " ", "abc", ".", null, undefined]) {
      expect(toMinor(nonsense)).toBe(0);
    }
  });

  it("never returns a negative, because a minus is not a digit", () => {
    expect(toMinor("-5000")).toBe(500000);
  });

  it("takes the first point and drops the rest", () => {
    expect(toMinor("1.2.3")).toBe(123);
  });

  it("stops at twelve naira digits, so the total stays an exact integer", () => {
    const wall = toMinor("9".repeat(40));
    expect(Number.isSafeInteger(wall)).toBe(true);
    expect(String(wall)).not.toContain("e");
    const bill = quote(wall);
    expect(bill.fee + bill.duty + bill.lands).toBe(bill.asked);
  });

  it("ignores more than two digits of kobo rather than inventing a float", () => {
    expect(toMinor("10.999")).toBe(1099);
    expect(Number.isInteger(toMinor("10.999"))).toBe(true);
  });
});
