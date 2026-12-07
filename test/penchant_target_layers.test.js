"use strict";

// No released PA build reads target_layers yet (#817), so a re-sync of these
// minified copies that dropped the key would show nothing in game.

const { describe, it } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { REPO_ROOT } = require("../scripts/lib/amd-loader.js");
const { walkFiles } = require("../scripts/lib/walk.js");

const ROOT = path.join(REPO_ROOT, "pa", "ai_penchant", "platoon_builds");
const LAND_ATTACK = /\bLand (Raid|Attack)\b/;

function landAttackBuilds() {
  const files = walkFiles(ROOT, (name) => name.endsWith(".json"));
  return files.flatMap((file) => {
    const json = JSON.parse(fs.readFileSync(file, "utf8"));
    const at = path.relative(REPO_ROOT, file).split(path.sep).join("/");
    return (json.build_list || [])
      .filter(
        (build) =>
          build.task_type === "LandAttack" && LAND_ATTACK.test(build.name)
      )
      .map((build) => ({ at, build }));
  });
}

describe("Penchant land attack target layers", () => {
  const builds = landAttackBuilds();

  it("finds all 25 Land Raid and Land Attack builds", () => {
    assert.equal(builds.length, 25);
  });

  for (const { at, build } of builds) {
    it(at + ", " + build.name + ": targets surface layers only", () => {
      assert.deepEqual(build.target_layers, ["WL_AnySurface"]);
    });
  }
});
