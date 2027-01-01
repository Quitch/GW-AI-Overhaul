define([
  "shared/gw_common",
  "coui://ui/mods/com.pa.quitch.gwaioverhaul/shared/cards.js",
  "coui://ui/mods/com.pa.quitch.gwaioverhaul/shared/unit_groups.js",
], function (GW, gwoCard, gwoGroup) {
  return {
    visible: _.constant(true),
    describe: _.constant(
      "!LOC:Complete Basic Tech enables building of basic air, bot, and vehicle units and factories. Basic factories are built via your commander or any basic fabricator."
    ),
    summarize: _.constant("!LOC:Complete Basic Factory Tech"),
    icon: _.constant(
      "coui://ui/main/game/galactic_war/gw_play/img/tech/gwc_vehicle.png"
    ),
    audio: _.constant({
      found: "/VO/Computer/gw/board_tech_available_vehicle",
    }),
    getContext: gwoCard.getContext,
    deal: function (system, context, inventory) {
      var basicFactories = gwoGroup.landFactoriesBasic;
      var chance = 0;
      if (gwoCard.missingObtainableUnit(inventory, basicFactories)) {
        chance = gwoCard.travelledShort(
          system,
          context,
          GW.balance.numberOfSystems
        )
          ? 25
          : 250;
      }
      if (gwoCard.missingAllUnits(inventory.units(), basicFactories)) {
        chance *= 3;
      }
      return { chance: gwoCard.basicTreeWeight(inventory, chance) };
    },
    buff: function (inventory) {
      inventory.addUnits(
        gwoGroup.airBasic.concat(gwoGroup.botsBasic, gwoGroup.vehiclesBasic)
      );
    },
    dull: function () {},
  };
});
