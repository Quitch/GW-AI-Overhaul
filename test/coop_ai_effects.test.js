"use strict";

// gw_play/coop_ai_effects.js: what a card does to a co-op AI player's
// inventory, found by applying it through the real shadowed GWInventory with
// real cards. The base-game modules GWInventory reads are stubbed; the cards
// and the bank are the shipped ones. See tech-cards.md, "How AI players judge
// a card".

const { describe, it, before, after, mock } = require("node:test");
const assert = require("node:assert/strict");

const {
  loadCouiModule,
  installGlobals,
  registerModuleStub,
} = require("../scripts/lib/amd-loader.js");
const { listCardFiles, loadCard } = require("../scripts/lib/card-files.js");
const { createGlobalStubs } = require("../scripts/lib/global-stubs.js");
const {
  installFakeMessageChannel,
} = require("../scripts/lib/fake-message-channel.js");
const {
  makeObservable,
  makeObservableArray,
} = require("../scripts/lib/fake-knockout.js");

installGlobals();
const stockBank = {
  addStartCard: () => true,
  hasStartCard: () => false,
};
registerModuleStub("shared/gw_common", {
  balance: {
    initialCardSlots: 4,
    numberOfSystems: [18, 24, 36, 54, 78, 108, 144, 186, 234],
  },
  bank: stockBank,
});
registerModuleStub("shared/gw_bank", stockBank);
registerModuleStub("shared/gw_game_patches", { patch: () => {} });
// gwc_minion reads the factions in deal() alone.
registerModuleStub("shared/gw_factions", [{ minions: [] }]);

const stubs = createGlobalStubs();
// As knockout's own: every enumerable property, the prototype's methods
// included, with each observable read. GWInventory.save() is this, so a save
// carries GWInventory's methods, as it does in the game.
const toJS = (target) => {
  const out = {};
  for (const key in target) {
    const value = target[key];
    out[key] =
      typeof value === "function" && value.subscribe
        ? JSON.parse(JSON.stringify(value()))
        : value;
  }
  return out;
};
stubs.setGlobal("ko", {
  observable: makeObservable,
  observableArray: makeObservableArray,
  toJS: toJS,
  toJSON: (target) => JSON.stringify(toJS(target)),
});
stubs.setGlobal("localStorage", { setItem: () => {} });
installFakeMessageChannel(stubs.setGlobal, { auto: true });

// Card ids that never answer, as a card mod whose file hangs would.
const hanging = new Set();
// As RequireJS: a card is defined once it has loaded, and the string form
// returns a defined card.
const loaded = new Map();
const requireCards = (ids, onLoad, onError) => {
  if (typeof ids === "string") {
    return loaded.get(ids);
  }
  const id = String(ids[0]).replace("cards/", "");
  if (hanging.has(id)) {
    return undefined;
  }
  let card;
  try {
    card = FIXTURE_CARDS[id] || loadCouiModule("cards/" + id);
  } catch (error) {
    onError(error);
    return undefined;
  }
  loaded.set("cards/" + id, card);
  onLoad(card);
  return undefined;
};
requireCards.defined = (id) => loaded.has(id);
stubs.setGlobal("requireGW", requireCards);
after(() => stubs.restoreGlobals());

const GWInventory = loadCouiModule("shared/gw_inventory");
const makeEffects = loadCouiModule(
  "coui://ui/mods/com.pa.quitch.gwaioverhaul/gw_play/coop_ai_effects.js"
);
const coopAiCards = loadCouiModule(
  "coui://ui/mods/com.pa.quitch.gwaioverhaul/shared/coop_ai_cards.js"
);
const coopAiUnits = loadCouiModule(
  "coui://ui/mods/com.pa.quitch.gwaioverhaul/shared/coop_ai_units.js"
);
const groups = loadCouiModule(
  "coui://ui/mods/com.pa.quitch.gwaioverhaul/shared/unit_groups.js"
);
const gwoUnit = loadCouiModule(
  "coui://ui/mods/com.pa.quitch.gwaioverhaul/shared/units.js"
);
const gwoCard = loadCouiModule(
  "coui://ui/mods/com.pa.quitch.gwaioverhaul/shared/cards.js"
);
const coopAiDriver = loadCouiModule(
  "coui://ui/mods/com.pa.quitch.gwaioverhaul/gw_play/coop_ai_driver.js"
);
const gwoAI = loadCouiModule(
  "coui://ui/mods/com.pa.quitch.gwaioverhaul/shared/ai.js"
);
const unitCells = loadCouiModule(
  "coui://ui/mods/com.pa.quitch.gwaioverhaul/shared/unit_cells.js"
);

// Third-party tech cards in the New-GW-Cards template's shape. One unlocks the
// Slammer and names it nowhere else, so a co-op AI player can only judge it by
// what applying it does; one throws, as a broken card mod's might; one writes
// its own tag and params; one forbids units in dull() by a lone path and a
// nested group.
const fixtureCard = (name, chance, buff, dull = () => {}) => ({
  visible: () => true,
  summarize: () => "!LOC:" + name,
  describe: () => "!LOC:Fixture.",
  icon: () => "",
  audio: () => ({ found: "/VO/Computer/gw/board_tech_available_bot" }),
  getContext: gwoCard.getContext,
  deal: () => ({ chance }),
  buff,
  dull,
});
const FIXTURE_CARDS = {
  fixture_coopai_effect: fixtureCard("Fixture Slammer Tech", 60, (inventory) =>
    inventory.addUnits([gwoUnit.slammer])
  ),
  fixture_coopai_throws: fixtureCard("Fixture Broken Tech", 50, () => {
    throw new Error("fixture buff failed");
  }),
  // Writes a tag of its own that no dull() takes back, and its own params.
  fixture_coopai_writes: fixtureCard(
    "Fixture Writing Tech",
    40,
    (inventory, params) => {
      inventory.setTag("", "buffs", inventory.getTag("", "buffs", 0) + 1);
      params.buffs = (params.buffs || 0) + 1;
    }
  ),
  // A multiplier with an unlock beside it, as Replicated Card copies one.
  fixture_coopai_multiply: fixtureCard(
    "Fixture Multiplier Tech",
    20,
    (inventory) => {
      inventory.addMods([
        { file: gwoUnit.dox, path: "max_health", op: "multiply", value: 2 },
      ]);
      inventory.addUnits([gwoUnit.slammer]);
    }
  ),
  fixture_coopai_strips: fixtureCard(
    "Fixture Stripping Tech",
    30,
    (inventory) =>
      inventory.addUnits([gwoUnit.atlas, gwoUnit.bumblebee, gwoUnit.firefly]),
    (inventory) => {
      inventory.removeUnits(gwoUnit.atlas);
      inventory.removeUnits([gwoUnit.bumblebee, [gwoUnit.firefly]]);
    }
  ),
};

// A loadout from a card mod, written as the New-GW-Cards template writes one,
// with its own bank.
const modBank = { added: [], addStartCard: (card) => modBank.added.push(card) };
const modLoadoutCard = { id: "fixture_start_mod" };
const modLoadout = gwoCard.loadout(modLoadoutCard, {
  bank: modBank,
  start: { buff: () => {} },
});
FIXTURE_CARDS[modLoadoutCard.id] = fixtureCard(
  "Fixture Loadout",
  0,
  modLoadout.buff,
  modLoadout.dull
);

const COMMANDER = "/pa/units/commanders/imperial_able/imperial_able.json";

// A bot AI's saved inventory: the Bot Commander loadout alone.
const BOT_AI = {
  cards: [{ id: "gwc_start_bot" }],
  tags: { global: { commander: COMMANDER, playerFaction: 0 } },
};

const lookup = coopAiUnits.fromGroups(groups);
const context = (overrides) =>
  Object.assign(
    { lookup, commander: COMMANDER, teamDomains: ["Land"] },
    overrides
  );

let errorMock;
before(() => {
  errorMock = mock.method(console, "error", () => {});
});
after(() => errorMock.mock.restore());

function effects(timeoutMs) {
  return makeEffects({
    GWInventory: GWInventory,
    stockBank: stockBank,
    timeoutMs: timeoutMs || 2000,
  });
}

describe("coop_ai_effects", () => {
  it("applies the AI's saved inventory through the real cards", async () => {
    const applied = await effects().apply(BOT_AI);

    assert.ok(applied.units.includes(gwoUnit.botFactory));
    assert.ok(applied.units.includes(gwoUnit.dox));
    assert.ok(applied.units.includes(COMMANDER));
    assert.equal(applied.maxCards, 5);
  });

  it("serves one apply per distinct inventory", () => {
    const run = effects();
    assert.equal(
      run.apply(BOT_AI),
      run.apply(JSON.parse(JSON.stringify(BOT_AI)))
    );
  });

  // A long war judges thousands of inventories; only the latest are kept.
  it("keeps only the latest applies", async () => {
    const run = effects();
    const variant = (n) => ({
      cards: BOT_AI.cards,
      tags: { global: Object.assign({ n: n }, BOT_AI.tags.global) },
    });

    const first = run.apply(variant(0));
    let last;
    for (let n = 1; n <= makeEffects.MAX_CACHED; n++) {
      last = run.apply(variant(n));
    }
    await last;

    assert.equal(run.apply(variant(makeEffects.MAX_CACHED)), last);
    assert.notEqual(run.apply(variant(0)), first);
  });

  // The AI fields bots, so a bot damage card is worth more to it than an air
  // one, whose units it cannot build.
  it("values bot damage above air damage for a bot AI", async () => {
    const run = effects();
    const [before, bots] = await run.withCard(BOT_AI, {
      id: "gwc_damage_bots",
    });
    const [, air] = await run.withCard(BOT_AI, { id: "gwc_damage_air" });

    const botScore = coopAiCards.scoreCard(before, bots, context());
    const airScore = coopAiCards.scoreCard(before, air, context());
    assert.ok(botScore.mods > 0, JSON.stringify(botScore));
    assert.equal(airScore.mods, 0);
    assert.ok(botScore.total > airScore.total);
  });

  it("judges a third-party card by its effect alone", async () => {
    const [before, after] = await effects().withCard(BOT_AI, {
      id: "fixture_coopai_effect",
    });

    assert.ok(after.units.includes(gwoUnit.slammer));
    assert.ok(coopAiCards.scoreCard(before, after, context()).unlock > 0);
  });

  // GWInventory catches a card's throw and finishes the apply, so a broken
  // card mod shows no effect and keeps only the floor its deal weight earns.
  it("completes an apply whose card throws, and floors the card", async () => {
    const [before, after] = await effects().withCard(BOT_AI, {
      id: "fixture_coopai_throws",
    });
    const score = coopAiCards.scoreCard(before, after, context({ chance: 50 }));

    assert.deepEqual(after.units.sort(), before.units.sort());
    assert.equal(score.unlock, 0);
    assert.ok(score.floor > 0);
  });

  it("gives up on an apply that never finishes, and frees the banks", async () => {
    hanging.add("fixture_hangs");
    const run = effects(50);
    await assert.rejects(
      run.apply({ cards: [{ id: "fixture_hangs" }], tags: {} }),
      /timed out/
    );
    // The hold is gone, and the next apply runs.
    assert.equal(stockBank.addStartCard({ id: "x" }), true);
    const applied = await run.apply(BOT_AI);
    assert.ok(applied.units.length > 0);
  });

  // A save copies GWInventory's methods; an applied inventory must not look
  // like a GWInventory to raceOf or teammates.
  it("hands back plain data, with no GWInventory methods on it", async () => {
    const applied = await effects().apply(BOT_AI);
    const functions = Object.keys(applied).filter(
      (key) => typeof applied[key] === "function"
    );
    assert.deepEqual(functions, []);
    assert.equal(
      typeof GWInventory.prototype.getTag,
      "function",
      "the fixture's GWInventory has methods to leak"
    );
  });

  // An apply reads the observables one by one rather than calling save(), so
  // a field GWInventory gains must be read there too.
  it("hands back every field a save holds", async () => {
    const applied = await effects().apply(BOT_AI);
    assert.deepEqual(
      Object.keys(applied),
      Object.keys(makeEffects.plain(new GWInventory().save()))
    );
  });

  // Tourist Commander's dull removes its forbidden units on every apply,
  // whether or not anything granted them.
  it("lists the units the cards strip, and no copy of the result carries them", async () => {
    const run = effects();
    const start = await run.apply(BOT_AI);
    const tourist = await run.apply({
      cards: [{ id: "gwaio_start_tourist" }],
      tags: BOT_AI.tags,
    });

    assert.ok(start.units.includes(gwoUnit.metalExtractor));
    assert.ok(!start.units.includes(gwoUnit.jig));
    assert.deepEqual(start.strippedUnits, []);
    assert.deepEqual(
      tourist.strippedUnits.slice().sort(),
      [
        gwoUnit.geothermalPlant,
        gwoUnit.metalExtractor,
        gwoUnit.metalExtractorAdvanced,
        gwoUnit.jig,
      ].sort()
    );

    assert.ok(!JSON.stringify(tourist).includes("strippedUnits"));
    assert.equal(_.cloneDeep(tourist).strippedUnits, undefined);
    assert.equal(
      coopAiDriver.storedInventory(tourist).strippedUnits,
      undefined
    );
  });

  it("lists units removed by a lone path or a nested group", async () => {
    const applied = await effects().apply({
      cards: BOT_AI.cards.concat([{ id: "fixture_coopai_strips" }]),
      tags: BOT_AI.tags,
    });

    assert.deepEqual(
      applied.strippedUnits.slice().sort(),
      [gwoUnit.atlas, gwoUnit.bumblebee, gwoUnit.firefly].sort()
    );
  });

  it("values an upgrade for a unit the AI's loadout forbids at nothing later", async () => {
    const run = effects();
    const tourist = {
      cards: [{ id: "gwaio_start_tourist" }],
      tags: BOT_AI.tags,
    };
    const jig = { id: "gwaio_upgrade_jig" };
    const [botBefore, botAfter] = await run.withCard(BOT_AI, jig);
    const [touristBefore, touristAfter] = await run.withCard(tourist, jig);

    assert.ok(coopAiCards.scoreCard(botBefore, botAfter, context()).later > 0);
    assert.equal(
      coopAiCards.scoreCard(touristBefore, touristAfter, context()).later,
      0
    );
  });

  it("runs one apply at a time", async () => {
    const run = effects();
    const order = [];
    const first = run.apply(BOT_AI).then(() => order.push("bot"));
    const second = run
      .apply({
        cards: [{ id: "gwc_start_air" }],
        tags: BOT_AI.tags,
      })
      .then(() => order.push("air"));
    await Promise.all([first, second]);
    assert.deepEqual(order, ["bot", "air"]);
  });

  it("values a held card by what a swap's bank loses without it", async () => {
    const saved = {
      cards: [{ id: "gwc_start_bot" }, { id: "gwc_damage_bots" }],
      tags: BOT_AI.tags,
    };
    const incoming = { id: "gwc_enable_air_t1" };
    const run = effects();
    const swapped = await run.apply(
      makeEffects.addCard(makeEffects.removeCard(saved, 1), incoming)
    );
    const withIt = await run.apply(makeEffects.addCard(saved, incoming));

    assert.deepEqual(
      swapped.cards.map((card) => card.id),
      ["gwc_start_bot", "gwc_enable_air_t1"]
    );
    assert.ok(coopAiCards.scoreCard(swapped, withIt, context()).mods > 0);
  });

  // gwc_minion.js's rule, on the shipped loadouts: Tourist strips every
  // extractor on each apply, while a T1 factory card gives Naval a factory.
  it("tells a loadout no card can make fight from one a factory card can", async () => {
    const run = effects();
    const loadout = (id) =>
      run.apply({ cards: [{ id: id }], tags: BOT_AI.tags });
    const tourist = await loadout("gwaio_start_tourist");
    const naval = await loadout("gwaio_start_naval");
    const navalWithFactory = await run.apply({
      cards: [{ id: "gwaio_start_naval" }, { id: "gwc_enable_bots_t1" }],
      tags: BOT_AI.tags,
    });

    assert.equal(gwoAI.armyGap(tourist.units), "extractor");
    assert.equal(
      gwoAI.armyGapClosable("extractor", tourist.strippedUnits),
      false
    );
    assert.equal(gwoAI.armyGap(naval.units), "landFactory");
    assert.equal(
      gwoAI.armyGapClosable("landFactory", naval.strippedUnits),
      true
    );
    assert.equal(gwoAI.armyGap(navalWithFactory.units), undefined);
  });

  it("gives Rapid Deployment a factory card, as its Bot Factory builds only a fabricator", async () => {
    const run = effects();
    const apply = (ids) =>
      run.apply({ cards: ids.map((id) => ({ id: id })), tags: BOT_AI.tags });
    const rapid = await apply(["gwaio_start_rapid"]);

    assert.ok(rapid.units.includes(groups.botFactories[0]));
    assert.equal(gwoAI.armyGap(rapid.units), "landFactory");
    assert.equal(
      gwoAI.armyGapClosable("landFactory", rapid.strippedUnits),
      true
    );
    const replicate = await apply([
      "gwaio_start_rapid",
      "gwaio_replicate_tech",
    ]);
    assert.ok(replicate.units.includes(gwoUnit.replicate.factory));
    assert.equal(gwoAI.armyGap(replicate.units), "landFactory");
    for (const id of [
      "gwc_enable_air_t1",
      "gwc_enable_bots_t1",
      "gwc_enable_vehicles_t1",
    ]) {
      const armed = await apply(["gwaio_start_rapid", id]);
      assert.equal(gwoAI.armyGap(armed.units), undefined, id);
    }
  });

  // As every advanced-fabber card does, or the fabber cannot build them.
  it("gives every loadout with an advanced fabber the advanced structures", async () => {
    const run = effects();
    const loadoutIds = loadCouiModule(
      "coui://ui/mods/com.pa.quitch.gwaioverhaul/shared/loadout_ids.js"
    ).all;
    const checked = [];
    for (const id of loadoutIds) {
      const applied = await run.apply({
        cards: [{ id: id }],
        tags: BOT_AI.tags,
      });
      if (_.intersection(applied.units, groups.fabbersAdvanced).length === 0) {
        continue;
      }
      checked.push(id);
      assert.deepEqual(
        _.difference(groups.starterUnitsAdvanced, applied.units),
        [],
        id
      );
    }
    assert.ok(checked.includes("gwaio_start_naval"));
  });

  it("puts a loadout first and a tech card last", () => {
    assert.deepEqual(
      makeEffects.addCard({ cards: [{ id: "a" }] }, { id: "l" }, true).cards,
      [{ id: "l" }, { id: "a" }]
    );
    assert.deepEqual(
      makeEffects.addCard({ cards: [{ id: "a" }] }, { id: "b" }).cards,
      [{ id: "a" }, { id: "b" }]
    );
    assert.deepEqual(
      makeEffects.removeCard({ cards: [{ id: "a" }, { id: "b" }] }, 0).cards,
      [{ id: "b" }]
    );
    assert.deepEqual(
      makeEffects.removeCard(
        { cards: [{ id: "a" }, { id: "b" }, { id: "c" }] },
        [2, 0]
      ).cards,
      [{ id: "b" }]
    );
  });
});

// An apply copies a saved inventory's cards and tags alone, a scratch
// inventory shares all but its card list with the saved one, and a deal
// reads a JSON copy of an applied inventory. Each must give what a whole deep
// copy gives.

// The whole saved inventory deep-copied, loaded, and applied, with the units
// its cards remove noted.
const applyWholeCopy = (saved) =>
  new Promise((resolve) => {
    const removed = [];
    const inventory = new GWInventory();
    const removeUnits = inventory.removeUnits;
    inventory.removeUnits = function (units) {
      removed.push(
        ...unitCells.unitPaths(units).filter((unit) => typeof unit === "string")
      );
      return removeUnits.apply(inventory, arguments);
    };
    inventory.load(_.cloneDeep(saved));
    const finish = () => {
      const applied = makeEffects.plain(inventory.save());
      resolve({
        inventory,
        applied,
        stripped: _.difference(_.uniq(removed), applied.units),
      });
    };
    if (inventory.cards().length) {
      inventory.applyCards(finish);
    } else {
      finish();
    }
  });
const addToWholeCopy = (saved, card, loadout) => {
  const next = _.cloneDeep(saved);
  next.cards = loadout
    ? [card].concat(next.cards || [])
    : (next.cards || []).concat(card);
  return next;
};
const removeFromWholeCopy = (saved, index) => {
  const next = _.cloneDeep(saved);
  next.cards = _.filter(next.cards || [], (card, at) => at !== index);
  return next;
};

const minion = (name) => ({
  name: name,
  character: "!LOC:Aggressive",
  commander: "/pa/units/commanders/quad_osiris/quad_osiris.json",
  personality: { micro_type: 2, personality_tags: ["Default"] },
});
// A late war's hand: a loadout, tech whose mods run to some 2000 descriptors,
// two Sub Commanders, a card that writes to its tag and its params, and one
// that grants and forbids units the rest of the hand never holds.
const LATE_WAR = {
  cards: [
    { id: "gwaio_start_terminal" },
    { id: "gwaio_anti_structure" },
    { id: "gwaio_protocol_precision" },
    { id: "gwc_combat_bots" },
    { id: "gwc_damage_bots" },
    { id: "gwc_minion", minion: minion("Alpha"), unique: 1.25 },
    { id: "gwc_minion", minion: minion("Beta"), unique: 1.5 },
    { id: "fixture_coopai_writes" },
    { id: "fixture_coopai_strips" },
  ],
  tags: BOT_AI.tags,
};

// The host's inventory, live.
const lateWarInventory = async () => (await applyWholeCopy(LATE_WAR)).inventory;

describe("coop_ai_effects copies", () => {
  const bank = loadCouiModule(
    "coui://ui/mods/com.pa.quitch.gwaioverhaul/shared/bank.js"
  );

  // A save of the host's inventory, methods and all, and the same as a co-op
  // record stores it, plain and with the global tags alone.
  let hostSave;
  let stored;
  before(async () => {
    hostSave = (await lateWarInventory()).save();
    stored = coopAiDriver.storedInventory(hostSave);
  });

  // The pings judge and the teammates read the host's inventory this way
  // rather than through save()'s ko.toJS.
  it("reads a live inventory as a plain copy of its save, methods left out", async () => {
    const live = await lateWarInventory();

    assert.equal(
      JSON.stringify(makeEffects.plainSave(live)),
      JSON.stringify(makeEffects.plain(live.save()))
    );
  });

  it("applies a late war's inventory as a whole copy of it applies", async () => {
    assert.ok(stored.mods.length > 2000);
    assert.equal(stored.minions.length, 2);
    for (const saved of [stored, hostSave]) {
      const before = JSON.stringify(saved);
      const expected = await applyWholeCopy(saved);
      const applied = await effects().apply(saved);

      assert.deepEqual(applied, expected.applied);
      assert.deepEqual(applied.strippedUnits, expected.stripped);
      assert.equal(
        applied.tags.fixture_coopai_writes.buffs,
        _.get(saved, "tags.fixture_coopai_writes.buffs", 0) + 1
      );
      assert.equal(JSON.stringify(saved), before);
    }
  });

  it("applies a viewer's record as a whole copy of it applies", async () => {
    const record = { inventory: stored };
    const before = JSON.stringify(record);
    const expected = await applyWholeCopy(stored);
    const inventory = await new Promise((resolve) =>
      bank.applyRecordInventory(GWInventory, record, stockBank, resolve)
    );

    assert.deepEqual(makeEffects.plain(inventory.save()), expected.applied);
    assert.equal(JSON.stringify(record), before);
  });

  // A war saved before v6.8.0 can hold a viewer's won loadout after its first
  // card. The host must not bank it into the card mod's bank.
  it("banks nothing into a card mod's bank while it applies a viewer's record", async () => {
    const saved = {
      cards: [{ id: "gwc_start_bot" }, modLoadoutCard],
      tags: BOT_AI.tags,
    };
    modBank.added.length = 0;
    const inventory = await new Promise((resolve) =>
      bank.applyRecordInventory(
        GWInventory,
        { inventory: saved },
        stockBank,
        resolve
      )
    );

    assert.deepEqual(modBank.added, []);
    assert.equal(inventory.maxCards(), 6);

    // Unheld, the same cards bank the loadout.
    const unheld = new GWInventory();
    unheld.load(bank.copyForApply(saved));
    await new Promise((resolve) => unheld.applyCards(resolve));
    assert.deepEqual(modBank.added, [modLoadoutCard]);
  });

  it("loads an inventory with no cards whole", async () => {
    const saved = Object.assign({}, stored, { cards: [] });
    const expected = await applyWholeCopy(saved);
    const inventory = await new Promise((resolve) =>
      bank.applyInventoryHeld(GWInventory, saved, stockBank, resolve)
    );

    assert.deepEqual(makeEffects.plain(inventory.save()), expected.applied);
    assert.notEqual(inventory.mods(), saved.mods);
  });

  it("adds and removes a card as whole copies do, leaving the saved inventory be", async () => {
    const before = JSON.stringify(stored);
    const incoming = { id: "gwc_enable_air_t1" };
    const loadout = { id: "gwaio_start_ceo" };

    assert.deepEqual(
      makeEffects.addCard(stored, incoming),
      addToWholeCopy(stored, incoming)
    );
    assert.deepEqual(
      makeEffects.addCard(stored, loadout, true),
      addToWholeCopy(stored, loadout, true)
    );
    assert.deepEqual(
      makeEffects.removeCard(stored, 3),
      removeFromWholeCopy(stored, 3)
    );
    assert.deepEqual(makeEffects.addCard({}, incoming), { cards: [incoming] });
    assert.deepEqual(makeEffects.removeCard({}, 0), { cards: [] });

    const swapped = await effects().apply(
      makeEffects.addCard(makeEffects.removeCard(stored, 3), incoming)
    );
    const expected = await applyWholeCopy(
      addToWholeCopy(removeFromWholeCopy(stored, 3), incoming)
    );
    assert.deepEqual(swapped, expected.applied);
    assert.equal(JSON.stringify(stored), before);
  });

  // gw_play/cards_coop_ai_tech.js's chanceOf and dealCard load a JSON copy of
  // an applied inventory.
  it("carries what each card added to an inventory loaded for a deal", async () => {
    const multiplier = { id: "fixture_coopai_multiply" };
    const applied = await effects().apply({
      cards: [{ id: "gwc_start_bot" }, multiplier],
      tags: BOT_AI.tags,
    });
    const copyCard = loadCouiModule("cards/gwaio_replicate_copy");

    const dealInventory = makeEffects.dealInventory(GWInventory, applied);

    assert.ok(!JSON.stringify(applied).includes("cardEffects"));
    assert.equal(_.cloneDeep(applied).cardEffects, undefined);
    assert.deepEqual(copyCard.getContext({}, dealInventory).candidates, [
      multiplier,
    ]);
    assert.equal(
      copyCard.getContext({}, makeEffects.dealInventory(GWInventory, {}))
        .candidates.length,
      0
    );
  });

  it("applies a held copy with only the parts that stack", async () => {
    const applied = await effects().apply({
      cards: [
        { id: "gwc_start_bot" },
        {
          id: "gwaio_replicate_copy",
          copy: { id: "fixture_coopai_multiply" },
          unique: 1.5,
        },
      ],
      tags: BOT_AI.tags,
    });

    assert.deepEqual(
      applied.mods.filter((mod) => mod.op === "multiply" && mod.value === 2),
      [
        {
          file: gwoUnit.dox,
          path: "max_health",
          op: "multiply",
          value: 2,
          card: "fixture_coopai_multiply",
        },
      ]
    );
    assert.ok(!applied.units.includes(gwoUnit.slammer));
  });

  it("shows a copy held before its card as adding only the parts that stack", async () => {
    const start = { id: "gwc_start_bot" };
    const card = { id: "gwaio_upgrade_dox" };
    const copy = { id: "gwaio_replicate_copy", copy: card, unique: 1.5 };
    const appliedMods = async (cards) =>
      (await effects().apply({ cards, tags: BOT_AI.tags })).mods;

    const without = await appliedMods([start, card]);
    const effect = coopAiCards.effectOf(
      { mods: without },
      { mods: await appliedMods([start, copy, card]) }
    );

    assert.ok(effect.addedMods.length > 0);
    assert.ok(effect.addedMods.length < without.length);
    assert.deepEqual(effect.removedMods, []);
  });

  it("deals from a JSON copy of an applied inventory as from a deep copy", async () => {
    const applied = await effects().apply(stored);
    const copies = [makeEffects.plain(applied), _.cloneDeep(applied)];
    assert.deepEqual(copies[0], copies[1]);

    const galaxy = { stars: () => new Array(60) };
    let dealt = 0;
    for (const file of listCardFiles()) {
      const loaded = loadCard(file);
      if (loaded.error) {
        throw loaded.error;
      }
      const card = loaded.card;
      if (!card || typeof card.deal !== "function") {
        continue;
      }
      const outcomes = copies.map((copy) => {
        const inventory = new GWInventory();
        inventory.load(copy);
        try {
          const context = card.getContext && card.getContext(galaxy, inventory);
          return JSON.stringify(
            card.deal({ distance: () => 4 }, context, inventory, () => 0.5)
          );
        } catch (error) {
          return "threw " + error.message;
        }
      });
      assert.equal(outcomes[0], outcomes[1], file);
      if (!_.startsWith(outcomes[0], "threw")) {
        dealt++;
      }
    }
    assert.ok(dealt >= 225, "cards dealt: " + dealt);
  });
});

// gw_play/cards_coop_ai_pings.js's valueOf judges every card of a ping window
// against one save of the host's inventory.
describe("coop_ai_effects one save a judge", () => {
  const coopAiPings = loadCouiModule(
    "coui://ui/mods/com.pa.quitch.gwaioverhaul/gw_play/coop_ai_pings.js"
  );

  it("values cards against one shared inventory as against a copy each, leaving it be", async () => {
    const live = await lateWarInventory();
    const hand = [
      { id: "gwc_damage_vehicles" },
      { id: "gwaio_anti_air" },
      { id: "gwc_enable_air_t1" },
      { id: "gwc_speed_orbital" },
    ];
    const judge = () => ({
      effects: effects(),
      lookup: () => lookup,
      teamDomains: () => ["Land"],
      namesUnits: () => false,
      chanceOf: () => 0,
      isLoadout: () => false,
    });
    const holder = (inventory) => ({
      playerId: "gwo_ai_1",
      inventory: inventory,
      commander: COMMANDER,
    });
    const valueEach = (valueJudge, inventoryFor) => {
      const memo = {};
      return Promise.all(
        hand.map((card, star) =>
          coopAiPings.valueOfCard(
            valueJudge,
            holder(inventoryFor()),
            card,
            star,
            memo
          )
        )
      );
    };

    const perCard = await valueEach(judge(), () =>
      makeEffects.plain(live.save())
    );
    const shared = makeEffects.plain(live.save());
    const before = JSON.stringify(shared);
    const once = await valueEach(judge(), () => shared);

    assert.deepEqual(once, perCard);
    assert.ok(_.some(once, (value) => value > 0));
    assert.equal(JSON.stringify(shared), before);
  });
});
