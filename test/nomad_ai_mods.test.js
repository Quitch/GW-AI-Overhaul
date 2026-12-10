"use strict";

// Nomad Commander takes Structure off the structures it makes mobile, and the
// AI's build conditions count structures by that type. The loadout marks those
// units Custom49 and widens Structure in the fabber and factory builds, so
// each count sees them as it did before the loadout and every other unit as
// it always has. A count that matches the units by the Mobile or Hover the
// loadout gives them is by design (#802). Each land attack squad also takes
// the units that can do its job, as it takes a tank or bot that can (#804).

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

function isBuildCountMod(mod) {
  return BUILD_DIRS.includes(mod.type + "_builds");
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
    assert.deepEqual(aiMods.filter(isBuildCountMod), [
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
    applyAiMods(json, aiMods.filter(isBuildCountMod));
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

describe("gwaio_start_nomad land attacks", () => {
  const TOWER = gwoUnit.singleLaserDefenseTower;
  const { mods, aiMods } = captured(nomad, []);
  const nomadUnits = filesWith(mods, "push", MARK);
  const squads = aiMods.filter((mod) => mod.op === "squad");
  const poolCounts = aiMods.filter((mod) => mod.type === "platoon");
  const NOMAD = "Custom49 & Hover & Mobile & ";
  const shipped = (file) =>
    JSON.parse(fs.readFileSync(path.join(REPO_ROOT, file), "utf8"));
  const templateFiles = [
    "pa/ai/platoon_templates/platoon_templates.json",
    "pa/ai_penchant/platoon_templates/platoon_templates.json",
    "pa/ai_penchant/platoon_templates/penchants/no_percentage.json",
  ];
  // The TITANS land builds are stock; Penchant's have the same names.
  const buildFiles = [
    "pa/ai_penchant/platoon_builds/platoon_land_builds.json",
    "pa/ai_penchant/platoon_builds/penchants/platoon_land.json",
    "pa/ai_penchant/platoon_builds/penchants/no_percentage.json",
  ];
  const landAttack = /^(NoPercentage_)?Land_Attack_(?!Titan$)/;
  const COUNTED_ROLES = [
    "SurfaceDefense - Tactical - Construction",
    "(Artillery | Tactical)",
  ];

  // The new rows each unit matches, by the types after the loadout's prefix.
  const rowsFor = (types) =>
    squads
      .filter((mod) => buildTypes.matches(mod.value.unit_types, types))
      .map((mod) => mod.value.unit_types.slice(NOMAD.length));
  const roles = (towerRole) => ({
    [gwoUnit.laserDefenseTower]: ["SurfaceDefense - Tactical - Construction"],
    [gwoUnit.laserDefenseTowerAdvanced]: [
      "SurfaceDefense - Tactical - Construction",
    ],
    [TOWER]: [towerRole],
    [gwoUnit.galata]: ["AirDefense"],
    [gwoUnit.flak]: ["AirDefense"],
    [gwoUnit.umbrella]: ["OrbitalDefense"],
    [gwoUnit.catapult]: ["(Artillery | Tactical)", "OrbitalDefense"],
    [gwoUnit.pelter]: ["(Artillery | Tactical)"],
    [gwoUnit.lob]: ["(Artillery | Tactical)"],
    [gwoUnit.holkins]: ["(Artillery | Tactical)"],
  });

  function assertRoles(unitMods, towerRole) {
    const expected = roles(towerRole);
    for (const unit of nomadUnits) {
      const matched = [...new Set(rowsFor(typesAfter(unit, unitMods)))];
      assert.deepEqual(matched.sort(), (expected[unit] || []).sort(), unit);
    }
  }

  it("puts each unit only in the squad rows of its role", () => {
    assertRoles(mods, "SurfaceDefense - Tactical - Construction");
  });

  it("puts the upgraded tower in the Construction row", () => {
    const held = ["gwaio_start_nomad"];
    const both = captured(nomad, held).mods.concat(
      captured(towerUpgrade, held).mods
    );
    assertRoles(both, "Construction");
  });

  it("adds rows that take no stock, race, or add-on unit", () => {
    const taken = Object.keys(allUnits).filter(
      (unit) => rowsFor(bare(allUnits[unit])).length > 0
    );
    assert.deepEqual(taken, []);
  });

  const templates = templateFiles.map((file) => {
    const json = shipped(file);
    const before = JSON.parse(JSON.stringify(json));
    applyAiMods(json, squads);
    return { file, before, after: json };
  });
  const attackNames = [
    ...new Set(
      templates.flatMap(({ before }) =>
        Object.keys(before.platoon_templates).filter((name) =>
          landAttack.test(name)
        )
      )
    ),
  ].sort();

  it("adds rows to every land attack template but the Titan's", () => {
    assert.ok(attackNames.length > 0);
    assert.deepEqual(
      [...new Set(squads.map((mod) => mod.toBuild))].sort(),
      attackNames
    );
  });

  for (const { file, before, after } of templates) {
    for (const name of Object.keys(before.platoon_templates)) {
      if (!landAttack.test(name)) {
        continue;
      }
      const old = before.platoon_templates[name].units;
      const added = after.platoon_templates[name].units.slice(old.length);
      // A Penchant NoPercentage template has no OrbitalDefense row of its own.
      const ownRow = (row) => {
        const role = row.unit_types.slice(NOMAD.length);
        const token = role.startsWith("(") ? role : "& " + role + ")";
        return old.find(
          (own) =>
            own.squad === row.squad &&
            /\(Tank \| Bot/.test(own.unit_types) &&
            (row.squad === "General" || own.unit_types.includes(token))
        );
      };

      it(`keeps the existing rows of ${name} in ${file}`, () => {
        assert.deepEqual(
          after.platoon_templates[name].units.slice(0, old.length),
          old
        );
        assert.ok(added.length > 0);
        assert.ok(added.every((row) => row.unit_types.startsWith(NOMAD)));
      });

      it(`caps each new row of ${name} in ${file} as its tank and bot row`, () => {
        for (const row of added) {
          const own = ownRow(row);
          if (!own) {
            assert.ok(name.startsWith("NoPercentage_"), row.unit_types);
            assert.equal(row.unit_types, NOMAD + "OrbitalDefense");
            continue;
          }
          assert.deepEqual(
            { max_count: row.max_count, percent: row.percent },
            { max_count: own.max_count, percent: own.percent },
            row.unit_types
          );
        }
      });
    }
  }

  for (const file of buildFiles) {
    const json = shipped(file);
    const before = JSON.parse(JSON.stringify(json));
    applyAiMods(json, poolCounts);
    const counted = (build) =>
      build.build_conditions
        .flat()
        .filter((test) => test.test_type === "UnitPoolCount")
        .map((test) => test.unit_type_string0);
    const pairs = before.build_list
      .map((build, i) => [build, json.build_list[i]])
      .filter(
        ([build]) =>
          landAttack.test(build.to_build) &&
          !build.to_build.endsWith("_Transfer")
      );

    it(`finds the land attack pool counts in ${file}`, () => {
      assert.ok(pairs.length > 0);
      for (const [build, widened] of pairs) {
        assert.equal(counted(widened).length, 1, build.to_build);
      }
    });

    for (const [build, widened] of pairs) {
      const [old] = counted(build);
      const [now] = counted(widened);

      it(`counts the armed units and artillery in ${build.to_build} in ${file}`, () => {
        const changed = nomadUnits.filter(
          (unit) =>
            buildTypes.matches(now, typesAfter(unit, mods)) !==
            (buildTypes.matches(old, typesAfter(unit, mods)) ||
              rowsFor(typesAfter(unit, mods)).some((role) =>
                COUNTED_ROLES.includes(role)
              ))
        );
        assert.deepEqual(changed, []);
      });

      it(`counts every other unit as before in ${build.to_build} in ${file}`, () => {
        const changed = Object.keys(allUnits).filter(
          (unit) =>
            buildTypes.matches(now, bare(allUnits[unit])) !==
            buildTypes.matches(old, bare(allUnits[unit]))
        );
        assert.deepEqual(changed, []);
      });
    }
  }

  it("adds no AI mod but the build widens, squad rows, and pool counts", () => {
    const other = aiMods.filter(
      (mod) =>
        !isBuildCountMod(mod) &&
        !(
          mod.type === "template" &&
          mod.op === "squad" &&
          landAttack.test(mod.toBuild)
        ) &&
        !(
          mod.type === "platoon" &&
          mod.op === "append" &&
          mod.refValue === "UnitPoolCount" &&
          landAttack.test(mod.toBuild)
        )
    );
    assert.deepEqual(other, []);
  });

  it("leaves the transfer pool counts, which already count Hover", () => {
    assert.ok(
      poolCounts.every((mod) => !mod.toBuild.endsWith("_Transfer")) &&
        poolCounts.length > 0
    );
  });
});
