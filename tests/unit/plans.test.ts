import { describe, expect, it } from "vitest";
import { monthStartIST, nextMonthStartIST } from "@/lib/plans";

describe("billing month (IST)", () => {
  it("starts at 00:00 IST on the 1st, i.e. 18:30 UTC the previous day", () => {
    expect(monthStartIST(new Date("2026-12-13T10:00:00Z")).toISOString()).toBe("2026-11-30T18:30:00.000Z");
    expect(nextMonthStartIST(new Date("2026-12-13T10:00:00Z")).toISOString()).toBe("2026-12-31T18:30:00.000Z");
  });
  it("01:00 IST on the 1st already belongs to the new month", () => {
    // 2027-01-01 01:00 IST = 2026-12-31 19:30 UTC
    expect(monthStartIST(new Date("2026-12-31T19:30:00Z")).toISOString()).toBe("2026-12-31T18:30:00.000Z");
  });
  it("23:00 IST on the 31st is still the old month", () => {
    expect(monthStartIST(new Date("2026-12-31T17:30:00Z")).toISOString()).toBe("2026-11-30T18:30:00.000Z");
  });
});
