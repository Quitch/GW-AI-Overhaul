"use strict";

// icon_atlas/unit_tech.js, run as the icon atlas page runs it, and
// live_game/unit_tech.js, which undoes its names for the interface.

const { describe, it, beforeEach, afterEach } = require("node:test");
const assert = require("node:assert/strict");
const { MOD_ROOT, loadCouiModule } = require("../scripts/lib/amd-loader.js");
const { createGlobalStubs } = require("../scripts/lib/global-stubs.js");
const { runSceneScript } = require("../scripts/lib/scene-script.js");

const { ICON_SUFFIX } = loadCouiModule(MOD_ROOT + "/shared/unit_tech.js");
const tech = (name) => name + ICON_SUFFIX;

const stubs = createGlobalStubs();
afterEach(() => stubs.restoreGlobals());

describe("the icon atlas", () => {
  let icons;

  beforeEach(() => {
    icons = ["blip", "commander", "tank", "commander"];
    const subscribers = [];
    const strategicIcons = () => icons;
    strategicIcons.subscribe = (run) => subscribers.push(run);
    strategicIcons.valueHasMutated = () =>
      subscribers.forEach((run) => run(icons));
    stubs.setGlobal("model", {
      strategicIcons,
      strategicIconSource: (name) => "icon_si_" + name + ".png",
    });
    stubs.setGlobal("$", () => ({ wrap: () => {} }));
    stubs.setGlobal("loadHtml", () => "");
    runSceneScript(MOD_ROOT + "/icon_atlas/unit_tech.js");
  });

  it("adds a marked copy of each icon after the stock ones", () => {
    assert.deepEqual(icons, [
      "blip",
      "commander",
      "tank",
      "commander",
      tech("blip"),
      tech("commander"),
      tech("tank"),
    ]);
  });

  it("adds one for an icon that another mod adds later", () => {
    icons.push("l_tank", "l_bot");
    model.strategicIcons.valueHasMutated();
    assert.deepEqual(icons.slice(-4), [
      "l_tank",
      "l_bot",
      tech("l_tank"),
      tech("l_bot"),
    ]);
  });

  it("draws a marked copy from the icon's own image", () => {
    assert.equal(model.strategicIconSource(tech("tank")), "icon_si_tank.png");
    assert.equal(model.strategicIconSource("tank"), "icon_si_tank.png");
    assert.equal(model.gwoIsTechIcon(tech("tank")), true);
    assert.equal(model.gwoIsTechIcon("tank"), false);
  });
});

describe("the battle's unit data", () => {
  it("names the unmarked icon, whose image exists", () => {
    let received;
    stubs.setGlobal("handlers", {
      unit_specs: (payload) => {
        received = payload;
      },
    });
    runSceneScript(MOD_ROOT + "/live_game/unit_tech.js");
    handlers.unit_specs({
      message_type: "unit_specs",
      "tank.json.player": { sicon_override: tech("tank") },
      "bot.json.player": { sicon_override: "robot" },
      "ship.json.player": { max_health: 5 },
    });
    assert.deepEqual(received, {
      message_type: "unit_specs",
      "tank.json.player": { sicon_override: "tank" },
      "bot.json.player": { sicon_override: "robot" },
      "ship.json.player": { max_health: 5 },
    });
  });
});
