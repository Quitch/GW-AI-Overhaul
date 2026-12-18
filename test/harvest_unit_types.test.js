"use strict";

// scripts/harvest-unit-types.js, run end to end over fixture installs: a
// stock unit that two server mods ship different copies of, and the warning
// when they share a priority. See testing.md.

const { describe, it, before, after } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const { spawnSync } = require("node:child_process");
const { shippedServerMods } = require("../scripts/lib/server-mods.js");
const { writeZip } = require("../scripts/lib/zip-write.js");

const SCRIPT = path.join(__dirname, "..", "scripts", "harvest-unit-types.js");
const MERGE_MOD = "com.pa.ferretmaster.commander-merge";
const BUGS_MOD = "com.pa.ferretmaster.bugs";
const UNIT = "/pa/units/commanders/fixture/fixture.json";
const SPEC = "units/commanders/fixture/fixture.json";

function writeJson(root, rel, json) {
  const file = path.join(root, rel);
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, JSON.stringify(json));
}

function modZip(userData, id, priority, word) {
  writeZip(path.join(userData, "download", id + ".zip"), {
    "modinfo.json": JSON.stringify(priority === undefined ? {} : { priority }),
    ["pa/" + SPEC]: JSON.stringify({
      unit_types: ["UNITTYPE_" + word],
      buildable_types: word,
    }),
  });
}

// commander-merge comes before Bugs in the registry, so only its priority can
// give it the spec.
function harvest(dir, priorities) {
  const media = path.join(dir, "media");
  const userData = path.join(dir, "user_data");
  const out = path.join(dir, "unit_types.json");
  writeJson(path.join(media, "pa"), "units/unit_list.json", { units: [UNIT] });
  writeJson(path.join(media, "pa"), SPEC, {
    unit_types: ["UNITTYPE_Stock"],
    buildable_types: "Stock",
  });
  fs.mkdirSync(path.join(media, "pa_ex1"), { recursive: true });
  modZip(userData, MERGE_MOD, priorities.merge, "Merge");
  modZip(userData, BUGS_MOD, priorities.bugs, "Bugs");
  const run = spawnSync(process.execPath, [SCRIPT], {
    encoding: "utf8",
    env: Object.assign({}, process.env, {
      PA_MEDIA: media,
      PA_USER_DATA: userData,
      GWO_HARVEST_OUT: out,
    }),
  });
  assert.equal(run.status, 0, run.stderr + run.stdout);
  return {
    fixture: JSON.parse(fs.readFileSync(out, "utf8")),
    warnings: run.stderr.match(/^warning:.*$/gm) || [],
  };
}

describe("harvest-unit-types.js", () => {
  let dir;

  before(() => {
    dir = fs.mkdtempSync(path.join(os.tmpdir(), "gwo-harvest-unit-types-"));
  });

  after(() => {
    fs.rmSync(dir, { recursive: true, force: true });
  });

  it("reads commander-merge before Bugs in the registry, as the cases need", () => {
    const mods = shippedServerMods();
    assert.ok(mods.includes(MERGE_MOD) && mods.includes(BUGS_MOD));
    assert.ok(mods.indexOf(MERGE_MOD) < mods.indexOf(BUGS_MOD));
  });

  it("gives a shared spec to the server mod first in mount order", () => {
    const { fixture, warnings } = harvest(path.join(dir, "priority"), {
      merge: 90,
      bugs: 100,
    });
    assert.deepEqual(fixture.units[UNIT], ["UNITTYPE_Merge"]);
    assert.equal(fixture.buildable[UNIT], "Merge");
    assert.deepEqual(fixture.stock.units[UNIT], ["UNITTYPE_Stock"]);
    assert.equal(fixture.stock.buildable[UNIT], "Stock");
    assert.deepEqual(warnings, []);
  });

  it("gives it to the mod later in the registry when the priorities are equal, and warns", () => {
    const { fixture, warnings } = harvest(path.join(dir, "tie"), {});
    assert.deepEqual(fixture.units[UNIT], ["UNITTYPE_Bugs"]);
    assert.equal(fixture.buildable[UNIT], "Bugs");
    assert.deepEqual(warnings, [
      "warning: " +
        SPEC +
        " differs between " +
        MERGE_MOD +
        " and " +
        BUGS_MOD +
        " at priority 100 in its unit_types and buildable_types:" +
        " each player's install order picks the copy",
    ]);
  });
});
