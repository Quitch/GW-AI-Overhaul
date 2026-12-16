"use strict";

// The helpers of gw_play/cards_coop_star_cards.js reached through the module's
// test-only hook: when a refresh may run at all, which stars need a card, and
// how a record's star cards are read, pruned and rebuilt. The async refresh the
// factory drives is pinned in cards_coop_star_cards_factory.test.js.

const { describe, it } = require("node:test");
const assert = require("node:assert/strict");
const { requireShippedModule } = require("../scripts/lib/amd-loader.js");
const { viewer } = require("../scripts/lib/coop-fixtures.js");

const starCards = requireShippedModule(
  "coui://ui/mods/com.pa.quitch.gwaioverhaul/gw_play/cards_coop_star_cards.js"
);

// Defaults to the "everything is level" case so each test overrides only what
// it exercises.
function ready(overrides = {}) {
  const records = overrides.records || { alice: { techCardDealCount: 4 } };
  return starCards.viewersReadyForStarRefresh({
    viewers: overrides.viewers || [viewer("alice")],
    findRecord: (client) => records[client.id],
    getDealCount: (record) => (record && record.techCardDealCount) || 0,
    hostDealCount: "hostDealCount" in overrides ? overrides.hostDealCount : 4,
    setupBlocked: overrides.setupBlocked || false,
    turnState: overrides.turnState || "begin",
    aiDeciding: overrides.aiDeciding || false,
  });
}

const aiClient = (id, extra) =>
  Object.assign({ id: id, name: id, role: "ai" }, extra);

describe("viewersReadyForStarRefresh with co-op AI players", () => {
  // The driver settles an AI's deals; a refresh meanwhile would deal from an
  // inventory about to change.
  it("is not ready while an AI player settles its deals", () => {
    assert.equal(ready({ aiDeciding: true }), false);
  });

  it("waits for an AI player to be level with the host, as for a viewer", () => {
    const records = {
      alice: { techCardDealCount: 4 },
      gwo_ai_1: { techCardDealCount: 3 },
    };
    const viewers = [viewer("alice"), aiClient("gwo_ai_1")];
    assert.equal(ready({ viewers, records }), false);

    records.gwo_ai_1.techCardDealCount = 4;
    assert.equal(ready({ viewers, records }), true);
  });

  // An AI has no connection, so nothing about loading applies to it.
  it("asks an AI player nothing about loading", () => {
    const records = { gwo_ai_1: { techCardDealCount: 4 } };
    const viewers = [
      aiClient("gwo_ai_1", {
        requires_loadout: true,
        loading: true,
        loading_status: "picking_tech_cards",
      }),
    ];
    assert.equal(ready({ viewers, records }), true);
  });
});

describe("viewersReadyForStarRefresh", () => {
  it("is ready when every viewer is level with the host", () => {
    assert.equal(ready(), true);
  });

  it("is ready with no viewers at all", () => {
    assert.equal(ready({ viewers: [] }), true);
  });

  // The bug this whole gate exists for. The server asks the host for one
  // catch-up deal at a time, so a rejoining viewer with ten outstanding deals
  // would otherwise drive ten full re-deals of every selectable star.
  it("is not ready while a viewer is still behind the host's deal count", () => {
    assert.equal(
      ready({ records: { alice: { techCardDealCount: 1 } }, hostDealCount: 4 }),
      false
    );
  });

  // gwCampaignPlayerSetupBlocked goes false in this window, which is why the
  // deal-count test above and not that flag is the authoritative one.
  it("is not ready between two catch-up deals", () => {
    assert.equal(
      ready({
        records: { alice: { techCardDealCount: 2 } },
        hostDealCount: 4,
        setupBlocked: false,
      }),
      false
    );
  });

  it("is not ready while a viewer holds an unanswered offer", () => {
    assert.equal(
      ready({
        records: {
          alice: { techCardDealCount: 4, pendingTechCards: { star: 1 } },
        },
      }),
      false
    );
  });

  it("is not ready while a viewer has no record yet", () => {
    assert.equal(ready({ records: {} }), false);
  });

  it("is not ready while a viewer is still loading or picking", () => {
    for (const state of [
      { loading: true },
      { requires_loadout: true },
      { loading_status: "picking_loadout" },
      { loading_status: "picking_tech_cards" },
    ]) {
      assert.equal(
        ready({ viewers: [viewer("alice", state)] }),
        false,
        JSON.stringify(state)
      );
    }
  });

  it("is not ready mid-exploration, when an offer is already on screen", () => {
    assert.equal(ready({ turnState: "explore" }), false);
  });

  it("is not ready if any one of several viewers is behind", () => {
    assert.equal(
      ready({
        viewers: [viewer("alice"), viewer("bob")],
        records: {
          alice: { techCardDealCount: 4 },
          bob: { techCardDealCount: 3 },
        },
      }),
      false
    );
  });

  it("treats an absent host deal count as zero rather than blocking", () => {
    assert.equal(
      ready({ records: { alice: {} }, hostDealCount: undefined }),
      true
    );
  });
});

describe("starCardForRecord", () => {
  const record = {
    gwaioStarCards: { turn: 3, cards: { 12: { id: "gwc_combat_bots" } } },
  };

  // The map is an object in a JSON save, so its keys are strings while every
  // caller holds a number.
  it("finds a card by its numeric star index", () => {
    assert.deepEqual(starCards.starCardForRecord(record, 12), {
      id: "gwc_combat_bots",
    });
    assert.deepEqual(starCards.starCardForRecord(record, "12"), {
      id: "gwc_combat_bots",
    });
  });

  it("is undefined for a star with no card", () => {
    assert.equal(starCards.starCardForRecord(record, 13), undefined);
  });

  it("survives a record that has never been refreshed", () => {
    assert.equal(starCards.starCardForRecord(undefined, 12), undefined);
    assert.equal(starCards.starCardForRecord({}, 12), undefined);
    assert.equal(
      starCards.starCardForRecord({ gwaioStarCards: {} }, 12),
      undefined
    );
    assert.equal(
      starCards.starCardForRecord({ gwaioStarCards: { cards: "junk" } }, 12),
      undefined
    );
  });
});

describe("pruneStarCards", () => {
  const cards = { 1: { id: "a" }, 2: { id: "b" }, 3: { id: "c" } };

  it("drops stars the player has already taken", () => {
    assert.deepEqual(
      starCards.pruneStarCards(cards, (star) => star !== 2),
      { 1: { id: "a" }, 3: { id: "c" } }
    );
  });

  it("does not mutate the map it was given", () => {
    starCards.pruneStarCards(cards, () => false);
    assert.equal(Object.keys(cards).length, 3);
  });

  it("returns an empty map for a missing or malformed field", () => {
    assert.deepEqual(
      starCards.pruneStarCards(undefined, () => true),
      {}
    );
    assert.deepEqual(
      starCards.pruneStarCards({ 1: "junk" }, () => true),
      {}
    );
  });
});

describe("buildStarCardsField", () => {
  it("layers this refresh's cards over the surviving ones", () => {
    assert.deepEqual(
      starCards.buildStarCardsField(
        { 1: { id: "old" }, 2: { id: "keep" } },
        { 1: { id: "new" } },
        7
      ),
      { turn: 7, cards: { 1: { id: "new" }, 2: { id: "keep" } } }
    );
  });

  it("does not mutate the surviving cards", () => {
    const existing = { 1: { id: "old" } };
    starCards.buildStarCardsField(existing, { 1: { id: "new" } }, 7);
    assert.deepEqual(existing, { 1: { id: "old" } });
  });
});

describe("starNeedsViewerCard", () => {
  const base = {
    canSelect: true,
    ai: {},
    treasurePlanet: false,
    replicateStar: false,
    staticTech: false,
    existingCard: undefined,
    redeal: false,
  };
  const needs = (overrides) =>
    starCards.starNeedsViewerCard(Object.assign({}, base, overrides));

  it("wants a card for a selectable AI star", () => {
    assert.equal(needs({}), true);
  });

  it("skips a star the player cannot reach, or that has no AI", () => {
    assert.equal(needs({ canSelect: false }), false);
    assert.equal(needs({ ai: undefined }), false);
  });

  // The treasure planet's offer is a loadout derived at exploration.
  it("skips a treasure planet", () => {
    assert.equal(needs({ treasurePlanet: true }), false);
  });

  // A Replicate star's offer comes from its pool at exploration.
  it("skips a Replicate star", () => {
    assert.equal(needs({ replicateStar: true }), false);
    assert.equal(needs({ replicateStar: true, redeal: true }), false);
  });

  it("fills a gap whatever prompted the refresh", () => {
    assert.equal(needs({ redeal: true }), true);
  });

  // The regression this exists for: a viewer's advertised card must not change
  // while the host is only moving. Only the host's own per-turn deal re-deals.
  it("keeps a card the viewer already holds unless the host re-deals", () => {
    assert.equal(needs({ existingCard: { id: "a" }, redeal: false }), false);
    assert.equal(needs({ existingCard: { id: "a" }, redeal: true }), true);
  });

  it("never replaces a card in a war that froze its tech", () => {
    assert.equal(
      needs({ existingCard: { id: "a" }, redeal: true, staticTech: true }),
      false
    );
    assert.equal(needs({ staticTech: true }), true);
  });
});
