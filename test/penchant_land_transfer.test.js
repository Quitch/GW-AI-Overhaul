"use strict";

const { describe, it } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { REPO_ROOT } = require("../scripts/lib/amd-loader.js");
const { walkFiles } = require("../scripts/lib/walk.js");

const ROOT = path.join(REPO_ROOT, "pa", "ai_penchant", "platoon_builds");

function landTransferBuilds() {
  return walkFiles(ROOT, (name) => name.endsWith(".json")).flatMap((file) =>
    (JSON.parse(fs.readFileSync(file, "utf8")).build_list || []).filter(
      (build) => build.task_type === "TeleportLandToPlanet"
    )
  );
}

describe("Penchant land transfer builds", () => {
  const builds = landTransferBuilds();

  it("finds the two Penchant and two No Percentage builds", () => {
    assert.equal(builds.length, 4);
  });

  for (const build of builds) {
    it(build.name + ": needs a teleporter on a planet that asks", () => {
      for (const group of build.build_conditions) {
        for (const test of [
          "OtherPlanetNeedsLandUnitAssistance",
          "OtherPlanetCanReceiveLandUnitAssistance",
          "CanProvideLandUnitAssistance",
        ]) {
          assert.ok(
            group.some((c) => c.test_type === test && c.boolean === true),
            test
          );
        }
      }
    });
  }
});
