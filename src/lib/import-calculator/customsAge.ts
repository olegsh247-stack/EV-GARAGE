export type CustomsAgeCategory = "up_to_3_years" | "over_3_to_5_years" | "over_5_years";
export type CustomsAgeDateBasis = "exact_day" | "month_15th" | "year_july_1";

export type CustomsAgeClassification =
  | {
      status: "calculated";
      category: CustomsAgeCategory;
      label: string;
      manufactureDate: string;
      dateBasis: CustomsAgeDateBasis;
    }
  | { status: "blocked"; reason: string };

function parseIsoDate(value: string): Date | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (!match) return null;
  const [, yearText, monthText, dayText] = match;
  const year = Number(yearText), month = Number(monthText), day = Number(dayText);
  const date = new Date(Date.UTC(year, month - 1, day));
  return date.getUTCFullYear() === year && date.getUTCMonth() === month - 1 && date.getUTCDate() === day
    ? date
    : null;
}

function anniversaryTimestamp(year: number, monthIndex: number, day: number, years: number): number {
  const targetYear = year + years;
  const lastDay = new Date(Date.UTC(targetYear, monthIndex + 1, 0)).getUTCDate();
  return Date.UTC(targetYear, monthIndex, Math.min(day, lastDay));
}

/**
 * EAEU Commission Board Decision No. 74, paragraph 5:
 * - year + month established: deemed release date is the 15th of that month;
 * - year only established: deemed release date is July 1.
 * An exact documented day takes precedence over both defaults.
 */
export function classifyCustomsAge(
  manufactureYear: number,
  manufactureMonth: number | null | undefined,
  declarationDateInput: string,
  manufactureDay?: number | null,
): CustomsAgeClassification {
  if (!Number.isInteger(manufactureYear) || manufactureYear < 1900 || manufactureYear > 2200) {
    return { status: "blocked", reason: "Укажи корректный год изготовления автомобиля." };
  }
  if (manufactureMonth != null && (!Number.isInteger(manufactureMonth) || manufactureMonth < 1 || manufactureMonth > 12)) {
    return { status: "blocked", reason: "Укажи корректный месяц изготовления автомобиля." };
  }
  if (manufactureMonth == null && manufactureDay != null) {
    return { status: "blocked", reason: "День изготовления нельзя указать без месяца." };
  }

  const declaration = parseIsoDate(declarationDateInput);
  if (!declaration) {
    return { status: "blocked", reason: "Укажи корректную предполагаемую дату таможенного оформления." };
  }

  const dateBasis: CustomsAgeDateBasis = manufactureMonth == null
    ? "year_july_1"
    : manufactureDay == null ? "month_15th" : "exact_day";
  const effectiveManufactureMonth = manufactureMonth ?? 7;
  const effectiveManufactureDay = manufactureDay ?? (manufactureMonth == null ? 1 : 15);
  const manufactureDateValue = new Date(Date.UTC(
    manufactureYear,
    effectiveManufactureMonth - 1,
    effectiveManufactureDay,
  ));
  if (
    manufactureDateValue.getUTCFullYear() !== manufactureYear ||
    manufactureDateValue.getUTCMonth() !== effectiveManufactureMonth - 1 ||
    manufactureDateValue.getUTCDate() !== effectiveManufactureDay
  ) {
    return { status: "blocked", reason: "Укажи корректный день изготовления автомобиля." };
  }

  const manufactureTimestamp = manufactureDateValue.getTime();
  const declarationTimestamp = declaration.getTime();
  if (declarationTimestamp < manufactureTimestamp) {
    return { status: "blocked", reason: "Дата таможенного оформления раньше установленного момента выпуска автомобиля." };
  }

  const threeYearAnniversary = anniversaryTimestamp(
    manufactureYear, effectiveManufactureMonth - 1, effectiveManufactureDay, 3,
  );
  const fiveYearAnniversary = anniversaryTimestamp(
    manufactureYear, effectiveManufactureMonth - 1, effectiveManufactureDay, 5,
  );
  const manufactureDate = `${String(effectiveManufactureDay).padStart(2, "0")}.${String(effectiveManufactureMonth).padStart(2, "0")}.${manufactureYear}`;

  if (declarationTimestamp <= threeYearAnniversary) {
    return { status: "calculated", category: "up_to_3_years", label: "До 3 лет включительно", manufactureDate, dateBasis };
  }
  if (declarationTimestamp <= fiveYearAnniversary) {
    return { status: "calculated", category: "over_3_to_5_years", label: "Свыше 3 до 5 лет включительно", manufactureDate, dateBasis };
  }
  return { status: "calculated", category: "over_5_years", label: "Свыше 5 лет", manufactureDate, dateBasis };
}
