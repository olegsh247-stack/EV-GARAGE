export type ImportCurrency = "CNY" | "USD" | "EUR";
export type ReferencePowertrain = "BEV" | "EREV" | "PHEV" | "HEV" | "ICE";
export type ReferenceDataStatus =
  | "incomplete"
  | "needs_review"
  | "verified"
  | "archived";

export type VehicleReferenceBrand = {
  id: number;
  name: string;
  country: string | null;
};

export type VehicleReferenceModel = {
  id: number;
  brandId: number;
  brandName: string;
  name: string;
  generation: string | null;
  modelCode: string | null;
  bodyStyle: string | null;
  facelift: string | null;
  market: string | null;
  productionYearFrom: number | null;
  productionMonthFrom: number | null;
  productionYearTo: number | null;
  productionMonthTo: number | null;
  photoUrl: string | null;
  catalogUrl: string | null;
};

export type VehicleReferenceTrim = {
  id: number;
  modelId: number;
  brandName: string;
  modelName: string;
  generation: string | null;
  name: string;
  productionYearFrom: number | null;
  productionMonthFrom: number | null;
  productionYearTo: number | null;
  productionMonthTo: number | null;
  powertrainType: ReferencePowertrain;
  engineDisplacementCc: number | null;
  icePowerKw: number | null;
  icePowerHp: number | null;
  motorPowerKw: number | null;
  motorPowerHp: number | null;
  motorPowerP30Kw: number | null;
  batteryKwh: number | null;
  drivetrain: string | null;
  dataStatus: ReferenceDataStatus;
  confidence: number | null;
  verifiedAt: string | null;
};

export type CurrencyRate = {
  nominal: number;
  value: number;
  rubPerUnit: number;
};

export type CurrencyRates = {
  rateDate: string;
  fetchedAt: string;
  source: string;
  requestedDate: string | null;
  isEstimate: boolean;
  rates: Record<ImportCurrency, CurrencyRate>;
};
