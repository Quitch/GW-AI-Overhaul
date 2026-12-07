"use strict";

// Nomad Commander takes Structure off the structures it makes mobile, and the
// AI's build conditions count structures by that type. The loadout marks those
// units Custom49 and widens Structure in the fabber and factory builds, so
// each count sees them as it did before the loadout and every other unit as
// it always has. Platoons are left to take the units as mobile. A count that
// matches the units by the Mobile or Hover the loadout gives them is by
// design (#802).

const { describe, it } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const {
  REPO_ROOT,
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
const nomad = loadCouiModule(path.join(CARDS_DIR, "gwaio_start_nomad.js"));
const towerUpgrade = loadCouiModule(
  path.join(CARDS_DIR, "gwaio_upgrade_singlelaserdefensetower.js")
);
const planetaryRadar = loadCouiModule(
  path.join(CARDS_DIR, "gwaio_enable_planetaryradar.js")
);

const MARK = "UNITTYPE_Custom49";
const STRUCTURE = /\bStructure\b/;
const BUILD_DIRS = ["fabber_builds", "factory_builds"];
// Stock, race, and add-on units alike.
const allUnits = Object.assign({}, fixture.stock.units, fixture.units);

function captured(card, heldCards) {
  const mods = [];
  const aiMods = [];
  card.buff(
    createCapturingInventory({
      answers: {
        lookupCard: () => 0,
        getTag: (context, name, def) => def,
        hasCard: (id) => heldCards.includes(id),
      },
      capture: { addMods: recordInto(mods), addAIMods: recordInto(aiMods) },
    })
  );
  return { mods: mods, aiMods: aiMods };
}

function bare(types) {
  return types.map((type) => type.replace("UNITTYPE_", ""));
}

// A unit's types once the mods on unit_types have run: a replace first, then
// pulls and pushes in order, as gw_play/specs.js orders them.
function typesAfter(unit, mods) {
  const own = mods.filter(
    (mod) => mod.file === unit && mod.path === "unit_types"
  );
  const replaced = own.filter((mod) => mod.op === "replace").pop();
  let types = (replaced ? replaced.value : allUnits[unit]).slice();
  for (const mod of own) {
    if (mod.op === "pull") {
      types = types.filter((type) => type !== mod.value);
    } else if (mod.op === "push") {
      types.push(mod.value);
    }
  }
  return bare(types);
}

function filesWith(mods, op, value) {
  return mods
    .filter(
      (mod) => mod.path === "unit_types" && mod.op === op && mod.value === value
    )
    .map((mod) => mod.file)
    .sort();
}

function jsonFilesUnder(dir) {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      return jsonFilesUnder(full);
    }
    return entry.name.endsWith(".json") ? [full] : [];
  });
}

// Every fabber and factory build file this repo ships.
function shippedBuildFiles() {
  const roots = ["ai", "ai_penchant", "ai_tech"].map((tree) =>
    path.join(REPO_ROOT, "pa", tree)
  );
  return roots.flatMap((root) =>
    BUILD_DIRS.map((dir) => path.join(root, dir))
      .filter((dir) => fs.existsSync(dir))
      .flatMap(jsonFilesUnder)
  );
}

function expressionsIn(json) {
  const found = [];
  for (const build of json.build_list || []) {
    const placement = build.placement_rules || {};
    for (const rule of placement.unit_count_rules || []) {
      found.push(rule.unit_type_string);
    }
    for (const group of build.build_conditions || []) {
      for (const test of group) {
        for (const field of ["unit_type_string0", "unit_type_string1"]) {
          if (typeof test[field] === "string") {
            found.push(test[field]);
          }
        }
      }
    }
  }
  return found;
}

describe("gwaio_start_nomad AI counts", () => {
  const { mods, aiMods } = captured(nomad, []);
  const mobileStructures = filesWith(mods, "pull", "UNITTYPE_Structure");
  // TITANS strips the Deep Space Radar to Custom58; Planetary Radar Tech
  // types it again, as a structure (below).
  const DEEP_SPACE_RADAR = gwoUnit.deepSpaceOrbitalRadar;
  const structures = mobileStructures.filter((unit) =>
    allUnits[unit].includes("UNITTYPE_Structure")
  );

  it("marks every unit it takes Structure from, and no other", () => {
    assert.ok(mobileStructures.length > 0);
    assert.deepEqual(filesWith(mods, "push", MARK), mobileStructures);
  });

  it("finds every unit but the Deep Space Radar a structure in stock", () => {
    assert.deepEqual(
      mobileStructures.filter((unit) => !structures.includes(unit)),
      [DEEP_SPACE_RADAR]
    );
  });

  it("marks units no stock, race, or add-on unit is marked like", () => {
    const marked = Object.keys(allUnits).filter((unit) =>
      allUnits[unit].includes(MARK)
    );
    assert.deepEqual(marked, []);
  });

  it("widens Structure in the fabber and factory builds only", () => {
    assert.deepEqual(aiMods, [
      {
        type: "fabber",
        op: "widen",
        value: { type: "Structure", also: "Custom49" },
      },
      {
        type: "factory",
        op: "widen",
        value: { type: "Structure", also: "Custom49" },
      },
    ]);
  });

  const files = shippedBuildFiles();
  const pairs = new Map();
  for (const file of files) {
    const json = JSON.parse(fs.readFileSync(file, "utf8"));
    const before = expressionsIn(json);
    applyAiMods(json, aiMods);
    const after = expressionsIn(json);
    before.forEach((expression, i) => {
      if (STRUCTURE.test(expression)) {
        pairs.set(expression, after[i]);
      }
    });
  }

  it("finds the Structure counts in the shipped builds", () => {
    assert.ok(files.length > 0);
    assert.ok(pairs.size > 0);
  });

  // A unit's types before the loadout, with the ones the loadout gives it.
  const retagged = (unit, before) => [
    ...new Set(
      before.concat(
        mods
          .filter(
            (mod) =>
              mod.file === unit &&
              mod.path === "unit_types" &&
              mod.op === "push" &&
              mod.value !== MARK
          )
          .map((mod) => mod.value.replace("UNITTYPE_", ""))
      )
    ),
  ];

  it("gives the loadout's units Mobile, and Hover on the ground", () => {
    const added = new Set(structures.flatMap((unit) => retagged(unit, [])));
    assert.deepEqual([...added].sort(), ["Hover", "Mobile"]);
  });

  for (const [expression, widened] of pairs) {
    it(
      "counts the loadout's units by their old types plus their new ones in " +
        expression,
      () => {
        const changed = structures.filter(
          (unit) =>
            buildTypes.matches(widened, typesAfter(unit, mods)) !==
            buildTypes.matches(expression, retagged(unit, bare(allUnits[unit])))
        );
        assert.deepEqual(changed, []);
      }
    );

    it(
      "counts the Planetary Radar by its old types plus its new ones in " +
        expression,
      () => {
        const radarMods = captured(planetaryRadar, []).mods;
        assert.equal(
          buildTypes.matches(
            widened,
            typesAfter(DEEP_SPACE_RADAR, radarMods.concat(mods))
          ),
          buildTypes.matches(
            expression,
            retagged(DEEP_SPACE_RADAR, typesAfter(DEEP_SPACE_RADAR, radarMods))
          )
        );
      }
    );

    it("counts every other unit as before in " + expression, () => {
      const changed = Object.keys(allUnits).filter(
        (unit) =>
          !mobileStructures.includes(unit) &&
          buildTypes.matches(widened, bare(allUnits[unit])) !==
            buildTypes.matches(expression, bare(allUnits[unit]))
      );
      assert.deepEqual(changed, []);
    });
  }
});

describe("gwaio_start_nomad with Single Laser Defense Tower Upgrade Tech", () => {
  const TOWER = gwoUnit.singleLaserDefenseTower;
  const held = ["gwaio_start_nomad"];
  const nomadMods = captured(nomad, held);
  const towerMods = captured(towerUpgrade, held);
  const mods = nomadMods.mods.concat(towerMods.mods);
  const aiMods = nomadMods.aiMods.concat(towerMods.aiMods);
  const json = JSON.parse(
    fs.readFileSync(
      path.join(REPO_ROOT, "pa/ai/fabber_builds/fabber_defense_builds.json"),
      "utf8"
    )
  );
  applyAiMods(json, aiMods);
  const towerCaps = json.build_list
    .filter((build) => build.to_build === "BasicLandDefenseSingle")
    .flatMap((build) => build.build_conditions.flat())
    .filter(
      (test) =>
        test.unit_type_string0 ===
        "(Structure | Custom49) & Basic & Construction & SurfaceDefense"
    );

  it("caps the tower at the upgraded tower", () => {
    assert.ok(towerCaps.length > 0);
    assert.deepEqual([...new Set(towerCaps.map((test) => test.value0))], [1]);
  });

  it("counts the mobile upgraded tower in the cap", () => {
    assert.equal(
      buildTypes.matches(
        towerCaps[0].unit_type_string0,
        typesAfter(TOWER, mods)
      ),
      true
    );
  });
});
