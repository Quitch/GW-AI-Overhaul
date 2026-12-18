define([
  "coui://ui/mods/com.pa.quitch.gwaioverhaul/shared/cards.js",
  "coui://ui/mods/com.pa.quitch.gwaioverhaul/shared/replicate_pool.js",
], function (gwoCard, replicatePool) {
  return {
    visible: _.constant(true),
    describe: _.constant(
      "!LOC:Adds an extra Commander to every Sub Commander's army. Stacks with Sub Commander Duplication Tech."
    ),
    summarize: _.constant("!LOC:Replicated Sub Commanders"),
    icon: _.constant(
      "coui://ui/mods/com.pa.quitch.gwaioverhaul/gw_play/img/tech/gwc_commander_upgrade.png"
    ),
    audio: _.constant({
      found: "/VO/Computer/gw/board_tech_available_subcommander",
    }),
    getContext: gwoCard.getContext,
    deal: function (system, context, inventory) {
      return {
        chance: replicatePool.chanceIf(inventory.minions().length > 0),
      };
    },
    // performed in shared/referee_subcommander_tech.js
    buff: function () {},
    dull: function () {},
  };
});
