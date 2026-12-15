"use strict";

// shared/coop_loadout_error.js: what a co-op viewer's loadout scene says when
// the host refuses its loadout. See coop.md, "Loadouts built on the host".

const { describe, it } = require("node:test");
const assert = require("node:assert/strict");
const { MOD_ROOT, loadCouiModule } = require("../scripts/lib/amd-loader.js");

const coopLoadoutError = loadCouiModule(
  MOD_ROOT + "/shared/coop_loadout_error.js"
);

const RACE_MESSAGE =
  "!LOC:The host cannot field the race you picked. Choose another race.";
const OTHER_MESSAGE =
  "!LOC:The host could not set up this loadout. Choose another loadout, or try again.";

describe("the refusal a viewer is shown", () => {
  it("names the race when the host refused the race, inside the server's sentence", () => {
    const response =
      "The host could not build loadout gwc_start_air: " +
      coopLoadoutError.raceRefused("bugs");

    assert.equal(coopLoadoutError.message(response), RACE_MESSAGE);
  });

  it("is the general one for any other refusal", () => {
    for (const response of [
      "The host could not build loadout gwc_start_air: GWO card not found: gwc_start_air",
      "Host is not connected",
      undefined,
      { reason: "GWO race not offered" },
    ]) {
      assert.equal(coopLoadoutError.message(response), OTHER_MESSAGE);
    }
  });
});
