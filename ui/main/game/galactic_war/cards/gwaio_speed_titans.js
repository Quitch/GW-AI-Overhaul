define([
  "coui://ui/mods/com.pa.quitch.gwaioverhaul/shared/cards.js",
  "coui://ui/mods/com.pa.quitch.gwaioverhaul/shared/unit_groups.js",
], function (gwoCard, gwoGroup) {
  return gwoCard.upgradeCard({
    name: "!LOC:Titan Engine Tech",
    description: "!LOC:Increases the speed of all Titans by 20%.",
    icon: "coui://ui/main/game/galactic_war/gw_play/img/tech/gwc_enable_titans.png",
    audio: "/VO/Computer/gw/board_tech_available_speed",
    available: function (inventory) {
      return gwoCard.hasUnit(inventory.units(), gwoGroup.titansMobile);
    },
    chance: 70,
    buff: function (inventory) {
      inventory.addMods(
        gwoCard.flatMapMods(
          gwoGroup.titansMobile,
          "multiply",
          gwoCard.navigationScale(1.2)
        )
      );
    },
  });
});
