define([
  "shared/gw_common",
  "coui://ui/mods/com.pa.quitch.gwaioverhaul/shared/cards.js",
  "coui://ui/mods/com.pa.quitch.gwaioverhaul/shared/unit_groups.js",
], function (GW, gwoCard, gwoGroup) {
  return {
    visible: _.constant(true),
    describe: function () {
      return "!LOC:Improved Intelligence Tech reduces energy costs for intelligence structures by 75%";
    },
    summarize: _.constant("!LOC:Improved Intelligence Tech"),
    icon: _.constant(
      "coui://ui/main/game/galactic_war/gw_play/img/tech/gwc_energy.png"
    ),
    audio: _.constant({
      found: "/VO/Computer/gw/board_tech_available_efficiency",
    }),
    getContext: gwoCard.getContext,
    deal: function (system, context) {
      var sizes = GW.balance.numberOfSystems;
      if (gwoCard.travelledFar(system, context, sizes)) {
        return { chance: 30 };
      }
      return {
        chance: gwoCard.travelledModerate(system, context, sizes) ? 20 : 10,
      };
    },
    buff: function (inventory) {
      inventory.addMods(
        gwoCard.flatMapMods(gwoGroup.energyIntel, "multiply", {
          "consumption.energy": 0.25,
        })
      );
    },
    dull: function () {},
  };
});
