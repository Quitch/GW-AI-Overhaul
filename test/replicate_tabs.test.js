"use strict";

// live_game_build_bar/replicate_tabs.js, run as the build bar panel runs it:
// a race player's Replicate Factory and Grug move to tabs named for the race.

const { describe, it, afterEach } = require("node:test");
const assert = require("node:assert/strict");
const { createGlobalStubs } = require("../scripts/lib/global-stubs.js");
const { runSceneScript } = require("../scripts/lib/scene-script.js");

const SCRIPT =
  "coui://ui/mods/com.pa.quitch.gwaioverhaul/live_game_build_bar/replicate_tabs.js";
const FACTORY = "/pa/units/addon/factory_1/factory_1.json";
const GRUG = "/pa/units/addon/r_grug/r_grug.json";
const LEGION_RADAR = "/pa/units/land/l_radar/l_radar.json";
const LEGION_WALL = "/pa/units/land/l_land_barrier/l_land_barrier.json";
const BUGS_RADAR = "/pa/units/structure/bug_radar/bug_radar.json";
const EXILES_RADAR = "/pa/units/addon/r_radar/r_radar.json";
const EXILES_WALL = "/pa/units/land/t_wall/t_wall.json";
const RADAR = "/pa/units/land/radar/radar.json";

const stubs = createGlobalStubs();

afterEach(() => stubs.restoreGlobals());

// The grid as Replicate and the races' shared_build scripts leave it.
function grid() {
  return {
    [FACTORY]: ["grug", 0, { row: 2, column: 0 }],
    [GRUG]: ["gruglike", 0, { row: 2, column: 0 }],
    [LEGION_RADAR]: ["L_utility", 0, { row: 2, column: 2 }],
    [LEGION_WALL]: ["L_utility", 0, { row: 2, column: 0 }],
    [BUGS_RADAR]: ["bug_utility", 14, { row: 2, column: 2 }],
    [EXILES_RADAR]: ["build", 0, { row: 2, column: 2 }],
    [EXILES_WALL]: ["t_economy", 4, { row: 2, column: 0 }],
    [RADAR]: ["utility", 14, { row: 2, column: 2 }],
  };
}

function installPanel(specTag) {
  const panel = { grid: grid(), processed: [], logged: [] };
  stubs.setGlobal("model", {
    specTag,
    buildHotkeyModel: { SpecIdToGridMap: () => panel.grid },
    processUnitSpecs(payload) {
      panel.processed.push({ payload, factory: panel.grid[FACTORY] });
      return "built";
    },
  });
  stubs.setGlobal("console", {
    error: (text) => panel.logged.push(text),
  });
  runSceneScript(SCRIPT);
  return panel;
}

function payloadWithGrugBuilding(ids, tag) {
  return {
    [FACTORY + tag]: { build: [GRUG + tag] },
    [GRUG + tag]: { build: ids.map((id) => id + tag) },
  };
}

describe("the Replicate tabs", () => {
  it("names the tabs for Legion when the Grug builds Legion's structures", () => {
    const panel = installPanel(".player");
    const payload = payloadWithGrugBuilding(
      [LEGION_RADAR, LEGION_WALL],
      ".player"
    );
    assert.equal(model.processUnitSpecs(payload), "built");
    assert.deepEqual(panel.grid[FACTORY], ["L_grug", 0, { row: 2, column: 0 }]);
    assert.deepEqual(panel.grid[GRUG], [
      "L_gruglike",
      0,
      { row: 2, column: 0 },
    ]);
    assert.equal(panel.processed[0].payload, payload);
    assert.equal(panel.processed[0].factory[0], "L_grug");
    assert.deepEqual(panel.logged, []);
  });

  it("names the tabs for Bugs", () => {
    const panel = installPanel(".player");
    model.processUnitSpecs(payloadWithGrugBuilding([BUGS_RADAR], ".player"));
    assert.equal(panel.grid[FACTORY][0], "bug_grug");
    assert.equal(panel.grid[GRUG][0], "bug_gruglike");
  });

  it("names the tabs for Exiles when some of their structures sit on Replicate's tab", () => {
    const panel = installPanel(".player");
    model.processUnitSpecs(
      payloadWithGrugBuilding([EXILES_RADAR, EXILES_WALL, GRUG], ".player")
    );
    assert.equal(panel.grid[FACTORY][0], "t_grug");
    assert.equal(panel.grid[GRUG][0], "t_gruglike");
  });

  it("reads the Grug of the panel's own spec tag", () => {
    const panel = installPanel(".player2");
    model.processUnitSpecs(
      Object.assign(
        payloadWithGrugBuilding([RADAR], ".player"),
        payloadWithGrugBuilding([LEGION_RADAR], ".player2")
      )
    );
    assert.equal(panel.grid[FACTORY][0], "L_grug");
  });

  it("reads untagged specs where the panel has no spec tag", () => {
    const panel = installPanel(undefined);
    model.processUnitSpecs(payloadWithGrugBuilding([BUGS_RADAR], ""));
    assert.equal(panel.grid[FACTORY][0], "bug_grug");
  });

  it("leaves the tabs alone for an MLA player", () => {
    const panel = installPanel(".player");
    model.processUnitSpecs(payloadWithGrugBuilding([RADAR], ".player"));
    assert.deepEqual(panel.grid, grid());
  });

  it("leaves the tabs alone without a Grug", () => {
    const panel = installPanel(".player");
    model.processUnitSpecs({ [LEGION_RADAR + ".player"]: {} });
    model.processUnitSpecs(undefined);
    assert.deepEqual(panel.grid, grid());
    assert.equal(panel.processed.length, 2);
  });

  it("leaves the tabs alone when the Grug builds for two races", () => {
    const panel = installPanel(".player");
    model.processUnitSpecs(
      payloadWithGrugBuilding([LEGION_RADAR, BUGS_RADAR], ".player")
    );
    assert.deepEqual(panel.grid, grid());
  });

  it("looks up an id with no spec file as it is", () => {
    const panel = installPanel(".player");
    panel.grid["bug_unit"] = ["bug_combat", 0, { row: 0, column: 0 }];
    const payload = payloadWithGrugBuilding([LEGION_RADAR], ".player");
    payload[GRUG + ".player"].build.push("bug_unit");
    model.processUnitSpecs(payload);
    assert.equal(panel.grid[FACTORY][0], "grug");
  });

  it("leaves a tab alone that already names a race, or that Replicate does not map", () => {
    const panel = installPanel(".player");
    panel.grid[FACTORY] = ["bug_factory", 0, { row: 0, column: 0 }];
    delete panel.grid[GRUG];
    model.processUnitSpecs(payloadWithGrugBuilding([LEGION_RADAR], ".player"));
    assert.deepEqual(panel.grid[FACTORY], [
      "bug_factory",
      0,
      { row: 0, column: 0 },
    ]);
    assert.equal(panel.grid[GRUG], undefined);
  });
});
