// Per-player tech in co-op, installed over stock's apply by
// gw_play/per_player_tech_install.js. The validation is the measured
// gw_play/per_player_tech.js. It builds viewers' subcommanders as the host's
// referee builds its own: the personality rebuilt from the minion's recorded id,
// GWO's Sub Commander econ rate, and colours that continue the player-faction
// sequence where stock leaves them on colliding raw faction colours. See
// shadowing.md.
define([
  "shared/gw_common",
  "shared/gw_inventory",
  "coui://ui/mods/com.pa.quitch.gwaioverhaul/shared/units.js",
  "coui://ui/mods/com.pa.quitch.gwaioverhaul/shared/ai.js",
  "coui://ui/mods/com.pa.quitch.gwaioverhaul/gw_play/referee_coop.js",
  "coui://ui/mods/com.pa.quitch.gwaioverhaul/shared/referee_subcommander_tech.js",
  "coui://ui/mods/com.pa.quitch.gwaioverhaul/shared/referee_ai_paths.js",
  "coui://ui/mods/com.pa.quitch.gwaioverhaul/gw_play/specs.js",
  "coui://ui/mods/com.pa.quitch.gwaioverhaul/gw_play/spec_cache.js",
  "coui://ui/mods/com.pa.quitch.gwaioverhaul/gw_play/commander_colour.js",
  "coui://ui/mods/com.pa.quitch.gwaioverhaul/gw_play/per_player_tech.js",
  "coui://ui/mods/com.pa.quitch.gwaioverhaul/gw_play/referee_game_file_paths.js",
  "coui://ui/mods/com.pa.quitch.gwaioverhaul/shared/races.js",
  "coui://ui/mods/com.pa.quitch.gwaioverhaul/gw_play/race_cells.js",
  "coui://ui/mods/com.pa.quitch.gwaioverhaul/shared/unit_cells.js",
  "coui://ui/mods/com.pa.quitch.gwaioverhaul/shared/ai_personality.js",
  "coui://ui/mods/com.pa.quitch.gwaioverhaul/shared/replicate_ally.js",
  "coui://ui/mods/com.pa.quitch.gwaioverhaul/gw_play/unit_tech.js",
], function (
  GW,
  GWInventory,
  gwoUnit,
  gwoAI,
  refereeCoop,
  subcommanderTech,
  refereeAIPaths,
  gwoSpecs,
  gwoSpecCache,
  gwoColour,
  perPlayerTech,
  gameFilePaths,
  gwoRaces,
  gwoRaceCells,
  unitCells,
  gwoPersonality,
  replicateAlly,
  gwoUnitTech
) {
  var getPlayerTagGivenIndex = perPlayerTech.getPlayerTagGivenIndex;
  var stripKnownSpecTag = perPlayerTech.stripKnownSpecTag;
  var getViewerSubcommanderAiPath = perPlayerTech.getViewerSubcommanderAiPath;
  var buildViewerSubcommanderArmies =
    perPlayerTech.buildViewerSubcommanderArmies;
  var validatePerPlayerTechInputs = perPlayerTech.validatePerPlayerTechInputs;

  // The viewer's inventory as the hire applied it. A viewer outside the hire's
  // list fails the client check below, and a hire that applied none (stock's)
  // leaves the record's. See coop.md, "Records at launch".
  var loadInventoryFromRecord = function (referee, client, record) {
    var key = refereeCoop.clientKey(client.id, client.name);
    var applied = _.find(referee.viewerInventories, function (viewer) {
      return (
        refereeCoop.clientKey(viewer.client.id, viewer.client.name) === key
      );
    });
    var inventory = new GWInventory();
    // GWO - a JSON copy, as lodash 3's cloneDeep is quadratic in what it copies
    inventory.load(
      JSON.parse(JSON.stringify(applied ? applied.inventory : record.inventory))
    );
    return inventory;
  };

  // GWO - the race comes off the player's own inventory, which is the host's
  // under Separate races off and the viewer's own under it on: their units and
  // mods follow the race's capability cells the way the host's do, and their
  // map is their ally brain's with the race's merged over it, MLA's included.
  // An MLA viewer's cells are its add-on cells, undefined while no add-on is
  // mounted. See races.md and coop.md.
  var generateUnitSpecsForPlayer = function (inventory, playerTag) {
    var done = $.Deferred();
    var race = gwoRaces.raceOf(inventory);
    var isMla = gwoRaces.isMla(race);
    var cellsLoad = gwoRaceCells.indexFor(race);
    var brain = gwoAI.aiInUse("subcommander", race);
    var source = gwoAI.getAIPathSource("subcommander", race, inventory);
    // Every path that can fail ends here, so a viewer's failed read rejects
    // rather than hanging the launch. See architecture.md, "Battle launch".
    var fail = function (error) {
      console.error(
        "Galactic War Overhaul (GWO): viewer specs failed for " +
          playerTag +
          ": " +
          gameFilePaths.describeError(error)
      );
      done.reject(error);
    };
    var buildFiles = function (cells, maps) {
      var playerAIUnitMap = GW.specs.genAIUnitMap(maps.classic, playerTag);
      var playerX1AIUnitMap = GW.specs.genAIUnitMap(maps.x1, playerTag);
      var plan = gameFilePaths.specPlan({
        units: inventory.units(),
        removed: inventory.removedUnits(),
        extra: model.gwoSpecs,
        cells: cells,
        race: race,
        isMla: isMla,
        commanders: [inventory.getTag("global", "commander")].concat(
          _.pluck(
            _.reject(inventory.minions(), replicateAlly.isAlly),
            "commander"
          )
        ),
        unitCells: unitCells,
        gwoRaces: gwoRaces,
      });

      // The same cache the game-files referee filled, so a viewer's specs cost
      // no second fetch of what the host's pass already read. See specs.md.
      return gwoSpecCache
        .genUnitSpecs(plan.specs, playerTag, {
          fetch: gameFilePaths.specFetch,
        })
        .then(function (playerSpecFiles) {
          // Only viewers reach here - apply() generates from index 1 - so the
          // host's .player files are never built by this path.
          var playerScopedPath = getViewerSubcommanderAiPath(
            refereeAIPaths,
            subcommanderTech,
            brain,
            inventory,
            playerTag,
            race
          );
          var playerFilesClassic = {};
          var playerFilesX1 = {};
          playerFilesClassic[
            playerScopedPath + "unit_maps/ai_unit_map.json" + playerTag
          ] = playerAIUnitMap;
          playerFilesX1[
            playerScopedPath + "unit_maps/ai_unit_map_x1.json" + playerTag
          ] = playerX1AIUnitMap;

          var playerFiles = _.assign(
            {},
            playerFilesClassic,
            playerFilesX1,
            playerSpecFiles
          );
          var has = function (file) {
            return Object.prototype.hasOwnProperty.call(
              playerSpecFiles,
              file + playerTag
            );
          };
          var mods = gwoRaces.modsFor(race, inventory.mods(), cells, has);
          gwoUnitTech.apply(gwoSpecs, playerFiles, mods, playerTag);
          // A pass of its own: the retag's replace would flatten the commander
          // before the army's base_commander mods run. See specs.md.
          if (plan.retagMods.length) {
            gwoSpecs.mod(playerFiles, plan.retagMods, playerTag);
          }
          done.resolve(playerFiles);
        });
    };

    // Native from here on: the cells are a native Promise (see
    // constraints.md), and a native callback that throws rejects where a
    // jQuery one would hang. Cells that fail to build are logged and the
    // viewer continues without them; a map read, a throw in buildFiles, or a
    // spec fetch that fails rejects through fail.
    cellsLoad
      .then(null, function (error) {
        console.error(
          "gwoRaces: cells not built for " +
            race +
            ": " +
            gameFilePaths.describeError(error)
        );
        return undefined;
      })
      .then(function (cells) {
        return gameFilePaths
          .armyUnitMaps({
            race: race,
            brain: brain,
            source: source,
            cells: cells,
            unitCells: unitCells,
            gwoRaces: gwoRaces,
          })
          .then(function (maps) {
            return buildFiles(cells, maps);
          });
      })
      .then(null, fail);

    return done.promise();
  };

  // Runs after the co-op referee, which leaves config.armies holding one non-AI
  // army per connected client. Writes each army's spec_tag, commander and
  // player_config, plus the per_player_tech_ready/_tags later launch steps read.
  // The input contract lives in validatePerPlayerTechInputs.
  var apply = function (referee, options) {
    var done = $.Deferred();

    var validation = validatePerPlayerTechInputs(referee, options);
    if (!validation.ok) {
      // Only writeFailure is a genuine failure. The rest are benign no-ops that
      // still resolve success.
      if (validation.writeFailure) {
        console.error(validation.message);
        validation.config.per_player_tech_ready = false;
        referee.config(validation.config);
      } else {
        console.warn(validation.message);
      }
      done.resolve(validation.resolveValue);
      return done.promise();
    }

    var context = validation.context;
    var config = context.config;
    var connectedClients = context.connectedClients;
    var humanArmies = context.humanArmies;
    var files = context.files;
    var game = context.game;
    var inventory = context.inventory;
    var player = context.player;
    var playerColor = context.playerColor;
    var playerCount = context.playerCount;

    var playerTags = _.map(_.range(0, playerCount), getPlayerTagGivenIndex);

    var baseCommander = context.baseCommander;

    var playerInventories = [];
    var playerCommanders = [];
    playerInventories[0] = inventory;
    playerCommanders[0] = baseCommander;

    // A failure here fails the whole referee: a fight where some player is
    // missing their tech is not worth launching.

    for (
      var clientIndex = 1;
      clientIndex < connectedClients.length;
      clientIndex++
    ) {
      var connectedClient = connectedClients[clientIndex];
      var inventoryDataRecord =
        game.findCoopPlayerInventoryData(connectedClient);

      if (!inventoryDataRecord) {
        console.error(
          "[GW COOP] Missing co-op player inventory data for client " +
            JSON.stringify(connectedClient)
        );
        config.per_player_tech_ready = false;
        referee.config(config);
        done.resolve(false);
        return done.promise();
      }

      if (
        !_.isString(inventoryDataRecord.commander) ||
        !inventoryDataRecord.inventory
      ) {
        console.error(
          "[GW COOP] Invalid co-op player inventory data for client " +
            JSON.stringify(connectedClient)
        );
        config.per_player_tech_ready = false;
        referee.config(config);
        done.resolve(false);
        return done.promise();
      }

      var loadedInventory = loadInventoryFromRecord(
        referee,
        connectedClient,
        inventoryDataRecord
      );
      playerInventories[clientIndex] = loadedInventory;
      playerCommanders[clientIndex] = stripKnownSpecTag(
        inventoryDataRecord.commander
      );
    }

    // GWO - only GWO's hire numbers viewer trees and records their list.
    if (_.isArray(referee.hireClientKeys)) {
      var clientMismatch = perPlayerTech.describeClientMismatch(
        referee.hireClientKeys,
        _.map(_.rest(connectedClients), function (client) {
          return refereeCoop.clientKey(client.id, client.name);
        })
      );
      if (clientMismatch) {
        console.error(
          "[GW COOP] Connected players differ from the referee's hire, " +
            clientMismatch
        );
        config.per_player_tech_ready = false;
        referee.config(config);
        done.resolve(false);
        return done.promise();
      }
    }

    var playerSpecPromises = [];

    // We've already generated the .player tag, so we just need to generate subsequent tags.
    for (var i = 1; i < playerTags.length; i++) {
      var thisPlayersInventory = playerInventories[i];
      playerSpecPromises.push(
        generateUnitSpecsForPlayer(thisPlayersInventory, playerTags[i])
      );
    }

    // Stock aborts the launch, with its own log line and launchingFight
    // cleared, when this resolves false; a rejection would hang it. So a
    // viewer whose specs failed resolves false here rather than rejecting,
    // unlike the hire. See architecture.md, "Battle launch".
    var fail = function (error) {
      console.error(
        "[GW COOP] viewer specs not generated: " +
          gameFilePaths.describeError(error)
      );
      config.per_player_tech_ready = false;
      referee.config(config);
      done.resolve(false);
    };

    var ok = function () {
      var thisPlayersFiles = Array.prototype.slice.call(arguments);
      var generatedFiles = {};

      for (var element of thisPlayersFiles) {
        _.assign(generatedFiles, element);
      }

      var mergedFiles = _.assign({}, files, generatedFiles);

      referee.files(mergedFiles);
      config.files = mergedFiles;

      // Viewers' subcommanders continue the colour sequence the main referee
      // started. Without this they take their raw faction colour and collide.
      var playerFaction = inventory.getTag("global", "playerFaction");
      var colourPosition = inventory.minions().length;

      _.forEach(humanArmies, function (army, index) {
        army.spec_tag = playerTags[index];

        // Safe only because per-player tech forces unshared armies, so each
        // army has exactly one commander.
        army.commander = playerCommanders[index] + playerTags[index];
        army.player_config = _.assign({}, player, {
          commander: army.commander,
        });

        var thisPlayersInventory = playerInventories[index];
        var viewerRace = gwoRaces.raceOf(thisPlayersInventory);
        var viewerAiPath = getViewerSubcommanderAiPath(
          refereeAIPaths,
          subcommanderTech,
          gwoAI.aiInUse("subcommander", viewerRace),
          thisPlayersInventory,
          playerTags[index],
          viewerRace
        );
        var viewerSubcommanders = buildViewerSubcommanderArmies({
          subcommanderTech: subcommanderTech,
          gwoColour: gwoColour,
          refereeCoop: refereeCoop,
          playerInventory: thisPlayersInventory,
          playerTag: playerTags[index],
          playerCommander: playerCommanders[index],
          playerFaction: playerFaction,
          playerColor: playerColor,
          viewerAiPath: viewerAiPath,
          subcommanderEconRate: gwoAI.subcommanderEconRate,
          colourPosition: colourPosition,
          // As the host's referee resolves its own Sub Commanders.
          resolvePersonality: function (minion) {
            return gwoPersonality.resolve(minion, {
              side: "ally",
              faction: playerFaction,
              brain: gwoAI.aiInUse("subcommander", viewerRace),
              penchantTags: gwoAI.penchantTags(minion.penchantName),
            });
          },
          replicateAlly: replicateAlly.armyParams(
            { tag: playerTags[index], inventory: thisPlayersInventory },
            playerFaction,
            gwoAI,
            gwoPersonality
          ),
        });
        colourPosition = viewerSubcommanders.colourPosition;
        _.forEach(viewerSubcommanders.armies, function (subcommanderArmy) {
          config.armies.push(subcommanderArmy);
        });
      });

      config.per_player_tech_ready = true;
      config.per_player_tech_tags = playerTags;
      referee.config(config);
      done.resolve(true);
    };

    // A jQuery callback that throws hangs rather than rejects, so the
    // synchronous body is guarded the way the host referee's prelude is.
    $.when.apply($, playerSpecPromises).then(function () {
      try {
        ok.apply(null, arguments);
      } catch (error) {
        fail(error);
      }
    }, fail);
    return done.promise();
  };

  return {
    apply: apply,
  };
});
