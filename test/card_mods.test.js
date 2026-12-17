"use strict";

// shared/card_mods.js: the mods a card adds, read by running its buff on a
// scratch copy of an inventory through the real shadowed GWInventory, and the
// tooltip lists those mods give the shipped cards for an MLA player with the
// harvested add-ons. See races.md, "Capability cells".

const { describe, it, after } = require("node:test");
const assert = require("node:assert/strict");

const {
  MOD_ROOT,
  loadCouiModule,
  installGlobals,
  registerModuleStub,
} = require("../scripts/lib/amd-loader.js");
const { createGlobalStubs } = require("../scripts/lib/global-stubs.js");
const {
  makeObservable,
  makeObservableArray,
} = require("../scripts/lib/fake-knockout.js");
const { fixtureIndex, inFixture } = require("../scripts/lib/addon-fixture.js");

installGlobals();
const stockAddStartCard = () => true;
const stockBank = {
  addStartCard: stockAddStartCard,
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

const stubs = createGlobalStubs();
stubs.setGlobal("ko", {
  observable: makeObservable,
  observableArray: makeObservableArray,
});
stubs.setGlobal("localStorage", { setItem: () => {} });
after(() => stubs.restoreGlobals());

const GWInventory = loadCouiModule("shared/gw_inventory");
const cardMods = loadCouiModule(MOD_ROOT + "/shared/card_mods.js");
const races = loadCouiModule(MOD_ROOT + "/shared/races.js");
const gwoUnit = loadCouiModule(MOD_ROOT + "/shared/units.js");
const cardUnits = loadCouiModule(MOD_ROOT + "/gw_play/card_units.js");
const replicateBuilds = loadCouiModule(
  MOD_ROOT + "/shared/replicate_build_lists.js"
);
const secondWave = loadCouiModule(MOD_ROOT + "/addon/second_wave.js");

const params = { GWInventory, stockBank, cardsToUnits: cardUnits.cards };
const health = (value) => ({
  file: gwoUnit.dox,
  path: "max_health",
  op: "multiply",
  value,
});

const inventoryOf = (config) => {
  const inventory = new GWInventory();
  inventory.load(
    Object.assign(
      {
        cards: [{ id: "gwc_start_bot" }],
        mods: [health(9)],
        tags: { global: { playerFaction: 0 } },
      },
      config
    )
  );
  return inventory;
};

describe("modsOf", () => {
  it("gives what the buff adds, and leaves the inventory as it was", () => {
    const inventory = inventoryOf();
    const card = {
      buff: (scratch) => {
        scratch.addMods([health(2)]);
        scratch.addUnits([gwoUnit.slammer]);
        scratch.maxCards(scratch.maxCards() + 1);
      },
    };

    assert.deepEqual(
      cardMods.modsOf(params, card, { id: "fx_card" }, inventory, true),
      [health(2)]
    );
    assert.deepEqual(inventory.mods(), [health(9)]);
    assert.deepEqual(inventory.units(), []);
    assert.equal(inventory.maxCards(), 0);
    assert.equal(inventory.cards().length, 1);
  });

  it("reads tags as an apply does: the card's own without a context", () => {
    const inventory = inventoryOf({
      tags: { global: { playerFaction: 4 }, fx_card: { level: 3 } },
    });
    const seen = [];
    const card = {
      buff: (scratch) => {
        seen.push(scratch.getTag("", "level"));
        seen.push(scratch.getTag("global", "playerFaction"));
        scratch.setTag("", "level", 4);
        seen.push(scratch.getTag("fx_card", "level"));
        seen.push(scratch.isApplyingCards());
      },
    };

    cardMods.modsOf(params, card, { id: "fx_card" }, inventory, false);

    assert.deepEqual(seen, [3, 4, 4, true]);
    assert.equal(inventory.getTag("fx_card", "level"), 3);
  });

  it("puts an offered card in the hand, and a held one there once", () => {
    const record = { id: "fx_card", extra: 1 };
    const inventory = inventoryOf({ cards: [{ id: "gwc_start_bot" }] });
    const hands = [];
    const card = {
      buff: (scratch, given) => {
        hands.push(scratch.cards().length);
        hands.push(given);
      },
    };

    cardMods.modsOf(params, card, record, inventory, true);
    inventory.cards.push(record);
    cardMods.modsOf(params, card, record, inventory, false);

    assert.deepEqual(hands, [2, record, 2, record]);
  });

  it("hands a card held by id alone no params", () => {
    let given = "unset";
    cardMods.modsOf(
      params,
      {
        buff: (scratch, record) => {
          given = record;
        },
      },
      "fx_card",
      inventoryOf(),
      true
    );

    assert.equal(given, undefined);
  });

  it("reads a co-op record's plain inventory", () => {
    const record = {
      units: [gwoUnit.dox],
      cards: [{ id: "gwc_start_bot" }],
      mods: [],
      maxCards: 3,
      tags: { global: { playerRace: "legion" } },
    };
    const card = {
      buff: (scratch) => {
        scratch.addMods([health(scratch.units().length + scratch.maxCards())]);
      },
    };

    assert.deepEqual(
      cardMods.modsOf(params, card, { id: "fx_card" }, record, true),
      [health(4)]
    );
  });

  it("gives nothing for a buff that throws, and holds the bank shut only while it runs", () => {
    const banked = [];
    const card = {
      buff: () => {
        banked.push(stockBank.addStartCard({ id: "gwc_start_x" }));
        throw new Error("fixture buff failed");
      },
    };

    assert.equal(
      cardMods.modsOf(params, card, { id: "fx_card" }, inventoryOf(), true),
      undefined
    );
    assert.deepEqual(banked, [false]);
    assert.equal(stockBank.addStartCard, stockAddStartCard);
  });

  it("marks an MLA player's upgrade card's mods stockOnly, as an apply does", () => {
    const card = { buff: (scratch) => scratch.addMods([health(2)]) };
    const upgrade = { id: "gwaio_upgrade_dox" };
    const marked = Object.assign({ stockOnly: true }, health(2));

    assert.deepEqual(
      cardMods.modsOf(params, card, upgrade, inventoryOf(), true),
      [marked]
    );
    assert.deepEqual(
      cardMods.modsOf(
        params,
        card,
        upgrade,
        inventoryOf({ tags: { global: { playerRace: "legion" } } }),
        true
      ),
      [health(2)]
    );
  });
});

// The issue's own check (#891): each shipped card with a tooltip, for an MLA
// player with the add-ons the fixture was harvested with.
describe("the shipped cards' tooltips for an MLA player with add-ons", () => {
  const index = fixtureIndex("mla");
  const addonUnits = new Set(
    races.addons().flatMap((addon) => Object.values(addon.units))
  );
  const commanderUpgrade = /_upgrade_(subcommander|ubercannon)/;
  const unitsOf = (entry, mods) =>
    races.cardUnitsFor("mla", entry.units, index, mods);
  const tooltips = cardUnits.cards.flatMap((entry) => {
    let card;
    try {
      card = loadCouiModule("cards/" + entry.id);
    } catch (error) {
      return [];
    }
    if (typeof card.buff !== "function") {
      return [];
    }
    const mods = cardMods.modsOf(
      params,
      card,
      { id: entry.id },
      inventoryOf(),
      true
    );
    return [
      { entry, mods, before: unitsOf(entry), after: unitsOf(entry, mods) },
    ];
  });
  const byId = (id) => tooltips.find((tooltip) => tooltip.entry.id === id);

  it("runs every card's buff", () => {
    assert.ok(tooltips.length > 150, String(tooltips.length));
    assert.deepEqual(
      tooltips.filter((tooltip) => !tooltip.mods).map((t) => t.entry.id),
      []
    );
  });

  it("lists no add-on unit for an upgrade card but the commander's", (t) => {
    if (!inFixture(secondWave)) {
      t.skip("fixture harvested without Second Wave");
      return;
    }
    const upgrades = tooltips.filter(
      (tooltip) =>
        /_upgrade_/.test(tooltip.entry.id) &&
        !commanderUpgrade.test(tooltip.entry.id)
    );
    assert.ok(upgrades.length > 100, String(upgrades.length));
    for (const tooltip of upgrades) {
      assert.deepEqual(
        tooltip.after.filter((unit) => addonUnits.has(unit)),
        [],
        tooltip.entry.id
      );
      assert.deepEqual(
        tooltip.after,
        tooltip.before.filter((unit) => !addonUnits.has(unit)),
        tooltip.entry.id
      );
    }
    assert.deepEqual(byId("gwaio_upgrade_holkins").after, [gwoUnit.holkins]);
    assert.ok(
      byId("gwaio_upgrade_holkins").before.includes(secondWave.units.pounder)
    );
  });

  it("keeps the add-on units of every other card but Replicate's two", (t) => {
    if (!inFixture(secondWave)) {
      t.skip("fixture harvested without Second Wave");
      return;
    }
    const others = tooltips.filter(
      (tooltip) =>
        !/_upgrade_/.test(tooltip.entry.id) ||
        commanderUpgrade.test(tooltip.entry.id)
    );
    const changed = others
      .filter(
        (tooltip) =>
          JSON.stringify(tooltip.after) !== JSON.stringify(tooltip.before)
      )
      .map((tooltip) => tooltip.entry.id);

    assert.deepEqual(changed, [
      "gwaio_replicate_fabbers",
      "gwaio_replicate_tech",
    ]);
    // Their changes are on ammo, which travels.
    for (const id of [
      "gwc_damage_air",
      "gwc_damage_bots",
      "gwc_damage_sea",
      "gwc_damage_vehicles",
      "gwaio_damage_titans",
      "gwaio_protocol_killswitch",
      "gwaio_upgrade_ubercannon_structure",
    ]) {
      assert.ok(byId(id), id);
      assert.ok(
        byId(id).after.some((unit) => addonUnits.has(unit)),
        id
      );
    }
  });

  it("lists Replicate's two cards' own units alone", () => {
    assert.deepEqual(
      byId("gwaio_replicate_tech").after.slice().sort(),
      replicateBuilds.UNITS.concat(replicateBuilds.STRUCTURES).sort()
    );
    assert.deepEqual(
      byId("gwaio_replicate_fabbers").after.slice().sort(),
      replicateBuilds.fabbers.slice().sort()
    );
  });
});
