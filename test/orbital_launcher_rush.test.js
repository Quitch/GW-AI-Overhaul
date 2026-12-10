"use strict";

const { describe, it } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { REPO_ROOT } = require("../scripts/lib/amd-loader.js");

const RUSH_ENTRIES = [
  ["pa/ai/fabber_builds/fabber_orbital_builds.json", "Orbital Launcher - Rush"],
  [
    "pa/ai/fabber_builds/fabber_orbital_additional.json",
    "Orbital Launcher - Rush - Commander",
  ],
  [
    "pa/ai_penchant/fabber_builds/fabber_orbital_builds.json",
    "Orbital Launcher - Rush",
  ],
  [
    "pa/ai_penchant/fabber_builds/fabber_orbital_additional.json",
    "Orbital Launcher - Rush - Commander",
  ],
  [
    "pa/ai_tech/fabber_builds/gwaio_start_rapid.json",
    "gwaio_start_rapid - Orbital Launcher - Rush",
  ],
];

// shadowing.md, item 16.
describe("Orbital Launcher rush fabber counts", () => {
  for (const [relativePath, name] of RUSH_ENTRIES) {
    it(`${relativePath} leaves orbital fabbers out of every group`, () => {
      const file = JSON.parse(
        fs.readFileSync(path.join(REPO_ROOT, relativePath), "utf8")
      );
      const entries = file.build_list.filter((entry) => entry.name === name);
      assert.equal(entries.length, 1);

      const counts = entries[0].build_conditions.map((group) =>
        group
          .filter((test) => /^Fabber\b/.test(test.unit_type_string0 || ""))
          .map((test) => test.unit_type_string0)
      );
      assert.deepEqual(counts, [
        ["Fabber - Orbital"],
        ["Fabber - Orbital"],
        ["Fabber - Orbital"],
      ]);
    });
  }
});
