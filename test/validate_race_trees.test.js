"use strict";

// scripts/validate-race-trees.js, run end to end over fixture installs: a
// minimal media folder and one or two races' server mods, so CI catches
// the validator breaking without the real install. See testing.md, "The
// validators".

const { describe, it, before, after } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const { spawnSync } = require("node:child_process");
const { writeZip } = require("../scripts/lib/zip-write.js");
const { walkFiles } = require("../scripts/lib/walk.js");
const { claims } = require("../scripts/lib/penchant-factions.js");

const SCRIPT = path.join(__dirname, "..", "scripts", "validate-race-trees.js");
const RACE_MOD = "com.pa.nik.exiles";
const BUGS_MOD = "com.pa.ferretmaster.bugs";
const LEGION_MOD = "com.pa.legion-expansion-server";
const AI_BUGFIXES_MOD = "com.pa.quitch.AIBugfixEnhancement";
const PENCHANT_DIR = path.join(__dirname, "..", "pa", "ai_penchant");
// Legion's `ai.penchant` sources, as race/legion.js declares them.
const LEGION_PENCHANT_SOURCES = [
  { dir: "/pa/ai_penchant/fabber_builds/", match: "legion_" },
  { dir: "/pa/ai_penchant/factory_builds/", match: "legion_" },
  { dir: "/pa/ai_penchant/fabber_builds/", match: "penchants/legion/" },
  { dir: "/pa/ai_penchant/factory_builds/", match: "penchants/legion/" },
];
// Bugs' `ai.penchant` sources, as race/bugs.js declares them.
const BUGS_PENCHANT_SOURCES = [
  { dir: "/pa/ai_penchant/fabber_builds/", match: "bugs/" },
  { dir: "/pa/ai_penchant/factory_builds/", match: "bugs/" },
  { dir: "/pa/ai_penchant/fabber_builds/", match: "penchants/bugs/" },
  { dir: "/pa/ai_penchant/factory_builds/", match: "penchants/bugs/" },
  { dir: "/pa/ai_penchant/platoon_builds/", match: "bugs/" },
  { dir: "/pa/ai_penchant/platoon_builds/", match: "penchants/bugs/" },
];
// Exiles' `ai.penchant` sources, as race/exiles.js declares them.
const EXILES_PENCHANT_SOURCES = [
  { dir: "/pa/ai_penchant/fabber_builds/", match: "exiles/" },
  { dir: "/pa/ai_penchant/factory_builds/", match: "exiles/" },
  { dir: "/pa/ai_penchant/fabber_builds/", match: "penchants/exiles/" },
  { dir: "/pa/ai_penchant/factory_builds/", match: "penchants/exiles/" },
];
const SHARED = "pa/ai/platoon_templates/fixture_shared.json";

function writeJson(root, rel, json) {
  const file = path.join(root, rel);
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, JSON.stringify(json));
}

function templates(...names) {
  return JSON.stringify({
    platoon_templates: Object.fromEntries(names.map((name) => [name, {}])),
  });
}

function modinfo(priority) {
  return JSON.stringify(priority === undefined ? {} : { priority });
}

// Bugs' descriptor needs its unit map, a file under each of its sources, and
// its own copies of the two vanilla-path platoon files its Penchant layer
// takes. The map resolves every key GWO's Bugs Penchant files name, and the
// templates file defines every template they name. A file given as undefined
// is left out.
function bugsZip(userData, files) {
  const keys = [...penchantKeys(BUGS_PENCHANT_SOURCES)];
  const platoons = (name) =>
    JSON.stringify({ build_list: [{ name, to_build: "BugsFixtureOrbital" }] });
  const entries = Object.assign(
    {
      "pa/ai/unit_maps/bugs.json": JSON.stringify({
        unit_map: Object.fromEntries(keys.map((key) => [key, {}])),
      }),
      "pa/ai/fabber_builds/bugs/fixture.json": JSON.stringify({
        build_list: [],
      }),
      "pa/ai/factory_builds/bugs/fixture.json": JSON.stringify({
        build_list: [],
      }),
      "pa/ai/platoon_builds/bugs/fixture.json": JSON.stringify({
        build_list: [],
      }),
      "pa/ai/platoon_templates/bugs.json": bugsTemplates(() => true),
      "pa/ai/platoon_builds/platoon_orbital_builds.json":
        platoons("Bugs' orbital"),
      "pa/ai/platoon_builds/platoon_misc_builds.json":
        platoons("Bugs' unit cannon"),
    },
    files
  );
  writeZip(
    path.join(userData, "download", BUGS_MOD + ".zip"),
    Object.fromEntries(
      Object.entries(entries).filter(([, content]) => content !== undefined)
    )
  );
}

function runScript({ media, userData }) {
  return spawnSync(process.execPath, [SCRIPT], {
    encoding: "utf8",
    env: Object.assign({}, process.env, {
      PA_MEDIA: media,
      PA_USER_DATA: userData,
    }),
  });
}

// The build lists of GWO's own Penchant files for a race, by path.
function penchantBuilds(sources) {
  const builds = [];
  for (const file of walkFiles(PENCHANT_DIR, (name) =>
    name.endsWith(".json")
  )) {
    const rel = path.relative(PENCHANT_DIR, file).split(path.sep).join("/");
    if (claims(sources, rel)) {
      const json = JSON.parse(fs.readFileSync(file, "utf8"));
      builds.push({ rel, list: json.build_list || [] });
    }
  }
  return builds;
}

// Every key GWO's own Penchant files for a race name, for a race map that
// resolves them all. A platoon build names a template, not a unit.
function penchantKeys(sources) {
  const keys = new Set();
  for (const { rel, list } of penchantBuilds(sources)) {
    if (rel.startsWith("platoon_builds/")) {
      continue;
    }
    for (const entry of list) {
      (entry.builders || []).forEach((key) => keys.add(key));
      if (entry.to_build !== undefined) {
        keys.add(entry.to_build);
      }
    }
  }
  return keys;
}

// A Bugs templates file: the fixture's orbital template, and each template
// GWO's Bugs Penchant platoon builds name that `keep` accepts.
function bugsTemplates(keep) {
  const names = new Set(["BugsFixtureOrbital"]);
  for (const { rel, list } of penchantBuilds(BUGS_PENCHANT_SOURCES)) {
    if (rel.startsWith("platoon_builds/")) {
      list.forEach((entry) => names.add(entry.to_build));
    }
  }
  return templates(...[...names].filter(keep));
}

// Legion's descriptor needs its unit map and a file under each titans source.
// The fabber defense file shares its path with one GWO ships.
function legionZip(userData, extraKeys, files) {
  const keys = [...penchantKeys(LEGION_PENCHANT_SOURCES)].concat(
    extraKeys || []
  );
  writeZip(
    path.join(userData, "download", LEGION_MOD + ".zip"),
    Object.assign(
      {
        "pa/ai/unit_maps/legion.json": JSON.stringify({
          unit_map: Object.fromEntries(keys.map((key) => [key, {}])),
        }),
        "pa/ai/fabber_builds/legion_fabber_defense_builds.json": JSON.stringify(
          {
            build_list: [{ name: "Shadowed", builders: ["Unresolved"] }],
          }
        ),
        "pa/ai/fabber_builds/legion_fixture.json": JSON.stringify({
          build_list: [],
        }),
        "pa/ai/factory_builds/legion_fixture.json": JSON.stringify({
          build_list: [
            {
              name: "Fixture",
              to_build: "LegionFixtureUnit",
              builders: ["LegionFixtureFactory"],
            },
          ],
        }),
        "pa/ai/platoon_builds/legion_fixture.json": JSON.stringify({
          build_list: [{ to_build: "LegionFixturePlatoon" }],
        }),
        "pa/ai/platoon_templates/legion_fixture.json": templates(
          "LegionFixturePlatoon"
        ),
      },
      files
    )
  );
}

function buildFixture(dir, exilesFiles) {
  const media = path.join(dir, "media");
  const userData = path.join(dir, "user_data");
  const base = path.join(media, "pa");
  writeJson(base, "ai/unit_maps/ai_unit_map.json", { unit_map: {} });
  writeJson(base, "ai/unit_maps/ai_unit_map_x1.json", { unit_map: {} });
  writeJson(base, "ai/fabber_builds/fixture_fabber.json", { build_list: [] });
  fs.mkdirSync(path.join(media, "pa_ex1"), { recursive: true });

  const exilesKeys = [...penchantKeys(EXILES_PENCHANT_SOURCES)];
  writeZip(path.join(userData, "download", RACE_MOD + ".zip"), {
    ...exilesFiles,
    "pa/ai/unit_maps/exiles.json": JSON.stringify({
      unit_map: Object.fromEntries(exilesKeys.map((key) => [key, {}])),
    }),
    "pa/ai/fabber_builds/exiles/fixture.json": JSON.stringify({
      build_list: [],
    }),
    "pa/ai/factory_builds/exiles/fixture.json": JSON.stringify({
      build_list: [],
    }),
    "pa/ai/platoon_builds/exiles/fixture.json": JSON.stringify({
      build_list: [{ to_build: "FixturePlatoon" }],
    }),
    "pa/ai/platoon_templates/exiles/fixture.json": JSON.stringify({
      platoon_templates: { FixturePlatoon: {} },
    }),
  });
  return { media, userData };
}

describe("validate-race-trees.js", () => {
  let dir;
  let run;

  before(() => {
    dir = fs.mkdtempSync(path.join(os.tmpdir(), "gwo-race-trees-"));
    run = runScript(buildFixture(dir));
  });

  after(() => {
    fs.rmSync(dir, { recursive: true, force: true });
  });

  it("runs every check over a fixture install and passes", () => {
    assert.equal(run.status, 0, run.stderr + run.stdout);
    for (const line of [
      /^exiles: \d+ files match the manual merge exactly$/m,
      /^mla: \d+ files match the manual merge exactly$/m,
      /^exiles: no other layer's files among \d+ with every mod mounted$/m,
      /^exiles: all [1-9]\d* platoon builds find their template$/m,
      /^exiles: descriptor matches the files on disk$/m,
    ]) {
      assert.match(run.stdout, line);
    }
  });

  it("explains the empty unit list once instead of warning per run", () => {
    assert.doesNotMatch(
      run.stderr + run.stdout,
      /gwoRaces: no \S+ unit in the unit list read/
    );
    const banner = run.stdout.match(
      /^Running without capability cells: the unit list is deliberately empty$/gm
    );
    assert.equal((banner || []).length, 1, run.stdout);
  });

  it("reads no race but the fixture's", () => {
    assert.doesNotMatch(run.stdout, /^(legion|bugs)( \(Penchant\))?:/m);
  });

  it("checks the scoped MLA Penchant tree", () => {
    for (const line of [
      /^mla \(Penchant\): \d+ files match the manual merge exactly$/m,
      /^mla \(Penchant\): no other layer's files among \d+ with every mod mounted$/m,
      /^mla \(Penchant\): all [1-9]\d* platoon builds find their template$/m,
    ]) {
      assert.match(run.stdout, line);
    }
  });
});

describe("validate-race-trees.js with a race's Penchant layer", () => {
  let dir;

  before(() => {
    dir = fs.mkdtempSync(path.join(os.tmpdir(), "gwo-race-trees-penchant-"));
  });

  after(() => {
    fs.rmSync(dir, { recursive: true, force: true });
  });

  it("checks the race's Penchant tree, its own files under GWO's", () => {
    // The shadowed defense file names a key no map has: only GWO's copy at
    // the same path may reach the tree.
    const fixture = buildFixture(path.join(dir, "pass"));
    legionZip(fixture.userData, ["LegionFixtureUnit", "LegionFixtureFactory"]);
    const run = runScript(fixture);

    assert.equal(run.status, 0, run.stderr + run.stdout);
    for (const line of [
      /^legion \(Penchant\): \d+ files match the manual merge exactly$/m,
      /^legion \(Penchant\): all [1-9]\d* unit map keys resolve$/m,
      /^legion \(Penchant\): no other layer's files among \d+ with every mod mounted$/m,
      /^legion \(Penchant\): all [1-9]\d* platoon builds find their template$/m,
      /^legion \(Penchant\): descriptor matches the files on disk$/m,
    ]) {
      assert.match(run.stdout, line);
    }
  });

  it("fails on a key no map the army reads defines", () => {
    const fixture = buildFixture(path.join(dir, "fail"));
    legionZip(fixture.userData, ["LegionFixtureFactory"]);
    const run = runScript(fixture);

    assert.equal(run.status, 1, run.stdout);
    assert.match(
      run.stderr,
      /^legion \(Penchant\): keys no unit map the army reads defines$/m
    );
    assert.match(
      run.stderr,
      /^ {2}factory_builds\/legion_fixture\.json "Fixture" names LegionFixtureUnit$/m
    );
  });
});

describe("validate-race-trees.js with Bugs' Penchant layer", () => {
  let dir;

  before(() => {
    dir = fs.mkdtempSync(path.join(os.tmpdir(), "gwo-race-trees-bugs-"));
  });

  after(() => {
    fs.rmSync(dir, { recursive: true, force: true });
  });

  // An add-on's build file in Bugs' folder, naming a key no map the army
  // reads defines.
  const ADDON_FILE = {
    "pa/ai/fabber_builds/bugs/fixture_2wa.json": JSON.stringify({
      build_list: [{ name: "Add-on", builders: ["AddonOnly"] }],
    }),
  };

  it("takes Bugs' own vanilla-path copies and leaves the add-on's file out", () => {
    const fixture = buildFixture(path.join(dir, "pass"));
    bugsZip(fixture.userData, ADDON_FILE);
    const run = runScript(fixture);

    assert.equal(run.status, 0, run.stderr + run.stdout);
    for (const line of [
      /^bugs \(Penchant\): \d+ files match the manual merge exactly$/m,
      /^bugs \(Penchant\): all [1-9]\d* unit map keys resolve$/m,
      /^bugs \(Penchant\): all [1-9]\d* platoon builds find their template$/m,
      /^bugs \(Penchant\): descriptor matches the files on disk$/m,
    ]) {
      assert.match(run.stdout, line);
    }
  });

  const MISC = "pa/ai/platoon_builds/platoon_misc_builds.json";
  const staleLive =
    /^ {2}live file the race's mods do not ship: ai\/platoon_builds\/platoon_misc_builds\.json$/m;

  // A Bugs zip without these stands for a race mod that does not ship them.
  const LAND_ATTACK = /^Bugs_Land_Attack_/;
  const withoutLandAttack = {
    "pa/ai/platoon_templates/bugs.json": bugsTemplates(
      (name) => !LAND_ATTACK.test(name)
    ),
  };

  it("fails on a template no mounted mod defines", () => {
    const fixture = buildFixture(path.join(dir, "missing"));
    bugsZip(fixture.userData, withoutLandAttack);
    const run = runScript(fixture);

    assert.equal(run.status, 1, run.stdout);
    assert.match(
      run.stderr,
      /^bugs \(Penchant\): platoon templates missing from the tree$/m
    );
    assert.match(
      run.stderr,
      /^ {2}platoon_builds\/bugs\/platoon_land_builds\.json names Bugs_Land_Attack_Small$/m
    );
  });

  // AI Bugfixes' copy of a file the live list names wins the path, as its
  // copy of Bugs' orbital builds does.
  it("takes the templates AI Bugfixes ships, and leaves it out of the descriptor check", () => {
    const fixture = buildFixture(path.join(dir, "ai-bugfixes"));
    bugsZip(fixture.userData, withoutLandAttack);
    writeZip(
      path.join(fixture.userData, "download", AI_BUGFIXES_MOD + ".zip"),
      {
        "modinfo.json": modinfo(95),
        "pa/ai/platoon_templates/bugs.json": bugsTemplates(() => true),
        [MISC]: JSON.stringify({
          build_list: [{ name: "Fixed", to_build: "BugsFixtureOrbital" }],
        }),
      }
    );
    const run = runScript(fixture);

    assert.equal(run.status, 0, run.stderr + run.stdout);
    assert.match(
      run.stdout,
      /^bugs \(Penchant\): all [1-9]\d* platoon builds find their template$/m
    );
    assert.match(
      run.stdout,
      /^bugs \(Penchant\): descriptor matches the files on disk$/m
    );
  });

  it("fails when no server mod ships a file the descriptor's live list names", () => {
    const fixture = buildFixture(path.join(dir, "stale"));
    bugsZip(fixture.userData, { [MISC]: undefined });
    const run = runScript(fixture);

    assert.equal(run.status, 1, run.stdout);
    assert.match(run.stderr, /^bugs \(Penchant\): stale descriptor$/m);
    assert.match(run.stderr, staleLive);
  });

  it("fails when only another race's mod ships a file the live list names", () => {
    const fixture = buildFixture(path.join(dir, "other"), {
      [MISC]: JSON.stringify({ build_list: [] }),
    });
    bugsZip(fixture.userData, { [MISC]: undefined });
    const run = runScript(fixture);

    assert.equal(run.status, 1, run.stdout);
    assert.match(run.stderr, staleLive);
  });
});

describe("validate-race-trees.js with two race mods sharing a path", () => {
  let dir;

  before(() => {
    dir = fs.mkdtempSync(path.join(os.tmpdir(), "gwo-race-trees-shared-"));
  });

  after(() => {
    fs.rmSync(dir, { recursive: true, force: true });
  });

  it("gives the path to the mod first in mount order", () => {
    // Bugs comes before Exiles in the registry, so only its lower priority
    // number can give it the shared copy. The build naming it is at a vanilla
    // path, which every Titans tree takes and no Penchant tree reads.
    const fixture = buildFixture(path.join(dir, "order"), {
      "modinfo.json": modinfo(100),
      [SHARED]: templates("ExilesShared"),
    });
    bugsZip(fixture.userData, {
      "modinfo.json": modinfo(90),
      [SHARED]: templates("BugsShared"),
      "pa/ai/platoon_builds/fixture_shared_builds.json": JSON.stringify({
        build_list: [{ to_build: "BugsShared" }],
      }),
    });
    const run = runScript(fixture);

    assert.equal(run.status, 0, run.stderr + run.stdout);
    assert.match(run.stdout, /^bugs: all [1-9]\d* platoon builds find/m);
    assert.match(
      run.stdout,
      /^server mods: none at one priority ship different copies/m
    );
    assert.doesNotMatch(run.stderr, /^warning:/m);
  });

  it("warns when mods at one priority ship different copies", () => {
    // Bugs has no priority, so Community Mods gives it Exiles' 100.
    const same = "pa/ai/platoon_templates/fixture_same.json";
    const fixture = buildFixture(path.join(dir, "tie"), {
      "modinfo.json": modinfo(100),
      [SHARED]: templates("ExilesShared"),
      [same]: templates("Same"),
    });
    bugsZip(fixture.userData, {
      "modinfo.json": modinfo(),
      [SHARED]: templates("BugsShared"),
      [same]: JSON.stringify(JSON.parse(templates("Same")), null, 2),
    });
    const run = runScript(fixture);

    assert.equal(run.status, 0, run.stderr + run.stdout);
    const warnings = run.stderr.match(/^warning:.*$/gm) || [];
    assert.deepEqual(warnings, [
      "warning: ai/platoon_templates/fixture_shared.json differs between " +
        BUGS_MOD +
        " and " +
        RACE_MOD +
        " at priority 100: each player's install order picks the copy",
    ]);
  });
});
