"use strict";

// gw_play/coop_loadout_request.js: a co-op viewer's starting inventory, built
// by the host since PA 124753, with GWO's dealer, the war's faction, and the
// race the viewer reported. See coop.md, "Loadouts built on the host".

const { describe, it, beforeEach, afterEach, mock } = require("node:test");
const assert = require("node:assert/strict");
const {
  MOD_ROOT,
  loadCouiModule,
  registerModuleStub,
} = require("../scripts/lib/amd-loader.js");
const { createGlobalStubs } = require("../scripts/lib/global-stubs.js");
const {
  installFakeJQuery,
  resolved,
  makeDeferred,
} = require("../scripts/lib/fake-jquery.js");

const LEGION_MOD = "com.pa.legion-expansion-server";
const BUGS_MOD = "com.pa.ferretmaster.bugs";

// A GWInventory whose apply leaves the loadout's units and a free slot, as a
// start card's buff does, except for a loadout in `hanging`, whose apply never
// ends.
let hanging = [];
function FakeInventory() {
  const state = { cards: [], tags: {}, maxCards: 0, units: [] };
  this.load = (config) => {
    state.cards = config.cards;
    state.tags = config.tags;
  };
  this.setTag = (context, name, value) => {
    state.tags[context] = state.tags[context] || {};
    state.tags[context][name] = value;
  };
  this.applyCards = (done) => {
    if (hanging.includes(state.cards[0].id)) {
      return;
    }
    state.maxCards = 4;
    state.units = ["/pa/units/land/vehicle_factory/vehicle_factory.json"];
    done();
  };
  this.save = () => JSON.parse(JSON.stringify(state));
}
registerModuleStub("shared/gw_inventory", FakeInventory);

// The real dealCard over a deck the test fills: every id loads but those in
// `missing`, and each card's deal records the star it was dealt at, as a real
// card's params may.
const realDeal = loadCouiModule(MOD_ROOT + "/shared/deal.js");
const deckSetups = [];
let missing = [];
registerModuleStub(MOD_ROOT + "/shared/deal.js", {
  setupGwoDeck: (cards, deck, count, loaded, ids) => {
    deckSetups.push(ids);
    ids.forEach((id, index) => {
      if (!missing.includes(id)) {
        cards[index] = {
          id,
          deal: (star) => ({ params: { dealtBy: "gwo", at: star.name } }),
        };
      }
    });
    loaded.resolve();
  },
  dealCard: realDeal.dealCard,
});

registerModuleStub(MOD_ROOT + "/shared/ai.js", {
  CLUSTER_FACTION: 4,
  originSettings: (game) => game.settings,
});

let installed;
let installedAsked = 0;
let installedHangs = false;
registerModuleStub(MOD_ROOT + "/shared/race_mods.js", {
  installedRaces: () => {
    installedAsked += 1;
    return installedHangs ? makeDeferred().promise() : resolved(installed);
  },
});

const coopLoadoutRequest = loadCouiModule(
  MOD_ROOT + "/gw_play/coop_loadout_request.js"
);
const loadoutIds = loadCouiModule(MOD_ROOT + "/shared/loadout_ids.js");

const stubs = createGlobalStubs();
const flush = () => new Promise((resolve) => setImmediate(resolve));

// A war whose host plays `race` for `faction`. settings is the origin's gwaio
// block, undefined for a war without one.
function makeGame(options) {
  const opts = Object.assign({ faction: 0, race: "legion" }, options);
  const tags = {
    playerFaction: opts.faction,
    playerRace: opts.race,
    commander: "/host.json",
  };
  const stars = [{ name: "origin" }, { name: "elsewhere" }];
  return {
    settings: opts.settings,
    inventory: () => ({
      getTag: (context, name) =>
        context === "global" ? tags[name] : undefined,
    }),
    galaxy: () => ({ origin: () => 0, stars: () => stars }),
    stars: stars,
  };
}

// Separate races, in a war recorded with Legion and Bugs.
const SEPARATE = {
  races: {
    perPlayerRace: true,
    mods: [{ identifier: LEGION_MOD }, { identifier: BUGS_MOD }],
  },
};

let scene;

function install(game) {
  const sent = [];
  const errors = [];
  let replies = [];
  installFakeJQuery(stubs);
  stubs.setGlobal(
    "console",
    Object.assign({}, console, { error: (text) => errors.push(text) })
  );
  stubs.setGlobal("model", {
    game: () => game,
    gwoStartingCards: [{ id: "mym_start_a" }],
    gwoNewStartCards: [{ id: "mym_start_b" }],
    send_message: (type, payload, callback) => {
      sent.push({ type, payload });
      callback.apply(null, replies.shift() || [true]);
    },
  });
  return {
    game,
    sent,
    errors,
    replyWith: (list) => {
      replies = list;
    },
  };
}

beforeEach(() => {
  // Legion's server mod is running; Bugs' is not.
  installed = { known: true, races: [{ id: "legion" }] };
  installedAsked = 0;
  installedHangs = false;
  missing = [];
  hanging = [];
  deckSetups.length = 0;
});

afterEach(() => stubs.restoreGlobals());

describe("the race a viewer's inventory is stamped with", () => {
  const raceFor = (game, reported) =>
    coopLoadoutRequest.raceFor(game, reported);

  it("is the host's without Separate races, whatever the viewer reported", async () => {
    scene = install(
      makeGame({ settings: { races: { perPlayerRace: false } } })
    );

    assert.deepEqual(await raceFor(scene.game, "bugs"), { race: "legion" });
    assert.equal(installedAsked, 0);
  });

  it("is the host's in a war with no GWO settings", async () => {
    scene = install(makeGame({ race: undefined }));

    assert.deepEqual(await raceFor(scene.game, "legion"), { race: undefined });
  });

  it("is the host's in a Cluster war, even under Separate races", async () => {
    scene = install(makeGame({ faction: 4, race: "mla", settings: SEPARATE }));

    assert.deepEqual(await raceFor(scene.game, "legion"), { race: "mla" });
    assert.equal(installedAsked, 0);
  });

  it("is the viewer's pick under Separate races when the war offers it", async () => {
    scene = install(makeGame({ settings: SEPARATE }));

    assert.deepEqual(await raceFor(scene.game, "legion"), { race: "legion" });
    assert.deepEqual(await raceFor(scene.game, "mla"), { race: "mla" });
  });

  it("is refused when the host does not run the race's server mod", async () => {
    scene = install(makeGame({ settings: SEPARATE }));

    assert.deepEqual(await raceFor(scene.game, "bugs"), {
      error: "GWO race not offered: bugs",
    });
  });

  it("is refused when the war never recorded the race, or none was reported", async () => {
    scene = install(makeGame({ settings: SEPARATE }));

    assert.match((await raceFor(scene.game, "exiles")).error, /not offered/);
    assert.deepEqual(await raceFor(scene.game, undefined), {
      error: "GWO race not offered: undefined",
    });
  });

  it("takes every recorded race when the host's server mods cannot be read", async () => {
    installed = { known: false };
    scene = install(makeGame({ settings: SEPARATE }));

    assert.deepEqual(await raceFor(scene.game, "bugs"), { race: "bugs" });
  });
});

describe("build", () => {
  it("deals the loadout from GWO's deck, tagged with the host's faction and the race", async () => {
    scene = install(makeGame({ faction: 2 }));
    const created = coopLoadoutRequest.create();

    const saved = await created.build(
      "gwaio_start_naval",
      "/viewer.json",
      {},
      {},
      "bugs"
    );

    assert.deepEqual(saved.cards, [
      { id: "gwaio_start_naval", dealtBy: "gwo" },
    ]);
    assert.deepEqual(saved.tags.global, {
      commander: "/viewer.json",
      playerFaction: 2,
      playerRace: "bugs",
    });
  });

  it("takes the host's race when given none", async () => {
    scene = install(makeGame());
    const saved = await coopLoadoutRequest
      .create()
      .build("gwc_start_vehicle", "/viewer.json", {}, {});

    assert.equal(saved.tags.global.playerRace, "legion");
  });

  it("loads the loadouts the host offers, once, at the first build", async () => {
    scene = install(makeGame());
    const created = coopLoadoutRequest.create();
    assert.deepEqual(deckSetups, []);

    await created.build("mym_start_b", "/viewer.json", {}, {});
    await created.build("gwc_start_air", "/viewer.json", {}, {});

    assert.deepEqual(deckSetups, [
      loadoutIds.all.concat("mym_start_a", "mym_start_b"),
    ]);
  });

  it("rejects a loadout whose card did not load", async () => {
    missing = ["mym_start_a"];
    scene = install(makeGame());

    await assert.rejects(
      coopLoadoutRequest.create().build("mym_start_a", "/viewer.json", {}, {}),
      /GWO card not found: mym_start_a/
    );
  });
});

describe("answer", () => {
  const request = {
    client_id: 7,
    commander: "/viewer.json",
    loadout_card_id: "nem_start_nuke",
  };

  it("replies with the inventory built at the origin star", async () => {
    scene = install(makeGame({ settings: SEPARATE }));

    await coopLoadoutRequest.create().answer(request, "legion");

    assert.equal(scene.sent.length, 1);
    assert.equal(scene.sent[0].type, "set_player_loadout_record");
    assert.equal(scene.sent[0].payload.client_id, 7);
    assert.deepEqual(scene.sent[0].payload.inventory.cards, [
      { id: "nem_start_nuke", dealtBy: "gwo", at: "origin" },
    ]);
    assert.equal(
      scene.sent[0].payload.inventory.tags.global.playerRace,
      "legion"
    );
    assert.equal(scene.sent[0].payload.error, undefined);
    assert.deepEqual(scene.errors, []);
  });

  it("refuses a race the war does not offer, naming it", async () => {
    scene = install(makeGame({ settings: SEPARATE }));

    await coopLoadoutRequest.create().answer(request, "bugs");

    assert.deepEqual(scene.sent, [
      {
        type: "set_player_loadout_record",
        payload: { client_id: 7, error: "GWO race not offered: bugs" },
      },
    ]);
    assert.equal(deckSetups.length, 0);
    assert.match(scene.errors[0], /client=7: GWO race not offered: bugs/);
  });

  it("refuses a loadout that cannot be dealt", async () => {
    missing = ["nem_start_nuke"];
    scene = install(makeGame());

    await coopLoadoutRequest.create().answer(request);

    assert.deepEqual(scene.sent[0].payload, {
      client_id: 7,
      error: "GWO card not found: nem_start_nuke",
    });
  });

  it("waits for the race report before reading the war", async () => {
    scene = install(makeGame({ settings: SEPARATE }));
    let report;
    const reported = new Promise((resolve) => {
      report = resolve;
    });

    const answered = coopLoadoutRequest.create().answer(request, reported);
    await flush();
    assert.deepEqual(scene.sent, []);
    assert.equal(installedAsked, 0);

    report("legion");
    await answered;
    assert.equal(
      scene.sent[0].payload.inventory.tags.global.playerRace,
      "legion"
    );
  });

  // Counted from the request: the report, the race check, and the build all
  // fall inside it.
  const refusesAfter30Seconds = async (reported) => {
    mock.timers.enable({ apis: ["setTimeout"] });
    try {
      const answered = coopLoadoutRequest.create().answer(request, reported);
      await flush();
      mock.timers.tick(29999);
      await flush();
      assert.deepEqual(scene.sent, []);

      mock.timers.tick(1);
      await answered;
      assert.deepEqual(scene.sent, [
        {
          type: "set_player_loadout_record",
          payload: {
            client_id: 7,
            error: "Co-op loadout answer timed out after 30000ms",
          },
        },
      ]);
    } finally {
      mock.timers.reset();
    }
  };

  it("refuses a build that does not settle in 30 seconds", async () => {
    hanging = ["nem_start_nuke"];
    scene = install(makeGame());

    await refusesAfter30Seconds();
  });

  it("refuses when the race report has not come in 30 seconds", async () => {
    scene = install(makeGame({ settings: SEPARATE }));

    await refusesAfter30Seconds(new Promise(() => {}));
  });

  it("refuses when the race check has not settled in 30 seconds", async () => {
    installedHangs = true;
    scene = install(makeGame({ settings: SEPARATE }));

    await refusesAfter30Seconds("legion");
  });

  it("replies with an error when reading the war throws", async () => {
    scene = install({
      inventory: () => {
        throw new Error("no inventory");
      },
    });

    await coopLoadoutRequest.create().answer(request, "legion");

    assert.deepEqual(scene.sent[0].payload, {
      client_id: 7,
      error: "no inventory",
    });
  });

  it("logs a reply the server refuses", async () => {
    scene = install(makeGame());
    scene.replyWith([[false, "No open loadout request for client=7"]]);

    await coopLoadoutRequest.create().answer(request);

    assert.equal(scene.errors.length, 1);
    assert.match(
      scene.errors[0],
      /set_player_loadout_record failed client=7 response="No open loadout request/
    );
  });
});
