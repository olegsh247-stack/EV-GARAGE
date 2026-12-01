-- Source-backed example variants for testing the year-transition choice UI.
-- Catalogue URLs and reference images were supplied in the EV-GARAGE project discussion.
-- This migration seeds reference data only; it does not affect live vehicle inventory.

INSERT INTO vehicle_reference_brands (name, normalized_name, country)
VALUES ('BMW', 'bmw', 'Germany')
ON CONFLICT (normalized_name) DO UPDATE
SET name = EXCLUDED.name,
    country = COALESCE(vehicle_reference_brands.country, EXCLUDED.country),
    updated_at = now();

-- G01 LCI: third generation, facelift, production through July 2024.
INSERT INTO vehicle_reference_models (
  brand_id, name, generation, model_code, body_style, facelift, market,
  production_year_from, production_year_to, production_month_to,
  photo_url, catalog_url
)
SELECT b.id, 'X3', 'G01', 'G01', 'SUV', 'LCI / рестайлинг', 'Международный',
       2021, 2024, 7,
       'https://images.openai.com/static-rsc-4/F0GsDWIWqS3Kur-_XkFqJYcmc6GpZs2xFbSBYKvuUIm554vUzyWiWZy8VTLjYhNcXQzJ3-UNbn30D-gquT41Wydv73nHcw5LPSY69Jjl3-Hp11r0umlc8gWpFaZ1ZW9Gj83RVLBfswGadoYYdEIZUMbg-okZDUEA23AxPGNcOkhyNyNWMuWdvqu6oykfCpe',
       'https://www.drom.ru/catalog/bmw/x3/2024/'
FROM vehicle_reference_brands b
WHERE b.normalized_name = 'bmw'
  AND NOT EXISTS (
    SELECT 1 FROM vehicle_reference_models m
    WHERE m.brand_id = b.id AND m.name = 'X3'
      AND m.generation = 'G01' AND m.model_code = 'G01'
      AND m.body_style = 'SUV' AND m.facelift = 'LCI / рестайлинг'
      AND m.market = 'Международный'
  );

-- G45: fourth generation, production from August 2024.
INSERT INTO vehicle_reference_models (
  brand_id, name, generation, model_code, body_style, facelift, market,
  production_year_from, production_month_from,
  photo_url, catalog_url
)
SELECT b.id, 'X3', 'G45', 'G45', 'SUV', 'Новое поколение', 'Международный',
       2024, 8,
       'https://images.openai.com/static-rsc-4/ruMqFhMZWK0GL9zYAx1xwfBCeoKuYi1WXUF_SJSXd602n9lzSPQTjD-VXqRHwsp7f4eC8Fz3iPIaaxy96dUdPVbYhNidxjdunm_ppsGjyK7ElwJ3NvY634I3nuXW39ekYUV672_e9WGdtO-X1WjQ1orURLfR-izysARb-8RRyAmh7hwc3oC9HL4cG3vuX4Gs',
       'https://www.drom.ru/catalog/bmw/x3/g_2024_21755/'
FROM vehicle_reference_brands b
WHERE b.normalized_name = 'bmw'
  AND NOT EXISTS (
    SELECT 1 FROM vehicle_reference_models m
    WHERE m.brand_id = b.id AND m.name = 'X3'
      AND m.generation = 'G45' AND m.model_code = 'G45'
      AND m.body_style = 'SUV' AND m.market = 'Международный'
  );

-- G48: Chinese long-wheelbase derivative of the fourth generation.
INSERT INTO vehicle_reference_models (
  brand_id, name, generation, model_code, body_style, facelift, market,
  production_year_from,
  photo_url, catalog_url
)
SELECT b.id, 'X3', 'G48', 'G48', 'SUV, удлинённая база', 'Новое поколение', 'Китай',
       2024,
       'https://images.openai.com/static-rsc-4/NYORV6fYRlSgHl0ELf8d5tisbF_D0KR9X7rHHgI9uHy1Erx1HpBLLyWiG4yG9QIUGO3l5E2xM4VWcaZfyvsMqhpNRNn5ihxklPfbC05Ya0ylAghchCuILkbMyuDfHUv9YTaTnQlimeOnZ2mu7DyVua6yOXkW1p7tbcvuQhGG5pTak-RCCn_twgAOSx2ZWogF',
       'https://www.drom.ru/catalog/bmw/x3/g_2024_22239/'
FROM vehicle_reference_brands b
WHERE b.normalized_name = 'bmw'
  AND NOT EXISTS (
    SELECT 1 FROM vehicle_reference_models m
    WHERE m.brand_id = b.id AND m.name = 'X3'
      AND m.generation = 'G48' AND m.model_code = 'G48'
      AND m.body_style = 'SUV, удлинённая база' AND m.market = 'Китай'
  );
