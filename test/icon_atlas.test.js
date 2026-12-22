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
  let loaded;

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
    stubs.setGlobal("$", (target) => ({
      wrap: () => {},
      toggleClass: (name, isOn) => {
        target.classes = isOn ? [name] : [];
      },
    }));
    stubs.setGlobal("ko", { dataFor: (image) => image.icon });
    // The canvas gives back the bytes of the image that was drawn on it.
    stubs.setGlobal("document", {
      getElementById: () => ({
        addEventListener: (type, run, captures) => {
          assert.deepEqual([type, captures], ["load", true]);
          loaded = run;
        },
      }),
      createElement: () => {
        let bytes;
        return {
          getContext: () => ({
            drawImage: (image) => {
              bytes = image.bytes;
            },
            getImageData: () => ({ data: bytes }),
          }),
        };
      },
    });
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
  });

  it("marks a copy, but not the icon itself or the copy of a blank one", () => {
    const classesOf = (icon, bytes) => {
      const parentNode = {};
      loaded({ target: { icon, bytes, parentNode } });
      return parentNode.classes;
    };
    const drawn = [0, 0, 0, 0, 0, 0, 0, 9];
    const blank = [255, 255, 255, 0, 255, 255, 255, 0];
    assert.deepEqual(classesOf(tech("tank"), drawn), ["gwo_tech_icon"]);
    assert.deepEqual(classesOf("tank", drawn), []);
    assert.deepEqual(classesOf(tech("blip"), blank), []);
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
