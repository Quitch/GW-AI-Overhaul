"use strict";

// Unit tests for shared/cards_deal_helpers.js, the measured half of cards.js.

const { describe, it } = require("node:test");
const assert = require("node:assert/strict");
const { loadCouiModule } = require("../scripts/lib/amd-loader.js");

const helpers = loadCouiModule(
  "coui://ui/mods/com.pa.quitch.gwaioverhaul/shared/cards_deal_helpers.js"
);
const gwoLoadoutIds = loadCouiModule(
  "coui://ui/mods/com.pa.quitch.gwaioverhaul/shared/loadout_ids.js"
);

const mlaOnlyLoadouts = [
  "gwaio_start_paratrooper",
  "gwaio_start_nomad",
  "gwaio_start_rapid",
  "nem_start_nuke",
  "nem_start_planetary",
  "nem_start_deepspace",
  "nem_start_tower_rush",
  "gwc_start_artillery",
];

describe("GWO's loadout races", () => {
  it("names MLA alone for the MLA-only loadouts, each a shipped loadout", () => {
    assert.deepEqual(
      gwoLoadoutIds.entries.map((entry) => entry.id),
      mlaOnlyLoadouts
    );
    for (const entry of gwoLoadoutIds.entries) {
      assert.deepEqual(entry.races, ["mla"], entry.id);
      assert.ok(gwoLoadoutIds.all.includes(entry.id), entry.id);
    }
  });
});

describe("cardsOfferedCount", () => {
  function inventory(opts) {
    return {
      handIsFull: () => !!opts.full,
      hasCard: (id) =>
        (id === "gwaio_start_lucky" && !!opts.lucky) ||
        (id === "gwaio_replicate_offers" && !!opts.offers),
    };
  }

  it("returns the base count with an empty-handed, luckless inventory", () => {
    assert.equal(helpers.cardsOfferedCount(3, inventory({})), 3);
  });

  it("adds one when the hand is full", () => {
    assert.equal(helpers.cardsOfferedCount(3, inventory({ full: true })), 4);
  });

  it("adds one when the Lucky start card is held", () => {
    assert.equal(helpers.cardsOfferedCount(3, inventory({ lucky: true })), 4);
  });

  it("adds one for each of a full hand and the Lucky card", () => {
    assert.equal(
      helpers.cardsOfferedCount(3, inventory({ full: true, lucky: true })),
      5
    );
  });

  it("adds one when Replicated Offers is held", () => {
    assert.equal(helpers.cardsOfferedCount(3, inventory({ offers: true })), 4);
  });

  it("adds one for each of a full hand, Lucky and Replicated Offers", () => {
    assert.equal(
      helpers.cardsOfferedCount(
        3,
        inventory({ full: true, lucky: true, offers: true })
      ),
      6
    );
  });

  it("returns the base count when given no inventory", () => {
    assert.equal(helpers.cardsOfferedCount(3, undefined), 3);
  });
});

describe("rerollsOffered", () => {
  const gwaio = { replicateStars: [2, 7] };

  it("offers no reroll at a Replicate star", () => {
    assert.equal(helpers.rerollsOffered(gwaio, 7), false);
  });

  it("offers rerolls at any other star, and in a war without Replicate stars", () => {
    assert.equal(helpers.rerollsOffered(gwaio, 3), true);
    assert.equal(helpers.rerollsOffered({}, 7), true);
    assert.equal(helpers.rerollsOffered(undefined, 7), true);
  });
});

describe("exploreCardsOffered", () => {
  const fullHand = {
    handIsFull: () => true,
    hasCard: () => false,
  };
  const saved = { gameId: "war", star: 4, cardsOffered: 4 };

  it("returns the saved offer size for the same war and star", () => {
    const notFull = { handIsFull: () => false, hasCard: () => false };
    assert.equal(helpers.exploreCardsOffered(saved, "war", 4, 3, notFull), 4);
  });

  it("falls back to the hand now without a saved size, as an old save has", () => {
    assert.equal(
      helpers.exploreCardsOffered(undefined, "war", 4, 3, fullHand),
      4
    );
  });

  it("falls back to the hand now for another war's or star's size", () => {
    assert.equal(helpers.exploreCardsOffered(saved, "other", 4, 3), 3);
    assert.equal(helpers.exploreCardsOffered(saved, "war", 5, 3), 3);
  });

  it("falls back to the hand now when the saved size is not a number", () => {
    assert.equal(
      helpers.exploreCardsOffered(
        { gameId: "war", star: 4, cardsOffered: "4" },
        "war",
        4,
        3
      ),
      3
    );
  });
});

describe("exploreOfferRecord", () => {
  it("is the record exploreCardsOffered reads back", () => {
    const record = helpers.exploreOfferRecord("war", 4, 5);

    assert.deepEqual(record, { gameId: "war", star: 4, cardsOffered: 5 });
    assert.equal(helpers.exploreCardsOffered(record, "war", 4, 3), 5);
  });
});

describe("restoredExploreRerolls", () => {
  const saved = { gameId: "war", star: 4, cardsOffered: 4 };
  const notFull = { handIsFull: () => false, hasCard: () => false };

  it("keeps the session's spent rerolls beside its record of the offer", () => {
    // A thin deck dealt 3 of the 4 offered, and no reroll was spent.
    assert.deepEqual(
      helpers.restoredExploreRerolls(saved, "war", 4, 3, notFull, 0, 3),
      { cardsOffered: 4, rerollsUsed: 0 }
    );
  });

  it("counts the spent rerolls from the hand without a record", () => {
    const fullHand = { handIsFull: () => true, hasCard: () => false };

    assert.deepEqual(
      helpers.restoredExploreRerolls(undefined, "war", 4, 3, fullHand, 0, 2),
      { cardsOffered: 4, rerollsUsed: 2 }
    );
  });

  it("counts the spent rerolls from the hand for another star's record", () => {
    assert.deepEqual(
      helpers.restoredExploreRerolls(saved, "war", 5, 3, notFull, 0, 2),
      { cardsOffered: 3, rerollsUsed: 1 }
    );
  });

  it("counts the spent rerolls from the hand when the session holds no count", () => {
    assert.deepEqual(
      helpers.restoredExploreRerolls(saved, "war", 4, 3, notFull, undefined, 2),
      { cardsOffered: 4, rerollsUsed: 2 }
    );
  });
});

describe("exploreRerollsUsed", () => {
  it("counts the cards the offer has lost", () => {
    assert.equal(helpers.exploreRerollsUsed(4, 2), 2);
  });

  it("never goes below zero", () => {
    assert.equal(helpers.exploreRerollsUsed(3, 4), 0);
  });
});

// The issue #584 repro: a full hand explores and is offered 4 cards, then a
// held card is deleted, so the hand would now be offered 3.
describe("a tech card deleted during explore", () => {
  const afterDelete = { handIsFull: () => false, hasCard: () => false };
  const saved = { gameId: "war", star: 4, cardsOffered: 4 };
  const rerollDeals = (cardsOffered, rerollsUsed) => cardsOffered - rerollsUsed;

  it("leaves the reroll deal and the rerolls left unchanged", () => {
    const cardsOffered = helpers.exploreCardsOffered(
      saved,
      "war",
      4,
      3,
      afterDelete
    );

    assert.equal(rerollDeals(cardsOffered, 1), 3);
    assert.equal(helpers.rerollsRemain(1, cardsOffered), true);
    assert.equal(helpers.rerollsRemain(2, cardsOffered), true);
    assert.equal(helpers.rerollsRemain(3, cardsOffered), false);
  });

  it("restores no spent rerolls after a reload of the 4-card offer", () => {
    const cardsOffered = helpers.exploreCardsOffered(
      saved,
      "war",
      4,
      3,
      afterDelete
    );
    const rerollsUsed = helpers.exploreRerollsUsed(cardsOffered, 4);

    assert.equal(rerollsUsed, 0);
    assert.equal(rerollDeals(cardsOffered, rerollsUsed + 1), 3);
  });

  it("keeps the size counted on a restore once it is saved", () => {
    // After a restart the full hand still gives 4; it is saved on restore, so
    // a card deleted afterwards cannot shrink the next reroll.
    const fullHand = { handIsFull: () => true, hasCard: () => false };
    const restored = helpers.restoredExploreRerolls(
      undefined,
      "war",
      4,
      3,
      fullHand,
      0,
      4
    );
    const record = helpers.exploreOfferRecord("war", 4, restored.cardsOffered);

    assert.equal(
      helpers.exploreCardsOffered(record, "war", 4, 3, afterDelete),
      4
    );
  });

  it("restores no spent rerolls, not -1, from an old save with no saved size", () => {
    const cardsOffered = helpers.exploreCardsOffered(
      undefined,
      "war",
      4,
      3,
      afterDelete
    );

    assert.equal(cardsOffered, 3);
    assert.equal(helpers.exploreRerollsUsed(cardsOffered, 4), 0);
  });
});

describe("doNotDealCard", () => {
  const emptyInventory = { hasCard: () => false };
  const card = { id: "gwc_x" };

  it("withholds a card already held in the inventory", () => {
    assert.equal(
      helpers.doNotDealCard(
        { hasCard: (id) => id === "gwc_x" },
        card,
        [],
        true,
        []
      ),
      true
    );
  });

  it("withholds a card already dealt this round", () => {
    assert.equal(
      helpers.doNotDealCard(emptyInventory, card, [{ id: "gwc_x" }], true, []),
      true
    );
  });

  it("withholds a card already present in the system (id as a value)", () => {
    assert.equal(
      helpers.doNotDealCard(emptyInventory, card, [], true, [{ id: "gwc_x" }]),
      true
    );
  });

  it("withholds a card already present in the system (id as an observable)", () => {
    assert.equal(
      helpers.doNotDealCard(emptyInventory, card, [], true, [
        { id: () => "gwc_x" },
      ]),
      true
    );
  });

  it("deals a fresh card no one holds", () => {
    assert.equal(
      helpers.doNotDealCard(emptyInventory, card, [], true, []),
      false
    );
  });

  it("never deals Additional Data Bank as a pre-dealt system card", () => {
    assert.equal(
      helpers.doNotDealCard(
        emptyInventory,
        { id: "gwc_add_card_slot" },
        [],
        false,
        []
      ),
      true
    );
  });

  it("treats a non-array systemCards as an empty system", () => {
    assert.equal(
      helpers.doNotDealCard(emptyInventory, card, [], true, undefined),
      false
    );
  });
});

describe("chooseDealIndex", () => {
  function hand(...chances) {
    return chances.map((chance) => ({ chance: chance }));
  }

  it("returns the first dealable card for a roll of 0", () => {
    assert.equal(helpers.chooseDealIndex(hand(10, 30, 60), 0), 0);
  });

  it("returns an index into fullHand, not into the filtered hand", () => {
    assert.equal(helpers.chooseDealIndex(hand(0, 0, 10), 0), 2);
  });

  it("never returns a zero-chance card", () => {
    const fullHand = hand(0, 5, 0, 5, 0);
    for (let i = 0; i < 100; i++) {
      const index = helpers.chooseDealIndex(fullHand, i / 100);
      assert.ok(index === 1 || index === 3, `roll ${i / 100} gave ${index}`);
    }
  });

  it("walks the weights in array order", () => {
    const fullHand = hand(10, 30, 60);
    assert.equal(helpers.chooseDealIndex(fullHand, 0.09), 0);
    assert.equal(helpers.chooseDealIndex(fullHand, 0.11), 1);
    assert.equal(helpers.chooseDealIndex(fullHand, 0.39), 1);
    assert.equal(helpers.chooseDealIndex(fullHand, 0.41), 2);
    assert.equal(helpers.chooseDealIndex(fullHand, 0.99), 2);
  });

  it("skips holes and entries with no deal", () => {
    assert.equal(
      helpers.chooseDealIndex([undefined, null, { chance: 10 }], 0),
      2
    );
  });

  it("counts a numeric string chance as its number", () => {
    const fullHand = [{ chance: "50" }, { chance: 50 }];
    assert.equal(helpers.chooseDealIndex(fullHand, 0.49), 0);
    assert.equal(helpers.chooseDealIndex(fullHand, 0.51), 1);
  });

  it("skips a chance that is not a finite number above 0", () => {
    const fullHand = [
      { chance: -10 },
      { chance: NaN },
      { chance: Infinity },
      { chance: "abc" },
      { chance: true },
      { chance: [50] },
      { chance: { valueOf: () => 50 } },
      { chance: 10 },
    ];
    for (let i = 0; i < 100; i++) {
      assert.equal(helpers.chooseDealIndex(fullHand, i / 100), 7);
    }
    assert.equal(
      helpers.chooseDealIndex([{ chance: -5 }, { chance: Infinity }], 0),
      undefined
    );
  });

  it("skips a chance that would throw when read as a number", () => {
    const fullHand = [
      { chance: Symbol("chance") },
      {
        chance: {
          valueOf: () => {
            throw new Error("no number");
          },
        },
      },
      { chance: 10 },
    ];
    assert.equal(helpers.chooseDealIndex(fullHand, 0), 2);
  });

  it("returns undefined when nothing is dealable", () => {
    assert.equal(helpers.chooseDealIndex(hand(0, 0), 0), undefined);
    assert.equal(helpers.chooseDealIndex([], 0), undefined);
  });

  // Unreachable from the rng, which is [0, 1), but a caller could supply it.
  it("returns undefined rather than throwing for a roll of 1", () => {
    assert.equal(helpers.chooseDealIndex(hand(10, 30), 1), undefined);
  });
});

describe("isStartLoadoutCardId", () => {
  it("matches ids containing _start_", () => {
    assert.equal(helpers.isStartLoadoutCardId("gwaio_start_lucky"), true);
  });

  it("rejects ids without _start_", () => {
    assert.equal(helpers.isStartLoadoutCardId("gwc_minion"), false);
  });

  it("rejects non-string ids", () => {
    assert.equal(helpers.isStartLoadoutCardId(undefined), false);
    assert.equal(helpers.isStartLoadoutCardId(5), false);
  });
});

describe("filterStartLoadoutCards", () => {
  it("keeps only the start-loadout cards", () => {
    assert.deepEqual(
      helpers.filterStartLoadoutCards([
        { id: "gwaio_start_lucky" },
        { id: "gwc_minion" },
        { id: "gwaio_start_hoarder" },
      ]),
      [{ id: "gwaio_start_lucky" }, { id: "gwaio_start_hoarder" }]
    );
  });

  it("returns an empty array for a missing list", () => {
    assert.deepEqual(helpers.filterStartLoadoutCards(undefined), []);
  });
});

describe("buildPendingStartLoadoutCard", () => {
  it("wraps a bare id string and flags it for overflow", () => {
    assert.deepEqual(
      helpers.buildPendingStartLoadoutCard("gwaio_start_lucky"),
      {
        id: "gwaio_start_lucky",
        allowOverflow: true,
      }
    );
  });

  it("deep-clones a card object and adds allowOverflow when absent", () => {
    const input = { id: "gwaio_start_lucky", minions: [{ x: 1 }] };
    const result = helpers.buildPendingStartLoadoutCard(input);
    assert.deepEqual(result, {
      id: "gwaio_start_lucky",
      minions: [{ x: 1 }],
      allowOverflow: true,
    });
    assert.notEqual(result, input);
    assert.notEqual(result.minions[0], input.minions[0]);
  });

  it("leaves an existing allowOverflow flag untouched", () => {
    assert.deepEqual(
      helpers.buildPendingStartLoadoutCard({
        id: "gwaio_start_lucky",
        allowOverflow: false,
      }),
      { id: "gwaio_start_lucky", allowOverflow: false }
    );
  });

  it("does not add allowOverflow to a non-loadout card", () => {
    assert.deepEqual(
      helpers.buildPendingStartLoadoutCard({ id: "gwc_minion" }),
      {
        id: "gwc_minion",
      }
    );
  });
});

describe("pendingCardsContainLoadout", () => {
  it("is true when the first pending card is a start loadout", () => {
    assert.equal(
      helpers.pendingCardsContainLoadout({
        cards: [{ id: "gwaio_start_lucky" }, { id: "gwc_minion" }],
      }),
      true
    );
  });

  it("is false when the first pending card is not a loadout", () => {
    assert.equal(
      helpers.pendingCardsContainLoadout({ cards: [{ id: "gwc_minion" }] }),
      false
    );
  });

  it("is false for empty or missing pending tech cards", () => {
    assert.equal(helpers.pendingCardsContainLoadout({ cards: [] }), false);
    assert.equal(helpers.pendingCardsContainLoadout(undefined), false);
  });
});

describe("applyPenchantToSubcommander", () => {
  const gwoAI = {
    penchants: () => ({ penchantName: "!LOC:Reckless", penchants: ["rush"] }),
  };

  function subcommander() {
    return {
      character: "Commander",
      personality: { personality_tags: ["base"] },
    };
  }

  it("records the penchant's name for a Penchant ally, and nothing else", () => {
    const sub = subcommander();
    helpers.applyPenchantToSubcommander(sub, { aiAlly: "Penchant" }, gwoAI);
    assert.equal(sub.penchantName, "!LOC:Reckless");
    // The tags are built at launch from the name; the character stays clean.
    assert.equal(sub.character, "Commander");
    assert.deepEqual(sub.personality.personality_tags, ["base"]);
  });

  it("is a no-op for a non-Penchant ally", () => {
    const sub = subcommander();
    helpers.applyPenchantToSubcommander(sub, { aiAlly: "Queller" }, gwoAI);
    assert.ok(!("penchantName" in sub));
    assert.deepEqual(sub.personality.personality_tags, ["base"]);
  });

  it("is a no-op when gwoSettings is missing", () => {
    const sub = subcommander();
    helpers.applyPenchantToSubcommander(sub, undefined, gwoAI);
    assert.ok(!("penchantName" in sub));
    assert.deepEqual(sub.personality.personality_tags, ["base"]);
  });

  // A race the war-wide Penchant ally cannot run gets no penchant - its ally
  // brain coerces to Titans.
  it("withholds the penchant from a race Penchant does not know", () => {
    const races = loadCouiModule(
      "coui://ui/mods/com.pa.quitch.gwaioverhaul/shared/races.js"
    );
    races.register({ id: "rival" });
    try {
      const sub = subcommander();
      helpers.applyPenchantToSubcommander(
        sub,
        { aiAlly: "Penchant" },
        gwoAI,
        undefined,
        "rival"
      );
      assert.ok(!("penchantName" in sub));
      assert.deepEqual(sub.personality.personality_tags, ["base"]);
    } finally {
      races.reset();
      races.registerShipped();
    }
  });

  it("draws a race's penchant for that race", () => {
    const seen = [];
    const spy = {
      penchants: (rng, race) => {
        seen.push(race);
        return { penchantName: "!LOC:Artillery", penchants: [] };
      },
    };
    const sub = subcommander();
    helpers.applyPenchantToSubcommander(
      sub,
      { aiAlly: "Penchant" },
      spy,
      undefined,
      "legion"
    );
    assert.equal(sub.penchantName, "!LOC:Artillery");
    assert.deepEqual(seen, ["legion"]);
  });

  it("reads the MLA subcommander from the war-wide strings, not the table", () => {
    const sub = subcommander();
    helpers.applyPenchantToSubcommander(
      sub,
      {
        aiAlly: "Penchant",
        aiByRace: { legion: { enemy: "Titans", ally: "Titans" } },
      },
      gwoAI,
      undefined,
      "mla"
    );
    assert.equal(sub.penchantName, "!LOC:Reckless");
  });

  it("forwards its rng to gwoAI.penchants", () => {
    const seen = [];
    const spy = {
      penchants: (rng) => {
        seen.push(rng);
        return { penchantName: "n", penchants: [] };
      },
    };
    const rng = () => 0.5;
    helpers.applyPenchantToSubcommander(
      subcommander(),
      { aiAlly: "Penchant" },
      spy,
      rng
    );
    assert.deepEqual(seen, [rng]);
  });
});

describe("buildGeneralCommanderMinions", () => {
  const gwoRng = loadCouiModule(
    "coui://ui/mods/com.pa.quitch.gwaioverhaul/shared/gwo_rng.js"
  );
  const gwoCard = loadCouiModule(
    "coui://ui/mods/com.pa.quitch.gwaioverhaul/shared/cards.js"
  );

  // Distinct enough that two independent picks landing on the same one by
  // chance would be a 1-in-64 event, not a coin flip.
  const POOL = "abcdefgh".split("").map((name) => ({
    name: name,
    character: "cdr_" + name,
    personality: { personality_tags: [] },
  }));

  const gwoAI = {
    penchants: (rng) => ({
      penchantName: "p" + (rng ? Math.floor(rng() * 1000) : "?"),
      penchants: ["tag"],
    }),
  };

  function build(opts) {
    const priorLoc = global.loc;
    global.loc = (key) => key;
    // Detached, it runs with no receiver at all.
    const run = opts.detached
      ? helpers.buildGeneralCommanderMinions
      : (params) => helpers.buildGeneralCommanderMinions(params);
    try {
      return run({
        minionPool: opts.pool === undefined ? POOL : opts.pool,
        gwoSettings: opts.gwoSettings || { aiAlly: "TITANS" },
        gwoAI: gwoAI,
        gwoCard: gwoCard,
        races: { isMla: () => true },
        race: "mla",
        rng: opts.seed === undefined ? undefined : gwoRng.create(opts.seed),
      });
    } finally {
      global.loc = priorLoc;
    }
  }

  const names = (minions) => minions.map((m) => m.minion.name);

  it("returns nothing for an empty or absent pool", () => {
    assert.deepEqual(build({ pool: [], seed: "s" }), []);
    // The params.minionPool || [] guard: a caller that never set a pool at all.
    assert.deepEqual(build({ pool: null, seed: "s" }), []);
  });

  it("grants two Sub Commander cards", () => {
    const minions = build({ seed: "s" });
    assert.equal(minions.length, 2);
    for (const card of minions) {
      assert.equal(card.id, "gwc_minion");
      assert.ok(card.minion);
      assert.ok(card.unique);
    }
  });

  it("reproduces the same pair for the same seed", () => {
    assert.deepEqual(build({ seed: "s" }), build({ seed: "s" }));
  });

  it("does not depend on how it is called", () => {
    assert.deepEqual(
      build({ seed: "s", detached: true }),
      build({ seed: "s" })
    );
  });

  it("draws a different pair for a different seed", () => {
    const seen = new Set(
      ["s1", "s2", "s3", "s4", "s5"].map((seed) =>
        names(build({ seed })).join()
      )
    );
    assert.ok(seen.size > 1, "every seed produced the same pair");
  });

  // The property the per-minion streams exist for: turning the ally's penchant
  // on adds a draw to minion 0, which must not move minion 1.
  it("leaves the second minion alone when the first draws a penchant", () => {
    const withPenchant = build({
      seed: "s",
      gwoSettings: { aiAlly: "Penchant" },
    });
    const without = build({ seed: "s", gwoSettings: { aiAlly: "TITANS" } });
    assert.equal(withPenchant[1].minion.name, without[1].minion.name);
    assert.equal(withPenchant[0].minion.name, without[0].minion.name);
  });

  it("gives each minion its own unique marker", () => {
    const minions = build({ seed: "s" });
    assert.notEqual(minions[0].unique, minions[1].unique);
  });

  it("still deals two minions with no rng, for a war saved before seeds", () => {
    const minions = build({ seed: undefined });
    assert.equal(minions.length, 2);
    assert.ok(minions[0].unique);
    assert.ok(minions[1].unique);
  });

  it("copies the pool entry rather than mutating it", () => {
    build({ seed: "s", gwoSettings: { aiAlly: "Penchant" } });
    for (const entry of POOL) {
      assert.deepEqual(entry.personality.personality_tags, []);
      assert.equal(entry.character, "cdr_" + entry.name);
    }
  });
});

describe("explorationStillLive", () => {
  function game(opts) {
    return {
      turnState: () => opts.turnState,
      currentStar: () => opts.currentStar,
    };
  }

  function star(explored) {
    return { hasCard: () => !explored };
  }

  const live = game({ turnState: "explore", currentStar: 17 });

  it("accepts a deal landing on the star its exploration started from", () => {
    assert.equal(helpers.explorationStillLive(live, 17, star(false)), true);
  });

  it("rejects a deal landing after the turn ended", () => {
    const ended = game({ turnState: "end", currentStar: 17 });
    assert.equal(helpers.explorationStillLive(ended, 17, star(false)), false);
  });

  it("rejects a deal landing after the turn returned to begin", () => {
    const begun = game({ turnState: "begin", currentStar: 17 });
    assert.equal(helpers.explorationStillLive(begun, 17, star(false)), false);
  });

  it("rejects a deal whose star is no longer the current one", () => {
    const moved = game({ turnState: "explore", currentStar: 18 });
    assert.equal(helpers.explorationStillLive(moved, 17, star(false)), false);
  });

  it("rejects a deal for a star already resolved by a win", () => {
    assert.equal(helpers.explorationStillLive(live, 17, star(true)), false);
  });
});

describe("races", () => {
  const races = loadCouiModule(
    "coui://ui/mods/com.pa.quitch.gwaioverhaul/shared/races.js"
  );
  const gwoUnit = loadCouiModule(
    "coui://ui/mods/com.pa.quitch.gwaioverhaul/shared/units.js"
  );
  const {
    FIXTURE_RACE,
    fixtureIndex,
    predictableRng,
  } = require("../scripts/lib/race-fixture.js");
  const { afterEach, beforeEach } = require("node:test");
  const inventoryOf = (race) => ({
    getTag: (ns, key) =>
      ns === "global" && key === "playerRace" ? race : undefined,
  });
  const cardsToUnits = [
    { id: "tank_card", units: [gwoUnit.ant] },
    { id: "bot_card", units: [gwoUnit.dox] },
  ];

  beforeEach(() => {
    races.register(FIXTURE_RACE);
    races.setCells("fixture", fixtureIndex());
  });
  afterEach(() => races.reset());

  it("raceCanDeal withholds only a card the race can own nothing of", () => {
    assert.equal(
      helpers.raceCanDeal(
        races,
        inventoryOf("fixture"),
        "tank_card",
        cardsToUnits
      ),
      true
    );
    assert.equal(
      helpers.raceCanDeal(
        races,
        inventoryOf("fixture"),
        "bot_card",
        cardsToUnits
      ),
      false
    );
    assert.equal(
      helpers.raceCanDeal(
        races,
        inventoryOf("fixture"),
        "loadout",
        cardsToUnits
      ),
      true
    );
    assert.equal(
      helpers.raceCanDeal(races, inventoryOf("mla"), "bot_card", cardsToUnits),
      true
    );
    assert.equal(
      helpers.raceCanDeal(races, inventoryOf("fixture"), "gwaio_upgrade_ant", [
        { id: "gwaio_upgrade_ant", units: [gwoUnit.ant] },
      ]),
      false
    );
    assert.equal(
      helpers.raceCanDeal(races, inventoryOf("mla"), "gwaio_upgrade_ant", [
        { id: "gwaio_upgrade_ant", units: [gwoUnit.ant] },
      ]),
      true
    );
  });

  it("deals a card naming a race unit to that race alone, whatever its id", () => {
    const shank = [
      {
        id: "mym_upgrade_shank",
        units: [[FIXTURE_RACE.units.fxTank]],
      },
    ];

    assert.equal(
      helpers.raceCanDeal(
        races,
        inventoryOf("fixture"),
        "mym_upgrade_shank",
        shank
      ),
      true
    );
    assert.equal(
      helpers.raceCanDeal(
        races,
        inventoryOf("mla"),
        "mym_upgrade_shank",
        shank
      ),
      false
    );
    assert.equal(
      helpers.raceCanDeal(races, inventoryOf("fixture"), "bot_card", [
        { id: "bot_card", units: [[gwoUnit.dox], gwoUnit.ant] },
      ]),
      true
    );
  });

  it("deals a card whose entry lists races to those races alone", () => {
    const deal = (race, id, entry) =>
      helpers.raceCanDeal(races, inventoryOf(race), id, [
        Object.assign({ id: id }, entry),
      ]);

    // MLA only, whatever its id.
    assert.equal(
      deal("mla", "mym_ant_health", { units: [gwoUnit.ant], races: ["mla"] }),
      true
    );
    assert.equal(
      deal("fixture", "mym_ant_health", {
        units: [gwoUnit.ant],
        races: ["mla"],
      }),
      false
    );
    // In place of the _upgrade_ rule, and trimmed and case-blind.
    assert.equal(
      deal("fixture", "gwaio_upgrade_ant", {
        units: [gwoUnit.ant],
        races: [" Fixture ", "mla"],
      }),
      true
    );
    assert.equal(
      deal("mla", "gwaio_upgrade_ant", {
        units: [gwoUnit.ant],
        races: ["fixture"],
      }),
      false
    );
    // A listed race still needs a unit in a cell it fills.
    assert.equal(
      deal("fixture", "mym_dox_health", {
        units: [gwoUnit.dox],
        races: ["fixture"],
      }),
      false
    );
    // No list: the rules above.
    assert.equal(
      deal("fixture", "gwaio_upgrade_ant", { units: [gwoUnit.ant] }),
      false
    );
  });

  it("sees an entry pushed, or changed, after an earlier deal", () => {
    const list = [{ id: "bot_card", units: [gwoUnit.dox] }];
    const fixture = inventoryOf("fixture");

    assert.equal(helpers.raceCanDeal(races, fixture, "late_card", list), true);
    list.push({ id: "late_card", units: [gwoUnit.dox] });
    assert.equal(helpers.raceCanDeal(races, fixture, "late_card", list), false);
    list[1].units = [gwoUnit.ant];
    assert.equal(helpers.raceCanDeal(races, fixture, "late_card", list), true);
    list[1] = { id: "late_card", units: [gwoUnit.dox] };
    assert.equal(helpers.raceCanDeal(races, fixture, "late_card", list), false);
    list[1].units.push(gwoUnit.ant);
    assert.equal(helpers.raceCanDeal(races, fixture, "late_card", list), true);
    list[0] = { id: "swapped_card", units: [gwoUnit.ant] };
    assert.equal(helpers.raceCanDeal(races, fixture, "late_card", list), true);
    assert.equal(helpers.raceCanDeal(races, fixture, "bot_card", list), true);
    assert.equal(
      helpers.raceCanDeal(races, fixture, "constructor", list),
      true
    );
  });

  it("withholds the _upgrade_ cards from a race, the commander upgrades excepted", () => {
    assert.equal(
      helpers.raceCanDeal(
        races,
        inventoryOf("fixture"),
        "gwaio_upgrade_ant",
        []
      ),
      false
    );
    assert.equal(
      helpers.raceCanDeal(races, inventoryOf("mla"), "gwaio_upgrade_ant", []),
      true
    );
    assert.equal(helpers.mlaOnlyCard("gwaio_upgrade_ant"), true);
    assert.equal(helpers.mlaOnlyCard("gwaio_start_paratrooper"), false);
    assert.equal(helpers.mlaOnlyCard("gwaio_protocol_killswitch"), false);
    assert.equal(helpers.mlaOnlyCard("gwaio_upgrade_subcommander_1"), false);
    assert.equal(
      helpers.mlaOnlyCard("gwaio_upgrade_ubercannon_structure"),
      false
    );
    assert.equal(helpers.mlaOnlyCard("gwc_combat_bots"), false);
    assert.equal(
      helpers.raceCanDeal(
        races,
        inventoryOf("fixture"),
        "gwaio_upgrade_ubercannon_structure",
        [{ id: "gwaio_upgrade_ubercannon_structure", units: [gwoUnit.ant] }]
      ),
      true
    );
  });

  describe("upgradeMods", () => {
    const mods = [
      { file: gwoUnit.ant, path: "max_health", op: "multiply", value: 2 },
      null,
    ];
    const kept = [Object.assign({ stockOnly: true }, mods[0]), null];

    it("marks an MLA player's upgrade card's mods stockOnly, as copies", () => {
      const marked = helpers.upgradeMods(
        races,
        inventoryOf(undefined),
        "gwaio_upgrade_ant",
        cardsToUnits,
        mods
      );
      assert.deepEqual(marked, kept);
      assert.equal(mods[0].stockOnly, undefined);
    });

    it("leaves a race player's, a commander upgrade's, and any other card's", () => {
      const of = (race, id) =>
        helpers.upgradeMods(races, inventoryOf(race), id, cardsToUnits, mods);
      assert.equal(of("fixture", "gwaio_upgrade_ant"), mods);
      assert.equal(of("mla", "gwaio_upgrade_subcommander_1"), mods);
      assert.equal(of("mla", "gwaio_upgrade_ubercannon_structure"), mods);
      assert.equal(of("mla", "gwc_combat_vehicles"), mods);
      assert.equal(of("mla", undefined), mods);
    });

    it("keeps the deal rule's exceptions: an entry's races, or a foreign unit", () => {
      const of = (entry) =>
        helpers.upgradeMods(
          races,
          inventoryOf("mla"),
          "gwaio_upgrade_ant",
          [entry],
          mods
        );
      const id = "gwaio_upgrade_ant";
      assert.equal(of({ id, units: [gwoUnit.ant], races: ["mla"] }), mods);
      assert.equal(of({ id, units: [FIXTURE_RACE.units.fxTank] }), mods);
      assert.deepEqual(of({ id, units: [gwoUnit.ant] }), kept);
      assert.deepEqual(
        helpers.upgradeMods(races, inventoryOf("mla"), id, undefined, mods),
        kept
      );
    });

    it("keeps an exception in the card's tags for an apply with no entry", () => {
      const tags = { global: { playerRace: "mla" } };
      const inventory = {
        getTag: (context, name) => (tags[context] || {})[name],
        setTag: (context, name, value) => {
          tags[context] = Object.assign({}, tags[context], { [name]: value });
        },
      };
      const id = "gwaio_upgrade_ant";
      const of = (table) =>
        helpers.upgradeMods(races, inventory, id, table, mods);

      assert.deepEqual(of([{ id, units: [gwoUnit.ant] }]), kept);
      assert.equal(tags[id], undefined);
      assert.equal(of([{ id, units: [gwoUnit.ant], races: ["mla"] }]), mods);
      assert.equal(tags[id].gwoUpgradeExcepted, true);
      assert.equal(of(undefined), mods);
      assert.equal(of([{ id: "tank_card", units: [gwoUnit.ant] }]), mods);
      assert.deepEqual(of([{ id, units: [gwoUnit.ant] }]), kept);
      assert.equal(tags[id].gwoUpgradeExcepted, false);
      assert.deepEqual(of(undefined), kept);
    });

    it("carries the exception into the tags a copy's apply restores", () => {
      const id = "gwaio_upgrade_ant";
      const saved = { [id]: { level: 2 } };
      helpers.carryUpgradeTag(
        { [id]: { gwoUpgradeExcepted: true } },
        saved,
        id
      );
      assert.deepEqual(saved, { [id]: { level: 2, gwoUpgradeExcepted: true } });

      const none = {};
      helpers.carryUpgradeTag({ [id]: { level: 3 } }, none, id);
      helpers.carryUpgradeTag({}, none, id);
      assert.deepEqual(none, {});
    });
  });

  it("withholds the shipped MLA-only tech cards from a race through their entries", () => {
    const shipped = loadCouiModule(
      "coui://ui/mods/com.pa.quitch.gwaioverhaul/gw_play/card_units.js"
    ).cards;
    for (const id of [
      "gwaio_protocol_killswitch",
      "gwaio_enable_planetaryradar",
    ]) {
      const entry = shipped.find((card) => card.id === id);
      assert.deepEqual(entry.races, ["mla"], id);
      assert.equal(
        helpers.raceCanDeal(races, inventoryOf("fixture"), id, shipped),
        false,
        id
      );
      assert.equal(
        helpers.raceCanDeal(races, inventoryOf("mla"), id, shipped),
        true,
        id
      );
    }
  });

  it("raceLocksLoadout locks nothing for MLA or an unknown race without a races list", () => {
    for (const id of mlaOnlyLoadouts.concat(["gwaio_upgrade_ant"])) {
      assert.equal(helpers.raceLocksLoadout("mla", id), false, id);
      assert.equal(helpers.raceLocksLoadout(undefined, id), false, id);
      assert.equal(helpers.raceLocksLoadout("", id), false, id);
    }
  });

  it("raceLocksLoadout locks GWO's MLA-only loadouts for a race, with or without a scene's entries", () => {
    const sceneEntries = mlaOnlyLoadouts.map((id) => ({ id }));
    for (const id of mlaOnlyLoadouts) {
      assert.equal(helpers.raceLocksLoadout("fixture", id), true, id);
      assert.equal(
        helpers.raceLocksLoadout("fixture", id, sceneEntries),
        true,
        id
      );
    }
    assert.equal(
      helpers.raceLocksLoadout("fixture", "gwaio_upgrade_ant"),
      true
    );
    assert.equal(
      helpers.raceLocksLoadout("fixture", "gwaio_upgrade_subcommander_1"),
      false
    );
    assert.equal(
      helpers.raceLocksLoadout("fixture", "gwaio_upgrade_ubercannon_structure"),
      false
    );
    assert.equal(
      helpers.raceLocksLoadout("fixture", "gwc_start_subcdr"),
      false
    );
    assert.equal(
      helpers.raceLocksLoadout("fixture", "gwaio_start_lucky"),
      false
    );
  });

  it("raceLocksLoadout reads the races a loadout's own entry names", () => {
    const entries = [
      { id: "mym_start_legion", races: [" Legion "] },
      { id: "gwaio_start_paratrooper", races: ["mla", "legion"] },
      { id: "mym_start_nobody", races: [] },
      { id: "mym_start_plain" },
    ];
    const locks = (race, id) => helpers.raceLocksLoadout(race, id, entries);

    assert.equal(locks("legion", "mym_start_legion"), false);
    assert.equal(locks("LEGION", "mym_start_legion"), false);
    assert.equal(locks("mla", "mym_start_legion"), true);
    assert.equal(locks("bugs", "mym_start_legion"), true);
    assert.equal(locks("legion", "gwaio_start_paratrooper"), false);
    assert.equal(locks("bugs", "gwaio_start_paratrooper"), true);
    assert.equal(locks("mla", "mym_start_nobody"), true);
    assert.equal(locks("legion", "mym_start_plain"), false);
    assert.equal(locks("legion", "gwaio_start_nomad"), true);
    assert.equal(locks(undefined, "mym_start_legion"), false);
  });

  it("raceLocksLoadout skips an entry without a races list", () => {
    const entries = [
      null,
      { id: "mym_start_drop", races: "legion" },
      { id: "mym_start_drop", races: ["legion"] },
    ];

    assert.equal(
      helpers.raceLocksLoadout("bugs", "mym_start_drop", entries),
      true
    );
    assert.equal(
      helpers.raceLocksLoadout("legion", "mym_start_drop", entries),
      false
    );
  });

  it("loadoutEntries joins a scene's unlocked and locked loadout lists", () => {
    const one = { id: "a_start_one" };
    const two = { id: "a_start_two" };

    assert.deepEqual(
      helpers.loadoutEntries({
        gwoStartingCards: [one],
        gwoNewStartCards: [two],
      }),
      [one, two]
    );
    assert.deepEqual(helpers.loadoutEntries({ gwoNewStartCards: [two] }), [
      two,
    ]);
    assert.deepEqual(helpers.loadoutEntries({ gwoStartingCards: "x" }), []);
    assert.deepEqual(helpers.loadoutEntries(undefined), []);
  });

  const raceList = [{ id: "mla" }, { id: "legion" }, { id: "bugs" }];
  const compatibleIds = (cardId, list, entries) =>
    helpers.compatibleRaces(cardId, list, entries).map((race) => race.id);

  it("compatibleRaces offers a loadout to the races its entry names", () => {
    const entries = [{ id: "mym_start_legion", races: ["legion"] }];

    assert.deepEqual(compatibleIds("mym_start_legion", raceList, entries), [
      "legion",
    ]);
    assert.deepEqual(compatibleIds("mym_start_legion", raceList), [
      "mla",
      "legion",
      "bugs",
    ]);
  });

  it("compatibleRaces offers a general loadout to every race", () => {
    for (const id of ["gwaio_start_lucky", "gwaio_upgrade_subcommander_1"]) {
      assert.deepEqual(compatibleIds(id, raceList), ["mla", "legion", "bugs"]);
    }
  });

  it("compatibleRaces offers an MLA-only loadout to MLA alone", () => {
    for (const id of ["gwaio_start_paratrooper", "gwaio_upgrade_ant"]) {
      assert.deepEqual(compatibleIds(id, raceList), ["mla"]);
    }
  });

  it("compatibleRaces returns nothing for no races, and skips an empty entry", () => {
    assert.deepEqual(compatibleIds("gwaio_start_lucky", []), []);
    assert.deepEqual(compatibleIds("gwaio_start_lucky", undefined), []);
    assert.deepEqual(
      compatibleIds("gwaio_start_lucky", [null, { id: "mla" }]),
      ["mla"]
    );
  });

  it("applyRaceToSubcommander gives a race Sub Commander the race and one of its commanders", () => {
    const subcommander = {
      name: "x",
      commander: "/pa/units/commanders/v.json",
    };

    helpers.applyRaceToSubcommander(
      subcommander,
      races,
      "fixture",
      predictableRng()
    );
    assert.equal(subcommander.race, "fixture");
    assert.equal(
      subcommander.commander,
      "/pa/units/commanders/fx_alpha/fx_alpha.json"
    );

    const mla = { name: "y", commander: "v" };
    helpers.applyRaceToSubcommander(mla, races, "mla", predictableRng());
    assert.deepEqual(mla, { name: "y", commander: "v" });
  });

  it("buildGeneralCommanderMinions passes the race through", () => {
    const minions = helpers.buildGeneralCommanderMinions({
      minionPool: [{ name: "m", commander: "v", personality: {} }],
      gwoSettings: {},
      gwoAI: {},
      gwoCard: { uniqueValue: () => 1 },
      races: races,
      race: "fixture",
      rng: {
        stream: () => ({
          pick: (list) => list[0],
          stream: () => predictableRng(),
        }),
      },
    });

    assert.equal(minions.length, 2);
    assert.equal(minions[0].minion.race, "fixture");
    assert.equal(
      minions[0].minion.commander,
      "/pa/units/commanders/fx_alpha/fx_alpha.json"
    );
  });
});

describe("explorationDealtNothing", () => {
  const game = (turnState, currentStar) => ({
    turnState: () => turnState,
    currentStar: () => currentStar,
  });
  const star = (cards) => ({ cardList: () => cards });

  it("is true when the live exploration at this star holds no card", () => {
    assert.equal(
      helpers.explorationDealtNothing(game("explore", 4), 4, star([]), false),
      true
    );
  });

  it("is false once a card was dealt", () => {
    assert.equal(
      helpers.explorationDealtNothing(
        game("explore", 4),
        4,
        star([{ id: "gwc_minion" }]),
        false
      ),
      false
    );
  });

  it("is false when the turn has moved on or to another star", () => {
    assert.equal(
      helpers.explorationDealtNothing(game("end", 4), 4, star([]), false),
      false
    );
    assert.equal(
      helpers.explorationDealtNothing(game("explore", 5), 4, star([]), false),
      false
    );
  });

  it("is false while replaying a host action", () => {
    assert.equal(
      helpers.explorationDealtNothing(game("explore", 4), 4, star([]), true),
      false
    );
  });
});
