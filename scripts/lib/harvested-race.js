"use strict";

// What a shipped race's units in the harvested fixture
// (test/fixtures/unit_types.json) make of GWO's cards, for the race_*.test.js
// files. Each race's test registers the index addon-fixture.js's fixtureIndex
// builds, then asserts on these.

const { MOD_ROOT, loadCouiModule } = require("./amd-loader.js");

const races = loadCouiModule(MOD_ROOT + "/shared/races.js");
const cells = loadCouiModule(MOD_ROOT + "/shared/unit_cells.js");
const cardUnits = loadCouiModule(MOD_ROOT + "/gw_play/card_units.js");
const helpers = loadCouiModule(MOD_ROOT + "/shared/cards_deal_helpers.js");
const unitNames = loadCouiModule(MOD_ROOT + "/gw_play/unit_names.js");

function withheldCards(raceId) {
  const inventory = { getTag: () => raceId };
  return cardUnits.cards
    .filter(
      (card) => !helpers.raceCanDeal(races, inventory, card.id, cardUnits.cards)
    )
    .map((card) => card.id)
    .sort();
}

// The `_upgrade_` rule's cards, and those whose entry names MLA alone.
function mlaOnly(card) {
  const listed = Array.isArray(card.races) ? card.races : undefined;
  return listed
    ? listed.length > 0 && listed.every((race) => race === "mla")
    : helpers.mlaOnlyCard(card.id);
}

// The MLA-only cards every race is withheld, plus the race's own.
function expectedWithheld(withheldByCells) {
  return cardUnits.cards
    .filter((card) => mlaOnly(card) || withheldByCells.includes(card.id))
    .map((card) => card.id)
    .sort();
}

// Every "card: unit" a dealable card's tooltip would list without a name,
// looked up as card_tooltips.js does: the race's table, any add-on's, then
// unit_names.js.
function unnamedCardUnits(raceId) {
  const index = races.cellsOf(raceId);
  const named = {};
  for (const entry of unitNames.units) {
    named[entry.path] = entry.name;
  }
  const isNamed = (unit) =>
    races.unitName(raceId, unit) !== undefined ||
    Object.prototype.hasOwnProperty.call(named, unit);
  const unnamed = [];
  for (const card of cardUnits.cards) {
    if (mlaOnly(card)) {
      continue;
    }
    for (const unit of cells.cardUnitsFor(
      card.units || [],
      index.vanilla,
      index.race
    )) {
      if (!isNamed(unit)) {
        unnamed.push(card.id + ": " + unit);
      }
    }
  }
  return unnamed;
}

const AIBF = "com.pa.quitch.AIBugfixEnhancement";

// The descriptor's units that races.disabledUnits() lists under each server-mod
// set an AI Bugfixes gate must tell apart. It leaves the registry reset to the
// shipped races, dropping any cells, add-ons, or server mods the caller set.
function disabledUnderAibfStates(descriptor, raceModId) {
  const paths = Object.values(descriptor.units);
  const disabledWith = (mods) => {
    races.setActiveServerMods(mods);
    return Object.keys(races.disabledUnits()).filter((path) =>
      paths.includes(path)
    );
  };
  try {
    return {
      raceModOnly: disabledWith([{ identifier: raceModId }]),
      none: disabledWith([]),
      releaseZip: disabledWith([{ identifier: AIBF }]),
      devZip: disabledWith([{ identifier: AIBF + "-dev" }]),
      devFolder: disabledWith([
        { identifier: AIBF + "-dev", fileSystem: true },
      ]),
    };
  } finally {
    races.reset();
    races.registerShipped();
  }
}

module.exports = {
  withheldCards,
  expectedWithheld,
  unnamedCardUnits,
  disabledUnderAibfStates,
};
