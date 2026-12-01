# Vehicle identification flow

Status: approved foundation for the personal-import calculator.

## Purpose

Identify the exact vehicle configuration before requesting a price or calculating customs payments and the recycling fee. This flow is shared by every make; it must not be implemented as a BMW-only exception.

## User flow

1. Make.
2. Model.
3. Production year.
4. Generation / chassis / model code applicable to that year.
5. Body or model derivative where relevant (for example, standard wheelbase vs. long-wheelbase).
6. Pre-facelift / facelift / LCI / updated version, when more than one exists for the selected year.
7. Engine and powertrain.
8. Trim / equipment version.
9. Only after the exact version is selected: show the vehicle calculation card.

Do not show later-stage choices before the previous stage has narrowed the candidate set. If a stage has exactly one supported candidate, it may be selected automatically and shown as confirmed. If several candidates remain, show only that choice and wait for the user.

## Variant choice presentation

When the selected production year has more than one supported model variant, show a visual choice list before exposing trim and calculation inputs. Each choice is a separate card and should show, when known:

- generation and chassis/model code;
- body style / wheelbase derivative;
- pre-facelift, facelift / LCI or other update designation;
- production interval, including month when the boundary is within a calendar year;
- market version;
- a representative vehicle photo;
- a direct link to the matching Drom catalogue record.

The user selects one card. Do not silently choose among multiple candidates, and do not expose downstream trim selection or enable calculation until a choice is made. If only one source-backed candidate remains for the selected year/month, it may be selected automatically and shown as confirmed.

Photo and catalogue URL are optional data fields. Missing imagery must not be replaced with a guessed image; show a neutral placeholder instead. A Drom link must point to the exact selected variant, not merely the brand or generic model page.

## Year, generation and facelift rules

- Production year means the actual vehicle production year, not first registration year or model-year label. Keep these dates distinct if the source exposes them.
- A calendar year may contain a model transition. Do not infer a single generation from the year alone.
- Generation, chassis/model code, facelift status and body derivative are separate attributes. Do not overload one free-text generation field with all of them.
- Facelift boundaries are make/model-specific and must be represented by source-backed production intervals (year and, when needed, month).
- If production intervals overlap, are incomplete, or the available source cannot distinguish the version, ask the user to choose. Do not silently guess.
- Do not offer a generation/facelift that was not produced in the selected production period unless a source explicitly documents a transition or market-specific exception.

## Reference data and sources

- Drom.ru is the project's accepted authoritative source for vehicle catalog specifications and trim data.
- Preserve the Drom page URL and the exact source record used for each vehicle/version.
- Use the source's vehicle identity, production interval, engine, displacement, power, powertrain, drivetrain and trim data. Do not mix specifications between generations, facelifts, markets or trims.
- If Drom distinguishes regional-market versions, retain that distinction rather than merging them.
- User-provided VIN or vehicle documents may refine the match; they do not justify silently changing the selected vehicle.

## Calculation gate

The calculation card is available only after an exact version/trim is selected. It must include the recycling fee; a result without the recycling fee is not a completed import calculation.

For missing maximum 30-minute electric motor power (P30), use the project's agreed estimate:
- estimated P30 = documented peak traction-motor power × 0.45;
- label it as estimated P30 in the calculation and retain the peak-power source;
- never present the estimate as a manufacturer-certified/documented P30.

For hybrids, apply the legally relevant power basis for the selected powertrain using ICE power and P30 as required by the active recycling-fee rules. Do not substitute peak motor power directly for P30.

## Result-card contract

After the user selects a version, show one concise card with:
- vehicle photo;
- make and model;
- production year;
- exact generation/body/facelift and trim;
- engine / powertrain;
- power in hp and kW;
- China purchase price;
- logistics;
- total at border;
- customs payment;
- recycling fee;
- total payments;
- full import cost.

Do not add lengthy methodology or general commentary to the card. Show a short warning only when an input is estimated or a required value is unavailable. Never omit the recycling fee or label a partial subtotal as the full import cost.

## Acceptance checks

- A model-year transition within one calendar year offers the distinct supported generations before engine/trim selection.
- A facelift and pre-facelift are not merged into one trim list.
- A long-wheelbase or market-specific derivative remains separately selectable when the source distinguishes it.
- Changing make/model/year clears downstream selections that are no longer valid.
- Every selected trim remains traceable to its Drom source URL.
- The calculation cannot be presented as complete without a recycling-fee result, including the agreed P30 estimate rule when documented peak power is available.
