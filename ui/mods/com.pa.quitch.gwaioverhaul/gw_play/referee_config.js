// Battle-config referee: assembles the launch config (armies, planets, game
// modes). Glue - the measured half is gw_play/referee_config_setup.js.
define([
  "coui://ui/mods/com.pa.quitch.gwaioverhaul/shared/ai.js",
  "coui://ui/mods/com.pa.quitch.gwaioverhaul/shared/cards.js",
  "coui://ui/mods/com.pa.quitch.gwaioverhaul/gw_play/referee_coop.js",
  "coui://ui/mods/com.pa.quitch.gwaioverhaul/gw_play/referee_config_setup.js",
  "coui://ui/mods/com.pa.quitch.gwaioverhaul/gw_play/gwo_streams.js",
  "coui://ui/mods/com.pa.quitch.gwaioverhaul/shared/gwo_biomes.js",
  "coui://ui/mods/com.pa.quitch.gwaioverhaul/shared/gwo_flat_planets.js",
  "coui://ui/mods/com.pa.quitch.gwaioverhaul/shared/replicate_stars.js",
], function (
  gwoAI,
  gwoCards,
  refereeCoop,
  configSetup,
  gwoStreams,
  gwoBiomes,
  gwoFlatPlanets,
  replicateStars
) {
  var setupAlliedCommanders = configSetup.setupAlliedCommanders;
  var setupPrimaryAiAndMinions = configSetup.setupPrimaryAiAndMinions;
  var setupFfaAis = configSetup.setupFfaAis;
  var setupCoopAiArmies = configSetup.setupCoopAiArmies;
  var setupCoopAiSubcommanders = configSetup.setupCoopAiSubcommanders;

  // The system came from another mod, so this is a trust boundary: a biome the
  // server cannot load hangs every player at loading. See galaxy.md.
  var loadablePlanets = function (planets, systemName, served) {
    _.forEach(planets, function (planet) {
      var generator = gwoBiomes.generatorOf(planet);
      var biome = gwoBiomes.planetBiome(planet);
      if (
        generator &&
        !gwoBiomes.isStockBiome(biome) &&
        !_.has(served || {}, biome)
      ) {
        console.warn(
          "gwoRefereeConfig: '" +
            systemName +
            "' uses biome '" +
            biome +
            "', which the Galactic War server cannot load; using '" +
            gwoBiomes.FALLBACK_BIOME +
            "' instead"
        );
        generator.biome = gwoBiomes.FALLBACK_BIOME;
      }
    });
    return planets;
  };

  // A war made with --flat-maps, fought without it. See galaxy.md, "Flat
  // planets".
  var spherePlanets = function (planets, systemName) {
    _.forEach(planets, function (planet) {
      if (gwoFlatPlanets.planetIsFlat(planet)) {
        console.warn(
          "gwoRefereeConfig: '" +
            systemName +
            "' has a flat planet, which needs the game launched with --flat-maps; fighting it as a sphere of the same area instead"
        );
        gwoFlatPlanets.toSphere(planet);
      }
    });
    return planets;
  };

  var glassPlanets = function (planets) {
    var unglassableBiome = ["moon", "asteroid", "gas", "metal"];
    _.forEach(planets, function (planet) {
      if (!_.includes(unglassableBiome, planet.generator.biome)) {
        planet.generator.biome = "moon";
      }
    });
    return planets;
  };

  var floodPlanets = function (planets) {
    _.forEach(planets, function (planet) {
      var floodPlanet =
        !planet.generator.waterHeight || planet.generator.waterHeight < 50;
      if (floodPlanet) {
        planet.generator.waterHeight = 50;
      }
    });
    return planets;
  };

  var modifyPlanets = function (
    inventory,
    planets,
    game,
    systemName,
    served,
    flatMaps
  ) {
    // A Replicate star's moon is fought as generated. See galaxy.md,
    // "Replicate stars".
    var asGenerated = replicateStars.isReplicateStar(
      gwoAI.originSettings(game),
      game.currentStar()
    );
    var canGlassPlanets =
      !asGenerated &&
      gwoCards.anyPlayerHasCard(
        inventory,
        "gwaio_enable_orbitalbombardment",
        game
      );
    var canFloodPlanets =
      !asGenerated &&
      (gwoCards.anyPlayerHasCard(inventory, "gwaio_enable_tsunami", game) ||
        gwoCards.anyPlayerHasCard(inventory, "gwaio_start_naval", game));

    planets = loadablePlanets(planets, systemName, served);
    if (!flatMaps) {
      planets = spherePlanets(planets, systemName);
    }
    if (canGlassPlanets) {
      planets = glassPlanets(planets);
    }
    if (canFloodPlanets) {
      planets = floodPlanets(planets);
    }

    return planets;
  };

  return function () {
    var self = this;

    var game = self.game();
    var inventory = game.inventory();
    var cards = inventory.cards();
    var connectedPlayerCards = gwoCards.getAllConnectedPlayerCards(
      inventory,
      game
    );
    var playerTag = ".player";
    var armies = [
      {
        slots: [{ name: model.displayName() || "Player" }],
        color: inventory.getTag("global", "playerColor"),
        econ_rate: 1,
        spec_tag: playerTag,
        alliance_group: 1,
      },
    ];
    var galaxy = game.galaxy();
    var currentStar = galaxy.stars()[game.currentStar()];
    // A copy: the planet changes below are the battle's, not the war's.
    var battleSystem = _.cloneDeep(currentStar.system());
    var ai = currentStar.ai();
    // Keyed on the turn as well as the star, so retrying a lost battle still
    // reshuffles - loseTurn does not advance the turn, so the retry needs
    // another move. See galaxy.md, "Play-scene streams".
    var battleRng = gwoStreams.battleRng(
      gwoStreams.warRng(gwoAI.originSettings(game)),
      game.currentStar(),
      game.stats().turns()
    );
    var aiTag = gwoAI.aiTags(ai);
    var coopAis = self.coopAis || [];
    var aiInventories = refereeCoop.launchAiInventories(coopAis);

    setupAlliedCommanders(
      inventory.minions(),
      cards,
      armies,
      inventory,
      playerTag,
      0,
      battleRng
    );

    // The ally is coloured after every player's subcommanders, viewers' included,
    // so it never shifts one the war panel is already showing. See coop.md.
    if (!_.isUndefined(ai.ally)) {
      setupAlliedCommanders(
        [ai.ally],
        cards,
        armies,
        inventory,
        playerTag,
        refereeCoop.getOrderedSubcommanders(
          inventory,
          game,
          undefined,
          aiInventories,
          self.viewerInventories
        ).length,
        battleRng,
        { ffa: !_.isEmpty(ai.foes) }
      );
    }

    setupPrimaryAiAndMinions(
      ai,
      connectedPlayerCards,
      aiTag,
      armies,
      battleRng
    );
    setupFfaAis(ai.foes, aiTag, armies, battleRng);
    battleSystem.planets = modifyPlanets(
      inventory,
      battleSystem.planets,
      game,
      battleSystem.name,
      self.biomeServed,
      self.flatMaps
    );

    var config = {
      files: self.files(),
      armies: armies,
      player: {
        commander: inventory.getTag("global", "commander"),
      },
      system: battleSystem,
      land_anywhere:
        ai.landAnywhere ||
        gwoCards.anyPlayerHasCard(inventory, "gwaio_enable_landanywhere", game),
      bounty_mode:
        ai.bountyMode ||
        gwoCards.anyPlayerHasCard(inventory, "gwaio_enable_bounties", game),
      bounty_value: gwoAI.bountyValue(ai),
      sudden_death_mode:
        ai.suddenDeath ||
        gwoCards.anyPlayerHasCard(inventory, "gwaio_enable_suddendeath", game),
      eradication_mode:
        ai.eradicationMode ||
        gwoCards.anyPlayerHasCard(inventory, "gwaio_enable_eradication", game),
      eradication_mode_sub_commanders: ai.eradicationModeSubCommanders,
      eradication_mode_factories: ai.eradicationModeFactories,
      eradication_mode_fabricators: ai.eradicationModeFabbers,
    };

    _.forEach(config.armies, function (army) {
      _.forEach(army.slots, function (slot) {
        if (slot.ai) {
          slot.commander += army.spec_tag;
        }
      });
    });
    config.player.commander += playerTag;
    setupCoopAiArmies(coopAis, config.armies, battleRng, {
      playerFaction: inventory.getTag("global", "playerFaction"),
      ffa: !_.isEmpty(ai.foes),
    });
    // After every human's in the colour sequence, before the star's ally.
    setupCoopAiSubcommanders(coopAis, config.armies, {
      playerFaction: inventory.getTag("global", "playerFaction"),
      playerColor: inventory.getTag("global", "playerColor"),
      colourStart: refereeCoop.getOrderedSubcommanders(
        inventory,
        game,
        undefined,
        [],
        self.viewerInventories
      ).length,
    });
    // Store the game in the config for diagnostic purposes.
    config.gw = game.save();
    self.config(config);
  };
});
