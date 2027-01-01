// The keys are a published API - third-party cards written from the
// New-GW-Cards template name them directly, so renaming one breaks those cards
// silently. The paths are not: re-point them freely when the base game moves a
// file. Each race and add-on table sits under its own key, less the stock
// files its units share. See tech-cards.md.
define([
  "coui://ui/mods/com.pa.quitch.gwaioverhaul/race/legion.js",
  "coui://ui/mods/com.pa.quitch.gwaioverhaul/race/bugs.js",
  "coui://ui/mods/com.pa.quitch.gwaioverhaul/race/exiles.js",
  "coui://ui/mods/com.pa.quitch.gwaioverhaul/race/replicate.js",
  "coui://ui/mods/com.pa.quitch.gwaioverhaul/addon/second_wave.js",
  "coui://ui/mods/com.pa.quitch.gwaioverhaul/addon/section17.js",
  "coui://ui/mods/com.pa.quitch.gwaioverhaul/addon/osmech.js",
], function (legion, bugs, exiles, replicate, secondWave, section17, osmech) {
  var units = {
    airFabber: "/pa/units/air/fabrication_aircraft/fabrication_aircraft.json",
    airFabberAdvanced:
      "/pa/units/air/fabrication_aircraft_adv/fabrication_aircraft_adv.json",
    airFabberAdvancedBuildArm:
      "/pa/units/air/fabrication_aircraft_adv/fabrication_aircraft_adv_build_arm.json",
    airFabberBuildArm:
      "/pa/units/air/fabrication_aircraft/fabrication_aircraft_build_arm.json",
    airFactory: "/pa/units/air/air_factory/air_factory.json",
    airFactoryAdvanced: "/pa/units/air/air_factory_adv/air_factory_adv.json",
    airFactoryAdvancedBuildArm:
      "/pa/units/air/air_factory_adv/air_factory_adv_build_arm.json",
    airFactoryBuildArm: "/pa/units/air/air_factory/air_factory_build_arm.json",
    anchor: "/pa/units/orbital/defense_satellite/defense_satellite.json",
    anchorAmmoAG:
      "/pa/units/orbital/defense_satellite/defense_satellite_ammo_ground.json",
    anchorAmmoAO:
      "/pa/units/orbital/defense_satellite/defense_satellite_ammo_orbital.json",
    anchorWeaponAG:
      "/pa/units/orbital/defense_satellite/defense_satellite_tool_ground.json",
    anchorWeaponAO:
      "/pa/units/orbital/defense_satellite/defense_satellite_tool_orbital.json",
    angel: "/pa/units/air/support_platform/support_platform.json",
    angelAmmo:
      "/pa/units/air/support_platform/support_platform_interception_ammo.json",
    angelBeam:
      "/pa/units/air/support_platform/support_platform_tool_interception.json",
    angelBuildArm:
      "/pa/units/air/support_platform/support_platform_build_arm.json",
    ant: "/pa/units/land/tank_light_laser/tank_light_laser.json",
    antAmmo: "/pa/units/land/tank_light_laser/tank_light_laser_ammo.json",
    antiNukeLauncher:
      "/pa/units/land/anti_nuke_launcher/anti_nuke_launcher.json",
    antiNukeLauncherAmmo:
      "/pa/units/land/anti_nuke_launcher/anti_nuke_launcher_ammo.json",
    antiNukeLauncherBuildArm:
      "/pa/units/land/anti_nuke_launcher/anti_nuke_launcher_build_arm.json",
    antiNukeWeapon:
      "/pa/units/land/anti_nuke_launcher/anti_nuke_launcher_tool_weapon.json",
    antWeapon:
      "/pa/units/land/tank_light_laser/tank_light_laser_tool_weapon.json",
    ares: "/pa/units/land/titan_vehicle/titan_vehicle.json",
    aresAmmo: "/pa/units/land/titan_vehicle/titan_vehicle_ammo_main.json",
    aresDeath: "/pa/units/land/titan_vehicle/titan_vehicle_ammo_death.json",
    aresSecondary:
      "/pa/units/land/titan_vehicle/titan_vehicle_tool_weapon_side.json",
    aresSecondaryAmmo:
      "/pa/units/land/titan_vehicle/titan_vehicle_ammo_side.json",
    aresStomp:
      "/pa/units/land/titan_vehicle/titan_vehicle_tool_weapon_stomp.json",
    aresStompAmmo: "/pa/units/land/titan_vehicle/titan_vehicle_ammo_stomp.json",
    aresWeapon:
      "/pa/units/land/titan_vehicle/titan_vehicle_tool_weapon_main.json",
    arkyd: "/pa/units/orbital/radar_satellite/radar_satellite.json",
    artemis: "/pa/units/orbital/orbital_railgun/orbital_railgun.json",
    artemisAmmo: "/pa/units/orbital/orbital_railgun/orbital_railgun_ammo.json",
    artemisWeapon:
      "/pa/units/orbital/orbital_railgun/orbital_railgun_tool_weapon.json",
    astraeus: "/pa/units/orbital/orbital_lander/orbital_lander.json",
    atlas: "/pa/units/land/titan_bot/titan_bot.json",
    atlasAmmo: "/pa/units/land/titan_bot/titan_bot_ammo_stomp.json",
    atlasDeath: "/pa/units/land/titan_bot/titan_bot_ammo_death.json",
    atlasWeapon: "/pa/units/land/titan_bot/titan_bot_tool_weapon_stomp.json",
    avenger: "/pa/units/orbital/orbital_fighter/orbital_fighter.json",
    avengerAmmo: "/pa/units/orbital/orbital_fighter/orbital_fighter_ammo.json",
    avengerWeapon:
      "/pa/units/orbital/orbital_fighter/orbital_fighter_tool_weapon.json",
    barnacle: "/pa/units/sea/fabrication_barge/fabrication_barge.json",
    barnacleBuildArm:
      "/pa/units/sea/fabrication_barge/fabrication_barge_build_arm.json",
    barnacleCaptureArm:
      "/pa/units/sea/fabrication_barge/fabrication_barge_tool_capture.json",
    barracuda: "/pa/units/sea/attack_sub/attack_sub.json",
    barracudaAmmo: "/pa/units/sea/attack_sub/attack_sub_ammo.json",
    barracudaWeapon: "/pa/units/sea/attack_sub/attack_sub_tool_weapon.json",
    baseOrbital: "/pa/units/orbital/base_orbital/base_orbital.json",
    bluehawk: "/pa/units/land/bot_tactical_missile/bot_tactical_missile.json",
    bluehawkAmmo:
      "/pa/units/land/bot_tactical_missile/bot_tactical_missile_ammo.json",
    bluehawkAmmoOrbital:
      "/pa/units/land/bot_tactical_missile/bot_tactical_missile_ammo_orbital.json",
    bluehawkBeam:
      "/pa/units/land/bot_tactical_missile/bot_tactical_missile_tool_antidrop.json",
    bluehawkBeamAmmo:
      "/pa/units/land/bot_tactical_missile/bot_tactical_missile_antidrop_ammo.json",
    bluehawkWeapon:
      "/pa/units/land/bot_tactical_missile/bot_tactical_missile_tool_weapon.json",
    bluehawkWeaponOrbital:
      "/pa/units/land/bot_tactical_missile/bot_tactical_missile_tool_orbital.json",
    boom: "/pa/units/land/bot_bomb/bot_bomb.json",
    boomAmmo: "/pa/units/land/bot_bomb/bot_bomb_ammo.json",
    boomWeapon: "/pa/units/land/bot_bomb/bot_bomb_tool_weapon.json",
    botFabber: "/pa/units/land/fabrication_bot/fabrication_bot.json",
    botFabberAdvanced:
      "/pa/units/land/fabrication_bot_adv/fabrication_bot_adv.json",
    botFabberAdvancedBuildArm:
      "/pa/units/land/fabrication_bot_adv/fabrication_bot_adv_build_arm.json",
    botFabberBuildArm:
      "/pa/units/land/fabrication_bot/fabrication_bot_build_arm.json",
    botFactory: "/pa/units/land/bot_factory/bot_factory.json",
    botFactoryAdvanced: "/pa/units/land/bot_factory_adv/bot_factory_adv.json",
    botFactoryAdvancedBuildArm:
      "/pa/units/land/bot_factory_adv/bot_factory_adv_build_arm.json",
    botFactoryBuildArm: "/pa/units/land/bot_factory/bot_factory_build_arm.json",
    bumblebee: "/pa/units/air/bomber/bomber.json",
    bumblebeeAmmo: "/pa/units/air/bomber/bomber_ammo.json",
    bumblebeeWeapon: "/pa/units/air/bomber/bomber_tool_weapon.json",
    catalyst: "/pa/units/land/control_module/control_module.json",
    catapult:
      "/pa/units/land/tactical_missile_launcher/tactical_missile_launcher.json",
    catapultAmmo:
      "/pa/units/land/tactical_missile_launcher/tactical_missile_launcher_ammo.json",
    catapultBeam:
      "/pa/units/land/tactical_missile_launcher/tactical_missile_tool_antidrop.json",
    catapultBeamAmmo:
      "/pa/units/land/tactical_missile_launcher/tactical_missile_antidrop_ammo.json",
    catapultWeapon:
      "/pa/units/land/tactical_missile_launcher/tactical_missile_launcher_tool_weapon.json",
    // No file of its own: gwaio_start_ceo clones the Colonel onto this id before
    // Cluster's setup strips the tags that let one be built.
    clusterCeoColonel:
      "/pa/units/land/bot_support_commander/bot_support_commander_ceo.json",
    colonel: "/pa/units/land/bot_support_commander/bot_support_commander.json",
    colonelAmmo:
      "/pa/units/land/bot_support_commander/bot_support_commander_ammo.json",
    colonelBuildArm:
      "/pa/units/land/bot_support_commander/bot_support_commander_tool_build_arm.json",
    colonelCaptureArm:
      "/pa/units/land/bot_support_commander/bot_support_commander_tool_capture.json",
    colonelWeapon:
      "/pa/units/land/bot_support_commander/bot_support_commander_tool_weapon.json",
    commander: "/pa/units/commanders/base_commander/base_commander.json",
    commanderAA:
      "/pa/units/commanders/base_commander/base_commander_tool_aa_weapon.json",
    commanderAAAmmo:
      "/pa/units/commanders/base_commander/base_commander_aa_ammo.json",
    commanderAmmo:
      "/pa/units/commanders/base_commander/base_commander_ammo.json",
    // What the three primaries fire under TITANS: the missile weapon fires the
    // laser's ammo, and base_commander_ammo_missile.json is fired by nothing.
    commanderAmmoBullet:
      "/pa/units/commanders/base_commander/base_commander_ammo_bullet.json",
    commanderAmmoLaser:
      "/pa/units/commanders/base_commander/base_commander_ammo_laser.json",
    commanderBuildArm: "/pa/tools/commander_build_arm/commander_build_arm.json",
    commanderCaptureArm:
      "/pa/units/commanders/base_commander/base_commander_tool_capture.json",
    commanderDeath: "/pa/ammo/nuke_pbaoe/nuke_pbaoe.json",
    commanderDeathAir: "/pa/ammo/nuke_pbaoe/nuke_pbaoe_air.json",
    commanderSecondary: "/pa/tools/uber_cannon/uber_cannon.json",
    commanderSecondaryAmmo: "/pa/ammo/cannon_uber/cannon_uber.json",
    commanderTorpedoLandAmmo:
      "/pa/units/commanders/base_commander/base_commander_torpedo_ammo_land.json",
    commanderTorpedoWaterAmmo:
      "/pa/units/commanders/base_commander/base_commander_torpedo_ammo_water.json",
    // Every commander mounts one of these three as its primary. TITANS re-parents them to
    // base_bot_weapon, leaving base_commander_tool_weapon.json referenced by nothing.
    commanderWeaponBullet:
      "/pa/units/commanders/base_commander/base_commander_tool_bullet_weapon.json",
    commanderWeaponLaser:
      "/pa/units/commanders/base_commander/base_commander_tool_laser_weapon.json",
    commanderWeaponMissile:
      "/pa/units/commanders/base_commander/base_commander_tool_missile_weapon.json",
    deepSpaceOrbitalRadar:
      "/pa/units/orbital/deep_space_radar/deep_space_radar.json",
    dox: "/pa/units/land/assault_bot/assault_bot.json",
    doxAmmo: "/pa/units/land/assault_bot/assault_bot_ammo.json",
    doxWeapon: "/pa/units/land/assault_bot/assault_bot_tool_weapon.json",
    drifter: "/pa/units/land/tank_hover/tank_hover.json",
    drifterAmmo: "/pa/units/land/tank_hover/tank_hover_ammo.json",
    drifterWeapon: "/pa/units/land/tank_hover/tank_hover_tool_weapon.json",
    energyPlant: "/pa/units/land/energy_plant/energy_plant.json",
    energyPlantAdvanced:
      "/pa/units/land/energy_plant_adv/energy_plant_adv.json",
    energyStorage: "/pa/units/land/energy_storage/energy_storage.json",
    firefly: "/pa/units/air/air_scout/air_scout.json",
    fireflyAmmo: "/pa/units/air/air_scout/air_scout_ammo.json",
    fireflyWeapon: "/pa/units/air/air_scout/air_scout_tool_weapon.json",
    flak: "/pa/units/land/air_defense_adv/air_defense_adv.json",
    flakAmmo: "/pa/units/land/air_defense_adv/air_defense_adv_ammo.json",
    flakWeapon:
      "/pa/units/land/air_defense_adv/air_defense_adv_tool_weapon.json",
    galata: "/pa/units/land/air_defense/air_defense.json",
    galataAmmo: "/pa/units/land/air_defense/air_defense_ammo.json",
    galataWeapon: "/pa/units/land/air_defense/air_defense_tool_weapon.json",
    geothermalPlant: "/pa/units/land/geothermal/geothermal.json",
    gilE: "/pa/units/land/bot_sniper/bot_sniper.json",
    gilEAmmo: "/pa/units/land/bot_sniper/bot_sniper_ammo.json",
    gilEBeam: "/pa/units/land/bot_sniper/bot_sniper_beam_tool_weapon.json",
    gilEBeamAmmo: "/pa/units/land/bot_sniper/bot_sniper_beam_ammo.json",
    gilEWeapon: "/pa/units/land/bot_sniper/bot_sniper_tool_weapon.json",
    grenadier: "/pa/units/land/bot_grenadier/bot_grenadier.json",
    grenadierAmmo: "/pa/units/land/bot_grenadier/bot_grenadier_ammo.json",
    grenadierWeapon:
      "/pa/units/land/bot_grenadier/bot_grenadier_tool_weapon.json",
    halley: "/pa/units/orbital/delta_v_engine/delta_v_engine.json",
    helios: "/pa/units/orbital/titan_orbital/titan_orbital.json",
    heliosAmmo: "/pa/units/orbital/titan_orbital/titan_orbital_ammo.json",
    heliosDeath:
      "/pa/units/orbital/titan_orbital/titan_orbital_ammo_death.json",
    heliosWeapon:
      "/pa/units/orbital/titan_orbital/titan_orbital_tool_weapon_orbital.json",
    hermes: "/pa/units/orbital/orbital_probe/orbital_probe.json",
    holkins: "/pa/units/land/artillery_long/artillery_long.json",
    holkinsAmmo: "/pa/units/land/artillery_long/artillery_long_ammo.json",
    holkinsWeapon:
      "/pa/units/land/artillery_long/artillery_long_tool_weapon.json",
    hornet: "/pa/units/air/bomber_adv/bomber_adv.json",
    hornetAmmo: "/pa/units/air/bomber_adv/bomber_adv_ammo.json",
    hornetWeapon: "/pa/units/air/bomber_adv/bomber_adv_tool_weapon.json",
    horsefly: "/pa/units/air/strafer/strafer.json",
    horseflyAmmo: "/pa/units/air/strafer/strafer_ammo.json",
    horseflyWeapon: "/pa/units/air/strafer/strafer_tool_weapon.json",
    hummingbird: "/pa/units/air/fighter/fighter.json",
    hummingbirdAmmo: "/pa/units/air/fighter/fighter_ammo.json",
    hummingbirdWeapon: "/pa/units/air/fighter/fighter_tool_weapon.json",
    icarus: "/pa/units/air/solar_drone/solar_drone.json",
    icarusAmmo: "/pa/units/air/solar_drone/solar_drone_ammo.json",
    icarusWeapon: "/pa/units/air/solar_drone/solar_drone_tool_weapon.json",
    inferno: "/pa/units/land/tank_armor/tank_armor.json",
    infernoAmmo: "/pa/units/land/tank_armor/tank_armor_ammo.json",
    infernoWeapon: "/pa/units/land/tank_armor/tank_armor_tool_weapon.json",
    jig: "/pa/units/orbital/mining_platform/mining_platform.json",
    jigDeath: "/pa/units/orbital/mining_platform/mining_platform_nuke.json",
    kaiju: "/pa/units/sea/hover_ship/hover_ship.json",
    kaijuAmmo: "/pa/units/sea/hover_ship/hover_ship_ammo.json",
    kaijuSecondary: "/pa/units/sea/hover_ship/hover_ship_tool_weapon_side.json",
    kaijuSecondaryAmmo: "/pa/units/sea/hover_ship/hover_ship_ammo_side.json",
    kaijuWeapon: "/pa/units/sea/hover_ship/hover_ship_tool_weapon.json",
    kessler: "/pa/units/orbital/orbital_mine/orbital_mine.json",
    kesslerAmmo: "/pa/units/orbital/orbital_mine/orbital_mine_ammo.json",
    kesslerWeapon:
      "/pa/units/orbital/orbital_mine/orbital_mine_tool_weapon.json",
    kestrel: "/pa/units/air/gunship/gunship.json",
    kestrelAmmo: "/pa/units/air/gunship/gunship_ammo.json",
    kestrelWeapon: "/pa/units/air/gunship/gunship_tool_weapon.json",
    kraken: "/pa/units/sea/nuclear_sub/nuclear_sub.json",
    krakenMissile:
      "/pa/units/sea/nuclear_sub/nuclear_sub_tool_weapon_missile.json",
    krakenMissileAmmo:
      "/pa/units/sea/nuclear_sub/nuclear_sub_ammo_missile.json",
    krakenWeapon: "/pa/units/sea/nuclear_sub/nuclear_sub_tool_weapon.json",
    krakenWeaponAmmo: "/pa/units/sea/nuclear_sub/nuclear_sub_ammo.json",
    landMine: "/pa/units/land/land_mine/land_mine.json",
    landMineAmmo: "/pa/units/land/land_mine/land_mine_ammo.json",
    landMineWeapon: "/pa/units/land/land_mine/land_mine_tool_weapon.json",
    laserDefenseTower: "/pa/units/land/laser_defense/laser_defense.json",
    laserDefenseTowerAdvanced:
      "/pa/units/land/laser_defense_adv/laser_defense_adv.json",
    laserDefenseTowerAdvancedAmmo:
      "/pa/units/land/laser_defense_adv/laser_defense_adv_ammo.json",
    laserDefenseTowerAdvancedWeapon:
      "/pa/units/land/laser_defense_adv/laser_defense_adv_tool_weapon.json",
    laserDefenseTowerAmmo:
      "/pa/units/land/laser_defense/laser_defense_ammo.json",
    laserDefenseTowerWeapon:
      "/pa/units/land/laser_defense/laser_defense_tool_weapon.json",
    leveler: "/pa/units/land/tank_laser_adv/tank_laser_adv.json",
    levelerAmmo: "/pa/units/land/tank_laser_adv/tank_laser_adv_ammo.json",
    levelerWeapon:
      "/pa/units/land/tank_laser_adv/tank_laser_adv_tool_weapon.json",
    leviathan: "/pa/units/sea/battleship/battleship.json",
    leviathanAmmo: "/pa/units/sea/battleship/battleship_ammo.json",
    leviathanWeapon: "/pa/units/sea/battleship/battleship_tool_weapon.json",
    lob: "/pa/units/land/artillery_unit_launcher/artillery_unit_launcher.json",
    lobAmmo:
      "/pa/units/land/artillery_unit_launcher/artillery_unit_launcher_ammo.json",
    lobWeapon:
      "/pa/units/land/artillery_unit_launcher/artillery_unit_launcher_tool_weapon.json",
    locusts: "/pa/units/land/bot_nanoswarm/bot_nanoswarm.json",
    locustsAmmo: "/pa/units/land/bot_nanoswarm/bot_nanoswarm_ammo.json",
    locustsBuildArm:
      "/pa/units/land/bot_nanoswarm/bot_nanoswarm_build_arm.json",
    locustsWeapon:
      "/pa/units/land/bot_nanoswarm/bot_nanoswarm_tool_weapon.json",
    manhattan: "/pa/units/land/tank_nuke/tank_nuke.json",
    manhattanDeath: "/pa/units/land/tank_nuke/tank_nuke_pbaoe.json",
    manhattanWeapon: "/pa/units/land/tank_nuke/tank_nuke_tool_weapon.json",
    mend: "/pa/units/land/fabrication_bot_combat_adv/fabrication_bot_combat_adv.json",
    mendBuildArm:
      "/pa/units/land/fabrication_bot_combat_adv/fabrication_bot_combat_adv_build_arm.json",
    mendCaptureArm:
      "/pa/units/land/fabrication_bot_combat_adv/fabrication_bot_combat_adv_tool_capture.json",
    metalExtractor: "/pa/units/land/metal_extractor/metal_extractor.json",
    metalExtractorAdvanced:
      "/pa/units/land/metal_extractor_adv/metal_extractor_adv.json",
    metalStorage: "/pa/units/land/metal_storage/metal_storage.json",
    narwhal: "/pa/units/sea/frigate/frigate.json",
    narwhalAA: "/pa/units/sea/frigate/frigate_tool_weapon_aa.json",
    narwhalAAAmmo: "/pa/units/sea/frigate/frigate_ammo_aa.json",
    narwhalAmmo: "/pa/units/sea/frigate/frigate_ammo_shell.json",
    narwhalTorpedo: "/pa/units/sea/frigate/frigate_tool_weapon_torpedo.json",
    narwhalTorpedoAmmo: "/pa/units/sea/frigate/frigate_ammo_torpedo.json",
    narwhalWeapon: "/pa/units/sea/frigate/frigate_tool_weapon_shell.json",
    navalFabber: "/pa/units/sea/fabrication_ship/fabrication_ship.json",
    navalFabberAdvanced:
      "/pa/units/sea/fabrication_ship_adv/fabrication_ship_adv.json",
    navalFabberAdvancedBuildArm:
      "/pa/units/sea/fabrication_ship_adv/fabrication_ship_adv_build_arm.json",
    navalFabberBuildArm:
      "/pa/units/sea/fabrication_ship/fabrication_ship_build_arm.json",
    navalFactory: "/pa/units/sea/naval_factory/naval_factory.json",
    navalFactoryAdvanced:
      "/pa/units/sea/naval_factory_adv/naval_factory_adv.json",
    navalFactoryAdvancedBuildArm:
      "/pa/units/sea/naval_factory_adv/naval_factory_adv_build_arm.json",
    navalFactoryBuildArm:
      "/pa/units/sea/naval_factory/naval_factory_build_arm.json",
    nukeLauncher: "/pa/units/land/nuke_launcher/nuke_launcher.json",
    nukeLauncherAmmo: "/pa/units/land/nuke_launcher/nuke_launcher_ammo.json",
    nukeLauncherBuildArm:
      "/pa/units/land/nuke_launcher/nuke_launcher_build_arm.json",
    nukeLauncherWeapon:
      "/pa/units/land/nuke_launcher/nuke_launcher_tool_weapon.json",
    nyx: "/pa/units/land/tank_jammer/tank_jammer.json",
    omega: "/pa/units/orbital/orbital_battleship/orbital_battleship.json",
    omegaAmmo:
      "/pa/units/orbital/orbital_battleship/orbital_battleship_ammo.json",
    omegaAmmoAG:
      "/pa/units/orbital/orbital_battleship/orbital_battleship_ammo_ground.json",
    omegaWeapon:
      "/pa/units/orbital/orbital_battleship/orbital_battleship_tool_weapon.json",
    omegaWeaponAG:
      "/pa/units/orbital/orbital_battleship/orbital_battleship_tool_weapon_ground.json",
    orbitalFabber:
      "/pa/units/orbital/orbital_fabrication_bot/orbital_fabrication_bot.json",
    orbitalFabberBuildArm:
      "/pa/units/orbital/orbital_fabrication_bot/orbital_fabrication_bot_build_arm.json",
    orbitalFactory: "/pa/units/orbital/orbital_factory/orbital_factory.json",
    orbitalFactoryBuildArm:
      "/pa/units/orbital/orbital_factory/orbital_factory_build_arm.json",
    orbitalLauncher: "/pa/units/orbital/orbital_launcher/orbital_launcher.json",
    orbitalLauncherBuildArm:
      "/pa/units/orbital/orbital_launcher/orbital_launcher_build_arm.json",
    orca: "/pa/units/sea/destroyer/destroyer.json",
    orcaAmmo: "/pa/units/sea/destroyer/destroyer_ammo.json",
    orcaTorpedo: "/pa/units/sea/destroyer/destroyer_tool_torpedo.json",
    orcaTorpedoAmmo: "/pa/units/sea/destroyer/destroyer_torpedo_ammo.json",
    orcaWeapon: "/pa/units/sea/destroyer/destroyer_tool_weapon.json",
    pelican: "/pa/units/air/transport/transport.json",
    pelter: "/pa/units/land/artillery_short/artillery_short.json",
    pelterAmmo: "/pa/units/land/artillery_short/artillery_short_ammo.json",
    pelterWeapon:
      "/pa/units/land/artillery_short/artillery_short_tool_weapon.json",
    phoenix: "/pa/units/air/fighter_adv/fighter_adv.json",
    phoenixAmmo: "/pa/units/air/fighter_adv/fighter_adv_ammo.json",
    phoenixWeapon: "/pa/units/air/fighter_adv/fighter_adv_tool_weapon.json",
    piranha: "/pa/units/sea/sea_scout/sea_scout.json",
    piranhaAmmo: "/pa/units/sea/sea_scout/sea_scout_ammo.json",
    piranhaWeapon: "/pa/units/sea/sea_scout/sea_scout_tool_weapon.json",
    radar: "/pa/units/land/radar/radar.json",
    radarAdvanced: "/pa/units/land/radar_adv/radar_adv.json",
    radarJammingStation: "/pa/units/land/radar_jammer/radar_jammer.json",
    radarSatelliteAdvanced:
      "/pa/units/orbital/radar_satellite_adv/radar_satellite_adv.json",
    ragnarok: "/pa/units/land/titan_structure/titan_structure.json",
    ragnarokPbaoe: "/pa/units/land/titan_structure/titan_structure_pbaoe.json",
    ragnarokWeapon:
      "/pa/units/land/titan_structure/titan_structure_tool_weapon.json",
    sheller: "/pa/units/land/tank_heavy_mortar/tank_heavy_mortar.json",
    shellerAmmo: "/pa/units/land/tank_heavy_mortar/tank_heavy_mortar_ammo.json",
    shellerWeapon:
      "/pa/units/land/tank_heavy_mortar/tank_heavy_mortar_tool_weapon.json",
    singleLaserDefenseTower:
      "/pa/units/land/laser_defense_single/laser_defense_single.json",
    singleLaserDefenseTowerAmmo:
      "/pa/units/land/laser_defense_single/laser_defense_single_ammo.json",
    singleLaserDefenseTowerWeapon:
      "/pa/units/land/laser_defense_single/laser_defense_single_tool_weapon.json",
    skitter: "/pa/units/land/land_scout/land_scout.json",
    skitterAmmo: "/pa/units/land/land_scout/land_scout_ammo.json",
    skitterWeapon: "/pa/units/land/land_scout/land_scout_tool_weapon.json",
    slammer: "/pa/units/land/assault_bot_adv/assault_bot_adv.json",
    slammerAmmo: "/pa/units/land/assault_bot_adv/assault_bot_adv_ammo.json",
    slammerTorpedo:
      "/pa/units/land/assault_bot_adv/assault_bot_adv_torpedo_tool_weapon.json",
    slammerTorpedoLandAmmo:
      "/pa/units/land/assault_bot_adv/assault_bot_adv_torpedo_ammo_land.json",
    slammerTorpedoWaterAmmo:
      "/pa/units/land/assault_bot_adv/assault_bot_adv_torpedo_ammo_water.json",
    slammerWeapon:
      "/pa/units/land/assault_bot_adv/assault_bot_adv_tool_weapon.json",
    solarArray: "/pa/units/orbital/solar_array/solar_array.json",
    spark: "/pa/units/land/bot_tesla/bot_tesla.json",
    sparkAmmo: "/pa/units/land/bot_tesla/bot_tesla_ammo.json",
    sparkWeapon: "/pa/units/land/bot_tesla/bot_tesla_tool_weapon.json",
    spinner: "/pa/units/land/aa_missile_vehicle/aa_missile_vehicle.json",
    spinnerAmmo:
      "/pa/units/land/aa_missile_vehicle/aa_missile_vehicle_ammo.json",
    spinnerWeapon:
      "/pa/units/land/aa_missile_vehicle/aa_missile_vehicle_tool_weapon.json",
    squall: "/pa/units/sea/drone_carrier/drone/drone.json",
    squallAmmo: "/pa/units/sea/drone_carrier/drone/drone_ammo.json",
    squallTorpedo: "/pa/units/sea/drone_carrier/drone/drone_tool_torpedo.json",
    squallTorpedoAmmo:
      "/pa/units/sea/drone_carrier/drone/drone_ammo_torpedo.json",
    squallWeapon: "/pa/units/sea/drone_carrier/drone/drone_tool_weapon.json",
    stinger: "/pa/units/land/bot_aa/bot_aa.json",
    stingerAmmo: "/pa/units/land/bot_aa/bot_aa_ammo.json",
    stingerWeapon: "/pa/units/land/bot_aa/bot_aa_tool_weapon.json",
    stingray: "/pa/units/sea/missile_ship/missile_ship.json",
    stingrayAA: "/pa/units/sea/missile_ship/missile_ship_aa_tool_weapon.json",
    stingrayAAAmmo: "/pa/units/sea/missile_ship/missile_ship_aa_ammo.json",
    stingrayAmmo: "/pa/units/sea/missile_ship/missile_ship_ammo.json",
    stingrayBeam: "/pa/units/sea/missile_ship/missile_ship_tool_antidrop.json",
    stingrayBeamAmmo:
      "/pa/units/sea/missile_ship/missile_ship_antidrop_ammo.json",
    stingrayWeapon: "/pa/units/sea/missile_ship/missile_ship_tool_weapon.json",
    stitch: "/pa/units/land/fabrication_bot_combat/fabrication_bot_combat.json",
    stitchBuildArm:
      "/pa/units/land/fabrication_bot_combat/fabrication_bot_combat_build_arm.json",
    stitchCaptureArm:
      "/pa/units/land/fabrication_bot_combat/fabrication_bot_combat_tool_capture.json",
    storm: "/pa/units/land/tank_flak/tank_flak.json",
    stormAmmo: "/pa/units/land/tank_flak/tank_flak_ammo.json",
    stormWeapon: "/pa/units/land/tank_flak/tank_flak_tool_weapon.json",
    stryker: "/pa/units/land/attack_vehicle/attack_vehicle.json",
    strykerAmmo: "/pa/units/land/attack_vehicle/attack_vehicle_ammo.json",
    strykerWeapon:
      "/pa/units/land/attack_vehicle/attack_vehicle_tool_weapon.json",
    sxx: "/pa/units/orbital/orbital_laser/orbital_laser.json",
    sxxAmmo: "/pa/units/orbital/orbital_laser/orbital_laser_ammo.json",
    sxxWeapon: "/pa/units/orbital/orbital_laser/orbital_laser_tool_weapon.json",
    teleporter: "/pa/units/land/teleporter/teleporter.json",
    torpedoLauncher: "/pa/units/sea/torpedo_launcher/torpedo_launcher.json",
    torpedoLauncherAdvanced:
      "/pa/units/sea/torpedo_launcher_adv/torpedo_launcher_adv.json",
    torpedoLauncherAdvancedLandAmmo:
      "/pa/units/sea/torpedo_launcher_adv/torpedo_launcher_adv_ammo_land.json",
    torpedoLauncherAdvancedWaterAmmo:
      "/pa/units/sea/torpedo_launcher_adv/torpedo_launcher_adv_ammo_water.json",
    torpedoLauncherAdvancedWeapon:
      "/pa/units/sea/torpedo_launcher_adv/torpedo_launcher_adv_tool_weapon.json",
    torpedoLauncherLandAmmo:
      "/pa/units/sea/torpedo_launcher/torpedo_launcher_ammo_land.json",
    torpedoLauncherWaterAmmo:
      "/pa/units/sea/torpedo_launcher/torpedo_launcher_ammo_water.json",
    torpedoLauncherWeapon:
      "/pa/units/sea/torpedo_launcher/torpedo_launcher_tool_weapon.json",
    typhoon: "/pa/units/sea/drone_carrier/carrier/carrier.json",
    typhoonAmmo: "/pa/units/sea/drone_carrier/carrier/carrier_ammo.json",
    typhoonWeapon:
      "/pa/units/sea/drone_carrier/carrier/carrier_tool_weapon.json",
    umbrella: "/pa/units/orbital/ion_defense/ion_defense.json",
    umbrellaAmmo: "/pa/units/orbital/ion_defense/ion_defense_ammo.json",
    umbrellaBeam:
      "/pa/units/orbital/ion_defense/ion_defense_tool_antidrop.json",
    umbrellaBeamAmmo:
      "/pa/units/orbital/ion_defense/ion_defense_antidrop_ammo.json",
    umbrellaWeapon:
      "/pa/units/orbital/ion_defense/ion_defense_tool_weapon.json",
    unitCannon: "/pa/units/land/unit_cannon/unit_cannon.json",
    unitCannonBuildArm: "/pa/units/land/unit_cannon/unit_cannon_build_arm.json",
    unitCannonWeapon: "/pa/units/land/unit_cannon/unit_cannon_tool_weapon.json",
    vanguard: "/pa/units/land/tank_heavy_armor/tank_heavy_armor.json",
    vanguardAmmo: "/pa/units/land/tank_heavy_armor/tank_heavy_armor_ammo.json",
    vanguardWeapon:
      "/pa/units/land/tank_heavy_armor/tank_heavy_armor_tool_weapon.json",
    vehicleFabber:
      "/pa/units/land/fabrication_vehicle/fabrication_vehicle.json",
    vehicleFabberAdvanced:
      "/pa/units/land/fabrication_vehicle_adv/fabrication_vehicle_adv.json",
    vehicleFabberAdvancedBuildArm:
      "/pa/units/land/fabrication_vehicle_adv/fabrication_vehicle_adv_build_arm.json",
    vehicleFabberBuildArm:
      "/pa/units/land/fabrication_vehicle/fabrication_vehicle_build_arm.json",
    vehicleFactory: "/pa/units/land/vehicle_factory/vehicle_factory.json",
    vehicleFactoryAdvanced:
      "/pa/units/land/vehicle_factory_adv/vehicle_factory_adv.json",
    vehicleFactoryAdvancedBuildArm:
      "/pa/units/land/vehicle_factory_adv/vehicle_factory_adv_build_arm.json",
    vehicleFactoryBuildArm:
      "/pa/units/land/vehicle_factory/vehicle_factory_build_arm.json",
    wall: "/pa/units/land/land_barrier/land_barrier.json",
    ward: "/pa/units/land/tank_anti_nuke/tank_anti_nuke.json",
    wardWeapon: "/pa/units/land/tank_anti_nuke/tank_anti_nuke_tool_weapon.json",
    wyrm: "/pa/units/air/bomber_heavy/bomber_heavy.json",
    wyrmAmmo: "/pa/units/air/bomber_heavy/bomber_heavy_ammo.json",
    wyrmDeath: "/pa/ammo/air_pbaoe/air_pbaoe.json",
    wyrmWeapon: "/pa/units/air/bomber_heavy/bomber_heavy_tool_weapon.json",
    zeus: "/pa/units/air/titan_air/titan_air.json",
    zeusAmmo: "/pa/units/air/titan_air/titan_air_ammo.json",
    zeusDeath: "/pa/units/air/titan_air/titan_air_ammo_death.json",
    zeusWeapon: "/pa/units/air/titan_air/titan_air_tool_weapon.json",
  };

  var stock = _.invert(units);
  var raceTable = function (table) {
    return _.omit(table, function (path) {
      return Object.prototype.hasOwnProperty.call(stock, path);
    });
  };

  return _.assign(units, {
    legion: raceTable(legion.units),
    bugs: raceTable(bugs.units),
    exiles: raceTable(exiles.units),
    replicate: raceTable(replicate.units),
    secondWave: raceTable(secondWave.units),
    section17: raceTable(section17.units),
    osmech: raceTable(osmech.units),
  });
});
