"use strict";

const { describe, it } = require("node:test");
const assert = require("node:assert/strict");
const { loadCouiModule } = require("../scripts/lib/amd-loader.js");
const {
  loadAllCards,
  makeInventory,
  maxChance,
} = require("../scripts/lib/card-probe.js");

const card = loadAllCards().byFile.get("gwaio_upgrade_wall.js");
const gwoUnit = loadCouiModule(
  "coui://ui/mods/com.pa.quitch.gwaioverhaul/shared/units.js"
);

describe("Wall Upgrade Tech", () => {
  it("triples wall health", () => {
    const mods = [];
    card.buff(
      Object.assign(makeInventory([]), {
        maxCards: () => 0,
        addMods: (added) => mods.push(...added),
      })
    );
    assert.equal(mods.length, 1);
    assert.equal(mods[0].file, gwoUnit.wall);
    assert.equal(mods[0].op, "multiply");
    assert.equal(mods[0].value, 3);
  });

  it("is dealt at a low weight", () => {
    assert.equal(maxChance(card, makeInventory([gwoUnit.wall])), 20);
  });
});
