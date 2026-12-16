"use strict";

// The host-side half of gw_play/cards_coop_star_cards.js: the factory that walks
// the galaxy, deals a card per viewer per selectable AI star, and writes the
// result to each viewer's co-op inventory record.
//
// The factory takes every collaborator through params except `model`, which is a
// gw_play scene global read at call time - so it is stubbed here the same way
// scripts/lib/ai-path-fixtures.js does. The pure predicates the factory delegates
// to are pinned separately in cards_coop_star_cards.test.js.

const { describe, it, before, after, afterEach, mock } = require("node:test");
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
  fakeBank,
  inventoryClass,
  viewer,
} = require("../scripts/lib/coop-fixtures.js");
const {
  installFakeLodashTimers,
} = require("../scripts/lib/fake-lodash-timers.js");
const {
  installFakeMessageChannel,
  soonTasks,
} = require("../scripts/lib/fake-message-channel.js");

// The sweep's lookup, answered by the stub model's canSelect.
registerModuleStub(
  "coui://ui/mods/com.pa.quitch.gwaioverhaul/shared/star_paths.js",
  { selectable: (model) => (index) => model.canSelect(index) }
);

const makeFactory = loadCouiModule(
  "coui://ui/mods/com.pa.quitch.gwaioverhaul/gw_play/cards_coop_star_cards.js"
);

// gwo_promise.js's inSeries yields through soon(), which posts to a
// MessageChannel.
const channelStubs = createGlobalStubs();
const channel = installFakeMessageChannel(channelStubs.setGlobal, {
  auto: true,
});
after(() => channelStubs.restoreGlobals());

// Hung off the game stub as a trap. model.game().inventory() is always the
// host's, so a per-player deal that reached for it would weight every viewer's
// pre-dealt card on the host's tech - see CLAUDE.md, "the inventory passed to it".
const HOST_CARDS = [{ id: "gwaio_host_only" }];

// Systems are built once per star list and handed back by reference, matching
// production: the factory calls model.galaxy.systems() repeatedly rather than
// caching a snapshot. `ai: null` is a star the player has already taken.
function galaxyFor(stars) {
  if (!stars.systems) {
    Object.defineProperty(stars, "systems", {
      value: stars.map((star) => ({
        star: { ai: () => (star.ai === undefined ? { id: "ai" } : star.ai) },
      })),
    });
  }
  return stars.systems;
}

// Everything the factory reads, defaulting to "one viewer, one selectable AI
// star, nothing dealt yet" so each test overrides only its own subject.
function setup(overrides = {}) {
  const options = Object.assign(
    {
      records: { alice: { id: "alice", inventory: { cards: [] } } },
      viewers: [viewer("alice")],
      stars: [{}],
      canSelect: () => true,
      treasureStar: undefined,
      staticTech: false,
      turn: 7,
      hostDealCount: 0,
      dealCount: () => 0,
      setupBlocked: false,
      turnState: "begin",
      campaignActive: true,
      isHost: true,
      perPlayerTech: true,
      onApply: null,
      onDeal: null,
      onUpsert: null,
      slowDeals: false,
      saveHangs: false,
      aiClients: [],
      aiDeciding: false,
      aiStarDealHeld: false,
    },
    overrides
  );

  const calls = {
    upserts: [],
    recordWrites: [],
    deals: [],
    saves: [],
    snapshots: [],
    publishes: [],
    bank: [],
    busy: [],
    holds: [],
    saveHolds: [],
  };

  const stubs = createGlobalStubs();
  stubs.setGlobal("model", {
    gwCampaignActive: () => options.campaignActive,
    isCampaignHost: () => options.isHost,
    gwCampaignPerPlayerTechCards: () => options.perPlayerTech,
    gwCampaignConnectedClients: () => options.viewers,
    gwCampaignPlayerSetupBlocked: () => options.setupBlocked,
    getCoopPlayerTechCardDealCount: (record) => options.dealCount(record),
    galaxy: { systems: () => galaxyFor(options.stars) },
    canSelect: (starIndex) => options.canSelect(starIndex),
    // A trap: every snapshot goes through publish, which coop_publish.js holds
    // until the viewers are level. See coop.md, "Publishing to viewers".
    sendCampaignSnapshot: (name, flag) => calls.snapshots.push([name, flag]),
  });

  const game = {
    findCoopPlayerInventoryData: (client) => options.records[client.id],
    upsertCoopPlayerInventoryData: (record) => {
      calls.upserts.push(record);
      options.records[record.id] = record;
      if (options.onUpsert) {
        options.onUpsert(record);
      }
      return true;
    },
    coopPlayerInventoryData: (next) => {
      if (next === undefined) {
        return Object.values(options.records);
      }
      calls.recordWrites.push(next);
      next.forEach((record) => {
        options.records[record.id] = record;
      });
      if (options.onUpsert) {
        options.onUpsert(next);
      }
      return undefined;
    },
    stats: () => ({ turns: () => options.turn }),
    hostTechCardDealCount: () => options.hostDealCount,
    turnState: () => options.turnState,
    inventory: () => ({ cards: () => HOST_CARDS }),
  };

  const coopStarCards = makeFactory({
    game,
    // The request carries no star index of its own, so the deal is identified
    // by the stream the factory asked for - which is keyed by exactly that.
    chooseCards: (request) => {
      calls.deals.push(request);
      if (options.onDeal) {
        options.onDeal(options);
      }
      const cards = [{ id: "card_for_" + request.rng.starIndex }];
      // The real deal can span ticks; a microtask-only stub finishes one
      // viewer's write before any other refresh gets to read the record.
      return options.slowDeals
        ? new Promise((resolve) => setTimeout(resolve, 5, cards))
        : Promise.resolve(cards);
    },
    GWInventory: inventoryClass({ onApply: options.onApply }),
    gwoStreams: {
      coopStarDealRng: (warRng, playerKey, starIndex, turn) => ({
        playerKey,
        starIndex,
        turn,
      }),
      coopPlayerKey: (record, client) => client.id,
    },
    warRng: { seed: "war" },
    gwoBank: fakeBank(calls),
    stockBank: {},
    gwoSettings: {
      treasureStar: options.treasureStar,
      replicateStars: options.replicateStars,
      staticTech: options.staticTech,
    },
    oweSave: (savedGame, flag) => {
      calls.saves.push(flag);
      return options.saveHangs ? new Promise(() => {}) : Promise.resolve();
    },
    holdSave: () => {
      calls.saveHolds.push("hold");
      return () => calls.saveHolds.push("release");
    },
    gwoTreasure: {
      isTreasureStar: (settings, starIndex) =>
        settings.treasureStar === starIndex,
    },
    aiClients: () => options.aiClients,
    aiDeciding: () => options.aiDeciding,
    aiStarDealHeld: () => options.aiStarDealHeld,
    busy: (value) => {
      calls.busy.push(value);
      if (options.busyThrows && options.busyThrows(calls.busy)) {
        throw new Error("busy subscriber");
      }
    },
    publish: (reason) => {
      calls.publishes.push(reason);
      calls.holds.push("publish");
    },
    hold: () => {
      calls.holds.push("hold");
      return () => calls.holds.push("release");
    },
  });

  return {
    coopStarCards,
    calls,
    options,
    restore: () => stubs.restoreGlobals(),
  };
}

const starsDealt = (calls) =>
  calls.deals.map((request) => request.rng.starIndex);

const cardIndexes = (record) => Object.keys(record.gwaioStarCards.cards);

const twoViewers = () => ({
  viewers: [viewer("alice"), viewer("bob")],
  records: {
    alice: { id: "alice", inventory: { cards: [] } },
    bob: { id: "bob", inventory: { cards: [] } },
  },
});

// An onDeal that, the first time it runs while armed, stands in for alice
// taking a tech card: her record is replaced, with a card added.
const alicePicks = (armed = () => true) => {
  let picked = false;
  return (opts) => {
    if (!picked && armed()) {
      picked = true;
      opts.records.alice = Object.assign({}, opts.records.alice, {
        inventory: { cards: [{ id: "gwc_picked" }] },
      });
    }
  };
};

// An onDeal that replaces alice's record with a JSON copy, as every
// coopHost.upsertRecord write does.
const aliceCopied = (opts) => {
  opts.records.alice = JSON.parse(JSON.stringify(opts.records.alice));
};

const { build, release } = trackActive(setup);

// Collects everything console.error emits, so the factory's swallow-and-log
// error path can be asserted rather than just not crashing.
afterEach(() => {
  mock.restoreAll();
});

async function captureErrors(run) {
  const errorMock = mock.method(console, "error", () => {});
  await run();
  return errorMock.mock.calls.map((call) => call.arguments[0]);
}

describe("coop star cards refresh - when it runs at all", () => {
  it("does nothing outside an active co-op campaign", async () => {
    for (const off of [
      { campaignActive: false },
      { isHost: false },
      { perPlayerTech: false },
    ]) {
      const { coopStarCards, calls } = build(off);
      await coopStarCards.refresh();
      assert.deepEqual(calls.deals, [], JSON.stringify(off));
      assert.deepEqual(calls.upserts, []);
      release();
    }
  });

  it("does nothing when no viewer is connected", async () => {
    const { coopStarCards, calls } = build({ viewers: [] });
    await coopStarCards.refresh();
    assert.deepEqual(starsDealt(calls), []);
  });

  it("ignores connected clients that are not viewers", async () => {
    const { coopStarCards, calls } = build({
      viewers: [{ id: "host", name: "host", role: "host" }],
    });
    await coopStarCards.refresh();
    assert.deepEqual(starsDealt(calls), []);
  });

  it("survives a campaign that has no client list yet", async () => {
    const { coopStarCards, calls } = build({ viewers: undefined });
    await coopStarCards.refresh();
    assert.deepEqual(starsDealt(calls), []);
  });

  // The catch-up guard. Its predicate is unit-tested on its own; what matters
  // here is that the factory consults it before dealing anything.
  it("does not deal while a viewer is behind the host's deal count", async () => {
    const { coopStarCards, calls } = build({
      hostDealCount: 3,
      dealCount: () => 1,
    });
    await coopStarCards.refresh();
    assert.deepEqual(starsDealt(calls), []);
    assert.deepEqual(calls.upserts, []);
  });

  it("does not deal mid-exploration", async () => {
    const { coopStarCards, calls } = build({ turnState: "explore" });
    await coopStarCards.refresh();
    assert.deepEqual(starsDealt(calls), []);
  });
});

describe("coop star cards refresh - co-op AI players", () => {
  const AI = { id: "gwo_ai_1", name: "AI1", role: "ai" };

  it("deals an AI player its own card on each star, with no viewer connected", async () => {
    const { coopStarCards, calls, options } = build({
      viewers: [],
      aiClients: [AI],
      records: { gwo_ai_1: { id: "gwo_ai_1", inventory: { cards: [] } } },
      stars: [{}, {}],
    });

    await coopStarCards.refresh();

    assert.deepEqual(starsDealt(calls), [0, 1]);
    assert.deepEqual(
      calls.deals.map((request) => request.rng.playerKey),
      ["gwo_ai_1", "gwo_ai_1"]
    );
    assert.deepEqual(cardIndexes(options.records.gwo_ai_1), ["0", "1"]);
  });

  // coop_publish.js drops a snapshot nobody is connected to receive.
  it("saves an AI player's cards and publishes, with no viewer connected", async () => {
    const { coopStarCards, calls } = build({
      viewers: [{ id: "host", name: "host", role: "host" }],
      aiClients: [AI],
      records: { gwo_ai_1: { id: "gwo_ai_1", inventory: { cards: [] } } },
    });

    await coopStarCards.refresh();

    assert.deepEqual(calls.saves, [false]);
    assert.deepEqual(calls.publishes, ["gwo_star_cards"]);
    assert.deepEqual(calls.snapshots, []);
  });

  it("waits while an AI player settles its deals", async () => {
    const { coopStarCards, calls } = build({
      aiClients: [AI],
      aiDeciding: true,
      records: {
        alice: { id: "alice", inventory: { cards: [] } },
        gwo_ai_1: { id: "gwo_ai_1", inventory: { cards: [] } },
      },
    });

    await coopStarCards.refresh();
    assert.deepEqual(starsDealt(calls), []);
  });

  // A re-deal owes every record, the AIs' included; the refresh settles an
  // AI's debt as it does a viewer's.
  it("settles an AI player's re-deal debt", async () => {
    const { coopStarCards, options } = build({
      viewers: [],
      aiClients: [AI],
      records: {
        gwo_ai_1: {
          id: "gwo_ai_1",
          inventory: { cards: [] },
          gwaioStarCards: {
            turn: 6,
            cards: { 0: { id: "old" } },
            redealOwed: true,
          },
        },
      },
    });

    await coopStarCards.refresh();

    const field = options.records.gwo_ai_1.gwaioStarCards;
    assert.equal(field.redealOwed, undefined);
    assert.deepEqual(field.cards, { 0: { id: "card_for_0" } });
  });

  it("says it is busy while a refresh runs", async () => {
    const { coopStarCards, calls } = build();
    const running = coopStarCards.refresh();
    assert.deepEqual(calls.busy, [true]);
    await running;
    assert.deepEqual(calls.busy, [true, false]);
  });

  // An AI player's pass can end as its re-deal starts: the pass's snapshot
  // then waits for the refresh's own.
  it("holds the viewers' snapshot from its start until it has published", async () => {
    const { coopStarCards, calls } = build();
    const running = coopStarCards.refresh();
    assert.deepEqual(calls.holds, ["hold"]);
    assert.deepEqual(calls.saveHolds, ["hold"]);
    await running;
    assert.deepEqual(calls.holds, ["hold", "publish", "release"]);
    assert.deepEqual(calls.saveHolds, ["hold", "release"]);
  });
});

describe("coop star cards refresh - which stars get a card", () => {
  it("deals one card per selectable AI star and stores them by index", async () => {
    const { coopStarCards, calls, options } = build({ stars: [{}, {}, {}] });

    await coopStarCards.refresh();

    assert.deepEqual(starsDealt(calls), [0, 1, 2]);
    assert.equal(calls.upserts.length, 1);
    assert.deepEqual(cardIndexes(options.records.alice), ["0", "1", "2"]);
    assert.equal(options.records.alice.gwaioStarCards.turn, 7);
    assert.deepEqual(options.records.alice.gwaioStarCards.cards["1"], {
      id: "card_for_1",
    });
  });

  it("skips stars the viewer cannot select and stars with no AI", async () => {
    const { coopStarCards, calls } = build({
      stars: [{}, { ai: null }, {}],
      canSelect: (starIndex) => starIndex !== 2,
    });

    await coopStarCards.refresh();

    assert.deepEqual(starsDealt(calls), [0]);
  });

  it("skips the treasure planet, whose offer is a loadout", async () => {
    const { coopStarCards, calls } = build({
      stars: [{}, {}],
      treasureStar: 1,
    });

    await coopStarCards.refresh();

    assert.deepEqual(starsDealt(calls), [0]);
  });

  it("skips a Replicate star, whose offer comes from its pool", async () => {
    const { coopStarCards, calls } = build({
      stars: [{}, {}],
      replicateStars: [0],
    });

    await coopStarCards.refresh();

    assert.deepEqual(starsDealt(calls), [1]);
  });

  it("fills only the gaps on a second refresh", async () => {
    const { coopStarCards, calls } = build({ stars: [{}, {}] });

    await coopStarCards.refresh();
    calls.deals.length = 0;
    await coopStarCards.refresh();

    assert.deepEqual(starsDealt(calls), []);
  });

  // The regression the redeal flag exists for: a viewer's advertised card must
  // not change while the host merely moves around the galaxy.
  it("replaces every card only when the host re-deals", async () => {
    const { coopStarCards, calls } = build({ stars: [{}, {}] });

    await coopStarCards.refresh();
    calls.deals.length = 0;
    await coopStarCards.refresh({ redeal: true });

    assert.deepEqual(starsDealt(calls), [0, 1]);
  });

  it("never re-deals in a war that froze its tech", async () => {
    const { coopStarCards, calls } = build({ stars: [{}], staticTech: true });

    await coopStarCards.refresh();
    calls.deals.length = 0;
    await coopStarCards.refresh({ redeal: true });

    assert.deepEqual(starsDealt(calls), []);
  });

  // Each records write re-renders every view bound to the records, so the
  // debt goes on in one write: every record, the disconnected viewer's too.
  it("owes the re-deal to every record in one write", async () => {
    const host = { id: "host", gwaioStarCards: { redealOwed: true } };
    const { coopStarCards, calls, options } = build({
      records: {
        alice: { id: "alice", inventory: { cards: [] } },
        bob: { id: "bob", inventory: { cards: [] } },
        host,
      },
      setupBlocked: true,
    });

    await coopStarCards.refresh({ redeal: true });

    assert.equal(calls.recordWrites.length, 1);
    assert.deepEqual(calls.upserts, []);
    assert.equal(options.records.alice.gwaioStarCards.redealOwed, true);
    assert.equal(options.records.bob.gwaioStarCards.redealOwed, true);
    assert.equal(options.records.host, host);
  });

  // Handing the outgoing card back to chooseCards is what lets the deck avoid
  // offering the same card twice in a row.
  it("offers the card being replaced back to the deal as a system card", async () => {
    const { coopStarCards, calls } = build({ stars: [{}] });

    await coopStarCards.refresh();
    const first = calls.deals[0];
    calls.deals.length = 0;
    await coopStarCards.refresh({ redeal: true });

    assert.deepEqual(first.systemCards, []);
    assert.deepEqual(calls.deals[0].systemCards, [{ id: "card_for_0" }]);
  });
});

describe("coop star cards refresh - what it writes", () => {
  // Without this the map grows for the whole war rather than shrinking with the
  // AI stars left to fight.
  it("drops the cards of stars the player has since taken", async () => {
    const { coopStarCards, options } = build({ stars: [{}, {}, {}] });

    await coopStarCards.refresh();
    assert.deepEqual(cardIndexes(options.records.alice), ["0", "1", "2"]);

    // Star 0 is now the player's, and a fourth star has come into reach - the
    // new card is what gives this pass anything to do at all.
    options.stars = [{ ai: null }, {}, {}, {}];
    await coopStarCards.refresh();

    assert.deepEqual(cardIndexes(options.records.alice), ["1", "2", "3"]);
  });

  it("does not write, save or broadcast when nothing changed", async () => {
    const { coopStarCards, calls } = build({ stars: [{}] });

    await coopStarCards.refresh();
    assert.equal(calls.upserts.length, 1);
    assert.deepEqual(calls.saves, [false]);
    assert.deepEqual(calls.publishes, ["gwo_star_cards"]);

    await coopStarCards.refresh();

    assert.equal(calls.upserts.length, 1);
    assert.deepEqual(calls.saves, [false]);
    assert.equal(calls.publishes.length, 1);
    assert.deepEqual(calls.snapshots, []);
  });

  it("leaves a viewer with no saved inventory alone", async () => {
    const { coopStarCards, calls } = build({
      viewers: [viewer("alice"), viewer("bob")],
      records: {
        alice: { id: "alice", inventory: { cards: [] } },
        bob: { id: "bob" },
      },
    });

    await coopStarCards.refresh();

    assert.deepEqual(
      calls.upserts.map((record) => record.id),
      ["alice"]
    );
  });

  it("keeps each viewer's cards on their own record", async () => {
    const { coopStarCards, calls } = build({
      viewers: [viewer("alice"), viewer("bob")],
      records: {
        alice: { id: "alice", inventory: { cards: [] } },
        bob: { id: "bob", inventory: { cards: [] } },
      },
    });

    await coopStarCards.refresh();

    assert.deepEqual(
      calls.upserts.map((record) => record.id),
      ["alice", "bob"]
    );
    // Each viewer deals from their own stream, or two viewers would be offered
    // the same card on the same star.
    assert.deepEqual(
      calls.deals.map((request) => request.rng.playerKey),
      ["alice", "bob"]
    );
  });

  // Dropping `inventory: inventory` from the chooseCards request leaves the
  // deal falling back to the host's, silently and with every other assertion
  // in this file still green.
  it("deals each viewer against their own saved cards, not the host's", async () => {
    const { coopStarCards, calls } = build({
      viewers: [viewer("alice"), viewer("bob")],
      records: {
        alice: {
          id: "alice",
          inventory: { cards: [{ id: "gwaio_alice_tech" }] },
        },
        bob: { id: "bob", inventory: { cards: [{ id: "gwaio_bob_tech" }] } },
      },
    });

    await coopStarCards.refresh();

    assert.deepEqual(
      calls.deals.map((request) => request.inventory.cards()),
      [[{ id: "gwaio_alice_tech" }], [{ id: "gwaio_bob_tech" }]]
    );
  });

  // The record is re-read at write time: chooseCards is async, so a catch-up
  // deal can land pendingTechCards on it while this pass deals, and writing
  // over the copy read before the deal would erase that offer. See coop.md,
  // "Per-player pre-dealt cards".
  it("keeps an offer a catch-up deal wrote while the deal was in flight", async () => {
    const offer = { star: 0, cards: [{ id: "gwc_catch_up" }], dealIndex: 3 };
    const { coopStarCards, options } = build({
      onDeal: (opts) => {
        opts.records.alice = Object.assign({}, opts.records.alice, {
          pendingTechCards: offer,
        });
      },
    });

    await coopStarCards.refresh();

    assert.deepEqual(options.records.alice.pendingTechCards, offer);
    assert.deepEqual(cardIndexes(options.records.alice), ["0"]);
  });

  // A tech choice in the window replaces the inventory the cards were dealt
  // against. That write queues the refresh that deals them again.
  it("skips a viewer whose inventory changed while the deal was in flight", async () => {
    const { coopStarCards, calls, options } = build(
      Object.assign(twoViewers(), { onDeal: alicePicks() })
    );

    await coopStarCards.refresh();

    assert.deepEqual(
      calls.upserts.map((record) => record.id),
      ["bob"]
    );
    assert.equal(options.records.alice.gwaioStarCards, undefined);

    calls.deals.length = 0;
    await coopStarCards.refresh();

    assert.deepEqual(
      calls.deals.map((request) => request.rng.playerKey),
      ["alice"]
    );
    assert.deepEqual(
      calls.deals[0].inventory.cards(),
      [{ id: "gwc_picked" }],
      "dealt against the new inventory"
    );
    assert.deepEqual(cardIndexes(options.records.alice), ["0"]);
  });

  it("writes nothing and publishes nothing when the only viewer's inventory changed", async () => {
    const { coopStarCards, calls } = build({ onDeal: alicePicks() });

    await coopStarCards.refresh();

    assert.deepEqual(calls.upserts, []);
    assert.deepEqual(calls.saves, []);
    assert.deepEqual(calls.publishes, []);
  });

  // Every write clones the record, so a new object with the same inventory is
  // not a change.
  it("still writes a viewer whose record was replaced with the same inventory", async () => {
    const { coopStarCards, options } = build({ onDeal: aliceCopied });

    await coopStarCards.refresh();

    assert.deepEqual(cardIndexes(options.records.alice), ["0"]);
  });

  // Stock stores inventory.save(), which carries GWInventory's methods, and
  // coopHost.upsertRecord's JSON copy drops them: same cards, no change.
  it("still writes a viewer whose methods were dropped from the inventory", async () => {
    const { coopStarCards, options } = build({
      records: {
        alice: {
          id: "alice",
          inventory: { cards: [{ id: "gwc_held" }], getTag: () => undefined },
        },
      },
      onDeal: aliceCopied,
    });

    await coopStarCards.refresh();

    assert.deepEqual(cardIndexes(options.records.alice), ["0"]);
  });

  it("deals a viewer no further stars once their cards change", async () => {
    const { coopStarCards, calls } = build(
      Object.assign(twoViewers(), { stars: [{}, {}, {}], onDeal: alicePicks() })
    );

    await coopStarCards.refresh();

    assert.deepEqual(
      calls.deals.map((request) => request.rng.playerKey),
      ["alice", "bob", "bob", "bob"]
    );
  });

  it("keeps a re-deal owed to a viewer skipped mid-deal", async () => {
    let picking = false;
    const { coopStarCards, calls, options } = build({
      onDeal: alicePicks(() => picking),
    });

    await coopStarCards.refresh();
    calls.deals.length = 0;
    picking = true;
    await coopStarCards.refresh({ redeal: true });
    assert.equal(options.records.alice.gwaioStarCards.redealOwed, true);
    assert.deepEqual(options.records.alice.gwaioStarCards.cards, {
      0: { id: "card_for_0" },
    });

    calls.deals.length = 0;
    await coopStarCards.refresh();
    assert.deepEqual(starsDealt(calls), [0], "the owed re-deal is paid");
    assert.deepEqual(
      calls.deals[0].systemCards,
      [{ id: "card_for_0" }],
      "a re-deal, not a gap-fill"
    );
    assert.equal(options.records.alice.gwaioStarCards.redealOwed, undefined);
  });

  // Read at write time, the record of a viewer who left mid-deal is gone, so
  // nothing is written back for them.
  it("writes nothing when the record goes while the deal is in flight", async () => {
    const { coopStarCards, calls } = build({
      viewers: [viewer("alice"), viewer("bob")],
      records: {
        alice: { id: "alice", inventory: { cards: [] } },
        bob: { id: "bob", inventory: { cards: [] } },
      },
      onDeal: (options) => delete options.records.alice,
    });

    await coopStarCards.refresh();

    // bob's deal ran after alice's record went, and still lands.
    assert.deepEqual(
      calls.upserts.map((record) => record.id),
      ["bob"]
    );
  });
});

describe("coop star cards refresh - the host's own banks", () => {
  // Applying a viewer's cards runs their loadout card's buff(), which would
  // otherwise unlock that loadout into the host's banks.
  it("suspends unlock banking around applying a viewer's cards", async () => {
    const { coopStarCards, calls } = build({
      records: {
        alice: { id: "alice", inventory: { cards: [{ id: "gwc_start_bot" }] } },
      },
    });

    await coopStarCards.refresh();

    assert.deepEqual(calls.bank, ["suspend", "resume"]);
  });

  it("does not touch banking for a viewer holding no cards yet", async () => {
    const { coopStarCards, calls } = build();
    await coopStarCards.refresh();
    assert.deepEqual(calls.bank, []);
  });

  // Leaving banking suspended would silently swallow the host's own unlocks for
  // the rest of the session, long after the failed refresh is forgotten.
  it("resumes banking even when applying a viewer's cards throws", async () => {
    const { coopStarCards, calls } = build({
      records: {
        alice: { id: "alice", inventory: { cards: [{ id: "gwc_start_bot" }] } },
      },
      onApply: () => {
        throw new Error("bad card");
      },
    });

    const errors = await captureErrors(() => coopStarCards.refresh());

    assert.deepEqual(calls.bank, ["suspend", "resume"]);
    assert.equal(calls.upserts.length, 0);
    assert.equal(errors.length, 1);
    assert.match(errors[0], /failed to refresh co-op player star cards/);
  });

  // The save is owed under the refresh's own hold, so waiting on it would
  // never end. See coop.md, "One save per win".
  it("publishes without waiting on the owed save", async () => {
    const { coopStarCards, calls } = build({ saveHangs: true });

    await coopStarCards.refresh();

    assert.deepEqual(calls.saves, [false]);
    assert.deepEqual(calls.publishes, ["gwo_star_cards"]);
    assert.deepEqual(calls.saveHolds, ["hold", "release"]);
  });
});

describe("coop star cards refresh - during the AI stars' deal", () => {
  it("fills no gaps while the deal is held or running", async () => {
    const { coopStarCards, calls } = build({ aiStarDealHeld: true });

    await coopStarCards.refresh();

    assert.deepEqual(starsDealt(calls), []);
    assert.deepEqual(calls.busy, []);
    assert.deepEqual(calls.publishes, []);
    assert.deepEqual(calls.holds, []);
  });

  it("still re-deals, since the deal's own re-deal is what it waits for", async () => {
    const { coopStarCards, calls } = build({ aiStarDealHeld: true });

    await coopStarCards.refresh({ redeal: true });

    assert.deepEqual(starsDealt(calls), [0]);
    assert.deepEqual(calls.publishes, ["gwo_star_cards"]);
  });

  it("fills gaps once the deal has ended", async () => {
    const { coopStarCards, calls, options } = build({ aiStarDealHeld: true });

    await coopStarCards.refresh();
    options.aiStarDealHeld = false;
    await coopStarCards.refresh();

    assert.deepEqual(starsDealt(calls), [0]);
  });
});

describe("coop star cards refresh - coalescing", () => {
  it("returns the in-flight refresh to a caller arriving mid-run", async () => {
    const { coopStarCards, calls } = build({ stars: [{}] });

    await Promise.all([coopStarCards.refresh(), coopStarCards.refresh()]);

    // One deal, not two: the second call joined the first rather than starting
    // its own walk of the galaxy.
    assert.deepEqual(starsDealt(calls), [0]);
  });

  // A redeal coalesced into a plain refresh still has to happen, or the host's
  // own per-turn deal is lost whenever it lands during another refresh.
  it("re-deals afterwards if any coalesced caller asked to", async () => {
    const { coopStarCards, calls } = build({ stars: [{}] });

    await Promise.all([
      coopStarCards.refresh(),
      coopStarCards.refresh({ redeal: true }),
    ]);

    // The first pass fills the gap; the queued redeal then replaces it.
    assert.deepEqual(starsDealt(calls), [0, 0]);
    // The queued pass takes its hold before the first releases.
    assert.deepEqual(calls.holds, [
      "hold",
      "publish",
      "hold",
      "release",
      "publish",
      "release",
    ]);
  });

  it("releases its hold when the queued refresh throws as it starts", async () => {
    const { coopStarCards, calls } = build({
      stars: [{}],
      // The queued pass's busy(true), the third write.
      busyThrows: (writes) => writes.length === 3,
    });

    await Promise.all([
      coopStarCards.refresh(),
      coopStarCards.refresh({ redeal: true }),
    ]).then(null, () => undefined);

    assert.deepEqual(calls.holds.slice(-1), ["release"]);
    assert.equal(
      calls.holds.filter((entry) => entry === "release").length,
      calls.holds.filter((entry) => entry === "hold").length
    );
  });

  // The host re-deals after a win, which is exactly when viewers hold
  // pendingTechCards. A gate that turned the re-deal away used to lose it, so
  // the viewers kept last turn's star cards.
  it("owes a re-deal the gate turned away, and pays it once the gate opens", async () => {
    const { coopStarCards, calls, options } = build({ stars: [{}, {}] });

    await coopStarCards.refresh();
    calls.deals.length = 0;
    options.turnState = "explore";
    await coopStarCards.refresh({ redeal: true });
    assert.deepEqual(starsDealt(calls), [], "the gate is closed");

    options.turnState = "begin";
    await coopStarCards.refresh();
    assert.deepEqual(starsDealt(calls), [0, 1]);

    calls.deals.length = 0;
    await coopStarCards.refresh();
    assert.deepEqual(starsDealt(calls), [], "the debt is paid once");
  });

  it("owes a re-deal while a viewer still has an offer to answer", async () => {
    const { coopStarCards, calls, options } = build({ stars: [{}] });

    await coopStarCards.refresh();
    calls.deals.length = 0;
    options.records.alice.pendingTechCards = { star: 0, cards: [] };
    await coopStarCards.refresh({ redeal: true });
    assert.deepEqual(starsDealt(calls), []);

    delete options.records.alice.pendingTechCards;
    await coopStarCards.refresh();
    assert.deepEqual(starsDealt(calls), [0]);
  });

  it("owes a re-deal made while no viewer was connected", async () => {
    const { coopStarCards, calls, options } = build({ stars: [{}] });

    await coopStarCards.refresh();
    calls.deals.length = 0;
    options.viewers = [];
    await coopStarCards.refresh({ redeal: true });

    options.viewers = [viewer("alice")];
    await coopStarCards.refresh();
    assert.deepEqual(starsDealt(calls), [0]);
  });

  it("owes a re-deal that failed", async () => {
    let failing = false;
    const { coopStarCards, calls } = build({
      stars: [{}],
      records: {
        alice: { id: "alice", inventory: { cards: [{ id: "gwc_start_bot" }] } },
      },
      onApply: () => {
        if (failing) {
          throw new Error("bad card");
        }
      },
    });

    await coopStarCards.refresh();
    calls.deals.length = 0;
    failing = true;
    const errors = await captureErrors(() =>
      coopStarCards.refresh({ redeal: true })
    );
    assert.equal(errors.length, 1);
    assert.deepEqual(starsDealt(calls), []);

    failing = false;
    await coopStarCards.refresh();
    assert.deepEqual(starsDealt(calls), [0]);
  });

  // The re-dealt viewer's record write triggers the next refresh, so owing
  // them again would re-deal them on every refresh while the other one failed.
  it("owes a failed re-deal only to the viewer it failed for", async () => {
    let failing = true;
    const { coopStarCards, calls } = build({
      stars: [{}],
      viewers: [viewer("alice"), viewer("bob")],
      records: {
        alice: { id: "alice", inventory: { cards: [] } },
        bob: { id: "bob", inventory: { cards: [{ id: "gwc_bad" }] } },
      },
      onApply: (inventory) => {
        if (failing && inventory.cards().length) {
          throw new Error("bad card");
        }
      },
    });

    await captureErrors(() => coopStarCards.refresh());
    calls.deals.length = 0;
    await captureErrors(() => coopStarCards.refresh({ redeal: true }));
    assert.deepEqual(starsDealt(calls), [0], "alice is re-dealt");

    calls.deals.length = 0;
    for (let i = 0; i < 5; i++) {
      await captureErrors(() => coopStarCards.refresh());
    }
    assert.deepEqual(starsDealt(calls), [], "alice is not re-dealt again");

    failing = false;
    await coopStarCards.refresh();
    assert.deepEqual(
      calls.deals.map((request) => request.rng.playerKey),
      ["bob"],
      "bob is still owed"
    );
  });

  it("does not owe a re-deal whose save has not landed", async () => {
    const { coopStarCards, calls } = build({
      stars: [{}],
      saveHangs: true,
      records: {
        alice: {
          id: "alice",
          inventory: { cards: [] },
          gwaioStarCards: { turn: 6, cards: { 0: { id: "last_turns" } } },
        },
      },
    });

    await coopStarCards.refresh({ redeal: true });
    assert.deepEqual(calls.saves, [false]);
    assert.deepEqual(starsDealt(calls), [0]);

    calls.deals.length = 0;
    await coopStarCards.refresh();
    assert.deepEqual(starsDealt(calls), []);
  });

  // A re-deal queued behind an in-flight refresh that the gate then turns
  // away is owed the same way as one called directly.
  it("owes a queued re-deal the gate turned away", async () => {
    const { coopStarCards, calls, options } = build({ stars: [{}] });

    await coopStarCards.refresh();
    calls.deals.length = 0;
    const first = coopStarCards.refresh();
    options.turnState = "explore";
    await Promise.all([first, coopStarCards.refresh({ redeal: true })]);
    const dealtWhileQueued = starsDealt(calls).length;

    options.turnState = "begin";
    calls.deals.length = 0;
    await coopStarCards.refresh();
    assert.equal(dealtWhileQueued, 0);
    assert.deepEqual(starsDealt(calls), [0]);
  });

  // The debt sits on the record, so it rides the save. Held in memory, a
  // gw_play reload between the refused re-deal and the viewer's choice lost it,
  // and the viewer kept last turn's cards.
  it("keeps a re-deal owed across a gw_play reload", async () => {
    const first = build({ stars: [{}] });
    await first.coopStarCards.refresh();
    first.options.turnState = "explore";
    await first.coopStarCards.refresh({ redeal: true });
    const records = first.options.records;
    release();

    const { coopStarCards, calls, options } = build({ stars: [{}], records });
    await coopStarCards.refresh();

    assert.deepEqual(starsDealt(calls), [0]);
    assert.equal(options.records.alice.gwaioStarCards.redealOwed, undefined);
  });

  it("owes a re-deal to a viewer away when the host re-deals", async () => {
    const { coopStarCards, calls, options } = build({
      stars: [{}],
      viewers: [viewer("alice"), viewer("bob")],
      records: {
        alice: { id: "alice", inventory: { cards: [] } },
        bob: { id: "bob", inventory: { cards: [] } },
      },
    });

    await coopStarCards.refresh();
    options.viewers = [viewer("alice")];
    calls.deals.length = 0;
    await coopStarCards.refresh({ redeal: true });
    assert.deepEqual(
      calls.deals.map((request) => request.rng.playerKey),
      ["alice"]
    );

    options.viewers = [viewer("alice"), viewer("bob")];
    calls.deals.length = 0;
    await coopStarCards.refresh();
    assert.deepEqual(
      calls.deals.map((request) => request.rng.playerKey),
      ["bob"]
    );
  });

  // Left in place, the debt would re-deal the viewer on the first refresh of
  // the next turn - one that should only fill gaps.
  it("settles a debt that has nothing left to re-deal", async () => {
    const { coopStarCards, calls, options } = build({ stars: [{}] });

    await coopStarCards.refresh();
    options.turnState = "explore";
    await coopStarCards.refresh({ redeal: true });
    options.stars = [{ ai: null }];
    options.turnState = "begin";
    calls.deals.length = 0;
    await coopStarCards.refresh();

    assert.deepEqual(starsDealt(calls), []);
    assert.equal(options.records.alice.gwaioStarCards.redealOwed, undefined);
  });

  // cards.js refreshes on every record write, and owing a re-deal writes
  // records. The refresh that write starts must join this one, not run
  // alongside it and re-deal the same viewer twice.
  it("coalesces the refresh its own debt writes trigger", async () => {
    let coopStarCards;
    const built = build({
      stars: [{}],
      slowDeals: true,
      onUpsert: () => {
        coopStarCards.refresh();
      },
    });
    coopStarCards = built.coopStarCards;

    await coopStarCards.refresh();
    built.calls.deals.length = 0;
    await coopStarCards.refresh({ redeal: true });
    await coopStarCards.refresh();

    assert.deepEqual(starsDealt(built.calls), [0]);
  });

  it("runs a later refresh normally once the queue has drained", async () => {
    const { coopStarCards, calls } = build({ stars: [{}] });

    await Promise.all([coopStarCards.refresh(), coopStarCards.refresh()]);
    calls.deals.length = 0;
    await coopStarCards.refresh({ redeal: true });

    assert.deepEqual(starsDealt(calls), [0]);
  });
});

describe("coop star cards refresh - a throwing step", () => {
  let timers;
  let tasks;

  before(() => {
    timers = installFakeLodashTimers();
    tasks = soonTasks(timers, channel);
    channel.setAuto(false);
  });

  after(() => {
    timers.restore();
    channel.setAuto(true);
  });

  // A records subscriber runs inside a write, so a viewer's step can throw.
  // The refresh must still end, or every later refresh only joins it.
  it("ends the refresh when a viewer's step throws", async () => {
    const { coopStarCards, calls } = build({
      stars: [{ ai: null }],
      records: {
        alice: {
          id: "alice",
          inventory: { cards: [] },
          gwaioStarCards: { redealOwed: true },
        },
      },
      onUpsert: () => {
        throw new Error("subscriber threw");
      },
    });

    let outcome;
    await captureErrors(async () => {
      const refreshed = coopStarCards.refresh().then(() => "ended");
      for (let tick = 0; tick < 50 && !tasks.pending(); tick += 1) {
        await Promise.resolve();
      }
      assert.equal(tasks.pending(), 1, "the viewer's step is queued");
      // The engine logs a throw from a task's callback and carries on.
      try {
        tasks.runNext();
      } catch (error) {
        console.error(String(error));
      }
      outcome = await Promise.race([
        refreshed,
        new Promise((resolve) => setTimeout(resolve, 100, "hung")),
      ]);
    });

    assert.equal(outcome, "ended");
    assert.deepEqual(calls.busy, [true, false]);
  });
});

describe("coop star cards refresh - one star per task", () => {
  let timers;
  let tasks;

  before(() => {
    timers = installFakeLodashTimers();
    tasks = soonTasks(timers, channel);
    channel.setAuto(false);
  });

  after(() => {
    timers.restore();
    channel.setAuto(true);
  });

  // Runs the refresh to its end one task at a time, noting how many
  // deals each step made.
  async function stepThrough(refreshed, calls) {
    let settled = false;
    refreshed.then(
      () => {
        settled = true;
      },
      () => {
        settled = true;
      }
    );
    const dealsPerStep = [];
    for (let guard = 0; guard < 100 && !settled; guard += 1) {
      for (let tick = 0; tick < 50 && !tasks.pending(); tick += 1) {
        await Promise.resolve();
      }
      if (!tasks.pending()) {
        break;
      }
      const before = calls.deals.length;
      tasks.runNext();
      for (let tick = 0; tick < 50; tick += 1) {
        await Promise.resolve();
      }
      dealsPerStep.push(calls.deals.length - before);
    }
    await refreshed;
    return dealsPerStep;
  }

  it("deals each star in a task of its own, in star order", async () => {
    const { coopStarCards, calls, options } = build({
      stars: [{}, {}, {}],
    });

    const dealsPerStep = await stepThrough(coopStarCards.refresh(), calls);

    // The viewer's own step deals nothing; each star's deals one.
    assert.deepEqual(dealsPerStep, [0, 1, 1, 1]);
    assert.deepEqual(starsDealt(calls), [0, 1, 2]);
    assert.deepEqual(options.records.alice.gwaioStarCards.cards, {
      0: { id: "card_for_0" },
      1: { id: "card_for_1" },
      2: { id: "card_for_2" },
    });
    assert.deepEqual(calls.busy, [true, false]);
  });

  it("deals and records every star at the turn the refresh began", async () => {
    const { coopStarCards, calls, options } = build({
      stars: [{}, {}, {}],
      // The host moving on between two stars' deals.
      onDeal: (opts) => {
        opts.turn += 1;
      },
    });

    await stepThrough(coopStarCards.refresh(), calls);

    assert.deepEqual(
      calls.deals.map((request) => request.rng.turn),
      [7, 7, 7]
    );
    assert.equal(options.records.alice.gwaioStarCards.turn, 7);
  });

  it("ends the refresh, writing nothing, when one star's deal throws", async () => {
    let dealt = 0;
    const { coopStarCards, calls } = build({
      stars: [{}, {}, {}],
      onDeal: () => {
        dealt += 1;
        if (dealt === 2) {
          throw new Error("deal threw");
        }
      },
    });

    const errors = await captureErrors(() =>
      stepThrough(coopStarCards.refresh(), calls)
    );

    assert.equal(dealt, 2, "the star after the throw is not dealt");
    assert.deepEqual(calls.upserts, []);
    assert.deepEqual(calls.busy, [true, false]);
    assert.match(errors.join("\n"), /deal threw/);
  });
});

describe("starCardForRecord", () => {
  it("is the record reader, exposed for cards_coop_deal.js", () => {
    const { coopStarCards } = build();
    assert.deepEqual(
      coopStarCards.starCardForRecord(
        { gwaioStarCards: { cards: { 4: { id: "gwc_combat_bots" } } } },
        4
      ),
      { id: "gwc_combat_bots" }
    );
  });
});
