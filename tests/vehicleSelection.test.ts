import assert from "node:assert/strict";
import test from "node:test";
import {
  findModelCandidates,
  findTrimCandidates,
  matchesProductionPeriod,
  resolveModelSelection,
} from "../src/lib/import-calculator/vehicleSelection.ts";
import type { VehicleReferenceModel, VehicleReferenceTrim } from "../src/lib/import-calculator/types.ts";

const model = (overrides: Partial<VehicleReferenceModel> = {}): VehicleReferenceModel => ({
  id: 1, brandId: 1, brandName: "BMW", name: "X3", generation: "G01 LCI",
  modelCode: "G01", bodyStyle: "SUV", facelift: "LCI", market: "Global",
  productionYearFrom: 2017, productionMonthFrom: 1,
  productionYearTo: 2024, productionMonthTo: 7,
  photoUrl: null, catalogUrl: null, ...overrides,
});

const trim = (overrides: Partial<VehicleReferenceTrim> = {}): VehicleReferenceTrim => ({
  id: 1, modelId: 1, brandName: "BMW", modelName: "X3", generation: "G01 LCI",
  name: "xDrive20i", productionYearFrom: 2022, productionMonthFrom: 1,
  productionYearTo: 2024, productionMonthTo: 7, powertrainType: "ICE",
  engineDisplacementCc: 1998, icePowerKw: 135, icePowerHp: 184,
  motorPowerKw: null, motorPowerHp: null, motorPowerP30Kw: null,
  batteryKwh: null, drivetrain: "AWD", dataStatus: "verified",
  confidence: 1, verifiedAt: null, ...overrides,
});

test("transition year with month selects only the generation in production", () => {
  const candidates = [
    model(),
    model({ id: 2, generation: "G45", modelCode: "G45", facelift: null,
      productionYearFrom: 2024, productionMonthFrom: 8, productionYearTo: null, productionMonthTo: null }),
  ];
  assert.deepEqual(findModelCandidates(candidates, "X3", 1, 2024, 7).map((item) => item.id), [1]);
  assert.deepEqual(findModelCandidates(candidates, "X3", 1, 2024, 8).map((item) => item.id), [2]);
});

test("year-only transition intentionally retains both candidates and requires a choice", () => {
  const candidates = findModelCandidates([
    model(),
    model({ id: 2, generation: "G45", productionYearFrom: 2024, productionMonthFrom: 8,
      productionYearTo: null, productionMonthTo: null }),
  ], "X3", 1, 2024, null);
  assert.equal(candidates.length, 2);
  assert.deepEqual(resolveModelSelection(candidates, null), {
    selectedModel: null, requiresChoice: true, choicePending: true,
  });
  assert.equal(resolveModelSelection(candidates, 2).selectedModel?.generation, "G45");
});

test("a stale or foreign selected model id never resolves", () => {
  const candidates = [model()];
  assert.equal(resolveModelSelection(candidates, 99).selectedModel, null);
});

test("trim candidates are constrained to the selected generation and production interval", () => {
  const trims = [
    trim(),
    trim({ id: 2, modelId: 2, generation: "G45", productionYearFrom: 2024,
      productionMonthFrom: 8, productionYearTo: null, productionMonthTo: null }),
  ];
  assert.deepEqual(findTrimCandidates(trims, 2024, 8, 2).map((item) => item.id), [2]);
  assert.deepEqual(findTrimCandidates(trims, 2024, 8, 1), []);
});

test("open production bounds and invalid years are handled safely", () => {
  assert.equal(matchesProductionPeriod({ productionYearFrom: null, productionMonthFrom: null,
    productionYearTo: null, productionMonthTo: null }, 2024, null), true);
  assert.equal(matchesProductionPeriod(model(), Number.NaN, null), false);
});
