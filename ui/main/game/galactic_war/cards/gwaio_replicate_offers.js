define([
  "coui://ui/mods/com.pa.quitch.gwaioverhaul/shared/cards.js",
  "coui://ui/mods/com.pa.quitch.gwaioverhaul/shared/replicate_pool.js",
], function (gwoCard, replicatePool) {
  return {
    visible: _.constant(true),
    describe: _.constant("!LOC:You are offered one more card at every planet."),
    summarize: _.constant("!LOC:Replicated Offers"),
    icon: _.constant(
      "coui://ui/main/game/galactic_war/gw_play/img/tech/gwc_intelligence_fabrication.png"
    ),
    audio: _.constant({
      found: "/VO/Computer/gw/board_tech_available_databank",
    }),
    getContext: gwoCard.getContext,
    deal: function () {
      return { chance: replicatePool.CHANCE };
    },
    buff: function () {},
    dull: function () {},
  };
});
