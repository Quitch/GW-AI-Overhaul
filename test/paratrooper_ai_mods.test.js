"use strict";

// Paratrooper Commander has no land factories, so it adds the Unit Cannon to
// the builders of each brain's own land unit entries. The Leveler is among
// them, so the Unit Cannon ranks it with the other advanced land units (#764).

const { describe, it } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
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
const card = loadCouiModule(path.join(CARDS_DIR, "gwaio_start_paratrooper.js"));

const LEVELER_FILES = [
  "test/fixtures/ai_bugfixes/pa/ai/factory_builds/factory_land_builds.json",
  "pa/ai_penchant/factory_builds/factory_land_builds.json",
  "pa/ai_penchant/factory_builds/penchants/assault.json",
  "pa/ai_penchant/factory_builds/penchants/backwards_compatibility/meta.json",
];

// A loadout adds its AI mods only as the war's start card: the first card,
// on the first buff.
const START_CARD = {
  lookupCard: () => 0,
  getTag: (context, name, def) =>
    context === "" && name === "buffCount" ? 0 : def,
};

function cardAiMods() {
  const aiMods = [];
  card.buff(
    createCapturingInventory({
      answers: START_CARD,
      capture: { addAIMods: recordInto(aiMods) },
    })
  );
  return aiMods;
}

function factoryEntries(file) {
  const mods = cardAiMods().filter(
    (mod) => mod.type === "factory" && mod.op !== "load"
  );
  const json = JSON.parse(
    fs.readFileSync(path.join(__dirname, "..", file), "utf8")
  );
  applyAiMods(json, mods);
  return json.build_list;
}

function cannonPriorities(entries, toBuild) {
  return entries
    .filter(
      (build) =>
        build.to_build === toBuild && build.builders.includes("UnitCannon")
    )
    .map((build) => build.priority);
}

describe("gwaio_start_paratrooper AI mods", () => {
  for (const file of LEVELER_FILES) {
    it("lets the Unit Cannon build every Leveler in " + file, () => {
      const entries = factoryEntries(file);
      const levelers = entries.filter(
        (build) => build.to_build === "AdvancedLaserTank"
      );
      assert.ok(levelers.length > 0);
      for (const build of levelers) {
        assert.ok(build.builders.includes("UnitCannon"), build.name);
      }
    });
  }

  for (const file of LEVELER_FILES.slice(0, 2)) {
    it(
      "ranks the Leveler with the Vanguard in the Unit Cannon in " + file,
      () => {
        const entries = factoryEntries(file);
        assert.deepEqual(
          cannonPriorities(entries, "AdvancedLaserTank"),
          cannonPriorities(entries, "AdvancedArmorTank")
        );
      }
    );
  }

  it("marks the Leveler's Unit Cannon append treeOnly, for its load file", () => {
    const leveler = cardAiMods().filter(
      (mod) => mod.toBuild === "AdvancedLaserTank" && mod.op === "append"
    );
    assert.equal(leveler.length, 1);
    assert.equal(leveler[0].treeOnly, true);
  });
});
