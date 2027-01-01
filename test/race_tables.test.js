"use strict";

// scripts/lib/race-tables.js: the generator reproduces every race/ and
// addon/ file from the harvested specs (test/fixtures/race_specs.json) and
// the hand-kept inputs, and its naming rules on small hand-built sources.
// Every path a table names is a file its own mods ship, and every commander
// a descriptor offers is a spec the harvest found in those mods. The
// harvester, scripts/harvest-race-specs.js, fails without writing the
// fixture when a spec does not parse, and a fresh harvest matches the fixture.

const { describe, it } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const { spawnSync } = require("node:child_process");
const {
  REPO_ROOT,
  camelKeepCase,
  camelLower,
  buildTable,
  renderFile,
  generateAll,
} = require("../scripts/lib/race-tables.js");
const { TABLES } = require("../scripts/lib/race-table-inputs.js");
const { loadCouiModule } = require("../scripts/lib/amd-loader.js");
const { modRoots } = require("../scripts/lib/mod-roots.js");
const { mediaDir } = require("../scripts/lib/pa-install.js");
const { writeZip } = require("../scripts/lib/zip-write.js");
const fixture = require("./fixtures/race_specs.json");

const read = (file) => fs.readFileSync(path.join(REPO_ROOT, file), "utf8");
const lf = (text) => text.replaceAll("\r\n", "\n");

describe("the race table generator", () => {
  it("reproduces every committed race and add-on file byte for byte", async () => {
    const files = await generateAll(fixture, read);

    assert.deepEqual(
      Object.keys(files),
      TABLES.map((table) => table.file)
    );
    for (const [file, content] of Object.entries(files)) {
      assert.equal(lf(content), lf(read(file)), file);
    }
  });
});

describe("every path a race or add-on table names", () => {
  for (const input of TABLES) {
    const units = loadCouiModule("coui://" + input.file).units;
    const unshipped = (ships) =>
      Object.entries(units)
        .filter(([, specPath]) => !ships(specPath))
        .map(([key, specPath]) => key + " -> " + specPath);

    it(
      input.id + ": is a spec the harvest found in the table's own mods",
      () => {
        const specs = fixture.tables[input.id].specs;

        assert.deepEqual(
          unshipped((specPath) =>
            input.mods.some((mod) => Object.hasOwn(specs[mod], specPath))
          ),
          []
        );
      }
    );

    it(
      input.id +
        ": is a file the table's own mods ship on disk (skipped without them)",
      (t) => {
        const byMod = input.mods.map((mod) => modRoots([mod]));
        if (byMod.some((roots) => !roots.length)) {
          t.skip("not every mod of " + input.id + " is on disk");
          return;
        }
        const roots = byMod.flat();

        assert.deepEqual(
          unshipped((specPath) =>
            roots.some((root) => root.has(specPath.replace(/^\/pa\//, "")))
          ),
          []
        );
      }
    );
  }
});

describe("every commander a race or add-on descriptor offers", () => {
  for (const input of TABLES) {
    const commanders = loadCouiModule("coui://" + input.file).commanders || [];

    it(
      input.id + ": is a spec the harvest found in the table's own mods",
      () => {
        const specs = fixture.tables[input.id].specs;

        assert.deepEqual(
          commanders
            .map((commander) => commander.spec)
            .filter(
              (spec) =>
                !input.mods.some((mod) => Object.hasOwn(specs[mod], spec))
            ),
          []
        );
      }
    );
  }
});

describe("the race spec harvester", () => {
  const runHarvester = (env) =>
    spawnSync(
      process.execPath,
      [path.join(REPO_ROOT, "scripts", "harvest-race-specs.js")],
      { encoding: "utf8", env: { ...process.env, ...env } }
    );

  // Runs the harvester over a stub install where every table's mod ships an
  // empty unit list, but for the zip entries given.
  const harvest = (t, entries) => {
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "gwo-harvest-"));
    t.after(() => fs.rmSync(tmp, { recursive: true, force: true }));
    const write = (file, text) => {
      fs.mkdirSync(path.dirname(file), { recursive: true });
      fs.writeFileSync(file, text);
    };
    const media = path.join(tmp, "media");
    const userData = path.join(tmp, "user");
    const out = path.join(tmp, "race_specs.json");
    for (const dir of ["pa", "pa_ex1"]) {
      write(path.join(media, dir, "units", "unit_list.json"), '{"units":[]}');
    }
    const zips = {};
    for (const table of TABLES) {
      for (const mod of table.mods) {
        zips[mod] = {
          "pa/units/unit_list.json": '{"units":[]}',
          ...entries[mod],
        };
      }
    }
    for (const [mod, files] of Object.entries(zips)) {
      writeZip(path.join(userData, "download", mod + ".zip"), files);
    }

    const run = runHarvester({
      PA_MEDIA: media,
      PA_USER_DATA: userData,
      GWO_HARVEST_OUT: out,
    });
    return { run, out };
  };

  it("finds in the installed game and mods what the fixture holds (skipped without them)", (t) => {
    if (
      !fs.existsSync(path.join(mediaDir(), "pa", "units", "unit_list.json"))
    ) {
      t.skip("no PA install");
      return;
    }
    const missing = [...new Set(TABLES.flatMap((table) => table.mods))].filter(
      (mod) => !modRoots([mod]).length
    );
    if (missing.length) {
      t.skip("not on disk: " + missing.join(", "));
      return;
    }
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "gwo-race-specs-"));
    t.after(() => fs.rmSync(tmp, { recursive: true, force: true }));
    const out = path.join(tmp, "race_specs.json");

    const run = runHarvester({ GWO_HARVEST_OUT: out });

    assert.equal(run.status, 0, run.stderr);
    assert.deepEqual(
      fixture,
      JSON.parse(fs.readFileSync(out, "utf8")),
      "test/fixtures/race_specs.json is stale: run npm run harvest:race-specs, then npm run generate:race-tables"
    );
  });

  it("fails, naming the mod and spec, when a spec does not parse", (t) => {
    const broken = "/pa/units/land/fx_tank/fx_tank.json";
    const { run, out } = harvest(t, {
      [TABLES[0].mods[0]]: {
        "pa/units/unit_list.json": JSON.stringify({ units: [broken] }),
        [broken.slice(1)]: '{"display_name": }',
      },
    });

    assert.notEqual(run.status, 0);
    assert.ok(
      run.stderr.includes(TABLES[0].mods[0] + " " + broken + ": "),
      run.stderr
    );
    assert.equal(fs.existsSync(out), false);
  });

  it("reads a spec two mods ship from the mod first in mount order, and at one priority from the mod listed first", (t) => {
    const [bugs, companion] = TABLES.find((table) => table.id === "bugs").mods;
    const exiles = TABLES.find((table) => table.id === "exiles").mods;
    assert.equal(exiles[1], companion);
    const bugCdr = "/pa/units/commanders/fx_bug_cdr/fx_bug_cdr.json";
    const exilesCdr = "/pa/units/commanders/fx_exiles_cdr/fx_exiles_cdr.json";
    const race = (priority, unit) => ({
      "modinfo.json": JSON.stringify({ priority }),
      "pa/units/unit_list.json": JSON.stringify({ units: [unit] }),
      [unit.slice(1)]: '{"display_name":"Race Copy"}',
    });

    const { run, out } = harvest(t, {
      [bugs]: race(100, bugCdr),
      [exiles[0]]: race(90, exilesCdr),
      [companion]: {
        "modinfo.json": '{"priority":90}',
        [bugCdr.slice(1)]: '{"display_name":"Companion Copy"}',
        [exilesCdr.slice(1)]: '{"display_name":"Companion Copy"}',
      },
    });

    assert.equal(run.status, 0, run.stderr);
    const { tables } = JSON.parse(fs.readFileSync(out, "utf8"));
    assert.deepEqual(tables.bugs.unitList, [bugCdr]);
    assert.deepEqual(tables.bugs.specs[companion][bugCdr], {
      display_name: "Companion Copy",
    });
    assert.equal(Object.hasOwn(tables.bugs.specs[bugs], bugCdr), false);
    assert.deepEqual(tables.exiles.specs[exiles[0]][exilesCdr], {
      display_name: "Race Copy",
    });
    assert.equal(
      Object.hasOwn(tables.exiles.specs[companion], exilesCdr),
      false
    );
  });
});

describe("race naming rules", () => {
  const RACE = {
    id: "fx",
    strategy: "race",
    bit: "Custom9",
    namePrefix: "^Fx ",
    stemPrefix: "^fx_",
    research: true,
  };
  const OWN = "com.fx.race";
  const units = {
    "/pa/units/land/fx_tank/fx_tank.json": {
      display_name: "Fx Heavy AA Tank",
      unit_types: ["UNITTYPE_Custom9"],
      tools: ["/pa/units/land/fx_tank/fx_tank_tool_weapon.json"],
      death_weapon: {
        ground_ammo_spec: "/pa/units/land/fx_tank/fx_tank_death_ammo.json",
      },
    },
    "/pa/units/land/fx_tank/fx_tank_tool_weapon.json": {
      ammo_id: [
        "/pa/units/land/fx_tank/fx_tank_ammo.json",
        "/pa/units/land/fx_tank/fx_tank_water_ammo.json",
      ],
    },
    "/pa/units/land/fx_tank/fx_tank_ammo.json": {},
    "/pa/units/land/fx_tank/fx_tank_water_ammo.json": {},
    "/pa/units/land/fx_tank/fx_tank_death_ammo.json": {},
    "/pa/units/land/fx_tank_fast/fx_tank_fast.json": {
      display_name: "!LOC:Heavy AA Tank",
      base_spec: "/pa/units/land/base_fx/base_fx.json",
    },
    "/pa/units/land/base_fx/base_fx.json": {
      unit_types: ["UNITTYPE_Custom9"],
    },
    "/pa/units/structure/fx_factory_adv/fx_factory_adv.json": {
      display_name: "Advanced Fx Factory",
      unit_types: ["UNITTYPE_Custom9"],
    },
    "/pa/units/research/fx_tank_unlock/research_fx_tank.json": {
      display_name: "Tank Unlock",
      unit_types: ["UNITTYPE_Custom9"],
    },
    "/pa/units/research/fx_tank_unlock/fx_tank_unlock.json": {
      display_name: "Tank Unlock",
      unit_types: ["UNITTYPE_Custom9"],
    },
    "/pa/units/land/fx_nameless/fx_nameless.json": {
      unit_types: ["UNITTYPE_Custom9"],
    },
    "/pa/units/land/fx_other/fx_other.json": {
      display_name: "Other",
      unit_types: ["UNITTYPE_Custom1"],
    },
  };
  const source = () => ({
    mods: [OWN, "com.fx.companion"],
    unitList: [
      "/pa/units/land/fx_tank/fx_tank.json",
      "/pa/units/land/fx_tank_fast/fx_tank_fast.json",
      "/pa/units/structure/fx_factory_adv/fx_factory_adv.json",
      "/pa/units/research/fx_tank_unlock/research_fx_tank.json",
      "/pa/units/research/fx_tank_unlock/fx_tank_unlock.json",
      "/pa/units/land/fx_nameless/fx_nameless.json",
      "/pa/units/land/fx_other/fx_other.json",
    ],
    specs: { [OWN]: units, "com.fx.companion": {} },
  });
  const table = (input, src = source()) =>
    buildTable(input, { tables: { fx: src }, baseUnits: [] });

  it("keys units by display name, less the race prefix, Advanced last", () => {
    const { units: keyed } = table(RACE);
    const paths = keyed.map(([, unit]) => unit);

    assert.equal(
      new Map(keyed).get("heavyAATank"),
      "/pa/units/land/fx_tank/fx_tank.json"
    );
    assert.equal(
      new Map(keyed).get("fxFactoryAdvanced"),
      "/pa/units/structure/fx_factory_adv/fx_factory_adv.json"
    );
    assert.equal(
      new Map(keyed).get("nameless"),
      "/pa/units/land/fx_nameless/fx_nameless.json"
    );
    assert.equal(
      paths.includes("/pa/units/land/fx_other/fx_other.json"),
      false
    );
  });

  it("gives a shared name the unit's directory, joined in camel case, and follows base_spec for the bit", () => {
    assert.equal(
      new Map(table(RACE).units).get("heavyAATankFxTankFast"),
      "/pa/units/land/fx_tank_fast/fx_tank_fast.json"
    );
  });

  it("reads only a unit's own types when told to", () => {
    const keyed = new Map(table({ ...RACE, ownTypesOnly: true }).units);

    assert.equal(keyed.has("heavyAATankFxTankFast"), false);
  });

  it("keys parts by owner plus role, from tools, ammo and death weapons", () => {
    const keyed = new Map(table(RACE).units);

    assert.equal(
      keyed.get("heavyAATankWeapon"),
      "/pa/units/land/fx_tank/fx_tank_tool_weapon.json"
    );
    assert.equal(
      keyed.get("heavyAATankAmmo"),
      "/pa/units/land/fx_tank/fx_tank_ammo.json"
    );
    assert.equal(
      keyed.get("heavyAATankWaterAmmo"),
      "/pa/units/land/fx_tank/fx_tank_water_ammo.json"
    );
    assert.equal(
      keyed.get("heavyAATankDeathAmmo"),
      "/pa/units/land/fx_tank/fx_tank_death_ammo.json"
    );
  });

  it("follows ammo arrays and death weapons only when allowed", () => {
    const keyed = new Map(
      table({ ...RACE, followAmmoArrays: false, followDeathWeapons: false })
        .units
    );

    assert.equal(keyed.has("heavyAATankAmmo"), false);
    assert.equal(keyed.has("heavyAATankDeathAmmo"), false);
    assert.equal(keyed.has("heavyAATankWeapon"), true);
  });

  it("keys a research factory <x>Research and its token <x>Unlock", () => {
    const keyed = new Map(table(RACE).units);

    assert.equal(
      keyed.get("tankResearch"),
      "/pa/units/research/fx_tank_unlock/research_fx_tank.json"
    );
    assert.equal(
      keyed.get("tankUnlock"),
      "/pa/units/research/fx_tank_unlock/fx_tank_unlock.json"
    );
  });

  it("keys a listed unit a companion mod ships", () => {
    const own = { ...units };
    const moved = "/pa/units/structure/fx_factory_adv/fx_factory_adv.json";
    delete own[moved];
    const src = {
      ...source(),
      specs: { [OWN]: own, "com.fx.companion": { [moved]: units[moved] } },
    };

    assert.equal(
      new Map(table(RACE, src).units).get("fxFactoryAdvanced"),
      moved
    );
  });

  it("keeps a listed unit only the base game ships out", () => {
    const own = { ...units };
    const moved = "/pa/units/structure/fx_factory_adv/fx_factory_adv.json";
    delete own[moved];
    const src = {
      ...source(),
      specs: {
        [OWN]: own,
        "com.fx.companion": {},
        baseGame: { [moved]: units[moved] },
      },
    };

    assert.equal(
      new Map(table(RACE, src).units).has("fxFactoryAdvanced"),
      false
    );
  });

  it("takes pinned keys, names and extra entries from the input", () => {
    const tank = "/pa/units/land/fx_tank/fx_tank.json";
    const { units: keyed, unitNames } = table({
      ...RACE,
      keys: { [tank]: "tank" },
      names: { [tank]: "Old Tank" },
      parts: { extraAmmo: "/pa/units/land/fx_tank/fx_tank_ammo.json" },
    });
    const byKey = new Map(keyed);

    assert.equal(byKey.get("tank"), tank);
    assert.equal(byKey.get("tankWeapon"), units[tank].tools[0]);
    assert.equal(
      byKey.get("extraAmmo"),
      "/pa/units/land/fx_tank/fx_tank_ammo.json"
    );
    assert.equal(byKey.has("tankAmmo"), false);
    assert.equal(new Map(unitNames).get("tank"), "!LOC:Old Tank");
  });

  it("names every unit as a !LOC: key, bare or not in the spec", () => {
    const names = new Map(table(RACE).unitNames);

    assert.equal(names.get("heavyAATank"), "!LOC:Fx Heavy AA Tank");
    assert.equal(names.get("heavyAATankFxTankFast"), "!LOC:Heavy AA Tank");
  });

  it("sorts keys in code-point order", () => {
    const keys = table(RACE).units.map(([key]) => key);

    assert.deepEqual(keys, [...keys].sort());
  });

  it("numbers a part key past every key already taken", () => {
    const keyed = new Map(
      table({
        ...RACE,
        parts: {
          heavyAATankAmmo: "/pa/units/land/fx_x/fx_x_ammo.json",
          heavyAATankAmmo2: "/pa/units/land/fx_y/fx_y_ammo.json",
        },
      }).units
    );

    assert.equal(
      keyed.get("heavyAATankAmmo3"),
      "/pa/units/land/fx_tank/fx_tank_ammo.json"
    );
  });

  it("refuses a unit key its directory does not free", () => {
    assert.throws(
      () =>
        table({
          ...RACE,
          units: { heavyAATankFxTankFast: "/pa/units/land/fx_x/fx_x.json" },
        }),
      /fx: key heavyAATankFxTankFast for \/pa\/units\/land\/fx_tank_fast\/fx_tank_fast\.json is already taken/
    );
  });
});

describe("add-on naming rules", () => {
  const MOD = "com.fx.addon";
  const addon = (unitList, specs, baseUnits = []) =>
    buildTable(
      { id: "fx", strategy: "addon" },
      {
        tables: { fx: { mods: [MOD], unitList, specs: { [MOD]: specs } } },
        baseUnits,
      }
    );

  it("skips the base game's units, and splits a shared name by race, then directory", () => {
    const specs = {
      "/pa/units/land/tank/tank.json": { display_name: "Tank" },
      "/pa/units/addon/spear/spear.json": {
        display_name: "Spear",
        unit_types: ["UNITTYPE_Custom58"],
      },
      "/pa/units/addon/b_spear/b_spear.json": {
        display_name: "Spear",
        unit_types: ["UNITTYPE_Custom2"],
      },
      "/pa/units/addon/rig/rig.json": { display_name: "Rig" },
      "/pa/units/addon/rig_build/rig_build.json": { display_name: "Rig" },
    };
    const { units } = addon(Object.keys(specs), specs, [
      "/pa/units/land/tank/tank.json",
    ]);

    assert.deepEqual(units, [
      ["rig", "/pa/units/addon/rig/rig.json"],
      ["rigBuild", "/pa/units/addon/rig_build/rig_build.json"],
      ["spear", "/pa/units/addon/spear/spear.json"],
      ["spearBugs", "/pa/units/addon/b_spear/b_spear.json"],
    ]);
  });

  it("follows each unit with its parts, ammo read up the tool's base_spec", () => {
    const specs = {
      "/pa/units/addon/rex/rex.json": {
        display_name: "!LOC:Rex",
        tools: [
          "/pa/units/addon/rex/rex_tool_weapon.json",
          "/pa/units/addon/rex/rex_build_arm.json",
        ],
        death_weapon: {
          ground_ammo_spec: "/pa/units/addon/rex/rex_boom_ammo.json",
        },
      },
      "/pa/units/addon/rex/rex_tool_weapon.json": {
        base_spec: "/pa/units/addon/rex/base_weapon.json",
      },
      "/pa/units/addon/rex/base_weapon.json": {
        ammo_id: "/pa/units/addon/rex/rex_ammo.json",
      },
      "/pa/units/addon/rex/rex_ammo.json": {},
      "/pa/units/addon/rex/rex_build_arm.json": {},
      "/pa/units/addon/rex/rex_boom_ammo.json": {},
    };
    const { units, unitNames } = addon(["/pa/units/addon/rex/rex.json"], specs);

    assert.deepEqual(units, [
      ["rex", "/pa/units/addon/rex/rex.json"],
      ["rexWeapon", "/pa/units/addon/rex/rex_tool_weapon.json"],
      ["rexAmmo", "/pa/units/addon/rex/rex_ammo.json"],
      ["rexBuildArm", "/pa/units/addon/rex/rex_build_arm.json"],
      ["rexBoomDeathAmmo", "/pa/units/addon/rex/rex_boom_ammo.json"],
    ]);
    assert.deepEqual(unitNames, [["rex", "!LOC:Rex"]]);
  });

  it("leaves out a part the base game ships, and a part nothing ships", () => {
    const silo = "/pa/units/addon/silo/silo.json";
    const baseTool = "/pa/units/land/tank/tank_tool_weapon.json";
    const { units } = buildTable(
      { id: "fx", strategy: "addon" },
      {
        tables: {
          fx: {
            mods: [MOD],
            unitList: [silo],
            specs: {
              [MOD]: {
                [silo]: {
                  display_name: "Silo",
                  tools: [baseTool],
                  death_weapon: {
                    ground_ammo_spec:
                      "/pa/units/land/silo/silo_death_weapon.json",
                  },
                },
              },
              baseGame: { [baseTool]: {} },
            },
          },
        },
        baseUnits: [],
      }
    );

    assert.deepEqual(units, [["silo", silo]]);
  });

  it("refuses a unit key an earlier unit's part holds", () => {
    const specs = {
      "/pa/units/addon/rex/rex.json": {
        display_name: "Rex",
        tools: ["/pa/units/addon/rex/rex_build_arm.json"],
      },
      "/pa/units/addon/rex/rex_build_arm.json": {},
      "/pa/units/addon/rex_arm/rex_arm.json": {
        display_name: "Rex Build Arm",
      },
    };

    assert.throws(
      () =>
        addon(
          [
            "/pa/units/addon/rex/rex.json",
            "/pa/units/addon/rex_arm/rex_arm.json",
          ],
          specs
        ),
      /fx: key rexBuildArm for \/pa\/units\/addon\/rex_arm\/rex_arm\.json is already taken/
    );
  });

  it("folds accents and lower-cases every word", () => {
    assert.equal(camelLower("Ægir"), "aegir");
    assert.equal(camelLower("Planet-wide Radar"), "planetWideRadar");
    assert.equal(camelLower("ARKYD Déjà"), "arkydDeja");
    assert.equal(camelKeepCase("Bug Heavy AA Turret"), "bugHeavyAATurret");
  });

  it("drops the role words from a part's key wherever its file name puts them", () => {
    const tower = "/pa/units/addon/tower/tower.json";
    const part = (stem) => "/pa/units/addon/tower/tower_" + stem + ".json";
    const specs = {
      [tower]: {
        display_name: "Tower",
        tools: [
          part("tool_weapon_missile"),
          part("tool_2"),
          part("death_range"),
          part("tool_build_arm"),
        ],
        death_weapon: { ground_ammo_spec: part("ammo_death_2") },
      },
      [part("tool_weapon_missile")]: { ammo_id: part("ammo_missile") },
      [part("tool_2")]: { ammo_id: part("ammo2") },
      [part("death_range")]: { ammo_id: part("death_range_ammo") },
      [part("tool_build_arm")]: {},
      [part("ammo_missile")]: {},
      [part("ammo2")]: {},
      [part("death_range_ammo")]: {},
      [part("ammo_death_2")]: {},
    };

    assert.deepEqual(addon([tower], specs).units, [
      ["tower", tower],
      ["towerMissileWeapon", part("tool_weapon_missile")],
      ["towerMissileAmmo", part("ammo_missile")],
      ["tower2Weapon", part("tool_2")],
      ["tower2Ammo", part("ammo2")],
      ["towerDeathRangeWeapon", part("death_range")],
      ["towerDeathRangeAmmo", part("death_range_ammo")],
      ["towerBuildArm", part("tool_build_arm")],
      ["tower2DeathAmmo", part("ammo_death_2")],
    ]);
  });
});

describe("renderFile", () => {
  const input = { id: "fx", file: "ui/mods/fx/race/fx.js" };
  const table = {
    units: [["tank", "/pa/units/land/fx_tank/fx_tank.json"]],
    unitNames: [["tank", "!LOC:Tank"]],
  };
  const file = [
    "define(function () {",
    "  return {",
    '    id: "fx",',
    "    units: {},",
    "    unitNames: {},",
    "  };",
    "});",
    "",
  ];

  it("replaces only the two closing tables, keeping the file's line endings", async () => {
    const out = await renderFile(
      input,
      table,
      file.join("\r\n").replace("units: {}", "units: {\r\n    }")
    );

    assert.equal(
      out,
      [
        "define(function () {",
        "  return {",
        '    id: "fx",',
        "    units: {",
        '      tank: "/pa/units/land/fx_tank/fx_tank.json",',
        "    },",
        "    unitNames: {",
        '      tank: "!LOC:Tank",',
        "    },",
        "  };",
        "});",
        "",
      ].join("\r\n")
    );
  });

  it("refuses a file whose descriptor does not close with the tables", async () => {
    await assert.rejects(
      renderFile(input, table, file.join("\n")),
      /expected units and unitNames to close the descriptor/
    );
  });
});
