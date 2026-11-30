import type { CurrencyRates, ImportCurrency } from "./types";

const CBR_DAILY_URL = "https://www.cbr-xml-daily.ru/daily_json.js";
const CACHE_SECONDS = 60 * 60 * 6;

type CbrCurrency = {
  Nominal?: number;
  Value?: number;
};

type CbrDailyResponse = {
  Date?: string;
  Valute?: Record<string, CbrCurrency>;
};

export async function getImportCurrencyRates(): Promise<CurrencyRates> {
  const response = await fetch(CBR_DAILY_URL, {
    next: { revalidate: CACHE_SECONDS },
    headers: { Accept: "application/json" },
  });

  if (!response.ok) {
    throw new Error(`CBR currency service returned HTTP ${response.status}`);
  }

  const data = (await response.json()) as CbrDailyResponse;
  const currencies: ImportCurrency[] = ["CNY", "USD", "EUR"];
  const rates = {} as CurrencyRates["rates"];

  for (const currency of currencies) {
    const item = data.Valute?.[currency];
    if (
      !item ||
      typeof item.Value !== "number" ||
      typeof item.Nominal !== "number" ||
      item.Value <= 0 ||
      item.Nominal <= 0
    ) {
      throw new Error(`CBR response does not contain a valid ${currency} rate`);
    }

    rates[currency] = {
      nominal: item.Nominal,
      value: item.Value,
      rubPerUnit: item.Value / item.Nominal,
    };
  }

  if (!data.Date) {
    throw new Error("CBR response does not contain the rate date");
  }

  return {
    rateDate: data.Date,
    fetchedAt: new Date().toISOString(),
    source: CBR_DAILY_URL,
    rates,
  };
}

export function convertImportPriceToRub(
  amount: number,
  currency: ImportCurrency,
  rates: CurrencyRates,
): number {
  if (!Number.isFinite(amount) || amount <= 0) {
    throw new Error("Vehicle price must be a positive finite number");
  }
  return amount * rates.rates[currency].rubPerUnit;
}
