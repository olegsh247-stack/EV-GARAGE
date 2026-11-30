import type { ReferencePowertrain } from "./types";

export type VehicleAgeBand = "up_to_3_years" | "over_3_years";

export type RecyclingFeeInput = {
  powertrain: ReferencePowertrain;
  p30PowerKw: number | null;
  p30Source: string;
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
      p30PowerKw: number;
      baseRateRub: number;
      legalBasis: string;
      note: string;
    }
  | {
      status: "blocked";
      reason: string;
    };

const LEGAL_BASIS =
  "Постановление Правительства РФ от 26.12.2013 № 1291, Перечень, раздел I, пункт 3 и примечание 7; редакция, действующая в 2026 году.";

const EV_EREV_2026_BRACKETS = [
  { max: 58.84, under3: 0.17, over3: 0.26 },
  { max: 73.55, under3: 49.56, over3: 82.08 },
  { max: 95.61, under3: 65.88, over3: 95.64 },
  { max: 117.68, under3: 78, over3: 111.36 },
  { max: 139.75, under3: 92.4, over3: 129.72 },
  { max: 161.81, under3: 109.68, over3: 151.2 },
  { max: 183.88, under3: 129.96, over3: 176.16 },
  { max: 205.94, under3: 153.96, over3: 205.2 },
  { max: Number.POSITIVE_INFINITY, under3: 182.4, over3: 239.04 },
] as const;

function getAgeBand(
  manufactureYear: number,
  manufactureMonth: number,
  manufactureDay: number | null | undefined,
  paymentDate: Date,
): VehicleAgeBand | "ambiguous" | "invalid" {
  const manufactureMonthIndex = manufactureYear * 12 + manufactureMonth - 1;
  const paymentMonthIndex = paymentDate.getFullYear() * 12 + paymentDate.getMonth();
  const monthDifference = paymentMonthIndex - manufactureMonthIndex;

  if (!Number.isInteger(manufactureYear) || !Number.isInteger(manufactureMonth) || manufactureMonth < 1 || manufactureMonth > 12) return "invalid";
  if (monthDifference < 0) return "invalid";
  if (monthDifference < 36) return "up_to_3_years";
  if (monthDifference > 36) return "over_3_years";
  if (manufactureDay == null) return "ambiguous";

  if (!Number.isInteger(manufactureDay) || manufactureDay < 1 || manufactureDay > 31) return "invalid";
  const manufactureDate = new Date(
    manufactureYear,
    manufactureMonth - 1,
    manufactureDay,
    12,
  );
  if (
    Number.isNaN(manufactureDate.getTime()) ||
    manufactureDate.getFullYear() !== manufactureYear ||
    manufactureDate.getMonth() !== manufactureMonth - 1 ||
    manufactureDate.getDate() !== manufactureDay
  ) return "invalid";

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

export function calculatePersonalUseRecyclingFee(
  input: RecyclingFeeInput,
): RecyclingFeeResult {
  if (input.powertrain === "EREV" && !input.erevSerialConfirmed) {
    return {
      status: "blocked",
      reason: "Для EREV нужно подтвердить по техдокументации, что ДВС работает только как генератор и не имеет механической связи с трансмиссией.",
    };
  }

  if (input.powertrain !== "BEV" && input.powertrain !== "EREV") {
    return {
      status: "blocked",
      reason:
        "Для PHEV, HEV и ДВС нужна отдельная таблица коэффициентов с учётом объёма и мощности ДВС. Тариф BEV/EREV к ним неприменим.",
    };
  }

  if (!input.personalUseCriteriaConfirmed) {
    return {
      status: "blocked",
      reason:
        "Не подтверждено выполнение всех условий применения коэффициента для личного пользования по примечанию 7 к Перечню Постановления № 1291.",
    };
  }

  if (!input.p30Source.trim()) {
    return {
      status: "blocked",
      reason: "Укажи документальный источник 30-минутной мощности (ОТТС, СБКТС, ЭПТС или иной допустимый документ).",
    };
  }

  if (!Number.isFinite(input.p30PowerKw) || (input.p30PowerKw ?? 0) <= 0) {
    return {
      status: "blocked",
      reason:
        "Нужна подтверждённая максимальная 30-минутная мощность электродвигателя в кВт. Пиковая мощность не подходит.",
    };
  }

  const paymentDate = new Date(`${input.paymentDate}T12:00:00`);
  if (Number.isNaN(paymentDate.getTime())) {
    return { status: "blocked", reason: "Укажи корректную дату расчёта утильсбора." };
  }

  if (paymentDate.getFullYear() !== 2026) {
    return {
      status: "blocked",
      reason:
        "В этой версии подтверждены коэффициенты на 2026 год. Для другого года нужна соответствующая редакция таблицы.",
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
        "Автомобилю исполняется ровно три года в указанном месяце. Для выбора ставки нужна точная дата изготовления.",
    };
  }
  if (ageBand === "invalid") {
    return {
      status: "blocked",
      reason: "Дата изготовления не может быть позже даты расчёта утильсбора.",
    };
  }

  const p30PowerKw = input.p30PowerKw as number;
  const bracket = EV_EREV_2026_BRACKETS.find(
    (item) => p30PowerKw <= item.max,
  );

  if (!bracket) {
    return { status: "blocked", reason: "Не удалось подобрать коэффициент по мощности." };
  }

  const coefficient =
    ageBand === "up_to_3_years" ? bracket.under3 : bracket.over3;
  const baseRateRub = 20_000;

  return {
    status: "calculated",
    amountRub: baseRateRub * coefficient,
    coefficient,
    ageBand,
    p30PowerKw,
    baseRateRub,
    legalBasis: LEGAL_BASIS,
    note:
      "Расчёт только утилизационного сбора. Применение личного коэффициента зависит от фактического выполнения всех условий примечания 7.",
  };
}
