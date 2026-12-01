"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { calculatePersonalUseRecyclingFee } from "@/lib/import-calculator/recyclingFee";
import { calculatePersonalImportCustoms, type CustomsPaymentResult } from "@/lib/import-calculator/customsDuty";
import { classifyCustomsAge } from "@/lib/import-calculator/customsAge";
import { findModelCandidates, findTrimCandidates, resolveModelSelection } from "@/lib/import-calculator/vehicleSelection";
import { restoreCalculationSnapshot } from "@/lib/import-calculator/restoreCalculationSnapshot";
import type { DromCatalogResult } from "@/lib/import-calculator/dromCatalog";
import type {
  CurrencyRates,
  ImportCurrency,
  ReferencePowertrain,
  VehicleReferenceBrand,
  VehicleReferenceModel,
  VehicleReferenceTrim,
} from "@/lib/import-calculator/types";

const months = [
  "Январь", "Февраль", "Март", "Апрель", "Май", "Июнь",
  "Июль", "Август", "Сентябрь", "Октябрь", "Ноябрь", "Декабрь",
];

type LogisticsCurrency = ImportCurrency | "RUB";
type CalculationCurrencySnapshot = { current: CurrencyRates; customs: CurrencyRates };

const currencyLabels: Record<ImportCurrency, string> = {
  CNY: "Китайский юань (CNY)",
  USD: "Доллар США (USD)",
  EUR: "Евро (EUR)",
};

const logisticsCurrencyLabels: Record<LogisticsCurrency, string> = {
  ...currencyLabels,
  RUB: "Российский рубль (RUB)",
};

const powertrainLabels: Record<ReferencePowertrain, string> = {
  BEV: "Электромобиль (BEV)",
  EREV: "Последовательный гибрид (EREV)",
  PHEV: "Подключаемый гибрид (PHEV)",
  HEV: "Гибрид (HEV)",
  ICE: "ДВС",
};

function localDateInputValue(date = new Date()): string {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Europe/Moscow",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(date);
  const values = Object.fromEntries(parts.map((part) => [part.type, part.value]));
  return `${values.year}-${values.month}-${values.day}`;
}

const inputClass =
  "mt-1 w-full rounded-lg border border-line bg-white px-3 py-2.5 text-sm text-ink outline-none focus:border-charge";
const labelClass = "block text-xs font-medium text-ink-soft";

export function ImportCalculatorForm() {
  const [brandName, setBrandName] = useState("");
  const [modelName, setModelName] = useState("");
  const [trimName, setTrimName] = useState("");
  const [selectedModelId, setSelectedModelId] = useState<number | null>(null);
  const [modelChoiceConfirmed, setModelChoiceConfirmed] = useState(false);
  const [brands, setBrands] = useState<VehicleReferenceBrand[]>([]);
  const [models, setModels] = useState<VehicleReferenceModel[]>([]);
  const [trims, setTrims] = useState<VehicleReferenceTrim[]>([]);
  const [dromCatalog, setDromCatalog] = useState<DromCatalogResult | null>(null);
  const [dromLoading, setDromLoading] = useState(false);
  const [dromError, setDromError] = useState("");
  const [selectedDromGenerationId, setSelectedDromGenerationId] = useState<string | null>(null);
  const [selectedDromVariantId, setSelectedDromVariantId] = useState<string | null>(null);
  const [manualPowertrain, setManualPowertrain] = useState<ReferencePowertrain | "">("");
  const [erevSerialConfirmed, setErevSerialConfirmed] = useState(false);
  const [year, setYear] = useState(String(new Date().getFullYear()));
  const [month, setMonth] = useState("");
  const [manufactureDay, setManufactureDay] = useState("");
  const [customsDeclarationDate, setCustomsDeclarationDate] = useState(() => localDateInputValue());
  const [paymentDate, setPaymentDate] = useState(() => localDateInputValue());
  const [amount, setAmount] = useState("");
  const [currency, setCurrency] = useState<ImportCurrency>("CNY");
  const [logisticsAmount, setLogisticsAmount] = useState("1000");
  const [logisticsCurrency, setLogisticsCurrency] = useState<LogisticsCurrency>("CNY");
  const [manualP30, setManualP30] = useState("");
  const [engineDisplacementCc, setEngineDisplacementCc] = useState("");
  const [icePowerKw, setIcePowerKw] = useState("");
  const [motorPowerKw, setMotorPowerKw] = useState("");
  const [batteryKwh, setBatteryKwh] = useState("");
  const [sourceName, setSourceName] = useState("");
  const [sourceUrl, setSourceUrl] = useState("");
  const [rates, setRates] = useState<CurrencyRates | null>(null);
  const [customsRates, setCustomsRates] = useState<CurrencyRates | null>(null);
  const [rateError, setRateError] = useState("");
  const [loadingRates, setLoadingRates] = useState(false);
  const [savingReference, setSavingReference] = useState(false);
  const [saveMessage, setSaveMessage] = useState("");
  const [saveError, setSaveError] = useState("");
  const [calculationHistory, setCalculationHistory] = useState<Array<{
    id: string;
    inputSnapshot: Record<string, unknown>;
    currencySnapshot: CalculationCurrencySnapshot;
    resultSnapshot: Record<string, unknown>;
    createdAt: string;
  }>>([]);
  const [historyError, setHistoryError] = useState("");
  const [calculationMessage, setCalculationMessage] = useState("");
  const [calculationError, setCalculationError] = useState("");
  const lastAutoCalculationKey = useRef("");

  function resetVehicleInputs() {
    setManualPowertrain("");
    setMonth("");
    setManufactureDay("");
    setManualP30("");
    setEngineDisplacementCc("");
    setIcePowerKw("");
    setMotorPowerKw("");
    setBatteryKwh("");
    setSourceName("");
    setSourceUrl("");
    setErevSerialConfirmed(false);
    setLogisticsAmount("1000");
    setRates(null);
    setCustomsRates(null);
    setCalculationMessage("");
    setCalculationError("");
  }

  useEffect(() => {
    let active = true;
    fetch("/api/admin/calculator/calculations", { cache: "no-store" })
      .then((response) => response.ok ? response.json() : Promise.reject(new Error("Не удалось загрузить историю расчётов")))
      .then((data: { calculations: typeof calculationHistory }) => {
        if (active) setCalculationHistory(data.calculations ?? []);
      })
      .catch((error) => {
        if (active) setHistoryError(error instanceof Error ? error.message : "Ошибка загрузки истории");
      });
    return () => { active = false; };
  }, []);

  async function refreshRatesAndCalculate() {
    if (!selectedDromGenerationId && modelCandidates.length > 1 && !selectedModel) {
      setCalculationError("Сначала выбери поколение / кузов / рестайлинг для указанного года.");
      return;
    }
    setLoadingRates(true);
    setRateError("");
    setCalculationError("");
    setCalculationMessage("");
    setCustomsRates(null);
    let freshRatesReceived = false;
    try {
      const response = await fetch("/api/admin/calculator/vehicles?type=rates", {
        cache: "no-store",
        headers: { Accept: "application/json" },
      });
      if (!response.ok) throw new Error("Не удалось получить актуальный курс ЦБ. Повтори попытку.");
      const data = (await response.json()) as CurrencyRates;
      freshRatesReceived = true;
      setRates(data);

      const customsRateResponse = await fetch(
        `/api/admin/calculator/vehicles?type=customs-rates&date=${encodeURIComponent(customsDeclarationDate)}`,
        { cache: "no-store", headers: { Accept: "application/json" } },
      );
      if (!customsRateResponse.ok) {
        const errorData = await customsRateResponse.json().catch(() => ({}));
        throw new Error(errorData.error ?? "Не удалось получить курс ЦБ на дату таможенного оформления.");
      }
      const customsRateData = (await customsRateResponse.json()) as CurrencyRates;
      setCustomsRates(customsRateData);

      const enteredAmount = Number(amount.replace(",", "."));
      const validAmount = Number.isFinite(enteredAmount) && enteredAmount > 0;
      const vehiclePriceRub = validAmount
        ? enteredAmount * data.rates[currency].rubPerUnit
        : null;
      const customsValueRub = validAmount
        ? enteredAmount * customsRateData.rates[currency].rubPerUnit
        : null;
      const enteredLogistics = Number(logisticsAmount.replace(",", "."));
      const validLogistics = logisticsAmount.trim() !== "" && Number.isFinite(enteredLogistics) && enteredLogistics > 0;
      const logisticsRub = !validLogistics
        ? null
        : logisticsCurrency === "RUB"
          ? enteredLogistics
          : enteredLogistics * customsRateData.rates[logisticsCurrency].rubPerUnit;

      let customsPayment: CustomsPaymentResult = {
        status: "blocked",
        reason: !validAmount
          ? "Укажи цену автомобиля для расчёта таможенных платежей."
          : !powertrain
            ? "Укажи тип силовой установки."
            : customsAge.status === "blocked"
              ? customsAge.reason
              : "Не удалось определить таможенные платежи.",
      };
      if (validAmount && powertrain && customsAge.status === "calculated" && customsValueRub !== null) {
        customsPayment = calculatePersonalImportCustoms({
          powertrain,
          ageCategory: customsAge.category,
          customsValueRub,
          eurRubRate: customsRateData.rates.EUR.rubPerUnit,
          engineDisplacementCc: engineDisplacementValue,
          p30PowerKw: p30Valid ? p30Value : null,
          p30Source: p30SourceLabel,
          erevSerialConfirmed,
          declarationDate: customsDeclarationDate,
        });
      }

      const customsTotal = customsPayment.status === "calculated"
        ? customsPayment.totalCustomsRub
        : null;
      const recyclingFeeRub = recyclingFee?.status === "calculated" ? recyclingFee.amountRub : null;
      const totalCustomsPaymentsRub = customsTotal !== null && recyclingFeeRub !== null
        ? customsTotal + recyclingFeeRub
        : null;
      const totalBeforeRecycling = customsValueRub !== null && customsTotal !== null && logisticsRub !== null
        ? customsValueRub + logisticsRub + customsTotal
        : null;
      const totalImportCostRub = customsValueRub !== null && logisticsRub !== null && totalCustomsPaymentsRub !== null
        ? customsValueRub + logisticsRub + totalCustomsPaymentsRub
        : null;

      const inputSnapshot = {
        vehicle: {
          brand: brandName.trim(),
          model: modelName.trim(),
          generation: selectedModel?.generation ?? selectedDromGeneration?.label ?? null,
          modelCode: selectedModel?.modelCode ?? null,
          bodyStyle: selectedModel?.bodyStyle ?? null,
          facelift: selectedModel?.facelift ?? null,
          market: selectedModel?.market ?? null,
          modelProductionYearFrom: selectedModel?.productionYearFrom ?? null,
          modelProductionMonthFrom: selectedModel?.productionMonthFrom ?? null,
          modelProductionYearTo: selectedModel?.productionYearTo ?? null,
          modelProductionMonthTo: selectedModel?.productionMonthTo ?? null,
          referenceModelId: selectedModel?.id ?? null,
          modelCatalogUrl: selectedModel?.catalogUrl ?? selectedDromGeneration?.url ?? null,
          modelPhotoUrl: selectedModel?.photoUrl ?? selectedDromGeneration?.photoUrl ?? null,
          dromVariantUrl: selectedDromVariant?.url ?? null,
          trim: trimName.trim(),
          referenceTrimId: verifiedTrim?.id ?? null,
          referenceDataStatus: selectedTrim?.dataStatus ?? "manual",
          productionYear: Number(year),
          productionMonth: month ? Number(month) : null,
          productionDay: manufactureDay.trim() ? Number(manufactureDay) : null,
          powertrain,
          p30PowerKw: p30Valid ? p30Value : null,
          p30Estimated: p30IsEstimated,
          p30PeakPowerKw: peakMotorPowerValue,
          p30Source: p30SourceLabel || null,
          sourceName: sourceName.trim(),
          p30SourceUrl: sourceUrl.trim() || null,
          erevSerialConfirmed,
          engineDisplacementCc: engineDisplacementValue,
          icePowerKw: icePowerValue,
          motorPeakPowerKw: motorPowerKw ? Number(motorPowerKw) : null,
          batteryKwh: batteryKwh ? Number(batteryKwh) : null,
        },
        purchase: {
          amount: validAmount ? enteredAmount : null,
          currency,
          source: "user_input",
          sourceUrl: null,
        },
        logistics: {
          amount: validLogistics ? enteredLogistics : null,
          currency: logisticsCurrency,
        },
        dates: { customsDeclarationDate, recyclingFeePaymentDate: paymentDate },
      };
      const currencySnapshot = { current: data, customs: customsRateData };
      const resultSnapshot = {
        vehiclePriceRub,
        customsValueRub,
        customsPayment,
        logisticsRub,
        recyclingFee,
        totalBeforeRecycling,
        totalCustomsPaymentsRub,
        totalImportCostRub,
      };
      const savedResponse = await fetch("/api/admin/calculator/calculations", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          inputSnapshot,
          currencySnapshot,
          resultSnapshot,
        }),
      });
      const savedData = await savedResponse.json().catch(() => ({}));
      if (!savedResponse.ok) {
        throw new Error(savedData.error ?? "Курсы получены, но сохранить расчёт не удалось.");
      }

      const savedCalculation = {
        id: String(savedData.calculation.id),
        inputSnapshot,
        currencySnapshot,
        resultSnapshot,
        createdAt: savedData.calculation.createdAt,
      };
      setCalculationHistory((current) => [savedCalculation, ...current].slice(0, 20));
      setCalculationMessage(`Расчёт №${savedCalculation.id} сохранён вместе с курсами ЦБ и таможенным расчётом.`);
    } catch (error) {
      const message = error instanceof Error ? error.message : "Не удалось выполнить расчёт";
      if (freshRatesReceived) {
        setCalculationError(message);
      } else {
        setRates(null);
        setCustomsRates(null);
        setRateError(message);
      }
    } finally {
      setLoadingRates(false);
    }
  }

  useEffect(() => {
    let active = true;
    const params = new URLSearchParams({ type: "brands", q: brandName });
    fetch(`/api/admin/calculator/vehicles?${params}`)
      .then((response) => response.ok ? response.json() : Promise.reject(new Error("Не удалось загрузить марки")))
      .then((data: { brands: VehicleReferenceBrand[] }) => {
        if (active) setBrands(data.brands ?? []);
      })
      .catch(() => {
        if (active) setBrands([]);
      });
    return () => {
      active = false;
    };
  }, [brandName]);

  useEffect(() => {
    const brand = brandName.trim();
    const model = modelName.trim();
    const productionYear = Number(year);
    if (!brand || !model || !Number.isInteger(productionYear) || productionYear < 1900 || productionYear > 2200) {
      return;
    }

    const controller = new AbortController();
    const params = new URLSearchParams({ type: "drom-catalog", brand, model, year: String(productionYear) });
    fetch(`/api/admin/calculator/vehicles?${params}`, { cache: "no-store", signal: controller.signal })
      .then(async (response) => {
        const data = await response.json().catch(() => ({}));
        if (!response.ok) throw new Error(data.error ?? "Не удалось получить каталог Drom.");
        return data as DromCatalogResult;
      })
      .then((data) => {
        setDromCatalog(data);
        if (data.generations.length === 1) setSelectedDromGenerationId(data.generations[0].id);
      })
      .catch((error) => {
        if (error instanceof Error && error.name !== "AbortError") {
          setDromError(error.message || "Не удалось получить каталог Drom.");
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) setDromLoading(false);
      });
    return () => controller.abort();
  }, [brandName, modelName, year]);

  const selectedBrand = useMemo(
    () => brands.find((item) => item.name.toLowerCase() === brandName.trim().toLowerCase()) ?? null,
    [brands, brandName],
  );

  useEffect(() => {
    let active = true;
    const params = new URLSearchParams({ type: "models", q: modelName });
    if (selectedBrand) params.set("brandId", String(selectedBrand.id));
    fetch(`/api/admin/calculator/vehicles?${params}`)
      .then((response) => response.ok ? response.json() : Promise.reject(new Error("Не удалось загрузить модели")))
      .then((data: { models: VehicleReferenceModel[] }) => {
        if (active) {
          setModels(data.models ?? []);
          setSelectedModelId((current) => current !== null && (data.models ?? []).some((item) => item.id === current) ? current : null);
        }
      })
      .catch(() => {
        if (active) setModels([]);
      });
    return () => {
      active = false;
    };
  }, [modelName, selectedBrand, selectedModelId]);

  const modelCandidates = findModelCandidates(
    models,
    modelName,
    selectedBrand?.id ?? null,
    Number(year),
    month ? Number(month) : null,
  );

  const { selectedModel, requiresChoice: requiresModelChoice } = resolveModelSelection(
    modelCandidates,
    selectedModelId,
  );
  const modelChoicePending = !dromCatalog?.generations.length && requiresModelChoice && (!selectedModel || !modelChoiceConfirmed);
  const trimCandidates = findTrimCandidates(
    trims,
    Number(year),
    month ? Number(month) : null,
    selectedModel?.id ?? null,
  );

  const selectedDromGeneration = dromCatalog?.generations.find((item) => item.id === selectedDromGenerationId) ?? null;
  const selectedDromVariant = selectedDromGeneration?.variants.find((item) => item.id === selectedDromVariantId) ?? null;
  const dromChoicePending = Boolean(
    dromCatalog?.generations.length &&
    (!selectedDromGeneration || (selectedDromGeneration.variants.length > 0 && !selectedDromVariantId)),
  );


  const selectedTrim = selectedDromVariant ? null : trimCandidates.find((item) =>
    item.name.toLowerCase() === trimName.trim().toLowerCase() &&
    (!selectedModel || item.modelId === selectedModel.id),
  ) ?? null;

  useEffect(() => {
    let active = true;
    const params = new URLSearchParams({ type: "trims", q: trimName });
    if (selectedModel) params.set("modelId", String(selectedModel.id));
    fetch(`/api/admin/calculator/vehicles?${params}`)
      .then((response) => response.ok ? response.json() : Promise.reject(new Error("Не удалось загрузить комплектации")))
      .then((data: { trims: VehicleReferenceTrim[] }) => {
        if (active) setTrims(data.trims ?? []);
      })
      .catch(() => {
        if (active) setTrims([]);
      });
    return () => {
      active = false;
    };
  }, [trimName, selectedModel]);

  function restoreHistoryCalculation(item: (typeof calculationHistory)[number]) {
    const restored = restoreCalculationSnapshot(item.inputSnapshot, item.currencySnapshot);
    setBrandName(restored.brandName);
    setModelName(restored.modelName);
    setTrimName(restored.trimName);
    setSelectedModelId(restored.selectedModelId);
    setModelChoiceConfirmed(restored.selectedModelId !== null);
    setYear(restored.year);
    setMonth(restored.month);
    setManufactureDay(restored.manufactureDay);
    setManualPowertrain(restored.manualPowertrain);
    setErevSerialConfirmed(restored.erevSerialConfirmed);
    setAmount(restored.amount);
    setCurrency(restored.currency);
    setLogisticsAmount(restored.logisticsAmount);
    setLogisticsCurrency(restored.logisticsCurrency);
    setManualP30(restored.manualP30);
    setEngineDisplacementCc(restored.engineDisplacementCc);
    setIcePowerKw(restored.icePowerKw);
    setMotorPowerKw(restored.motorPowerKw);
    setBatteryKwh(restored.batteryKwh);
    setSourceName(restored.sourceName);
    setSourceUrl(restored.sourceUrl);
    setCustomsDeclarationDate(restored.customsDeclarationDate);
    setPaymentDate(restored.paymentDate);
    setRates(restored.rates);
    setCustomsRates(restored.customsRates);
    setRateError("");
    setCalculationError("");
    setCalculationMessage(`Расчёт №${item.id} восстановлен. Проверь данные и при необходимости обнови курсы перед новым расчётом.`);
  }

  async function saveReferenceVehicle() {
    setSavingReference(true);
    setSaveMessage("");
    setSaveError("");
    try {
      if (!brandName.trim() || !modelName.trim() || !trimName.trim() || !powertrain || !sourceName.trim()) {
        throw new Error("Заполни марку, модель, комплектацию, тип силовой установки и источник данных.");
      }
      const response = await fetch("/api/admin/calculator/vehicles", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          brand: brandName,
          model: modelName,
          generation: selectedModel?.generation ?? selectedDromGeneration?.label ?? null,
          modelCode: selectedModel?.modelCode ?? null,
          bodyStyle: selectedModel?.bodyStyle ?? null,
          facelift: selectedModel?.facelift ?? null,
          market: selectedModel?.market ?? null,
          productionMonthFrom: selectedModel?.productionMonthFrom ?? null,
          productionMonthTo: selectedModel?.productionMonthTo ?? null,
          photoUrl: selectedModel?.photoUrl ?? selectedDromGeneration?.photoUrl ?? null,
          catalogUrl: selectedModel?.catalogUrl ?? selectedDromGeneration?.url ?? null,
          trim: trimName,
          productionYear: Number(year),
          productionMonth: month ? Number(month) : null,
          powertrain,
          p30Kw: p30Valid && !p30IsEstimated ? p30Value : null,
          engineDisplacementCc: engineDisplacementCc || null,
          icePowerKw: icePowerKw || null,
          motorPowerKw: motorPowerKw || null,
          batteryKwh: batteryKwh || null,
          sourceName,
          sourceUrl,
        }),
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(data.error ?? "Не удалось сохранить комплектацию");
      setSaveMessage("Комплектация добавлена в справочник со статусом «требует проверки».");
    } catch (error) {
      setSaveError(error instanceof Error ? error.message : "Ошибка сохранения");
    } finally {
      setSavingReference(false);
    }
  }

  const logisticsValue = Number(logisticsAmount.replace(",", "."));
  const logisticsRub = !logisticsAmount.trim() || !Number.isFinite(logisticsValue) || logisticsValue <= 0
    ? null
    : logisticsCurrency === "RUB"
      ? logisticsValue
      : customsRates?.requestedDate === customsDeclarationDate
        ? logisticsValue * customsRates.rates[logisticsCurrency].rubPerUnit
        : null;

  const priceRub = useMemo(() => {
    const value = Number(amount.replace(",", "."));
    const rate = rates?.rates[currency]?.rubPerUnit;
    if (!Number.isFinite(value) || value <= 0 || !rate) return null;
    return value * rate;
  }, [amount, currency, rates]);

  const verifiedTrim = selectedTrim?.dataStatus === "verified" ? selectedTrim : null;
  const powertrain = verifiedTrim?.powertrainType ?? (manualPowertrain || null);
  const peakMotorPowerValue = motorPowerKw.trim()
    ? Number(motorPowerKw.replace(",", "."))
    : verifiedTrim?.motorPowerKw ?? null;
  const documentedP30Input = manualP30.trim() || (verifiedTrim?.motorPowerP30Kw ? String(verifiedTrim.motorPowerP30Kw) : "");
  const p30IsEstimated = documentedP30Input === "" && peakMotorPowerValue !== null && peakMotorPowerValue > 0;
  const p30Input = documentedP30Input || (p30IsEstimated ? String(peakMotorPowerValue * 0.45) : "");
  const engineDisplacementValue = engineDisplacementCc.trim()
    ? Number(engineDisplacementCc)
    : verifiedTrim?.engineDisplacementCc ?? null;
  const icePowerValue = icePowerKw.trim()
    ? Number(icePowerKw.replace(",", "."))
    : verifiedTrim?.icePowerKw ?? null;
  const p30Value = Number(p30Input.replace(",", "."));
  const p30Valid = p30Input !== "" && Number.isFinite(p30Value) && p30Value > 0;
  const p30SourceLabel = p30IsEstimated
    ? `${sourceName.trim() || "Источник пиковой мощности"}; P30 оценена как пиковая мощность × 0,45`
    : sourceName.trim();
  const customsAge = classifyCustomsAge(
    Number(year),
    month ? Number(month) : null,
    customsDeclarationDate,
    manufactureDay.trim() ? Number(manufactureDay) : null,
  );

  const recyclingFee = !powertrain
    ? null
    : !month
      ? {
          status: "blocked" as const,
          reason: "Для определения возрастной ставки утильсбора нужен месяц изготовления; одного года недостаточно.",
        }
      : calculatePersonalUseRecyclingFee({
          powertrain,
          p30PowerKw: p30Valid ? p30Value : null,
          p30Source: p30SourceLabel,
          engineDisplacementCc: engineDisplacementValue,
          icePowerKw: icePowerValue,
          manufactureYear: Number(year),
          manufactureMonth: Number(month),
          manufactureDay: manufactureDay.trim() ? Number(manufactureDay) : null,
          paymentDate,
          erevSerialConfirmed,
        });
 
  const customsValueRub = customsRates?.requestedDate === customsDeclarationDate && amount.trim() !== ""
    ? Number.isFinite(Number(amount.replace(",", "."))) && Number(amount.replace(",", ".")) > 0
      ? Number(amount.replace(",", ".")) * customsRates.rates[currency].rubPerUnit
      : null
    : null;
  const customsPayment: CustomsPaymentResult = !customsRates || customsRates.requestedDate !== customsDeclarationDate
    ? { status: "blocked", reason: "Нажми «Получить курсы ЦБ и рассчитать платежи» для получения курса на дату оформления." }
    : !powertrain
      ? { status: "blocked", reason: "Укажи тип силовой установки." }
      : customsAge.status === "blocked"
        ? { status: "blocked", reason: customsAge.reason }
        : customsValueRub === null
          ? { status: "blocked", reason: "Укажи корректную цену автомобиля." }
          : calculatePersonalImportCustoms({
              powertrain,
              ageCategory: customsAge.category,
              customsValueRub,
              eurRubRate: customsRates.rates.EUR.rubPerUnit,
              engineDisplacementCc: engineDisplacementValue,
              p30PowerKw: p30Valid ? p30Value : null,
              p30Source: p30SourceLabel,
              erevSerialConfirmed,
              declarationDate: customsDeclarationDate,
            });
  const totalCustomsPaymentsRub = customsPayment.status === "calculated" && recyclingFee?.status === "calculated"
    ? customsPayment.totalCustomsRub + recyclingFee.amountRub
    : null;
  const totalImportCostRub = customsValueRub !== null && logisticsRub !== null && totalCustomsPaymentsRub !== null
    ? customsValueRub + logisticsRub + totalCustomsPaymentsRub
    : null;

  const autoCalculationKey = JSON.stringify([
    amount, currency, logisticsAmount, logisticsCurrency, customsDeclarationDate, paymentDate,
    year, month, manufactureDay, manualPowertrain, powertrain, erevSerialConfirmed, manualP30,
    engineDisplacementCc, engineDisplacementValue, icePowerKw, icePowerValue, motorPowerKw,
    p30Value, p30Valid, p30SourceLabel, sourceName, sourceUrl, trimName,
    selectedTrim?.id ?? null, verifiedTrim?.id ?? null, selectedModel?.id ?? null,
    selectedDromGenerationId, selectedDromVariantId,
  ]);

  useEffect(() => {
    const enteredAmount = Number(amount.replace(",", "."));
    if (!amount.trim() || !Number.isFinite(enteredAmount) || enteredAmount <= 0 || modelChoicePending || loadingRates) {
      return;
    }
    if (autoCalculationKey === lastAutoCalculationKey.current) return;

    const timer = window.setTimeout(() => {
      lastAutoCalculationKey.current = autoCalculationKey;
      void refreshRatesAndCalculate();
    }, 650);

    return () => window.clearTimeout(timer);
  }, [autoCalculationKey, amount, modelChoicePending, loadingRates, refreshRatesAndCalculate]);

  return (
    <div className="mt-8 grid gap-6 lg:grid-cols-[minmax(0,1.2fr)_minmax(300px,0.8fr)]">
      <section className="rounded-2xl border border-line bg-white p-5 sm:p-7">
        <h2 className="font-display text-lg font-semibold text-ink">Автомобиль</h2>
        <p className="mt-1 text-sm text-ink-soft">
          Начни вводить название — справочник предложит совпадения. Если записи нет, можно оставить своё значение.
        </p>

        <div className="mt-6 grid gap-4 sm:grid-cols-2">
          <label className={labelClass}>
            Марка
            <input className={inputClass} list="calculator-brands" value={brandName}
              onChange={(event) => { setAmount(""); setBrandName(event.target.value); setModelName(""); setSelectedModelId(null); setModelChoiceConfirmed(false); setTrimName(""); setDromCatalog(null); setDromError(""); setDromLoading(false); setSelectedDromGenerationId(null); setSelectedDromVariantId(null); resetVehicleInputs(); }}
              placeholder="Например, Zeekr" />
            <datalist id="calculator-brands">
              {brands.map((item) => <option key={item.id} value={item.name} />)}
            </datalist>
          </label>
          <label className={labelClass}>
            Модель
            <input className={inputClass} list="calculator-models" value={modelName}
              onChange={(event) => { setAmount(""); setModelName(event.target.value); setSelectedModelId(null); setModelChoiceConfirmed(false); setTrimName(""); setDromCatalog(null); setDromError(""); setDromLoading(Boolean(brandName.trim() && event.target.value.trim())); setSelectedDromGenerationId(null); setSelectedDromVariantId(null); resetVehicleInputs(); }}
              placeholder="Например, 001" />
            <datalist id="calculator-models">
              {[...new Set(models.map((item) => item.name))].map((name) => <option key={name} value={name} />)}
            </datalist>
          </label>
          <label className={labelClass}>
            Год выпуска
            <input className={inputClass} type="number" min="1990" max="2200" value={year}
              onChange={(event) => { const nextYear = event.target.value; setAmount(""); setSelectedModelId(null); setModelChoiceConfirmed(false); setTrimName(""); setDromCatalog(null); setDromError(""); setDromLoading(Boolean(brandName.trim() && modelName.trim() && Number.isInteger(Number(nextYear)) && Number(nextYear) >= 1900 && Number(nextYear) <= 2200)); setSelectedDromGenerationId(null); setSelectedDromVariantId(null); resetVehicleInputs(); setYear(nextYear); }} />
          </label>
          <div className="sm:col-span-2 rounded-xl border border-line bg-surface/60 p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <p className="text-sm font-semibold text-ink">Каталог Drom.ru</p>
                <p className="mt-1 text-xs text-ink-soft">Поиск выполняется независимо от внутреннего справочника EV-GARAGE.</p>
              </div>
              {dromLoading && <span className="text-xs text-ink-soft">Ищем варианты…</span>}
            </div>
            {dromError && <p className="mt-3 text-xs text-amber-700">{dromError} Можно продолжить ручной ввод.</p>}
            {dromCatalog && (
              <div className="mt-3 space-y-3">
                <p className="text-xs text-ink-soft">Источник: <a className="text-charge underline" href={dromCatalog.sourceUrl} target="_blank" rel="noreferrer">открыть каталог Drom</a>. Найденные поколения ниже.</p>
                <div className="grid gap-3">
                  {dromCatalog.generations.map((generation) => {
                    const active = selectedDromGenerationId === generation.id;
                    return (
                      <div key={generation.id} className={`overflow-hidden rounded-xl border ${active ? "border-charge bg-charge/5" : "border-line bg-white"}`}>
                        <button type="button" aria-pressed={active}
                          onClick={() => { setSelectedDromGenerationId(generation.id); setSelectedDromVariantId(null); setTrimName(""); setAmount(""); resetVehicleInputs(); }}
                          className="flex w-full items-center gap-3 p-3 text-left hover:bg-surface/60">
                          {generation.photoUrl ? (
                            <span role="img" aria-label={generation.label} className="h-24 w-32 shrink-0 rounded-lg bg-cover bg-center" style={{ backgroundImage: `url("${generation.photoUrl}")` }} />
                          ) : (
                            <span className="flex h-24 w-32 shrink-0 items-center justify-center rounded-lg bg-surface text-xs text-ink-soft">Фото Drom недоступно</span>
                          )}
                          <span className="min-w-0 flex-1">
                            <strong className="block text-sm text-ink">{generation.label}</strong>
                            <span className="mt-1 block text-xs text-ink-soft">{generation.variants.length} комплектаций · каталог Drom</span>
                          </span>
                          <span className="text-xs font-medium text-charge">{active ? "Выбрано" : "Выбрать"}</span>
                        </button>
                        <div className="border-t border-line px-3 py-2">
                          <a href={generation.url} target="_blank" rel="noreferrer" className="text-xs text-charge underline">Открыть поколение на Drom</a>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
          {requiresModelChoice && !dromCatalog?.generations.length && (
            <div className="sm:col-span-2 space-y-3">
              <div>
                <p className={labelClass}>Выбери поколение и исполнение</p>
                <p className="mt-1 text-xs text-ink-soft">
                  Для этого года есть несколько вариантов. Сначала выбери нужный — комплектации и расчёт откроются после выбора.
                </p>
              </div>
              <div className="grid gap-3">
                {modelCandidates.map((item) => {
                  const isSelected = selectedModel?.id === item.id;
                  const photoAvailable = Boolean(item.photoUrl && /^https?:\/\//i.test(item.photoUrl));
                  const startPeriod = item.productionYearFrom
                    ? `${item.productionMonthFrom ? months[item.productionMonthFrom - 1] + " " : ""}${item.productionYearFrom}`
                    : "начало не указано";
                  const endPeriod = item.productionYearTo
                    ? `${item.productionMonthTo ? months[item.productionMonthTo - 1] + " " : ""}${item.productionYearTo}`
                    : "по настоящее время";
                  return (
                    <div key={item.id} className={`overflow-hidden rounded-xl border transition-colors ${isSelected ? "border-charge bg-charge/5" : "border-line bg-white"}`}>
                      <button type="button" aria-pressed={isSelected}
                        onClick={() => { setSelectedModelId(item.id); setModelChoiceConfirmed(true); setTrimName(""); setAmount(""); resetVehicleInputs(); }}
                        className="flex w-full cursor-pointer flex-col text-left outline-none transition-opacity hover:opacity-90 focus-visible:ring-2 focus-visible:ring-charge focus-visible:ring-inset sm:flex-row">
                        {photoAvailable ? (
                          <div role="img" aria-label={`${item.brandName} ${item.name} ${item.generation ?? ""}`}
                            className="h-36 w-full shrink-0 bg-cover bg-center sm:h-auto sm:w-44"
                            style={{ backgroundImage: `url("${item.photoUrl}")` }} />
                        ) : (
                          <div className="flex h-24 w-full shrink-0 items-center justify-center bg-surface text-xs text-ink-soft sm:h-auto sm:w-44">
                            Фото пока не добавлено
                          </div>
                        )}
                        <div className="min-w-0 flex-1 p-4">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <strong className="text-sm text-ink">{[item.generation, item.modelCode].filter(Boolean).join(" · ") || "Поколение не указано"}</strong>
                            <span className={`rounded-full px-2.5 py-1 text-xs ${isSelected ? "bg-charge text-white" : "bg-surface text-ink-soft"}`}>
                              {isSelected ? "Выбрано" : "Выбрать"}
                            </span>
                          </div>
                          <p className="mt-2 text-sm text-ink">
                            {[item.bodyStyle, item.facelift].filter(Boolean).join(" · ") || "Кузов / рестайлинг уточняется"}
                          </p>
                          <p className="mt-1 text-xs text-ink-soft">Выпуск: {startPeriod} — {endPeriod}{item.market ? ` · Рынок: ${item.market}` : ""}</p>
                        </div>
                      </button>
                      {item.catalogUrl && (
                        <div className="border-t border-line px-4 py-2">
                          <a href={item.catalogUrl} target="_blank" rel="noreferrer" className="text-xs font-medium text-charge underline underline-offset-2">
                            Открыть карточку в каталоге
                          </a>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          )}
          {selectedModel && !dromCatalog && (!requiresModelChoice || modelChoiceConfirmed) && (
            <p className="sm:col-span-2 rounded-lg bg-surface px-3 py-2 text-xs text-ink-soft">
              Вариант: {[selectedModel.generation, selectedModel.modelCode, selectedModel.bodyStyle, selectedModel.facelift].filter(Boolean).join(" · ") || "не указано"}.
            </p>
          )}
          {(selectedDromGeneration || (!dromCatalog?.generations.length && (!requiresModelChoice || modelChoiceConfirmed))) && (
            <div className="sm:col-span-2 rounded-xl border border-charge/30 bg-surface/50 p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <p className="text-sm font-semibold text-ink">Цена покупки автомобиля</p>
                  <p className="mt-1 text-xs text-ink-soft">Введи цену по инвойсу или договору. По умолчанию — китайские юани (CNY).</p>
                </div>
                {amount.trim() && Number.isFinite(Number(amount.replace(",", "."))) && Number(amount.replace(",", ".")) > 0 && (
                  <span className="rounded-full bg-charge/10 px-2.5 py-1 text-xs font-medium text-charge">Цена указана</span>
                )}
              </div>
              <div className="mt-3 grid gap-3 sm:grid-cols-[minmax(0,1fr)_minmax(180px,0.7fr)]">
                <label className={labelClass}>
                  Цена
                  <input className={inputClass} type="number" min="0" step="any" value={amount}
                    onChange={(event) => { setAmount(event.target.value); setRates(null); setCustomsRates(null); }} placeholder="Например, 104800" />
                </label>
                <label className={labelClass}>
                  Валюта
                  <select className={inputClass} value={currency}
                    onChange={(event) => { setCurrency(event.target.value as ImportCurrency); setRates(null); setCustomsRates(null); }}>
                    {(Object.keys(currencyLabels) as ImportCurrency[]).map((code) =>
                      <option key={code} value={code}>{currencyLabels[code]}</option>
                    )}
                  </select>
                </label>
              </div>
              <p className="mt-2 text-xs text-ink-soft">Источник цены: данные заказа, введённые вручную. Цена Drom не подставляется автоматически без подтверждённого совпадения конкретного автомобиля и его состояния.</p>
            </div>
          )}
          {selectedDromGeneration && selectedDromGeneration.variants.length > 0 && (
            <div className="sm:col-span-2 space-y-3">
              <div>
                <p className={labelClass}>Выбери комплектацию на Drom</p>
                <p className="mt-1 text-xs text-ink-soft">Показываются только модификации выбранного поколения.</p>
              </div>
              <div className="grid gap-2 sm:grid-cols-2">
                {selectedDromGeneration.variants.map((variant) => {
                  const chosen = selectedDromVariantId === variant.id;
                  return (
                    <button key={variant.id} type="button" aria-pressed={chosen}
                      onClick={() => {
                        resetVehicleInputs();
                        setSelectedDromVariantId(variant.id);
                        setTrimName(variant.name);
                        setSourceName("Drom.ru");
                        setSourceUrl(variant.url);
                        setManualPowertrain("");
                        setRates(null);
                        setCustomsRates(null);
                      }}
                      className={`rounded-lg border p-3 text-left transition-colors ${chosen ? "border-charge bg-charge/5" : "border-line bg-white hover:border-charge/50"}`}>
                      <strong className="block text-sm text-ink">{variant.name}</strong>
                      {variant.period && <span className="mt-1 block text-xs text-ink-soft">Период: {variant.period}</span>}
                      {variant.engine && <span className="mt-1 block text-xs text-ink-soft">Двигатель: {variant.engine}</span>}
                      <span className="mt-2 block text-xs text-charge">{chosen ? "Выбрано" : "Выбрать комплектацию"}</span>
                    </button>
                  );
                })}
              </div>
              {selectedDromVariantId && <p className="text-xs font-medium text-emerald-700">Выбрана комплектация из Drom. Технические параметры и применимость к конкретному автомобилю необходимо сверить по документам.</p>}
            </div>
          )}
          {dromChoicePending && (
            <p className="sm:col-span-2 rounded-lg border border-line bg-surface px-3 py-3 text-sm text-ink-soft">Сначала выбери поколение и комплектацию в каталоге Drom. Цена доступна выше; технические поля откроются после выбора модификации.</p>
          )}
          {modelChoicePending && (
            <p className="sm:col-span-2 rounded-lg border border-line bg-surface px-3 py-3 text-sm text-ink-soft">
              Сначала выбери один из вариантов выше. До этого комплектация и расчёт недоступны.
            </p>
          )}
          <fieldset disabled={modelChoicePending || dromChoicePending} className="contents">
          <label className={`${labelClass} sm:col-span-2`}>
            Комплектация
            <input className={inputClass} list="calculator-trims" value={trimName}
              onChange={(event) => { setTrimName(event.target.value); resetVehicleInputs(); }}
              placeholder="Выбери вариант или введи вручную" />
            <datalist id="calculator-trims">
              {trimCandidates.filter((item) => !selectedModel || item.modelId === selectedModel.id).map((item) => <option key={item.id} value={item.name} />)}
            </datalist>
          </label>
          <label className={labelClass}>
            Месяц выпуска
            <select className={inputClass} value={month} onChange={(event) => setMonth(event.target.value)}>
              <option value="">Неизвестен</option>
              {months.map((name, index) => <option key={name} value={index + 1}>{name}</option>)}
            </select>
            <span className="mt-1 block text-xs text-ink-soft">Если известен только год, оставь «Неизвестен»: для таможенной классификации применяется 1 июля.</span>
          </label>
          <label className={labelClass}>
            День изготовления (если известен)
            <input className={inputClass} type="number" min="1" max="31" value={manufactureDay}
              onChange={(event) => setManufactureDay(event.target.value)} placeholder="Необязательно" />
          </label>
          <label className={labelClass}>
            Тип силовой установки
            <select className={inputClass} value={powertrain ?? ""}
              disabled={Boolean(verifiedTrim)}
              onChange={(event) => { setManualPowertrain(event.target.value as ReferencePowertrain | ""); setErevSerialConfirmed(false); }}>
              <option value="">Выбери тип</option>
              {(Object.keys(powertrainLabels) as ReferencePowertrain[]).map((type) =>
                <option key={type} value={type}>{powertrainLabels[type]}</option>
              )}
            </select>
            {!verifiedTrim && <span className="mt-1 block text-xs text-ink-soft">Если комплектация не прошла проверку, укажи тип вручную и подтверди его по документам.</span>}
            <span className="mt-1 block text-xs leading-5 text-ink-soft">
              Для утильсбора EREV — последовательная схема: ДВС только генератор, без механической связи с колёсами. HEV/PHEV — остальные типы гибридов; для них мощность считается как ДВС + P30. Ориентируйся на ОТТС/ЭПТС, а не на рекламное название модели.
            </span>
          </label>
          {powertrain === "EREV" && (
            <label className="sm:col-span-2 flex items-start gap-2 text-xs leading-5 text-ink-soft">
              <input type="checkbox" className="mt-0.5" checked={erevSerialConfirmed}
                onChange={(event) => setErevSerialConfirmed(event.target.checked)} />
              Подтверждаю по технической документации: ДВС работает только как генератор и не имеет механической связи с трансмиссией.
            </label>
          )}
          <label className={labelClass}>
            Суммарная максимальная 30-минутная мощность тяговых электродвигателей, кВт
            <input className={inputClass} inputMode="decimal" value={manualP30}
              onChange={(event) => setManualP30(event.target.value)} placeholder={verifiedTrim?.motorPowerP30Kw ? `Из проверенного справочника: ${verifiedTrim.motorPowerP30Kw} кВт` : "Необязательно — при отсутствии применится × 0,45"} />
            <span className="mt-1 block text-xs text-ink-soft">
              Если P30 отсутствует, калькулятор автоматически использует пиковую мощность × 0,45 и помечает результат как оценочный.
            </span>
            {p30IsEstimated && <span className="mt-1 block text-xs font-medium text-amber-700">Расчётная P30: {p30Value.toFixed(2)} кВт (пиковая мощность × 0,45).</span>}
          </label>
          <label className={labelClass}>
            Объём ДВС, см³ (если есть)
            <input className={inputClass} type="number" min="1" value={engineDisplacementCc}
              onChange={(event) => setEngineDisplacementCc(event.target.value)} placeholder={verifiedTrim?.engineDisplacementCc ? `Из проверенного справочника: ${verifiedTrim.engineDisplacementCc} см³` : "Например, 1498"} />
          </label>
          <label className={labelClass}>
            Мощность ДВС, кВт
            <input className={inputClass} type="number" min="0.1" step="any" value={icePowerKw}
              onChange={(event) => setIcePowerKw(event.target.value)} placeholder={verifiedTrim?.icePowerKw ? `Из проверенного справочника: ${verifiedTrim.icePowerKw} кВт` : "По документам"} />
          </label>
          <label className={labelClass}>
            Суммарная пиковая мощность тяговых электродвигателей, кВт
            <input className={inputClass} type="number" min="0.1" step="any" value={motorPowerKw}
              onChange={(event) => setMotorPowerKw(event.target.value)} placeholder="Не для подмены P30" />
          </label>
          <label className={labelClass}>
            Ёмкость батареи, кВт·ч
            <input className={inputClass} type="number" min="0.1" step="any" value={batteryKwh}
              onChange={(event) => setBatteryKwh(event.target.value)} placeholder="Если известна" />
          </label>
          <label className={labelClass}>
            Источник данных / документ
            <input className={inputClass} value={sourceName}
              onChange={(event) => setSourceName(event.target.value)}
              placeholder="Например, ЭПТС, СБКТС или ОТТС" />
          </label>
          <label className={`${labelClass} sm:col-span-2`}>
            Ссылка на источник (если есть)
            <input className={inputClass} type="url" value={sourceUrl}
              onChange={(event) => setSourceUrl(event.target.value)}
              placeholder="https://…" />
          </label>
          </fieldset>
        </div>

        {selectedTrim && (
          <div className="mt-5 rounded-xl border border-line bg-surface p-4 text-sm">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <strong>{selectedTrim.brandName} {selectedTrim.modelName} · {selectedTrim.name}</strong>
              <span className="rounded-full bg-charge/10 px-2.5 py-1 text-xs text-charge">
                {selectedTrim.dataStatus === "verified" ? "Проверено" : selectedTrim.dataStatus === "needs_review" ? "Требует проверки" : "Неполные данные"}
              </span>
            </div>
            <p className="mt-2 text-xs text-ink-soft">
              {powertrainLabels[selectedTrim.powertrainType]} · {selectedTrim.verifiedAt ? `Проверено: ${new Date(selectedTrim.verifiedAt).toLocaleDateString("ru-RU")}` : "Дата проверки не указана"}
            </p>
          </div>
        )}

        <div className="mt-5 border-t border-line pt-5">
          <button type="button" onClick={saveReferenceVehicle} disabled={savingReference || modelChoicePending}
            className="rounded-full bg-ink px-5 py-3 text-sm font-medium text-white transition-colors hover:bg-deep disabled:opacity-50">
            {savingReference ? "Сохраняю…" : "Сохранить комплектацию в справочник"}
          </button>
          {saveMessage && <p className="mt-3 text-sm text-charge">{saveMessage}</p>}
          {saveError && <p className="mt-3 text-sm text-red-600">{saveError}</p>}
          <p className="mt-2 text-xs text-ink-soft">
            Новые и изменённые характеристики сохраняются со статусом «требует проверки». Введённые данные не становятся подтверждёнными автоматически.
          </p>
        </div>
      </section>

      <section className="rounded-2xl border border-line bg-white p-5 sm:p-7">
        <h2 className="font-display text-lg font-semibold text-ink">Расходы и расчёт</h2>
        <p className="mt-1 text-sm text-ink-soft">Логистика, актуальные курсы и обязательные платежи рассчитываются автоматически после ввода цены и по мере заполнения технических данных.</p>

        <label className={`${labelClass} mt-4`}>
          Логистика (доставка, страхование и прочие расходы)
          <span className="mt-1 block text-xs font-normal text-ink-soft">По умолчанию указано 1 000 CNY. Измени сумму, если фактическая логистика отличается.</span>
          <input className={inputClass} type="number" min="0" step="any" value={logisticsAmount}
            onChange={(event) => setLogisticsAmount(event.target.value)} placeholder="Необязательно" />
        </label>
        <label className={`${labelClass} mt-4`}>
          Валюта логистики
          <select className={inputClass} value={logisticsCurrency}
            onChange={(event) => setLogisticsCurrency(event.target.value as LogisticsCurrency)}>
            {(Object.keys(logisticsCurrencyLabels) as LogisticsCurrency[]).map((code) =>
              <option key={code} value={code}>{logisticsCurrencyLabels[code]}</option>
            )}
          </select>
        </label>
        <button type="button" onClick={refreshRatesAndCalculate} disabled={loadingRates || modelChoicePending}
          className="mt-5 rounded-full bg-charge px-5 py-3 text-sm font-semibold text-white transition-colors hover:opacity-90 disabled:opacity-50">
          {loadingRates ? "Получаю курсы ЦБ…" : "Обновить расчёт"}
        </button>
        {calculationMessage && <p className="mt-3 text-xs text-charge">{calculationMessage}</p>}
        {calculationError && <p className="mt-3 text-xs text-red-600">{calculationError}</p>}
        <p className="mt-2 text-xs text-ink-soft">Курсы запрашиваются заново при каждом нажатии. Цена пересчитывается по последнему опубликованному курсу ЦБ; для таможенных платежей и логистики используется курс на дату оформления. Для будущей даты это оценка по последнему опубликованному курсу.</p>

        <div className="mt-6 rounded-xl bg-surface p-4">
          <p className="text-xs font-medium text-ink-soft">Стоимость в рублях по курсу ЦБ</p>
          {loadingRates ? (
            <p className="mt-2 text-sm text-ink-soft">Запрашиваю актуальный курс…</p>
          ) : rateError ? (
            <p className="mt-2 text-sm text-red-600">{rateError}</p>
          ) : priceRub === null ? (
            <p className="mt-2 text-sm text-ink-soft">Введи цену, чтобы увидеть пересчёт.</p>
          ) : (
            <p className="mt-1 font-display text-2xl font-bold text-ink">
              {new Intl.NumberFormat("ru-RU", { maximumFractionDigits: 0 }).format(priceRub)} ₽
            </p>
          )}
          {rates && (
            <p className="mt-2 text-xs text-ink-soft">
              1 {currency} = {rates.rates[currency].rubPerUnit.toFixed(4)} ₽ · действует с {new Date(rates.rateDate).toLocaleDateString("ru-RU")} · получен {new Date(rates.fetchedAt).toLocaleString("ru-RU")}
            </p>
          )}
        </div>

        <div className="mt-6 border-t border-line pt-5">
          <h3 className="text-sm font-semibold text-ink">Возрастная категория для таможни</h3>
          <label className={`${labelClass} mt-3`}>
            Предполагаемая дата регистрации таможенной декларации
            <input className={inputClass} type="date" value={customsDeclarationDate}
              onChange={(event) => setCustomsDeclarationDate(event.target.value)} />
          </label>
          {customsAge.status === "calculated" ? (
            <div className="mt-3 rounded-xl border border-line bg-surface p-4">
              <p className="text-sm font-semibold text-ink">{customsAge.label}</p>
              <p className="mt-1 text-xs text-ink-soft">Таможенная дата выпуска для расчёта: {customsAge.manufactureDate}. {customsAge.dateBasis === "year_july_1" ? "Указан только год — применяется 1 июля." : customsAge.dateBasis === "month_15th" ? "День неизвестен — применяется 15-е число месяца." : "Использован документально подтверждённый день."} Правило Решения Коллегии ЕЭК № 74.</p>
            </div>
          ) : (
            <p className="mt-3 rounded-lg bg-amber-50 p-3 text-xs leading-5 text-amber-800">{customsAge.reason}</p>
          )}
          <p className="mt-2 text-xs leading-5 text-ink-soft">
            Это предварительная классификация по введённым данным. Таможенный орган устанавливает дату изготовления по регистрационным документам и сведениям изготовителя.
          </p>
          <p className="mt-2 text-xs leading-5 text-ink-soft">
            Расчёт исходит из документально подтверждённой цены покупки. Таможенный орган вправе определить другую стоимость, если документы отсутствуют, автомобиль нельзя идентифицировать или заявленная цена вызывает обоснованные сомнения.
          </p>
          <p className="mt-2 text-xs leading-5 text-ink-soft">
            Модель предполагает, что таможенный орган признаёт автомобиль транспортным средством для личного пользования. Для коммерческого ввоза применяются другие правила.
          </p>
          <h3 className="mt-6 text-sm font-semibold text-ink">Таможенные платежи · РФ</h3>
          {customsPayment.status === "calculated" ? (
            <div className="mt-3 rounded-xl border border-line bg-surface p-4">
              <p className="text-sm font-semibold text-ink">{customsPayment.methodLabel}</p>
              <p className="mt-1 text-xs text-ink-soft">
                Таможенная стоимость: {new Intl.NumberFormat("ru-RU", { maximumFractionDigits: 0 }).format(customsPayment.customsValueRub)} ₽ · {customsPayment.customsValueEur.toFixed(2)} €
              </p>
              {customsPayment.method === "unified_rate" ? (
                <p className="mt-3 text-sm text-ink">
                  Единый платёж: <strong>{new Intl.NumberFormat("ru-RU", { maximumFractionDigits: 0 }).format(customsPayment.unifiedPaymentRub ?? 0)} ₽</strong>
                  <span className="block text-xs text-ink-soft">{customsPayment.unifiedPaymentEur?.toFixed(2)} € по ставке ЕАЭС</span>
                </p>
              ) : (
                <div className="mt-3 space-y-1 text-sm text-ink">
                  <p>Ввозная пошлина (15%): <strong>{new Intl.NumberFormat("ru-RU", { maximumFractionDigits: 0 }).format(customsPayment.customsDutyRub)} ₽</strong></p>
                  <p>Акциз по P30: <strong>{new Intl.NumberFormat("ru-RU", { maximumFractionDigits: 0 }).format(customsPayment.exciseRub)} ₽</strong></p>
                  <p>НДС ({Math.round(customsPayment.vatRate * 100)}%): <strong>{new Intl.NumberFormat("ru-RU", { maximumFractionDigits: 0 }).format(customsPayment.vatRub)} ₽</strong></p>
                </div>
              )}
              <p className="mt-3 text-sm text-ink">Сбор за таможенные операции: <strong>{new Intl.NumberFormat("ru-RU").format(customsPayment.customsFeeRub)} ₽</strong></p>
              <div className="mt-3 border-t border-line pt-3">
                <p className="text-xs text-ink-soft">Таможенные платежи без утилизационного сбора</p>
                <p className="font-display text-xl font-bold text-ink">{new Intl.NumberFormat("ru-RU", { maximumFractionDigits: 0 }).format(customsPayment.totalCustomsRub)} ₽</p>
              </div>
              {customsRates?.isEstimate && <p className="mt-2 text-xs text-amber-700">Дата оформления в будущем: использован последний доступный курс ЦБ от {new Date(customsRates.rateDate).toLocaleDateString("ru-RU")}.</p>}
              {customsPayment.warnings.map((warning) => <p key={warning} className="mt-2 text-xs text-amber-700">{warning}</p>)}
              <p className="mt-2 text-xs text-ink-soft">Курс для таможни: {new Date(customsRates?.rateDate ?? customsDeclarationDate).toLocaleDateString("ru-RU")}.</p>
            </div>
          ) : (
            <p className="mt-3 rounded-lg bg-amber-50 p-3 text-xs leading-5 text-amber-800">{customsPayment.reason}</p>
          )}
          {customsPayment.status === "calculated" && (
            <ul className="mt-3 space-y-1 text-[11px] leading-4 text-ink-soft">
              {customsPayment.legalBasis.map((basis) => <li key={basis}>• {basis}</li>)}
            </ul>
          )}
          <h4 className="mt-5 text-sm font-semibold text-ink">Утилизационный сбор</h4>
          <p className="mt-2 text-xs leading-5 text-ink-soft">
            Рассчитывается по отдельной нормативной таблице, но включается в общий раздел таможенных платежей и в их итоговую сумму.
          </p>
          <label className={`${labelClass} mt-3`}>
            Дата расчёта / уплаты утильсбора
            <input className={inputClass} type="date" value={paymentDate}
              onChange={(event) => setPaymentDate(event.target.value)} />
          </label>
          {recyclingFee?.status === "calculated" ? (
            <div className="mt-3 rounded-xl border border-line bg-surface p-4">
              <p className="text-xs text-ink-soft">Утилизационный сбор</p>
              <p className="mt-1 font-display text-xl font-bold text-ink">
                {new Intl.NumberFormat("ru-RU", { maximumFractionDigits: 0 }).format(recyclingFee.amountRub)} ₽
              </p>
              <p className="mt-1 text-xs text-ink-soft">
                20 000 ₽ × {recyclingFee.coefficient} · {recyclingFee.ageBand === "up_to_3_years" ? "до 3 лет включительно" : "старше 3 лет"}
              </p>
              <p className="mt-1 text-xs text-ink-soft">
                {recyclingFee.calculationType === "personal_reduced" ? "Льготный коэффициент для личного ввоза" : "Полный коэффициент таблицы"} · {recyclingFee.powerBasis}: {recyclingFee.calculatedPowerKw.toFixed(2)} кВт
                {recyclingFee.engineDisplacementCc !== null ? ` · объём ДВС: ${recyclingFee.engineDisplacementCc} см³` : ""}
              </p>
              <p className="mt-2 text-xs text-ink-soft">{recyclingFee.note}</p>
              <a className="mt-2 inline-block text-xs text-charge underline" href="https://www.kontur-extern.ru/info/normativ/document/1/504562-postanovlenie-pravitelstva-rf-ot-26-12-2013-n-1291" target="_blank" rel="noreferrer">
                Правовая основа: Постановление № 1291
              </a>
            </div>
          ) : recyclingFee?.status === "blocked" ? (
            <p className="mt-3 rounded-lg bg-amber-50 p-3 text-xs leading-5 text-amber-800">{recyclingFee.reason}</p>
          ) : (
            <p className="mt-3 text-xs text-ink-soft">Выбери силовую установку и укажи необходимые технические характеристики.</p>
          )}
          <div className="mt-4 rounded-xl border border-line bg-surface p-4">
            <p className="text-xs text-ink-soft">Итого таможенные платежи, включая утилизационный сбор</p>
            {totalCustomsPaymentsRub !== null ? (
              <p className="mt-1 font-display text-2xl font-bold text-ink">
                {new Intl.NumberFormat("ru-RU", { maximumFractionDigits: 0 }).format(totalCustomsPaymentsRub)} ₽
              </p>
            ) : (
              <p className="mt-1 text-xs text-amber-700">Итог не рассчитан: необходимо успешно рассчитать и таможенные платежи, и утилизационный сбор.</p>
            )}
          </div>
          <h3 className="mt-6 text-sm font-semibold text-ink">Логистика</h3>
          <p className="mt-2 text-sm text-ink-soft">
            {typeof logisticsRub === "number" ? `${new Intl.NumberFormat("ru-RU", { maximumFractionDigits: 0 }).format(logisticsRub)} ₽` : logisticsAmount.trim() === "" || !Number.isFinite(logisticsValue) || logisticsValue <= 0 ? "Не рассчитана: укажи положительную сумму логистики." : "Для пересчёта логистики сначала получи курс ЦБ на дату оформления."}
            {" "}Логистика учитывается в общей стоимости по курсу на дату оформления, но не включается в таможенную стоимость автомобиля.
          </p>
          <h3 className="mt-6 text-sm font-semibold text-ink">Нулевая стоимость автомобиля</h3>
          {totalImportCostRub !== null ? (
            <div className="mt-3 rounded-xl border border-line bg-surface p-4">
              <p className="text-xs text-ink-soft">Стоимость автомобиля + логистика + все таможенные платежи, включая утильсбор</p>
              <p className="font-display text-2xl font-bold text-ink">{new Intl.NumberFormat("ru-RU", { maximumFractionDigits: 0 }).format(totalImportCostRub)} ₽</p>
            </div>
          ) : (
            <p className="mt-2 text-xs text-amber-700">Нулевая стоимость не рассчитана: отсутствует хотя бы один обязательный платёж или исходное значение.</p>
          )}
          <h3 className="mt-6 text-sm font-semibold text-ink">История расчётов</h3>
          {historyError && <p className="mt-2 text-xs text-red-600">{historyError}</p>}
          {calculationHistory.length === 0 ? (
            <p className="mt-2 text-xs text-ink-soft">Сохранённых расчётов пока нет.</p>
          ) : (
            <ul className="mt-2 space-y-2">
              {calculationHistory.map((item) => {
                const vehicle = item.inputSnapshot.vehicle as Record<string, unknown> | undefined;
                const purchase = item.inputSnapshot.purchase as Record<string, unknown> | undefined;
                const result = item.resultSnapshot;
                const title = [vehicle?.brand, vehicle?.model, vehicle?.trim].filter(Boolean).join(" ");
                const rub = typeof result.vehiclePriceRub === "number" ? result.vehiclePriceRub : null;
                return (
                  <li key={item.id} className="rounded-lg border border-line p-3 text-xs">
                    <div className="flex items-center justify-between gap-2">
                      <strong>Расчёт №{item.id}</strong>
                      <span className="text-ink-soft">{new Date(item.createdAt).toLocaleString("ru-RU")}</span>
                    </div>
                    <p className="mt-1 text-ink">{title || "Автомобиль не указан"}</p>
                    <p className="mt-1 text-ink-soft">
                      {String(purchase?.amount ?? "Цена не указана")} {String(purchase?.currency ?? "")} · {rub === null ? "—" : `${new Intl.NumberFormat("ru-RU", { maximumFractionDigits: 0 }).format(rub)} ₽`}
                    </p>
                    <p className="mt-1 text-ink-soft">
                      Курс для цены от {new Date(item.currencySnapshot.current.rateDate).toLocaleDateString("ru-RU")} · курс для таможни от {new Date(item.currencySnapshot.customs.rateDate).toLocaleDateString("ru-RU")}
                    </p>
                    <button type="button" onClick={() => restoreHistoryCalculation(item)} className="mt-2 rounded-full border border-line px-3 py-1.5 text-xs font-medium text-charge hover:bg-surface">Восстановить расчёт</button>
                    <details className="mt-2">
                      <summary className="cursor-pointer text-charge underline">Полный снимок расчёта</summary>
                      <pre className="mt-2 max-h-64 overflow-auto whitespace-pre-wrap break-words rounded bg-surface p-2 text-[10px] leading-4 text-ink-soft">
                        {JSON.stringify({
                          inputs: item.inputSnapshot,
                          currencyRates: item.currencySnapshot,
                          results: item.resultSnapshot,
                        }, null, 2)}
                      </pre>
                    </details>
                  </li>
                );
              })}
            </ul>
          )}
          {!selectedTrim && (
            <p className="mt-3 text-xs text-ink-soft">Комплектация не найдена в справочнике — характеристики необходимо подтвердить вручную.</p>
          )}
          {selectedTrim && selectedTrim.dataStatus !== "verified" && (
            <p className="mt-3 text-xs text-ink-soft">Характеристики этой комплектации ещё не прошли проверку.</p>
          )}
          {powertrain && ["BEV", "EREV"].includes(powertrain) && !p30Valid && (
            <p className="mt-3 text-xs text-amber-700">Не указана подтверждённая 30-минутная мощность.</p>
          )}
        </div>
      </section>
    </div>
  );
}