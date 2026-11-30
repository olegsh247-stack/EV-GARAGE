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
  const dateText = /<ValCurs\b[^>]*\bDate="(\d{2})\.(\d{2})\.(\d{4})"/.exec(xml);
  if (!dateText) throw new Error("CBR response does not contain a valid rate date");
  const [, day, month, year] = dateText;
  const rateDate = `${year}-${month}-${day}`;
  const blocks = [...xml.matchAll(/<Valute\b[^>]*>([\s\S]*?)<\/Valute>/g)];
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

function getMoscowDate(): string {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Europe/Moscow",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(new Date());
  const values = Object.fromEntries(parts.map((part) => [part.type, part.value]));
  return `${values.year}-${values.month}-${values.day}`;
}

function toCbrDateRequest(isoDate: string): string {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(isoDate);
  if (!match) throw new Error("A valid customs declaration date is required for the CBR rate");
  const [, year, month, day] = match;
  const parsed = new Date(Date.UTC(Number(year), Number(month) - 1, Number(day)));
  if (
    parsed.getUTCFullYear() !== Number(year) ||
    parsed.getUTCMonth() !== Number(month) - 1 ||
    parsed.getUTCDate() !== Number(day)
  ) {
    throw new Error("A valid customs declaration date is required for the CBR rate");
  }
  return `${day}/${month}/${year}`;
}

export async function getImportCurrencyRates(requestedDate?: string): Promise<CurrencyRates> {
  const cbrDateRequest = requestedDate ? toCbrDateRequest(requestedDate) : null;
  const isEstimate = Boolean(requestedDate && requestedDate > getMoscowDate());
  const requestUrl = requestedDate && !isEstimate
    ? `${CBR_DAILY_URL}?date_req=${encodeURIComponent(cbrDateRequest as string)}`
    : CBR_DAILY_URL;
  const response = await fetch(requestUrl, {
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
    source: requestUrl,
    requestedDate: requestedDate ?? null,
    isEstimate,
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
