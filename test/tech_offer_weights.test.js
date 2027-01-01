"use strict";

const { describe, it } = require("node:test");
const assert = require("node:assert/strict");
const { loadCouiModule } = require("../scripts/lib/amd-loader.js");
const {
  MAX_DISTANCE,
  NUMBER_OF_SYSTEMS,
  loadAllCards,
  makeInventory,
  starterUnits,
} = require("../scripts/lib/card-probe.js");

const { byFile } = loadAllCards();
const gwoUnit = loadCouiModule(
  "coui://ui/mods/com.pa.quitch.gwaioverhaul/shared/units.js"
);
const STARTER = [...starterUnits(byFile, gwoUnit)];

// The weights a card deals at, in order, from your first star to the farthest.
function weights(id, units = STARTER, held = []) {
  const inventory = Object.assign(makeInventory(units), {
    hasCard: (card) => held.includes(card),
  });
  const context = { totalSize: NUMBER_OF_SYSTEMS[0] };
  const seen = [];
  for (let distance = 0; distance <= MAX_DISTANCE; distance++) {
    const { chance } = byFile
      .get(id + ".js")
      .deal({ distance: () => distance }, context, inventory);
    if (seen.at(-1) !== chance) {
      seen.push(chance);
    }
  }
  return seen;
}

describe("basic land and air trees", () => {
  const TREES = {
    gwc_enable_bots_t1: [
      [250, 100],
      [75, 30],
    ],
    gwc_enable_vehicles_t1: [
      [250, 100],
      [75, 30],
    ],
    gwc_enable_air_t1: [
      [200, 50],
      [60, 15],
    ],
    gwaio_enable_factories_t1_all: [
      [750, 75],
      [225, 23],
    ],
  };

  for (const [id, [rescue, late]] of Object.entries(TREES)) {
    it(`${id} falls once an advanced factory is held`, () => {
      assert.deepEqual(weights(id), rescue);
      assert.deepEqual(
        weights(id, STARTER.concat(gwoUnit.vehicleFactoryAdvanced)),
        late
      );
    });
  }
});

describe("narrow techs", () => {
  it("stay rare at every distance", () => {
    assert.deepEqual(weights("gwc_cost_intel"), [10, 20, 40]);
    assert.deepEqual(weights("gwc_energy_efficiency_intel"), [10, 20, 30]);
    assert.deepEqual(weights("gwc_damage_commander"), [35]);
    for (const unit of ["radar", "arkyd", "hermes", "kessler"]) {
      assert.deepEqual(
        weights("gwaio_upgrade_" + unit, [gwoUnit[unit]]),
        [20],
        unit
      );
    }
  });
});

describe("game modifier techs", () => {
  it("offers Bounty Tech more once the war is under way", () => {
    assert.deepEqual(weights("gwaio_enable_bounties"), [15, 60]);
  });

  it("withholds Eradication Tech from a holder of Sudden Death Tech", () => {
    assert.deepEqual(weights("gwaio_enable_eradication"), [60]);
    assert.deepEqual(
      weights("gwaio_enable_eradication", STARTER, [
        "gwaio_enable_suddendeath",
      ]),
      [0]
    );
  });
});
