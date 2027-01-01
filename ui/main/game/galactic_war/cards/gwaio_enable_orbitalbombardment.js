define([
  "coui://ui/mods/com.pa.quitch.gwaioverhaul/shared/cards.js",
  "coui://ui/mods/com.pa.quitch.gwaioverhaul/shared/units.js",
  "coui://ui/mods/com.pa.quitch.gwaioverhaul/shared/unit_groups.js",
  "shared/gw_common",
], function (gwoCard, gwoUnit, gwoGroup, GW) {
  return {
    visible: _.constant(true),
    describe: _.constant(
      "!LOC:Orbital Bombardment Tech removes all trees, lava, and water from the systems you fight in. You can no longer build naval units."
    ),
    summarize: _.constant("!LOC:Orbital Bombardment Tech"),
    icon: _.constant(
      "coui://ui/main/game/galactic_war/gw_play/img/tech/gwc_commander_locked.png"
    ),
    audio: _.constant({ found: "/VO/Computer/gw/board_tech_available_combat" }),
    getContext: gwoCard.getContext,
    deal: function (system, context, inventory) {
      var sizes = GW.balance.numberOfSystems;
      if (gwoCard.warFloods(inventory)) {
        return { chance: 0 };
      }
      if (context.totalSize <= sizes[1]) {
        return { chance: 20 };
      }
      return {
        chance: gwoCard.travelledModerate(system, context, sizes) ? 80 : 40,
      };
    },
    buff: function () {
      // performed in referee_config.js
    },
    dull: function (inventory) {
      // Wyrm Upgrade Tech's bombers launch Squalls, which fly.
      inventory.removeUnits(
        inventory.hasCard("gwaio_upgrade_wyrm")
          ? _.without(gwoGroup.naval, gwoUnit.squall)
          : gwoGroup.naval
      );
    },
  };
});
