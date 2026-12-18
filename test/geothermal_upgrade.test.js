"use strict";

// Geothermal Plant Upgrade Tech moves the plant from energy spots to metal
// deposits. The AI must look for the spot the plant now needs, and the spot
// change must never reach a race's energy plant, which the Geothermal Plant
// stands for (races.md, "Capability cells").

const { describe, it } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { isDeepStrictEqual } = require("node:util");
const {
  loadCouiModule,
  requireShippedModule,
} = require("../scripts/lib/amd-loader.js");
const { CARDS_DIR } = require("../scripts/lib/card-files.js");
const {
  createCapturingInventory,
  recordInto,
} = require("../scripts/lib/capturing-inventory.js");
const { installCardHarness } = require("../scripts/lib/card-probe.js");

installCardHarness();

const { applyAiMods } = requireShippedModule(
  "coui://ui/mods/com.pa.quitch.gwaioverhaul/gw_play/referee_ai.js"
);
const cells = loadCouiModule(
  "coui://ui/mods/com.pa.quitch.gwaioverhaul/shared/unit_cells.js"
);
const gwoUnit = loadCouiModule(
  "coui://ui/mods/com.pa.quitch.gwaioverhaul/shared/units.js"
);
const card = loadCouiModule(
  path.join(CARDS_DIR, "gwaio_upgrade_geothermalplant.js")
);

const ECONOMY_BUILDS = path.join(
  __dirname,
  "../pa/ai_penchant/fabber_builds/fabber_economy_builds.json"
);
const ENERGY_SPOT = { test_type: "CanFindEnergySpotToBuild", boolean: true };
const METAL_SPOT = { test_type: "CanFindMetalSpotToBuildBasic", boolean: true };

function buffed() {
  const mods = [];
  const aiMods = [];
  card.buff(
    createCapturingInventory({
      capture: { addMods: recordInto(mods), addAIMods: recordInto(aiMods) },
    })
  );
  return { mods, aiMods };
}

describe("Geothermal Plant Upgrade Tech", () => {
  it("puts the plant on metal deposits and says so in its description", () => {
    const { mods } = buffed();
    assert.deepEqual(
      mods.map((mod) => [mod.file, mod.path, mod.op]),
      [
        [gwoUnit.geothermalPlant, "feature_requirements", "replace"],
        [gwoUnit.geothermalPlant, "description", "replace"],
      ]
    );
    assert.deepEqual(mods[0].value, ["metal_spot"]);
    assert.match(mods[1].value, /metal deposits\.$/);
  });

  it("has the AI look for a metal deposit, not an energy spot, for the plant", () => {
    const json = JSON.parse(fs.readFileSync(ECONOMY_BUILDS, "utf8"));
    const before = JSON.parse(JSON.stringify(json));
    applyAiMods(json, buffed().aiMods);

    const plants = json.build_list.filter(
      (build) => build.to_build === "GeothermalPlant"
    );
    assert.ok(plants.length > 0);
    for (const plant of plants) {
      for (const group of plant.build_conditions) {
        assert.ok(!group.some((test) => isDeepStrictEqual(test, ENERGY_SPOT)));
        assert.equal(
          group.filter((test) => isDeepStrictEqual(test, METAL_SPOT)).length,
          1
        );
      }
    }
    const others = (list) =>
      list.filter((build) => build.to_build !== "GeothermalPlant");
    assert.deepEqual(others(json.build_list), others(before.build_list));
  });

  it("keeps the spot change on the plant, off a race energy plant it stands for", () => {
    const GEOTHERMAL = gwoUnit.geothermalPlant;
    const RACE_PLANT = "/pa/units/land/rx_energy/rx_energy.json";
    const T = (list) => list.split(" ").map((tag) => "UNITTYPE_" + tag);
    const units = [GEOTHERMAL, RACE_PLANT];
    const specs = {
      [GEOTHERMAL]: {
        unit_types: T(
          "Custom58 Structure Basic EnergyProduction MetalProduction Economy"
        ),
      },
      [RACE_PLANT]: {
        unit_types: T("Custom7 Structure Basic EnergyProduction Economy"),
      },
    };
    const vanilla = cells.buildIndex(units, specs, cells.vanillaMember);
    const race = cells.buildIndex(units, specs, cells.raceMember("Custom7"));
    const output = {
      file: GEOTHERMAL,
      path: "production.energy",
      op: "multiply",
      value: 1.25,
    };

    assert.deepEqual(cells.expandMods([output], vanilla, race), [
      Object.assign({}, output, { file: RACE_PLANT }),
    ]);
    const { mods } = buffed();
    assert.deepEqual(cells.expandMods(mods, vanilla, race), mods);
  });
});
