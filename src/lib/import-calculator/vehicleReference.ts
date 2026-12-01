import { query } from "@/lib/pg";
import type {
  ReferenceDataStatus,
  ReferencePowertrain,
  VehicleReferenceBrand,
  VehicleReferenceModel,
  VehicleReferenceTrim,
} from "./types";

type BrandRow = {
  id: string;
  name: string;
  country: string | null;
};

type ModelRow = {
  id: string;
  brand_id: string;
  brand_name: string;
  name: string;
  generation: string | null;
  model_code: string | null;
  body_style: string | null;
  facelift: string | null;
  market: string | null;
  production_year_from: number | null;
  production_month_from: number | null;
  production_year_to: number | null;
  production_month_to: number | null;
  photo_url: string | null;
  catalog_url: string | null;
};

type TrimRow = {
  id: string;
  model_id: string;
  brand_name: string;
  model_name: string;
  generation: string | null;
  name: string;
  production_year_from: number | null;
  production_month_from: number | null;
  production_year_to: number | null;
  production_month_to: number | null;
  powertrain_type: ReferencePowertrain;
  engine_displacement_cc: number | null;
  ice_power_kw: number | string | null;
  ice_power_hp: number | string | null;
  motor_power_kw: number | string | null;
  motor_power_hp: number | string | null;
  motor_power_p30_kw: number | string | null;
  battery_kwh: number | string | null;
  drivetrain: string | null;
  data_status: ReferenceDataStatus;
  confidence: number | string | null;
  verified_at: Date | null;
};

function nullableNumber(value: number | string | null): number | null {
  if (value === null) return null;
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : null;
}

function mapBrand(row: BrandRow): VehicleReferenceBrand {
  return {
    id: Number(row.id),
    name: row.name,
    country: row.country,
  };
}

function mapModel(row: ModelRow): VehicleReferenceModel {
  return {
    id: Number(row.id),
    brandId: Number(row.brand_id),
    brandName: row.brand_name,
    name: row.name,
    generation: row.generation,
    modelCode: row.model_code,
    bodyStyle: row.body_style,
    facelift: row.facelift,
    market: row.market,
    productionYearFrom: row.production_year_from,
    productionMonthFrom: row.production_month_from,
    productionYearTo: row.production_year_to,
    productionMonthTo: row.production_month_to,
    photoUrl: row.photo_url,
    catalogUrl: row.catalog_url,
  };
}

function mapTrim(row: TrimRow): VehicleReferenceTrim {
  return {
    id: Number(row.id),
    modelId: Number(row.model_id),
    brandName: row.brand_name,
    modelName: row.model_name,
    generation: row.generation,
    name: row.name,
    productionYearFrom: row.production_year_from,
    productionMonthFrom: row.production_month_from,
    productionYearTo: row.production_year_to,
    productionMonthTo: row.production_month_to,
    powertrainType: row.powertrain_type,
    engineDisplacementCc: row.engine_displacement_cc,
    icePowerKw: nullableNumber(row.ice_power_kw),
    icePowerHp: nullableNumber(row.ice_power_hp),
    motorPowerKw: nullableNumber(row.motor_power_kw),
    motorPowerHp: nullableNumber(row.motor_power_hp),
    motorPowerP30Kw: nullableNumber(row.motor_power_p30_kw),
    batteryKwh: nullableNumber(row.battery_kwh),
    drivetrain: row.drivetrain,
    dataStatus: row.data_status,
    confidence: nullableNumber(row.confidence),
    verifiedAt: row.verified_at?.toISOString() ?? null,
  };
}

export async function searchReferenceBrands(
  search = "",
  limit = 20,
): Promise<VehicleReferenceBrand[]> {
  const safeLimit = Math.min(Math.max(Math.trunc(limit), 1), 50);
  const result = await query<BrandRow>(
    `SELECT id, name, country
     FROM vehicle_reference_brands
     WHERE $1 = '' OR name ILIKE '%' || $1 || '%'
     ORDER BY name
     LIMIT $2`,
    [search.trim(), safeLimit],
  );
  return result.rows.map(mapBrand);
}

export async function searchReferenceModels(
  search = "",
  brandId?: number,
  limit = 100,
): Promise<VehicleReferenceModel[]> {
  const safeLimit = Math.min(Math.max(Math.trunc(limit), 1), 200);
  const result = await query<ModelRow>(
    `SELECT m.id, m.brand_id, b.name AS brand_name, m.name, m.generation,
            m.model_code, m.body_style, m.facelift, m.market,
            m.production_year_from, m.production_month_from,
            m.production_year_to, m.production_month_to, m.photo_url, m.catalog_url
     FROM vehicle_reference_models m
     JOIN vehicle_reference_brands b ON b.id = m.brand_id
     WHERE ($1 = '' OR m.name ILIKE '%' || $1 || '%'
            OR m.generation ILIKE '%' || $1 || '%'
            OR b.name ILIKE '%' || $1 || '%')
       AND ($2::bigint IS NULL OR m.brand_id = $2)
     ORDER BY b.name, m.name, m.generation NULLS FIRST
     LIMIT $3`,
    [search.trim(), brandId ?? null, safeLimit],
  );
  return result.rows.map(mapModel);
}

export async function searchReferenceTrims(
  search = "",
  modelId?: number,
  limit = 30,
): Promise<VehicleReferenceTrim[]> {
  const safeLimit = Math.min(Math.max(Math.trunc(limit), 1), 50);
  const result = await query<TrimRow>(
    `SELECT t.id, t.model_id, b.name AS brand_name, m.name AS model_name,
            m.generation, t.name, t.production_year_from, t.production_month_from,
            t.production_year_to, t.production_month_to, t.powertrain_type,
            t.engine_displacement_cc, t.ice_power_kw, t.ice_power_hp,
            t.motor_power_kw, t.motor_power_hp, t.motor_power_p30_kw,
            t.battery_kwh, t.drivetrain, t.data_status, t.confidence, t.verified_at
     FROM vehicle_reference_trims t
     JOIN vehicle_reference_models m ON m.id = t.model_id
     JOIN vehicle_reference_brands b ON b.id = m.brand_id
     WHERE ($1 = '' OR t.name ILIKE '%' || $1 || '%'
            OR m.name ILIKE '%' || $1 || '%'
            OR b.name ILIKE '%' || $1 || '%')
       AND ($2::bigint IS NULL OR t.model_id = $2)
       AND t.data_status <> 'archived'
     ORDER BY
       CASE t.data_status WHEN 'verified' THEN 0 WHEN 'needs_review' THEN 1 ELSE 2 END,
       b.name, m.name, t.name
     LIMIT $3`,
    [search.trim(), modelId ?? null, safeLimit],
  );
  return result.rows.map(mapTrim);
}
