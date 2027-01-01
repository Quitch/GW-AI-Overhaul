"use strict";

const { describe, it } = require("node:test");
const assert = require("node:assert/strict");
const { loadCouiModule } = require("../scripts/lib/amd-loader.js");
const {
  loadAllCards,
  makeInventory,
  maxChance,
} = require("../scripts/lib/card-probe.js");

const { byFile } = loadAllCards();
const gwoUnit = loadCouiModule(
  "coui://ui/mods/com.pa.quitch.gwaioverhaul/shared/units.js"
);

function buffed(id) {
  let slots = 0;
  const mods = [];
  byFile.get(id + ".js").buff(
    Object.assign(makeInventory([]), {
      maxCards: (count) => (count === undefined ? slots : (slots = count)),
      addMods: (added) => mods.push(...added),
    })
  );
  return { slots, mods };
}

describe("the Titan stat techs", () => {
  for (const id of [
    "gwaio_health_titans",
    "gwaio_damage_titans",
    "gwaio_speed_titans",
  ]) {
    it(`${id} brings its own slot and still waits for a Titan`, () => {
      const card = byFile.get(id + ".js");
      assert.equal(buffed(id).slots, 1);
      assert.equal(maxChance(card, makeInventory([gwoUnit.ares])), 70);
      assert.equal(maxChance(card, makeInventory([gwoUnit.wall])), 0);
    });
  }

  it("leaves the combined card its slot cost", () => {
    assert.equal(buffed("gwaio_combat_titans").slots, 0);
  });
});

describe("Wall Upgrade Tech", () => {
  it("triples wall health, and is dealt at a low weight", () => {
    const [mod, ...rest] = buffed("gwaio_upgrade_wall").mods;
    assert.deepEqual(rest, []);
    assert.equal(mod.file, gwoUnit.wall);
    assert.equal(mod.op, "multiply");
    assert.equal(mod.value, 3);
    assert.equal(
      maxChance(
        byFile.get("gwaio_upgrade_wall.js"),
        makeInventory([gwoUnit.wall])
      ),
      20
    );
  });
});
