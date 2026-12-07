"use strict";

// scripts/lib/penchant-factions.js and scripts/sync-penchant-factions.js:
// Penchant AI's files for a race, copied into pa/ai_penchant/ without the
// PenchantAI gates. See testing.md and races.md, "Race trees".

const { describe, it, before, after } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const { spawnSync } = require("node:child_process");
const {
  gateOf,
  transform,
  claims,
} = require("../scripts/lib/penchant-factions.js");

const SCRIPT = path.join(
  __dirname,
  "..",
  "scripts",
  "sync-penchant-factions.js"
);

const gate = (value) => ({
  test_type: "HasPersonalityTag",
  string0: "PenchantAI",
  boolean: value,
});
const other = { test_type: "UnitCount", value0: 1 };

function entry(name, toBuild, builders, groups) {
  return { name, to_build: toBuild, builders, build_conditions: groups };
}

describe("gateOf", () => {
  it("reads an entry gated alike in every group, and undefined for an ungated one", () => {
    assert.equal(
      gateOf(entry("A", "X", ["B"], [[gate(true), other], [gate(true)]])),
      true
    );
    assert.equal(gateOf(entry("A", "X", ["B"], [[gate(false)]])), false);
    assert.equal(gateOf(entry("A", "X", ["B"], [[other]])), undefined);
    assert.equal(gateOf({ name: "No conditions" }), undefined);
  });

  it("stops on a gate Penchant AI does not write", () => {
    assert.throws(
      () => gateOf(entry("Part", "X", ["B"], [[gate(true)], [other]])),
      /"Part" is not gated alike in every group/
    );
    assert.throws(
      () => gateOf(entry("Mixed", "X", ["B"], [[gate(true)], [gate(false)]])),
      /"Mixed" is not gated alike/
    );
    assert.throws(
      () => gateOf(entry("Twice", "X", ["B"], [[gate(true), gate(true)]])),
      /"Twice" tests PenchantAI twice in a group/
    );
  });
});

describe("transform", () => {
  const FACTION = "legion_factory_air_builds.json";
  const TWINS = "penchants/legion/suppressors.json";

  it("puts each twin in its gated-off entry's place, under that entry's name, and drops the gates", () => {
    const out = transform({
      [FACTION]: {
        build_list: [
          entry("First", "Plain", ["F"], [[other]]),
          entry("Legion AA", "AA", ["F"], [[gate(false), other]]),
          entry("Last", "Plain", ["F"], [[other]]),
        ],
      },
      [TWINS]: {
        build_list: [
          entry("Legion AA - UC", "AA", ["F"], [[gate(true), other]]),
        ],
      },
    });

    assert.deepEqual(Object.keys(out), [FACTION]);
    assert.deepEqual(
      out[FACTION].build_list.map((item) => item.name),
      ["First", "Legion AA", "Last"]
    );
    assert.deepEqual(out[FACTION].build_list[1].build_conditions, [[other]]);
  });

  it("matches a twin by what it builds and with what, not by name", () => {
    const out = transform({
      [FACTION]: {
        build_list: [
          entry("Same name", "AA", ["Other"], [[gate(false)]]),
          entry("Fabber", "AA", ["F"], [[gate(false)]]),
        ],
      },
      [TWINS]: {
        build_list: [
          entry("Twin", "AA", ["F"], [[gate(true)]]),
          entry("Same name", "AA", ["Other"], [[gate(true), other]]),
        ],
      },
    });

    assert.deepEqual(out[FACTION].build_list[0].build_conditions, [[other]]);
    assert.deepEqual(out[FACTION].build_list[1].build_conditions, [[]]);
  });

  it("drops a gated-off entry with no twin, and keeps a file with other entries or none", () => {
    const out = transform({
      "a.json": {
        build_list: [
          entry("Combat Fabber", "Fab", ["F"], [[gate(false)]]),
          entry("Kept", "X", ["F"], [[other]]),
        ],
      },
      "empty.json": { build_list: [] },
      "config.json": { name: "not a build list" },
    });

    assert.deepEqual(
      out["a.json"].build_list.map((item) => item.name),
      ["Kept"]
    );
    assert.deepEqual(out["empty.json"], { build_list: [] });
    assert.deepEqual(out["config.json"], { name: "not a build list" });
  });

  it("stops on a twin nothing gated off uses", () => {
    assert.throws(
      () =>
        transform({
          [TWINS]: {
            build_list: [entry("Orphan", "AA", ["F"], [[gate(true)]])],
          },
        }),
      /no entry gated off for "Orphan" \(penchants\/legion\/suppressors\.json\)/
    );
  });
});

describe("claims", () => {
  const sources = [
    { dir: "/pa/ai_penchant/fabber_builds/", match: "legion_" },
    { dir: "/pa/ai_penchant/factory_builds/", match: "penchants/legion/" },
    { dir: "/pa/ai_penchant/platoon_builds/" },
  ];

  it("tests a path under pa/ai_penchant/ against the race's sources", () => {
    assert.equal(claims(sources, "fabber_builds/legion_defense.json"), true);
    assert.equal(
      claims(sources, "factory_builds/penchants/legion/heavy.json"),
      true
    );
    assert.equal(claims(sources, "platoon_builds/any.json"), true);
    assert.equal(claims(sources, "factory_builds/legion_air.json"), false);
    assert.equal(
      claims(sources, "fabber_builds/penchants/artillery.json"),
      false
    );
  });
});

describe("sync-penchant-factions.js", () => {
  let dir;
  let aip;
  let out;
  const AIP_FILES = {
    "fabber_builds/legion_fabber_defense_builds.json": {
      build_list: [
        entry("Legion AA", "AA", ["F"], [[gate(false)]]),
        entry("Legion Wall", "Wall", ["F"], [[other]]),
      ],
    },
    "fabber_builds/penchants/legion/fortress.json": {
      build_list: [entry("Legion AA", "AA", ["F"], [[gate(true)]])],
    },
    "fabber_builds/fabber_land_builds.json": { build_list: [] },
  };

  const run = (...args) =>
    spawnSync(process.execPath, [SCRIPT, ...args], {
      encoding: "utf8",
      env: Object.assign({}, process.env, { GWO_PENCHANT_ROOT: out }),
    });
  const read = (rel) => fs.readFileSync(path.join(out, rel), "utf8");

  before(() => {
    dir = fs.mkdtempSync(path.join(os.tmpdir(), "gwo-penchant-sync-"));
    aip = path.join(dir, "AI-Personalities");
    out = path.join(dir, "ai_penchant");
    for (const [rel, json] of Object.entries(AIP_FILES)) {
      const file = path.join(aip, "pa", "ai", rel);
      fs.mkdirSync(path.dirname(file), { recursive: true });
      // Penchant AI's files are pretty-printed, some with a byte order mark.
      fs.writeFileSync(file, "\uFEFF" + JSON.stringify(json, null, 2));
    }
  });

  after(() => {
    fs.rmSync(dir, { recursive: true, force: true });
  });

  it("writes the race's files minified, without the gates, and nothing else", () => {
    const result = run(aip, "legion");

    assert.equal(result.status, 0, result.stderr);
    assert.match(result.stdout, /^wrote fabber_builds\/legion_fabber_/m);
    assert.deepEqual(
      JSON.parse(read("fabber_builds/legion_fabber_defense_builds.json")),
      {
        build_list: [
          entry("Legion AA", "AA", ["F"], [[]]),
          entry("Legion Wall", "Wall", ["F"], [[other]]),
        ],
      }
    );
    assert.doesNotMatch(
      read("fabber_builds/legion_fabber_defense_builds.json"),
      /\n/
    );
    assert.equal(
      fs.existsSync(path.join(out, "fabber_builds/penchants/legion")),
      false
    );
    assert.equal(
      fs.existsSync(path.join(out, "fabber_builds/fabber_land_builds.json")),
      false
    );
  });

  it("passes --check once the copy is in step", () => {
    const result = run(aip, "legion", "--check");

    assert.equal(result.status, 0, result.stderr);
    assert.match(
      result.stdout,
      /^sync-penchant-factions: 1 legion files match /m
    );
  });

  it("fails --check on a changed, missing or extra file, and a sync puts it right", () => {
    const changed = "fabber_builds/legion_fabber_defense_builds.json";
    const extra = "fabber_builds/penchants/legion/retired.json";
    fs.writeFileSync(path.join(out, changed), "{}");
    fs.mkdirSync(path.join(out, "fabber_builds/penchants/legion"), {
      recursive: true,
    });
    fs.writeFileSync(path.join(out, extra), "{}");

    const check = run(aip, "legion", "--check");
    assert.equal(check.status, 1);
    assert.match(check.stderr, /^ {2}differs: fabber_builds\/legion_fabber_/m);
    assert.match(check.stderr, /^ {2}extra: fabber_builds\/penchants\//m);

    fs.unlinkSync(path.join(out, changed));
    assert.match(
      run(aip, "legion", "--check").stderr,
      /^ {2}missing: fabber_builds\/legion_fabber_/m
    );

    const sync = run(aip, "legion");
    assert.equal(sync.status, 0, sync.stderr);
    assert.match(sync.stdout, /^removed fabber_builds\/penchants\/legion\//m);
    assert.equal(run(aip, "legion", "--check").status, 0);
  });

  it("refuses a missing argument, a race with no Penchant layer, or a checkout with none of its files", () => {
    const usage = run(aip);
    assert.equal(usage.status, 1);
    assert.match(usage.stderr, /^Usage: /m);

    const noLayer = run(aip, "bugs");
    assert.equal(noLayer.status, 1);
    assert.match(noLayer.stderr, /bugs has no ai\.penchant/);

    const empty = run(path.join(dir, "nowhere"), "legion");
    assert.equal(empty.status, 1);
    assert.match(empty.stderr, /no legion files in /);
  });
});
