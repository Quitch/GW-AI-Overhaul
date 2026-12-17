define([
  "coui://ui/mods/com.pa.quitch.gwaioverhaul/shared/cards.js",
  "coui://ui/mods/com.pa.quitch.gwaioverhaul/shared/replicate_pool.js",
  "coui://ui/mods/com.pa.quitch.gwaioverhaul/shared/replicate_build_lists.js",
], function (gwoCard, replicatePool, replicateBuilds) {
  return {
    visible: _.constant(true),
    describe: _.constant(
      "!LOC:Each fabricator can also build more of its own kind. So can the Colonel and each combat fabricator except the Angel. With Replicate Technology, so can the Grug."
    ),
    summarize: _.constant("!LOC:Self-Replicating Fabricators"),
    icon: _.constant(
      "coui://ui/main/game/galactic_war/gw_play/img/tech/gwc_economy_fabrication.png"
    ),
    audio: _.constant({
      found: "/VO/Computer/gw/board_tech_available_efficiency",
    }),
    getContext: gwoCard.getContext,
    deal: function (system, context, inventory) {
      return {
        chance: replicatePool.chanceIf(
          replicateBuilds.fabbersDealable(inventory)
        ),
      };
    },
    buff: function (inventory) {
      inventory.addMods(replicateBuilds.fabberMods(inventory));
    },
    dull: function () {},
  };
});
