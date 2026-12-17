// Replicated Card: which parts of a card's effect stack, what each held card
// added when it was applied, and the copies that re-apply those parts. See
// tech-cards.md, "The Replicate pool".
define(function () {
  var COPY_ID = "gwaio_replicate_copy";
  // Not enumerable, so neither save() nor a copy of the inventory carries it.
  var TABLE = "gwoCardEffects";
  var NOT_COPIED = ["gwc_add_card_slot", "gwaio_replicate_slots"];

  var stackingMod = function (mod) {
    var value = mod && mod.value;
    if (!_.isNumber(value) || !isFinite(value)) {
      return false;
    }
    return (
      (mod.op === "multiply" && value !== 1) ||
      (mod.op === "add" && value !== 0)
    );
  };

  var snapshot = function (inventory) {
    return {
      units: inventory.units().slice(),
      removedUnits: inventory.removedUnits().slice(),
      mods: inventory.mods().length,
      aiMods: inventory.aiMods().length,
      maxCards: inventory.maxCards(),
      minions: inventory.minions().length,
      tags: _.cloneDeep(inventory.tags()),
    };
  };

  var stackingParts = function (inventory, before) {
    return {
      mods: _.filter(inventory.mods().slice(before.mods), stackingMod),
      slots: Math.max(0, inventory.maxCards() - before.maxCards),
      minions: inventory.minions().slice(before.minions),
    };
  };

  var keepStacking = function (inventory, before) {
    var parts = stackingParts(inventory, before);
    inventory.units(before.units);
    inventory.removedUnits(before.removedUnits);
    inventory.mods(inventory.mods().slice(0, before.mods).concat(parts.mods));
    inventory.aiMods(inventory.aiMods().slice(0, before.aiMods));
    inventory.maxCards(before.maxCards + parts.slots);
    inventory.tags(before.tags);
    return parts;
  };

  // A card that raises maxCards by one only makes room for itself. A copy can
  // be discarded, so a hidden card that adds more slots than that is not
  // copied: discarding the copy would leave the hand over its slots.
  var stacks = function (parts) {
    if (!parts || (parts.hidden && parts.slots > 1)) {
      return false;
    }
    return parts.mods.length > 0 || parts.slots > 1 || parts.minions.length > 0;
  };

  // As gw_play/cards.js shows a card.
  var hiddenCard = function (card, params) {
    try {
      _.forEach(["describe", "summarize", "icon", "audio"], function (key) {
        if (card[key]) {
          card[key](params);
        }
      });
      return !(
        card.visible === true || !!(card.visible && card.visible(params))
      );
    } catch (e) {
      // The view hides a card when any of these throws.
      return true;
    }
  };

  var cardId = function (record) {
    return _.isObject(record) ? record.id : record;
  };

  var copied = function (record) {
    return _.isObject(record) && record.id === COPY_ID && record.copy
      ? record.copy
      : undefined;
  };

  var setTable = function (inventory, entries) {
    Object.defineProperty(inventory, TABLE, {
      value: entries,
      configurable: true,
      writable: true,
    });
  };

  // The hand's first card is the war's loadout, which is never copied.
  var candidates = function (inventory) {
    var cards = inventory.cards();
    var held = _(inventory[TABLE] || [])
      .filter(function (entry) {
        return (
          !!entry && stacks(entry.parts) && _.indexOf(cards, entry.record) > 0
        );
      })
      .map(function (entry) {
        return copied(entry.record) || entry.record;
      })
      .reject(function (record) {
        return _.includes(NOT_COPIED, cardId(record));
      })
      .value();
    return _.reduce(
      held,
      function (distinct, record) {
        var seen = _.some(distinct, function (kept) {
          return _.isEqual(kept, record);
        });
        return seen ? distinct : distinct.concat([record]);
      },
      []
    );
  };

  return {
    COPY_ID: COPY_ID,
    stackingMod: stackingMod,
    snapshot: snapshot,
    stackingParts: stackingParts,
    keepStacking: keepStacking,
    stacks: stacks,
    hiddenCard: hiddenCard,
    copied: copied,
    setTable: setTable,
    candidates: candidates,
    partsOf: function (inventory) {
      return _.map(inventory[TABLE] || [], function (entry) {
        return entry && entry.parts;
      });
    },
    attach: function (inventory, parts) {
      setTable(
        inventory,
        _.map(inventory.cards(), function (record, index) {
          var cardParts = parts && parts[index];
          return cardParts ? { record: record, parts: cardParts } : undefined;
        })
      );
      return inventory;
    },
  };
});
