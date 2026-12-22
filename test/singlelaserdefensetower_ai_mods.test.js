"use strict";

// Single Laser Defense Tower Upgrade Tech rewrites the AI's cap on the tower
// to count the upgraded tower alone. The basic factories and the Orbital
// Launcher are Structure, Basic, and Construction too, so the cap also names
// the tower's defence type. The other defence counts subtract Construction,
// which no defence has but the upgraded tower.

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
const fixture = require("./fixtures/unit_types.json");

const stockUnits = fixture.stock.units;
// Stock, race, and add-on units alike.
const allUnits = Object.assign({}, stockUnits, fixture.units);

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
  "fixtures/ai_bugfixes/pa/ai/fabber_builds/fabber_defense_builds.json",
  "../pa/ai_penchant/fabber_builds/fabber_defense_builds.json",
  "../pa/ai_penchant/fabber_builds/penchants/fortress.json",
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
  return allUnits[unit].map((type) => type.replace("UNITTYPE_", ""));
}

// The tower builds' tests whose expression is one of `expressions`.
function towerTests(json, expressions) {
  return countTests(json, expressions, (toBuild) => {
    return toBuild === "BasicLandDefenseSingle";
  });
}

// Every other build's tests whose expression is one of `expressions`.
function otherTests(json, expressions) {
  return countTests(json, expressions, (toBuild) => {
    return toBuild !== "BasicLandDefenseSingle";
  });
}

function countTests(json, expressions, takesBuild) {
  const tests = [];
  for (const build of json.build_list) {
    if (!takesBuild(build.to_build)) {
      continue;
    }
    for (const group of build.build_conditions) {
      tests.push(
        ...group.filter((test) => expressions.includes(test.unit_type_string0))
      );
    }
  }
  return tests;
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
        .filter(
          (mod) => mod.op === "replace" && mod.idToMod === "unit_type_string0"
        )
        .map((mod) => mod.value)
    ),
  ];
}

describe("gwaio_upgrade_singlelaserdefensetower AI mods", () => {
  const { mods, aiMods } = captured();
  const expressions = capExpressions(aiMods);
  // The defence counts the card finds the caps by.
  const defenceExpressions = [
    ...new Set(
      aiMods
        .filter((mod) => mod.refId === "unit_type_string0")
        .map((mod) => mod.refValue)
    ),
  ];

  it("writes one cap expression", () => {
    assert.equal(expressions.length, 1);
  });

  it("counts the upgraded tower", () => {
    assert.equal(
      buildTypes.matches(expressions[0], upgradedTowerTags(mods)),
      true
    );
  });

  it("counts no stock, race, or add-on unit", () => {
    const counted = Object.keys(allUnits).filter((unit) =>
      buildTypes.matches(expressions[0], tagsOf(unit))
    );
    assert.deepEqual(counted, []);
  });

  for (const file of DEFENCE_BUILDS) {
    it("caps the tower builds in " + file.slice(3), () => {
      const json = JSON.parse(
        fs.readFileSync(path.join(__dirname, file), "utf8")
      );
      const defenceCaps = towerTests(json, defenceExpressions).length;
      assert.ok(defenceCaps > 0);

      applyAiMods(json, aiMods);
      const caps = towerTests(json, expressions);
      assert.equal(caps.length, defenceCaps);
      assert.deepEqual(towerTests(json, defenceExpressions), []);
      assert.deepEqual([...new Set(caps.map((test) => test.value0))], [1]);
    });

    it(
      "stops the other defence counts in " +
        file.slice(3) +
        " counting the upgraded tower",
      () => {
        const json = JSON.parse(
          fs.readFileSync(path.join(__dirname, file), "utf8")
        );
        const before = otherTests(json, defenceExpressions).length;
        assert.ok(before > 0);

        applyAiMods(json, aiMods);
        assert.deepEqual(otherTests(json, defenceExpressions), []);
        const after = otherTests(
          json,
          defenceExpressions.map((expression) => expression + " - Construction")
        );
        assert.equal(after.length, before);
      }
    );
  }

  it("rewrites each basic defence count on every other defence build", () => {
    const toBuilds = [
      "BasicLandDefense",
      "AdvancedLandDefense",
      "TML",
      "BasicArtillery",
    ];
    const json = {
      build_list: toBuilds.flatMap((toBuild) =>
        defenceExpressions.map((expression) => ({
          to_build: toBuild,
          build_conditions: [
            [{ test_type: "UnitCountInBase", unit_type_string0: expression }],
          ],
        }))
      ),
    };

    applyAiMods(json, aiMods);
    const written = json.build_list.map(
      (build) => build.build_conditions[0][0].unit_type_string0
    );
    assert.deepEqual(
      written,
      toBuilds.flatMap(() =>
        defenceExpressions.map((expression) => expression + " - Construction")
      )
    );
  });

  for (const expression of defenceExpressions) {
    it(
      "without the upgraded tower, " + expression + " counts the same units",
      () => {
        const narrowed = expression + " - Construction";
        assert.equal(
          buildTypes.matches(expression, upgradedTowerTags(mods)),
          true
        );
        assert.equal(
          buildTypes.matches(narrowed, upgradedTowerTags(mods)),
          false
        );
        const changed = Object.keys(allUnits).filter(
          (unit) =>
            buildTypes.matches(expression, tagsOf(unit)) !==
            buildTypes.matches(narrowed, tagsOf(unit))
        );
        assert.deepEqual(changed, []);
      }
    );
  }
});
