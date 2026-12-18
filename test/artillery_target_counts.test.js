"use strict";

// Artillery cannot fire at the orbital layer and the tactical missile launcher
// can, so only the artillery counts leave out structures in orbit (#790).

const { describe, it } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { loadCouiModule, REPO_ROOT } = require("../scripts/lib/amd-loader.js");
const { walkFiles } = require("../scripts/lib/walk.js");
const fixture = require("./fixtures/unit_types.json");

const buildTypes = loadCouiModule(
  "coui://ui/mods/com.pa.quitch.gwaioverhaul/shared/build_types.js"
);

const ARTILLERY = ["BasicArtillery", "MiniUnitCannon", "LongRangeArtillery"];
const TACTICAL_MISSILES = ["TML"];
const TREES = ["ai", "ai_penchant"];
const allUnits = Object.assign({}, fixture.stock.units, fixture.units);
const tagsOf = (unit) =>
  allUnits[unit].map((type) => type.replace("UNITTYPE_", ""));
const inOrbit = Object.keys(allUnits).filter((unit) =>
  buildTypes.matches("Structure & (Orbital - Land)", tagsOf(unit))
);
const countedInOrbit = (count) =>
  inOrbit.filter((unit) => buildTypes.matches(count.expression, tagsOf(unit)));

function enemyStructureCounts(file, toBuild) {
  const json = JSON.parse(fs.readFileSync(file, "utf8"));
  const counts = [];
  for (const build of json.build_list || []) {
    if (!toBuild.includes(build.to_build)) {
      continue;
    }
    for (const group of build.build_conditions || []) {
      for (const test of group) {
        if (
          test.test_type === "UnitCountAroundBase" &&
          test.string0 === "Enemy"
        ) {
          counts.push({ name: build.name, expression: test.unit_type_string0 });
        }
      }
    }
  }
  return counts;
}

function countsIn(tree, toBuild) {
  const files = walkFiles(
    path.join(REPO_ROOT, "pa", tree, "fabber_builds"),
    (name) => name.endsWith(".json")
  );
  return files.flatMap((file) =>
    enemyStructureCounts(file, toBuild).map((count) =>
      Object.assign(
        { file: path.relative(REPO_ROOT, file).split(path.sep).join("/") },
        count
      )
    )
  );
}

describe("artillery target counts", () => {
  it("has structures in orbit to test against", () => {
    assert.ok(inOrbit.length > 0);
  });

  for (const tree of TREES) {
    const counts = countsIn(tree, ARTILLERY);

    it("finds the counts in pa/" + tree, () => {
      assert.ok(counts.length > 0);
    });

    for (const count of counts) {
      it(
        count.file + ", " + count.name + ": counts no structure in orbit",
        () => {
          assert.deepEqual(countedInOrbit(count), []);
        }
      );
    }
  }
});

describe("tactical missile target counts", () => {
  const counts = TREES.flatMap((tree) => countsIn(tree, TACTICAL_MISSILES));

  it("finds the counts", () => {
    assert.ok(counts.length > 0);
  });

  for (const count of counts) {
    it(
      count.file + ", " + count.name + ": counts every structure in orbit",
      () => {
        assert.deepEqual(countedInOrbit(count), inOrbit);
      }
    );
  }
});
