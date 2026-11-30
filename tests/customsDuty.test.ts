import assert from "node:assert/strict";
import test from "node:test";
import { calculatePersonalImportCustoms } from "../src/lib/import-calculator/customsDuty.ts";

const base = {
  powertrain: "ICE" as const,
  ageCategory: "over_3_to_5_years" as const,
  customsValueRub: 1_500_000,
  eurRubRate: 100,
  engineDisplacementCc: 1_600,
  p30PowerKw: null,
  p30Source: "",
  erevSerialConfirmed: false,
  declarationDate: "2026-11-30",
};

test("3–5 year ICE uses the correct euro-per-cc band and customs fee", () => {
  const result = calculatePersonalImportCustoms(base);
  assert.equal(result.status, "calculated");
  if (result.status !== "calculated") return;
  assert.equal(result.method, "unified_rate");
  assert.equal(result.unifiedPaymentEur, 4_000);
  assert.equal(result.customsFeeRub, 13_541);
  assert.equal(result.totalCustomsRub, 413_541);
});

test("up-to-3-year vehicle uses percentage or minimum per cc, whichever is higher", () => {
  const result = calculatePersonalImportCustoms({
    ...base,
    ageCategory: "up_to_3_years",
    customsValueRub: 1_000_000,
    engineDisplacementCc: 1_600,
  });
  assert.equal(result.status, "calculated");
  if (result.status === "calculated") assert.equal(result.unifiedPaymentEur, 5_600);
});

test("over-5-year vehicle uses the over-5 displacement table", () => {
  const result = calculatePersonalImportCustoms({
    ...base,
    ageCategory: "over_5_years",
    engineDisplacementCc: 3_001,
  });
  assert.equal(result.status, "calculated");
  if (result.status === "calculated") assert.equal(result.unifiedPaymentEur, 17_105.7);
});

test("PHEV uses the unified rate, not the electric aggregate method", () => {
  const result = calculatePersonalImportCustoms({ ...base, powertrain: "PHEV" });
  assert.equal(result.status, "calculated");
  if (result.status === "calculated") assert.equal(result.method, "unified_rate");
});

test("BEV aggregate payment includes 15% duty, P30 excise, 22% VAT and customs fee", () => {
  const result = calculatePersonalImportCustoms({
    ...base,
    powertrain: "BEV",
    engineDisplacementCc: null,
    p30PowerKw: 80,
    p30Source: "ЭПТС",
    erevSerialConfirmed: false,
    customsValueRub: 1_000_000,
  });
  assert.equal(result.status, "calculated");
  if (result.status !== "calculated") return;
  assert.equal(result.customsDutyRub, 150_000);
  assert.equal(result.exciseRub, 6_827);
  assert.equal(result.vatRate, 0.22);
  assert.equal(result.vatRub, 254_502);
  assert.equal(result.customsFeeRub, 4_924);
  assert.equal(result.totalCustomsRub, 416_253);
});

test("BEV at or below 67.5 kW has no excise", () => {
  const result = calculatePersonalImportCustoms({
    ...base,
    powertrain: "BEV",
    engineDisplacementCc: null,
    p30PowerKw: 67.5,
    p30Source: "ЭПТС",
    erevSerialConfirmed: false,
  });
  assert.equal(result.status, "calculated");
  if (result.status === "calculated") assert.equal(result.exciseRub, 0);
});

test("EREV requires P30 evidence and uses the electric traction power", () => {
  const result = calculatePersonalImportCustoms({
    ...base,
    powertrain: "EREV",
    engineDisplacementCc: null,
    p30PowerKw: 90,
    p30Source: "ОТТС",
    erevSerialConfirmed: true,
  });
  assert.equal(result.status, "calculated");
  if (result.status === "calculated") assert.equal(result.method, "aggregate");
});

test("EV is blocked without documentary P30 source", () => {
  const result = calculatePersonalImportCustoms({
    ...base,
    powertrain: "BEV",
    engineDisplacementCc: null,
    p30PowerKw: 80,
    p30Source: "",
  });
  assert.equal(result.status, "blocked");
});

test("ICE and hybrid are blocked without engine displacement", () => {
  const result = calculatePersonalImportCustoms({ ...base, engineDisplacementCc: null });
  assert.equal(result.status, "blocked");
});

test("customs fee thresholds use the 2026 brackets", () => {
  const low = calculatePersonalImportCustoms({ ...base, customsValueRub: 200_000 });
  const next = calculatePersonalImportCustoms({ ...base, customsValueRub: 200_000.01 });
  assert.equal(low.status, "calculated");
  assert.equal(next.status, "calculated");
  if (low.status === "calculated" && next.status === "calculated") {
    assert.equal(low.customsFeeRub, 1_231);
    assert.equal(next.customsFeeRub, 2_462);
  }
});

test("BEV is blocked for years without a published excise schedule", () => {
  const result = calculatePersonalImportCustoms({
    ...base,
    powertrain: "BEV",
    engineDisplacementCc: null,
    p30PowerKw: 80,
    p30Source: "ЭПТС",
    declarationDate: "2029-01-01",
  });
  assert.equal(result.status, "blocked");
});

test("EREV is blocked unless serial architecture is confirmed", () => {
  const result = calculatePersonalImportCustoms({
    ...base,
    powertrain: "EREV",
    engineDisplacementCc: null,
    p30PowerKw: 90,
    p30Source: "ОТТС",
    erevSerialConfirmed: false,
  });
  assert.equal(result.status, "blocked");
});

test("2027 excise uses the legislated 2027 rate", () => {
  const result = calculatePersonalImportCustoms({
    ...base,
    powertrain: "BEV",
    engineDisplacementCc: null,
    p30PowerKw: 80,
    p30Source: "ЭПТС",
    declarationDate: "2027-01-01",
  });
  assert.equal(result.status, "calculated");
  if (result.status === "calculated") assert.equal(result.exciseRub, 7_147);
});

test("2028 excise uses the legislated 2028 rate", () => {
  const result = calculatePersonalImportCustoms({
    ...base,
    powertrain: "BEV",
    engineDisplacementCc: null,
    p30PowerKw: 80,
    p30Source: "ЭПТС",
    declarationDate: "2028-01-01",
  });
  assert.equal(result.status, "calculated");
  if (result.status === "calculated") assert.equal(result.exciseRub, 7_467);
});

test("customs payment is blocked for dates before the loaded 2026 schedules", () => {
  const result = calculatePersonalImportCustoms({
    ...base,
    declarationDate: "2025-12-31",
  });
  assert.equal(result.status, "blocked");
});

