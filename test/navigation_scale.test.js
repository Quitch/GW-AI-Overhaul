"use strict";

// Movement scaled by k keeps its handling only if brake and acceleration take
// k squared: the engine warns once move_speed^2 / (2 * brake) passes 150. See
// specs.md, "Scaling movement".

const fs = require("node:fs");
const path = require("node:path");
const { describe, it } = require("node:test");
const assert = require("node:assert/strict");
const { loadCouiModule } = require("../scripts/lib/amd-loader.js");
const { loadAllCards } = require("../scripts/lib/card-probe.js");
const {
  createCapturingInventory,
  recordInto,
} = require("../scripts/lib/capturing-inventory.js");

const cards = loadAllCards().byFile;
const gwoCard = loadCouiModule(
  "coui://ui/mods/com.pa.quitch.gwaioverhaul/shared/cards.js"
);
const aiTech = loadCouiModule(
  "coui://ui/mods/com.pa.quitch.gwaioverhaul/gw_play/ai_tech.js"
);
const specs = loadCouiModule(
  "coui://ui/mods/com.pa.quitch.gwaioverhaul/gw_play/specs.js"
);
const coopAiCards = loadCouiModule(
  "coui://ui/mods/com.pa.quitch.gwaioverhaul/shared/coop_ai_cards.js"
);

const CARD_DIR = path.join(__dirname, "../ui/main/game/galactic_war/cards");
const SPEED = "navigation.move_speed";
const SQUARED = [
  "navigation.brake",
  "navigation.acceleration",
  "navigation.turn_accel",
];

// Per file, the product of every multiply on each navigation path.
function navigationProducts(mods) {
  const byFile = new Map();
  for (const mod of mods) {
    if (mod.op !== "multiply" || !String(mod.path).startsWith("navigation.")) {
      continue;
    }
    const paths = byFile.get(mod.file) || {};
    paths[mod.path] = (paths[mod.path] || 1) * mod.value;
    byFile.set(mod.file, paths);
  }
  return byFile;
}

function assertSquared(mods, label) {
  let checked = 0;
  for (const [file, paths] of navigationProducts(mods)) {
    if (!(SPEED in paths)) {
      continue;
    }
    const speed = paths[SPEED];
    assert.ok(
      Math.abs(paths["navigation.turn_speed"] - speed) < 1e-9,
      label + " " + file + " turn_speed"
    );
    for (const path of SQUARED) {
      assert.ok(
        Math.abs(paths[path] - speed * speed) < 1e-9,
        label + " " + file + " " + path
      );
    }
    checked += 1;
  }
  return checked;
}

describe("navigationScale", () => {
  it("scales speed and turning by the value, the accelerations by its square", () => {
    assert.deepEqual(gwoCard.navigationScale(1.5), {
      "navigation.move_speed": 1.5,
      "navigation.brake": 2.25,
      "navigation.acceleration": 2.25,
      "navigation.turn_speed": 1.5,
      "navigation.turn_accel": 2.25,
    });
  });

  it("emits paths.navigation in its order, then turn_accel", () => {
    assert.deepEqual(
      Object.keys(gwoCard.navigationScale(2)),
      gwoCard.paths.navigation.concat(["navigation.turn_accel"])
    );
  });
});

describe("cards that speed units up", () => {
  const scalers = [...cards].filter(([file]) =>
    fs
      .readFileSync(path.join(CARD_DIR, file), "utf8")
      .includes("navigationScale")
  );

  it("are found", () => {
    assert.ok(scalers.length >= 20, String(scalers.length));
  });

  it("square brake and acceleration on every unit whose speed they scale", () => {
    for (const [file, card] of scalers) {
      const mods = [];
      // A loadout applies its mods only as the inventory's first card, on the
      // first buff of an applyCards pass.
      card.buff(
        createCapturingInventory({
          answers: {
            lookupCard: () => 0,
            getTag: (context, name, fallback) => fallback,
          },
          capture: { addMods: recordInto(mods) },
        })
      );
      assert.ok(assertSquared(mods, file) > 0, file);
    }
  });
});

describe("AI speed tech", () => {
  it("squares brake and acceleration on every unit whose speed it scales", () => {
    let checked = 0;
    aiTech.factionTechs.forEach((faction, i) => {
      faction.forEach((mods, slot) => {
        checked += assertSquared(mods || [], "faction " + i + " tech " + slot);
      });
    });
    assert.ok(checked > 0);
  });
});

describe("multiply on an instant brake or acceleration", () => {
  const scaled = (navigation, path, value) => {
    const data = { "unit.json": { navigation } };
    specs.mod(data, [{ file: "unit.json", path, op: "multiply", value }], "");
    return data["unit.json"].navigation;
  };

  it("leaves a brake of -1 alone", () => {
    assert.equal(scaled({ brake: -1 }, "navigation.brake", 4).brake, -1);
  });

  it("leaves an acceleration of 0 or less alone", () => {
    assert.equal(
      scaled({ acceleration: 0 }, "navigation.acceleration", 4).acceleration,
      0
    );
    assert.equal(
      scaled({ acceleration: -1 }, "navigation.acceleration", 4).acceleration,
      -1
    );
  });

  it("still scales a positive brake", () => {
    assert.equal(scaled({ brake: 20 }, "navigation.brake", 4).brake, 80);
  });

  it("still scales a negative value on any other navigation path", () => {
    assert.equal(
      scaled({ hover_time: -1 }, "navigation.hover_time", 2).hover_time,
      -2
    );
  });

  it("still lets another op write over an instant brake", () => {
    const data = { "unit.json": { navigation: { brake: -1 } } };
    specs.mod(
      data,
      [
        {
          file: "unit.json",
          path: "navigation.brake",
          op: "replace",
          value: 50,
        },
      ],
      ""
    );
    assert.equal(data["unit.json"].navigation.brake, 50);
  });
});

describe("co-op AI scoring of a movement card", () => {
  const directions = (mods) => coopAiCards.modDirections(mods);
  const near = (actual, expected) =>
    actual.forEach((value) => assert.ok(Math.abs(value - expected) < 1e-9));

  it("rates each path of navigationScale(k) as a k speed-up", () => {
    near(
      directions(
        gwoCard.mods("unit.json", "multiply", gwoCard.navigationScale(1.5))
      ),
      0.5
    );
  });

  it("rates a slowing navigationScale by its speed, not its square", () => {
    near(
      directions(
        gwoCard.mods("unit.json", "multiply", gwoCard.navigationScale(0.85))
      ),
      -0.15
    );
  });

  it("rates a card that scales every path by one value by that value", () => {
    near(
      directions(
        gwoCard.mods("unit.json", "multiply", gwoCard.paths.navigation, 1.25)
      ),
      0.25
    );
  });

  it("rates a brake multiply as itself without a matching speed multiply", () => {
    const brake = {
      file: "unit.json",
      path: "navigation.brake",
      op: "multiply",
      value: 4,
    };
    const otherFile = {
      file: "other.json",
      path: "navigation.move_speed",
      op: "multiply",
      value: 2,
    };
    assert.equal(coopAiCards.modDirection(brake), 2);
    assert.deepEqual(coopAiCards.modDirections([brake, otherFile]), [2, 1]);
  });

  it("lets a one-value card keep its own speed from another card's brake", () => {
    const flat = gwoCard.mods(
      "unit.json",
      "multiply",
      gwoCard.paths.navigation,
      1.5
    );
    const brake = {
      file: "unit.json",
      path: "navigation.brake",
      op: "multiply",
      value: 2.25,
    };
    assert.deepEqual(
      coopAiCards.modDirections(flat.concat([brake])),
      [0.5, 0.5, 0.5, 0.5, 1.25]
    );
  });

  it("keeps a navigationScale card's speed from a lone brake of that value", () => {
    const own = gwoCard.mods(
      "unit.json",
      "multiply",
      gwoCard.navigationScale(1.5)
    );
    const brake = {
      file: "unit.json",
      path: "navigation.brake",
      op: "multiply",
      value: 1.5,
    };
    assert.deepEqual(
      coopAiCards.modDirections(own.concat([brake])),
      [0.5, 0.5, 0.5, 0.5, 0.5, 0.5]
    );
  });

  it("keeps a navigationScale card's speed from a brake and acceleration pair", () => {
    const own = gwoCard.mods(
      "unit.json",
      "multiply",
      gwoCard.navigationScale(1.5)
    );
    const pair = gwoCard.mods(
      "unit.json",
      "multiply",
      ["navigation.brake", "navigation.acceleration"],
      1.5
    );
    assert.deepEqual(
      coopAiCards.modDirections(own.concat(pair)),
      [0.5, 0.5, 0.5, 0.5, 0.5, 0.5, 0.5]
    );
    assert.deepEqual(
      coopAiCards.modDirections(pair.concat(own)),
      [0.5, 0.5, 0.5, 0.5, 0.5, 0.5, 0.5]
    );
  });

  it("does not pair a mod whose value is not a number", () => {
    const own = gwoCard.mods(
      "unit.json",
      "multiply",
      gwoCard.navigationScale(1.5)
    );
    const text = {
      file: "unit.json",
      path: "navigation.acceleration",
      op: "multiply",
      value: "1.5",
    };
    const scores = coopAiCards.modDirections(own.concat([text]));
    near(scores.slice(0, 5), 0.5);
  });

  it("gives a list the same sum in any order", () => {
    const own = gwoCard.mods(
      "unit.json",
      "multiply",
      gwoCard.navigationScale(1.5)
    );
    const flat = gwoCard.mods(
      "unit.json",
      "multiply",
      gwoCard.paths.navigation,
      2.25
    );
    const sum = (list) =>
      coopAiCards.modDirections(list).reduce((a, b) => a + b, 0);
    assert.ok(Math.abs(sum(own.concat(flat)) - sum(flat.concat(own))) < 1e-9);
  });

  it("roots only a squared path, whatever the caller passes", () => {
    const damage = { file: "a.json", path: "damage", op: "multiply" };
    assert.equal(
      coopAiCards.modDirection(Object.assign({ value: 4 }, damage), null, true),
      2
    );
    assert.equal(
      coopAiCards.modDirection(
        Object.assign({ value: -1 }, damage),
        null,
        true
      ),
      -1
    );
  });

  it("copes with a file named like an inherited property", () => {
    const mods = gwoCard.mods(
      "constructor",
      "multiply",
      gwoCard.navigationScale(1.5)
    );
    near(coopAiCards.modDirections(mods), 0.5);
  });

  it("scores two cards on one file as the sum of each alone", () => {
    const own = gwoCard.mods(
      "unit.json",
      "multiply",
      gwoCard.navigationScale(1.5)
    );
    const flat = gwoCard.mods(
      "unit.json",
      "multiply",
      gwoCard.paths.navigation,
      2.25
    );
    const held = coopAiCards
      .modDirections(own.concat(flat))
      .reduce((a, b) => a + b, 0);
    assert.ok(Math.abs(held - (5 * 0.5 + 4 * 1.25)) < 1e-9, String(held));
  });
});
