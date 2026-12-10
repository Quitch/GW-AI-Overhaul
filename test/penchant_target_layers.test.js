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

const TITAN = "Land_Attack_Titan";

describe("Penchant land attack target layers", () => {
  const builds = landAttackBuilds();
  const surface = builds.filter(({ build }) => build.to_build !== TITAN);
  const titans = builds.filter(({ build }) => build.to_build === TITAN);

  it("finds 24 Land Raid and Land Attack builds and one Titan build", () => {
    assert.equal(surface.length, 24);
    assert.equal(titans.length, 1);
  });

  for (const { at, build } of surface) {
    it(at + ", " + build.name + ": targets surface layers only", () => {
      assert.deepEqual(build.target_layers, ["WL_AnySurface"]);
    });
  }

  for (const { at, build } of titans) {
    it(at + ", " + build.name + ": has no target layers, as in base", () => {
      assert.equal(build.target_layers, undefined);
    });
  }
});
