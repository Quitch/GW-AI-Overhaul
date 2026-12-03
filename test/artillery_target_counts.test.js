"use strict";

// The artillery and tactical missile builds count enemy structures near the
// base to decide whether there is anything to fire at. A structure in orbit is
// out of reach, and an expression that matches one moving in orbit makes the
// search a column up to orbit (#790).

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

const ARTILLERY = [
  "BasicArtillery",
  "MiniUnitCannon",
  "LongRangeArtillery",
  "TML",
];
const allUnits = Object.assign({}, fixture.stock.units, fixture.units);
const tagsOf = (unit) =>
  allUnits[unit].map((type) => type.replace("UNITTYPE_", ""));
const inOrbit = Object.keys(allUnits).filter((unit) =>
  buildTypes.matches("Structure & (Orbital - Land)", tagsOf(unit))
);

function enemyStructureCounts(file) {
  const json = JSON.parse(fs.readFileSync(file, "utf8"));
  const counts = [];
  for (const build of json.build_list || []) {
    if (!ARTILLERY.includes(build.to_build)) {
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

describe("artillery target counts", () => {
  it("has structures in orbit to test against", () => {
    assert.ok(inOrbit.length > 0);
  });

  for (const tree of ["ai", "ai_penchant"]) {
    const files = walkFiles(
      path.join(REPO_ROOT, "pa", tree, "fabber_builds"),
      (name) => name.endsWith(".json")
    );
    const counts = files.flatMap((file) =>
      enemyStructureCounts(file).map((count) =>
        Object.assign(
          { file: path.relative(REPO_ROOT, file).split(path.sep).join("/") },
          count
        )
      )
    );

    it("finds the counts in pa/" + tree, () => {
      assert.ok(counts.length > 0);
    });

    for (const count of counts) {
      it(
        count.file + ", " + count.name + ": counts no structure in orbit",
        () => {
          const counted = inOrbit.filter((unit) =>
            buildTypes.matches(count.expression, tagsOf(unit))
          );
          assert.deepEqual(counted, []);
        }
      );
    }
  }
});
