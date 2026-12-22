"use strict";

// live_game_hover/unit_tech.js, run as the hover panel runs it: the line for
// the unit the engine reports under the mouse.

const { describe, it, beforeEach, afterEach } = require("node:test");
const assert = require("node:assert/strict");
const { MOD_ROOT, loadCouiModule } = require("../scripts/lib/amd-loader.js");
const { createGlobalStubs } = require("../scripts/lib/global-stubs.js");
const { runSceneScript } = require("../scripts/lib/scene-script.js");

const ANT = "/pa/units/land/tank_light_laser/tank_light_laser.json";
const DOX = "/pa/units/land/assault_bot/assault_bot.json";

const unitTech = loadCouiModule(MOD_ROOT + "/shared/unit_tech.js");

const stubs = createGlobalStubs();
let panel;

// Holds each file read until the test answers it.
beforeEach(() => {
  panel = { reads: [], stock: [], line: undefined };
  const observable = (value) => {
    panel.line = value;
    return (next) => {
      panel.line = next;
    };
  };
  const $ = () => ({ prepend: () => {} });
  $.getJSON = (url) => ({
    then: (done) => panel.reads.push({ url, done }),
  });
  stubs.setGlobal("$", $);
  stubs.setGlobal("ko", { observable });
  stubs.setGlobal("model", {});
  stubs.setGlobal("loadHtml", () => "");
  stubs.setGlobal("loc", (key) => key.replace("!LOC:", ""));
  stubs.setGlobal("handlers", {
    hover: (payload) => panel.stock.push(payload),
  });
  stubs.setGlobal("requireGW", (ids, ready) => ready(unitTech));
  runSceneScript(MOD_ROOT + "/live_game_hover/unit_tech.js");
});

afterEach(() => stubs.restoreGlobals());

describe("the hover panel's tech line", () => {
  it("shows once the army's file has loaded, and reads the file once", () => {
    handlers.hover({ spec_id: ANT + ".player" });
    assert.equal(panel.line, "");
    assert.deepEqual(
      panel.reads.map((read) => read.url),
      ["coui://pa/gwo/unit_tech.json.player"]
    );
    panel.reads[0].done({ [ANT]: { health: 50 } });
    assert.equal(panel.line, "Tech: Health\u00a0+50%");

    handlers.hover({ spec_id: DOX + ".player" });
    assert.equal(panel.line, "");
    handlers.hover({ spec_id: ANT + ".player" });
    assert.equal(panel.line, "Tech: Health\u00a0+50%");
    assert.equal(panel.reads.length, 1);
  });

  it("reads each army's own file", () => {
    handlers.hover({ spec_id: ANT + ".player" });
    handlers.hover({ spec_id: ANT + ".ai0" });
    panel.reads[0].done({ [ANT]: { health: 50 } });
    assert.equal(panel.line, "");
    panel.reads[1].done({ [ANT]: { speed: 20 } });
    assert.equal(panel.line, "Tech: Speed\u00a0+20%");
  });

  it("clears when the mouse leaves, and for a blip or a feature", () => {
    handlers.hover({ spec_id: ANT + ".player" });
    panel.reads[0].done({ [ANT]: { health: 50 } });
    for (const payload of [
      {},
      undefined,
      { spec_id: ANT + ".player", blip: true },
      { spec_id: ANT + ".player", is_feature: true },
    ]) {
      handlers.hover({ spec_id: ANT + ".player" });
      assert.notEqual(panel.line, "");
      handlers.hover(payload);
      assert.equal(panel.line, "");
    }
  });

  it("reads nothing outside Galactic War, where a spec id has no tag", () => {
    handlers.hover({ spec_id: ANT });
    assert.equal(panel.line, "");
    assert.deepEqual(panel.reads, []);
  });

  it("still runs the stock panel", () => {
    const payload = { spec_id: ANT };
    handlers.hover(payload);
    assert.deepEqual(panel.stock, [payload]);
  });
});
