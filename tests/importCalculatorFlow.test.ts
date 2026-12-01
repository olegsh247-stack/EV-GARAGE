import assert from "node:assert/strict";
import test from "node:test";
import { classifyCustomsAge } from "../src/lib/import-calculator/customsAge.ts";
import { calculatePersonalImportCustoms } from "../src/lib/import-calculator/customsDuty.ts";
import { getImportCurrencyRates } from "../src/lib/import-calculator/exchangeRates.ts";
import { calculatePersonalUseRecyclingFee } from "../src/lib/import-calculator/recyclingFee.ts";

const cbrXml = `<?xml version="1.0" encoding="windows-1251"?>
<ValCurs Date="30.11.2026" name="Foreign Currency Market">
  <Valute ID="R01375"><NumCode>156</NumCode><CharCode>CNY</CharCode><Nominal>1</Nominal><Name>Китайский юань</Name><Value>11,50</Value></Valute>
  <Valute ID="R01235"><NumCode>840</NumCode><CharCode>USD</CharCode><Nominal>1</Nominal><Name>Доллар США</Name><Value>80,00</Value></Valute>
  <Valute ID="R01239"><NumCode>978</NumCode><CharCode>EUR</CharCode><Nominal>1</Nominal><Name>Евро</Name><Value>90,00</Value></Valute>
</ValCurs>`;

async function withCbrFixture<T>(run: () => Promise<T>): Promise<T> {
  const originalFetch = globalThis.fetch;
  globalThis.fetch = async () => new Response(cbrXml, {
    status: 200,
    headers: { "Content-Type": "application/xml" },
  });
  try {
    return await run();
  } finally {
    globalThis.fetch = originalFetch;
  }
}

test("complete personal ICE import flow calculates CBR conversion, customs and recycling fee", async () => {
  await withCbrFixture(async () => {
    const declarationDate = "2026-11-30";
    const rates = await getImportCurrencyRates(declarationDate);
    const customsAge = classifyCustomsAge(2023, 1, declarationDate, 10);
    assert.equal(customsAge.status, "calculated");
    if (customsAge.status !== "calculated") return;

    const purchasePriceCny = 100_000;
    const vehiclePriceRub = purchasePriceCny * rates.rates.CNY.rubPerUnit;
    const logisticsRub = 13_000;
    const customs = calculatePersonalImportCustoms({
      powertrain: "ICE",
      ageCategory: customsAge.category,
      customsValueRub: vehiclePriceRub,
      eurRubRate: rates.rates.EUR.rubPerUnit,
      engineDisplacementCc: 1_600,
      p30PowerKw: null,
      p30Source: "ПТС",
      erevSerialConfirmed: false,
      declarationDate,
    });
    assert.equal(customs.status, "calculated");
    if (customs.status !== "calculated") return;

    const recycling = calculatePersonalUseRecyclingFee({
      powertrain: "ICE",
      p30PowerKw: null,
      p30Source: "ПТС",
      engineDisplacementCc: 1_600,
      icePowerKw: 110,
      manufactureYear: 2023,
      manufactureMonth: 1,
      manufactureDay: 10,
      paymentDate: declarationDate,
      personalUseCriteriaConfirmed: true,
      erevSerialConfirmed: false,
    });
    assert.equal(recycling.status, "calculated");
    if (recycling.status !== "calculated") return;

    const total = vehiclePriceRub + logisticsRub + customs.totalCustomsRub + recycling.amountRub;
    assert.equal(rates.rates.CNY.rubPerUnit, 11.5);
    assert.equal(customs.totalCustomsRub, 373_541);
    assert.equal(recycling.amountRub, 5_200);
    assert.equal(total, 1_541_741);
  });
});

test("incomplete recycling-fee evidence prevents a complete import total", async () => {
  await withCbrFixture(async () => {
    const rates = await getImportCurrencyRates("2026-11-30");
    const customsAge = classifyCustomsAge(2023, 1, "2026-11-30", 10);
    assert.equal(customsAge.status, "calculated");
    if (customsAge.status !== "calculated") return;
    const customs = calculatePersonalImportCustoms({
      powertrain: "ICE",
      ageCategory: customsAge.category,
      customsValueRub: 1_150_000,
      eurRubRate: rates.rates.EUR.rubPerUnit,
      engineDisplacementCc: 1_600,
      p30PowerKw: null,
      p30Source: "ПТС",
      erevSerialConfirmed: false,
      declarationDate: "2026-11-30",
    });
    assert.equal(customs.status, "calculated");
    const recycling = calculatePersonalUseRecyclingFee({
      powertrain: "ICE",
      p30PowerKw: null,
      p30Source: "ПТС",
      engineDisplacementCc: 1_600,
      icePowerKw: 110,
      manufactureYear: 2023,
      manufactureMonth: 1,
      manufactureDay: 10,
      paymentDate: "2026-11-30",
      personalUseCriteriaConfirmed: false,
      erevSerialConfirmed: false,
    });
    assert.equal(recycling.status, "blocked");
    const recyclingAmount = recycling.status === "calculated" ? recycling.amountRub : null;
    const completeTotal = customs.status === "calculated" && recyclingAmount !== null
      ? 1_150_000 + 13_000 + customs.totalCustomsRub + recyclingAmount
      : null;
    assert.equal(completeTotal, null);
  });
});
