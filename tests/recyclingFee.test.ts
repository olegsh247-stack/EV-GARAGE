import assert from "node:assert/strict";
import test from "node:test";
import { calculatePersonalUseRecyclingFee } from "../src/lib/import-calculator/recyclingFee.ts";

const base = {
  powertrain: "ICE" as const,
  p30PowerKw: null,
  p30Source: "ЭПТС",
  engineDisplacementCc: 1_600,
  icePowerKw: 110,
  manufactureYear: 2023,
  manufactureMonth: 1,
  manufactureDay: 10,
  paymentDate: "2026-11-30",
  erevSerialConfirmed: false,
};

test("ICE within 160 hp and 3.0 L receives the reduced personal-use fee", () => {
  const result = calculatePersonalUseRecyclingFee(base);
  assert.equal(result.status, "calculated");
  if (result.status !== "calculated") return;
  assert.equal(result.calculationType, "personal_reduced");
  assert.equal(result.coefficient, 0.26);
  assert.equal(result.amountRub, 5_200);
  assert.equal(result.calculatedPowerKw, 110);
});

test("ICE over 160 hp uses the 2026 standard coefficient table", () => {
  const result = calculatePersonalUseRecyclingFee({
    ...base,
    icePowerKw: 130,
    manufactureYear: 2026,
    manufactureMonth: 1,
    manufactureDay: 10,
  });
  assert.equal(result.status, "calculated");
  if (result.status !== "calculated") return;
  assert.equal(result.calculationType, "standard");
  assert.equal(result.coefficient, 45);
  assert.equal(result.amountRub, 900_000);
});

test("ICE over 3.0 L does not receive the reduced personal-use fee", () => {
  const result = calculatePersonalUseRecyclingFee({
    ...base,
    engineDisplacementCc: 3_200,
    manufactureYear: 2026,
    manufactureMonth: 1,
    manufactureDay: 10,
  });
  assert.equal(result.status, "calculated");
  if (result.status !== "calculated") return;
  assert.equal(result.calculationType, "standard");
  assert.equal(result.coefficient, 129.2);
  assert.equal(result.amountRub, 2_584_000);
});

test("HEV uses the sum of ICE power and traction-motor P30", () => {
  const result = calculatePersonalUseRecyclingFee({
    ...base,
    powertrain: "HEV",
    icePowerKw: 90,
    p30PowerKw: 25,
    manufactureYear: 2026,
    manufactureMonth: 1,
    manufactureDay: 10,
  });
  assert.equal(result.status, "calculated");
  if (result.status !== "calculated") return;
  assert.equal(result.calculatedPowerKw, 115);
  assert.equal(result.calculationType, "personal_reduced");
  assert.equal(result.amountRub, 3_400);
});

test("PHEV above the combined 160 hp threshold uses the standard table", () => {
  const result = calculatePersonalUseRecyclingFee({
    ...base,
    powertrain: "PHEV",
    icePowerKw: 100,
    p30PowerKw: 30,
    manufactureYear: 2026,
    manufactureMonth: 1,
    manufactureDay: 10,
  });
  assert.equal(result.status, "calculated");
  if (result.status !== "calculated") return;
  assert.equal(result.calculatedPowerKw, 130);
  assert.equal(result.calculationType, "standard");
  assert.equal(result.coefficient, 45);
  assert.equal(result.amountRub, 900_000);
});

test("HEV/PHEV require documented P30", () => {
  const result = calculatePersonalUseRecyclingFee({
    ...base,
    powertrain: "HEV",
    p30PowerKw: null,
  });
  assert.equal(result.status, "blocked");
  if (result.status === "blocked") assert.match(result.reason, /P30/i);
});

test("ICE requires engine displacement and ICE power", () => {
  const noDisplacement = calculatePersonalUseRecyclingFee({
    ...base,
    engineDisplacementCc: null,
  });
  const noPower = calculatePersonalUseRecyclingFee({
    ...base,
    icePowerKw: null,
  });
  assert.equal(noDisplacement.status, "blocked");
  assert.equal(noPower.status, "blocked");
});

test("BEV at 80 hp receives the reduced personal-use fee", () => {
  const result = calculatePersonalUseRecyclingFee({
    ...base,
    powertrain: "BEV",
    p30PowerKw: 58.84,
    engineDisplacementCc: null,
    icePowerKw: null,
    manufactureYear: 2026,
    manufactureMonth: 1,
    manufactureDay: 10,
  });
  assert.equal(result.status, "calculated");
  if (result.status !== "calculated") return;
  assert.equal(result.calculationType, "personal_reduced");
  assert.equal(result.amountRub, 3_400);
});

test("BEV above 80 hp uses the standard EV coefficient table", () => {
  const result = calculatePersonalUseRecyclingFee({
    ...base,
    powertrain: "BEV",
    p30PowerKw: 80,
    engineDisplacementCc: null,
    icePowerKw: null,
    manufactureYear: 2026,
    manufactureMonth: 1,
    manufactureDay: 10,
  });
  assert.equal(result.status, "calculated");
  if (result.status !== "calculated") return;
  assert.equal(result.calculationType, "standard");
  assert.equal(result.coefficient, 65.88);
  assert.equal(result.amountRub, 1_317_600);
});

test("EREV requires documented confirmation of serial architecture", () => {
  const result = calculatePersonalUseRecyclingFee({
    ...base,
    powertrain: "EREV",
    p30PowerKw: 50,
    engineDisplacementCc: null,
    icePowerKw: null,
    erevSerialConfirmed: false,
  });
  assert.equal(result.status, "blocked");
  if (result.status === "blocked") assert.match(result.reason, /последовательн|генератор/i);
});

test("personal-use calculation does not require a separate user confirmation", () => {
  const result = calculatePersonalUseRecyclingFee(base);
  assert.equal(result.status, "calculated");
  if (result.status === "calculated") {
    assert.equal(result.calculationType, "personal_reduced");
    assert.equal(result.amountRub, 5_200);
  }
});

test("exact three-year anniversary remains in the up-to-three-year band", () => {
  const result = calculatePersonalUseRecyclingFee({
    ...base,
    manufactureYear: 2023,
    manufactureMonth: 11,
    manufactureDay: 30,
    paymentDate: "2026-11-30",
  });
  assert.equal(result.status, "calculated");
  if (result.status === "calculated") {
    assert.equal(result.ageBand, "up_to_3_years");
    assert.equal(result.amountRub, 3_400);
  }
});

test("one day after the third anniversary uses the over-three-year band", () => {
  const result = calculatePersonalUseRecyclingFee({
    ...base,
    manufactureYear: 2023,
    manufactureMonth: 11,
    manufactureDay: 29,
    paymentDate: "2026-11-30",
  });
  assert.equal(result.status, "calculated");
  if (result.status === "calculated") {
    assert.equal(result.ageBand, "over_3_years");
    assert.equal(result.amountRub, 5_200);
  }
});

test("the 2026 schedule does not silently calculate another payment year", () => {
  const result = calculatePersonalUseRecyclingFee({
    ...base,
    paymentDate: "2027-01-01",
  });
  assert.equal(result.status, "blocked");
});

test("future manufacture day in the payment month is rejected", () => {
  const result = calculatePersonalUseRecyclingFee({
    ...base,
    manufactureYear: 2026,
    manufactureMonth: 11,
    manufactureDay: 30,
    paymentDate: "2026-11-29",
  });
  assert.equal(result.status, "blocked");
});

test("missing manufacture day is ambiguous in the payment month", () => {
  const result = calculatePersonalUseRecyclingFee({
    ...base,
    manufactureYear: 2026,
    manufactureMonth: 11,
    manufactureDay: null,
    paymentDate: "2026-11-30",
  });
  assert.equal(result.status, "blocked");
  if (result.status === "blocked") assert.match(result.reason, /изготовления/i);
});

test("HEV at the 160 hp combined-power limit receives the reduced fee", () => {
  const result = calculatePersonalUseRecyclingFee({
    ...base,
    powertrain: "HEV",
    engineDisplacementCc: 3_000,
    icePowerKw: 90,
    p30PowerKw: 27.68,
    manufactureYear: 2026,
    manufactureMonth: 1,
    manufactureDay: 10,
  });
  assert.equal(result.status, "calculated");
  if (result.status === "calculated") {
    assert.equal(result.calculatedPowerKw, 117.68);
    assert.equal(result.calculationType, "personal_reduced");
    assert.equal(result.amountRub, 3_400);
  }
});

test("HEV one hundredth of a kW above the limit uses the standard table", () => {
  const result = calculatePersonalUseRecyclingFee({
    ...base,
    powertrain: "HEV",
    engineDisplacementCc: 3_000,
    icePowerKw: 90,
    p30PowerKw: 27.69,
    manufactureYear: 2026,
    manufactureMonth: 1,
    manufactureDay: 10,
  });
  assert.equal(result.status, "calculated");
  if (result.status === "calculated") {
    assert.equal(result.calculatedPowerKw, 117.69);
    assert.equal(result.calculationType, "standard");
  }
});

test("ICE at 3,000 cc qualifies for the displacement limit", () => {
  const result = calculatePersonalUseRecyclingFee({
    ...base,
    engineDisplacementCc: 3_000,
    icePowerKw: 117.68,
    manufactureYear: 2026,
    manufactureMonth: 1,
    manufactureDay: 10,
  });
  assert.equal(result.status, "calculated");
  if (result.status === "calculated") assert.equal(result.amountRub, 3_400);
});

test("ICE at 3,001 cc does not qualify for the reduced fee", () => {
  const result = calculatePersonalUseRecyclingFee({
    ...base,
    engineDisplacementCc: 3_001,
    icePowerKw: 117.68,
    manufactureYear: 2026,
    manufactureMonth: 1,
    manufactureDay: 10,
  });
  assert.equal(result.status, "calculated");
  if (result.status === "calculated") {
    assert.equal(result.calculationType, "standard");
    assert.equal(result.amountRub, 2_584_000);
  }
});
