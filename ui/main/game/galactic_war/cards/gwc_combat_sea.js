define([
  "shared/gw_common",
  "coui://ui/mods/com.pa.quitch.gwaioverhaul/shared/cards.js",
  "coui://ui/mods/com.pa.quitch.gwaioverhaul/shared/unit_groups.js",
], function (GW, gwoCard, gwoGroup) {
  return {
    visible: _.constant(true),
    describe: _.constant(
      "!LOC:Naval Combat Tech increases speed of all naval units by 50%, health by 50%, and damage by 25%"
    ),
    summarize: _.constant("!LOC:Naval Combat Tech"),
    icon: _.constant(
      "coui://ui/main/game/galactic_war/gw_play/img/tech/gwc_naval.png"
    ),
    audio: _.constant({
      found: "PA/VO/Computer/gw/board_tech_available_combat",
    }),
    getContext: gwoCard.getContext,
    deal: function (system, context, inventory) {
      var sizes = GW.balance.numberOfSystems;
      return gwoCard.conditionalDeal(
        !inventory.hasCard("gwaio_enable_orbitalbombardment") &&
          gwoCard.hasUnit(inventory.units(), gwoGroup.navalMobile),
        gwoCard.navalWeight(
          inventory,
          gwoCard.travelledShort(system, context, sizes) ? 60 : 30
        )
      );
    },
    buff: function (inventory) {
      inventory.addMods(
        gwoCard
          .flatMapMods(
            gwoGroup.navalMobile,
            "multiply",
            _.assign(gwoCard.navigationScale(1.5), {
              max_health: 1.5,
            })
          )
          .concat(
            gwoCard.flatMapMods(
              gwoGroup.navalAmmo,
              "multiply",
              gwoCard.paths.damage,
              1.25
            )
          )
      );
    },
    dull: function () {},
  };
});
