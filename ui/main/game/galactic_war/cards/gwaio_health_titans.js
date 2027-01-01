define([
  "coui://ui/mods/com.pa.quitch.gwaioverhaul/shared/cards.js",
  "coui://ui/mods/com.pa.quitch.gwaioverhaul/shared/unit_groups.js",
], function (gwoCard, gwoGroup) {
  return gwoCard.upgradeCard({
    name: "!LOC:Titan Armour Tech",
    description:
      "!LOC:Titan Armour Tech increases the health of all Titans by 50%.",
    icon: "coui://ui/main/game/galactic_war/gw_play/img/tech/gwc_enable_titans.png",
    audio: "/VO/Computer/gw/board_tech_available_armor",
    available: function (inventory) {
      return gwoCard.hasUnit(inventory.units(), gwoGroup.titans);
    },
    chance: 70,
    buff: function (inventory) {
      inventory.addMods(
        gwoCard.flatMapMods(gwoGroup.titans, "multiply", { max_health: 1.5 })
      );
    },
  });
});
