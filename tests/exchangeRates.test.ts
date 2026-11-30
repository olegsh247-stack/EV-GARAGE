import assert from "node:assert/strict";
import test from "node:test";
import { getImportCurrencyRates } from "../src/lib/import-calculator/exchangeRates.ts";

const xml = `<?xml version="1.0" encoding="windows-1251"?>
<ValCurs Date="30.11.2026" name="Foreign Currency Market">
  <Valute ID="R01375"><NumCode>156</NumCode><CharCode>CNY</CharCode><Nominal>1</Nominal><Name>Китайский юань</Name><Value>11,50</Value></Valute>
  <Valute ID="R01235"><NumCode>840</NumCode><CharCode>USD</CharCode><Nominal>1</Nominal><Name>Доллар США</Name><Value>80,00</Value></Valute>
  <Valute ID="R01239"><NumCode>978</NumCode><CharCode>EUR</CharCode><Nominal>1</Nominal><Name>Евро</Name><Value>90,00</Value></Valute>
</ValCurs>`;

async function withMockedFetch(run: (requestedUrl: string) => Promise<void>) {
  const originalFetch = globalThis.fetch;
  let requestedUrl = "";
  globalThis.fetch = async (input: RequestInfo | URL) => {
    requestedUrl = String(input);
    return new Response(xml, { status: 200, headers: { "Content-Type": "application/xml" } });
  };
  try {
    await run(requestedUrl);
  } finally {
    globalThis.fetch = originalFetch;
  }
}

test("historical customs date requests the official CBR rate for that date", async () => {
  const pastDate = new Date(Date.now() - 10 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);
  await withMockedFetch(async () => {
    const rates = await getImportCurrencyRates(pastDate);
    assert.equal(rates.requestedDate, pastDate);
    assert.equal(rates.isEstimate, false);
    assert.equal(rates.rateDate, "2026-11-30");
    assert.equal(rates.rates.CNY.rubPerUnit, 11.5);
    assert.match(rates.source, /date_req=/);
  });
});

test("future customs date uses the latest published CBR rate and marks it as an estimate", async () => {
  const futureDate = new Date(Date.now() + 10 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);
  await withMockedFetch(async () => {
    const rates = await getImportCurrencyRates(futureDate);
    assert.equal(rates.requestedDate, futureDate);
    assert.equal(rates.isEstimate, true);
    assert.equal(rates.rateDate, "2026-11-30");
    assert.equal(rates.rates.USD.rubPerUnit, 80);
    assert.equal(rates.source, "https://www.cbr.ru/scripts/XML_daily.asp");
  });
});

test("invalid customs date is rejected before requesting CBR", async () => {
  await assert.rejects(() => getImportCurrencyRates("2026-02-30"), /valid customs declaration date/i);
});
