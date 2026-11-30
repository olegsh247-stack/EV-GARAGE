import { NextRequest, NextResponse } from "next/server";
import { isAdmin } from "@/lib/adminAuth";
import {
  searchReferenceBrands,
  searchReferenceModels,
  searchReferenceTrims,
} from "@/lib/import-calculator/vehicleReference";
import { getImportCurrencyRates } from "@/lib/import-calculator/exchangeRates";
import { jsonError } from "@/lib/apiError";

export async function GET(request: NextRequest) {
  if (!isAdmin(request)) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }

  const params = request.nextUrl.searchParams;
  const type = params.get("type") ?? "brands";
  const search = params.get("q") ?? "";

  try {
    if (type === "brands") {
      const brands = await searchReferenceBrands(search);
      return NextResponse.json({ brands });
    }

    if (type === "models") {
      const rawBrandId = params.get("brandId");
      const brandId = rawBrandId ? Number(rawBrandId) : undefined;
      if (brandId !== undefined && (!Number.isInteger(brandId) || brandId <= 0)) {
        return NextResponse.json({ error: "invalid brandId" }, { status: 400 });
      }
      const models = await searchReferenceModels(search, brandId);
      return NextResponse.json({ models });
    }

    if (type === "trims") {
      const rawModelId = params.get("modelId");
      const modelId = rawModelId ? Number(rawModelId) : undefined;
      if (modelId !== undefined && (!Number.isInteger(modelId) || modelId <= 0)) {
        return NextResponse.json({ error: "invalid modelId" }, { status: 400 });
      }
      const trims = await searchReferenceTrims(search, modelId);
      return NextResponse.json({ trims });
    }

    if (type === "rates") {
      const rates = await getImportCurrencyRates();
      return NextResponse.json(rates);
    }

    return NextResponse.json({ error: "unsupported lookup type" }, { status: 400 });
  } catch (error) {
    return jsonError(error, "import-calculator-reference");
  }
}
