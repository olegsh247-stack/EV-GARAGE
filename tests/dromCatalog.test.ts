import assert from "node:assert/strict";
import test from "node:test";
import { extractDromPhoto, parseDromVariants } from "../src/lib/import-calculator/dromCatalog.ts";

test("Drom generation parser extracts trim links and production periods", () => {
  const html = `
    <table>
      <tr><td>1.5 л, 181 л.с., Бензин, Робот, Передний (FF)</td></tr>
      <tr><td><a href="/catalog/lynk_and_co/03/452198/">1.5 AMT Plus</a></td><td>10.2022 - н.в.</td><td>BHE15-EFZ</td></tr>
      <tr><td><a href="/catalog/lynk_and_co/03/452199/">1.5 AMT Pro</a></td><td>10.2022 - н.в.</td><td>BHE15-EFZ</td></tr>
    </table>`;
  const variants = parseDromVariants(html);
  assert.equal(variants.length, 2);
  assert.equal(variants[0].name, "1.5 AMT Plus");
  assert.equal(variants[0].period, "10.2022 - н.в.");
  assert.equal(variants[0].url, "https://www.drom.ru/catalog/lynk_and_co/03/452198/");
  assert.match(variants[0].engine ?? "", /1\.5 л, 181 л\.с\./);
});

test("Drom parser ignores links outside the catalog and duplicate modification URLs", () => {
  const html = `
    <a href="https://example.com/catalog/car/1/">Wrong host</a>
    <a href="/catalog/lynk_and_co/03/452198/">1.5 AMT Plus</a>
    <a href="/catalog/lynk_and_co/03/452198/">1.5 AMT Plus duplicate</a>
    <a href="/catalog/lynk_and_co/03/g_2022_17088/">Generation</a>`;
  const variants = parseDromVariants(html);
  assert.equal(variants.length, 1);
});

test("Drom photo extraction accepts HTTPS Drom-hosted images only", () => {
  assert.equal(
    extractDromPhoto('<meta property="og:image" content="https://s.auto.drom.ru/photo/vehicle.jpg">'),
    "https://s.auto.drom.ru/photo/vehicle.jpg",
  );
  assert.equal(
    extractDromPhoto('<meta property="og:image" content="https://example.com/car.jpg">'),
    null,
  );
});
