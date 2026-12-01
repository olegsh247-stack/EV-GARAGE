import type { VehicleReferenceModel, VehicleReferenceTrim } from "./types";

type ProductionPeriod = {
  productionYearFrom: number | null;
  productionMonthFrom: number | null;
  productionYearTo: number | null;
  productionMonthTo: number | null;
};

export function matchesProductionPeriod(
  item: ProductionPeriod,
  year: number,
  month: number | null,
): boolean {
  if (!Number.isInteger(year)) return false;
  const afterStart = item.productionYearFrom === null ||
    year > item.productionYearFrom ||
    (year === item.productionYearFrom &&
      (month === null || item.productionMonthFrom === null || month >= item.productionMonthFrom));
  const beforeEnd = item.productionYearTo === null ||
    year < item.productionYearTo ||
    (year === item.productionYearTo &&
      (month === null || item.productionMonthTo === null || month <= item.productionMonthTo));
  return afterStart && beforeEnd;
}

export function findModelCandidates(
  models: VehicleReferenceModel[],
  modelName: string,
  brandId: number | null,
  year: number,
  month: number | null,
): VehicleReferenceModel[] {
  return models.filter((item) =>
    item.name.toLowerCase() === modelName.trim().toLowerCase() &&
    (brandId === null || item.brandId === brandId) &&
    matchesProductionPeriod(item, year, month),
  );
}

export function resolveModelSelection(
  candidates: VehicleReferenceModel[],
  selectedModelId: number | null,
): { selectedModel: VehicleReferenceModel | null; requiresChoice: boolean; choicePending: boolean } {
  const selectedModel = selectedModelId === null
    ? (candidates.length === 1 ? candidates[0] : null)
    : candidates.find((item) => item.id === selectedModelId) ?? null;
  const requiresChoice = candidates.length > 1;
  return {
    selectedModel,
    requiresChoice,
    choicePending: requiresChoice && selectedModel === null,
  };
}

export function findTrimCandidates(
  trims: VehicleReferenceTrim[],
  year: number,
  month: number | null,
  modelId: number | null,
): VehicleReferenceTrim[] {
  return trims.filter((item) =>
    matchesProductionPeriod(item, year, month) &&
    (modelId === null || item.modelId === modelId),
  );
}
