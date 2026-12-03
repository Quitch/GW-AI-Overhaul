"use strict";

// Two files in one AI tree that define the same platoon template name leave
// it to the engine which definition is used (#759). See ai-paths.md.

const { describe, it } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { REPO_ROOT } = require("../scripts/lib/amd-loader.js");
const { walkFiles } = require("../scripts/lib/walk.js");

describe("platoon template names", () => {
  for (const tree of ["ai", "ai_penchant"]) {
    it("defines each name once in GWO's pa/" + tree + " files", () => {
      const files = walkFiles(
        path.join(REPO_ROOT, "pa", tree, "platoon_templates"),
        (name) => name.endsWith(".json")
      );
      const where = {};
      for (const file of files) {
        const json = JSON.parse(fs.readFileSync(file, "utf8"));
        for (const name of Object.keys(json.platoon_templates || {})) {
          (where[name] = where[name] || []).push(
            path.relative(REPO_ROOT, file).split(path.sep).join("/")
          );
        }
      }
      const repeated = Object.keys(where).filter(
        (name) => where[name].length > 1
      );
      assert.ok(Object.keys(where).length > 0);
      assert.deepEqual(
        repeated.map((name) => name + ": " + where[name].join(", ")),
        []
      );
    });
  }
});
