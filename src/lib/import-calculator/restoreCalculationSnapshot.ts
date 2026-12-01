import type { CurrencyRates, ImportCurrency, ReferencePowertrain } from "./types";

type SnapshotObject = Record<string, unknown>;

function asObject(value: unknown): SnapshotObject {
  return value !== null && typeof value === "object" && !Array.isArray(value)
    ? value as SnapshotObject
    : {};
}

function asText(value: unknown): string {
  return value === null || value === undefined ? "" : String(value);
}

function asCurrency(value: unknown): ImportCurrency {
  return value === "USD" || value === "EUR" ? value : "CNY";
}

function asLogisticsCurrency(value: unknown): ImportCurrency | "RUB" {
  return value === "RUB" || value === "USD" || value === "EUR" ? value : "CNY";
}

function asPowertrain(value: unknown): ReferencePowertrain | "" {
  return value === "BEV" || value === "EREV" || value === "PHEV" || value === "HEV" || value === "ICE"
    ? value
    : "";
}

export type RestoredCalculation = {
  brandName: string;
  modelName: string;
  trimName: string;
  selectedModelId: number | null;
  year: string;
  month: string;
  manufactureDay: string;
  manualPowertrain: ReferencePowertrain | "";
  erevSerialConfirmed: boolean;
  personalUseCriteriaConfirmed: boolean;
  amount: string;
  currency: ImportCurrency;
  logisticsAmount: string;
  logisticsCurrency: ImportCurrency | "RUB";
  manualP30: string;
  engineDisplacementCc: string;
  icePowerKw: string;
  motorPowerKw: string;
  batteryKwh: string;
  sourceName: string;
  sourceUrl: string;
  customsDeclarationDate: string;
  paymentDate: string;
  rates: CurrencyRates;
  customsRates: CurrencyRates;
};

export function restoreCalculationSnapshot(
  inputSnapshot: SnapshotObject,
  currencySnapshot: { current: CurrencyRates; customs: CurrencyRates },
): RestoredCalculation {
  const vehicle = asObject(inputSnapshot.vehicle);
  const purchase = asObject(inputSnapshot.purchase);
  const logistics = asObject(inputSnapshot.logistics);
  const dates = asObject(inputSnapshot.dates);
  const modelId = vehicle.referenceModelId;
  return {
    brandName: asText(vehicle.brand),
    modelName: asText(vehicle.model),
    trimName: asText(vehicle.trim),
    selectedModelId: typeof modelId === "number" && Number.isInteger(modelId) ? modelId : null,
    year: asText(vehicle.productionYear),
    month: asText(vehicle.productionMonth),
    manufactureDay: asText(vehicle.productionDay),
    manualPowertrain: asPowertrain(vehicle.powertrain),
    erevSerialConfirmed: vehicle.erevSerialConfirmed === true,
    personalUseCriteriaConfirmed: inputSnapshot.personalUseCriteriaConfirmed === true,
    amount: asText(purchase.amount),
    currency: asCurrency(purchase.currency),
    logisticsAmount: asText(logistics.amount),
    logisticsCurrency: asLogisticsCurrency(logistics.currency),
    manualP30: vehicle.p30Estimated === true ? "" : asText(vehicle.p30PowerKw),
    engineDisplacementCc: asText(vehicle.engineDisplacementCc),
    icePowerKw: asText(vehicle.icePowerKw),
    motorPowerKw: asText(vehicle.p30PeakPowerKw ?? vehicle.motorPeakPowerKw),
    batteryKwh: asText(vehicle.batteryKwh),
    sourceName: asText(vehicle.sourceName ?? vehicle.p30Source),
    sourceUrl: asText(vehicle.p30SourceUrl),
    customsDeclarationDate: asText(dates.customsDeclarationDate),
    paymentDate: asText(dates.recyclingFeePaymentDate),
    rates: currencySnapshot.current,
    customsRates: currencySnapshot.customs,
  };
}
