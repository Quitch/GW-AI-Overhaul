define([
  "module",
  "cards/gwc_start",
  "coui://ui/mods/com.pa.quitch.gwaioverhaul/shared/bank.js",
  "coui://ui/mods/com.pa.quitch.gwaioverhaul/shared/cards.js",
  "coui://ui/mods/com.pa.quitch.gwaioverhaul/shared/units.js",
  "coui://ui/mods/com.pa.quitch.gwaioverhaul/shared/unit_groups.js",
], function (module, GWCStart, gwoBank, gwoCard, gwoUnit, gwoGroup) {
  var CARD = { id: module.id.substring(module.id.lastIndexOf("/") + 1) };
  // Marks the structures the loadout makes mobile, so the AI's build
  // conditions still count them as structures.
  var MOBILE_STRUCTURE = "Custom49";
  var loadout = gwoCard.loadout(CARD, {
    bank: gwoBank,
    start: GWCStart,
    apply: function (inventory) {
      var smallStructures = gwoGroup.nomadStructuresSmall;
      var mediumStructures = gwoGroup.nomadStructuresMedium;
      var allStructures = smallStructures.concat(
        mediumStructures,
        gwoGroup.nomadStructuresLarge
      );
      var orbitalStructures = gwoGroup.nomadStructuresOrbital;
      var groundStructures = _.difference(allStructures, orbitalStructures);
      var teleportableStructures = smallStructures.concat(mediumStructures);
      var defensiveStructures = gwoGroup.structuresArtillery.concat(
        gwoGroup.structuresDefences
      );
      var offensiveStructures = _.without(defensiveStructures, gwoUnit.wall);
      var mods = _.flatten(
        _.map(groundStructures, function (unit) {
          return gwoCard
            .mods(unit, "replace", {
              "navigation.type": "Hover",
              "navigation.acceleration": 100,
              "navigation.brake": 100,
              "navigation.move_speed": 10,
              "navigation.turn_speed": 60,
              "physics.allow_pushing": true,
              "physics.push_sideways": true,
              "physics.type": "Mobile",
              structure: null,
              "navigation.park_stamp.shape": "sphere",
              "navigation.park_stamp.cost": 10,
              "navigation.park_stamp.type_data": [
                { move_type: "land-small", stamp_type: "simple" },
                { move_type: "amphibious", stamp_type: "simple" },
                { move_type: "hover", stamp_type: "simple" },
                { move_type: "water-hover", stamp_type: "simple" },
              ],
            })
            .concat(
              gwoCard.mods(unit, "push", { unit_types: "UNITTYPE_Hover" })
            );
        })
      ).concat(
        gwoCard.flatMapMods(orbitalStructures, "replace", {
          "navigation.type": "orbital",
          "navigation.acceleration": 25,
          "navigation.brake": 25,
          "navigation.move_speed": 25,
          "navigation.turn_speed": 90,
          "navigation.bank_factor": 5,
          "navigation.hover_time": -1,
        }),
        _.flatten(
          _.map(allStructures, function (unit) {
            return gwoCard
              .mods(unit, "replace", {
                command_caps: ["ORDER_Move", "ORDER_Patrol", "ORDER_Assist"],
              })
              .concat(
                gwoCard.mods(unit, "pull", {
                  unit_types: "UNITTYPE_Structure",
                }),
                gwoCard.mods(unit, "push", {
                  unit_types: "UNITTYPE_Mobile",
                }),
                gwoCard.mods(unit, "push", {
                  unit_types: "UNITTYPE_" + MOBILE_STRUCTURE,
                }),
                gwoCard.mods(unit, "replace", {
                  "physics.radius": 5,
                  "physics.air_friction": 0.5,
                  "navigation.dodge_radius": 15,
                  "navigation.dodge_multiplier": 1,
                  "navigation.wobble_factor": 0.1,
                  "navigation.wobble_speed": 0.2,
                })
              );
          })
        ),
        gwoCard.flatMapMods(smallStructures, "replace", {
          transportable: { size: 1 },
          attachable: { offsets: { root: [0, 0, 0], head: [0, 0, 13] } },
        }),
        gwoCard.mods(gwoUnit.pelican, "replace", {
          "transporter.transportable_unit_types":
            "Mobile & ((Land - Commander) | CmdBuild | FabBuild)",
        }),
        _.flatten(
          _.map(teleportableStructures, function (unit) {
            return gwoCard
              .mods(unit, "replace", { teleportable: {} })
              .concat(
                gwoCard.mods(unit, "push", { command_caps: "ORDER_Use" })
              );
          })
        ),
        gwoCard.flatMapMods(offensiveStructures, "push", {
          command_caps: "ORDER_Attack",
        })
      );
      inventory.addMods(mods);

      // Platoons are left to take the units as mobile.
      inventory.addAIMods(
        _.map(["fabber", "factory"], function (type) {
          return {
            type: type,
            op: "widen",
            value: { type: "Structure", also: MOBILE_STRUCTURE },
          };
        })
      );
    },
  });
  return {
    visible: _.constant(false),
    summarize: _.constant("!LOC:Nomad Commander"),
    icon: function () {
      return gwoCard.loadoutIcon(CARD.id);
    },
    describe: function () {
      return "!LOC:Non-factory and non-Titan structures are mobile. Small structures can be transported and use teleporters, medium size structures can use teleporters.";
    },
    hint: gwoCard.lockedHint("!LOC:Nomad Commander"),
    deal: gwoCard.startCard,
    buff: loadout.buff,
    dull: loadout.dull,
  };
});
