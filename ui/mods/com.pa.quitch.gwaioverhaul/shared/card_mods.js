// The spec mods a card adds, read by running its buff on a scratch copy of an
// inventory, for the tooltips. See races.md, "Capability cells".
define([
  "coui://ui/mods/com.pa.quitch.gwaioverhaul/shared/bank.js",
  "coui://ui/mods/com.pa.quitch.gwaioverhaul/shared/cards_deal_helpers.js",
  "coui://ui/mods/com.pa.quitch.gwaioverhaul/shared/races.js",
], function (gwoBank, dealHelpers, races) {
  // A live GWInventory holds observables, a co-op record plain values.
  var read = function (inventory, key) {
    var value = inventory[key];
    return _.isFunction(value) ? value() : value;
  };

  // What the buff can read, with the record in the hand if it is offered. The
  // mods are left out: a buff only adds to them.
  var scratchConfig = function (inventory, record, offered) {
    var cards = read(inventory, "cards") || [];
    return JSON.parse(
      JSON.stringify({
        units: read(inventory, "units") || [],
        removedUnits: read(inventory, "removedUnits") || [],
        maxCards: read(inventory, "maxCards") || 0,
        cards: offered ? cards.concat([record]) : cards,
        minions: read(inventory, "minions") || [],
        tags: read(inventory, "tags") || {},
      })
    );
  };

  // params: GWInventory, stockBank, and cardsToUnits (model.gwoCardsToUnits).
  // The mods as an apply marks them, or undefined when the buff throws.
  var modsOf = function (params, card, record, inventory, offered) {
    var cardId = _.isObject(record) ? record.id : record;
    var scratch = new params.GWInventory();
    scratch.load(scratchConfig(inventory, record, offered));

    // As an apply does: a tag with no context is the card's own.
    var getTag = _.bind(scratch.getTag, scratch);
    var setTag = _.bind(scratch.setTag, scratch);
    scratch.getTag = function (context, name, def) {
      return getTag(context || cardId, name, def);
    };
    scratch.setTag = function (context, name, value) {
      return setTag(context || cardId, name, value);
    };
    scratch.applyCards = _.noop;
    scratch.isApplyingCards = _.constant(true);

    gwoBank.suspendUnlocks(params.stockBank);
    try {
      card.buff(scratch, _.isObject(record) ? record : undefined);
    } catch (e) {
      return undefined;
    } finally {
      gwoBank.resumeUnlocks();
    }

    return dealHelpers.upgradeMods(
      races,
      scratch,
      cardId,
      params.cardsToUnits,
      scratch.mods()
    );
  };

  return {
    modsOf: modsOf,
  };
});
