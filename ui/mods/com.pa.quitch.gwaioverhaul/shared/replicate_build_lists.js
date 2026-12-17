// Self-Replicating Fabricators and Replicate Technology: the build lists their
// cards write. See tech-cards.md, "The Replicate pool".
define([
  "coui://ui/mods/com.pa.quitch.gwaioverhaul/shared/cards.js",
  "coui://ui/mods/com.pa.quitch.gwaioverhaul/shared/units.js",
], function (gwoCard, gwoUnit) {
  var RAPID_ID = "gwaio_start_rapid";
  var replicate = gwoUnit.replicate;
  var GRUG_KIND = "Custom5 & Fabber & Bot";

  // Each expression matches its own unit and no other unit of a race or add-on.
  var OWN_KIND = [
    [gwoUnit.airFabber, "Fabber & Air & Basic & Custom58"],
    [gwoUnit.airFabberAdvanced, "Fabber & Air & Advanced & Custom58"],
    [gwoUnit.botFabber, "Fabber & Bot & Basic & Custom58"],
    [
      gwoUnit.botFabberAdvanced,
      "Fabber & Bot & Advanced & Custom58 - SupportCommander",
    ],
    [gwoUnit.colonel, "Fabber & SupportCommander & Custom58"],
    [gwoUnit.navalFabber, "Fabber & Naval & Basic & Custom58 - Sub"],
    [gwoUnit.navalFabberAdvanced, "Fabber & Naval & Advanced & Custom58"],
    [gwoUnit.orbitalFabber, "Fabber & Orbital & Custom58"],
    [gwoUnit.vehicleFabber, "Fabber & Tank & Basic & Custom58"],
    [gwoUnit.vehicleFabberAdvanced, "Fabber & Tank & Advanced & Custom58"],
    [gwoUnit.barnacle, "Construction & Naval & Offense & Custom58"],
    [gwoUnit.stitch, "Construction & Bot & Offense & Custom58"],
    [
      gwoUnit.mend,
      "Construction & Bot & Mobile & Advanced & Custom58 - Fabber",
    ],
    [replicate.grug, GRUG_KIND],
  ];

  // A spare unit-type bit: nothing else carries it. The player's own versions
  // of the eight structures Replicate's Grug builds.
  var MARKER = "UNITTYPE_Custom48";
  var GRUG_BUILDS = "Custom48 & Custom58";
  var STRUCTURES = [
    gwoUnit.galata,
    gwoUnit.holkins,
    gwoUnit.landMine,
    gwoUnit.radar,
    gwoUnit.singleLaserDefenseTower,
    gwoUnit.teleporter,
    gwoUnit.umbrella,
    gwoUnit.wall,
  ];
  var UNITS = [replicate.factory, replicate.grug];

  // The build types the basic factories carry, less Basic, so whatever builds
  // a basic factory builds Replicate's.
  var FACTORY_BUILT_BY = [
    "UNITTYPE_Custom58",
    "UNITTYPE_CmdBuild",
    "UNITTYPE_FabAdvBuild",
  ];

  // Kept on the file each names, so the unit's other mods still reach the
  // add-on units that stand for it. See races.md, "Capability cells". A
  // Cluster player's Colonel is a Sub Commander, which nothing may build.
  var fabberMods = function (inventory) {
    var cluster = gwoCard.playerIsCluster(inventory);
    return gwoCard.stockOnly(
      _.flatten(
        _.map(OWN_KIND, function (entry) {
          if (cluster && entry[0] === gwoUnit.colonel) {
            return [];
          }
          return gwoCard.mods(entry[0], "add", {
            buildable_types: " | " + entry[1],
          });
        })
      )
    );
  };

  // A replace runs before every add, so Self-Replicating Fabricators' Grug
  // survives this list in either hand order. See specs.md, "The op ordering".
  var techMods = function () {
    return gwoCard.stockOnly(
      gwoCard
        .mods(replicate.factory, "push", {
          unit_types: FACTORY_BUILT_BY,
        })
        .concat(
          gwoCard.mods(replicate.factory, "replace", {
            buildable_types: GRUG_KIND,
          }),
          gwoCard.mods(replicate.grug, "replace", {
            buildable_types: GRUG_BUILDS,
          }),
          gwoCard.flatMapMods(STRUCTURES, "push", { unit_types: MARKER })
        )
    );
  };

  return {
    OWN_KIND: OWN_KIND,
    GRUG_KIND: GRUG_KIND,
    FACTORY_BUILT_BY: FACTORY_BUILT_BY,
    GRUG_BUILDS: GRUG_BUILDS,
    MARKER: MARKER,
    STRUCTURES: STRUCTURES,
    UNITS: UNITS,
    fabbers: _.map(OWN_KIND, _.first),
    fabbersDealable: function (inventory) {
      return !inventory.hasCard(RAPID_ID);
    },
    fabberMods: fabberMods,
    techMods: techMods,
    applyTech: function (inventory) {
      inventory.addUnits(UNITS);
      inventory.addMods(techMods());
    },
  };
});
