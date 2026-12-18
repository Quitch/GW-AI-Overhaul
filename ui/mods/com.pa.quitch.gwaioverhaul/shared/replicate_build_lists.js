// Self-Replicating Fabricators and Replicate Technology: the build lists their
// cards write. See tech-cards.md, "The Replicate pool".
define([
  "coui://ui/mods/com.pa.quitch.gwaioverhaul/shared/cards.js",
  "coui://ui/mods/com.pa.quitch.gwaioverhaul/shared/units.js",
  "coui://ui/mods/com.pa.quitch.gwaioverhaul/shared/races.js",
], function (gwoCard, gwoUnit, gwoRaces) {
  var RAPID_ID = "gwaio_start_rapid";
  var replicate = gwoUnit.replicate;
  var GRUG_KIND = "Custom5 & Fabber & Bot";
  var legion = gwoUnit.legion;
  var bugs = gwoUnit.bugs;
  var exiles = gwoUnit.exiles;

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

  // The same for each race: every builder it fields that has a build list.
  // A race army keeps the Colonel under its own bit, and Exiles field MLA's
  // orbital fabricator. Bugs' landed orbital fabricator is a form of the
  // orbital one, which no factory builds, so it gains nothing. Exiles' two
  // vehicle fabricators are NoBuild, which no build bar offers.
  var RACE_OWN_KIND = {
    legion: [
      [legion.fabricationFlyer, "Fabber & Air & Basic & Custom1"],
      [legion.fabricationFlyerAdvanced, "Fabber & Air & Advanced & Custom1"],
      [legion.fabricationWalker, "Fabber & Bot & Basic & Custom1"],
      [
        legion.fabricationWalkerAdvanced,
        "Fabber & Bot & Advanced & Custom1 - SupportCommander",
      ],
      [
        gwoUnit.colonel,
        "Fabber & SupportCommander & Custom1 - CannonBuildable",
      ],
      [legion.fabricationVessel, "Fabber & Naval & Basic & Custom1"],
      [legion.fabricationVesselAdvanced, "Fabber & Naval & Advanced & Custom1"],
      [legion.fabricationStarship, "Fabber & Orbital & Custom1"],
      [legion.armourFabricator, "Fabber & Tank & Basic & Custom1"],
      [legion.armourFabricatorAdvanced, "Fabber & Tank & Advanced & Custom1"],
      [
        legion.guardian,
        "Construction & Tank & Mobile & Basic & Custom1 - Fabber",
      ],
      [legion.remora, "Construction & Naval & Offense & Custom1"],
      [replicate.grug, GRUG_KIND],
    ],
    bugs: [
      [bugs.fabricationAircraft, "Fabber & Air & Basic & Custom2"],
      [bugs.fabAircraftAdvanced, "Fabber & Air & Advanced & Custom2"],
      [bugs.fab, "Fabber & Bot & Basic & FactoryBuild & Custom2"],
      [
        bugs.fabricationBotAdvanced,
        "Fabber & Bot & Advanced & FactoryBuild & Custom2 - SupportCommander",
      ],
      [gwoUnit.colonel, "Fabber & SupportCommander & Custom2"],
      [bugs.fabricationShip, "Fabber & Naval & Basic & Custom2"],
      [bugs.fabricationShipAdvanced, "Fabber & Naval & Advanced & Custom2"],
      [bugs.orbitalFab, "Fabber & Orbital & Custom2"],
      [replicate.grug, GRUG_KIND],
    ],
    exiles: [
      [exiles.fabricationAircraft, "Fabber & Air & Basic & Custom6"],
      [exiles.fabricationFlyer, "Fabber & Air & Advanced & Custom6"],
      [exiles.fabricationCrawler, "Fabber & Bot & Basic & Custom6"],
      [
        exiles.advFabricationBot,
        "Fabber & Bot & Advanced & Custom6 - SupportCommander",
      ],
      [gwoUnit.colonel, "Fabber & SupportCommander & Custom6"],
      [exiles.fabricationShip, "Fabber & Naval & Basic & Custom6"],
      [exiles.fabricationShipAdvanced, "Fabber & Naval & Advanced & Custom6"],
      [gwoUnit.orbitalFabber, "Fabber & Orbital & Custom58"],
      [exiles.hoverFabricator, "Fabber & Hover & Basic & Custom6"],
      [exiles.hoverFabricatorAdvanced, "Fabber & Hover & Advanced & Custom6"],
      [exiles.hyena, "Construction & Bot & Mobile & Basic & Custom6 - Fabber"],
      [replicate.grug, GRUG_KIND],
    ],
  };

  var ownKindOf = function (race) {
    return gwoRaces.isMla(race) ? OWN_KIND : RACE_OWN_KIND[race] || [];
  };

  // The Colonel's stock build list. A race army may hold no Custom58 unit, and
  // the engine gives a unit no build list at all when its expression starts
  // with a clause that ends on a type no unit carries. So a race's own-kind
  // clause goes before this list, in a replace for that race's armies alone:
  // The Guardians take every player's mods, and every race's Colonel is this
  // one file. See tech-cards.md, "The Replicate pool".
  var COLONEL_BUILDS =
    "(Land & Structure & Advanced - Factory| Factory & Advanced & Bot & Land" +
    " | FabAdvBuild | FabBuild | Titan & Bot) & Custom58";

  // A spare unit-type bit: nothing else carries it. The player's own versions
  // of the eight structures Replicate's Grug builds.
  var MARKER = "UNITTYPE_Custom48";
  var MLA_BIT = "Custom58";
  var grugBuilds = function (bit) {
    return "Custom48 & " + bit;
  };
  var GRUG_BUILDS = grugBuilds(MLA_BIT);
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
  // Each race's version of each of the eight, in that order. The cells give
  // several for some, and for Exiles' long artillery the wrong one. Exiles
  // have none for the Land Mine: the Hail lays theirs, and no build bar has
  // a place for it.
  var RACE_STRUCTURES = {
    legion: [
      legion.shredder,
      legion.gustav,
      legion.spoiler,
      legion.radar,
      legion.jackal,
      legion.skyBridge,
      legion.tola,
      legion.clot,
    ],
    bugs: [
      bugs.lightAATurret,
      bugs.holkins,
      bugs.boomerEgg,
      bugs.radar,
      bugs.needleTurret,
      bugs.teleporter,
      bugs.umbrella,
      bugs.urchin,
    ],
    exiles: [
      exiles.harperTurret,
      exiles.lamya,
      exiles.radar,
      exiles.ambushTurret,
      exiles.teleporter,
      exiles.umbrella,
      exiles.wall,
    ],
  };
  var UNITS = [replicate.factory, replicate.grug];

  // The build types the basic factories carry, less Basic, so whatever builds
  // a basic factory builds Replicate's.
  var factoryBuiltBy = function (bit) {
    return ["UNITTYPE_" + bit, "UNITTYPE_CmdBuild", "UNITTYPE_FabAdvBuild"];
  };
  var FACTORY_BUILT_BY = factoryBuiltBy(MLA_BIT);

  // The unit-type bit and the eight that the lists name for a player of `race`.
  var techOf = function (race) {
    return gwoRaces.isMla(race)
      ? { bit: MLA_BIT, structures: STRUCTURES }
      : {
          bit: gwoRaces.byId(race).unitTypeBit,
          structures: RACE_STRUCTURES[race] || [],
        };
  };

  // Kept on the file each names, so the unit's other mods still reach the
  // add-on units that stand for it. See races.md, "Capability cells". A
  // Cluster player's Colonel is a Sub Commander, which nothing may build.
  var fabberMods = function (inventory) {
    var cluster = gwoCard.playerIsCluster(inventory);
    var race = gwoRaces.raceOf(inventory);
    var leads = !gwoRaces.isMla(race);
    return gwoCard.stockOnly(
      _.flatten(
        _.map(ownKindOf(race), function (entry) {
          if (cluster && entry[0] === gwoUnit.colonel) {
            return [];
          }
          if (leads && entry[0] === gwoUnit.colonel) {
            return _.map(
              gwoCard.mods(entry[0], "replace", {
                buildable_types: entry[1] + " | " + COLONEL_BUILDS,
              }),
              function (mod) {
                return _.assign({}, mod, { raceOnly: race });
              }
            );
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
  var techMods = function (inventory) {
    var tech = techOf(gwoRaces.raceOf(inventory));
    return gwoCard.stockOnly(
      gwoCard
        .mods(replicate.factory, "push", {
          unit_types: factoryBuiltBy(tech.bit),
        })
        .concat(
          gwoCard.mods(replicate.factory, "replace", {
            buildable_types: GRUG_KIND,
          }),
          gwoCard.mods(replicate.grug, "replace", {
            buildable_types: grugBuilds(tech.bit),
          }),
          gwoCard.flatMapMods(tech.structures, "push", { unit_types: MARKER })
        )
    );
  };

  return {
    OWN_KIND: OWN_KIND,
    RACE_OWN_KIND: RACE_OWN_KIND,
    COLONEL_BUILDS: COLONEL_BUILDS,
    FABBER_RACES: ["mla"].concat(_.keys(RACE_OWN_KIND)),
    GRUG_KIND: GRUG_KIND,
    FACTORY_BUILT_BY: FACTORY_BUILT_BY,
    GRUG_BUILDS: GRUG_BUILDS,
    MARKER: MARKER,
    STRUCTURES: STRUCTURES,
    RACE_STRUCTURES: RACE_STRUCTURES,
    TECH_RACES: ["mla"].concat(_.keys(RACE_STRUCTURES)),
    UNITS: UNITS,
    fabbers: _.map(OWN_KIND, _.first),
    fabbersDealable: function (inventory) {
      return !inventory.hasCard(RAPID_ID);
    },
    fabberMods: fabberMods,
    techMods: techMods,
    applyTech: function (inventory) {
      inventory.addUnits(UNITS);
      inventory.addMods(techMods(inventory));
    },
  };
});
