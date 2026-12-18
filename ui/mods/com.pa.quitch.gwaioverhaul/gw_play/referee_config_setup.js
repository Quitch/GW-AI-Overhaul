// The measured half of gw_play/referee_config.js - see testing.md, "Coverage".
//
// Everything passed in is a live persisted war object, and none of this setup is
// idempotent, so each entity is deep-copied before it is modified. The armies get
// the battle's values; the war keeps its own. See architecture.md.
define([
  "coui://ui/mods/com.pa.quitch.gwaioverhaul/gw_play/commander_colour.js",
  "coui://ui/mods/com.pa.quitch.gwaioverhaul/shared/ai.js",
  "coui://ui/mods/com.pa.quitch.gwaioverhaul/shared/cards.js",
  "coui://ui/mods/com.pa.quitch.gwaioverhaul/gw_play/referee_coop.js",
  "coui://ui/mods/com.pa.quitch.gwaioverhaul/shared/referee_subcommander_tech.js",
  "coui://ui/mods/com.pa.quitch.gwaioverhaul/shared/races.js",
  "coui://ui/mods/com.pa.quitch.gwaioverhaul/shared/ai_personality.js",
  "coui://ui/mods/com.pa.quitch.gwaioverhaul/gw_play/per_player_tech.js",
  "coui://ui/mods/com.pa.quitch.gwaioverhaul/shared/replicate_ally.js",
], function (
  gwoColour,
  gwoAI,
  gwoCard,
  refereeCoop,
  subcommanderTech,
  gwoRaces,
  gwoPersonality,
  perPlayerTech,
  replicateAlly
) {
  var applySubcommanderTacticsTech =
    subcommanderTech.applySubcommanderTacticsTech;
  var applySubcommanderFabberTech =
    subcommanderTech.applySubcommanderFabberTech;
  var applySubcommanderDuplicationTech =
    subcommanderTech.applySubcommanderDuplicationTech;

  var aiCommander = function (name, unit, landingOptions, commanderNumber) {
    return {
      ai: true,
      name: name,
      commander: unit,
      landing_policy: landingOptions[commanderNumber % landingOptions.length],
    };
  };

  var getAIPersonalityName = function (ai) {
    var personalityName = ai.character ? loc(ai.character) : loc("!LOC:None");
    if (ai.penchantName) {
      personalityName = personalityName + " " + loc(ai.penchantName);
    }
    return personalityName;
  };

  var countCards = function (cards, type) {
    var countOfType = 0;
    _.forEach(cards, function (card) {
      if (_.includes(card.id, type)) {
        countOfType++;
      }
    });
    return countOfType;
  };

  var calculatePercentage = function (typeCards, totalCards) {
    return typeCards === 0 ? 0 : typeCards / totalCards;
  };

  var quellerGuardianPersonality = function (personality) {
    var unitPercentages = [
      personality.percent_vehicle,
      personality.percent_bot,
      personality.percent_orbital,
      personality.percent_air,
      personality.percent_naval,
    ];
    var highestValue = _.max(unitPercentages);
    var valueIndex = unitPercentages.indexOf(highestValue);
    var aiPersonalityTags = ["queller"];
    switch (valueIndex) {
      case 0:
        aiPersonalityTags.push("tank");
        break;
      case 1:
        aiPersonalityTags.push("bot");
        break;
      case 2:
        aiPersonalityTags.push("orbital");
        break;
      case 3:
        aiPersonalityTags.push("air");
        break;
      default:
        // Queller has no naval personality tag
        break;
    }
    return aiPersonalityTags;
  };

  var setupGuardianPersonality = function (cards, personality, aiInUse) {
    var allCards = {
      air: countCards(cards, "_air"),
      bot: countCards(cards, "_bot"),
      orbital: countCards(cards, "_orbital"),
      naval: countCards(cards, "_sea"),
      vehicle: countCards(cards, "_vehicle"),
    };
    var totalCards = _.sum(allCards);
    if (totalCards > 0) {
      personality.percent_air = calculatePercentage(allCards.air, totalCards);
      personality.percent_bot = calculatePercentage(allCards.bot, totalCards);
      personality.percent_orbital = calculatePercentage(
        allCards.orbital,
        totalCards
      );
      personality.percent_naval = calculatePercentage(
        allCards.naval,
        totalCards
      );
      personality.percent_vehicle = calculatePercentage(
        allCards.vehicle,
        totalCards
      );
    }
    if (aiInUse === "Queller") {
      personality.personality_tags = quellerGuardianPersonality(personality);
    }
    return personality;
  };

  // The personality an army fights with, built from what the war recorded
  // rather than read from it, so a balance change reaches a war in progress.
  // Assigned once, before the army is built: setupAIArmy holds the object by
  // reference and the ai_path written afterwards relies on that. See
  // galaxy.md, "AI personalities and penchants".
  var resolvePersonality = function (ai, side, brain, faction, ffa) {
    return gwoPersonality.resolve(ai, {
      side: side,
      faction: faction,
      tier: gwoAI.warTier(gwoAI.originSettings(model.game())),
      brain: brain,
      penchantTags: gwoAI.penchantTags(ai.penchantName),
      ffa: ffa,
    });
  };

  var setAdvEcoMod = function (ai, brain) {
    if (brain !== "Queller") {
      ai.personality.adv_eco_mod *= gwoAI.aiEconRateWithFloor(ai.econ_rate);
      ai.personality.adv_eco_mod_alone *= gwoAI.aiEconRateWithFloor(
        ai.econ_rate
      );
    }
    return ai;
  };

  // One unscoped path regardless of isPlayer: the player and the enemy are never
  // simultaneously Cluster. See ai-paths.md, "Invariants". A race moves the
  // path to that race's own tree.
  var setAIPath = function (isCluster, isPlayer, race) {
    var options = { race: race };
    if (isCluster) {
      return gwoAI.getAIPathDestination("cluster", options);
    } else if (isPlayer) {
      return gwoAI.getAIPathDestination("subcommander", options);
    }
    return gwoAI.getAIPathDestination("enemy", options);
  };

  var setupAIArmy = function (
    ai,
    index,
    specTag,
    alliance,
    econRateOverride,
    rng,
    landingPolicy
  ) {
    var slotsArray = [];
    var landingOptions = [
      "off_player_planet",
      "on_player_planet",
      "no_restriction",
    ];
    var aiLandingOptions;
    if (landingPolicy) {
      aiLandingOptions = [landingPolicy];
    } else {
      aiLandingOptions = rng
        ? rng.shuffle(landingOptions)
        : _.shuffle(landingOptions);
    }
    _.times(gwoAI.commanderCount(ai), function (count) {
      slotsArray.push(
        aiCommander(ai.name, ai.commander, aiLandingOptions, count)
      );
    });
    ai.personality.display_name = getAIPersonalityName(ai); // support Show AI Personality Names mod
    return {
      slots: slotsArray,
      // Alliance 1 is the player's side; every other alliance is an enemy.
      color:
        alliance === 1
          ? gwoColour.pickAlly(ai.faction, ai.color, index)
          : gwoColour.pickEnemy(ai.faction, ai.color, index),
      econ_rate: _.isNumber(econRateOverride)
        ? econRateOverride
        : gwoAI.aiEconRateWithFloor(ai.econ_rate),
      personality: ai.personality,
      spec_tag: specTag,
      alliance_group: alliance,
    };
  };

  // startPosition is a place in the player-faction colour sequence. It defaults
  // to 0, the subcommanders; a star's ai.ally is numbered after them. See coop.md.
  // options.ffa asks for Queller's FFA tags: a star's ai.ally fights in its
  // star's FFA, a Sub Commander never does.
  var setupAlliedCommanders = function (
    allies,
    cards,
    armies,
    inventory,
    playerTag,
    startPosition,
    battleRng,
    options
  ) {
    var playerFaction = inventory.getTag("global", "playerFaction");
    var playerRace = gwoRaces.raceOf(inventory);
    var playerIsCluster = gwoCard.playerIsCluster(inventory);
    var firstPosition = startPosition || 0;
    var ffa = !!(options && options.ffa);

    _.forEach(allies, function (liveAlly, index) {
      var ally = _.cloneDeep(liveAlly);
      // An ally fights as the player's race, bar a Replicate Sub Commander.
      var replicate = replicateAlly.isAlly(liveAlly);
      var specTag = replicate ? replicateAlly.tagFor(playerTag) : playerTag;
      ally.race = replicate ? replicateAlly.RACE : playerRace;
      // A Sub Commander comes from the player's faction; the record carries
      // none, so its personality resolves against that.
      ally.faction = playerFaction;
      ally.personality = resolvePersonality(
        ally,
        "ally",
        gwoAI.aiInUse("subcommander", ally.race),
        playerFaction,
        ffa
      );
      ally.personality.ai_path = replicate
        ? gwoAI.getSubcommanderPathForViewer(inventory, specTag, ally.race)
        : setAIPath(playerIsCluster, true, ally.race);
      ally.personality = applySubcommanderTacticsTech(ally.personality, cards);
      ally.personality = applySubcommanderFabberTech(ally.personality, cards);
      ally.commanderCount = applySubcommanderDuplicationTech(cards);
      var allyIndex = refereeCoop.alliedColourIndex(firstPosition + index);
      var subcommanderArmy = setupAIArmy(
        ally,
        allyIndex,
        specTag,
        1,
        gwoAI.subcommanderEconRate,
        battleRng && battleRng.stream("landing_ally", firstPosition + index),
        replicate ? replicateAlly.LANDING : undefined
      );
      armies.push(subcommanderArmy);
    });
  };

  var setupPrimaryAiAndMinions = function (
    liveStarAi,
    connectedPlayerCards,
    aiTag,
    armies,
    battleRng
  ) {
    // Cloning the AI clones its minions with it, so the minion loop below is copying too.
    var ai = _.cloneDeep(liveStarAi);
    var guardians = ai.mirrorMode;
    // The Guardians mirror the player, race included.
    ai.race = guardians
      ? gwoRaces.raceOf(model.game().inventory())
      : gwoRaces.raceOf(ai);
    // The race decides the army's brain, so it is resolved first.
    var brain = gwoAI.aiInUse("enemy", ai.race);
    var ffa = !_.isEmpty(ai.foes);
    ai.personality = resolvePersonality(
      ai,
      "enemy",
      brain,
      gwoAI.factionIndex(ai),
      ffa
    );
    setAdvEcoMod(ai, brain);

    if (guardians) {
      ai.personality = setupGuardianPersonality(
        connectedPlayerCards,
        ai.personality,
        brain
      );
    }

    var aiArmy = setupAIArmy(
      ai,
      0,
      aiTag[0],
      2,
      undefined,
      battleRng && battleRng.stream("landing_enemy", 0)
    );
    armies.push(aiArmy);
    var aiPath = setAIPath(gwoAI.isCluster(ai), false, ai.race);
    ai.personality.ai_path = aiPath;

    _.forEach(ai.minions, function (minion, index) {
      // Minions share the primary AI's race, and with it its brain and faction.
      minion.personality = resolvePersonality(
        minion,
        "enemy",
        brain,
        gwoAI.factionIndex(ai),
        ffa
      );
      minion = setAdvEcoMod(minion, brain);
      minion.personality.ai_path = aiPath;
      minion.faction = ai.faction;
      minion.race = ai.race;
      var colourIndex = index + 1; // primary AI has colour 0
      var aiArmy = setupAIArmy(
        minion,
        colourIndex,
        aiTag[0],
        2,
        undefined,
        battleRng && battleRng.stream("landing_enemy", colourIndex)
      );
      armies.push(aiArmy);
    });
  };

  var setupFfaAis = function (foes, aiTag, armies, battleRng) {
    _.forEach(foes, function (liveFoe, index) {
      var foe = _.cloneDeep(liveFoe);
      foe.race = gwoRaces.raceOf(foe);
      // Each foe's own race decides its brain.
      var brain = gwoAI.aiInUse("enemy", foe.race);
      foe.personality = resolvePersonality(
        foe,
        "enemy",
        brain,
        gwoAI.factionIndex(foe),
        true
      );
      setAdvEcoMod(foe, brain);
      foe.personality.ai_path = setAIPath(
        gwoAI.isCluster(foe),
        false,
        foe.race
      );
      var foeTag = index + 1; // 0 taken by primary AI
      var foeAlliance = index + 3; // 1 & 2 taken by player and primary AI
      var aiArmy = setupAIArmy(
        foe,
        0,
        aiTag[foeTag],
        foeAlliance,
        undefined,
        battleRng && battleRng.stream("landing_foe", index)
      );
      armies.push(aiArmy);
    });
  };

  // The co-op AI players' armies, one per roster entry: an allied AI at the
  // war's tier on its own brain and tree, with the players' economy - no eco
  // cheat, which is the enemy's. The commander carries its tag already, since
  // these join the config after referee_config.js tags the rest. See coop.md,
  // "AI players".
  var setupCoopAiArmies = function (coopAis, armies, battleRng, options) {
    var landingOptions = [
      "off_player_planet",
      "on_player_planet",
      "no_restriction",
    ];

    _.forEach(coopAis, function (entry) {
      var ai = {
        personalityId: entry.personalityId,
        penchantName: entry.penchantName,
        character: entry.character,
      };
      // The enemy side's template, so it plays at the war's tier. It is no
      // Sub Commander, so it takes no GWAlly tag: it plays as a player would.
      var personality = resolvePersonality(
        ai,
        "enemy",
        entry.brain,
        options.playerFaction,
        options.ffa
      );
      personality.ai_path = entry.path;
      personality.display_name = getAIPersonalityName(ai); // support Show AI Personality Names mod
      var rng = battleRng && battleRng.stream("landing_coop_ai", entry.slot);

      armies.push({
        slots: [
          {
            ai: true,
            name: entry.name,
            commander: entry.commander + entry.tag,
            landing_policy: (rng
              ? rng.shuffle(landingOptions)
              : _.shuffle(landingOptions))[0],
          },
        ],
        color: _.cloneDeep(entry.colour),
        econ_rate: gwoAI.subcommanderEconRate,
        personality: personality,
        spec_tag: entry.tag,
        alliance_group: 1,
      });
    });
  };

  // Under per-player tech, each co-op AI player's Sub Commanders, built as a
  // viewer's are, on its tag and reading its own tree. Coloured after every
  // human's: options.colourStart is the first one's place in
  // referee_coop.getOrderedSubcommanders. options: playerFaction,
  // playerColor, colourStart. See coop.md, "AI players' tech".
  var setupCoopAiSubcommanders = function (coopAis, armies, options) {
    var colourPosition = options.colourStart;

    _.forEach(coopAis, function (entry) {
      if (!entry.perPlayer) {
        return;
      }

      var saved = entry.inventory;
      var built = perPlayerTech.buildViewerSubcommanderArmies({
        subcommanderTech: subcommanderTech,
        gwoColour: gwoColour,
        refereeCoop: refereeCoop,
        playerInventory: {
          cards: _.constant(saved.cards || []),
          minions: _.constant(saved.minions || []),
        },
        playerTag: entry.tag,
        playerCommander: entry.commander,
        playerFaction: options.playerFaction,
        playerColor: options.playerColor,
        viewerAiPath: gwoAI.getSubcommanderPathForViewer(
          saved,
          entry.tag,
          entry.race
        ),
        subcommanderEconRate: gwoAI.subcommanderEconRate,
        colourPosition: colourPosition,
        resolvePersonality: function (minion) {
          return gwoPersonality.resolve(minion, {
            side: "ally",
            faction: options.playerFaction,
            brain: gwoAI.aiInUse("subcommander", entry.race),
            penchantTags: gwoAI.penchantTags(minion.penchantName),
          });
        },
        replicateAlly: replicateAlly.armyParams(
          { tag: entry.tag, inventory: saved },
          options.playerFaction,
          gwoAI,
          gwoPersonality
        ),
      });

      colourPosition = built.colourPosition;
      _.forEach(built.armies, function (army) {
        armies.push(army);
      });
    });
  };

  return {
    getAIPersonalityName: getAIPersonalityName,
    setAIPath: setAIPath,
    setupAlliedCommanders: setupAlliedCommanders,
    setupPrimaryAiAndMinions: setupPrimaryAiAndMinions,
    setupFfaAis: setupFfaAis,
    setupCoopAiArmies: setupCoopAiArmies,
    setupCoopAiSubcommanders: setupCoopAiSubcommanders,
  };
});
