// The returned key names are a published API - third-party cards written from
// the New-GW-Cards template name them directly, so renaming one breaks them
// silently. What a group contains is not: change the membership freely as the
// roster changes. See tech-cards.md.
define(["coui://ui/mods/com.pa.quitch.gwaioverhaul/shared/units.js"], function (
  gwoUnit
) {
  var airBasicCombat = [
    gwoUnit.bumblebee,
    gwoUnit.hummingbird,
    gwoUnit.icarus,
    gwoUnit.pelican,
  ];
  var airBasicMobile = airBasicCombat.concat(
    gwoUnit.airFabber,
    gwoUnit.firefly
  );
  var airAdvancedCombat = [
    gwoUnit.angel,
    gwoUnit.hornet,
    gwoUnit.horsefly,
    gwoUnit.kestrel,
    gwoUnit.phoenix,
    gwoUnit.wyrm,
  ];
  var airAdvancedMobile = airAdvancedCombat.concat(gwoUnit.airFabberAdvanced);
  var airBasicAmmo = [
    gwoUnit.bumblebeeAmmo,
    gwoUnit.fireflyAmmo,
    gwoUnit.hummingbirdAmmo,
    gwoUnit.icarusAmmo,
  ];
  var airBasicWeapons = [
    gwoUnit.bumblebeeWeapon,
    gwoUnit.fireflyWeapon,
    gwoUnit.hummingbirdWeapon,
    gwoUnit.icarusWeapon,
  ];
  var airAdvancedAmmo = [
    gwoUnit.angelAmmo,
    gwoUnit.hornetAmmo,
    gwoUnit.horseflyAmmo,
    gwoUnit.kestrelAmmo,
    gwoUnit.phoenixAmmo,
    gwoUnit.wyrmAmmo,
  ];
  var airAdvancedWeapons = [
    gwoUnit.hornetWeapon,
    gwoUnit.horseflyWeapon,
    gwoUnit.kestrelWeapon,
    gwoUnit.phoenixWeapon,
    gwoUnit.wyrmWeapon,
  ];
  var airBasic = airBasicMobile.concat(gwoUnit.airFactory);
  var airAdvanced = airAdvancedMobile.concat(gwoUnit.airFactoryAdvanced);
  var airAmmo = airBasicAmmo.concat(airAdvancedAmmo);
  var airWeapons = airBasicWeapons.concat(airAdvancedWeapons);
  var airMobile = airBasicMobile.concat(airAdvancedMobile);
  var airMobileNoCluster = _.without(airMobile, gwoUnit.angel);
  var airCombat = airBasicCombat.concat(airAdvancedCombat);
  var air = airBasic.concat(airAdvanced);

  var botsBasicCombat = [
    gwoUnit.boom,
    gwoUnit.dox,
    gwoUnit.grenadier,
    gwoUnit.spark,
    gwoUnit.stinger,
  ];
  var botsBasicMobile = botsBasicCombat.concat(
    gwoUnit.botFabber,
    gwoUnit.stitch
  );
  var botsBasicAmmo = [
    gwoUnit.boomAmmo,
    gwoUnit.doxAmmo,
    gwoUnit.grenadierAmmo,
    gwoUnit.sparkAmmo,
    gwoUnit.stingerAmmo,
  ];
  var botsBasicWeapons = [
    gwoUnit.boomWeapon,
    gwoUnit.doxWeapon,
    gwoUnit.grenadierWeapon,
    gwoUnit.sparkWeapon,
    gwoUnit.stingerWeapon,
  ];
  var botsAdvancedCombat = [
    gwoUnit.bluehawk,
    gwoUnit.colonel,
    gwoUnit.gilE,
    gwoUnit.locusts,
    gwoUnit.mend,
    gwoUnit.slammer,
  ];
  var botsAdvancedMobile = botsAdvancedCombat.concat(gwoUnit.botFabberAdvanced);
  var botsAdvancedAmmo = [
    gwoUnit.bluehawkAmmo,
    gwoUnit.bluehawkAmmoOrbital,
    gwoUnit.bluehawkBeamAmmo,
    gwoUnit.colonelAmmo,
    gwoUnit.gilEAmmo,
    gwoUnit.gilEBeamAmmo,
    gwoUnit.locustsAmmo,
    gwoUnit.slammerAmmo,
    gwoUnit.slammerTorpedoLandAmmo,
    gwoUnit.slammerTorpedoWaterAmmo,
  ];
  var botsAdvancedWeapons = [
    gwoUnit.bluehawkBeam,
    gwoUnit.bluehawkWeapon,
    gwoUnit.bluehawkWeaponOrbital,
    gwoUnit.colonelWeapon,
    gwoUnit.gilEBeam,
    gwoUnit.gilEWeapon,
    gwoUnit.locustsWeapon,
    gwoUnit.slammerTorpedo,
    gwoUnit.slammerWeapon,
  ];
  var botsBasic = botsBasicMobile.concat(gwoUnit.botFactory);
  var botsAdvanced = botsAdvancedMobile.concat(gwoUnit.botFactoryAdvanced);
  var botsAmmo = botsBasicAmmo.concat(botsAdvancedAmmo);
  var botsWeapons = botsBasicWeapons.concat(botsAdvancedWeapons);
  var botsMobile = botsBasicMobile.concat(botsAdvancedMobile);
  var botsMobileNoCluster = _.filter(botsMobile, function (unit) {
    return unit !== gwoUnit.colonel;
  });
  var botsCombat = botsBasicCombat.concat(botsAdvancedCombat);
  var bots = botsBasic.concat(botsAdvanced);

  var navalBasicCombat = [
    gwoUnit.barnacle,
    gwoUnit.barracuda,
    gwoUnit.narwhal,
    gwoUnit.orca,
    gwoUnit.piranha,
  ];
  var navalBasicMobile = navalBasicCombat.concat(gwoUnit.navalFabber);
  var navalBasicAmmo = [
    gwoUnit.barracudaAmmo,
    gwoUnit.narwhalAAAmmo,
    gwoUnit.narwhalAmmo,
    gwoUnit.narwhalTorpedoAmmo,
    gwoUnit.orcaAmmo,
    gwoUnit.piranhaAmmo,
  ];
  var navalBasicWeapons = [
    gwoUnit.barracudaWeapon,
    gwoUnit.narwhalAA,
    gwoUnit.narwhalTorpedo,
    gwoUnit.narwhalWeapon,
    gwoUnit.orcaWeapon,
    gwoUnit.piranhaWeapon,
  ];
  var navalAdvancedCombat = [
    gwoUnit.kaiju,
    gwoUnit.kraken,
    gwoUnit.leviathan,
    gwoUnit.squall,
    gwoUnit.stingray,
    gwoUnit.typhoon,
  ];
  var navalAdvancedMobile = navalAdvancedCombat.concat(
    gwoUnit.navalFabberAdvanced
  );
  var navalAdvancedAmmo = [
    gwoUnit.kaijuAmmo,
    gwoUnit.kaijuSecondaryAmmo,
    gwoUnit.krakenMissileAmmo,
    gwoUnit.krakenWeaponAmmo,
    gwoUnit.leviathanAmmo,
    gwoUnit.squallAmmo,
    gwoUnit.squallTorpedoAmmo,
    gwoUnit.stingrayAAAmmo,
    gwoUnit.stingrayAmmo,
    gwoUnit.stingrayBeamAmmo,
    gwoUnit.typhoonAmmo,
  ];
  var navalAdvancedWeapons = [
    gwoUnit.kaijuSecondary,
    gwoUnit.kaijuWeapon,
    gwoUnit.krakenMissile,
    gwoUnit.krakenWeapon,
    gwoUnit.leviathanWeapon,
    gwoUnit.squallTorpedo,
    gwoUnit.squallWeapon,
    gwoUnit.stingrayAA,
    gwoUnit.stingrayBeam,
    gwoUnit.stingrayWeapon,
    gwoUnit.typhoonWeapon,
  ];
  var navalBasic = navalBasicMobile.concat(gwoUnit.navalFactory);
  var navalAdvanced = navalAdvancedMobile.concat(gwoUnit.navalFactoryAdvanced);
  var navalAmmo = navalBasicAmmo.concat(navalAdvancedAmmo);
  var navalWeapons = navalBasicWeapons.concat(navalAdvancedWeapons);
  var navalMobile = navalBasicMobile.concat(navalAdvancedMobile);
  var navalCombat = navalBasicCombat.concat(navalAdvancedCombat);
  var naval = navalBasic.concat(navalAdvanced);

  var orbitalBasicCombat = [gwoUnit.avenger];
  var orbitalBasicMobile = orbitalBasicCombat.concat(
    gwoUnit.arkyd,
    gwoUnit.astraeus,
    gwoUnit.hermes,
    gwoUnit.orbitalFabber
  );
  var orbitalBasicAmmo = [gwoUnit.avengerAmmo];
  var orbitalBasicWeapons = [gwoUnit.avengerWeapon];
  var orbitalAdvancedCombat = [gwoUnit.artemis, gwoUnit.omega, gwoUnit.sxx];
  var orbitalAdvancedMobile = orbitalAdvancedCombat.concat(
    gwoUnit.radarSatelliteAdvanced,
    gwoUnit.solarArray
  );
  var orbitalAdvancedAmmo = [
    gwoUnit.artemisAmmo,
    gwoUnit.omegaAmmo,
    gwoUnit.omegaAmmoAG,
    gwoUnit.sxxAmmo,
  ];
  var orbitalAdvancedWeapons = [
    gwoUnit.artemisWeapon,
    gwoUnit.omegaWeapon,
    gwoUnit.omegaWeaponAG,
    gwoUnit.sxxWeapon,
  ];
  var orbitalBasic = orbitalBasicMobile.concat(gwoUnit.orbitalLauncher);
  var orbitalAdvanced = orbitalAdvancedMobile.concat(
    gwoUnit.orbitalFactory,
    gwoUnit.jig // this is how GW treats it
  );
  var orbitalAmmo = orbitalBasicAmmo.concat(orbitalAdvancedAmmo);
  var orbitalWeapons = orbitalBasicWeapons.concat(orbitalAdvancedWeapons);
  var orbitalMobile = orbitalBasicMobile.concat(orbitalAdvancedMobile);
  var orbitalCombat = orbitalBasicCombat.concat(orbitalAdvancedCombat);
  var orbital = orbitalBasic.concat(orbitalAdvanced);

  // Everything the base game tags UNITTYPE_Artillery and UNITTYPE_Mobile, less the Ares:
  // titans answer to titan tech, not to a domain group.
  var artilleryMobile = [
    gwoUnit.gilE,
    gwoUnit.grenadier,
    gwoUnit.leviathan,
    gwoUnit.sheller,
  ];

  var structuresArtilleryBasic = [gwoUnit.lob, gwoUnit.pelter];
  var structuresArtilleryBasicAmmo = [gwoUnit.lobAmmo, gwoUnit.pelterAmmo];
  var structuresArtilleryBasicWeapon = [
    gwoUnit.lobWeapon,
    gwoUnit.pelterWeapon,
  ];
  var structuresArtilleryAdvanced = [gwoUnit.holkins];
  var structuresArtilleryAdvancedAmmo = [gwoUnit.holkinsAmmo];
  var structuresArtilleryAdvancedWeapons = [gwoUnit.holkinsWeapon];
  var structuresArtillery = structuresArtilleryBasic.concat(
    structuresArtilleryAdvanced
  );
  var structuresArtilleryAmmo = structuresArtilleryBasicAmmo.concat(
    structuresArtilleryAdvancedAmmo
  );
  var structuresArtilleryWeapons = structuresArtilleryBasicWeapon.concat(
    structuresArtilleryAdvancedWeapons
  );

  var structuresDefencesBasic = [
    gwoUnit.anchor,
    gwoUnit.galata,
    gwoUnit.kessler,
    gwoUnit.landMine,
    gwoUnit.laserDefenseTower,
    gwoUnit.singleLaserDefenseTower,
    gwoUnit.torpedoLauncher,
    gwoUnit.umbrella,
    gwoUnit.wall,
  ];
  var structuresDefencesBasicAmmo = [
    gwoUnit.anchorAmmoAG,
    gwoUnit.anchorAmmoAO,
    gwoUnit.galataAmmo,
    gwoUnit.kesslerAmmo,
    gwoUnit.landMineAmmo,
    gwoUnit.laserDefenseTowerAmmo,
    gwoUnit.singleLaserDefenseTowerAmmo,
    gwoUnit.torpedoLauncherLandAmmo,
    gwoUnit.torpedoLauncherWaterAmmo,
    gwoUnit.umbrellaAmmo,
    gwoUnit.umbrellaBeamAmmo,
  ];
  var structuresDefencesBasicWeapons = [
    gwoUnit.anchorWeaponAG,
    gwoUnit.anchorWeaponAO,
    gwoUnit.galataWeapon,
    gwoUnit.kesslerWeapon,
    gwoUnit.landMineWeapon,
    gwoUnit.laserDefenseTowerWeapon,
    gwoUnit.singleLaserDefenseTowerWeapon,
    gwoUnit.torpedoLauncherWeapon,
    gwoUnit.umbrellaBeam,
    gwoUnit.umbrellaWeapon,
  ];
  var structuresDefencesAdvanced = [
    gwoUnit.catapult,
    gwoUnit.flak,
    gwoUnit.laserDefenseTowerAdvanced,
    gwoUnit.torpedoLauncherAdvanced,
    gwoUnit.antiNukeLauncher,
  ];
  var structuresDefencesAdvancedAmmo = [
    gwoUnit.catapultAmmo,
    gwoUnit.catapultBeamAmmo,
    gwoUnit.flakAmmo,
    gwoUnit.laserDefenseTowerAdvancedAmmo,
    gwoUnit.torpedoLauncherAdvancedLandAmmo,
    gwoUnit.torpedoLauncherAdvancedWaterAmmo,
  ];
  var structuresDefencesAdvancedWeapons = [
    gwoUnit.catapultBeam,
    gwoUnit.catapultWeapon,
    gwoUnit.flakWeapon,
    gwoUnit.laserDefenseTowerAdvancedWeapon,
    gwoUnit.torpedoLauncherAdvancedWeapon,
  ];
  var structuresDefencesAmmo = structuresDefencesBasicAmmo.concat(
    structuresDefencesAdvancedAmmo
  );
  var structuresDefencesWeapons = structuresDefencesBasicWeapons.concat(
    structuresDefencesAdvancedWeapons
  );
  var structuresDefences = structuresDefencesBasic.concat(
    structuresDefencesAdvanced
  );
  var structuresEcoBasic = [
    gwoUnit.energyPlant,
    gwoUnit.geothermalPlant,
    gwoUnit.metalExtractor,
  ];
  var structuresEcoAdvanced = [
    gwoUnit.energyPlantAdvanced,
    gwoUnit.jig,
    gwoUnit.metalExtractorAdvanced,
  ];
  var structuresEcoStorage = [gwoUnit.energyStorage, gwoUnit.metalStorage];
  var structuresEco = structuresEcoBasic.concat(
    structuresEcoAdvanced,
    structuresEcoStorage
  );
  var structuresFactories = [
    gwoUnit.airFactory,
    gwoUnit.airFactoryAdvanced,
    gwoUnit.botFactory,
    gwoUnit.botFactoryAdvanced,
    gwoUnit.navalFactory,
    gwoUnit.navalFactoryAdvanced,
    gwoUnit.orbitalFactory,
    gwoUnit.orbitalLauncher,
    gwoUnit.unitCannon,
    gwoUnit.vehicleFactory,
    gwoUnit.vehicleFactoryAdvanced,
  ];
  var structuresIntelBasic = [gwoUnit.radar];
  var structuresIntelAdvanced = [
    gwoUnit.deepSpaceOrbitalRadar,
    gwoUnit.radarAdvanced,
    gwoUnit.radarJammingStation,
  ];
  var structuresIntel = structuresIntelBasic.concat(structuresIntelAdvanced);
  var structuresSuperWeapons = [
    gwoUnit.catalyst,
    gwoUnit.halley,
    gwoUnit.nukeLauncher,
  ];
  var structures = structuresFactories.concat(
    structuresDefences,
    structuresSuperWeapons,
    structuresIntel,
    structuresEco,
    structuresArtillery,
    gwoUnit.teleporter
  );

  var titans = [
    gwoUnit.ares,
    gwoUnit.atlas,
    gwoUnit.helios,
    gwoUnit.ragnarok,
    gwoUnit.zeus,
  ];
  var titansMobile = _.without(titans, gwoUnit.ragnarok);
  var titansAmmo = [
    gwoUnit.aresAmmo,
    gwoUnit.aresSecondaryAmmo,
    gwoUnit.atlasAmmo,
    gwoUnit.heliosAmmo,
    gwoUnit.zeusAmmo,
  ];
  var titansWeapons = [
    gwoUnit.aresSecondary,
    gwoUnit.aresWeapon,
    gwoUnit.atlasWeapon,
    gwoUnit.heliosWeapon,
    gwoUnit.zeusWeapon,
  ];

  var vehiclesBasicCombat = [
    gwoUnit.ant,
    gwoUnit.drifter,
    gwoUnit.inferno,
    gwoUnit.spinner,
    gwoUnit.stryker,
  ];
  var vehiclesBasicMobile = vehiclesBasicCombat.concat(
    gwoUnit.skitter,
    gwoUnit.vehicleFabber
  );
  var vehiclesBasicAmmo = [
    gwoUnit.antAmmo,
    gwoUnit.drifterAmmo,
    gwoUnit.infernoAmmo,
    gwoUnit.skitterAmmo,
    gwoUnit.spinnerAmmo,
    gwoUnit.strykerAmmo,
  ];
  var vehiclesBasicWeapons = [
    gwoUnit.antWeapon,
    gwoUnit.drifterWeapon,
    gwoUnit.infernoWeapon,
    gwoUnit.skitterWeapon,
    gwoUnit.spinnerWeapon,
    gwoUnit.strykerWeapon,
  ];
  var vehiclesAdvancedCombat = [
    gwoUnit.leveler,
    gwoUnit.manhattan,
    gwoUnit.sheller,
    gwoUnit.storm,
    gwoUnit.vanguard,
    gwoUnit.ward,
  ];
  var vehiclesAdvancedMobile = vehiclesAdvancedCombat.concat(
    gwoUnit.nyx,
    gwoUnit.vehicleFabberAdvanced
  );
  var vehiclesAdvancedAmmo = [
    gwoUnit.levelerAmmo,
    // The Manhattan borrows the Dox's ammo spec and does its real damage on
    // death, so that death spec is what vehicle damage cards must reach.
    gwoUnit.manhattanDeath,
    gwoUnit.shellerAmmo,
    gwoUnit.stormAmmo,
    gwoUnit.vanguardAmmo,
  ];
  var vehiclesAdvancedWeapons = [
    gwoUnit.levelerWeapon,
    gwoUnit.manhattanWeapon,
    gwoUnit.shellerWeapon,
    gwoUnit.stormWeapon,
    gwoUnit.vanguardWeapon,
    gwoUnit.wardWeapon,
  ];
  var vehiclesBasic = vehiclesBasicMobile.concat(gwoUnit.vehicleFactory);
  var vehiclesAdvanced = vehiclesAdvancedMobile.concat(
    gwoUnit.vehicleFactoryAdvanced
  );
  var vehiclesAmmo = vehiclesBasicAmmo.concat(vehiclesAdvancedAmmo);
  var vehiclesWeapons = vehiclesBasicWeapons.concat(vehiclesAdvancedWeapons);
  var vehiclesMobile = vehiclesBasicMobile.concat(vehiclesAdvancedMobile);
  var vehiclesCombat = vehiclesBasicCombat.concat(vehiclesAdvancedCombat);
  var vehicles = vehiclesBasic.concat(vehiclesAdvanced);

  var unitCannonMobile = [
    gwoUnit.ant,
    gwoUnit.dox,
    gwoUnit.drifter,
    gwoUnit.grenadier,
    gwoUnit.inferno,
    gwoUnit.nyx,
    gwoUnit.skitter,
    gwoUnit.spark,
    gwoUnit.spinner,
    gwoUnit.stinger,
    gwoUnit.stitch,
    gwoUnit.storm,
    gwoUnit.stryker,
  ];

  var fabbersBasic = [
    gwoUnit.airFabber,
    gwoUnit.botFabber,
    gwoUnit.navalFabber,
    gwoUnit.orbitalFabber,
    gwoUnit.vehicleFabber,
  ];
  var fabbersAdvanced = [
    gwoUnit.airFabberAdvanced,
    gwoUnit.botFabberAdvanced,
    gwoUnit.colonel,
    gwoUnit.navalFabberAdvanced,
    gwoUnit.vehicleFabberAdvanced,
  ];
  var fabbersCombatBasic = [gwoUnit.barnacle, gwoUnit.stitch];
  var fabbersCombatAdvanced = [gwoUnit.angel, gwoUnit.mend];
  var fabbersCombat = fabbersCombatBasic.concat(fabbersCombatAdvanced);
  // Replicate Technology's units join the top-level groups alone: a card that
  // unlocks a domain or tier group never grants them. See races.md, "Replicate".
  var replicate = gwoUnit.replicate;
  var fabbers = fabbersBasic.concat(
    fabbersAdvanced,
    fabbersCombat,
    replicate.grug
  );

  var landFactoriesBasic = [
    gwoUnit.airFactory,
    gwoUnit.botFactory,
    gwoUnit.vehicleFactory,
  ];
  var landFactoriesAdvanced = [
    gwoUnit.airFactoryAdvanced,
    gwoUnit.botFactoryAdvanced,
    gwoUnit.vehicleFactoryAdvanced,
  ];
  var factoriesBasic = [
    gwoUnit.airFactory,
    gwoUnit.botFactory,
    gwoUnit.navalFactory,
    gwoUnit.orbitalLauncher,
    gwoUnit.vehicleFactory,
  ];
  var factoriesAdvanced = [
    gwoUnit.airFactoryAdvanced,
    gwoUnit.botFactoryAdvanced,
    gwoUnit.navalFactoryAdvanced,
    gwoUnit.orbitalFactory,
    gwoUnit.vehicleFactoryAdvanced,
  ];
  var factories = factoriesBasic.concat(
    factoriesAdvanced,
    gwoUnit.antiNukeLauncher,
    gwoUnit.unitCannon,
    replicate.factory
  );

  // titansMobile, so a titan added there is picked up here automatically.
  var mobile = airMobile.concat(
    botsMobile,
    navalMobile,
    orbitalMobile,
    vehiclesMobile,
    titansMobile,
    replicate.grug
  );
  var immobile = structures.concat(gwoUnit.ragnarok);
  var mobileNoCluster = airMobileNoCluster.concat(
    botsMobileNoCluster,
    navalMobile,
    orbitalMobile,
    vehiclesMobile,
    titansMobile,
    replicate.grug
  );

  var energyIntel = structuresIntel.concat(
    gwoUnit.arkyd,
    gwoUnit.nyx,
    gwoUnit.radarSatelliteAdvanced
  );
  var energyUnits = [
    gwoUnit.artemis,
    gwoUnit.bumblebee,
    gwoUnit.commander,
    gwoUnit.holkins,
    gwoUnit.icarus,
    gwoUnit.pelter,
    gwoUnit.spark,
    gwoUnit.sxx,
    gwoUnit.wyrm,
    gwoUnit.zeus,
  ];
  var energyAll = energyIntel.concat(energyUnits);
  var energyWeapons = [
    gwoUnit.artemisWeapon,
    gwoUnit.bumblebeeWeapon,
    gwoUnit.commanderSecondary,
    gwoUnit.holkinsWeapon,
    gwoUnit.icarusWeapon,
    gwoUnit.pelterWeapon,
    gwoUnit.sparkWeapon,
    gwoUnit.sxxWeapon,
    gwoUnit.wyrmWeapon,
    gwoUnit.zeusWeapon,
  ];

  var teleporters = [gwoUnit.teleporter, gwoUnit.helios];

  // The mobile units' ammo: titansAmmo and titansWeapons already leave out the
  // immobile Ragnarok. weaponsMobile, further down, is its weapons counterpart.
  var ammoMobile = airAmmo.concat(
    botsAmmo,
    navalAmmo,
    orbitalAmmo,
    titansAmmo,
    vehiclesAmmo,
    replicate.grugAmmo,
    replicate.grugAaAmmo
  );

  // The main gun's ammo comes before the base it inherits from. See specs.md,
  // "A modded spec is flattened".
  var commanderAmmo = [
    gwoUnit.commanderAAAmmo,
    gwoUnit.commanderAmmoBullet,
    gwoUnit.commanderAmmoLaser,
    gwoUnit.commanderAmmo,
    gwoUnit.commanderSecondaryAmmo,
    gwoUnit.commanderTorpedoLandAmmo,
    gwoUnit.commanderTorpedoWaterAmmo,
  ];
  var commanderWeapons = [
    gwoUnit.commanderAA,
    gwoUnit.commanderSecondary,
    gwoUnit.commanderWeaponBullet,
    gwoUnit.commanderWeaponLaser,
    gwoUnit.commanderWeaponMissile,
  ];
  var commanderPrimaryWeapons = _.without(
    commanderWeapons,
    gwoUnit.commanderAA
  );

  // Armed only once their upgrade tech attaches a weapon, so they sit outside
  // the combat groups despite being in the domain rosters.
  var scoutAmmo = [gwoUnit.fireflyAmmo, gwoUnit.skitterAmmo];
  var scoutWeapons = [gwoUnit.fireflyWeapon, gwoUnit.skitterWeapon];

  // The silo payloads, the Ares stomp, and the Orca torpedo a card can lend out:
  // ammo no domain group claims.
  var unhomedAmmo = [
    gwoUnit.antiNukeLauncherAmmo,
    gwoUnit.aresStompAmmo,
    gwoUnit.nukeLauncherAmmo,
    gwoUnit.orcaTorpedoAmmo,
  ];
  var unhomedWeapons = [
    gwoUnit.antiNukeWeapon,
    gwoUnit.aresStomp,
    gwoUnit.nukeLauncherWeapon,
    gwoUnit.orcaTorpedo,
  ];

  // A death payload scales a self-destruct rather than a weapon, so no domain
  // group carries one - except the Manhattan's, which is its real damage.
  var deathPayloads = [
    gwoUnit.aresDeath,
    gwoUnit.atlasDeath,
    gwoUnit.commanderDeathAir,
    gwoUnit.commanderDeath,
    gwoUnit.heliosDeath,
    gwoUnit.jigDeath,
    gwoUnit.manhattanDeath,
    gwoUnit.ragnarokPbaoe,
    gwoUnit.wyrmDeath,
    gwoUnit.zeusDeath,
  ];

  // Every ammo in the game. uniq because the Manhattan's death nuke is also a
  // vehicle ammo, and addMods concatenates without deduplicating.
  var ammo = _.uniq(
    ammoMobile.concat(
      structuresDefencesAmmo,
      structuresArtilleryAmmo,
      commanderAmmo,
      unhomedAmmo,
      deathPayloads
    )
  );

  // Everything that detonates on death or on command, and takes the mines and
  // the Boom with it: what a kill-switch turns against its own side.
  var deathAmmo = [
    gwoUnit.wyrmDeath,
    gwoUnit.zeusDeath,
    gwoUnit.commanderDeath,
    gwoUnit.manhattanDeath,
    gwoUnit.atlasDeath,
    gwoUnit.aresDeath,
    gwoUnit.jigDeath,
    gwoUnit.kesslerAmmo,
    gwoUnit.landMineAmmo,
    gwoUnit.boomAmmo,
    gwoUnit.heliosDeath,
  ];

  var weaponsMobile = airWeapons.concat(
    botsWeapons,
    navalWeapons,
    orbitalWeapons,
    titansWeapons,
    vehiclesWeapons,
    replicate.grugWeapon,
    replicate.grugAaWeapon
  );
  var weapons = _.uniq(
    weaponsMobile.concat(
      structuresDefencesWeapons,
      structuresArtilleryWeapons,
      commanderWeapons,
      unhomedWeapons
    )
  );

  // What combatMobile carries: the mobile groups drop the defensive structures,
  // and these drop the titans and scouts too, then add the Commander's.
  var combatMobileAmmo = _.difference(ammoMobile, titansAmmo, scoutAmmo).concat(
    commanderAmmo
  );
  var combatMobileWeapons = _.difference(
    weaponsMobile,
    titansWeapons,
    scoutWeapons
  ).concat(commanderWeapons);

  // The Commander belongs to no domain roster, so mobile cannot reach it.
  var units = mobile.concat(immobile, gwoUnit.commander);
  var unitsNoCluster = mobileNoCluster.concat(immobile, gwoUnit.commander);

  var fabberBuildArms = [
    gwoUnit.airFabberAdvancedBuildArm,
    gwoUnit.airFabberBuildArm,
    gwoUnit.angelBuildArm,
    gwoUnit.barnacleBuildArm,
    gwoUnit.botFabberAdvancedBuildArm,
    gwoUnit.botFabberBuildArm,
    gwoUnit.colonelBuildArm,
    gwoUnit.commanderBuildArm,
    gwoUnit.mendBuildArm,
    gwoUnit.navalFabberAdvancedBuildArm,
    gwoUnit.navalFabberBuildArm,
    gwoUnit.orbitalFabberBuildArm,
    gwoUnit.stitchBuildArm,
    gwoUnit.vehicleFabberAdvancedBuildArm,
    gwoUnit.vehicleFabberBuildArm,
    replicate.grugToolBuildArm,
  ];

  // A factory here builds mobile units, so the missile launchers are out despite
  // their UNITTYPE_Factory flag - their arms only ever produce ammo.
  var factoryBuildArms = [
    gwoUnit.airFactoryAdvancedBuildArm,
    gwoUnit.airFactoryBuildArm,
    gwoUnit.botFactoryAdvancedBuildArm,
    gwoUnit.botFactoryBuildArm,
    gwoUnit.navalFactoryAdvancedBuildArm,
    gwoUnit.navalFactoryBuildArm,
    gwoUnit.orbitalFactoryBuildArm,
    gwoUnit.orbitalLauncherBuildArm,
    gwoUnit.unitCannonBuildArm,
    gwoUnit.vehicleFactoryAdvancedBuildArm,
    gwoUnit.vehicleFactoryBuildArm,
    replicate.factoryBuildArm,
  ];

  // units all T2 fabbers have access to immediately
  var starterUnitsAdvanced = structuresSuperWeapons.concat(
    gwoUnit.antiNukeLauncher,
    gwoUnit.energyPlantAdvanced,
    gwoUnit.metalExtractorAdvanced,
    gwoUnit.radarAdvanced,
    gwoUnit.radarJammingStation,
    gwoUnit.unitCannon
  );

  var airFactories = [gwoUnit.airFactory, gwoUnit.airFactoryAdvanced];
  var botFactories = [gwoUnit.botFactory, gwoUnit.botFactoryAdvanced];
  var navalFactories = [gwoUnit.navalFactory, gwoUnit.navalFactoryAdvanced];
  var orbitalFactories = [gwoUnit.orbitalLauncher, gwoUnit.orbitalFactory];
  var vehicleFactories = [
    gwoUnit.vehicleFactory,
    gwoUnit.vehicleFactoryAdvanced,
  ];
  // What the Nomad loadout can carry, teleport, or only drive, by footprint;
  // the orbital three fly instead.
  var nomadStructuresSmall = [
    gwoUnit.energyPlant,
    gwoUnit.energyStorage,
    gwoUnit.galata,
    gwoUnit.landMine,
    gwoUnit.laserDefenseTower,
    gwoUnit.lob,
    gwoUnit.metalStorage,
    gwoUnit.pelter,
    gwoUnit.radar,
    gwoUnit.singleLaserDefenseTower,
    gwoUnit.torpedoLauncher,
    gwoUnit.umbrella,
    gwoUnit.wall,
  ];
  var nomadStructuresMedium = [
    gwoUnit.catapult,
    gwoUnit.energyPlantAdvanced,
    gwoUnit.flak,
    gwoUnit.laserDefenseTowerAdvanced,
    gwoUnit.radarJammingStation,
    gwoUnit.torpedoLauncherAdvanced,
  ];
  var nomadStructuresLarge = [
    gwoUnit.anchor,
    gwoUnit.deepSpaceOrbitalRadar,
    gwoUnit.holkins,
    gwoUnit.jig,
    gwoUnit.kessler,
    gwoUnit.radarAdvanced,
  ];
  var nomadStructuresOrbital = [gwoUnit.anchor, gwoUnit.jig, gwoUnit.kessler];
  var nomadStructures = structuresDefences.concat(
    structuresIntel,
    structuresArtillery,
    structuresEcoStorage,
    gwoUnit.energyPlant,
    gwoUnit.energyPlantAdvanced,
    gwoUnit.jig
  );
  var combat = airCombat.concat(
    botsCombat,
    navalCombat,
    orbitalCombat,
    vehiclesCombat,
    structuresDefences,
    gwoUnit.commander,
    replicate.grug
  );
  var combatMobile = _.difference(combat, structuresDefences);

  return {
    air: air,
    airAdvanced: airAdvanced,
    airAdvancedCombat: airAdvancedCombat,
    airAdvancedMobile: airAdvancedMobile,
    airAmmo: airAmmo,
    airBasic: airBasic,
    airBasicCombat: airBasicCombat,
    airBasicMobile: airBasicMobile,
    airCombat: airCombat,
    airFactories: airFactories,
    airMobile: airMobile,
    airMobileNoCluster: airMobileNoCluster,
    airWeapons: airWeapons,
    ammo: ammo,
    ammoMobile: ammoMobile,
    artilleryMobile: artilleryMobile,
    botFactories: botFactories,
    bots: bots,
    botsAdvanced: botsAdvanced,
    botsAdvancedCombat: botsAdvancedCombat,
    botsAdvancedMobile: botsAdvancedMobile,
    botsAmmo: botsAmmo,
    botsBasic: botsBasic,
    botsBasicCombat: botsBasicCombat,
    botsBasicMobile: botsBasicMobile,
    botsCombat: botsCombat,
    botsMobile: botsMobile,
    botsMobileNoCluster: botsMobileNoCluster,
    botsWeapons: botsWeapons,
    combat: combat,
    combatMobile: combatMobile,
    combatMobileAmmo: combatMobileAmmo,
    combatMobileWeapons: combatMobileWeapons,
    commanderAmmo: commanderAmmo,
    commanderPrimaryWeapons: commanderPrimaryWeapons,
    commanderWeapons: commanderWeapons,
    deathAmmo: deathAmmo,
    energyAll: energyAll,
    energyIntel: energyIntel,
    energyUnits: energyUnits,
    energyWeapons: energyWeapons,
    fabberBuildArms: fabberBuildArms,
    fabbers: fabbers,
    fabbersAdvanced: fabbersAdvanced,
    fabbersBasic: fabbersBasic,
    fabbersCombat: fabbersCombat,
    fabbersCombatAdvanced: fabbersCombatAdvanced,
    fabbersCombatBasic: fabbersCombatBasic,
    factories: factories,
    factoriesAdvanced: factoriesAdvanced,
    factoriesBasic: factoriesBasic,
    factoryBuildArms: factoryBuildArms,
    immobile: immobile,
    landFactoriesAdvanced: landFactoriesAdvanced,
    landFactoriesBasic: landFactoriesBasic,
    mobile: mobile,
    mobileNoCluster: mobileNoCluster,
    naval: naval,
    navalAdvanced: navalAdvanced,
    navalAdvancedCombat: navalAdvancedCombat,
    navalAdvancedMobile: navalAdvancedMobile,
    navalAmmo: navalAmmo,
    navalBasic: navalBasic,
    navalBasicCombat: navalBasicCombat,
    navalBasicMobile: navalBasicMobile,
    navalCombat: navalCombat,
    navalFactories: navalFactories,
    navalMobile: navalMobile,
    navalWeapons: navalWeapons,
    nomadStructures: nomadStructures,
    nomadStructuresLarge: nomadStructuresLarge,
    nomadStructuresMedium: nomadStructuresMedium,
    nomadStructuresOrbital: nomadStructuresOrbital,
    nomadStructuresSmall: nomadStructuresSmall,
    orbital: orbital,
    orbitalAdvanced: orbitalAdvanced,
    orbitalAdvancedCombat: orbitalAdvancedCombat,
    orbitalAdvancedMobile: orbitalAdvancedMobile,
    orbitalAmmo: orbitalAmmo,
    orbitalBasic: orbitalBasic,
    orbitalBasicCombat: orbitalBasicCombat,
    orbitalBasicMobile: orbitalBasicMobile,
    orbitalCombat: orbitalCombat,
    orbitalFactories: orbitalFactories,
    orbitalMobile: orbitalMobile,
    orbitalWeapons: orbitalWeapons,
    starterUnitsAdvanced: starterUnitsAdvanced,
    structures: structures,
    structuresArtillery: structuresArtillery,
    structuresArtilleryAdvanced: structuresArtilleryAdvanced,
    structuresArtilleryAmmo: structuresArtilleryAmmo,
    structuresArtilleryBasic: structuresArtilleryBasic,
    structuresArtilleryWeapons: structuresArtilleryWeapons,
    structuresDefences: structuresDefences,
    structuresDefencesAdvanced: structuresDefencesAdvanced,
    structuresDefencesAmmo: structuresDefencesAmmo,
    structuresDefencesBasic: structuresDefencesBasic,
    structuresDefencesWeapons: structuresDefencesWeapons,
    structuresEco: structuresEco,
    structuresEcoAdvanced: structuresEcoAdvanced,
    structuresEcoBasic: structuresEcoBasic,
    structuresEcoStorage: structuresEcoStorage,
    structuresFactories: structuresFactories,
    structuresIntel: structuresIntel,
    structuresIntelAdvanced: structuresIntelAdvanced,
    structuresIntelBasic: structuresIntelBasic,
    structuresSuperWeapons: structuresSuperWeapons,
    teleporters: teleporters,
    titans: titans,
    titansAmmo: titansAmmo,
    titansMobile: titansMobile,
    titansWeapons: titansWeapons,
    unitCannonMobile: unitCannonMobile,
    units: units,
    unitsNoCluster: unitsNoCluster,
    vehicleAdvancedCombat: vehiclesAdvancedCombat,
    vehicleBasicCombat: vehiclesBasicCombat,
    vehicleFactories: vehicleFactories,
    vehicles: vehicles,
    vehiclesAdvanced: vehiclesAdvanced,
    vehiclesAdvancedCombat: vehiclesAdvancedCombat,
    vehiclesAdvancedMobile: vehiclesAdvancedMobile,
    vehiclesAmmo: vehiclesAmmo,
    vehiclesBasic: vehiclesBasic,
    vehiclesBasicCombat: vehiclesBasicCombat,
    vehiclesBasicMobile: vehiclesBasicMobile,
    vehiclesCombat: vehiclesCombat,
    vehiclesMobile: vehiclesMobile,
    vehiclesWeapons: vehiclesWeapons,
    weapons: weapons,
    weaponsMobile: weaponsMobile,
  };
});
