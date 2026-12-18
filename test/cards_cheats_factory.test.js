"use strict";

// gw_play/cards_cheats.js installs model.cheats.testCards and
// model.cheats.giveCard. Both deal from GWO's deck rather than the base game's,
// which is the whole reason they are overridden - so what these pin is that the
// deck, the slot bookkeeping and the co-op guards are GWO's.

const { describe, it, afterEach, mock } = require("node:test");
const assert = require("node:assert/strict");

const {
  loadCouiModule,
  registerModuleStub,
} = require("../scripts/lib/amd-loader.js");
const {
  createGlobalStubs,
  trackActive,
} = require("../scripts/lib/global-stubs.js");
const {
  installFakeJQuery,
  makeDeferred,
} = require("../scripts/lib/fake-jquery.js");

// The viewers' snapshots, as the run's calls record them.
let publishLog = [];
registerModuleStub(
  "coui://ui/mods/com.pa.quitch.gwaioverhaul/gw_play/coop_publish.js",
  {
    hold: () => {
      publishLog.push(["hold"]);
      return () => publishLog.push(["release"]);
    },
    publish: (reason) => publishLog.push(["publish", reason]),
  }
);

const makeFactory = loadCouiModule(
  "coui://ui/mods/com.pa.quitch.gwaioverhaul/gw_play/cards_cheats.js"
);

// A jQuery promise, as dealCard returns, settled on a later turn. $.when waits
// only for a promise with a promise() method, and a deal already settled would
// land ahead of an apply that did not wait for it.
function laterDeal(settle) {
  const deferred = makeDeferred();
  setImmediate(() => settle(deferred));
  return deferred.promise();
}

// An inventory whose card list is a callable observable, as the base game's is.
// applyCards records the hand it applied, then calls done on a later turn, as
// the real pass does, or keeps it in `held` when the test finishes the apply
// itself.
function makeInventory(maxCards, initial, holdApply) {
  const list = (initial || []).slice();
  const cards = function () {
    return list;
  };
  cards.push = (card) => list.push(card);

  return {
    cards,
    maxCards: () => maxCards,
    applied: 0,
    appliedHands: [],
    held: [],
    applyCards(done) {
      this.applied += 1;
      this.appliedHands.push(list.map((card) => card.id));
      if (holdApply) {
        this.held.push(done);
      } else if (done) {
        setImmediate(done);
      }
    },
  };
}

function setup(overrides = {}) {
  const options = Object.assign(
    {
      gwoCards: ["gwc_combat_bots", "gwc_orbital"],
      giveCardId: "gwc_combat_bots",
      isViewer: false,
      isHost: true,
      campaignActive: true,
      maxCards: 10,
      startingCards: [],
      currentStar: 2,
      playerFaction: 0,
      commanderNames: {},
      missing: [],
      holdApply: false,
      allyBrain: "Titans",
      clients: [
        { id: "host", name: "host", role: "host" },
        { id: "alice", name: "alice", role: "viewer" },
      ],
    },
    overrides
  );

  const calls = {
    dealt: [],
    snapshots: [],
    saves: [],
    aiDeals: [],
    penchants: [],
    brains: [],
  };
  publishLog = [];
  Object.defineProperty(calls, "snapshots", {
    get: () =>
      publishLog
        .filter((entry) => entry[0] === "publish")
        .map((entry) => entry[1]),
  });

  const inventory = makeInventory(
    options.maxCards,
    options.startingCards,
    options.holdApply
  );
  const factions = [
    { minions: [{ name: "Able", commander: "/pa/units/x.json" }] },
    { minions: [{ name: "Baker" }] },
    {
      minions: [
        { name: "Swarm", personality: { works_with_queller: false } },
        { name: "Uber", personality: { works_with_queller: true } },
      ],
    },
  ];

  const stubs = createGlobalStubs();
  installFakeJQuery(stubs);
  stubs.setGlobal("requireGW", (ids, done) =>
    done({ colonel: "/pa/units/colonel.json", angel: "/pa/units/angel.json" })
  );
  stubs.setGlobal("CommanderUtility", {
    bySpec: { getObjectName: (spec) => options.commanderNames[spec] },
  });
  stubs.setGlobal("model", {
    cheats: { giveCardId: () => options.giveCardId },
    isCampaignViewer: () => options.isViewer,
    isCampaignHost: () => options.isHost,
    gwCampaignActive: () => options.campaignActive,
    gwCampaignConnectedClients: () => options.clients,
    gwoCards: options.gwoCards,
  });

  makeFactory({
    game: { currentStar: () => options.currentStar },
    galaxy: { stars: () => [{ id: 0 }, { id: 1 }, { id: 2 }] },
    inventory,
    gwoSettings: { penchant: "artillery" },
    playerFaction: options.playerFaction,
    gwoDeal: {
      dealCard: (request) => {
        calls.dealt.push(request);
        return laterDeal((deferred) =>
          options.missing.includes(request.id)
            ? deferred.reject(new Error("GWO card not found: " + request.id))
            : deferred.resolve({ id: request.id })
        );
      },
    },
    gwoAI: {
      name: "ai",
      aiInUse: (alignment, race) => {
        calls.brains.push([alignment, race]);
        return options.allyBrain;
      },
      quellerCompatibleMinions: (minions) =>
        minions.filter((minion) => minion.personality.works_with_queller),
    },
    races: { raceOf: () => "mla" },
    GWFactions: factions,
    gwoSave: (game, flag) => calls.saves.push(flag),
    cards: ["deck"],
    loaded: { loaded: true },
    dealCardToSelectableAI: (flag) => {
      calls.aiDeals.push(flag);
      publishLog.push(["deal"]);
      return Promise.resolve();
    },
    helpers: {
      // The real one rewrites the sub-commander in place, which is what makes
      // the clone in dealSubCommander load-bearing.
      applyRaceToSubcommander: (subcommander) => subcommander,
      applyPenchantToSubcommander: (subcommander, settings, ai) => {
        subcommander.penchant = settings.penchant;
        calls.penchants.push([subcommander, settings, ai]);
      },
    },
  });

  return {
    inventory,
    factions,
    calls,
    options,
    restore: () => stubs.restoreGlobals(),
  };
}

const { build, current } = trackActive(setup);

// Neither cheat returns anything, so the chain is drained rather than awaited.
async function flush() {
  for (let turn = 0; turn < 6; turn++) {
    await new Promise((resolve) => setImmediate(resolve));
  }
}

const testCards = () => global.model.cheats.testCards();
const giveCard = () => global.model.cheats.giveCard();

const dealtIds = (calls) => calls.dealt.map((request) => request.id);

afterEach(() => {
  mock.restoreAll();
});

async function capture(stream, run) {
  const mocked = mock.method(console, stream, () => {});
  await run();
  return mocked.mock.calls.map((call) => call.arguments.join(" "));
}

// A save between applyCards' buff and dull phases keeps the loadout's
// buffCount, and the war then loads without the loadout's units (#358).
async function assertFinishesAfterApply(cheat, snapshotName) {
  const { inventory, calls } = build({ holdApply: true });

  cheat();
  await flush();

  assert.equal(inventory.held.length, 1);
  assert.equal(typeof inventory.held[0], "function");
  assert.deepEqual(calls.aiDeals, []);
  assert.deepEqual(calls.snapshots, []);
  assert.deepEqual(calls.saves, []);

  inventory.held[0]();
  await flush();

  assert.deepEqual(calls.aiDeals, [false]);
  assert.deepEqual(calls.snapshots, [snapshotName]);
  assert.deepEqual(calls.saves, [true]);
}

describe("cheats install", () => {
  it("replaces both cheats so they deal from GWO's deck", () => {
    build();
    assert.equal(typeof global.model.cheats.testCards, "function");
    assert.equal(typeof global.model.cheats.giveCard, "function");
  });
});

describe("cheats testCards", () => {
  it("deals every card in GWO's deck at the current star", async () => {
    const { calls } = build();

    testCards();
    await flush();

    assert.deepEqual(dealtIds(calls), ["gwc_combat_bots", "gwc_orbital"]);
    // The star the player is standing on, not the first in the galaxy.
    assert.deepEqual(calls.dealt[0].star, { id: 2 });
    assert.equal(calls.dealt[0].inventory, current().inventory);
  });

  it("adds each dealt card and applies the inventory once, after them all", async () => {
    const { inventory } = build();

    testCards();
    await flush();

    assert.deepEqual(
      inventory.cards().map((card) => card.id),
      ["gwc_combat_bots", "gwc_orbital"]
    );
    assert.deepEqual(inventory.appliedHands, [
      ["gwc_combat_bots", "gwc_orbital"],
    ]);
  });

  // $.when rejects on the first failed deal, so without settling each one the
  // cards already pushed into the hand would never be applied.
  it("applies the cards that dealt when another deal fails", async () => {
    const { inventory, calls } = build({
      gwoCards: ["gwc_combat_bots", "gwc_missing", "gwc_orbital"],
      missing: ["gwc_missing"],
    });

    const errors = await capture("error", async () => {
      testCards();
      await flush();
    });

    assert.deepEqual(
      inventory.cards().map((card) => card.id),
      ["gwc_combat_bots", "gwc_orbital"]
    );
    assert.deepEqual(inventory.appliedHands, [
      ["gwc_combat_bots", "gwc_orbital"],
    ]);
    assert.match(errors[0], /GWO card not found: gwc_missing/);
    assert.deepEqual(calls.snapshots, []);
    assert.deepEqual(calls.saves, []);
  });

  it("re-deals to the selectable AI, broadcasts and saves once", async () => {
    const { calls } = build();

    testCards();
    await flush();

    assert.deepEqual(calls.aiDeals, [false]);
    assert.deepEqual(calls.snapshots, ["gwo_cheat_test_cards"]);
    assert.deepEqual(calls.saves, [true]);
  });

  it("re-deals, broadcasts and saves only once the apply has finished", () =>
    assertFinishesAfterApply(testCards, "gwo_cheat_test_cards"));

  // The re-deal publishes the star cards; held, the cheat's snapshot is the
  // one that goes out.
  it("holds the viewers' snapshot across the re-deal, then saves", async () => {
    const { calls } = build();

    testCards();
    await flush();

    assert.deepEqual(publishLog, [
      ["hold"],
      ["deal"],
      ["publish", "gwo_cheat_test_cards"],
      ["release"],
    ]);
    assert.deepEqual(calls.saves, [true]);
  });

  it("releases the hold without publishing in a solo war", async () => {
    build({ isHost: false, campaignActive: false });

    testCards();
    await flush();

    assert.deepEqual(publishLog, [["hold"], ["deal"], ["release"]]);
  });

  // The base game logs an error for a snapshot sent with no co-op session to
  // receive it.
  it("saves without broadcasting in a solo war", async () => {
    const { calls } = build({ isHost: false, campaignActive: false });

    testCards();
    await flush();

    assert.deepEqual(calls.snapshots, []);
    assert.deepEqual(calls.saves, [true]);
  });

  it("saves without broadcasting while the host is disconnected", async () => {
    const { calls } = build({ campaignActive: false });

    testCards();
    await flush();

    assert.deepEqual(calls.snapshots, []);
    assert.deepEqual(calls.saves, [true]);
  });

  it("checks every faction's minion commanders without touching the hand", async () => {
    const { inventory } = build({ gwoCards: ["gwc_minion"] });
    let pushes = 0;
    const push = inventory.cards.push;
    inventory.cards.push = (card) => {
      pushes += 1;
      return push(card);
    };

    const errors = await capture("error", async () => {
      testCards();
      await flush();
    });

    assert.deepEqual(errors, [
      "Minion commander unit spec /pa/units/x.json invalid",
    ]);
    assert.equal(pushes, 1);
    assert.deepEqual(
      inventory.cards().map((card) => card.id),
      ["gwc_minion"]
    );
  });

  it("accepts a minion commander the game knows", async () => {
    build({
      gwoCards: ["gwc_minion"],
      commanderNames: { "/pa/units/x.json": "X" },
    });

    const errors = await capture("error", async () => {
      testCards();
      await flush();
    });

    assert.deepEqual(errors, []);
  });

  // A slot card is stamped unique, so it stacks rather than being rejected as a
  // duplicate of the last one.
  it("stamps a card slot unique and lets it overflow", async () => {
    const { inventory } = build({ gwoCards: ["gwc_add_card_slot"] });

    const errors = await capture("error", async () => {
      testCards();
      await flush();
    });

    const slot = inventory.cards()[0];
    assert.equal(slot.allowOverflow, true);
    assert.equal(typeof slot.unique, "number");
    assert.deepEqual(errors, []);
  });

  // A hand already over the limit needs a slot card per surplus card, or every
  // later deal in the sweep is rejected for want of room.
  it("buys a card slot for every card the hand is over its limit", async () => {
    const { calls } = build({
      maxCards: 0,
      startingCards: [{ id: "a" }, { id: "b" }, { id: "c" }],
      gwoCards: [],
    });

    testCards();
    await flush();

    // maxCards() + 1, because the start card does not use a slot.
    assert.deepEqual(dealtIds(calls), [
      "gwc_add_card_slot",
      "gwc_add_card_slot",
    ]);
  });

  it("buys no slots for a hand inside its limit", async () => {
    const { calls } = build({
      maxCards: 10,
      startingCards: [{ id: "a" }],
      gwoCards: [],
    });

    testCards();
    await flush();

    assert.deepEqual(dealtIds(calls), []);
  });

  // Viewers have no deck of their own to test and no authority to save.
  it("refuses to run for a co-op viewer", async () => {
    const { calls } = build({ isViewer: true });

    const errors = await capture("error", async () => {
      testCards();
      await flush();
    });

    assert.deepEqual(calls.dealt, []);
    assert.deepEqual(calls.saves, []);
    assert.match(
      errors[0],
      /cheats.testCards is unavailable for co-op viewers/
    );
  });
});

describe("cheats giveCard", () => {
  it("deals the named card and applies it", async () => {
    const { calls, inventory } = build({ giveCardId: "gwc_orbital" });

    giveCard();
    await flush();

    assert.deepEqual(dealtIds(calls), ["gwc_orbital"]);
    assert.deepEqual(
      inventory.cards().map((card) => card.id),
      ["gwc_orbital"]
    );
    assert.equal(inventory.applied, 1);
    assert.deepEqual(calls.aiDeals, [false]);
    assert.deepEqual(calls.snapshots, ["gwo_cheat_give_card"]);
    assert.deepEqual(calls.saves, [true]);
  });

  it("re-deals, broadcasts and saves only once the apply has finished", () =>
    assertFinishesAfterApply(giveCard, "gwo_cheat_give_card"));

  it("saves without broadcasting in a solo war", async () => {
    const { calls } = build({ isHost: false, campaignActive: false });

    giveCard();
    await flush();

    assert.deepEqual(calls.snapshots, []);
    assert.deepEqual(calls.saves, [true]);
  });

  it("names a card it cannot find rather than dealing nothing quietly", async () => {
    const { calls } = build({ giveCardId: "gwc_not_a_card" });

    const errors = await capture("error", async () => {
      giveCard();
      await flush();
    });

    assert.deepEqual(calls.dealt, []);
    assert.deepEqual(errors, ["Unable to find a card called gwc_not_a_card"]);
  });

  // The minion card carries a sub-commander drawn from the player's own
  // faction, with the war's penchant applied - not a bare card.
  it("draws a sub-commander for the minion card", async () => {
    const { calls, inventory } = build({
      gwoCards: ["gwc_minion"],
      giveCardId: "gwc_minion",
    });

    giveCard();
    await flush();

    const card = inventory.cards()[0];
    assert.equal(card.minion.name, "Able");
    assert.equal(typeof card.unique, "number");
    assert.equal(calls.penchants.length, 1);
    assert.deepEqual(calls.penchants[0][1], { penchant: "artillery" });
  });

  it("draws the sub-commander from the player's own faction", async () => {
    const { inventory } = build({
      gwoCards: ["gwc_minion"],
      giveCardId: "gwc_minion",
      playerFaction: 1,
    });

    giveCard();
    await flush();

    assert.equal(inventory.cards()[0].minion.name, "Baker");
  });

  // The Sub Commander card deals only the personalities Queller has orders
  // for when the Sub Commander brain is Queller. The cheat must draw from the
  // same pool, or a test starts from a pair that play never produces.
  it("draws from the Queller pool when the Sub Commander brain is Queller", async () => {
    const pools = [];
    mock.method(global._, "sample", (pool) => {
      pools.push(pool.map((minion) => minion.name));
      return pool[0];
    });
    const { calls, inventory } = build({
      gwoCards: ["gwc_minion"],
      giveCardId: "gwc_minion",
      playerFaction: 2,
      allyBrain: "Queller",
    });

    giveCard();
    await flush();

    assert.deepEqual(pools, [["Uber"]]);
    assert.equal(inventory.cards()[0].minion.name, "Uber");
    assert.deepEqual(calls.brains, [["subcommander", "mla"]]);
  });

  it("draws from the whole pool on any other brain", async () => {
    const pools = [];
    mock.method(global._, "sample", (pool) => {
      pools.push(pool.map((minion) => minion.name));
      return pool[0];
    });
    build({
      gwoCards: ["gwc_minion"],
      giveCardId: "gwc_minion",
      playerFaction: 2,
      allyBrain: "Penchant",
    });

    giveCard();
    await flush();

    assert.deepEqual(pools, [["Swarm", "Uber"]]);
  });

  // Cloned, or the cheat would stamp the penchant onto the faction's own minion
  // and every later war in the session would inherit it.
  it("does not write the sub-commander back into the faction", async () => {
    const { inventory, factions } = build({
      gwoCards: ["gwc_minion"],
      giveCardId: "gwc_minion",
    });

    giveCard();
    await flush();

    assert.equal(inventory.cards()[0].minion.penchant, "artillery");
    assert.equal(factions[0].minions[0].penchant, undefined);
    assert.notEqual(inventory.cards()[0].minion, factions[0].minions[0]);
  });

  it("stamps a card slot unique and lets it overflow", async () => {
    const { inventory } = build({
      gwoCards: ["gwc_add_card_slot"],
      giveCardId: "gwc_add_card_slot",
    });

    giveCard();
    await flush();

    assert.equal(inventory.cards()[0].allowOverflow, true);
    assert.equal(typeof inventory.cards()[0].unique, "number");
  });

  it("refuses to run for a co-op viewer", async () => {
    const { calls } = build({ isViewer: true });

    const errors = await capture("error", async () => {
      giveCard();
      await flush();
    });

    assert.deepEqual(calls.dealt, []);
    assert.match(errors[0], /cheats.giveCard is unavailable for co-op viewers/);
  });
});
