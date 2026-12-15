"use strict";

// gw_coop_per_player_loadout/gwo_loadouts.js, run as the scene runs it: which
// race the viewer's loadouts lock for, which the host cannot apply, when Join
// opens, and what Join sends and shows. See races.md, and coop.md, "Loadouts
// the host can apply" and "Loadouts built on the host".

const { describe, it, beforeEach, afterEach } = require("node:test");
const assert = require("node:assert/strict");
const {
  MOD_ROOT,
  loadCouiModule,
  registerModuleStub,
  requireShippedModule,
} = require("../scripts/lib/amd-loader.js");
const { createGlobalStubs } = require("../scripts/lib/global-stubs.js");
const { createFakeJQuery } = require("../scripts/lib/fake-jquery.js");
const {
  makeObservable,
  makeObservableArray,
} = require("../scripts/lib/fake-knockout.js");
const { runSceneScript } = require("../scripts/lib/scene-script.js");

registerModuleStub("shared/gw_common", {
  manifest: {},
  bank: { hasStartCard: () => true },
});
const hostWar = requireShippedModule(
  MOD_ROOT + "/gw_coop_per_player_loadout/host_war.js"
);
const coopLoadoutError = loadCouiModule(
  MOD_ROOT + "/shared/coop_loadout_error.js"
);

const stubs = createGlobalStubs();

// A loadout card as shared/loadouts.js builds one: race-locked when the race
// in play is not MLA, as an MLA-only loadout is, and host-locked when the
// scene's offers says the host cannot apply it.
function card(id, locked, offers) {
  return {
    id: () => id,
    gwoRaceLocked: locked,
    gwoHostLocked: !!offers && !offers(id),
  };
}

const MOD_LOADOUT = "mym_start_engineer";
const MOD_INDEX = 2;

let scene;

// Runs the scene script with the war and the banks held, so a test settles
// each when it chooses. Before PA 124753, `viewerBuilds`, stock's scene has a
// builder of its own. The server answers each message with `replies`, in turn,
// or success.
function runScene(options) {
  const opts = options || {};
  const markup = [];
  const sent = [];
  const replies = [];
  // The scene's DOM calls: the reason line appended to the card, and the
  // refusal line put before the commit buttons.
  const $ = Object.assign(
    (selector) => ({
      append: (html) => markup.push(["append", selector, html]),
      before: (html) => markup.push(["before", selector, html]),
    }),
    createFakeJQuery({ sync: true })
  );
  const war = $.Deferred();
  const banks = $.Deferred();
  const built = [];
  const errors = [];
  const model = {
    ready: () => true,
    startCards: makeObservableArray([]),
    activeStartCardIndex: makeObservable(0),
    gwoViewerRace: makeObservable("mla"),
    sendMessage: (type, payload, callback) => {
      sent.push({ type, payload });
      if (callback) {
        callback.apply(null, replies.shift() || [true]);
      }
    },
  };
  if (opts.viewerBuilds) {
    model.buildStartingInventory = () => "stock build";
  }
  model.activeStartCard = Object.assign(
    () => model.startCards()[model.activeStartCardIndex()],
    { peek: () => model.startCards()[model.activeStartCardIndex()] }
  );

  stubs.setGlobal("$", $);
  stubs.setGlobal("ko", {
    observable: makeObservable,
    observableArray: makeObservableArray,
    computed: (fn) => fn,
  });
  stubs.setGlobal("model", model);
  stubs.setGlobal("loadHtml", (url) => "html of " + url);
  stubs.setGlobal("locTree", () => markup.push(["locTree"]));
  stubs.setGlobal("console", { error: (text) => errors.push(text) });
  stubs.setGlobal("requireGW", (ids, onLoad) =>
    onLoad(
      {
        allCards: [],
        startCards: (offers) => {
          const race = model.gwoViewerPlayerRace();
          built.push(race);
          return [
            card("gwc_start_vehicle", false, offers),
            card("gwaio_start_paratrooper", race !== "mla", offers),
            card(MOD_LOADOUT, false, offers),
          ];
        },
      },
      {},
      { setupGwoDeck: () => {} },
      { load: () => banks.promise() },
      {
        load: () => war.promise(),
        playerRace: hostWar.playerRace,
        offersLoadout: hostWar.offersLoadout,
      },
      {
        selectableIndex: (cards, activeId, cardId, isLocked) =>
          cards.findIndex((each) => !isLocked(each)),
      },
      { build: (params) => $.Deferred().resolve(params).promise() },
      coopLoadoutError
    )
  );

  runSceneScript(MOD_ROOT + "/gw_coop_per_player_loadout/gwo_loadouts.js");
  return { model, war, banks, built, errors, markup, sent, replies };
}

function selectParatrooper() {
  scene.model.activeStartCardIndex(1);
}

beforeEach(() => {
  scene = runScene();
});

afterEach(() => stubs.restoreGlobals());

describe("the race a viewer's loadouts lock for", () => {
  it("is the host's race without Separate races, though the picker holds MLA", () => {
    scene.banks.resolve();
    scene.war.resolve({ race: "legion", perPlayerRace: false });

    assert.equal(scene.model.gwoViewerRace(), "mla");
    assert.equal(scene.model.gwoViewerPlayerRace(), "legion");
    selectParatrooper();
    assert.equal(scene.model.ready(), false);
  });

  it("is the viewer's pick under Separate races", () => {
    scene.banks.resolve();
    scene.war.resolve({ race: "legion", perPlayerRace: true });

    scene.model.gwoViewerRace("mla");
    assert.equal(scene.model.gwoViewerPlayerRace(), "mla");
  });

  it("is MLA for a war that records no race", () => {
    scene.banks.resolve();
    scene.war.resolve({ race: undefined, perPlayerRace: false });

    assert.equal(scene.model.gwoViewerPlayerRace(), "mla");
  });

  it("is no race before the war has been read", () => {
    assert.equal(scene.model.gwoViewerPlayerRace(), undefined);
  });
});

describe("Join", () => {
  it("stays closed until both the banks and the war have resolved", () => {
    assert.equal(scene.model.ready(), false);

    scene.war.resolve({ race: "legion", perPlayerRace: false });
    assert.equal(scene.model.ready(), false);
    assert.deepEqual(scene.built, []);

    scene.banks.resolve();
    assert.deepEqual(scene.built, ["legion"]);
    assert.equal(scene.model.ready(), true);
  });

  it("opens whichever of the two resolves last", () => {
    scene.banks.resolve();
    assert.equal(scene.model.ready(), false);

    scene.war.resolve({ race: "legion", perPlayerRace: false });
    assert.deepEqual(scene.built, ["legion"]);
    assert.equal(scene.model.ready(), true);
  });

  it("stays closed, and lets a later consumer of the war run, when the build throws", () => {
    scene.banks.resolve();
    scene.model.gwoViewerRace = () => {
      throw new Error("build failed");
    };

    let joined = false;
    scene.war.resolve({ race: "legion", perPlayerRace: false });
    scene.war.promise().then(() => {
      joined = true;
    });

    assert.equal(joined, true);
    assert.equal(scene.model.ready(), false);
    assert.equal(scene.errors.length, 1);
    assert.match(scene.errors[0], /build failed/);
  });
});

describe("loadouts the host cannot apply", () => {
  const modCard = () => scene.model.startCards()[MOD_INDEX];

  it("are locked when the host's list leaves them out, and Join refuses one", () => {
    scene.banks.resolve();
    scene.war.resolve({
      race: "mla",
      perPlayerRace: false,
      loadouts: ["gwc_start_vehicle"],
    });

    assert.equal(modCard().gwoHostLocked, true);
    assert.equal(scene.model.ready(), true);
    scene.model.activeStartCardIndex(MOD_INDEX);
    assert.equal(scene.model.ready(), false);
  });

  it("are offered when the host lists them", () => {
    scene.banks.resolve();
    scene.war.resolve({
      race: "mla",
      perPlayerRace: false,
      loadouts: ["gwc_start_vehicle", MOD_LOADOUT],
    });

    assert.equal(modCard().gwoHostLocked, false);
    scene.model.activeStartCardIndex(MOD_INDEX);
    assert.equal(scene.model.ready(), true);
  });

  it("leave only GWO's own offered when the host's list is unknown", () => {
    scene.banks.resolve();
    scene.war.resolve({ race: "mla", perPlayerRace: false });

    assert.deepEqual(
      scene.model
        .startCards()
        .filter((each) => each.gwoHostLocked)
        .map((each) => each.id()),
      [MOD_LOADOUT]
    );
  });

  it("move a selection that rests on one", () => {
    scene.model.activeStartCardIndex(MOD_INDEX);
    scene.banks.resolve();
    scene.war.resolve({ race: "mla", perPlayerRace: false, loadouts: [] });

    assert.equal(scene.model.activeStartCardIndex(), 0);
    assert.equal(scene.model.ready(), true);
  });

  it("carry the reason line, added to the card before the bindings", () => {
    assert.deepEqual(scene.markup.slice(0, 2), [
      [
        "append",
        "#start-cards .card",
        "html of " +
          MOD_ROOT +
          "/gw_coop_per_player_loadout/host_lock_reason.html",
      ],
      ["locTree"],
    ]);
  });
});

describe("the starting inventory", () => {
  it("is stamped with the host's race without Separate races", () => {
    scene.war.resolve({ race: "legion", perPlayerRace: false, faction: 2 });

    let params;
    scene.model.buildStartingInventory("gwc_start_vehicle").then((value) => {
      params = value;
    });

    assert.equal(params.playerRace, "legion");
    assert.equal(params.playerFaction, 2);
  });

  it("carries no race for a war that records none", () => {
    scene.war.resolve({ race: undefined, perPlayerRace: false });

    let params;
    scene.model.buildStartingInventory("gwc_start_vehicle").then((value) => {
      params = value;
    });

    assert.equal(params.playerRace, undefined);
  });
});

describe("shared/loadouts.js in the co-op scene", () => {
  const known = (data) => ({ id: () => data.id, btnClass: () => "" });

  function loadLoadouts() {
    registerModuleStub(
      "coui://ui/mods/com.pa.quitch.gwaioverhaul/shared/bank.js",
      {
        hasStartCard: () => true,
      }
    );
    registerModuleStub(
      "coui://ui/mods/com.pa.quitch.gwaioverhaul/shared/loadout_banks.js",
      { hasStartCard: () => true }
    );
    stubs.setGlobal("model", {});
    return loadCouiModule(
      "coui://ui/mods/com.pa.quitch.gwaioverhaul/shared/loadouts.js"
    );
  }

  function lockedIds(loadouts, viewerModel) {
    stubs.setGlobal(
      "model",
      Object.assign(
        { makeKnown: known, makeUnknown: known, gwoViewerRace: () => "mla" },
        viewerModel
      )
    );
    return loadouts
      .startCards()
      .filter((each) => each.gwoRaceLocked)
      .map((each) => each.id());
  }

  it("locks for the race the viewer plays, not the picker's value", () => {
    const loadouts = loadLoadouts();
    stubs.setGlobal("ko", { computed: (fn) => fn });

    const locked = lockedIds(loadouts, {
      gwoViewerPlayerRace: () => "legion",
    });

    assert.ok(locked.includes("gwaio_start_paratrooper"), locked.join());
    assert.deepEqual(
      lockedIds(loadouts, { gwoViewerPlayerRace: () => "mla" }),
      []
    );
  });

  it("locks what the host does not offer, and only when told what it offers", () => {
    const loadouts = loadLoadouts();
    stubs.setGlobal("ko", { computed: (fn) => fn });
    stubs.setGlobal("model", {
      makeKnown: known,
      makeUnknown: known,
      gwoViewerPlayerRace: () => "legion",
    });

    const cards = loadouts.startCards(
      (id) => id !== "gwaio_start_paratrooper" && id !== "gwc_start_air"
    );
    const hostLocked = cards.filter((each) => each.gwoHostLocked);

    assert.deepEqual(
      hostLocked.map((each) => each.id()),
      ["gwc_start_air", "gwaio_start_paratrooper"]
    );
    assert.equal(hostLocked[0].btnClass(), " gwo-host-locked");
    // Locked for the race as well, so it carries both classes.
    assert.equal(hostLocked[1].gwoRaceLocked, true);
    assert.equal(hostLocked[1].btnClass(), " gwo-race-locked gwo-host-locked");
    assert.deepEqual(
      loadouts.startCards().filter((each) => each.gwoHostLocked),
      []
    );
  });
});

describe("Join's request", () => {
  const LOADOUT = {
    commander: "/viewer.json",
    loadout_card_id: "gwc_start_air",
  };
  const submit = (callback) =>
    scene.model.sendMessage("set_player_loadout", LOADOUT, callback);

  it("comes after the race the viewer picked, so the host can stamp it", () => {
    scene.model.gwoViewerRace("legion");
    submit();

    assert.deepEqual(
      scene.sent.map((each) => each.type),
      ["gw_campaign_viewer_operator", "set_player_loadout"]
    );
    assert.equal(scene.sent[0].payload.type, "gwo_loadout_race");
    assert.deepEqual(scene.sent[0].payload.payload, { race: "legion" });
    assert.equal(typeof scene.sent[0].payload.timestamp, "number");
    assert.deepEqual(scene.sent[1].payload, LOADOUT);
  });

  it("goes alone before PA 124753, when the scene builds the inventory", () => {
    scene = runScene({ viewerBuilds: true });
    submit();

    assert.deepEqual(
      scene.sent.map((each) => each.type),
      ["set_player_loadout"]
    );
  });

  it("leaves every other message as it is", () => {
    const callback = () => {};
    scene.model.sendMessage("leave_gw_campaign", {}, callback);

    assert.deepEqual(scene.sent, [{ type: "leave_gw_campaign", payload: {} }]);
  });

  it("shows why the host refused it, and hands stock the reply", () => {
    const replies = [];
    scene.replies.push([
      false,
      "The host could not build loadout gwc_start_air: GWO race not offered: bugs",
    ]);

    submit((success, response) => replies.push([success, response]));

    assert.equal(
      scene.model.gwoLoadoutError(),
      coopLoadoutError.message("GWO race not offered: bugs")
    );
    assert.deepEqual(replies, [
      [
        false,
        "The host could not build loadout gwc_start_air: GWO race not offered: bugs",
      ],
    ]);
  });

  it("shows the general refusal for any other failure, and clears it on the next Join", () => {
    scene.replies.push([false, "Host is not connected"]);
    submit();
    assert.equal(
      scene.model.gwoLoadoutError(),
      coopLoadoutError.message("Host is not connected")
    );

    submit();
    assert.equal(scene.model.gwoLoadoutError(), "");
  });

  it("puts the refusal line before the commit buttons, before the bindings", () => {
    assert.deepEqual(scene.markup[2], [
      "before",
      ".div_commit_cont",
      "html of " + MOD_ROOT + "/gw_coop_per_player_loadout/loadout_error.html",
    ]);
  });
});
