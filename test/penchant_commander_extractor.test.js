"use strict";

const { describe, it } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { REPO_ROOT } = require("../scripts/lib/amd-loader.js");

const BUILDS = path.join(
  REPO_ROOT,
  "pa/ai_penchant/fabber_builds/commander_economy_builds.json"
);

// TITANS AI fix 18: shadowing.md, "TITANS AI fixes belong to AI Bugfixes".
describe("Penchant Commander Advanced Metal Extractor build", () => {
  it("starts none while the base is threatened", () => {
    const builds = JSON.parse(
      fs.readFileSync(BUILDS, "utf8")
    ).build_list.filter((build) => build.to_build === "AdvancedMetalExtractor");
    assert.equal(builds.length, 1);
    assert.equal(builds[0].build_conditions.length, 2);

    for (const group of builds[0].build_conditions) {
      assert.ok(
        group.some(
          (test) =>
            test.test_type === "BaseThreatened" && test.boolean === false
        )
      );
    }
  });
});
