"use strict";

// shared/replicate_pool.js: the cards only a Replicate star deals. They are in
// no deck, so the war's deck never deals them, and the pool deals nothing else.
// See tech-cards.md, "The Replicate pool".

const { describe, it, beforeEach, afterEach, mock } = require("node:test");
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
const replicateCopy = loadCouiModule(MOD + "shared/replicate_copy.js");
const GWFactions = loadCouiModule("shared/gw_factions");

const poolCard = (id) => cards.get(id + ".js");

// The model a co-op deal reads: the host's inventory, and each connected
// viewer's saved one.
const coopGame = (opts = {}) => {
  const game = {
    inventory: () => inventory({ held: opts.hostHeld }),
    coopPlayerInventoryData: () => opts.viewers || [],
  };
  return {
    game: () => game,
    gwCampaignConnectedClients: () =>
      (opts.viewers || []).map((viewer) => ({ id: viewer.id })),
  };
};

const inventory = (opts = {}) =>
  createCapturingInventory({
    answers: {
      hasCard: (id) => (opts.held || []).includes(id),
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
      "gwaio_replicate_subcommander",
      "gwaio_replicate_copy",
      "gwaio_replicate_fabbers",
      "gwaio_replicate_tech",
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
    const requireCards = global.requireGW;
    const model = global.model;
    const loader = () => undefined;
    loader.defined = () => false;
    global.requireGW = loader;
    global.model = coopGame();
    try {
      for (const id of pool.cards) {
        for (const full of [false, true]) {
          const dealt = poolCard(id).deal(
            {},
            { candidates: [{ id: "gwc_x" }], faction: 0 },
            inventory({ full, minions: [{ name: "Sub" }] })
          );
          assert.equal(dealt.chance, pool.CHANCE, id);
        }
      }
    } finally {
      global.requireGW = requireCards;
      global.model = model;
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

describe("Replicate Sub Commander", () => {
  const card = poolCard("gwaio_replicate_subcommander");
  let model;

  beforeEach(() => {
    model = global.model;
    global.model = coopGame();
  });

  afterEach(() => {
    global.model = model;
  });

  const dealFor = (faction, held) =>
    card.deal(
      {},
      card.getContext(
        {},
        { getTag: (group, key) => (key === "playerFaction" ? faction : null) }
      ),
      inventory({ held })
    );

  it("deals the player's faction's Absurd Sub Commander as Replicate", () => {
    GWFactions.forEach((faction, index) => {
      const absurd = faction.minions.find(
        (minion) => minion.character === "!LOC:Absurd"
      );
      const before = structuredClone(absurd);
      const { minion } = dealFor(index).params;

      assert.equal(minion.name, "Replicate", index);
      assert.equal(minion.race, "replicate", index);
      assert.equal(minion.character, "!LOC:Absurd", index);
      assert.equal(minion.commander, gwoUnit.replicate.commander, index);
      assert.equal("econ_rate" in minion, false, index);
      assert.deepEqual(minion.personality, absurd.personality, index);
      assert.deepEqual(absurd, before, index);
    });
  });

  it("is not dealt in a war whose planets flood", () => {
    assert.equal(dealFor(0).chance, pool.CHANCE);
    assert.equal(dealFor(0, ["gwaio_start_naval"]).chance, 0);
    assert.equal(dealFor(0, ["gwaio_enable_tsunami"]).chance, 0);

    global.model = coopGame({ hostHeld: ["gwaio_enable_tsunami"] });
    assert.equal(dealFor(0).chance, 0);

    global.model = coopGame({
      viewers: [{ id: 7, inventory: { cards: [{ id: "gwaio_start_naval" }] } }],
    });
    assert.equal(dealFor(0).chance, 0);
  });

  it("adds the Sub Commander and no unit to the player", () => {
    const minions = [];
    const units = [];
    const held = inventory({ capture: { addUnits: recordInto(units) } });
    held.minions = Object.assign(() => minions, {
      push: (minion) => minions.push(minion),
    });
    const minion = { name: "Replicate", race: "replicate" };

    card.buff(held, { minion });
    card.dull(held, { minion });

    assert.deepEqual(minions, [minion]);
    assert.deepEqual(units, []);
  });

  it("describes the Sub Commander it adds", () => {
    const loc = global.loc;
    global.loc = (key) => "[" + key + "]";
    try {
      const text = card.describe({
        minion: { name: "Replicate", character: "!LOC:Absurd" },
      });
      assert.deepEqual(text.slice(1), [
        "<br>",
        "!LOC:Name:",
        " Replicate",
        "<br>",
        "!LOC:Personality:",
        " [!LOC:Absurd]",
      ]);
      assert.match(text[0], /^!LOC:Adds a Replicate Sub Commander/);
    } finally {
      global.loc = loc;
    }
    assert.equal(card.summarize(), "!LOC:Replicate Sub Commander");
    assert.match(card.icon(), /^coui:\/\//);
    assert.ok(card.audio().found);
    assert.equal(card.visible(), true);
  });
});

describe("Replicated Card", () => {
  const card = poolCard("gwaio_replicate_copy");
  const copied = {
    summarize: (params) => "!LOC:Copied " + (params ? params.level : "none"),
    icon: (params) => "copied.png" + (params ? params.level : ""),
  };
  let modules;
  let requireCards;

  beforeEach(() => {
    modules = { "cards/gwc_x": copied };
    requireCards = global.requireGW;
    const loader = (id) => modules[id];
    loader.defined = (id) => Object.hasOwn(modules, id);
    global.requireGW = loader;
  });

  afterEach(() => {
    global.requireGW = requireCards;
  });

  const applied = (cards, table) => {
    const held = inventory();
    held.cards = () => cards;
    replicateCopy.setTable(held, table);
    return held;
  };
  const stacking = { mods: [{ op: "add", value: 1 }], slots: 0, minions: [] };

  it("finds what it can copy in the inventory's applied hand", () => {
    const loadout = { id: "gwc_start_air" };
    const held = { id: "gwc_x", level: 2 };
    const context = card.getContext(
      {},
      applied(
        [loadout, held],
        [
          { record: loadout, parts: stacking },
          { record: held, parts: stacking },
        ]
      )
    );

    assert.deepEqual(context, { candidates: [held] });
  });

  it("is not dealt with nothing to copy, or without its context", () => {
    assert.deepEqual(card.deal({}, { candidates: [] }, inventory()), {
      chance: 0,
    });
    assert.deepEqual(card.deal({}, { totalSize: 40 }, inventory()), {
      chance: 0,
    });
    assert.deepEqual(card.deal({}, undefined, inventory()), { chance: 0 });
  });

  it("deals a named copy of one candidate, picked by the card's stream", () => {
    const first = { id: "gwc_x", level: 1 };
    const last = { id: "gwc_x", level: 3 };
    const context = { candidates: [first, { id: "gwc_y" }, last] };

    const low = card.deal({}, context, inventory(), () => 0);
    const high = card.deal({}, context, inventory(), () => 0.999);

    assert.equal(low.chance, pool.CHANCE);
    assert.deepEqual(low.params.copy, first);
    assert.notEqual(low.params.copy, first);
    assert.equal(low.params.copyName, "!LOC:Copied 1");
    assert.equal(low.params.copyIcon, "copied.png1");
    assert.equal(low.params.unique, 1);
    assert.deepEqual(high.params.copy, last);
    assert.equal(high.params.copyName, "!LOC:Copied 3");
  });

  it("names a copy of a card held by id alone, and leaves out what it cannot read", () => {
    const context = { candidates: ["gwc_x"] };
    const byId = card.deal({}, context, inventory(), () => 0.5);
    delete modules["cards/gwc_x"];
    const unloaded = card.deal({}, context, inventory(), () => 0.5);

    assert.equal(byId.params.copy, "gwc_x");
    assert.equal(byId.params.copyName, "!LOC:Copied none");
    assert.deepEqual(Object.keys(unloaded.params).sort(), ["copy", "unique"]);
  });

  it("still deals a copy whose card throws while it is named", () => {
    const errorMock = mock.method(console, "error", () => {});
    modules["cards/gwc_x"] = {
      summarize: () => {
        throw new Error("no name");
      },
    };

    const dealt = card.deal(
      {},
      { candidates: [{ id: "gwc_x" }] },
      inventory(),
      () => 0.5
    );

    assert.equal(dealt.chance, pool.CHANCE);
    assert.equal(dealt.params.copyName, undefined);
    assert.equal(errorMock.mock.calls.length, 1);
  });

  it("shows the copied card's name and icon, or its own", () => {
    assert.deepEqual(card.summarize({ copyName: "!LOC:Bot Tech" }), [
      "!LOC:Replicated Card:",
      " ",
      "!LOC:Bot Tech",
    ]);
    assert.deepEqual(card.summarize({ copyName: ["!LOC:A", " B"] }), [
      "!LOC:Replicated Card:",
      " ",
      "!LOC:A",
      " B",
    ]);
    assert.equal(card.summarize(), "!LOC:Replicated Card");
    assert.equal(card.summarize({}), "!LOC:Replicated Card");
    assert.equal(card.icon({ copyIcon: "copied.png" }), "copied.png");
    assert.match(card.icon(), /^coui:\/\//);
    assert.equal(card.visible(), true);
  });

  it("changes nothing itself: the inventory applies the card it copies", () => {
    const mods = [];
    card.buff(inventory({ capture: { addMods: recordInto(mods) } }));
    card.dull(inventory({ capture: { addMods: recordInto(mods) } }));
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
