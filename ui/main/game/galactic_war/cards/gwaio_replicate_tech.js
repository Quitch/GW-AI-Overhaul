define([
  "coui://ui/mods/com.pa.quitch.gwaioverhaul/shared/cards.js",
  "coui://ui/mods/com.pa.quitch.gwaioverhaul/shared/replicate_pool.js",
  "coui://ui/mods/com.pa.quitch.gwaioverhaul/shared/replicate_build_lists.js",
], function (gwoCard, replicatePool, replicateBuilds) {
  return {
    visible: _.constant(true),
    describe: _.constant(
      "!LOC:Each of your units that can build a basic factory can also build the Replicate Factory on a metal spot. The factory builds Grugs. A Grug builds your Galata Turrets, Holkins, Land Mines, Radars, Single Laser Defense Towers, Teleporters, Umbrellas, and Walls, once you have the technology for them."
    ),
    summarize: _.constant("!LOC:Replicate Technology"),
    icon: _.constant(
      "coui://ui/main/game/galactic_war/gw_play/img/tech/gwc_bot_factory.png"
    ),
    audio: _.constant({ found: "/VO/Computer/gw/board_tech_available_bot" }),
    getContext: gwoCard.getContext,
    deal: function () {
      return { chance: replicatePool.CHANCE };
    },
    buff: replicateBuilds.applyTech,
    dull: function () {},
  };
});
