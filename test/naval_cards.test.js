"use strict";

// A naval card is one whose card_units.js entry names only naval units, so a
// card added later is swept too. Tsunami Tech counts them, and
// Orbital Bombardment Tech, which dries every planet, withholds them.

const { beforeEach, describe, it } = require("node:test");
const assert = require("node:assert/strict");
const { loadCouiModule } = require("../scripts/lib/amd-loader.js");
const {
  loadAllCards,
  makeInventory,
  maxChance,
  starterUnits,
} = require("../scripts/lib/card-probe.js");
const {
  createCapturingInventory,
  recordUnitsInto,
} = require("../scripts/lib/capturing-inventory.js");

const { byFile } = loadAllCards();
const shared = (name) =>
  loadCouiModule(
    "coui://ui/mods/com.pa.quitch.gwaioverhaul/shared/" + name + ".js"
  );
const gwoCard = shared("cards");
const gwoUnit = shared("units");
const gwoGroup = shared("unit_groups");
const deckIds = shared("deck_ids");
const cardUnits = loadCouiModule(
  "coui://ui/mods/com.pa.quitch.gwaioverhaul/gw_play/card_units.js"
);

const BOMBARDMENT = "gwaio_enable_orbitalbombardment";
const TSUNAMI = "gwaio_enable_tsunami";
const NAVAL_START = "gwaio_start_naval";
const WYRM = "gwaio_upgrade_wyrm";
const SQUALL = "gwaio_upgrade_squall";
const ADVANCED_TORPEDO = "gwaio_upgrade_advancedtorpedolauncher";
const cardOf = (id) => byFile.get(id + ".js");

const WATER_UNITS = gwoGroup.naval.concat(
  gwoUnit.torpedoLauncher,
  gwoUnit.torpedoLauncherAdvanced
);
const dealtIds = new Set(Object.values(deckIds).flat());

// Two naval cards bring the advanced structures as well.
function namesOnlyWaterUnits(entry) {
  const units = entry.units.filter(
    (unit) => !gwoGroup.starterUnitsAdvanced.includes(unit)
  );
  return units.length > 0 && units.every((unit) => WATER_UNITS.includes(unit));
}

// The Anti-Ship card has no entry: it changes every weapon.
const navalIds = cardUnits.cards
  .filter((entry) => dealtIds.has(entry.id) && namesOnlyWaterUnits(entry))
  .map((entry) => entry.id)
  .concat("gwaio_anti_sea");

const STARTER = [...starterUnits(byFile, gwoUnit)];
const EVERYTHING = Object.values(gwoUnit).filter(
  (value) => typeof value === "string" && value.endsWith(".json")
);

function holding(cardIds, units, removed = []) {
  return Object.assign(
    makeInventory(units.filter((unit) => !removed.includes(unit))),
    {
      cards: () => cardIds.map((id) => ({ id })),
      hasCard: (id) => cardIds.includes(id),
      removedUnits: () => removed,
    }
  );
}

// An unlock card deals only to a player who lacks its units and a stat card
// only to one who has them, so each card is asked about both. Wyrm Upgrade Tech
// grants the Squall.
function bestChance(id, cardIds, removed) {
  const granted = cardIds.includes(WYRM) ? [gwoUnit.squall] : [];
  return Math.max(
    ...[STARTER, EVERYTHING].map((units) =>
      maxChance(cardOf(id), holding(cardIds, units.concat(granted), removed))
    )
  );
}

// What a co-op war holds besides the inventory a card is dealt to.
function setWar({ host = [], viewer = [] } = {}) {
  const game = {
    inventory: () => holding(host, []),
    coopPlayerInventoryData: () => [
      { id: 7, inventory: { cards: viewer.map((id) => ({ id })) } },
    ],
  };
  global.model = {
    game: () => game,
    gwCampaignConnectedClients: () => [{ id: 7 }],
    gwoCardsGrantingAdvancedTech: [
      "gwc_enable_bots_all",
      "gwc_enable_sea_all",
      "gwaio_upgrade_fabricationship",
    ],
  };
}

beforeEach(() => setWar());

describe("naval cards", () => {
  it("finds the eight naval techs and the seventeen upgrades", () => {
    assert.equal(navalIds.length, 25);
  });

  it("weigh 60 flooded and 24 dry when they upgrade one unit", () => {
    for (const id of navalIds.filter((naval) => naval.includes("_upgrade_"))) {
      assert.equal(bestChance(id, [NAVAL_START]), 60, id);
      assert.equal(bestChance(id, []), 24, id);
    }
  });

  it("each raise Tsunami Tech's weight", () => {
    const uncounted = navalIds.filter(
      (id) =>
        maxChance(
          cardOf(TSUNAMI),
          holding([id, "gwc_damage_bots"], STARTER)
        ) !== 45
    );
    assert.deepEqual(uncounted, []);
  });
});

describe("Orbital Bombardment Tech", () => {
  const removedWith = (held) => {
    const units = [];
    cardOf(BOMBARDMENT).dull(
      createCapturingInventory({
        answers: { hasCard: (id) => held.includes(id) },
        capture: { removeUnits: recordUnitsInto(units) },
      })
    );
    return units;
  };
  const removed = removedWith([]);

  it("removes the naval tree and nothing else", () => {
    assert.deepEqual([...removed].sort(), [...gwoGroup.naval].sort());
  });

  it("leaves the Squall to a player whose Wyrms launch it", () => {
    const kept = removedWith([WYRM]);
    assert.deepEqual(
      removed.filter((unit) => !kept.includes(unit)),
      [gwoUnit.squall]
    );
  });

  it("is not dealt once another player holds a flooding card, nor the reverse", () => {
    const chance = (id) => maxChance(cardOf(id), holding([], STARTER));
    assert.ok(chance(BOMBARDMENT) > 0);
    assert.ok(chance(TSUNAMI) > 0);

    for (const flooding of [NAVAL_START, TSUNAMI]) {
      setWar({ host: [flooding] });
      assert.equal(chance(BOMBARDMENT), 0, flooding);
      setWar({ viewer: [flooding] });
      assert.equal(chance(BOMBARDMENT), 0, flooding);
    }
    setWar({ viewer: [BOMBARDMENT] });
    assert.equal(chance(TSUNAMI), 0);
  });

  it("stops advanced naval tech counting as T2 access", () => {
    const access = (...ids) => gwoCard.hasT2Access(holding(ids, []));
    for (const id of ["gwc_enable_sea_all", "gwaio_upgrade_fabricationship"]) {
      assert.equal(access(id), true, id);
      assert.equal(access(id, BOMBARDMENT), false, id);
      assert.equal(access(id, BOMBARDMENT, "gwc_enable_bots_all"), true, id);
    }
  });

  // That launcher stands on land, and its upgrade lets it fire at land units.
  it("stops every naval card but the Advanced Torpedo Launcher's", () => {
    const offered = navalIds.filter(
      (id) => bestChance(id, [BOMBARDMENT], removed) > 0
    );
    assert.deepEqual(offered, [ADVANCED_TORPEDO]);
  });

  it("and the Squall's, for a player whose Wyrms launch it", () => {
    const offered = navalIds.filter(
      (id) => bestChance(id, [BOMBARDMENT, WYRM], removedWith([WYRM])) > 0
    );
    assert.deepEqual(offered.sort(), [ADVANCED_TORPEDO, SQUALL].sort());
  });
});
