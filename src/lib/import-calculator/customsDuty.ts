import type { CustomsAgeCategory } from "./customsAge";
import type { ReferencePowertrain } from "./types";

export type CustomsPaymentMethod = "unified_rate" | "aggregate";

export type CustomsPaymentResult =
  | {
      status: "calculated";
      method: CustomsPaymentMethod;
      methodLabel: string;
      customsValueRub: number;
      customsValueEur: number;
      unifiedPaymentEur: number | null;
      unifiedPaymentRub: number | null;
      customsDutyRub: number;
      exciseRub: number;
      vatRub: number;
      vatRate: number;
      customsFeeRub: number;
      totalCustomsRub: number;
      excisePowerKw: number | null;
      exciseRateRubPerHp: number | null;
      warnings: string[];
      legalBasis: string[];
    }
  | { status: "blocked"; reason: string };

type CustomsPaymentInput = {
  powertrain: ReferencePowertrain;
  ageCategory: CustomsAgeCategory;
  customsValueRub: number;
  eurRubRate: number;
  engineDisplacementCc: number | null;
  p30PowerKw: number | null;
  p30Source: string;
  erevSerialConfirmed: boolean;
  declarationDate: string;
};

const CUSTOMS_FEE_2026 = [
  { max: 200_000, amount: 1_231 },
  { max: 450_000, amount: 2_462 },
  { max: 1_200_000, amount: 4_924 },
  { max: 2_700_000, amount: 13_541 },
  { max: 4_200_000, amount: 18_465 },
  { max: 5_500_000, amount: 21_344 },
  { max: 10_000_000, amount: 49_240 },
  { max: Number.POSITIVE_INFINITY, amount: 73_860 },
] as const;

const UNDER_3_RATES = [
  { maxEur: 8_500, percentage: 0.54, minimumEurPerCc: 2.5 },
  { maxEur: 16_700, percentage: 0.48, minimumEurPerCc: 3.5 },
  { maxEur: 42_300, percentage: 0.48, minimumEurPerCc: 5.5 },
  { maxEur: 84_500, percentage: 0.48, minimumEurPerCc: 7.5 },
  { maxEur: 169_000, percentage: 0.48, minimumEurPerCc: 15 },
  { maxEur: Number.POSITIVE_INFINITY, percentage: 0.48, minimumEurPerCc: 20 },
] as const;

const DISPLACEMENT_RATES = {
  over_3_to_5_years: [
    { maxCc: 1_000, eurPerCc: 1.5 },
    { maxCc: 1_500, eurPerCc: 1.7 },
    { maxCc: 1_800, eurPerCc: 2.5 },
    { maxCc: 2_300, eurPerCc: 2.7 },
    { maxCc: 3_000, eurPerCc: 3 },
    { maxCc: Number.POSITIVE_INFINITY, eurPerCc: 3.6 },
  ],
  over_5_years: [
    { maxCc: 1_000, eurPerCc: 3 },
    { maxCc: 1_500, eurPerCc: 3.2 },
    { maxCc: 1_800, eurPerCc: 3.5 },
    { maxCc: 2_300, eurPerCc: 4.8 },
    { maxCc: 3_000, eurPerCc: 5 },
    { maxCc: Number.POSITIVE_INFINITY, eurPerCc: 5.7 },
  ],
} as const;

const EXCISE_RATES: Record<number, Array<{ maxKw: number; rubPerHp: number }>> = {
  2026: [
    { maxKw: 67.5, rubPerHp: 0 },
    { maxKw: 112.5, rubPerHp: 64 },
    { maxKw: 150, rubPerHp: 613 },
    { maxKw: 225, rubPerHp: 1_004 },
    { maxKw: 300, rubPerHp: 1_711 },
    { maxKw: 375, rubPerHp: 1_771 },
    { maxKw: Number.POSITIVE_INFINITY, rubPerHp: 1_829 },
  ],
  2027: [
    { maxKw: 67.5, rubPerHp: 0 },
    { maxKw: 112.5, rubPerHp: 67 },
    { maxKw: 150, rubPerHp: 638 },
    { maxKw: 225, rubPerHp: 1_044 },
    { maxKw: 300, rubPerHp: 1_779 },
    { maxKw: 375, rubPerHp: 1_842 },
    { maxKw: Number.POSITIVE_INFINITY, rubPerHp: 1_902 },
  ],
  2028: [
    { maxKw: 67.5, rubPerHp: 0 },
    { maxKw: 112.5, rubPerHp: 70 },
    { maxKw: 150, rubPerHp: 664 },
    { maxKw: 225, rubPerHp: 1_086 },
    { maxKw: 300, rubPerHp: 1_850 },
    { maxKw: 375, rubPerHp: 1_916 },
    { maxKw: Number.POSITIVE_INFINITY, rubPerHp: 1_978 },
  ],
};

function roundMoney(value: number): number {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

function getCustomsFee(customsValueRub: number): number {
  return CUSTOMS_FEE_2026.find((bracket) => customsValueRub <= bracket.max)?.amount ?? 0;
}

function getExcise(
  powerKw: number,
  year: number,
): { amountRub: number; rateRubPerHp: number } | null {
  const brackets = EXCISE_RATES[year];
  if (!brackets) return null;
  const bracket = brackets.find((item) => powerKw <= item.maxKw);
  if (!bracket) return null;
  const amountRub = bracket.rubPerHp === 0
    ? 0
    : Math.round((powerKw / 0.75) * bracket.rubPerHp);
  return { amountRub, rateRubPerHp: bracket.rubPerHp };
}

function getUnifiedPaymentEur(
  ageCategory: CustomsAgeCategory,
  customsValueEur: number,
  displacementCc: number,
): number {
  if (ageCategory === "up_to_3_years") {
    const bracket = UNDER_3_RATES.find((item) => customsValueEur <= item.maxEur)!;
    return Math.max(
      customsValueEur * bracket.percentage,
      displacementCc * bracket.minimumEurPerCc,
    );
  }

  const ageRates = DISPLACEMENT_RATES[ageCategory];
  const bracket = ageRates.find((item) => displacementCc <= item.maxCc)!;
  return displacementCc * bracket.eurPerCc;
}

export function calculatePersonalImportCustoms(
  input: CustomsPaymentInput,
): CustomsPaymentResult {
  const date = /^\d{4}-\d{2}-\d{2}$/.test(input.declarationDate)
    ? new Date(`${input.declarationDate}T12:00:00`)
    : null;
  if (!date || Number.isNaN(date.getTime()) || date.toISOString().slice(0, 10) !== input.declarationDate) {
    return { status: "blocked", reason: "Укажи корректную дату таможенного оформления." };
  }

  const declarationYear = date.getFullYear();
  if (declarationYear < 2026) {
    return {
      status: "blocked",
      reason: "Исторические ставки таможенного сбора и акциза до 2026 года в этой версии не загружены.",
    };
  }
  if (!Number.isFinite(input.customsValueRub) || input.customsValueRub <= 0) {
    return { status: "blocked", reason: "Укажи положительную цену автомобиля по договору или инвойсу." };
  }
  if (!Number.isFinite(input.eurRubRate) || input.eurRubRate <= 0) {
    return { status: "blocked", reason: "Не удалось получить официальный курс евро ЦБ для даты оформления." };
  }

  const customsValueEur = input.customsValueRub / input.eurRubRate;
  const customsFeeRub = getCustomsFee(input.customsValueRub);
  const warnings: string[] = [];
  if (declarationYear > 2026) {
    warnings.push("Сбор за таможенные операции рассчитан по последней опубликованной шкале 2026 года; перед оформлением проверь её актуальность.");
  }

  if (input.powertrain === "BEV" || input.powertrain === "EREV") {
    if (input.powertrain === "EREV" && !input.erevSerialConfirmed) {
      return {
        status: "blocked",
        reason: "Для EREV нужно подтвердить по техдокументации, что ДВС работает только как генератор и не имеет механической связи с трансмиссией.",
      };
    }
    if (!Number.isFinite(input.p30PowerKw) || (input.p30PowerKw ?? 0) <= 0) {
      return {
        status: "blocked",
        reason: "Для совокупного платежа BEV/EREV нужна подтверждённая максимальная 30-минутная мощность электропривода.",
      };
    }
    if (!input.p30Source.trim()) {
      return {
        status: "blocked",
        reason: "Для расчёта акциза BEV/EREV укажи документальный источник P30.",
      };
    }

    const excise = getExcise(input.p30PowerKw as number, declarationYear);
    if (!excise) {
      return {
        status: "blocked",
        reason: `Ставка акциза на ${declarationYear} год пока не подтверждена в калькуляторе.`,
      };
    }

    const customsDutyRub = roundMoney(input.customsValueRub * 0.15);
    const vatRate = 0.22;
    const vatRub = Math.round((input.customsValueRub + customsDutyRub + excise.amountRub) * vatRate);
    const totalCustomsRub = roundMoney(customsDutyRub + excise.amountRub + vatRub + customsFeeRub);

    return {
      status: "calculated",
      method: "aggregate",
      methodLabel: "Совокупный таможенный платёж (электромобиль)",
      customsValueRub: input.customsValueRub,
      customsValueEur,
      unifiedPaymentEur: null,
      unifiedPaymentRub: null,
      customsDutyRub,
      exciseRub: excise.amountRub,
      vatRub,
      vatRate,
      customsFeeRub,
      totalCustomsRub,
      excisePowerKw: input.p30PowerKw,
      exciseRateRubPerHp: excise.rateRubPerHp,
      warnings,
      legalBasis: [
        "Решение Совета ЕЭК № 107, приложение № 2, таблица 2, пункт 4.",
        "ЕТТ ЕАЭС: код 8703 80 000 3/4/5/8 — ставка ввозной пошлины 15%.",
        "НК РФ, статьи 160, 164 и 193; ставки 2026–2028 годов.",
        "Постановление Правительства РФ № 1637, пункт 6 и пункт 1 (шкала 2026 года).",
        "ТК ЕАЭС, статьи 38 (пункт 8), 52 (пункт 6) и 53 (пункт 1): курс и ставки на дату регистрации декларации.",
      ],
    };
  }

  if (
    input.engineDisplacementCc === null ||
    !Number.isInteger(input.engineDisplacementCc) ||
    input.engineDisplacementCc <= 0
  ) {
    return {
      status: "blocked",
      reason: "Для единой ставки ДВС/HEV/PHEV нужен подтверждённый рабочий объём двигателя в см³.",
    };
  }

  const unifiedPaymentEur = getUnifiedPaymentEur(
    input.ageCategory,
    customsValueEur,
    input.engineDisplacementCc,
  );
  const unifiedPaymentRub = roundMoney(unifiedPaymentEur * input.eurRubRate);
  const totalCustomsRub = roundMoney(unifiedPaymentRub + customsFeeRub);

  return {
    status: "calculated",
    method: "unified_rate",
    methodLabel: "Единая ставка ЕАЭС для личного ввоза",
    customsValueRub: input.customsValueRub,
    customsValueEur,
    unifiedPaymentEur,
    unifiedPaymentRub,
    customsDutyRub: 0,
    exciseRub: 0,
    vatRub: 0,
    vatRate: 0,
    customsFeeRub,
    totalCustomsRub,
    excisePowerKw: null,
    exciseRateRubPerHp: null,
    warnings,
    legalBasis: [
      "Решение Совета ЕЭК № 107, приложение № 2, таблица 2, пункт 3.",
      "Постановление Правительства РФ № 1637, пункт 6 и пункт 1 (шкала 2026 года).",
      "ТК ЕАЭС, статья 267: перевозка и страхование не включаются в стоимость товаров для личного пользования.",
      "ТК ЕАЭС, статьи 38 (пункт 8), 52 (пункт 6) и 53 (пункт 1): курс и ставки на дату регистрации декларации.",
    ],
  };
}
