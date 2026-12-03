"use strict";

// Single Laser Defense Tower Upgrade Tech rewrites the AI's cap on the tower
// to count the upgraded tower alone. The expression it wrote before also
// matched the basic factories and the Orbital Launcher, so the cap failed in
// any base that held one.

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
const stockUnits = require("./fixtures/unit_types.json").stock.units;

installCardHarness();

const { applyAiMods } = requireShippedModule(
  "coui://ui/mods/com.pa.quitch.gwaioverhaul/gw_play/referee_ai.js"
);
const buildTypes = loadCouiModule(
  "coui://ui/mods/com.pa.quitch.gwaioverhaul/shared/build_types.js"
);
const gwoUnit = loadCouiModule(
  "coui://ui/mods/com.pa.quitch.gwaioverhaul/shared/units.js"
);
const card = loadCouiModule(
  path.join(CARDS_DIR, "gwaio_upgrade_singlelaserdefensetower.js")
);

const TOWER = gwoUnit.singleLaserDefenseTower;
const DEFENCE_BUILDS = [
  "../pa/ai/fabber_builds/fabber_defense_builds.json",
  "../pa/ai_penchant/fabber_builds/fabber_defense_builds.json",
];

function captured() {
  const mods = [];
  const aiMods = [];
  card.buff(
    createCapturingInventory({
      answers: { hasCard: () => false },
      capture: { addMods: recordInto(mods), addAIMods: recordInto(aiMods) },
    })
  );
  return { mods: mods, aiMods: aiMods };
}

function tagsOf(unit) {
  return stockUnits[unit].map((type) => type.replace("UNITTYPE_", ""));
}

function upgradedTowerTags(mods) {
  const pushed = mods
    .filter(
      (mod) =>
        mod.file === TOWER && mod.path === "unit_types" && mod.op === "push"
    )
    .map((mod) => mod.value.replace("UNITTYPE_", ""));
  return tagsOf(TOWER).concat(pushed);
}

function capExpressions(aiMods) {
  return [
    ...new Set(
      aiMods
        .filter((mod) => mod.idToMod === "unit_type_string0")
        .map((mod) => mod.value)
    ),
  ];
}

describe("gwaio_upgrade_singlelaserdefensetower AI mods", () => {
  const { mods, aiMods } = captured();
  const expressions = capExpressions(aiMods);

  it("writes one cap expression", () => {
    assert.equal(expressions.length, 1);
  });

  it("counts the upgraded tower", () => {
    assert.equal(
      buildTypes.matches(expressions[0], upgradedTowerTags(mods)),
      true
    );
  });

  it("counts no stock unit", () => {
    const counted = Object.keys(stockUnits).filter((unit) =>
      buildTypes.matches(expressions[0], tagsOf(unit))
    );
    assert.deepEqual(counted, []);
  });

  for (const file of DEFENCE_BUILDS) {
    it("caps the tower builds in " + file.slice(3), () => {
      const json = JSON.parse(
        fs.readFileSync(path.join(__dirname, file), "utf8")
      );
      applyAiMods(json, aiMods);
      const caps = [];
      for (const build of json.build_list) {
        if (build.to_build !== "BasicLandDefenseSingle") {
          continue;
        }
        for (const group of build.build_conditions) {
          for (const test of group) {
            if (test.unit_type_string0 === expressions[0]) {
              caps.push(test.value0);
            }
          }
        }
      }
      assert.ok(caps.length > 0);
      assert.deepEqual([...new Set(caps)], [1]);
    });
  }
});
