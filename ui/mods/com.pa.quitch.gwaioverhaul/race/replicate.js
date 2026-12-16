// Replicate as a Galactic War race that only AI armies field: no picker,
// enemy pool, or brain table offers it. Its AI is Replicate AI's, which
// depends on Replicate. See races.md and race-conventions.md.
define(function () {
  return {
    id: "replicate",
    name: "!LOC:Replicate",
    aiOnly: true,
    serverMods: ["com.pa.quitch.replicate-ai"],
    unitTypeBit: "Custom5",
    commanderTypes: {
      unitType: "UNITTYPE_Custom5",
      buildable: "Custom5 - Bot - NoBuild",
    },
    // The stock keys keep MLA's units, as in a skirmish against Replicate AI.
    engineKeys: {
      BasicVehicleFactory: null,
      BasicBotFactory: null,
      BasicAirFactory: null,
      BasicNavalFactory: null,
      OrbitalLauncher: null,
      AntiNukeSilo: null,
      ControlModule: null,
    },
    commanders: [
      {
        spec: "/pa/units/commanders/replicate_commander_1/replicate_commander_1.json",
      },
    ],
    ai: {
      titans: {
        unitMaps: ["/pa/ai/unit_maps/replicate.json"],
        sources: [
          { dir: "/pa/ai/fabber_builds/", match: "replicate/" },
          { dir: "/pa/ai/factory_builds/", match: "replicate/" },
        ],
      },
    },
    units: {
      combatGrug: "/pa/units/addon/r_grug_combat/r_grug_combat.json",
      commander:
        "/pa/units/commanders/replicate_commander_1/replicate_commander_1.json",
      commanderAmmo: "/pa/units/addon/extra/replicate_commander_1_ammo.json",
      commanderBuildArm:
        "/pa/units/addon/extra/replicate_commander_1_build_arm.json",
      commanderWeapon:
        "/pa/units/addon/extra/replicate_commander_1_tool_weapon.json",
      factory: "/pa/units/addon/factory_1/factory_1.json",
      factoryAi: "/pa/units/addon/factory_1_ai/factory_1_ai.json",
      factoryBuildArm: "/pa/units/addon/factory_1/factory_1_build_arm.json",
      galataTurret: "/pa/units/addon/r_air_defense/r_air_defense.json",
      grug: "/pa/units/addon/r_grug/r_grug.json",
      grugAaAmmo: "/pa/units/addon/r_grug/r_grug_aa_ammo.json",
      grugAaWeapon: "/pa/units/addon/r_grug/r_grug_aa_tool_weapon.json",
      grugAmmo: "/pa/units/addon/r_grug/r_grug_ammo.json",
      grugToolBuildArm: "/pa/units/addon/r_grug/r_grug_tool_build_arm.json",
      grugWeapon: "/pa/units/addon/r_grug/r_grug_tool_weapon.json",
      holkins: "/pa/units/addon/r_artillery/r_artillery.json",
      landMine: "/pa/units/addon/r_mine/r_mine.json",
      radar: "/pa/units/addon/r_radar/r_radar.json",
      singleLaserDefenseTower: "/pa/units/addon/r_turret_1/r_turret_1.json",
      teleporter: "/pa/units/addon/r_teleporter/r_teleporter.json",
      umbrella: "/pa/units/addon/r_umbrella/r_umbrella.json",
      wall: "/pa/units/addon/r_wall/r_wall.json",
    },
    unitNames: {
      combatGrug: "!LOC:Grug",
      commander: "!LOC:Replicate Commander",
      factory: "!LOC:factory",
      factoryAi: "!LOC:factory",
      galataTurret: "!LOC:Galata Turret",
      grug: "!LOC:Grug",
      holkins: "!LOC:Holkins",
      landMine: "!LOC:Land Mine",
      radar: "!LOC:Radar",
      singleLaserDefenseTower: "!LOC:Single Laser Defense Tower",
      teleporter: "!LOC:Teleporter",
      umbrella: "!LOC:Umbrella",
      wall: "!LOC:Wall",
    },
  };
});
