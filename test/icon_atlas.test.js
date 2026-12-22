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
    stubs.setGlobal("$", (target) => {
      const query = {
        after: () => query,
        prepend: () => query,
        next: () => query,
        toggle: (isShown) => {
          target.mark = isShown ? {} : undefined;
        },
        css: (place) => {
          target.mark = place;
        },
      };
      return query;
    });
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

  // The mark on an icon whose image has these [x, y, alpha] pixels.
  const markOn = (icon, pixels) => {
    const bytes = new Uint8ClampedArray(52 * 52 * 4);
    pixels.forEach(([x, y, alpha]) => {
      bytes[(y * 52 + x) * 4 + 3] = alpha;
    });
    const image = { icon, bytes };
    loaded({ target: image });
    return image.mark;
  };

  it("puts the mark above the middle of the icon's top edge", () => {
    const tank = [
      [25, 17, 60],
      [20, 18, 255],
      [30, 18, 255],
      [14, 30, 255],
    ];
    assert.deepEqual(markOn(tech("tank"), tank), { left: 21, top: 11 });
  });

  it("keeps the mark on the page for an icon with no room above it", () => {
    const tower = [
      [0, 2, 255],
      [51, 2, 255],
    ];
    assert.deepEqual(markOn(tech("tower"), tower), { left: 21, top: 0 });
  });

  it("leaves the icon itself and the copy of a blank one unmarked", () => {
    assert.equal(markOn("tank", [[20, 18, 255]]), undefined);
    assert.equal(markOn(tech("blip"), []), undefined);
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
