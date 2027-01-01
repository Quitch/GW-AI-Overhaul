define([
  "coui://ui/mods/com.pa.quitch.gwaioverhaul/shared/cards.js",
  "coui://ui/mods/com.pa.quitch.gwaioverhaul/shared/unit_groups.js",
], function (gwoCard, gwoGroup) {
  return gwoCard.upgradeCard({
    name: "!LOC:Titan Ammunition Tech",
    description:
      "!LOC:Titan Ammunition Tech increases the damage of all titans by 25%.",
    icon: "coui://ui/main/game/galactic_war/gw_play/img/tech/gwc_enable_titans.png",
    audio: "/VO/Computer/gw/board_tech_available_ammunition",
    available: function (inventory) {
      return gwoCard.hasUnit(inventory.units(), gwoGroup.titansMobile);
    },
    chance: 70,
    buff: function (inventory) {
      inventory.addMods(
        gwoCard.flatMapMods(
          gwoGroup.titansAmmo,
          "multiply",
          gwoCard.paths.damage,
          1.25
        )
      );
    },
  });
});
