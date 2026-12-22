"use strict";

// Phoenix Upgrade Tech turns the Phoenix from an anti-air fighter into a
// gunship. The AI must build it as one, count it as one, and draft it as one.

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
const card = loadCouiModule(path.join(CARDS_DIR, "gwaio_upgrade_phoenix.js"));
const airFactory = loadCouiModule(
  path.join(CARDS_DIR, "gwaio_upgrade_airfactory.js")
);

// Each file with an AdvancedFighter build, by the descriptor type that
// reaches its directory.
const BUILD_FILES = [
  [
    "factory",
    "fixtures/ai_bugfixes/pa/ai/factory_builds/factory_air_builds_additional.json",
  ],
  [
    "factory",
    "../pa/ai_penchant/factory_builds/factory_air_builds_additional.json",
  ],
  ["fabber", "../pa/ai_tech/fabber_builds/gwaio_start_rapid.json"],
];
const TEMPLATES =
  "fixtures/ai_bugfixes/pa/ai/platoon_templates/platoon_templates.json";

function captured(source) {
  const mods = [];
  const aiMods = [];
  source.buff(
    createCapturingInventory({
      capture: { addMods: recordInto(mods), addAIMods: recordInto(aiMods) },
    })
  );
  return { mods: mods, aiMods: aiMods };
}

function readJson(file) {
  return JSON.parse(fs.readFileSync(path.join(__dirname, file), "utf8"));
}

function phoenixBuilds(aiMods) {
  const builds = [];
  for (const [type, file] of BUILD_FILES) {
    const json = readJson(file);
    applyAiMods(
      json,
      aiMods.filter((mod) => mod.type === type)
    );
    const found = json.build_list.filter(
      (build) => build.to_build === "AdvancedFighter"
    );
    assert.ok(found.length > 0, file);
    builds.push(...found);
  }
  return builds;
}

function upgradedPhoenixTags(mods) {
  const valuesOf = (op) =>
    mods
      .filter(
        (mod) =>
          mod.file === gwoUnit.phoenix &&
          mod.path === "unit_types" &&
          mod.op === op
      )
      .map((mod) => mod.value);
  const pulled = valuesOf("pull");
  return stockUnits[gwoUnit.phoenix]
    .concat(valuesOf("push"))
    .filter((type) => !pulled.includes(type))
    .map((type) => type.replace("UNITTYPE_", ""));
}

function testsOf(builds) {
  return _.flatten(builds.map((build) => _.flatten(build.build_conditions)));
}

describe("gwaio_upgrade_phoenix", () => {
  const phoenix = captured(card);

  it("ships no load file", () => {
    assert.deepEqual(
      phoenix.aiMods.filter((mod) => mod.op === "load"),
      []
    );
  });

  it("builds the Phoenix on a gunship's conditions in every tree", () => {
    const builds = phoenixBuilds(phoenix.aiMods);
    for (const build of builds) {
      assert.deepEqual(
        build.build_conditions.map((group) =>
          group.map((test) => test.test_type)
        ),
        [
          ["AloneOnPlanet", "CanAffordBuildDemand"],
          ["AloneOnPlanet", "CanAffordBuildDemand", "UnitCountOnPlanet"],
        ],
        build.name
      );
    }
    for (const test of testsOf(builds)) {
      if (test.unit_type_string0 !== undefined) {
        assert.equal(test.unit_type_string0, "Gunship");
      }
    }
  });

  // Air Factory Upgrade Tech rewrites the same builds' priority and builders.
  it("keeps those conditions with Air Factory Upgrade Tech in either order", () => {
    const upgrade = captured(airFactory).aiMods;
    for (const aiMods of [
      phoenix.aiMods.concat(upgrade),
      upgrade.concat(phoenix.aiMods),
    ]) {
      const factoryBuilds = phoenixBuilds(aiMods).filter((build) =>
        build.builders.includes("AdvancedAirFactory")
      );
      assert.ok(factoryBuilds.length > 0);
      for (const build of factoryBuilds) {
        assert.equal(build.priority, 97, build.name);
        assert.ok(build.builders.includes("BasicAirFactory"), build.name);
        assert.equal(build.build_conditions.length, 2, build.name);
        assert.equal(
          build.build_conditions[1][2].unit_type_string0,
          "Gunship",
          build.name
        );
      }
    }
  });

  it("makes the Phoenix a gunship and no fighter", () => {
    const tags = upgradedPhoenixTags(phoenix.mods);
    assert.ok(tags.includes("Gunship"));
    assert.ok(!tags.includes("Fighter"));
    assert.ok(stockUnits[gwoUnit.phoenix].includes("UNITTYPE_Fighter"));
  });

  it("drafts the Phoenix with the gunships and not with the fighters", () => {
    const tags = upgradedPhoenixTags(phoenix.mods);
    const templates = readJson(TEMPLATES).platoon_templates;
    const rowsTaking = (name) =>
      templates[name].units.filter((unit) =>
        buildTypes.matches(unit.unit_types, tags)
      );

    assert.deepEqual(rowsTaking("Fighter_Attack_Small"), []);
    const rows = rowsTaking("BomberGunship_Attack_Small");
    assert.equal(rows.length, 1);
    assert.equal(rows[0].squad, undefined);
  });
});
