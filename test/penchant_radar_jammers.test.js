"use strict";

// An unarmed radar jammer is an escort, never a fighter or a scout.
// TITANS AI fix 20: shadowing.md, "TITANS AI fixes belong to AI Bugfixes".

const { describe, it } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { REPO_ROOT } = require("../scripts/lib/amd-loader.js");
const { walkFiles } = require("../scripts/lib/walk.js");
const buildTypes = require("../scripts/lib/build-types.js");

const ROOT = path.join(REPO_ROOT, "pa", "ai_penchant");
const COMMON = ["Mobile", "Offense", "Advanced", "RadarJammer"];
const JAMMERS = {
  Nyx: [...COMMON, "Land", "Tank", "Vehicle", "Radar"],
  Cape: [...COMMON, "Land", "Bot", "Custom6"],
  "an amphibious jammer": [...COMMON, "Land", "Bot", "Amphibious"],
  "a hover jammer": [...COMMON, "Land", "Tank", "Hover"],
  "a naval hover jammer": [...COMMON, "Naval", "WaterHover"],
};
// Naval_Attack is one row that takes every ship, unarmed ones included.
const TAKES_ALL = ["Naval Attack Platoon", "Naval_Attack"];

function jsonIn(directory) {
  return walkFiles(path.join(ROOT, directory), (name) => name.endsWith(".json"))
    .filter((file) => !file.split(path.sep).includes("tutorial"))
    .map((file) => JSON.parse(fs.readFileSync(file, "utf8")));
}

const templates = jsonIn("platoon_templates")
  .flatMap((json) => Object.entries(json.platoon_templates || {}))
  .filter(([name]) => !TAKES_ALL.includes(name));
const builds = jsonIn("platoon_builds")
  .flatMap((json) => json.build_list || [])
  .filter((build) => !TAKES_ALL.includes(build.name));
const poolCounts = builds.flatMap((build) =>
  build.build_conditions
    .flat()
    .filter((test) => test.test_type === "UnitPoolCount")
    .map((test) => [build.name, test.unit_type_string0])
);

describe("Penchant platoons and radar jammers", () => {
  it("finds the templates and the pool counts", () => {
    assert.ok(templates.length > 0);
    assert.ok(poolCounts.length > 0);
  });

  for (const [jammer, types] of Object.entries(JAMMERS)) {
    it("takes " + jammer + " only as an escort", () => {
      const taken = templates.flatMap(([name, template]) =>
        template.units
          .filter((row) => buildTypes.matches(row.unit_types, types))
          .filter((row) => row.squad !== "Defense")
          .map((row) => name + ": " + row.unit_types)
      );
      assert.deepEqual(taken, []);
    });

    it("does not count " + jammer + " towards a platoon", () => {
      const counted = poolCounts
        .filter(([, expression]) => buildTypes.matches(expression, types))
        .map(([name]) => name);
      assert.deepEqual(counted, []);
    });
  }

  it("takes a jammer as an escort in each platoon that takes scouts", () => {
    const scoutRows = templates.flatMap(([, template]) =>
      template.units
        .map((row) => row.unit_types)
        .filter((expression) => expression.includes("(Scout | Radar"))
    );
    assert.ok(scoutRows.length > 0);
    for (const expression of scoutRows) {
      assert.match(expression, /\(Scout \| Radar \| RadarJammer\)/);
    }
  });
});
