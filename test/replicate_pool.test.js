"use strict";

// shared/replicate_pool.js: the cards only a Replicate star deals. They are in
// no deck, so the war's deck never deals them, and the pool deals nothing else.
// See tech-cards.md, "The Replicate pool".

const { describe, it } = require("node:test");
const assert = require("node:assert/strict");
const { loadCouiModule } = require("../scripts/lib/amd-loader.js");
const { loadAllCards } = require("../scripts/lib/card-probe.js");
const {
  createCapturingInventory,
  recordInto,
} = require("../scripts/lib/capturing-inventory.js");

const cards = loadAllCards().byFile;
const MOD = "coui://ui/mods/com.pa.quitch.gwaioverhaul/";
const pool = loadCouiModule(MOD + "shared/replicate_pool.js");
const deckIds = loadCouiModule(MOD + "shared/deck_ids.js");
const decks = loadCouiModule(MOD + "shared/decks.js");
const loadoutIds = loadCouiModule(MOD + "shared/loadout_ids.js");
const gwoGroup = loadCouiModule(MOD + "shared/unit_groups.js");
const gwoUnit = loadCouiModule(MOD + "shared/units.js");
const cardUnits = loadCouiModule(MOD + "gw_play/card_units.js");

const poolCard = (id) => cards.get(id + ".js");

const inventory = (opts = {}) =>
  createCapturingInventory({
    answers: {
      hasCard: () => false,
      handIsFull: () => !!opts.full,
      cards: () => [],
      units: () => [],
      minions: () => opts.minions || [],
      maxCards: opts.maxCards,
    },
    capture: opts.capture,
  });

describe("the Replicate pool", () => {
  it("names its distinct cards, each a shipped card", () => {
    assert.deepEqual(pool.cards, [
      "gwaio_replicate_protocol",
      "gwaio_replicate_offers",
      "gwaio_replicate_slots",
      "gwaio_replicate_subcommanders",
    ]);
    for (const id of pool.cards) {
      assert.ok(poolCard(id), id);
    }
  });

  it("shares no card with a deck or the loadouts", () => {
    const decked = new Set(
      [].concat(
        deckIds.basic,
        deckIds.expanded,
        decks.cardsFor("Basic"),
        decks.cardsFor("Expanded"),
        loadoutIds.all
      )
    );
    for (const id of pool.cards) {
      assert.equal(decked.has(id), false, id);
    }
  });

  it("deals every card at one equal weight, a full hand or not", () => {
    for (const id of pool.cards) {
      for (const full of [false, true]) {
        const dealt = poolCard(id).deal(
          {},
          {},
          inventory({ full, minions: [{ name: "Sub" }] })
        );
        assert.equal(dealt.chance, pool.CHANCE, id);
      }
    }
  });

  it("gives a weight only to a card that would act", () => {
    assert.equal(pool.chanceIf(true), pool.CHANCE);
    assert.equal(pool.chanceIf(false), 0);
  });
});

describe("Replicated Sub Commanders", () => {
  const card = poolCard("gwaio_replicate_subcommanders");

  it("is dealt only to a player with a Sub Commander", () => {
    assert.equal(card.deal({}, {}, inventory()).chance, 0);
    assert.equal(
      card.deal({}, {}, inventory({ minions: [{ name: "Sub" }] })).chance,
      pool.CHANCE
    );
  });

  it("changes nothing when taken: the battle's set-up reads it", () => {
    const mods = [];
    card.buff(inventory({ capture: { addMods: recordInto(mods) } }));
    assert.deepEqual(mods, []);
  });
});

describe("Protocol: Replication", () => {
  const mods = [];
  poolCard("gwaio_replicate_protocol").buff(
    inventory({ capture: { addMods: recordInto(mods) } })
  );

  it("makes every mobile unit 30% cheaper and halves its health", () => {
    const files = [...new Set(mods.map((mod) => mod.file))].sort();
    assert.deepEqual(files, [...new Set(gwoGroup.mobile)].sort());
    for (const file of files) {
      const ofFile = mods.filter((mod) => mod.file === file);
      assert.deepEqual(
        ofFile.map((mod) => [mod.path, mod.op, mod.value]),
        [
          ["build_metal_cost", "multiply", 0.7],
          ["max_health", "multiply", 0.5],
        ],
        file
      );
    }
  });

  it("leaves the commanders alone", () => {
    const files = new Set(mods.map((mod) => mod.file));
    assert.equal(files.has(gwoUnit.commander), false);
  });

  it("names the units it changes in its tooltip", () => {
    const entry = cardUnits.cards.find(
      (card) => card.id === "gwaio_replicate_protocol"
    );
    assert.equal(entry.units, gwoGroup.mobile);
  });
});

describe("Replicated Offers", () => {
  it("changes no unit: the offer size reads the card", () => {
    const mods = [];
    poolCard("gwaio_replicate_offers").buff(
      inventory({ capture: { addMods: recordInto(mods) } })
    );
    assert.deepEqual(mods, []);
  });
});

describe("Empty Slots", () => {
  const card = poolCard("gwaio_replicate_slots");

  it("adds four slots, one of them its own, so three stand empty", () => {
    let maxCards = 6;
    card.buff(
      inventory({
        maxCards: (value) => {
          if (value !== undefined) {
            maxCards = value;
          }
          return maxCards;
        },
      })
    );
    assert.equal(maxCards, 10);
  });

  it("is dealt again once held, and taken into a full hand", () => {
    const dealt = card.deal({}, {}, inventory(), () => 0.25);
    assert.equal(dealt.params.allowOverflow, true);
    assert.ok(dealt.params.unique > 0);
  });

  it("cannot be deleted, as Additional Data Bank cannot", () => {
    assert.equal(card.visible(), false);
  });
});
