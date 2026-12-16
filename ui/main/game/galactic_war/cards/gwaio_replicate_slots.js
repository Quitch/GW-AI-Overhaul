define([
  "coui://ui/mods/com.pa.quitch.gwaioverhaul/shared/cards.js",
  "coui://ui/mods/com.pa.quitch.gwaioverhaul/shared/replicate_pool.js",
], function (gwoCard, replicatePool) {
  return {
    visible: _.constant(false),
    describe: _.constant("!LOC:Adds three new slots for other technology."),
    summarize: _.constant("!LOC:Empty Slots"),
    icon: _.constant(
      "coui://ui/main/game/galactic_war/gw_play/img/tech/gwc_storage.png"
    ),
    audio: _.constant({ found: "/VO/Computer/gw/board_slot_increased" }),
    getContext: gwoCard.getContext,
    deal: function (system, context, inventory, rng) {
      return {
        params: {
          allowOverflow: true,
          unique: gwoCard.uniqueValue(rng),
        },
        chance: replicatePool.CHANCE,
      };
    },
    buff: function (inventory) {
      inventory.maxCards(inventory.maxCards() + 4);
    },
    dull: function () {},
  };
});
