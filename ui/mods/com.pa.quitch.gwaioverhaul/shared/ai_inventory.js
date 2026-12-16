define([
  "coui://ui/mods/com.pa.quitch.gwaioverhaul/shared/units.js",
  "coui://ui/mods/com.pa.quitch.gwaioverhaul/shared/unit_groups.js",
], function (gwoUnit, gwoGroup) {
  var commanderUnits = [gwoUnit.commander];
  var legonisUnitsImmobile = [
    gwoUnit.vehicleFactory,
    gwoUnit.vehicleFactoryAdvanced,
  ];
  var legonisUnitsMobile = gwoGroup.vehiclesMobile.concat(gwoUnit.ares);
  var foundationUnitsImmobile = [
    gwoUnit.airFactory,
    gwoUnit.airFactoryAdvanced,
    gwoUnit.navalFactory,
    gwoUnit.navalFactoryAdvanced,
  ];
  var foundationUnitsMobileAir = gwoGroup.airMobile.concat(
    gwoUnit.zeus,
    gwoUnit.squall
  );
  var foundationUnitsMobileNaval = _.without(
    gwoGroup.navalMobile,
    gwoUnit.squall
  );
  var synchronousUnitsImmobile = [
    gwoUnit.botFactoryAdvanced,
    gwoUnit.botFactory,
  ];
  var synchronousUnitsMobile = gwoGroup.botsMobile.concat(gwoUnit.atlas);
  var revenantsUnitsImmobile = [
    gwoUnit.anchor,
    gwoUnit.antiNukeLauncher,
    gwoUnit.catalyst,
    gwoUnit.deepSpaceOrbitalRadar,
    gwoUnit.halley,
    gwoUnit.jig,
    gwoUnit.kessler, // not immobile but matching how the cards handle it
    gwoUnit.nukeLauncher,
    gwoUnit.orbitalFactory,
    gwoUnit.orbitalLauncher,
    gwoUnit.umbrella,
    gwoUnit.unitCannon,
  ];
  var revenantsUnitsImmobileWithAmmo = revenantsUnitsImmobile.concat(
    gwoUnit.antiNukeLauncherAmmo,
    gwoUnit.nukeLauncherAmmo
  );
  var revenantsUnitsFactories = [
    gwoUnit.antiNukeLauncher,
    gwoUnit.nukeLauncher,
    gwoUnit.orbitalFactory,
    gwoUnit.orbitalLauncher,
  ];
  var revenantsUnitsMobile = gwoGroup.orbitalMobile.concat(gwoUnit.helios);
  var clusterSubCommanders = [gwoUnit.angel, gwoUnit.colonel];
  var clusterCommanderUnits = commanderUnits.concat(clusterSubCommanders);
  var clusterUnitsMobile = [];
  var clusterUnitsImmobile = gwoGroup.structures.concat(gwoUnit.ragnarok);
  var clusterUnitsFactories = gwoGroup.factories;

  var commanderAmmo = gwoGroup.commanderAmmo;
  var legonisAmmo = gwoGroup.vehiclesAmmo.concat(
    gwoUnit.aresAmmo,
    gwoUnit.aresSecondaryAmmo
  );
  var foundationAmmo = gwoGroup.airAmmo.concat(
    gwoGroup.navalAmmo,
    gwoUnit.zeusAmmo
  );
  var synchronousAmmo = gwoGroup.botsAmmo.concat(gwoUnit.atlasAmmo);
  var revenantsAmmo = gwoGroup.orbitalAmmo.concat(
    gwoUnit.anchorAmmoAG,
    gwoUnit.anchorAmmoAO,
    gwoUnit.heliosAmmo,
    gwoUnit.kesslerAmmo
  );
  var clusterCommanderAmmo = [gwoUnit.angelAmmo, gwoUnit.colonelAmmo];
  var clusterAmmo = gwoGroup.structuresDefencesAmmo.concat(
    gwoGroup.structuresArtilleryAmmo
  );

  var commanderWeapons = [gwoUnit.commanderSecondary];
  var foundationWeapons = [
    gwoUnit.bumblebeeWeapon,
    gwoUnit.hornetWeapon,
    gwoUnit.icarusWeapon,
    gwoUnit.typhoonWeapon,
    gwoUnit.wyrmWeapon,
    gwoUnit.zeusWeapon,
  ];
  var synchronousWeapons = [gwoUnit.lobWeapon, gwoUnit.sparkWeapon];
  var revenantsWeapons = [gwoUnit.sxxWeapon, gwoUnit.artemisWeapon];
  var clusterWeapons = [
    gwoUnit.holkinsWeapon,
    gwoUnit.lobWeapon,
    gwoUnit.pelterWeapon,
    gwoUnit.ragnarokWeapon,
  ];

  var commanderBuildArms = [gwoUnit.commanderBuildArm];
  var legonisBuildArms = [
    gwoUnit.vehicleFabberAdvancedBuildArm,
    gwoUnit.vehicleFabberBuildArm,
    gwoUnit.vehicleFactoryAdvancedBuildArm,
    gwoUnit.vehicleFactoryBuildArm,
  ];
  var foundationBuildArms = [
    gwoUnit.airFabberAdvancedBuildArm,
    gwoUnit.airFabberBuildArm,
    gwoUnit.airFactoryAdvancedBuildArm,
    gwoUnit.airFactoryBuildArm,
    gwoUnit.angelBuildArm,
    gwoUnit.barnacleBuildArm,
    gwoUnit.navalFabberAdvancedBuildArm,
    gwoUnit.navalFabberBuildArm,
    gwoUnit.navalFactoryAdvancedBuildArm,
    gwoUnit.navalFactoryBuildArm,
  ];
  var synchronousBuildArms = [
    gwoUnit.botFabberAdvancedBuildArm,
    gwoUnit.botFabberBuildArm,
    gwoUnit.botFactoryAdvancedBuildArm,
    gwoUnit.botFactoryBuildArm,
    gwoUnit.colonelBuildArm,
    gwoUnit.mendBuildArm,
    gwoUnit.stitchBuildArm,
  ];
  var revenantsBuildArms = [
    gwoUnit.antiNukeLauncherBuildArm,
    gwoUnit.nukeLauncherBuildArm,
    gwoUnit.orbitalFabberBuildArm,
    gwoUnit.orbitalFactoryBuildArm,
    gwoUnit.orbitalLauncherBuildArm,
    gwoUnit.unitCannonBuildArm,
  ];
  var clusterBuildArms = [
    gwoUnit.airFactoryAdvancedBuildArm,
    gwoUnit.airFactoryBuildArm,
    gwoUnit.antiNukeLauncherBuildArm,
    gwoUnit.botFactoryAdvancedBuildArm,
    gwoUnit.botFactoryBuildArm,
    gwoUnit.navalFactoryAdvancedBuildArm,
    gwoUnit.navalFactoryBuildArm,
    gwoUnit.nukeLauncherBuildArm,
    gwoUnit.orbitalFactoryBuildArm,
    gwoUnit.orbitalLauncherBuildArm,
    gwoUnit.unitCannonBuildArm,
    gwoUnit.vehicleFactoryAdvancedBuildArm,
    gwoUnit.vehicleFactoryBuildArm,
  ];

  var replicate = gwoUnit.replicate;
  var replicateCommanderUnits = [replicate.commander];
  var replicateUnitsMobile = [replicate.combatGrug, replicate.grug];
  var replicateUnitsFactories = [replicate.factory, replicate.factoryAi];
  var replicateUnits = replicateUnitsFactories.concat(replicateUnitsMobile, [
    replicate.galataTurret,
    replicate.holkins,
    replicate.landMine,
    replicate.radar,
    replicate.singleLaserDefenseTower,
    replicate.teleporter,
    replicate.umbrella,
    replicate.wall,
  ]);
  var replicateWeapons = [
    replicate.commanderWeapon,
    replicate.grugAaWeapon,
    replicate.grugWeapon,
    gwoUnit.commanderSecondary,
    gwoUnit.galataWeapon,
    gwoUnit.holkinsWeapon,
    gwoUnit.landMineWeapon,
    gwoUnit.singleLaserDefenseTowerWeapon,
    gwoUnit.umbrellaBeam,
    gwoUnit.umbrellaWeapon,
  ];
  var replicateAmmo = [
    replicate.commanderAmmo,
    replicate.grugAaAmmo,
    replicate.grugAmmo,
    gwoUnit.commanderSecondaryAmmo,
    gwoUnit.galataAmmo,
    gwoUnit.holkinsAmmo,
    gwoUnit.landMineAmmo,
    gwoUnit.singleLaserDefenseTowerAmmo,
    gwoUnit.umbrellaAmmo,
    gwoUnit.umbrellaBeamAmmo,
  ];
  var replicateBuildArms = [
    replicate.commanderBuildArm,
    replicate.factoryBuildArm,
    replicate.grugToolBuildArm,
  ];

  return {
    commanderUnits: commanderUnits,

    legonisUnitsImmobile: legonisUnitsImmobile,
    legonisUnitsMobile: legonisUnitsMobile,
    legonisUnits: legonisUnitsImmobile.concat(legonisUnitsMobile),
    legonisWeapons: commanderWeapons,
    legonisAmmo: legonisAmmo.concat(commanderAmmo),
    legonisBuildArms: legonisBuildArms.concat(commanderBuildArms),

    foundationUnitsImmobile: foundationUnitsImmobile,
    foundationUnitsMobileAir: foundationUnitsMobileAir,
    foundationUnitsMobileNaval: foundationUnitsMobileNaval,
    foundationUnits: foundationUnitsMobileAir.concat(
      foundationUnitsMobileNaval,
      foundationUnitsImmobile
    ),
    foundationWeapons: foundationWeapons.concat(commanderWeapons),
    foundationAmmo: foundationAmmo.concat(commanderAmmo),
    foundationBuildArms: foundationBuildArms.concat(commanderBuildArms),

    synchronousUnitsImmobile: synchronousUnitsImmobile,
    synchronousUnitsMobile: synchronousUnitsMobile,
    synchronousUnits: synchronousUnitsMobile.concat(synchronousUnitsImmobile),
    synchronousWeapons: synchronousWeapons.concat(commanderWeapons),
    synchronousAmmo: synchronousAmmo.concat(commanderAmmo),
    synchronousBuildArms: synchronousBuildArms.concat(commanderBuildArms),

    revenantsUnitsMobile: revenantsUnitsMobile,
    revenantsUnitsWithAmmo: revenantsUnitsMobile.concat(
      revenantsUnitsImmobileWithAmmo
    ),
    revenantsUnitsFactories: revenantsUnitsFactories,
    revenantsUnits: revenantsUnitsMobile.concat(revenantsUnitsImmobile),
    revenantsWeapons: revenantsWeapons.concat(commanderWeapons),
    revenantsAmmo: revenantsAmmo.concat(commanderAmmo),
    revenantsBuildArms: revenantsBuildArms.concat(commanderBuildArms),

    clusterSubCommanders: clusterSubCommanders,
    clusterCommanderUnits: clusterCommanderUnits,
    clusterCommanderAmmo: clusterCommanderAmmo,
    clusterUnitsMobile: clusterUnitsMobile,
    clusterUnitsImmobile: clusterUnitsImmobile,
    clusterUnitsFactories: clusterUnitsFactories,
    clusterWeapons: clusterWeapons.concat(commanderWeapons),
    clusterAmmo: clusterAmmo.concat(commanderAmmo, clusterCommanderAmmo),
    clusterBuildArms: clusterBuildArms.concat(commanderBuildArms),

    replicateCommanderUnits: replicateCommanderUnits,
    replicateUnitsMobile: replicateUnitsMobile,
    replicateUnitsFactories: replicateUnitsFactories,
    replicateUnits: replicateUnits,
    replicateWeapons: replicateWeapons,
    replicateAmmo: replicateAmmo,
    replicateBuildArms: replicateBuildArms,
  };
});
