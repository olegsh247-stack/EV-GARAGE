import type { CurrencyRates, ImportCurrency } from "./types";

const CBR_DAILY_URL = "https://www.cbr.ru/scripts/XML_daily.asp";

type ParsedRate = { nominal: number; value: number };

function parseCbrNumber(value: string | undefined): number {
  if (!value) return Number.NaN;
  return Number(value.replace(",", ".").trim());
}

function readTag(block: string, tag: string): string | undefined {
  return new RegExp(`<${tag}>([^<]+)<\\/${tag}>`).exec(block)?.[1]?.trim();
}

function parseCbrDailyXml(xml: string): { rateDate: string; rates: Record<ImportCurrency, ParsedRate> } {
  const dateText = /<ValCurs\\b[^>]*\\bDate="(\\d{2})\\.(\\d{2})\\.(\\d{4})"/.exec(xml);
  if (!dateText) throw new Error("CBR response does not contain a valid rate date");
  const [, day, month, year] = dateText;
  const rateDate = `${year}-${month}-${day}`;
  const blocks = [...xml.matchAll(/<Valute\\b[^>]*>([\\s\\S]*?)<\\/Valute>/g)];
  const rates = {} as Record<ImportCurrency, ParsedRate>;

  for (const currency of ["CNY", "USD", "EUR"] as const) {
    const block = blocks.find((match) => readTag(match[1], "CharCode") === currency)?.[1];
    if (!block) throw new Error(`CBR response does not contain ${currency}`);
    const nominal = parseCbrNumber(readTag(block, "Nominal"));
    const value = parseCbrNumber(readTag(block, "Value"));
    if (!Number.isFinite(nominal) || !Number.isFinite(value) || nominal <= 0 || value <= 0) {
      throw new Error(`CBR response contains an invalid ${currency} rate`);
    }
    rates[currency] = { nominal, value };
  }

  return { rateDate, rates };
}

export async function getImportCurrencyRates(): Promise<CurrencyRates> {
  const response = await fetch(CBR_DAILY_URL, {
    cache: "no-store",
    headers: { Accept: "application/xml, text/xml" },
  });

  if (!response.ok) {
    throw new Error(`CBR currency service returned HTTP ${response.status}`);
  }

  const xml = await response.text();
  const data = parseCbrDailyXml(xml);
  const rates = {} as CurrencyRates["rates"];

  for (const currency of ["CNY", "USD", "EUR"] as const) {
    const item = data.rates[currency];
    rates[currency] = {
      nominal: item.nominal,
      value: item.value,
      rubPerUnit: item.value / item.nominal,
    };
  }

  return {
    rateDate: data.rateDate,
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
