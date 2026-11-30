import assert from "node:assert/strict";
import test from "node:test";
import { classifyCustomsAge } from "../src/lib/import-calculator/customsAge.ts";

function category(year: number, month: number | null, declaration: string, day?: number | null) {
  const result = classifyCustomsAge(year, month, declaration, day);
  if (result.status !== "calculated") throw new Error(JSON.stringify(result));
  return result.category;
}

test("month/year without day uses the 15th", () => {
  const result = classifyCustomsAge(2023, 4, "2026-04-15");
  assert.equal(result.status, "calculated");
  if (result.status === "calculated") {
    assert.equal(result.manufactureDate, "15.04.2023");
    assert.equal(result.dateBasis, "month_15th");
    assert.equal(result.category, "up_to_3_years");
  }
});

test("year only uses July 1", () => {
  const result = classifyCustomsAge(2023, null, "2026-06-30");
  assert.equal(result.status, "calculated");
  if (result.status === "calculated") assert.equal(result.category, "up_to_3_years");
  const calculated = classifyCustomsAge(2023, null, "2026-07-01");
  assert.equal(calculated.status, "calculated");
  if (calculated.status === "calculated") {
    assert.equal(calculated.manufactureDate, "01.07.2023");
    assert.equal(calculated.dateBasis, "year_july_1");
    assert.equal(calculated.category, "up_to_3_years");
  }
});

test("exact 3-year anniversary remains in up-to-3 category", () => {
  assert.equal(category(2023, 4, "2026-04-15", 15), "up_to_3_years");
});

test("one day after 3-year anniversary moves to 3–5 category", () => {
  assert.equal(category(2023, 4, "2026-04-16", 15), "over_3_to_5_years");
});

test("exact 5-year anniversary remains in 3–5 category", () => {
  assert.equal(category(2021, 4, "2026-04-15", 15), "over_3_to_5_years");
});

test("one day after 5-year anniversary moves to over-5 category", () => {
  assert.equal(category(2021, 4, "2026-04-16", 15), "over_5_years");
});

test("month without day uses the 15th, including at the boundary", () => {
  assert.equal(category(2023, 2, "2026-02-15"), "up_to_3_years");
  assert.equal(category(2023, 2, "2026-02-16"), "over_3_to_5_years");
});

test("exact day takes precedence over the 15th fallback", () => {
  const result = classifyCustomsAge(2023, 4, "2026-04-14", 14);
  assert.equal(result.status, "calculated");
  if (result.status === "calculated") assert.equal(result.category, "up_to_3_years");
});

test("future manufacture date is blocked", () => {
  assert.equal(classifyCustomsAge(2027, null, "2026-11-30").status, "blocked");
});

test("day cannot be supplied without month", () => {
  assert.equal(classifyCustomsAge(2023, null, "2026-11-30", 10).status, "blocked");
});

test("leap-day anniversary is clamped to the last day of February", () => {
  assert.equal(category(2020, 2, "2023-02-28", 29), "up_to_3_years");
  assert.equal(category(2020, 2, "2023-03-01", 29), "over_3_to_5_years");
});

test("invalid calendar dates are blocked", () => {
  assert.equal(classifyCustomsAge(2023, 2, "2026-02-30").status, "blocked");
});
