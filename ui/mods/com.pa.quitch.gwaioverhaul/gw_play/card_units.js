define([
  "coui://ui/mods/com.pa.quitch.gwaioverhaul/shared/units.js",
  "coui://ui/mods/com.pa.quitch.gwaioverhaul/shared/unit_groups.js",
  "coui://ui/mods/com.pa.quitch.gwaioverhaul/shared/replicate_build_lists.js",
], function (gwoUnit, gwoGroup, replicateBuilds) {
  var advancedBotFabbers = [
    gwoUnit.colonel,
    gwoUnit.mend,
    gwoUnit.botFabberAdvanced,
  ];
  var advancedBotsExcludingFabbers = _.difference(
    gwoGroup.botsAdvancedMobile,
    advancedBotFabbers
  );
  var advancedVehiclesExcludingFabber = _.without(
    gwoGroup.vehiclesAdvancedMobile,
    gwoUnit.vehicleFabberAdvanced
  );

  var cardUnits = {
    cards: [
      { id: "gwc_bld_efficiency_cdr", units: [gwoUnit.commander] },
      {
        // Owners of the fabber/factory build arms, less the Commander's, which is
        // gwc_bld_efficiency_cdr's. Not gwoGroup.factories - that has the
        // anti-nuke launcher, which builds nothing.
        id: "gwc_bld_efficiency_fabs",
        units: gwoGroup.fabbers.concat(
          gwoGroup.structuresFactories,
          gwoUnit.replicate.factory
        ),
      },
      { id: "gwc_combat_air", units: gwoGroup.airMobile },
      { id: "gwc_combat_bots", units: gwoGroup.botsMobile },
      { id: "gwc_combat_commander", units: [gwoUnit.commander] },
      { id: "gwc_combat_orbital", units: gwoGroup.orbitalMobile },
      { id: "gwc_combat_sea", units: gwoGroup.navalMobile },
      { id: "gwc_combat_structures", units: gwoGroup.structures },
      { id: "gwc_combat_vehicles", units: gwoGroup.vehiclesMobile },
      { id: "gwc_cost_air", units: gwoGroup.airMobile },
      {
        id: "gwc_cost_artillery",
        units: gwoGroup.structuresArtillery.concat(gwoGroup.artilleryMobile),
      },
      { id: "gwc_cost_bots", units: gwoGroup.botsMobile },
      { id: "gwc_cost_defenses", units: gwoGroup.structuresDefences },
      { id: "gwc_cost_economy", units: gwoGroup.structuresEco },
      {
        id: "gwc_cost_intel",
        units: gwoGroup.energyIntel.concat(
          gwoUnit.hermes,
          gwoUnit.skitter,
          gwoUnit.firefly,
          gwoUnit.stitch,
          gwoUnit.mend,
          gwoUnit.barnacle,
          gwoUnit.teleporter
        ),
      },
      { id: "gwc_cost_orbital", units: gwoGroup.orbitalMobile },
      { id: "gwc_cost_sea", units: gwoGroup.navalMobile },
      {
        // The silo's own cost is untouched, but the missile it fires is one of
        // the discounts, so its owner is affected.
        id: "gwc_cost_super_weapons",
        units: gwoGroup.structuresSuperWeapons,
      },
      { id: "gwc_cost_titans", units: gwoGroup.titans },
      { id: "gwc_cost_vehicles", units: gwoGroup.vehiclesMobile },
      {
        id: "gwc_damage_air",
        // Mirrors gwoGroup.airAmmo: the fabbers and Pelican in airMobile carry no
        // ammo, so the card cannot touch them.
        units: [
          gwoUnit.angel,
          gwoUnit.bumblebee,
          gwoUnit.firefly,
          gwoUnit.hornet,
          gwoUnit.horsefly,
          gwoUnit.hummingbird,
          gwoUnit.icarus,
          gwoUnit.kestrel,
          gwoUnit.phoenix,
          gwoUnit.wyrm,
        ],
      },
      { id: "gwc_damage_artillery", units: gwoGroup.structuresArtillery },
      {
        id: "gwc_damage_bots",
        units: [
          gwoUnit.bluehawk,
          gwoUnit.boom,
          gwoUnit.colonel,
          gwoUnit.dox,
          gwoUnit.gilE,
          gwoUnit.grenadier,
          gwoUnit.locusts,
          gwoUnit.slammer,
          gwoUnit.spark,
          gwoUnit.stinger,
        ],
      },
      { id: "gwc_damage_commander", units: [gwoUnit.commander] },
      {
        id: "gwc_damage_defenses",
        units: [
          gwoUnit.anchor,
          gwoUnit.catapult,
          gwoUnit.flak,
          gwoUnit.galata,
          gwoUnit.kessler,
          gwoUnit.landMine,
          gwoUnit.laserDefenseTower,
          gwoUnit.laserDefenseTowerAdvanced,
          gwoUnit.singleLaserDefenseTower,
          gwoUnit.torpedoLauncher,
          gwoUnit.torpedoLauncherAdvanced,
          gwoUnit.umbrella,
        ],
      },
      {
        id: "gwc_damage_orbital",
        units: gwoGroup.orbitalCombat,
      },
      {
        id: "gwc_damage_sea",
        units: [
          gwoUnit.barracuda,
          gwoUnit.kaiju,
          gwoUnit.kraken,
          gwoUnit.leviathan,
          gwoUnit.narwhal,
          gwoUnit.orca,
          gwoUnit.piranha,
          gwoUnit.squall,
          gwoUnit.stingray,
          gwoUnit.typhoon,
        ],
      },
      {
        id: "gwc_damage_vehicles",
        units: [
          gwoUnit.ant,
          gwoUnit.drifter,
          gwoUnit.inferno,
          gwoUnit.leveler,
          gwoUnit.manhattan,
          gwoUnit.sheller,
          gwoUnit.skitter,
          gwoUnit.spinner,
          gwoUnit.storm,
          gwoUnit.stryker,
          gwoUnit.vanguard,
        ],
      },
      {
        id: "gwc_enable_air_all",
        units: gwoGroup.starterUnitsAdvanced.concat(gwoGroup.air),
      },
      { id: "gwc_enable_air_t1", units: gwoGroup.airBasic },
      {
        id: "gwc_enable_air_t2", // not used
        units: gwoGroup.airAdvanced,
      },
      { id: "gwc_enable_artillery", units: gwoGroup.structuresArtillery },
      {
        id: "gwc_enable_bots_all",
        units: gwoGroup.starterUnitsAdvanced.concat(gwoGroup.bots),
      },
      { id: "gwc_enable_bots_t1", units: gwoGroup.botsBasic },
      {
        id: "gwc_enable_bots_t2", // not used
        units: gwoGroup.botsAdvanced,
      },
      {
        id: "gwc_enable_defenses_t2",
        units: gwoGroup.structuresDefencesAdvanced,
      },
      {
        id: "gwc_enable_orbital_all",
        units: gwoGroup.orbitalAdvanced, // basic starts unlocked
      },
      {
        id: "gwc_enable_orbital_t1", // not used
        units: gwoGroup.orbitalBasic,
      },
      {
        id: "gwc_enable_orbital_t2", // not used
        units: gwoGroup.orbitalAdvanced,
      },
      {
        id: "gwc_enable_sea_all",
        units: gwoGroup.starterUnitsAdvanced.concat(gwoGroup.navalAdvanced), // basic starts unlocked
      },
      {
        id: "gwc_enable_sea_t1", // not used
        units: gwoGroup.navalBasic,
      },
      {
        id: "gwc_enable_sea_t2", // not used
        units: gwoGroup.navalAdvanced,
      },
      {
        id: "gwc_enable_super_weapons", // not used
        units: gwoGroup.structuresSuperWeapons,
      },
      { id: "gwc_enable_titans", units: gwoGroup.titans },
      {
        id: "gwc_enable_vehicles_all",
        units: gwoGroup.starterUnitsAdvanced.concat(gwoGroup.vehicles),
      },
      { id: "gwc_enable_vehicles_t1", units: gwoGroup.vehiclesBasic },
      {
        id: "gwc_enable_vehicles_t2", // not used
        units: gwoGroup.vehiclesAdvanced,
      },
      {
        id: "gwc_energy_efficiency_all",
        units: gwoGroup.energyAll.concat(gwoGroup.teleporters),
      },
      {
        id: "gwc_energy_efficiency_intel",
        units: gwoGroup.energyIntel,
      },
      { id: "gwc_energy_efficiency_weapons", units: gwoGroup.energyUnits },
      { id: "gwc_health_air", units: gwoGroup.airMobile },
      { id: "gwc_health_bots", units: gwoGroup.botsMobile },
      { id: "gwc_health_commander", units: [gwoUnit.commander] },
      { id: "gwc_health_orbital", units: gwoGroup.orbitalMobile },
      { id: "gwc_health_sea", units: gwoGroup.navalMobile },
      { id: "gwc_health_structures", units: gwoGroup.structures },
      { id: "gwc_health_vehicles", units: gwoGroup.vehiclesMobile },
      { id: "gwc_speed_air", units: gwoGroup.airMobile },
      { id: "gwc_speed_bots", units: gwoGroup.botsMobile },
      { id: "gwc_speed_commander", units: [gwoUnit.commander] },
      { id: "gwc_speed_orbital", units: gwoGroup.orbitalMobile },
      { id: "gwc_speed_sea", units: gwoGroup.navalMobile },
      { id: "gwc_speed_vehicles", units: gwoGroup.vehiclesMobile },
      {
        id: "gwc_storage_1",
        units: gwoGroup.structuresEcoStorage.concat(gwoUnit.commander),
      },
      {
        id: "gwc_storage_and_buff",
        units: gwoGroup.structuresEco,
      },
      { id: "gwaio_upgrade_wyrm", units: [gwoUnit.wyrm, gwoUnit.squall] },
      {
        // Every fabber build arm gains Commander reclaim, the Commander's own
        // included.
        id: "gwaio_upgrade_ubercannon_structure",
        units: gwoGroup.fabbers.concat(gwoUnit.commander),
      },
      { id: "gwaio_upgrade_omega", units: [gwoUnit.omega] },
      { id: "gwaio_upgrade_lob", units: [gwoUnit.lob] },
      { id: "gwaio_upgrade_dox", units: [gwoUnit.dox] },
      { id: "gwaio_upgrade_gile", units: [gwoUnit.gilE] },
      { id: "gwaio_upgrade_kaiju", units: [gwoUnit.kaiju] },
      { id: "gwaio_upgrade_skitter", units: [gwoUnit.skitter] },
      { id: "gwaio_upgrade_leveler", units: [gwoUnit.leveler] },
      { id: "gwaio_upgrade_nukes", units: [gwoUnit.nukeLauncher] },
      { id: "gwaio_upgrade_firefly", units: [gwoUnit.firefly] },
      { id: "gwaio_upgrade_hummingbird", units: [gwoUnit.hummingbird] },
      { id: "gwaio_upgrade_angel", units: [gwoUnit.angel] },
      { id: "gwaio_upgrade_narwhal", units: [gwoUnit.narwhal] },
      { id: "gwaio_upgrade_teleporter", units: [gwoUnit.teleporter] },
      {
        id: "gwaio_upgrade_singlelaserdefensetower",
        units: [gwoUnit.singleLaserDefenseTower],
      },
      { id: "gwaio_upgrade_astraeus", units: [gwoUnit.astraeus] },
      { id: "gwaio_upgrade_sxx", units: [gwoUnit.sxx] },
      { id: "gwaio_upgrade_jig", units: [gwoUnit.jig] },
      { id: "gwaio_upgrade_energystorage", units: [gwoUnit.energyStorage] },
      { id: "gwaio_upgrade_metalstorage", units: [gwoUnit.metalStorage] },
      { id: "gwaio_upgrade_icarus", units: [gwoUnit.icarus] },
      { id: "gwaio_upgrade_phoenix", units: [gwoUnit.phoenix] },
      { id: "gwaio_upgrade_leviathan", units: [gwoUnit.leviathan] },
      { id: "gwaio_upgrade_orca", units: [gwoUnit.orca] },
      { id: "gwaio_upgrade_piranha", units: [gwoUnit.piranha] },
      { id: "gwaio_upgrade_horsefly", units: [gwoUnit.horsefly] },
      { id: "gwaio_upgrade_hornet", units: [gwoUnit.hornet] },
      { id: "gwaio_upgrade_pelican", units: [gwoUnit.pelican] },
      {
        id: "gwaio_upgrade_grenadier",
        units: [gwoUnit.grenadier, gwoUnit.landMine],
      },
      // Enables Lobs and reloads them with the player's own Booms, so it is
      // dealt only to a player who has Booms.
      { id: "gwaio_upgrade_boom", units: [gwoUnit.lob, gwoUnit.boom] },
      { id: "gwaio_upgrade_holkins", units: [gwoUnit.holkins] },
      { id: "gwaio_upgrade_manhattan", units: [gwoUnit.manhattan] },
      { id: "gwaio_upgrade_colonel", units: [gwoUnit.colonel] },
      { id: "gwaio_upgrade_vanguard", units: [gwoUnit.vanguard] },
      { id: "gwaio_upgrade_torpedolauncher", units: [gwoUnit.torpedoLauncher] },
      {
        id: "gwaio_upgrade_advancedtorpedolauncher",
        units: [gwoUnit.torpedoLauncherAdvanced],
      },
      { id: "gwaio_upgrade_catalyst", units: [gwoUnit.catalyst] },
      { id: "gwaio_upgrade_halley", units: [gwoUnit.halley] },
      { id: "gwaio_upgrade_ragnarok", units: [gwoUnit.ragnarok] },
      { id: "gwaio_upgrade_radar", units: [gwoUnit.radar] },
      {
        id: "gwaio_upgrade_radarjammer",
        units: [gwoUnit.radarJammingStation],
      },
      { id: "gwaio_upgrade_advancedradar", units: [gwoUnit.radarAdvanced] },
      {
        id: "gwaio_upgrade_laserdefensetower",
        units: [gwoUnit.laserDefenseTower],
      },
      { id: "gwaio_upgrade_antinuke", units: [gwoUnit.antiNukeLauncher] },
      { id: "gwaio_upgrade_squall", units: [gwoUnit.squall] },
      { id: "gwaio_upgrade_typhoon", units: [gwoUnit.typhoon] },
      { id: "gwaio_upgrade_inferno", units: [gwoUnit.inferno] },
      {
        id: "gwaio_upgrade_sheller",
        units: [gwoUnit.sheller, gwoUnit.landMine],
      },
      {
        id: "gwaio_upgrade_bumblebee",
        units: [gwoUnit.bumblebee, gwoUnit.landMine],
      },
      { id: "gwaio_upgrade_kestrel", units: [gwoUnit.kestrel] },
      { id: "gwaio_upgrade_spark", units: [gwoUnit.spark] },
      { id: "gwaio_upgrade_stinger", units: [gwoUnit.stinger] },
      { id: "gwaio_upgrade_bluehawk", units: [gwoUnit.bluehawk] },
      { id: "gwaio_upgrade_locusts", units: [gwoUnit.locusts] },
      { id: "gwaio_upgrade_slammer", units: [gwoUnit.slammer] },
      { id: "gwaio_upgrade_ant", units: [gwoUnit.ant] },
      { id: "gwaio_upgrade_spinner", units: [gwoUnit.spinner] },
      { id: "gwaio_upgrade_storm", units: [gwoUnit.storm] },
      { id: "gwaio_upgrade_drifter", units: [gwoUnit.drifter] },
      { id: "gwaio_upgrade_stryker", units: [gwoUnit.stryker] },
      { id: "gwaio_upgrade_barracuda", units: [gwoUnit.barracuda] },
      { id: "gwaio_upgrade_stingray", units: [gwoUnit.stingray] },
      { id: "gwaio_upgrade_kraken", units: [gwoUnit.kraken] },
      {
        id: "gwaio_upgrade_advancedlaserdefensetower",
        units: [gwoUnit.laserDefenseTowerAdvanced],
      },
      { id: "gwaio_upgrade_catapult", units: [gwoUnit.catapult] },
      {
        id: "gwaio_upgrade_airfactory",
        units: gwoGroup.airAdvancedCombat.concat(gwoUnit.airFactory),
      },
      {
        id: "gwaio_upgrade_botfactory",
        units: advancedBotsExcludingFabbers.concat(gwoUnit.botFactory),
      },
      {
        id: "gwaio_upgrade_navalfactory",
        units: gwoGroup.navalAdvancedCombat.concat(gwoUnit.navalFactory),
      },
      {
        id: "gwaio_upgrade_orbitallauncher",
        units: gwoGroup.orbitalAdvancedMobile.concat(gwoUnit.orbitalLauncher),
      },
      { id: "gwaio_upgrade_unitcannon", units: [gwoUnit.unitCannon] },
      {
        id: "gwaio_upgrade_vehiclefactory",
        units: advancedVehiclesExcludingFabber.concat(gwoUnit.vehicleFactory),
      },
      { id: "gwaio_upgrade_hermes", units: [gwoUnit.hermes] },
      {
        id: "gwaio_upgrade_advancedradarsatellite",
        units: [gwoUnit.radarSatelliteAdvanced],
      },
      { id: "gwaio_upgrade_umbrella", units: [gwoUnit.umbrella] },
      { id: "gwaio_upgrade_galata", units: [gwoUnit.galata] },
      { id: "gwaio_upgrade_flak", units: [gwoUnit.flak] },
      { id: "gwaio_upgrade_pelter", units: [gwoUnit.pelter] },
      { id: "gwaio_upgrade_arkyd", units: [gwoUnit.arkyd] },
      { id: "gwaio_upgrade_stitch", units: [gwoUnit.stitch] },
      { id: "gwaio_upgrade_mend", units: [gwoUnit.mend] },
      { id: "gwaio_upgrade_barnacle", units: [gwoUnit.barnacle] },
      { id: "gwaio_upgrade_mine", units: [gwoUnit.landMine] },
      { id: "gwaio_upgrade_wall", units: [gwoUnit.wall] },
      { id: "gwaio_upgrade_zeus", units: [gwoUnit.zeus] },
      { id: "gwaio_upgrade_atlas", units: [gwoUnit.atlas] },
      { id: "gwaio_upgrade_helios", units: [gwoUnit.helios] },
      { id: "gwaio_upgrade_ares", units: [gwoUnit.ares] },
      { id: "gwaio_upgrade_solararray", units: [gwoUnit.solarArray] },
      {
        id: "gwaio_upgrade_fabricationbot",
        units: gwoGroup.starterUnitsAdvanced.concat(gwoUnit.botFabber),
      },
      {
        id: "gwaio_upgrade_fabricationvehicle",
        units: gwoGroup.starterUnitsAdvanced.concat(gwoUnit.vehicleFabber),
      },
      {
        id: "gwaio_upgrade_fabricationaircraft",
        units: gwoGroup.starterUnitsAdvanced.concat(gwoUnit.airFabber),
      },
      {
        id: "gwaio_upgrade_fabricationship",
        units: gwoGroup.starterUnitsAdvanced.concat(gwoUnit.navalFabber),
      },
      {
        id: "gwaio_upgrade_advancedfabricationaircraft",
        units: [gwoUnit.airFabberAdvanced],
      },
      {
        id: "gwaio_upgrade_advancedfabricationbot",
        units: [gwoUnit.botFabberAdvanced],
      },
      {
        id: "gwaio_upgrade_advancedfabricationvehicle",
        units: [gwoUnit.vehicleFabberAdvanced],
      },
      {
        id: "gwaio_upgrade_advancedfabricationship",
        units: [gwoUnit.navalFabberAdvanced],
      },
      {
        id: "gwaio_upgrade_orbitalfabricationbot",
        units: [gwoUnit.orbitalFabber],
      },
      { id: "gwaio_upgrade_artemis", units: [gwoUnit.artemis] },
      { id: "gwaio_upgrade_avenger", units: [gwoUnit.avenger] },
      { id: "gwaio_upgrade_anchor", units: [gwoUnit.anchor] },
      { id: "gwaio_upgrade_energyplant", units: [gwoUnit.energyPlant] },
      { id: "gwaio_upgrade_metalextractor", units: [gwoUnit.metalExtractor] },
      {
        id: "gwaio_upgrade_advancedmetalextractor",
        units: [gwoUnit.metalExtractorAdvanced],
      },
      {
        id: "gwaio_upgrade_advancedenergyplant",
        units: [gwoUnit.energyPlantAdvanced],
      },
      {
        id: "gwaio_upgrade_geothermalplant",
        units: [gwoUnit.geothermalPlant],
      },
      // The factory loses health, but the units it builds get cheaper, so they
      // are affected as well.
      {
        id: "gwaio_upgrade_advancedairfactory",
        units: gwoGroup.airAdvancedMobile.concat(gwoUnit.airFactoryAdvanced),
      },
      {
        id: "gwaio_upgrade_advancedbotfactory",
        units: gwoGroup.botsAdvancedMobile.concat(gwoUnit.botFactoryAdvanced),
      },
      {
        id: "gwaio_upgrade_advancednavalfactory",
        units: gwoGroup.navalAdvancedMobile.concat(
          gwoUnit.navalFactoryAdvanced
        ),
      },
      {
        id: "gwaio_upgrade_advancedvehiclefactory",
        units: gwoGroup.vehiclesAdvancedMobile.concat(
          gwoUnit.vehicleFactoryAdvanced
        ),
      },
      {
        id: "gwaio_upgrade_orbitalfactory",
        units: gwoGroup.orbitalAdvancedMobile.concat(gwoUnit.orbitalFactory),
      },
      {
        // The Deepspace Radar is a TITANS stub only this card brings back.
        id: "gwaio_enable_planetaryradar",
        units: [gwoUnit.deepSpaceOrbitalRadar],
        races: ["mla"],
      },
      {
        id: "gwaio_upgrade_planetaryradar",
        units: [gwoUnit.deepSpaceOrbitalRadar],
      },
      { id: "gwaio_health_titans", units: gwoGroup.titans },
      // gwoGroup.titansAmmo carries no Ragnarok entry, so the buff misses it.
      { id: "gwaio_damage_titans", units: gwoGroup.titansMobile },
      // Ragnarok is immobile, so the engine buff cannot reach it.
      { id: "gwaio_speed_titans", units: gwoGroup.titansMobile },
      { id: "gwaio_combat_titans", units: gwoGroup.titans },
      { id: "gwaio_cooldown_vehicles", units: gwoGroup.vehicleFactories },
      { id: "gwaio_cooldown_bots", units: gwoGroup.botFactories },
      { id: "gwaio_cooldown_air", units: gwoGroup.airFactories },
      { id: "gwaio_cooldown_sea", units: gwoGroup.navalFactories },
      // The Orbital Launcher has no factory_cooldown_time to halve.
      { id: "gwaio_cooldown_orbital", units: [gwoUnit.orbitalFactory] },
      { id: "gwaio_speed_structure", units: gwoGroup.nomadStructures },
      {
        id: "gwaio_enable_factories_t1_all",
        units: gwoGroup.airBasic.concat(
          gwoGroup.botsBasic,
          gwoGroup.vehiclesBasic
        ),
      },
      {
        id: "gwaio_upgrade_nyx",
        units: [gwoUnit.nyx],
      },
      {
        id: "gwaio_upgrade_ward",
        units: [gwoUnit.ward],
      },
      {
        id: "gwaio_upgrade_kessler",
        units: [gwoUnit.kessler],
      },
      {
        id: "gwaio_protocol_precision",
        units: gwoGroup.combatMobile,
      },
      {
        id: "gwaio_protocol_wrath",
        units: gwoGroup.combatMobile,
      },
      {
        id: "gwaio_protocol_fortitude",
        units: gwoGroup.combat,
      },
      {
        id: "gwaio_protocol_agility",
        units: gwoGroup.combat,
      },
      {
        id: "gwaio_protocol_disposability",
        units: gwoGroup.structures,
      },
      {
        // Units already carrying a death weapon get theirs made friendly-fire
        // capable rather than replaced, so every unit is affected either way.
        // Unit scoped, so it cannot be translated to a race's units.
        id: "gwaio_protocol_killswitch",
        units: gwoGroup.units,
        races: ["mla"],
      },
      {
        id: "gwaio_protocol_blindness",
        units: gwoGroup.units,
      },
      { id: "gwaio_replicate_protocol", units: gwoGroup.mobile },
      {
        // Hand-picked build lists: MLA's, and one for each race listed.
        id: "gwaio_replicate_fabbers",
        units: replicateBuilds.fabbers,
        races: replicateBuilds.FABBER_RACES,
      },
      {
        // Its Grug builds the player's own structures, marked by a spare unit
        // type: MLA's, or a hand-picked list for each race listed.
        id: "gwaio_replicate_tech",
        units: replicateBuilds.UNITS.concat(replicateBuilds.STRUCTURES),
        races: replicateBuilds.TECH_RACES,
      },
    ],
  };

  // model.gwoCardsToUnits is shared: card mods push their own entries, and
  // cards.js and card_tooltips.js each load this list. Only ids not already
  // there are added, so neither load duplicates the other or a mod's entry.
  cardUnits.mergeInto = function () {
    // global for modder compatibility - New-GW-Cards pushes here
    model.gwoCardsToUnits = _.isArray(model.gwoCardsToUnits)
      ? model.gwoCardsToUnits
      : [];
    var target = model.gwoCardsToUnits;
    _.forEach(cardUnits.cards, function (entry) {
      if (!_.some(target, { id: entry.id })) {
        target.push(entry);
      }
    });
    return target;
  };

  return cardUnits;
});
