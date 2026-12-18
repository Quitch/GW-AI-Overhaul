// The war settings stamped onto originSystem.gwaio for the gw_play scene to
// read.
define([
  "coui://ui/mods/com.pa.quitch.gwaioverhaul/shared/brain_table.js",
  "coui://ui/mods/com.pa.quitch.gwaioverhaul/shared/gwo_biomes.js",
  "coui://ui/mods/com.pa.quitch.gwaioverhaul/shared/version.js",
  "coui://ui/mods/com.pa.quitch.gwaioverhaul/shared/ai.js",
], function (gwoBrainTable, gwoBiomes, gwoVersion, gwoAI) {
  // Only the per-player tech referee reads a viewer's own race, so a war
  // without it never claims one, and a Cluster player side is MLA-only. See
  // coop.md.
  var separateRaces = function (settings, perPlayerTechCards) {
    return (
      settings.perPlayerRace() &&
      !!perPlayerTechCards &&
      settings.playerFaction() !== gwoAI.CLUSTER_FACTION
    );
  };

  // A war's race restrictions as it records them, each only where the AI
  // table left a race out. An AI player picks a race only under Separate
  // races, so no other war records its list.
  var raceRestrictions = function (restrictions, perPlayerRace) {
    var recorded = {};
    if (restrictions && restrictions.enemyAllowed) {
      recorded.enemyAllowed = restrictions.enemyAllowed;
    }
    if (restrictions && restrictions.coopAiAllowed && perPlayerRace) {
      recorded.coopAiAllowed = restrictions.coopAiAllowed;
    }
    return recorded;
  };

  var build = function (war) {
    var settings = war.settings;
    var brains = war.brains;
    var gwaio = {};
    gwaio.version = gwoVersion;
    // Re-entering this in the lobby rebuilds this war.
    gwaio.seed = war.seed;
    gwaio.difficulty = war.tier.difficultyName;
    // A named tier is looked up live at launch; Custom's values live nowhere
    // else, so the war records them.
    if (war.tier.customDifficulty) {
      gwaio.customDifficulty = war.tierData;
    }
    gwaio.galaxySize = war.galaxySize;
    gwaio.factionScaling = settings.factionScaling();
    gwaio.systemScaling = settings.systemScaling();
    gwaio.simpleSystems = settings.simpleSystems();
    gwaio.largePlanets = settings.largePlanets();
    if (war.devMode) {
      gwaio.cheatsUsed = true;
    }
    gwaio.ai = brains.ai;
    gwaio.aiAlly = brains.aiAlly;
    // Co-op AI players follow the opponent until the player picks otherwise.
    gwaio.aiCoop = brains.aiCoop || brains.ai;
    // One coerced row per installed race, so the save never carries a brain a
    // race cannot run and co-op viewers read the same answers.
    gwaio.aiByRace = gwoBrainTable.recordFor(
      brains.aiByRace,
      war.installedRaces,
      brains.ai,
      brains.aiAlly,
      gwaio.aiCoop
    );
    gwaio.aiMods = [];
    gwaio.techCardDeck = settings.techCardDeck();
    gwaio.staticTech = settings.staticTech();
    // We don't need to apply the hotfix as it's for v5.17.1 and earlier
    gwaio.treasurePlanetFixed = true;
    // This war never pre-dealt a treasure loadout to strip
    gwaio.treasureLoadoutDerived = true;
    gwaio.treasureStar = war.treasureStar;
    gwaio.coopPlayerScalingCount = war.playerCount;
    gwaio.races = {
      player: war.playerRace,
      byFaction: war.raceByFaction,
      unique: settings.uniqueRaces(),
      mods: war.raceInfo.mods,
      // The add-on server mods active at creation, so a resume can say which
      // are gone. See races.md, "Add-ons".
      addons: war.raceInfo.addonMods,
      perPlayerRace: separateRaces(settings, war.perPlayerTechCards),
    };
    // byFaction stays the record of what the enemy fields.
    _.assign(
      gwaio.races,
      raceRestrictions(war.raceRestrictions, gwaio.races.perPlayerRace)
    );
    // Only an AI player under per-player tech draws a loadout.
    gwaio.uniqueAiLoadouts = !!war.uniqueAiLoadouts && !!war.perPlayerTechCards;
    // The map packs GW Server Mods must mount for this war. The resume check
    // reads the stars' own stamps first; this stands in for a star whose
    // system lost its stamp. See galaxy.md, "Biome mods in a GW battle".
    gwaio.biomeMods = gwoBiomes.gwsmMods(
      _.map(war.galaxy.stars(), function (star) {
        return star.system().gwoBiomeMods;
      })
    );
    // Absent in an older war: Shared Systems unknown.
    gwaio.sharedSystems = !!war.sharedSystems;
    // By index, as treasureStar is: a won star's ai() is cleared. Absent
    // means none.
    if (!_.isEmpty(war.replicateStars)) {
      gwaio.replicateStars = war.replicateStars;
    }
    return gwaio;
  };

  return {
    build: build,
    separateRaces: separateRaces,
    raceRestrictions: raceRestrictions,
  };
});
