define([
  "coui://ui/mods/com.pa.quitch.gwaioverhaul/shared/cards.js",
  "coui://ui/mods/com.pa.quitch.gwaioverhaul/shared/unit_groups.js",
  "coui://ui/mods/com.pa.quitch.gwaioverhaul/shared/replicate_pool.js",
], function (gwoCard, gwoGroup, replicatePool) {
  return {
    visible: _.constant(true),
    describe: _.constant(
      "!LOC:All mobile units except commanders cost 30% less but have 50% less health."
    ),
    summarize: _.constant("!LOC:Protocol: Replication"),
    icon: _.constant(
      "coui://ui/mods/com.pa.quitch.gwaioverhaul/gw_play/img/tech/gwaio_protocol.png"
    ),
    audio: _.constant({ found: "/VO/Computer/gw/board_tech_available_combat" }),
    getContext: gwoCard.getContext,
    deal: function () {
      return { chance: replicatePool.CHANCE };
    },
    buff: function (inventory) {
      inventory.addMods(
        gwoCard.flatMapMods(gwoGroup.mobile, "multiply", {
          build_metal_cost: 0.7,
          max_health: 0.5,
        })
      );
    },
    dull: function () {},
  };
});
