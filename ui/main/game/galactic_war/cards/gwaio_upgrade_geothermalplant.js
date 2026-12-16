define([
  "coui://ui/mods/com.pa.quitch.gwaioverhaul/shared/cards.js",
  "coui://ui/mods/com.pa.quitch.gwaioverhaul/shared/units.js",
], function (gwoCard, gwoUnit) {
  return gwoCard.upgradeCard({
    name: "!LOC:Geothermal Plant Upgrade Tech",
    description:
      "!LOC:Geothermal Plant Upgrade Tech lets this basic economy structure be built on metal deposits instead of energy spots.",
    icon: "coui://ui/mods/com.pa.quitch.gwaioverhaul/gw_play/img/tech/gwc_storage_compression_upgrade.png",
    audio: "/VO/Computer/gw/board_tech_available_efficiency",
    requires: gwoUnit.geothermalPlant,
    buff: function (inventory) {
      inventory.addMods(
        gwoCard.mods(gwoUnit.geothermalPlant, "replace", {
          feature_requirements: ["metal_spot"],
          description:
            "!LOC:Basic Economy - Produces energy and metal. Significantly more efficient than regular power plants. Can only be placed on metal deposits.",
        })
      );
      inventory.addAIMods([
        {
          type: "fabber",
          op: "remove",
          toBuild: "GeothermalPlant",
          value: { test_type: "CanFindEnergySpotToBuild", boolean: true },
        },
        {
          type: "fabber",
          op: "new",
          toBuild: "GeothermalPlant",
          idToMod: true,
          value: { test_type: "CanFindMetalSpotToBuildBasic", boolean: true },
        },
      ]);
    },
  });
});
