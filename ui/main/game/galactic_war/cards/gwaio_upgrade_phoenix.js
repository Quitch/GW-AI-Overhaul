define([
  "coui://ui/mods/com.pa.quitch.gwaioverhaul/shared/cards.js",
  "coui://ui/mods/com.pa.quitch.gwaioverhaul/shared/units.js",
], function (gwoCard, gwoUnit) {
  return gwoCard.upgradeCard({
    name: "!LOC:Phoenix Upgrade Tech",
    description:
      "!LOC:Phoenix Upgrade Tech changes the advanced interplanetary fighter's weapon from anti-air to anti-ground.",
    icon: "coui://ui/mods/com.pa.quitch.gwaioverhaul/gw_play/img/tech/gwc_air_engine_upgrade.png",
    audio: "/VO/Computer/gw/board_tech_available_speed",
    requires: gwoUnit.phoenix,
    buff: function (inventory) {
      inventory.addMods(
        gwoCard
          .mods(gwoUnit.phoenixWeapon, "replace", {
            target_layers: ["WL_LandHorizontal", "WL_WaterSurface"],
          })
          .concat(
            gwoCard.mods(gwoUnit.phoenix, "push", {
              unit_types: "UNITTYPE_Gunship",
            }),
            gwoCard.mods(gwoUnit.phoenix, "pull", {
              unit_types: "UNITTYPE_Fighter",
            }),
            gwoCard.mods(gwoUnit.phoenixAmmo, "replace", {
              "armor_damage_map.AT_Structure": 1,
            }),
            gwoCard.mods(gwoUnit.phoenix, "replace", {
              guard_layer: "WL_AnySurface",
            })
          )
      );

      var gunshipConditions = [
        [
          { test_type: "AloneOnPlanet", boolean: false },
          { test_type: "CanAffordBuildDemand" },
        ],
        [
          { test_type: "AloneOnPlanet", boolean: true },
          { test_type: "CanAffordBuildDemand" },
          {
            test_type: "UnitCountOnPlanet",
            unit_type_string0: "Gunship",
            compare0: "<",
            value0: 20,
          },
        ],
      ];
      // fabber: Rapid Deployment Commander's fabbers build the Phoenix.
      inventory.addAIMods(
        _.map(["factory", "fabber"], function (type) {
          return {
            type: type,
            op: "replace",
            toBuild: "AdvancedFighter",
            idToMod: "build_conditions",
            value: gunshipConditions,
          };
        })
      );
    },
  });
});
