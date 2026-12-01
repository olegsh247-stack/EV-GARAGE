export type DromCatalogVariant = {
  id: string;
  name: string;
  url: string;
  period: string | null;
  engine: string | null;
};

export type DromCatalogGeneration = {
  id: string;
  label: string;
  url: string;
  photoUrl: string | null;
  variants: DromCatalogVariant[];
};

export type DromCatalogResult = {
  source: "Drom.ru";
  sourceUrl: string;
  brand: string;
  model: string;
  year: number;
  generations: DromCatalogGeneration[];
};

const DROM_ORIGIN = "https://www.drom.ru";
const MAX_GENERATIONS = 8;

function decodeHtml(value: string): string {
  return value
    .replace(/&nbsp;|&#160;/gi, " ")
    .replace(/&amp;/gi, "&")
    .replace(/&quot;/gi, '"')
    .replace(/&#39;|&apos;/gi, "'")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .replace(/&#(\d+);/g, (_, code: string) => String.fromCodePoint(Number(code)));
}

function cleanText(value: string): string {
  return decodeHtml(value.replace(/<script[\s\S]*?<\/script>/gi, " ")
    .replace(/<style[\s\S]*?<\/style>/gi, " ")
    .replace(/<[^>]+>/g, " "))
    .replace(/\s+/g, " ")
    .trim();
}

function absoluteDromUrl(value: string): string | null {
  try {
    const url = new URL(value, DROM_ORIGIN);
    return url.hostname === "www.drom.ru" && url.pathname.startsWith("/catalog/")
      ? url.toString()
      : null;
  } catch {
    return null;
  }
}

function slug(value: string): string {
  return value.toLocaleLowerCase("en-US")
    .replace(/&/g, " and ")
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "");
}

export function extractDromPhoto(html: string): string | null {
  const candidates = [
    /<meta[^>]+property=["']og:image["'][^>]+content=["']([^"']+)["']/i,
    /<meta[^>]+content=["']([^"']+)["'][^>]+property=["']og:image["']/i,
    /<img[^>]+(?:src|data-src)=["']((?:https?:)?\\/\\/[^"']*(?:drom|autoru)[^"']+)["']/i,
  ];
  for (const pattern of candidates) {
    const match = html.match(pattern);
    if (!match?.[1]) continue;
    try {
      const url = new URL(decodeHtml(match[1]), DROM_ORIGIN);
      if (url.protocol === "https:" && /drom|static/i.test(url.hostname)) return url.toString();
    } catch { /* ignore malformed image URLs */ }
  }
  return null;
}

export function parseDromVariants(html: string): DromCatalogVariant[] {
  const variants: DromCatalogVariant[] = [];
  const seen = new Set<string>();
  const anchorPattern = /<a\b[^>]*href=["']([^"'#]+)["'][^>]*>([\s\S]*?)<\/a>/gi;
  for (const match of html.matchAll(anchorPattern)) {
    const url = absoluteDromUrl(match[1]);
    const name = cleanText(match[2]);
    if (!url || !name || name.length > 90) continue;
    const pathname = new URL(url).pathname;
    if (!/\/catalog\/.+\/\d+\/?$/.test(pathname)) continue;
    if (/^(сравнить|показать еще|показать ещё)$/i.test(name)) continue;
    if (seen.has(url)) continue;
    seen.add(url);

    const anchorIndex = match.index ?? 0;
    const rowStart = Math.max(html.lastIndexOf("<tr", anchorIndex), 0);
    const rowEndCandidate = html.indexOf("</tr>", anchorIndex);
    const rowEnd = rowEndCandidate >= 0 ? rowEndCandidate : Math.min(html.length, anchorIndex + 1200);
    const rowText = cleanText(html.slice(rowStart, rowEnd));
    const periodMatch = rowText.match(/(\d{2}\.\d{4}\s*[-–]\s*(?:\d{2}\.\d{4}|н\.\s*в\.|по настоящее время))/i);
    const previousRows = [...html.slice(0, anchorIndex).matchAll(/<tr\b[\s\S]*?<\/tr>/gi)].slice(-8).reverse();
    const engineGroup = previousRows.map((row) => cleanText(row[0])).find((text) => /\d(?:[.,]\d)?\s*л/i.test(text) && /\d{2,3}\s*л\.?\s*с/i.test(text));
    const engineMatch = rowText.match(/\b([A-Z][A-Z0-9-]{4,})\b/);
    variants.push({
      id: pathname.split("/").filter(Boolean).at(-1) ?? url,
      name,
      url,
      period: periodMatch?.[1] ?? null,
      engine: engineGroup || engineMatch?.[1] || null,
    });
  }
  return variants;
}

function parseGenerationLinks(html: string): Array<{ url: string; label: string }> {
  const found: Array<{ url: string; label: string }> = [];
  const seen = new Set<string>();
  const pattern = /<a\b[^>]*href=["']([^"'#]+)["'][^>]*>([\s\S]*?)<\/a>/gi;
  for (const match of html.matchAll(pattern)) {
    const url = absoluteDromUrl(match[1]);
    const label = cleanText(match[2]);
    if (!url || !/\/g_[^/]+\/?$/.test(new URL(url).pathname) || !label) continue;
    if (seen.has(url)) continue;
    seen.add(url);
    found.push({ url, label });
    if (found.length >= MAX_GENERATIONS) break;
  }
  return found;
}

async function fetchDromPage(url: string): Promise<string> {
  const response = await fetch(url, {
    headers: {
      "User-Agent": "Mozilla/5.0 (compatible; EV-GARAGE vehicle catalog research)",
      Accept: "text/html,application/xhtml+xml",
      "Accept-Language": "ru-RU,ru;q=0.9,en;q=0.8",
    },
    signal: AbortSignal.timeout(12_000),
    cache: "no-store",
  });
  if (!response.ok) throw new Error(`Drom.ru вернул HTTP ${response.status}.`);
  const html = await response.text();
  if (!html.includes("<html") && !html.includes("<HTML")) {
    throw new Error("Drom.ru вернул страницу в неподдерживаемом формате.");
  }
  return html;
}

export async function searchDromCatalog(
  brand: string,
  model: string,
  year: number,
): Promise<DromCatalogResult> {
  const cleanBrand = brand.trim();
  const cleanModel = model.trim();
  if (!cleanBrand || !cleanModel || !Number.isInteger(year) || year < 1900 || year > 2200) {
    throw new Error("Для поиска Drom укажи марку, модель и корректный год.");
  }

  const sourceUrl = `${DROM_ORIGIN}/catalog/${slug(cleanBrand)}/${slug(cleanModel)}/${year}/`;
  const yearHtml = await fetchDromPage(sourceUrl);
  const title = cleanText(yearHtml.match(/<h1\b[^>]*>([\s\S]*?)<\/h1>/i)?.[1] ?? "");
  if (!title) throw new Error("Drom.ru не вернул заголовок страницы каталога.");

  const generationLinks = parseGenerationLinks(yearHtml);
  const variants = parseDromVariants(yearHtml);
  const generationPages = generationLinks.length
    ? await Promise.all(generationLinks.map(async (generation) => {
        try {
          const html = await fetchDromPage(generation.url);
          return { generation, photoUrl: extractDromPhoto(html), variants: parseDromVariants(html) };
        } catch {
          return { generation, photoUrl: null, variants: [] as DromCatalogVariant[] };
        }
      }))
    : [{ generation: { url: sourceUrl, label: title || `${cleanBrand} ${cleanModel} ${year}` }, photoUrl: extractDromPhoto(yearHtml), variants: parseDromVariants(yearHtml) }];

  const matchedVariants = variants.filter((variant) => {
    if (!variant.period) return true;
    const years = [...variant.period.matchAll(/\d{4}/g)].map((item) => Number(item[0]));
    return years.length === 0 || (years[0] <= year && (years.length < 2 || years[1] >= year));
  });

  const generations = generationPages.map(({ generation, photoUrl, variants: generationVariants }, index) => ({
    id: `drom-generation-${index + 1}`,
    label: generation.label,
    url: generation.url,
    photoUrl,
    variants: (generationVariants.length ? generationVariants : matchedVariants).filter((variant) => {
      if (!variant.period) return true;
      const years = [...variant.period.matchAll(/\d{4}/g)].map((item) => Number(item[0]));
      return years.length === 0 || (years[0] <= year && (years.length < 2 || years[1] >= year));
    }),
  }));

  if (generations.length === 0 || generations.every((generation) => generation.variants.length === 0)) {
    throw new Error("На странице Drom не удалось извлечь комплектации. Проверь модель на Drom или используй ручной ввод.");
  }

  return {
    source: "Drom.ru",
    sourceUrl,
    brand: cleanBrand,
    model: cleanModel,
    year,
    generations,
  };
}
