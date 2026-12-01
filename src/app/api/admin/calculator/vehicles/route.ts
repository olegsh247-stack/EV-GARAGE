import { NextRequest, NextResponse } from "next/server";
import { isAdmin } from "@/lib/adminAuth";
import { withTransaction } from "@/lib/pg";
import {
  searchReferenceBrands,
  searchReferenceModels,
  searchReferenceTrims,
} from "@/lib/import-calculator/vehicleReference";
import { getImportCurrencyRates } from "@/lib/import-calculator/exchangeRates";
import { jsonError } from "@/lib/apiError";
import type { ReferencePowertrain } from "@/lib/import-calculator/types";
import { searchDromCatalog } from "@/lib/import-calculator/dromCatalog";

const POWERTRAINS: ReferencePowertrain[] = ["BEV", "EREV", "PHEV", "HEV", "ICE"];

function optionalPositiveNumber(value: unknown): number | null {
  if (value === null || value === undefined || value === "") return null;
  const parsed = Number(value);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : null;
}

export async function GET(request: NextRequest) {
  if (!isAdmin(request)) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }

  const params = request.nextUrl.searchParams;
  const type = params.get("type") ?? "brands";
  const search = params.get("q") ?? "";

  try {
    if (type === "drom-catalog") {
      const brand = params.get("brand") ?? "";
      const model = params.get("model") ?? "";
      const year = Number(params.get("year"));
      const result = await searchDromCatalog(brand, model, year);
      return NextResponse.json(result, {
        headers: { "Cache-Control": "no-store, max-age=0" },
      });
    }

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
      return NextResponse.json(rates, {
        headers: { "Cache-Control": "no-store, max-age=0" },
      });
    }

    if (type === "customs-rates") {
      const requestedDate = params.get("date");
      if (!requestedDate || !/^\d{4}-\d{2}-\d{2}$/.test(requestedDate)) {
        return NextResponse.json({ error: "A valid date is required" }, { status: 400 });
      }
      const rates = await getImportCurrencyRates(requestedDate);
      return NextResponse.json(rates, {
        headers: { "Cache-Control": "no-store, max-age=0" },
      });
    }

    return NextResponse.json({ error: "unsupported lookup type" }, { status: 400 });
  } catch (error) {
    return jsonError(error, "import-calculator-reference");
  }
}

export async function POST(request: NextRequest) {
  if (!isAdmin(request)) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }

  try {
    const body = await request.json() as Record<string, unknown>;
    const brand = typeof body.brand === "string" ? body.brand.trim() : "";
    const model = typeof body.model === "string" ? body.model.trim() : "";
    const generation = typeof body.generation === "string" ? body.generation.trim() || null : null;
    const modelCode = typeof body.modelCode === "string" ? body.modelCode.trim() || null : null;
    const bodyStyle = typeof body.bodyStyle === "string" ? body.bodyStyle.trim() || null : null;
    const facelift = typeof body.facelift === "string" ? body.facelift.trim() || null : null;
    const market = typeof body.market === "string" ? body.market.trim() || null : null;
    const photoUrl = typeof body.photoUrl === "string" ? body.photoUrl.trim() || null : null;
    const catalogUrl = typeof body.catalogUrl === "string" ? body.catalogUrl.trim() || null : null;
    const productionMonthFrom = body.productionMonthFrom === null || body.productionMonthFrom === undefined || body.productionMonthFrom === ""
      ? null : Number(body.productionMonthFrom);
    const productionMonthTo = body.productionMonthTo === null || body.productionMonthTo === undefined || body.productionMonthTo === ""
      ? null : Number(body.productionMonthTo);
    const trim = typeof body.trim === "string" ? body.trim.trim() : "";
    const sourceName = typeof body.sourceName === "string" ? body.sourceName.trim() : "";
    const sourceUrl = typeof body.sourceUrl === "string" ? body.sourceUrl.trim() || null : null;
    const powertrain = body.powertrain as ReferencePowertrain;
    const productionYear = Number(body.productionYear);
    const productionMonth = body.productionMonth === null || body.productionMonth === undefined || body.productionMonth === ""
      ? null
      : Number(body.productionMonth);
    const p30Kw = optionalPositiveNumber(body.p30Kw);
    const engineDisplacementCc = optionalPositiveNumber(body.engineDisplacementCc);
    const icePowerKw = optionalPositiveNumber(body.icePowerKw);
    const motorPowerKw = optionalPositiveNumber(body.motorPowerKw);
    const batteryKwh = optionalPositiveNumber(body.batteryKwh);

    if (!brand || !model || !trim || !sourceName) {
      return NextResponse.json(
        { error: "brand, model, trim and sourceName are required" },
        { status: 400 },
      );
    }
    if (!POWERTRAINS.includes(powertrain)) {
      return NextResponse.json({ error: "invalid powertrain" }, { status: 400 });
    }
    if (!Number.isInteger(productionYear) || productionYear < 1900 || productionYear > 2200) {
      return NextResponse.json({ error: "invalid productionYear" }, { status: 400 });
    }
    if (productionMonth !== null && (!Number.isInteger(productionMonth) || productionMonth < 1 || productionMonth > 12)) {
      return NextResponse.json({ error: "invalid productionMonth" }, { status: 400 });
    }
    if ([productionMonthFrom, productionMonthTo].some((value) => value !== null &&
      (!Number.isInteger(value) || value < 1 || value > 12))) {
      return NextResponse.json({ error: "invalid model production month" }, { status: 400 });
    }
    for (const url of [photoUrl, catalogUrl]) {
      if (!url) continue;
      try { new URL(url); } catch {
        return NextResponse.json({ error: "invalid model URL" }, { status: 400 });
      }
    }
    if (body.p30Kw !== null && body.p30Kw !== undefined && body.p30Kw !== "" && p30Kw === null) {
      return NextResponse.json({ error: "invalid p30Kw" }, { status: 400 });
    }
    if (engineDisplacementCc !== null && !Number.isInteger(engineDisplacementCc)) {
      return NextResponse.json({ error: "engineDisplacementCc must be an integer" }, { status: 400 });
    }
    if (sourceUrl) {
      try {
        new URL(sourceUrl);
      } catch {
        return NextResponse.json({ error: "invalid sourceUrl" }, { status: 400 });
      }
    }

    const result = await withTransaction(async (client) => {
      const brandResult = await client.query<{ id: string }>(
        `INSERT INTO vehicle_reference_brands (name, normalized_name)
         VALUES ($1, $2)
         ON CONFLICT (normalized_name)
         DO UPDATE SET name = EXCLUDED.name, updated_at = now()
         RETURNING id`,
        [brand, brand.toLocaleLowerCase("en-US")],
      );
      const brandId = brandResult.rows[0].id;

      const existingModel = await client.query<{ id: string }>(
        `SELECT id FROM vehicle_reference_models
         WHERE brand_id = $1 AND name = $2
           AND generation IS NOT DISTINCT FROM $3
           AND model_code IS NOT DISTINCT FROM $4
           AND body_style IS NOT DISTINCT FROM $5
           AND facelift IS NOT DISTINCT FROM $6
           AND market IS NOT DISTINCT FROM $7
         LIMIT 1`,
        [brandId, model, generation, modelCode, bodyStyle, facelift, market],
      );
      const modelId = existingModel.rows[0]?.id ?? (
        await client.query<{ id: string }>(
          `INSERT INTO vehicle_reference_models (
             brand_id, name, generation, model_code, body_style, facelift, market,
             production_year_from, production_month_from,
             production_year_to, production_month_to, photo_url, catalog_url
           )
           VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13)
           RETURNING id`,
          [brandId, model, generation, modelCode, bodyStyle, facelift, market,
            productionYear, productionMonthFrom, productionYear, productionMonthTo,
            photoUrl, catalogUrl],
        )
      ).rows[0].id;

      const existingTrim = await client.query<{ id: string }>(
        `SELECT id FROM vehicle_reference_trims
         WHERE model_id = $1 AND name = $2
           AND production_year_from IS NOT DISTINCT FROM $3
           AND production_month_from IS NOT DISTINCT FROM $4
         LIMIT 1`,
        [modelId, trim, productionYear, productionMonth],
      );

      let trimId = existingTrim.rows[0]?.id;
      if (trimId) {
        await client.query(
          `UPDATE vehicle_reference_trims
           SET powertrain_type = $2,
               engine_displacement_cc = COALESCE($3, engine_displacement_cc),
               ice_power_kw = COALESCE($4, ice_power_kw),
               motor_power_kw = COALESCE($5, motor_power_kw),
               motor_power_p30_kw = COALESCE($6, motor_power_p30_kw),
               battery_kwh = COALESCE($7, battery_kwh),
               data_status = 'needs_review',
               updated_at = now()
           WHERE id = $1`,
          [trimId, powertrain, engineDisplacementCc, icePowerKw, motorPowerKw, p30Kw, batteryKwh],
        );
      } else {
        const insertedTrim = await client.query<{ id: string }>(
          `INSERT INTO vehicle_reference_trims (
             model_id, name, production_year_from, production_month_from,
             production_year_to, production_month_to, powertrain_type,
             engine_displacement_cc, ice_power_kw, motor_power_kw,
             motor_power_p30_kw, battery_kwh, data_status, notes
           )
           VALUES ($1, $2, $3, $4, $3, $4, $5, $6, $7, $8, $9, $10, 'needs_review', 'Добавлено через внутренний калькулятор')
           RETURNING id`,
          [modelId, trim, productionYear, productionMonth, powertrain,
            engineDisplacementCc, icePowerKw, motorPowerKw, p30Kw, batteryKwh],
        );
        trimId = insertedTrim.rows[0].id;
      }

      const evidence: Array<[string, unknown]> = [
        ["powertrain_type", powertrain],
        ["engine_displacement_cc", engineDisplacementCc],
        ["ice_power_kw", icePowerKw],
        ["motor_power_kw", motorPowerKw],
        ["motor_power_p30_kw", p30Kw],
        ["battery_kwh", batteryKwh],
        ["production_date", { year: productionYear, month: productionMonth }],
      ];

      for (const [attributeKey, observedValue] of evidence) {
        if (observedValue === null) continue;
        await client.query(
          `INSERT INTO vehicle_reference_sources
             (trim_id, attribute_key, source_name, source_url, source_type, observed_value, confidence)
           VALUES ($1, $2, $3, $4, 'manual', $5::jsonb, 0.5)`,
          [trimId, attributeKey, sourceName, sourceUrl, JSON.stringify(observedValue)],
        );
      }

      return { brandId: Number(brandId), modelId: Number(modelId), trimId: Number(trimId) };
    });

    return NextResponse.json({ ok: true, ...result }, { status: 201 });
  } catch (error) {
    return jsonError(error, "import-calculator-save-vehicle");
  }
}
