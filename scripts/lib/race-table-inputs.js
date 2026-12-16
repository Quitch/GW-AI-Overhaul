"use strict";

// The hand-kept inputs to scripts/generate-race-tables.js: for each race and
// add-on file, which server mods its specs come from and the naming rules
// its table was generated with, plus every value a rule does not derive.
// scripts/harvest-race-specs.js reads `mods`, `baseGame`, `units` and
// `parts` to know what to record. See races.md, "Unit tables".

const MOD_DIR = "ui/mods/com.pa.quitch.gwaioverhaul/";

const LEGION_COMMANDER = "/pa/units/commanders/l_base/l_base.json";

const TABLES = [
  {
    id: "legion",
    file: MOD_DIR + "race/legion.js",
    strategy: "race",
    // The race's zip first; the base game fills whatever it does not ship.
    mods: ["com.pa.legion-expansion-server"],
    baseGame: true,
    bit: "Custom1",
    skipPaths: ["/commanders/", "/chain/"],
    stemPrefix: "^l_",
    // Legion's table predates the Bugs rules: an ammo_id array and a
    // death_weapon are not followed, so a part only those reach is keyed
    // below or not at all.
    followAmmoArrays: false,
    followDeathWeapons: false,
    // The keys the table first shipped with where the name rule reads badly:
    // Legion ships two units each called Purger, Spoiler and Meteoroid, and
    // names its storage "OmniSilo Storage Device".
    keys: {
      "/pa/units/land/l_storage/l_storage.json": "omniSilo",
      "/pa/units/land/l_necromancer/l_minion/l_minion.json":
        "necromancerPurger",
      "/pa/units/land/l_land_mine/triggered/l_land_mine.json":
        "spoilerTriggered",
      "/pa/units/orbital/l_orbital_battleship/l_drone/l_drone.json":
        "imperatorMeteoroid",
    },
    // Keyed before any rule runs, so a rule's key that collides with one of
    // these takes a suffix instead. No rule above reaches them, and a
    // Legion-only card may address them, so they stay.
    units: { commander: LEGION_COMMANDER },
    parts: {
      infiltratorAmmo:
        "/pa/units/air/l_air_scout_adv/l_air_scout_adv_ammo.json",
      investigatorLandAmmo:
        "/pa/units/land/l_scout_bot/l_scout_bot_land_ammo.json",
      investigatorRadarCollisionCheckLandAmmo:
        "/pa/units/land/l_scout_bot/l_scout_bot_radar_mode_collision_check_land_ammo.json",
      investigatorRadarLandAmmo:
        "/pa/units/land/l_scout_bot/l_scout_bot_radar_mode_land_ammo.json",
      ironDomeAmmo:
        "/pa/units/land/l_anti_nuke_launcher/l_anti_nuke_launcher_ammo.json",
      necromancerAmmo: "/pa/units/land/l_necromancer/l_necromancer_ammo.json",
      peacekeeperAmmo: "/pa/units/land/l_assault_bot/l_assault_bot_ammo.json",
      stokeAmmo: "/pa/units/land/l_mortar_tank/l_mortar_tank_ammo.json",
      stokeTorpedoWaterAmmo:
        "/pa/units/land/l_mortar_tank/l_mortar_tank_torpedo_water_ammo.json",
    },
  },
  {
    id: "bugs",
    file: MOD_DIR + "race/bugs.js",
    strategy: "race",
    // commander-merge supplies files the bugs zip leans on. It mounts first,
    // so its copy of a file both ship is the one the game loads.
    mods: ["com.pa.ferretmaster.bugs", "com.pa.ferretmaster.commander-merge"],
    bit: "Custom2",
    // A unit counts when its own unit_types carry the bit, as when the table
    // first shipped. That leaves out the commander, whose bit comes from
    // commander-merge's base spec.
    ownTypesOnly: true,
    namePrefix: "^Bug ",
    stemPrefix: "^bug_",
    research: true,
  },
  {
    id: "exiles",
    file: MOD_DIR + "race/exiles.js",
    strategy: "race",
    mods: ["com.pa.nik.exiles", "com.pa.ferretmaster.commander-merge"],
    bit: "Custom6",
    namePrefix: "^Exiles? ",
    stemPrefix: "^(t|r|a)_",
    // Exiles 0.8.4 renamed Jelly to Navigator, and 0.7.2 calls it Jelly. A
    // key is what a race-only card addresses, so it stays whatever a release
    // names the unit.
    keys: { "/pa/units/land/jelly/jelly.json": "jelly" },
  },
  {
    id: "replicate",
    file: MOD_DIR + "race/replicate.js",
    strategy: "race",
    // Replicate AI's unit list holds only the stock units and its two AI
    // twins, which Community Mods merges into Replicate's, so Replicate's
    // list comes first and the twins are keyed here. Each twin shares its
    // display name with the unit it copies.
    mods: ["pa.mla.unit.replicate", "com.pa.quitch.replicate-ai"],
    baseGame: true,
    bit: "Custom5",
    namePrefix: "^Replicate ",
    stemPrefix: "^r_",
    units: {
      combatGrug: "/pa/units/addon/r_grug_combat/r_grug_combat.json",
      factoryAi: "/pa/units/addon/factory_1_ai/factory_1_ai.json",
    },
  },
  {
    id: "second_wave",
    file: MOD_DIR + "addon/second_wave.js",
    strategy: "addon",
    mods: ["pa.mla.unit.addon", "pa.mla.unit.addon.companion"],
    baseGame: true,
  },
  {
    id: "section17",
    file: MOD_DIR + "addon/section17.js",
    strategy: "addon",
    mods: ["com.pa.daedelus.experimentals"],
    baseGame: true,
  },
  {
    id: "osmech",
    file: MOD_DIR + "addon/osmech.js",
    strategy: "addon",
    mods: ["com.pa.loloares.thorosmen", "com.pa.loloares.thorosmen-client"],
    baseGame: true,
  },
];

// An add-on key two of its units share takes the race word of the bit the
// unit carries. Custom17 is Section 17's exclusive bit, which no race owns.
const ADDON_BIT_WORDS = {
  Custom1: "Legion",
  Custom2: "Bugs",
  Custom6: "Exiles",
  Custom17: "",
};

module.exports = { TABLES, ADDON_BIT_WORDS };
