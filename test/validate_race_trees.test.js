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

const SCRIPT = path.join(__dirname, "..", "scripts", "validate-race-trees.js");
const RACE_MOD = "com.pa.nik.exiles";
const BUGS_MOD = "com.pa.ferretmaster.bugs";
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

// Bugs' descriptor needs its unit map and a file under each of its sources.
function bugsZip(userData, files) {
  writeZip(
    path.join(userData, "download", BUGS_MOD + ".zip"),
    Object.assign(
      {
        "pa/ai/unit_maps/bugs.json": JSON.stringify({ unit_map: {} }),
        "pa/ai/fabber_builds/bugs/fixture.json": JSON.stringify({
          build_list: [],
        }),
        "pa/ai/factory_builds/bugs/fixture.json": JSON.stringify({
          build_list: [],
        }),
        "pa/ai/platoon_builds/bugs/fixture.json": JSON.stringify({
          build_list: [],
        }),
        "pa/ai/platoon_templates/bugs.json": templates(),
      },
      files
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

function buildFixture(dir, exilesFiles) {
  const media = path.join(dir, "media");
  const userData = path.join(dir, "user_data");
  const base = path.join(media, "pa");
  writeJson(base, "ai/unit_maps/ai_unit_map.json", { unit_map: {} });
  writeJson(base, "ai/unit_maps/ai_unit_map_x1.json", { unit_map: {} });
  writeJson(base, "ai/fabber_builds/fixture_fabber.json", { build_list: [] });
  fs.mkdirSync(path.join(media, "pa_ex1"), { recursive: true });

  writeZip(path.join(userData, "download", RACE_MOD + ".zip"), {
    ...exilesFiles,
    "pa/ai/unit_maps/exiles.json": JSON.stringify({ unit_map: {} }),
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
    assert.doesNotMatch(run.stdout, /^(legion|bugs):/m);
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
    // number can give it the shared copy.
    const fixture = buildFixture(path.join(dir, "order"), {
      "modinfo.json": modinfo(100),
      [SHARED]: templates("ExilesShared"),
    });
    bugsZip(fixture.userData, {
      "modinfo.json": modinfo(90),
      [SHARED]: templates("BugsShared"),
      "pa/ai/platoon_builds/bugs/fixture.json": JSON.stringify({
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
