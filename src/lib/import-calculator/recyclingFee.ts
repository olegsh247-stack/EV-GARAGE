import type { ReferencePowertrain } from "./types";

export type VehicleAgeBand = "up_to_3_years" | "over_3_years";
export type RecyclingFeeCalculationType = "personal_reduced" | "standard";

export type RecyclingFeeInput = {
  powertrain: ReferencePowertrain;
  p30PowerKw: number | null;
  p30Source: string;
  engineDisplacementCc: number | null;
  icePowerKw: number | null;
  manufactureYear: number;
  manufactureMonth: number;
  manufactureDay?: number | null;
  paymentDate: string;
  personalUseCriteriaConfirmed: boolean;
  erevSerialConfirmed: boolean;
};

export type RecyclingFeeResult =
  | {
      status: "calculated";
      amountRub: number;
      coefficient: number;
      ageBand: VehicleAgeBand;
      calculationType: RecyclingFeeCalculationType;
      powertrain: ReferencePowertrain;
      powerBasis: string;
      calculatedPowerKw: number;
      engineDisplacementCc: number | null;
      baseRateRub: number;
      legalBasis: string;
      note: string;
    }
  | {
      status: "blocked";
      reason: string;
    };

const LEGAL_BASIS =
  "Постановление Правительства РФ от 26.12.2013 № 1291, Перечень, раздел I, позиции 1–2, примечания 2, 4, 5, 6 и 7; редакция, действующая в 2026 году.";

const BASE_RATE_RUB = 20_000;
const PERSONAL_EV_MAX_POWER_KW = 58.84;
const PERSONAL_ICE_HYBRID_MAX_POWER_KW = 117.68;
const PERSONAL_MAX_DISPLACEMENT_CC = 3_000;

type CoefficientBracket = {
  maxPowerKw: number;
  upTo3Years: number;
  over3Years: number;
};

const EV_EREV_2026_BRACKETS: readonly CoefficientBracket[] = [
  { maxPowerKw: 58.84, upTo3Years: 0.17, over3Years: 0.26 },
  { maxPowerKw: 73.55, upTo3Years: 49.56, over3Years: 82.08 },
  { maxPowerKw: 95.61, upTo3Years: 65.88, over3Years: 95.64 },
  { maxPowerKw: 117.68, upTo3Years: 78, over3Years: 111.36 },
  { maxPowerKw: 139.75, upTo3Years: 92.4, over3Years: 129.72 },
  { maxPowerKw: 161.81, upTo3Years: 109.68, over3Years: 151.2 },
  { maxPowerKw: 183.88, upTo3Years: 129.96, over3Years: 176.16 },
  { maxPowerKw: 205.94, upTo3Years: 153.96, over3Years: 205.2 },
  { maxPowerKw: Number.POSITIVE_INFINITY, upTo3Years: 182.4, over3Years: 239.04 },
];

type DisplacementBracket = {
  maxCc: number;
  powerBrackets: readonly CoefficientBracket[];
};

const ICE_HYBRID_2026_BRACKETS: readonly DisplacementBracket[] = [
  {
    maxCc: 1_000,
    powerBrackets: [
      { maxPowerKw: 117.68, upTo3Years: 14.88, over3Years: 27.6 },
      { maxPowerKw: 139.75, upTo3Years: 15.36, over3Years: 28.43 },
      { maxPowerKw: 161.81, upTo3Years: 15.84, over3Years: 29.28 },
      { maxPowerKw: 183.88, upTo3Years: 16.2, over3Years: 30.12 },
      { maxPowerKw: Number.POSITIVE_INFINITY, upTo3Years: 17.28, over3Years: 30.12 },
    ],
  },
  {
    maxCc: 2_000,
    powerBrackets: [
      { maxPowerKw: 117.68, upTo3Years: 40.04, over3Years: 70.44 },
      { maxPowerKw: 139.75, upTo3Years: 45, over3Years: 74.64 },
      { maxPowerKw: 161.81, upTo3Years: 47.64, over3Years: 79.2 },
      { maxPowerKw: 183.88, upTo3Years: 50.52, over3Years: 83.88 },
      { maxPowerKw: 205.94, upTo3Years: 57.12, over3Years: 91.92 },
      { maxPowerKw: 228, upTo3Years: 64.56, over3Years: 100.56 },
      { maxPowerKw: 250.07, upTo3Years: 72.96, over3Years: 110.16 },
      { maxPowerKw: 272.13, upTo3Years: 83.16, over3Years: 120.6 },
      { maxPowerKw: 294.2, upTo3Years: 94.8, over3Years: 132 },
      { maxPowerKw: 316.26, upTo3Years: 108, over3Years: 144.6 },
      { maxPowerKw: 338.33, upTo3Years: 123.24, over3Years: 158.4 },
      { maxPowerKw: 367.75, upTo3Years: 140.4, over3Years: 173.4 },
      { maxPowerKw: Number.POSITIVE_INFINITY, upTo3Years: 160.08, over3Years: 189.84 },
    ],
  },
  {
    maxCc: 3_000,
    powerBrackets: [
      { maxPowerKw: 117.68, upTo3Years: 112.52, over3Years: 170.36 },
      { maxPowerKw: 139.75, upTo3Years: 115.34, over3Years: 172.8 },
      { maxPowerKw: 161.81, upTo3Years: 118.2, over3Years: 175.08 },
      { maxPowerKw: 183.88, upTo3Years: 120.12, over3Years: 177.6 },
      { maxPowerKw: 205.94, upTo3Years: 126, over3Years: 183 },
      { maxPowerKw: 228, upTo3Years: 131.04, over3Years: 188.52 },
      { maxPowerKw: 250.07, upTo3Years: 136.32, over3Years: 193.68 },
      { maxPowerKw: 272.13, upTo3Years: 141.72, over3Years: 199.08 },
      { maxPowerKw: 294.2, upTo3Years: 147.48, over3Years: 204.72 },
      { maxPowerKw: 316.26, upTo3Years: 153.36, over3Years: 210.48 },
      { maxPowerKw: 338.33, upTo3Years: 159.48, over3Years: 216.36 },
      { maxPowerKw: 367.75, upTo3Years: 165.84, over3Years: 222.36 },
      { maxPowerKw: Number.POSITIVE_INFINITY, upTo3Years: 172.44, over3Years: 228.6 },
    ],
  },
  {
    maxCc: 3_500,
    powerBrackets: [
      { maxPowerKw: 117.68, upTo3Years: 129.2, over3Years: 197.81 },
      { maxPowerKw: 139.75, upTo3Years: 131.76, over3Years: 200.04 },
      { maxPowerKw: 161.81, upTo3Years: 134.4, over3Years: 202.2 },
      { maxPowerKw: 183.88, upTo3Years: 137.16, over3Years: 204.36 },
      { maxPowerKw: 205.94, upTo3Years: 140.52, over3Years: 207.24 },
      { maxPowerKw: 228, upTo3Years: 144, over3Years: 212.4 },
      { maxPowerKw: 250.07, upTo3Years: 151.92, over3Years: 217.8 },
      { maxPowerKw: 272.13, upTo3Years: 160.32, over3Years: 224.28 },
      { maxPowerKw: 294.2, upTo3Years: 169.2, over3Years: 231 },
      { maxPowerKw: 316.26, upTo3Years: 178.44, over3Years: 237.96 },
      { maxPowerKw: 338.33, upTo3Years: 188.28, over3Years: 245.04 },
      { maxPowerKw: 367.75, upTo3Years: 198.6, over3Years: 252.48 },
      { maxPowerKw: Number.POSITIVE_INFINITY, upTo3Years: 209.52, over3Years: 260.04 },
    ],
  },
  {
    maxCc: Number.POSITIVE_INFINITY,
    powerBrackets: [
      { maxPowerKw: 117.68, upTo3Years: 164.53, over3Years: 216.29 },
      { maxPowerKw: 139.75, upTo3Years: 167.28, over3Years: 219.48 },
      { maxPowerKw: 161.81, upTo3Years: 170.16, over3Years: 222.84 },
      { maxPowerKw: 183.88, upTo3Years: 173.04, over3Years: 226.2 },
      { maxPowerKw: 205.94, upTo3Years: 176.52, over3Years: 231.36 },
      { maxPowerKw: 228, upTo3Years: 180, over3Years: 236.64 },
      { maxPowerKw: 250.07, upTo3Years: 186.36, over3Years: 249.6 },
      { maxPowerKw: 272.13, upTo3Years: 192.88, over3Years: 263.4 },
      { maxPowerKw: 294.2, upTo3Years: 199.68, over3Years: 277.92 },
      { maxPowerKw: 316.26, upTo3Years: 206.64, over3Years: 293.16 },
      { maxPowerKw: 338.33, upTo3Years: 213.84, over3Years: 309.36 },
      { maxPowerKw: 367.75, upTo3Years: 221.28, over3Years: 326.4 },
      { maxPowerKw: Number.POSITIVE_INFINITY, upTo3Years: 229.08, over3Years: 344.28 },
    ],
  },
];

function getAgeBand(
  manufactureYear: number,
  manufactureMonth: number,
  manufactureDay: number | null | undefined,
  paymentDate: Date,
): VehicleAgeBand | "ambiguous" | "invalid" {
  if (
    !Number.isInteger(manufactureYear) ||
    !Number.isInteger(manufactureMonth) ||
    manufactureMonth < 1 ||
    manufactureMonth > 12
  ) return "invalid";

  const manufactureMonthIndex = manufactureYear * 12 + manufactureMonth - 1;
  const paymentMonthIndex = paymentDate.getFullYear() * 12 + paymentDate.getMonth();
  const monthDifference = paymentMonthIndex - manufactureMonthIndex;
  if (monthDifference < 0) return "invalid";

  if (manufactureDay != null) {
    if (!Number.isInteger(manufactureDay) || manufactureDay < 1 || manufactureDay > 31) return "invalid";
    const manufactureDate = new Date(
      manufactureYear,
      manufactureMonth - 1,
      manufactureDay,
      12,
    );
    if (
      manufactureDate.getFullYear() !== manufactureYear ||
      manufactureDate.getMonth() !== manufactureMonth - 1 ||
      manufactureDate.getDate() !== manufactureDay ||
      manufactureDate.getTime() > paymentDate.getTime()
    ) return "invalid";

    if (monthDifference < 36) return "up_to_3_years";
    if (monthDifference > 36) return "over_3_years";

    const threeYearAnniversary = new Date(
      manufactureDate.getFullYear() + 3,
      manufactureDate.getMonth(),
      manufactureDate.getDate(),
      12,
    );
    return paymentDate.getTime() > threeYearAnniversary.getTime()
      ? "over_3_years"
      : "up_to_3_years";
  }

  if (monthDifference === 0 || monthDifference === 36) return "ambiguous";
  return monthDifference < 36 ? "up_to_3_years" : "over_3_years";
}

function normalizePowerKw(value: number): number {
  return Math.round(value * 100) / 100;
}

function getPowerBracket(
  brackets: readonly CoefficientBracket[],
  powerKw: number,
): CoefficientBracket | undefined {
  return brackets.find((bracket) => powerKw <= bracket.maxPowerKw);
}

export function calculatePersonalUseRecyclingFee(
  input: RecyclingFeeInput,
): RecyclingFeeResult {
  if (!input.personalUseCriteriaConfirmed) {
    return {
      status: "blocked",
      reason:
        "Не подтверждены условия личного ввоза по примечанию 7 к Перечню Постановления № 1291: заявление о личном использовании, регистрация на плательщика в течение 12 месяцев и предусмотренные нормой условия таможенного оформления.",
    };
  }

  if (input.powertrain === "EREV" && !input.erevSerialConfirmed) {
    return {
      status: "blocked",
      reason:
        "Для EREV нужно подтвердить по технической документации, что ДВС работает только как генератор и не имеет механической связи с трансмиссией.",
    };
  }

  const paymentDateParts = /^(\d{4})-(\d{2})-(\d{2})$/.exec(input.paymentDate);
  const paymentDate = new Date(`${input.paymentDate}T12:00:00`);
  if (
    !paymentDateParts ||
    Number.isNaN(paymentDate.getTime()) ||
    paymentDate.getFullYear() !== Number(paymentDateParts[1]) ||
    paymentDate.getMonth() + 1 !== Number(paymentDateParts[2]) ||
    paymentDate.getDate() !== Number(paymentDateParts[3])
  ) {
    return { status: "blocked", reason: "Укажи корректную дату расчёта утильсбора." };
  }

  if (paymentDate.getFullYear() !== 2026) {
    return {
      status: "blocked",
      reason:
        "В этой версии загружены коэффициенты утилизационного сбора на 2026 год. Для другой даты нужна соответствующая редакция таблицы.",
    };
  }

  const ageBand = getAgeBand(
    input.manufactureYear,
    input.manufactureMonth,
    input.manufactureDay,
    paymentDate,
  );
  if (ageBand === "ambiguous") {
    return {
      status: "blocked",
      reason:
        "Без точного дня нельзя определить возраст автомобиля в расчётном месяце или на трёхлетней границе. Укажи документально подтверждённую дату изготовления.",
    };
  }
  if (ageBand === "invalid") {
    return {
      status: "blocked",
      reason: "Дата изготовления не может быть позже даты расчёта утильсбора или содержит ошибку.",
    };
  }

  const isElectric = input.powertrain === "BEV" || input.powertrain === "EREV";
  let calculatedPowerKw: number;
  let powerBasis: string;
  let engineDisplacementCc: number | null = null;

  if (isElectric) {
    if (!input.p30Source.trim()) {
      return {
        status: "blocked",
        reason: "Укажи документальный источник максимальной 30-минутной мощности (ОТТС, СБКТС, ЭПТС или иной допустимый документ).",
      };
    }
    if (!Number.isFinite(input.p30PowerKw) || (input.p30PowerKw ?? 0) <= 0) {
      return {
        status: "blocked",
        reason: "Нужна подтверждённая максимальная 30-минутная мощность тяговых электродвигателей. Пиковая мощность не подходит.",
      };
    }
    calculatedPowerKw = normalizePowerKw(input.p30PowerKw as number);
    powerBasis = "Суммарная максимальная 30-минутная мощность тяговых электродвигателей (P30)";
  } else {
    if (!Number.isFinite(input.engineDisplacementCc) || (input.engineDisplacementCc ?? 0) <= 0) {
      return {
        status: "blocked",
        reason: "Для ДВС и гибридов укажи документально подтверждённый рабочий объём двигателя в см³.",
      };
    }
    if (!Number.isFinite(input.icePowerKw) || (input.icePowerKw ?? 0) <= 0) {
      return {
        status: "blocked",
        reason: "Для ДВС и гибридов нужна документально подтверждённая мощность ДВС в кВт.",
      };
    }
    if (!input.p30Source.trim()) {
      return {
        status: "blocked",
        reason: "Укажи источник документа, подтверждающего объём и мощность двигателя, а для гибрида — также P30.",
      };
    }

    engineDisplacementCc = input.engineDisplacementCc as number;
    const icePower = normalizePowerKw(input.icePowerKw as number);
    if (input.powertrain === "ICE") {
      calculatedPowerKw = icePower;
      powerBasis = "Мощность двигателя внутреннего сгорания";
    } else {
      if (!Number.isFinite(input.p30PowerKw) || (input.p30PowerKw ?? 0) <= 0) {
        return {
          status: "blocked",
          reason: "Для HEV/PHEV нужна документально подтверждённая суммарная P30 тяговых электродвигателей.",
        };
      }
      calculatedPowerKw = normalizePowerKw(icePower + normalizePowerKw(input.p30PowerKw as number));
      powerBasis = "Мощность ДВС + суммарная максимальная 30-минутная мощность тяговых электродвигателей";
    }
  }

  const personalPowerLimit = isElectric
    ? PERSONAL_EV_MAX_POWER_KW
    : PERSONAL_ICE_HYBRID_MAX_POWER_KW;
  const personalDisplacementLimitApplies = !isElectric;
  const eligibleForReducedPersonalFee =
    calculatedPowerKw <= personalPowerLimit &&
    (!personalDisplacementLimitApplies ||
      (engineDisplacementCc !== null && engineDisplacementCc <= PERSONAL_MAX_DISPLACEMENT_CC));

  let coefficientBracket: CoefficientBracket | undefined;
  let calculationType: RecyclingFeeCalculationType;

  if (eligibleForReducedPersonalFee) {
    coefficientBracket = {
      maxPowerKw: personalPowerLimit,
      upTo3Years: 0.17,
      over3Years: 0.26,
    };
    calculationType = "personal_reduced";
  } else if (isElectric) {
    coefficientBracket = getPowerBracket(EV_EREV_2026_BRACKETS, calculatedPowerKw);
    calculationType = "standard";
  } else {
    const displacementBracket = ICE_HYBRID_2026_BRACKETS.find(
      (bracket) => (engineDisplacementCc as number) <= bracket.maxCc,
    );
    coefficientBracket = displacementBracket
      ? getPowerBracket(displacementBracket.powerBrackets, calculatedPowerKw)
      : undefined;
    calculationType = "standard";
  }

  if (!coefficientBracket) {
    return {
      status: "blocked",
      reason: "Не удалось подобрать коэффициент по документально подтверждённым объёму и мощности двигателя.",
    };
  }

  const coefficient =
    ageBand === "up_to_3_years"
      ? coefficientBracket.upTo3Years
      : coefficientBracket.over3Years;

  return {
    status: "calculated",
    amountRub: Math.round(BASE_RATE_RUB * coefficient),
    coefficient,
    ageBand,
    calculationType,
    powertrain: input.powertrain,
    powerBasis,
    calculatedPowerKw,
    engineDisplacementCc,
    baseRateRub: BASE_RATE_RUB,
    legalBasis: LEGAL_BASIS,
    note: calculationType === "personal_reduced"
      ? "Применён пониженный коэффициент для личного ввоза: автомобиль соответствует пределу мощности и, где применимо, объёма двигателя. Сохранение льготы зависит от фактического выполнения всех условий примечания 7."
      : "Пониженный коэффициент для личного ввоза неприменим по мощности или объёму двигателя. Применён полный коэффициент таблицы 2026 года; сам по себе это не означает коммерческий характер ввоза.",
  };
}
