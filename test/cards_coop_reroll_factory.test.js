"use strict";

// The two operator handlers gw_play/cards_coop_reroll.js registers: the host's
// side, which deals the smaller hand and stores it, and the viewer's, which
// applies the result that comes back. Neither is returned by the factory - they
// exist only as registered handlers, so they are captured off the model stub.
//
// computeRerollDeal and pendingTechRerollValidationError are pinned as pure
// functions in cards_coop_reroll.test.js; this covers the handlers around them.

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
  installFakeJQuery,
  rejected,
  resolved,
} = require("../scripts/lib/fake-jquery.js");
const {
  installFakeLodashTimers,
} = require("../scripts/lib/fake-lodash-timers.js");
const {
  fakeBank,
  inventoryClass,
  rejection,
} = require("../scripts/lib/coop-fixtures.js");

// The gate is pinned in coop_publish.test.js; here it only matters what the
// reroll asks it to publish.
const published = { reasons: [] };
registerModuleStub(
  "coui://ui/mods/com.pa.quitch.gwaioverhaul/gw_play/coop_publish.js",
  {
    publish: (reason, except) => {
      published.reasons.push(except ? { reason, except } : reason);
      return true;
    },
    settle: () => false,
  }
);

const makeFactory = loadCouiModule(
  "coui://ui/mods/com.pa.quitch.gwaioverhaul/gw_play/cards_coop_reroll.js"
);

const REQUEST = "gwo_reroll_pending_tech";
const RESULT = "gwo_reroll_pending_tech_result";

// Hung off the game stub as a trap. model.game().inventory() is always the
// host's, so a reroll that reached for it would deal the viewer a replacement
// hand weighted on the host's tech - see CLAUDE.md, "the inventory passed to it".
const HOST_CARDS = [{ id: "gwaio_host_only" }];

// A viewer part-way through an offer: three cards on offer, three still in hand,
// so two rerolls remain.
const pendingTechCards = (extra) =>
  Object.assign(
    {
      star: 2,
      cards: [{ id: "a" }, { id: "b" }, { id: "c" }],
      dealIndex: 4,
    },
    extra
  );

const record = (extra) =>
  Object.assign(
    {
      id: "alice",
      inventory: { cards: [] },
      pendingTechCards: pendingTechCards(),
    },
    extra
  );

function setup(overrides = {}) {
  const options = Object.assign(
    {
      records: { alice: record() },
      campaignActive: true,
      isHost: true,
      perPlayerTech: true,
      stars: [{ id: 0 }, { id: 1 }, { id: 2 }],
      containsLoadout: false,
      upsertOk: true,
      saveFails: false,
      manifestFails: false,
      duringDeal: undefined,
      upsertThrows: false,
      dealThrows: false,
      saveThrows: false,
    },
    overrides
  );

  const calls = {
    deals: [],
    upserts: [],
    hostOperators: [],
    snapshots: [],
    saves: [],
    scanning: [],
    rerollPending: [],
    rerollsUsed: [],
    offerRerolls: [],
    bank: [],
    viewerOperators: [],
    published: [],
    prepared: 0,
  };
  published.reasons = calls.published;
  let rerollPending = false;
  const handlers = {};

  const stubs = createGlobalStubs();
  installFakeJQuery(stubs);
  stubs.setGlobal("model", {
    gwCampaignActive: () => options.campaignActive,
    isCampaignHost: () => options.isHost,
    gwCampaignPerPlayerTechCards: () => options.perPlayerTech,
    registerCampaignViewerOperatorHandler: (name, fn) => {
      handlers[name] = fn;
    },
    registerCampaignHostOperatorHandler: (name, fn) => {
      handlers[name] = fn;
    },
    sendCampaignHostOperator: (name, payload, meta) =>
      calls.hostOperators.push([name, payload, meta]),
    sendCampaignSnapshot: (name, flag) => calls.snapshots.push([name, flag]),
    gwoRerollPending: (...value) => {
      if (value.length) {
        rerollPending = value[0];
        calls.rerollPending.push(value[0]);
      }
      return rerollPending;
    },
    sendCampaignViewerOperator: (name, payload, meta) =>
      calls.viewerOperators.push([name, payload, meta]),
    scanning: (value) => calls.scanning.push(value),
    gwoRerollsUsed: (value) => calls.rerollsUsed.push(value),
    gwoOfferRerolls: (value) => calls.offerRerolls.push(value),
    prepareCoopPlayerInventories: () => {
      calls.prepared += 1;
      return resolved();
    },
  });

  const game = {
    findCoopPlayerInventoryData: (query) => options.records[query.id],
    upsertCoopPlayerInventoryData: (rec) => {
      if (options.upsertThrows) {
        throw new Error("records subscriber threw");
      }
      if (!options.upsertOk) {
        return false;
      }
      calls.upserts.push(rec);
      options.records[rec.id] = rec;
      return true;
    },
    inventory: () => ({ cards: () => HOST_CARDS }),
  };

  const handle = makeFactory({
    game,
    galaxy: { stars: () => options.stars },
    chooseCards: (request) => {
      if (options.dealThrows) {
        throw new Error("deal threw");
      }
      calls.deals.push(request);
      if (options.duringDeal) {
        options.duringDeal(options.records);
      }
      return resolved(
        Array.from({ length: request.count }, (unused, n) => ({
          id: "reroll_" + n,
        }))
      );
    },
    helpers: {
      pendingCardsContainLoadout: () => options.containsLoadout,
    },
    GWInventory: inventoryClass(),
    numCardsToOffer: 3,
    gwoSave: () => {
      if (options.saveThrows) {
        throw new Error("save threw");
      }
      calls.saves.push(true);
      return options.saveFails ? rejected("save failed") : resolved();
    },
    GW: {
      manifest: {
        saveGame: () =>
          options.manifestFails
            ? rejected(new Error("manifest failed"))
            : resolved(),
      },
    },
    gwoStreams: {
      coopRerollRng: (warRng, playerKey, dealIndex, rerollsUsed) => ({
        playerKey,
        dealIndex,
        rerollsUsed,
      }),
      coopPlayerKey: (rec, client) => client.id,
    },
    warRng: { seed: "war" },
    gwoBank: fakeBank(calls),
    stockBank: {},
    gwoSettings: { replicateStars: options.replicateStars },
  });

  return {
    handlers,
    calls,
    options,
    game,
    handle,
    restore: () => stubs.restoreGlobals(),
  };
}

const { build, release } = trackActive(setup);

// The same reroll for a player the host deals itself: a co-op AI player.
// Nothing is stored, sent or saved; the driver writes the settled result.
describe("rerollHandForRecord", () => {
  const AI = { id: "gwo_ai_1", name: "AI1" };
  const aiRecord = () => ({
    id: "gwo_ai_1",
    playerId: "gwo_ai_1",
    inventory: { cards: [] },
  });

  // The driver counts an AI's spent rerolls with the same function.
  it("hands out the reroll count it deals by", () => {
    const run = build();
    assert.deepEqual(run.handle.computeRerollDeal(4, 3), {
      rerollsUsed: 1,
      nextRerollsUsed: 2,
      cardCount: 2,
      exhausted: false,
    });
  });

  it("deals one card fewer from the reroll's stream, and keeps it in memory", async () => {
    const run = build();
    const rerolled = await run.handle.rerollHandForRecord({
      record: aiRecord(),
      client: AI,
      pendingTechCards: pendingTechCards(),
      star: { id: 2 },
    });

    assert.equal(rerolled.rerollsUsed, 1);
    assert.equal(rerolled.pendingTechCards.cards.length, 2);
    assert.equal(rerolled.pendingTechCards.rerollsUsed, 1);
    assert.deepEqual(run.calls.deals[0].rng, {
      playerKey: "gwo_ai_1",
      dealIndex: 4,
      rerollsUsed: 1,
    });
    assert.deepEqual(run.calls.upserts, []);
    assert.deepEqual(run.calls.hostOperators, []);
    assert.deepEqual(run.calls.snapshots, []);
    assert.deepEqual(run.calls.published, []);
    assert.deepEqual(run.calls.saves, []);
  });

  it("refuses once no reroll remains", async () => {
    const run = build();
    await assert.rejects(
      run.handle.rerollHandForRecord({
        record: aiRecord(),
        client: AI,
        pendingTechCards: Object.assign(pendingTechCards(), {
          cards: [{ id: "last" }],
          cardsOffered: 3,
          rerollsUsed: 2,
        }),
        star: { id: 2 },
      }),
      /no pending tech rerolls remain/
    );
  });

  it("refuses at a Replicate star, and deals nothing", async () => {
    const run = build({ replicateStars: [2] });
    await assert.rejects(
      run.handle.rerollHandForRecord({
        record: aiRecord(),
        client: AI,
        pendingTechCards: pendingTechCards(),
        star: { id: 2 },
      }),
      /pending tech at this star cannot be rerolled/
    );
    assert.deepEqual(run.calls.deals, []);
  });
});

const operator = (extra) =>
  Object.assign(
    {
      client_id: "alice",
      client_name: "alice",
      request_id: "req-1",
      payload: { star: 2, deal_index: 4 },
    },
    extra
  );

afterEach(() => {
  mock.restoreAll();
});

async function captureErrors(run) {
  const errorMock = mock.method(console, "error", () => {});
  await run();
  return errorMock.mock.calls.map((call) => call.arguments[0]);
}

const errorsSentBack = (calls) =>
  calls.hostOperators
    .filter((sent) => sent[1].error)
    .map((sent) => sent[1].error);

describe("host reroll handler - refusals", () => {
  it("registers itself against the reroll request operator", () => {
    const { handlers } = build();
    assert.equal(typeof handlers[REQUEST], "function");
    assert.equal(typeof handlers[RESULT], "function");
  });

  // No result is sent back here: a client that is not talking to a host with
  // per-player tech on has nothing to apply.
  it("rejects when this client is not a host running per-player tech", async () => {
    for (const off of [
      { campaignActive: false },
      { isHost: false },
      { perPlayerTech: false },
    ]) {
      const { handlers, calls } = build(off);
      assert.match(
        await rejection(handlers[REQUEST](operator())),
        /not campaign host or per-player tech disabled/
      );
      assert.deepEqual(calls.hostOperators, []);
      release();
    }
  });

  it("tells the viewer when it has no offer to reroll", async () => {
    const { handlers, calls } = build({ records: {} });

    const errors = await captureErrors(async () => {
      assert.match(
        await rejection(handlers[REQUEST](operator())),
        /missing pending tech cards/
      );
    });

    assert.deepEqual(errorsSentBack(calls), ["missing pending tech cards"]);
    assert.equal(errors.length, 1);
  });

  it("refuses a request aimed at a different star or deal", async () => {
    const { handlers, calls } = build();

    const errors = await captureErrors(async () => {
      assert.match(
        await rejection(handlers[REQUEST](operator({ payload: { star: 9 } }))),
        /stale pending tech star/
      );
    });

    assert.deepEqual(errorsSentBack(calls), ["stale pending tech star"]);
    assert.deepEqual(calls.deals, []);
    assert.equal(errors.length, 1);
  });

  // A treasure planet's loadout is the whole offer, so there is nothing to
  // reroll it against.
  it("refuses to reroll a loadout offer", async () => {
    const { handlers, calls } = build({ containsLoadout: true });

    await captureErrors(() => rejection(handlers[REQUEST](operator())));

    assert.deepEqual(errorsSentBack(calls), [
      "loadout cards cannot be rerolled",
    ]);
  });

  it("refuses when the offer's star is no longer in the galaxy", async () => {
    const { handlers, calls } = build({ stars: [{ id: 0 }] });

    await captureErrors(() => rejection(handlers[REQUEST](operator())));

    assert.deepEqual(errorsSentBack(calls), ["missing pending tech star"]);
  });

  // One card left means every reroll has been spent: rerolling again would
  // leave the viewer with nothing to choose from.
  it("refuses once the rerolls are exhausted", async () => {
    const { handlers, calls } = build({
      records: {
        alice: record({
          pendingTechCards: pendingTechCards({ cards: [{ id: "a" }] }),
        }),
      },
    });

    await captureErrors(() => rejection(handlers[REQUEST](operator())));

    assert.deepEqual(errorsSentBack(calls), ["no pending tech rerolls remain"]);
    assert.deepEqual(calls.deals, []);
  });

  it("refuses an offer at a Replicate star", async () => {
    const { handlers, calls } = build({
      replicateStars: [2],
      records: { alice: record({ pendingTechCards: pendingTechCards() }) },
    });

    await captureErrors(() => rejection(handlers[REQUEST](operator())));

    assert.deepEqual(errorsSentBack(calls), [
      "pending tech at this star cannot be rerolled",
    ]);
    assert.deepEqual(calls.deals, []);
  });

  it("says nothing back to an operator carrying no client id", async () => {
    const { handlers, calls } = build({ records: {} });

    const errors = await captureErrors(() =>
      rejection(handlers[REQUEST](operator({ client_id: undefined })))
    );

    assert.deepEqual(calls.hostOperators, []);
    assert.equal(errors.length, 1);
  });

  // A refusal names one player, so it has to be addressed to that player. The
  // server routes on target_client_id and strips it before the viewer sees it,
  // which means an unaddressed reply is a broadcast: one viewer's "no rerolls
  // left" landing on everybody's screen. See coop.md, "Addressing a host's reply".
  it("addresses every refusal to the viewer that asked", async () => {
    const refusals = {
      "no offer to reroll": { records: {} },
      "a loadout offer": { containsLoadout: true },
      "a star that has gone": { stars: [{ id: 0 }] },
      "the rerolls spent": {
        records: {
          alice: record({
            pendingTechCards: pendingTechCards({ cards: [{ id: "a" }] }),
          }),
        },
      },
    };

    for (const [name, overrides] of Object.entries(refusals)) {
      const { handlers, calls } = build(overrides);

      await captureErrors(() => rejection(handlers[REQUEST](operator())));

      assert.deepEqual(
        calls.hostOperators.map((sent) => sent[2]),
        [{ target_client_id: "alice", request_id: "req-1" }],
        name
      );
      release();
    }
  });
});

describe("host reroll handler - the reroll", () => {
  it("deals one card fewer, stores it, and hands it back to the viewer", async () => {
    const { handlers, calls } = build();

    await handlers[REQUEST](operator());

    assert.equal(calls.deals[0].count, 2);
    assert.deepEqual(calls.deals[0].systemCards, []);

    const stored = calls.upserts[0].pendingTechCards;
    assert.deepEqual(stored.cards, [{ id: "reroll_0" }, { id: "reroll_1" }]);
    assert.equal(stored.star, 2);
    assert.equal(stored.dealIndex, 4);
    assert.equal(stored.cardsOffered, 3);
    assert.equal(stored.rerollsUsed, 1);

    const sent = calls.hostOperators[0];
    assert.equal(sent[0], RESULT);
    assert.deepEqual(sent[1].pendingTechCards, stored);
    assert.equal(sent[1].rerolls_used, 1);
    assert.equal(sent[1].offer_rerolls, true);
    assert.deepEqual(sent[2], {
      target_client_id: "alice",
      request_id: "req-1",
    });
  });

  // Dropping `inventory: playerInventory` from the chooseCards request leaves
  // the reroll falling back to the host's inventory, silently and with every
  // other assertion in this file still green.
  it("deals against the viewer's own saved cards, not the host's", async () => {
    const { handlers, calls } = build({
      records: {
        alice: record({ inventory: { cards: [{ id: "gwaio_alice_tech" }] } }),
      },
    });

    await handlers[REQUEST](operator());

    assert.deepEqual(calls.deals[0].inventory.cards(), [
      { id: "gwaio_alice_tech" },
    ]);
  });

  // A reroll is a child of the deal it replaces, so rerolling the same offer
  // twice gives a different hand each time.
  it("keys the deal to the viewer, the deal index and the reroll count", async () => {
    const { handlers, calls } = build();

    await handlers[REQUEST](operator());

    assert.deepEqual(calls.deals[0].rng, {
      playerKey: "alice",
      dealIndex: 4,
      rerollsUsed: 1,
    });
  });

  // A full hand was offered 4, and the viewer then deleted a card, so the hand
  // is worth only 3 now. The server strips cardsOffered from the offer, but it
  // is still 4 cards long. The helpers stub has no cardsOfferedCount, so
  // sizing from the inventory would throw. Issue #605.
  it("sizes a first reroll from the offer's length, not the hand's worth now", async () => {
    const { handlers, calls } = build({
      records: {
        alice: record({
          inventory: { cards: [] },
          pendingTechCards: pendingTechCards({
            cards: [{ id: "a" }, { id: "b" }, { id: "c" }, { id: "d" }],
          }),
        }),
      },
    });

    await handlers[REQUEST](operator());

    assert.equal(calls.deals[0].count, 3);
    assert.equal(calls.upserts[0].pendingTechCards.cardsOffered, 4);
    assert.equal(calls.hostOperators[0][1].rerolls_used, 1);
    assert.equal(calls.hostOperators[0][1].offer_rerolls, true);
  });

  it("sizes a later reroll from the size the first one stored", async () => {
    const { handlers, calls } = build({
      records: {
        alice: record({
          pendingTechCards: pendingTechCards({
            cardsOffered: 4,
            rerollsUsed: 1,
          }),
        }),
      },
    });

    await handlers[REQUEST](operator());

    assert.equal(calls.deals[0].count, 2);
    assert.equal(calls.upserts[0].pendingTechCards.cardsOffered, 4);
    assert.equal(calls.hostOperators[0][1].rerolls_used, 2);
    assert.equal(calls.hostOperators[0][1].offer_rerolls, true);
  });

  it("tells the viewer when the last reroll has been spent", async () => {
    const { handlers, calls } = build({
      records: {
        alice: record({
          pendingTechCards: pendingTechCards({
            cards: [{ id: "a" }, { id: "b" }],
          }),
        }),
      },
    });

    await handlers[REQUEST](operator());

    assert.equal(calls.hostOperators[0][1].offer_rerolls, false);
    assert.equal(calls.deals[0].count, 1);
  });

  // Through the viewers' gate, never straight to the server: another
  // viewer's choice in flight would otherwise be replaced there. The viewer
  // who asked is left out of the test, as it waits with its offer hidden.
  it("publishes the new offer through the viewers' gate, and saves it", async () => {
    const { handlers, calls } = build();

    await handlers[REQUEST](operator());

    assert.deepEqual(calls.published, [
      { reason: REQUEST, except: { id: "alice", name: "alice" } },
    ]);
    assert.deepEqual(calls.snapshots, []);
    assert.deepEqual(calls.saves, [true]);
  });

  it("rejects when the save fails, so the campaign queue can order it", async () => {
    const { handlers } = build({ saveFails: true });

    assert.equal(await rejection(handlers[REQUEST](operator())), "save failed");
  });

  it("tells the viewer when the new offer cannot be stored", async () => {
    const { handlers, calls } = build({ upsertOk: false });

    await captureErrors(() => rejection(handlers[REQUEST](operator())));

    assert.deepEqual(errorsSentBack(calls), [
      "failed to store rerolled pending tech",
    ]);
    assert.deepEqual(calls.saves, []);
  });

  // Their loadout card's buff() would otherwise bank into the host's own unlocks.
  it("suspends unlock banking around applying the viewer's cards", async () => {
    const { handlers, calls } = build({
      records: {
        alice: record({ inventory: { cards: [{ id: "gwc_start" }] } }),
      },
    });

    await handlers[REQUEST](operator());

    assert.deepEqual(calls.bank, ["suspend", "resume"]);
  });

  it("accepts a request that names neither star nor deal index", async () => {
    const { handlers, calls } = build();

    await handlers[REQUEST](operator({ payload: {} }));

    assert.equal(calls.upserts.length, 1);
  });

  // A host win while the reroll was being dealt owes the record a re-deal;
  // writing over the record as first read would drop that debt.
  it("stores the new offer on the record as it is now", async () => {
    const { handlers, calls } = build({
      duringDeal: (records) => {
        records.alice = Object.assign({}, records.alice, {
          gwaioStarCards: { redealOwed: true },
        });
      },
    });

    await handlers[REQUEST](operator());

    assert.equal(calls.upserts.length, 1);
    assert.deepEqual(calls.upserts[0].gwaioStarCards, { redealOwed: true });
    assert.equal(calls.upserts[0].pendingTechCards.rerollsUsed, 1);
  });

  it("refuses when the offer changed while the reroll was dealt", async () => {
    const { handlers, calls } = build({
      duringDeal: (records) => {
        records.alice = Object.assign({}, records.alice, {
          pendingTechCards: pendingTechCards({ dealIndex: 5 }),
        });
      },
    });

    await captureErrors(() => rejection(handlers[REQUEST](operator())));

    assert.deepEqual(errorsSentBack(calls), ["stale pending tech cards"]);
    assert.deepEqual(calls.upserts, []);
    assert.deepEqual(calls.saves, []);
  });
});

// A throw in a step jQuery 2 runs as a callback would otherwise leave the
// result pending, and the campaign state queue waits on it.
describe("host reroll handler - a step that throws", () => {
  it("settles and tells the viewer when storing the new offer throws", async () => {
    const { handlers, calls } = build({ upsertThrows: true });

    await captureErrors(async () => {
      assert.equal(
        await rejection(handlers[REQUEST](operator())),
        "records subscriber threw"
      );
    });

    assert.deepEqual(errorsSentBack(calls), ["records subscriber threw"]);
    assert.deepEqual(calls.saves, []);
  });

  it("settles and tells the viewer when dealing the new offer throws", async () => {
    const { handlers, calls } = build({ dealThrows: true });

    await captureErrors(async () => {
      assert.equal(
        await rejection(handlers[REQUEST](operator())),
        "deal threw"
      );
    });

    assert.deepEqual(errorsSentBack(calls), ["deal threw"]);
    assert.deepEqual(calls.upserts, []);
  });

  it("settles without a second reply when a step after the reply throws", async () => {
    const { handlers, calls } = build({ saveThrows: true });

    const errors = await captureErrors(async () => {
      assert.equal(
        await rejection(handlers[REQUEST](operator())),
        "save threw"
      );
    });

    assert.equal(calls.hostOperators.length, 1);
    assert.deepEqual(errorsSentBack(calls), []);
    assert.match(errors[0], /after replying: save threw/);
  });
});

describe("viewer reroll request", () => {
  let timers;

  before(() => {
    timers = installFakeLodashTimers();
  });

  after(() => timers.restore());

  afterEach(() => {
    timers.delayed.length = 0;
  });

  const replyTimeout = () =>
    timers.delayed.filter((entry) => entry.wait === 120000);

  // The host's answer to the viewer's nth request, as the server relays it:
  // the request_id the viewer sent comes back on the envelope.
  const answer = (calls, n, extra) => ({
    request_id: calls.viewerOperators[n][2].request_id,
    payload: Object.assign(
      {
        client_id: "alice",
        client_name: "alice",
        pendingTechCards: pendingTechCards({ cards: [{ id: "x" }] }),
      },
      extra
    ),
  });

  it("asks the host and holds the offer behind the scan", () => {
    const { handle, calls } = build();

    handle.requestReroll(pendingTechCards());

    assert.deepEqual(calls.rerollPending, [true]);
    assert.deepEqual(calls.scanning, [true]);
    assert.equal(calls.viewerOperators.length, 1);
    assert.equal(calls.viewerOperators[0][0], REQUEST);
    assert.deepEqual(calls.viewerOperators[0][1], { star: 2, deal_index: 4 });
  });

  // No host, or a host reload mid-exchange, and no answer ever comes.
  it("lets the offer go when the host never answers", async () => {
    const { handle, calls } = build();

    handle.requestReroll(pendingTechCards());
    const errors = await captureErrors(async () => {
      assert.equal(replyTimeout().length, 1);
      replyTimeout()[0].fn();
    });

    assert.deepEqual(calls.rerollPending, [true, false]);
    assert.deepEqual(calls.scanning, [true, false]);
    assert.match(errors[0], /pending tech reroll got no reply/);
  });

  it("leaves an answered request alone", async () => {
    const { handle, handlers, calls } = build();

    handle.requestReroll(pendingTechCards());
    await handlers[RESULT](answer(calls, 0));
    replyTimeout()[0].fn();

    assert.deepEqual(calls.rerollPending, [true, false]);
    assert.deepEqual(calls.scanning, [true]);
    assert.equal(calls.upserts.length, 1);
  });

  it("does not cut short a newer request when an older one times out", async () => {
    const { handle, handlers, calls } = build();

    handle.requestReroll(pendingTechCards());
    await handlers[RESULT](answer(calls, 0));
    handle.requestReroll(pendingTechCards({ cards: [{ id: "x" }] }));
    replyTimeout()[0].fn();

    assert.deepEqual(calls.rerollPending, [true, false, true]);
    assert.deepEqual(calls.scanning, [true, true]);
  });

  // Asked again after a timeout, the viewer must keep waiting for that answer:
  // freed by the first, it could choose while the second still rerolls.
  it("ignores an older request's answer while a newer one waits", async () => {
    const { handle, handlers, calls } = build();

    handle.requestReroll(pendingTechCards());
    await captureErrors(async () => replyTimeout()[0].fn());
    handle.requestReroll(pendingTechCards());

    const errors = await captureErrors(() =>
      handlers[RESULT](answer(calls, 0))
    );
    assert.match(errors[0], /pending tech reroll result for an older request/);
    assert.deepEqual(calls.upserts, []);
    assert.deepEqual(calls.rerollPending, [true, false, true]);

    await handlers[RESULT](answer(calls, 1));
    assert.equal(calls.upserts.length, 1);
    assert.deepEqual(calls.rerollPending, [true, false, true, false]);
  });
});

describe("viewer reroll result handler", () => {
  // The success path drops the scanning overlay on a 2s cosmetic beat via
  // _.delay, captured rather than left to fire into a torn-down model stub.
  let timers;

  before(() => {
    timers = installFakeLodashTimers();
  });

  after(() => timers.restore());

  afterEach(() => {
    timers.delayed.length = 0;
  });

  const result = (payload) => ({
    payload: Object.assign(
      {
        client_id: "alice",
        client_name: "alice",
        pendingTechCards: pendingTechCards({ cards: [{ id: "x" }] }),
        rerolls_used: 2,
        offer_rerolls: false,
        updated_at: 1234,
      },
      payload
    ),
  });

  it("clears the pending flag whatever the result says", async () => {
    const { handlers, calls } = build();
    await handlers[RESULT](result());
    assert.deepEqual(calls.rerollPending, [false]);
  });

  it("drops the scanning overlay a beat after a successful reroll", async () => {
    const { handlers, calls } = build();

    await handlers[RESULT](result());
    assert.deepEqual(calls.scanning, [], "the overlay must outlast the deal");

    assert.equal(timers.delayed.length, 1);
    assert.equal(timers.delayed[0].wait, 2000);
    timers.delayed[0].fn();
    assert.deepEqual(calls.scanning, [false]);
  });

  it("stores the new offer and updates the reroll counters", async () => {
    const { handlers, calls } = build();

    await handlers[RESULT](result());

    assert.deepEqual(calls.upserts[0].pendingTechCards.cards, [{ id: "x" }]);
    assert.equal(calls.upserts[0].updatedAt, 1234);
    assert.deepEqual(calls.rerollsUsed, [2]);
    assert.deepEqual(calls.offerRerolls, [false]);
    assert.equal(calls.prepared, 1);
  });

  it("offers another reroll when the host says one remains", async () => {
    const { handlers, calls } = build();
    await handlers[RESULT](result({ offer_rerolls: true }));
    assert.deepEqual(calls.offerRerolls, [true]);
  });

  // A host that could not count the rerolls leaves the viewer's counter where
  // it was rather than resetting it.
  it("leaves the reroll counter alone when the host sent no count", async () => {
    const { handlers, calls } = build();
    await handlers[RESULT](result({ rerolls_used: undefined }));
    assert.deepEqual(calls.rerollsUsed, []);
    assert.equal(calls.upserts.length, 1);
  });

  // Every failure has to drop the scanning overlay, or the viewer is left
  // staring at it with no way forward.
  it("stops scanning and stores nothing when the host reports an error", async () => {
    const { handlers, calls } = build();

    const errors = await captureErrors(() =>
      handlers[RESULT](result({ error: "nope" }))
    );

    assert.deepEqual(calls.scanning, [false]);
    assert.deepEqual(calls.upserts, []);
    assert.match(errors[0], /pending tech reroll failed/);
  });

  it("stops scanning on a malformed result", async () => {
    for (const payload of [
      { pendingTechCards: undefined },
      { pendingTechCards: { star: "two", cards: [] } },
      { pendingTechCards: { star: 2, cards: "junk" } },
    ]) {
      const { handlers, calls } = build();
      const errors = await captureErrors(() =>
        handlers[RESULT](result(payload))
      );
      assert.deepEqual(calls.scanning, [false], JSON.stringify(payload));
      assert.deepEqual(calls.upserts, []);
      assert.match(errors[0], /invalid pending tech reroll result/);
      release();
    }
  });

  // An operator with no payload at all reaches the handler through the campaign
  // dispatcher, which only checks the type. Its siblings in cards_start_subcdr.js
  // and coop_ping_operators.js guard the operator itself; this one has to as
  // well, or the viewer is left with the overlay up and a TypeError in the log.
  it("stops scanning on an operator with nothing in it", async () => {
    const { handlers, calls } = build();

    const errors = await captureErrors(() => handlers[RESULT](undefined));

    assert.deepEqual(calls.rerollPending, [false]);
    assert.deepEqual(calls.scanning, [false]);
    assert.deepEqual(calls.upserts, []);
    assert.match(errors[0], /invalid pending tech reroll result/);
  });

  it("stops scanning when the record it names is gone", async () => {
    const { handlers, calls } = build({ records: {} });

    const errors = await captureErrors(() => handlers[RESULT](result()));

    assert.deepEqual(calls.scanning, [false]);
    assert.match(errors[0], /missing inventory for pending tech reroll result/);
  });

  it("stops scanning when the result cannot be stored", async () => {
    const { handlers, calls } = build({ upsertOk: false });

    const errors = await captureErrors(() => handlers[RESULT](result()));

    assert.deepEqual(calls.scanning, [false]);
    assert.match(errors[0], /failed to apply pending tech reroll result/);
  });

  // After the reply timeout the viewer may have chosen from the old hand. The
  // server then holds no offer, so bringing one back would strand the viewer.
  it("drops a late reply once the viewer has chosen", async () => {
    const { handlers, calls } = build({
      records: { alice: record({ pendingTechCards: undefined }) },
    });

    const errors = await captureErrors(() => handlers[RESULT](result()));

    assert.deepEqual(calls.upserts, []);
    assert.deepEqual(calls.rerollsUsed, []);
    assert.match(errors[0], /pending tech reroll result for a closed offer/);
  });

  it("drops a reply meant for an earlier deal", async () => {
    const { handlers, calls } = build({
      records: {
        alice: record({ pendingTechCards: pendingTechCards({ dealIndex: 5 }) }),
      },
    });

    await captureErrors(() => handlers[RESULT](result()));

    assert.deepEqual(calls.upserts, []);
  });

  // Returned rather than fired and forgotten, so the base campaign queue can
  // order the save against the next operator.
  it("returns work the campaign queue can wait on", async () => {
    const { handlers } = build();
    const returned = handlers[RESULT](result());
    assert.equal(typeof returned.then, "function");
    await returned;
  });

  it("reports a failed manifest save, and rejects so the campaign queue sees it", async () => {
    const { handlers } = build({ manifestFails: true });
    let reason;

    const errors = await captureErrors(async () => {
      reason = await rejection(handlers[RESULT](result()));
    });

    assert.ok(
      errors.some((message) => /failed to save rerolled tech/.test(message))
    );
    assert.equal(reason && reason.message, "manifest failed");
  });
});
