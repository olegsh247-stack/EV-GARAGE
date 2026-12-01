-- Structured model-variant metadata for year transitions, body styles and facelifts.
-- This migration only changes the schema; it does not modify production data.

ALTER TABLE vehicle_reference_models
  ADD COLUMN body_style TEXT,
  ADD COLUMN facelift TEXT,
  ADD COLUMN market TEXT,
  ADD COLUMN production_month_from SMALLINT,
  ADD COLUMN production_month_to SMALLINT,
  ADD COLUMN photo_url TEXT,
  ADD COLUMN catalog_url TEXT;

ALTER TABLE vehicle_reference_models
  ADD CONSTRAINT vehicle_reference_models_month_from_check
    CHECK (production_month_from IS NULL OR production_month_from BETWEEN 1 AND 12),
  ADD CONSTRAINT vehicle_reference_models_month_to_check
    CHECK (production_month_to IS NULL OR production_month_to BETWEEN 1 AND 12);

ALTER TABLE vehicle_reference_models
  DROP CONSTRAINT IF EXISTS vehicle_reference_models_brand_id_name_generation_key;

-- Existing rows with NULL generation may legitimately be duplicated because the
-- previous UNIQUE constraint treated NULL values as distinct. Keep those rows
-- migratable while enforcing full identity for source-backed generations.
CREATE UNIQUE INDEX idx_vehicle_reference_models_variant_identity
  ON vehicle_reference_models (
    brand_id,
    name,
    generation,
    COALESCE(model_code, ''),
    COALESCE(body_style, ''),
    COALESCE(facelift, ''),
    COALESCE(market, '')
  )
  WHERE generation IS NOT NULL;
