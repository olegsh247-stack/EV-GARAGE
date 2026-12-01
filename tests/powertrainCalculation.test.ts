import assert from "node:assert/strict";
import test from "node:test";
import { calculatePersonalUseRecyclingFee } from "../src/lib/import-calculator/recyclingFee.ts";
import { calculatePersonalImportCustoms } from "../src/lib/import-calculator/customsDuty.ts";

const common = {
  manufactureYear: 2024,
  manufactureMonth: 1,
  manufactureDay: 10,
  paymentDate: "2026-11-30",
  personalUseCriteriaConfirmed: true,
  p30Source: "ЭПТС",
};

test("BEV uses documented P30 for recycling fee and aggregate customs", () => {
  const fee = calculatePersonalUseRecyclingFee({
    ...common, powertrain: "BEV", p30PowerKw: 50, engineDisplacementCc: null,
    icePowerKw: null, erevSerialConfirmed: false,
  });
  assert.equal(fee.status, "calculated");
  if (fee.status === "calculated") {
    assert.equal(fee.powerBasis.includes("30-минутная мощность"), true);
    assert.equal(fee.amountRub, 3_400);
  }
  const customs = calculatePersonalImportCustoms({
    powertrain: "BEV", ageCategory: "up_to_3_years", customsValueRub: 2_000_000,
    eurRubRate: 90, engineDisplacementCc: null, p30PowerKw: 50,
    p30Source: "ЭПТС", erevSerialConfirmed: false, declarationDate: "2026-11-30",
  });
  assert.equal(customs.status, "calculated");
  if (customs.status === "calculated") assert.equal(customs.method, "aggregate");
});

test("EREV requires serial-hybrid confirmation for both customs and recycling fee", () => {
  const blockedFee = calculatePersonalUseRecyclingFee({
    ...common, powertrain: "EREV", p30PowerKw: 50, engineDisplacementCc: 1496,
    icePowerKw: 110, erevSerialConfirmed: false,
  });
  assert.equal(blockedFee.status, "blocked");
  const blockedCustoms = calculatePersonalImportCustoms({
    powertrain: "EREV", ageCategory: "up_to_3_years", customsValueRub: 2_000_000,
    eurRubRate: 90, engineDisplacementCc: 1496, p30PowerKw: 50,
    p30Source: "ЭПТС", erevSerialConfirmed: false, declarationDate: "2026-11-30",
  });
  assert.equal(blockedCustoms.status, "blocked");

  const fee = calculatePersonalUseRecyclingFee({
    ...common, powertrain: "EREV", p30PowerKw: 50, engineDisplacementCc: 1496,
    icePowerKw: 110, erevSerialConfirmed: true,
  });
  assert.equal(fee.status, "calculated");
  if (fee.status === "calculated") assert.equal(fee.amountRub, 3_400);
  const customs = calculatePersonalImportCustoms({
    powertrain: "EREV", ageCategory: "up_to_3_years", customsValueRub: 2_000_000,
    eurRubRate: 90, engineDisplacementCc: 1496, p30PowerKw: 50,
    p30Source: "ЭПТС", erevSerialConfirmed: true, declarationDate: "2026-11-30",
  });
  assert.equal(customs.status, "calculated");
});

for (const powertrain of ["PHEV", "HEV"] as const) {
  test(`${powertrain} combines ICE power and P30 for recycling fee and uses unified customs rate`, () => {
    const fee = calculatePersonalUseRecyclingFee({
      ...common, powertrain, p30PowerKw: 10, engineDisplacementCc: 1496,
      icePowerKw: 100, erevSerialConfirmed: false,
    });
    assert.equal(fee.status, "calculated");
    if (fee.status === "calculated") {
      assert.equal(fee.calculatedPowerKw, 110);
      assert.equal(fee.amountRub, 3_400);
      assert.equal(fee.powerBasis.includes("30-минутная мощность"), true);
    }
    const customs = calculatePersonalImportCustoms({
      powertrain, ageCategory: "up_to_3_years", customsValueRub: 2_000_000,
      eurRubRate: 90, engineDisplacementCc: 1496, p30PowerKw: 10,
      p30Source: "ЭПТС", erevSerialConfirmed: false, declarationDate: "2026-11-30",
    });
    assert.equal(customs.status, "calculated");
    if (customs.status === "calculated") assert.equal(customs.method, "unified_rate");
  });
}
