import assert from "node:assert/strict";
import test from "node:test";
import { restoreCalculationSnapshot } from "../src/lib/import-calculator/restoreCalculationSnapshot.ts";
import type { CurrencyRates } from "../src/lib/import-calculator/types.ts";

const rates: CurrencyRates = {
  rateDate: "2026-11-30",
  fetchedAt: "2026-11-30T09:00:00.000Z",
  source: "CBR",
  requestedDate: "2026-11-30",
  isEstimate: false,
  rates: {
    CNY: { nominal: 1, value: 11.5, rubPerUnit: 11.5 },
    USD: { nominal: 1, value: 80, rubPerUnit: 80 },
    EUR: { nominal: 1, value: 90, rubPerUnit: 90 },
  },
};

test("restores saved vehicle, purchase, logistics, dates and calculation rates", () => {
  const restored = restoreCalculationSnapshot({
    vehicle: {
      brand: "Li Auto", model: "L7", trim: "Pro", referenceModelId: 42,
      productionYear: 2025, productionMonth: 3, productionDay: 12,
      powertrain: "EREV", erevSerialConfirmed: true, p30PowerKw: 55,
      engineDisplacementCc: 1496, icePowerKw: 113, motorPeakPowerKw: 330,
      batteryKwh: 42, p30Source: "ЭПТС", p30SourceUrl: "https://example.test/epassport",
    },
    purchase: { amount: 220000, currency: "CNY" },
    logistics: { amount: 13000, currency: "CNY" },
    dates: { customsDeclarationDate: "2026-11-30", recyclingFeePaymentDate: "2026-11-30" },
    personalUseCriteriaConfirmed: true,
  }, { current: rates, customs: rates });

  assert.equal(restored.brandName, "Li Auto");
  assert.equal(restored.modelName, "L7");
  assert.equal(restored.trimName, "Pro");
  assert.equal(restored.selectedModelId, 42);
  assert.equal(restored.manualPowertrain, "EREV");
  assert.equal(restored.erevSerialConfirmed, true);
  assert.equal(restored.personalUseCriteriaConfirmed, true);
  assert.equal(restored.amount, "220000");
  assert.equal(restored.currency, "CNY");
  assert.equal(restored.logisticsAmount, "13000");
  assert.equal(restored.logisticsCurrency, "CNY");
  assert.equal(restored.manualP30, "55");
  assert.equal(restored.sourceName, "ЭПТС");
  assert.equal(restored.sourceUrl, "https://example.test/epassport");
  assert.equal(restored.rates.rateDate, "2026-11-30");
  assert.equal(restored.customsRates.rates.EUR.rubPerUnit, 90);
});

test("invalid or absent snapshot values restore safely without inventing a powertrain", () => {
  const restored = restoreCalculationSnapshot({}, { current: rates, customs: rates });
  assert.equal(restored.manualPowertrain, "");
  assert.equal(restored.selectedModelId, null);
  assert.equal(restored.erevSerialConfirmed, false);
  assert.equal(restored.personalUseCriteriaConfirmed, false);
  assert.equal(restored.currency, "CNY");
  assert.equal(restored.logisticsCurrency, "CNY");
});

test("restores estimated P30 as an estimate rather than converting it into a manual value", () => {
  const restored = restoreCalculationSnapshot({
    vehicle: {
      productionYear: 2025, productionMonth: 3, powertrain: "BEV",
      p30PowerKw: 54, p30Estimated: true, p30PeakPowerKw: 120,
      motorPeakPowerKw: 120, p30Source: "Оценка × 0,45",
      sourceName: "Каталог производителя",
    },
    purchase: {}, logistics: {}, dates: {},
  }, { current: rates, customs: rates });

  assert.equal(restored.manualP30, "");
  assert.equal(restored.motorPowerKw, "120");
  assert.equal(restored.sourceName, "Каталог производителя");
});
