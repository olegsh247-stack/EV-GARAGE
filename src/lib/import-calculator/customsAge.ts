export type CustomsAgeCategory = "up_to_3_years" | "over_3_to_5_years" | "over_5_years";

export type CustomsAgeClassification =
  | { status: "calculated"; category: CustomsAgeCategory; label: string; manufactureDate: string }
  | { status: "blocked"; reason: string };

/**
 * EAEU Commission Board Decision No. 74, paragraph 5:
 * when only manufacture year and month are established, the release date
 * for personal-use vehicles is deemed to be the 15th day of that month.
 */
export function classifyCustomsAge(
  manufactureYear: number,
  manufactureMonth: number,
  declarationDateInput: string,
): CustomsAgeClassification {
  if (
    !Number.isInteger(manufactureYear) || manufactureYear < 1900 || manufactureYear > 2200 ||
    !Number.isInteger(manufactureMonth) || manufactureMonth < 1 || manufactureMonth > 12
  ) {
    return { status: "blocked", reason: "Укажи корректные год и месяц изготовления автомобиля." };
  }

  const match = /^(\\d{4})-(\\d{2})-(\\d{2})$/.exec(declarationDateInput);
  if (!match) {
    return { status: "blocked", reason: "Укажи корректную предполагаемую дату таможенного оформления." };
  }

  const [year, month, day] = match.slice(1).map(Number);
  const declarationTimestamp = Date.UTC(year, month - 1, day);
  const declaration = new Date(declarationTimestamp);
  if (
    declaration.getUTCFullYear() !== year || declaration.getUTCMonth() !== month - 1 ||
    declaration.getUTCDate() !== day
  ) {
    return { status: "blocked", reason: "Укажи корректную предполагаемую дату таможенного оформления." };
  }

  const manufactureTimestamp = Date.UTC(manufactureYear, manufactureMonth - 1, 15);
  if (declarationTimestamp < manufactureTimestamp) {
    return { status: "blocked", reason: "Дата таможенного оформления раньше установленного момента выпуска автомобиля." };
  }

  const threeYearAnniversary = Date.UTC(manufactureYear + 3, manufactureMonth - 1, 15);
  const fiveYearAnniversary = Date.UTC(manufactureYear + 5, manufactureMonth - 1, 15);
  const manufactureDate = `15.${String(manufactureMonth).padStart(2, "0")}.${manufactureYear}`;

  if (declarationTimestamp <= threeYearAnniversary) {
    return { status: "calculated", category: "up_to_3_years", label: "До 3 лет включительно", manufactureDate };
  }
  if (declarationTimestamp <= fiveYearAnniversary) {
    return { status: "calculated", category: "over_3_to_5_years", label: "Свыше 3 до 5 лет включительно", manufactureDate };
  }
  return { status: "calculated", category: "over_5_years", label: "Свыше 5 лет", manufactureDate };
}
