define([
  "coui://ui/mods/com.pa.quitch.gwaioverhaul/shared/ai.js",
  "coui://ui/mods/com.pa.quitch.gwaioverhaul/shared/cards.js",
  "coui://ui/mods/com.pa.quitch.gwaioverhaul/shared/referee_ai_paths.js",
  "coui://ui/mods/com.pa.quitch.gwaioverhaul/gw_play/referee_coop.js",
  "coui://ui/mods/com.pa.quitch.gwaioverhaul/shared/races.js",
  "coui://ui/mods/com.pa.quitch.gwaioverhaul/gw_play/referee_game_file_paths.js",
  "coui://ui/mods/com.pa.quitch.gwaioverhaul/shared/unit_cells.js",
  "coui://ui/mods/com.pa.quitch.gwaioverhaul/shared/race_trees.js",
  "coui://ui/mods/com.pa.quitch.gwaioverhaul/shared/race_ai_mods.js",
  "coui://ui/mods/com.pa.quitch.gwaioverhaul/gw_play/race_cells.js",
  "coui://ui/mods/com.pa.quitch.gwaioverhaul/shared/replicate_ally.js",
], function (
  gwoAI,
  gwoCard,
  refereeAIPaths,
  refereeCoop,
  gwoRaces,
  gameFilePaths,
  unitCells,
  raceTrees,
  raceAiMods,
  raceCells,
  replicateAlly
) {
  // The walk append, prepend and replace share. A build entry for toBuild that
  // carries idToMod (and refId/refValue, when given) is the target; otherwise
  // every test in its build_conditions that refId/refValue or matchAll selects
  // is. onBuild(build) and onTest(test) do the write.
  var forEachMatchingTarget = function (
    json,
    toBuild,
    idToMod,
    refId,
    refValue,
    matchAll,
    onBuild,
    onTest
  ) {
    _.forEach(json.build_list, function (build) {
      if (build.to_build !== toBuild) {
        return;
      }

      var validMatch =
        (_.isUndefined(refId) || _.isEqual(build[refId], refValue)) &&
        Object.prototype.hasOwnProperty.call(build, idToMod);

      if (validMatch) {
        onBuild(build);
        return;
      }

      _.forEach(build.build_conditions, function (testArray) {
        _.forEach(testArray, function (test) {
          var testMatches =
            matchAll || (!_.isUndefined(refId) && test[refId] === refValue);
          if (testMatches) {
            onTest(test);
          }
        });
      });
    });
  };

  // A non-finite number counts as no value: JSON writes it as null.
  var hasValue = function (value) {
    return (
      value !== null &&
      !_.isUndefined(value) &&
      !(_.isNumber(value) && !_.isFinite(value))
    );
  };

  // `+` extends a string with a string and a number with a finite number. Any
  // other pair would be coerced, so the field is left as it is.
  var canExtend = function (target, idToMod, value) {
    var current = target[idToMod];
    return (
      typeof current === typeof value &&
      (_.isString(value) || _.isFinite(value))
    );
  };

  var TEST_TYPE_FIELDS = ["unit_type_string0", "unit_type_string1"];
  var TYPE_NAME = /^\w+$/;

  // Build expressions name a type bare: Structure, not UNITTYPE_Structure.
  var isTypeName = function (name) {
    return (
      _.isString(name) &&
      TYPE_NAME.test(name) &&
      !_.startsWith(name, "UNITTYPE_")
    );
  };

  var rewriteField = function (holder, field, rewrite) {
    if (holder && _.isString(holder[field])) {
      holder[field] = rewrite(holder[field]);
    }
  };

  var rewriteTests = function (testArray, rewrite) {
    _.forEach(testArray, function (test) {
      _.forEach(TEST_TYPE_FIELDS, function (field) {
        rewriteField(test, field, rewrite);
      });
    });
  };

  // Every unit type expression of every build: its tests' and its placement
  // rules' unit counts.
  var rewriteUnitTypes = function (json, rewrite) {
    _.forEach(json.build_list, function (build) {
      _.forEach(build.build_conditions, function (testArray) {
        rewriteTests(testArray, rewrite);
      });
      var placement = build.placement_rules;
      _.forEach(placement && placement.unit_count_rules, function (rule) {
        rewriteField(rule, "unit_type_string", rewrite);
      });
    });
  };

  // `json` is a parameter, not a closure capture, so this table is built once
  // at module load rather than per applyAiMods call.
  var aiModOps = {
    append: function (
      json,
      value,
      toBuild,
      idToMod,
      refId,
      refValue,
      matchAll
    ) {
      if (!hasValue(value)) {
        return;
      }
      forEachMatchingTarget(
        json,
        toBuild,
        idToMod,
        refId,
        refValue,
        matchAll,
        function (build) {
          if (_.isArray(build[idToMod])) {
            build[idToMod] = build[idToMod].concat(_.cloneDeep(value));
          } else if (canExtend(build, idToMod, value)) {
            build[idToMod] += value;
          }
        },
        function (test) {
          if (_.isArray(test[idToMod])) {
            test[idToMod] = test[idToMod].concat(_.cloneDeep(value));
          } else if (canExtend(test, idToMod, value)) {
            test[idToMod] += value;
          }
        }
      );
    },
    prepend: function (
      json,
      value,
      toBuild,
      idToMod,
      refId,
      refValue,
      matchAll
    ) {
      if (!hasValue(value)) {
        return;
      }
      // Separate from `value`: one descriptor can match both array and string
      // targets, so coercing the parameter in place corrupts the later ones.
      var arrayValue = _.isArray(value) ? value : [value];

      forEachMatchingTarget(
        json,
        toBuild,
        idToMod,
        refId,
        refValue,
        matchAll,
        function (build) {
          if (_.isArray(build[idToMod])) {
            build[idToMod] = _.cloneDeep(arrayValue).concat(build[idToMod]);
          } else if (canExtend(build, idToMod, value)) {
            build[idToMod] = value + build[idToMod];
          }
        },
        function (test) {
          if (_.isArray(test[idToMod])) {
            test[idToMod] = _.cloneDeep(arrayValue).concat(test[idToMod]);
          } else if (canExtend(test, idToMod, value)) {
            test[idToMod] = value + test[idToMod];
          }
        }
      );
    },
    replace: function (
      json,
      value,
      toBuild,
      idToMod,
      refId,
      refValue,
      matchAll
    ) {
      forEachMatchingTarget(
        json,
        toBuild,
        idToMod,
        refId,
        refValue,
        matchAll,
        function (build) {
          build[idToMod] = _.cloneDeep(value);
        },
        function (test) {
          if (Object.prototype.hasOwnProperty.call(test, idToMod)) {
            test[idToMod] = _.cloneDeep(value);
          }
        }
      );
    },
    // `value` is unused: this deletes the key rather than writing one.
    unset: function (json, value, toBuild, idToMod, refId, refValue, matchAll) {
      forEachMatchingTarget(
        json,
        toBuild,
        idToMod,
        refId,
        refValue,
        matchAll,
        function (build) {
          delete build[idToMod];
        },
        function (test) {
          delete test[idToMod];
        }
      );
    },
    remove: function (json, value, toBuild) {
      _.forEach(json.build_list, function (build) {
        if (build.to_build !== toBuild) {
          return;
        }

        _.forEach(build.build_conditions, function (testArray) {
          _.remove(testArray, function (object) {
            return _.isEqual(object, value);
          });
        });
      });
    },
    new: function (json, value, toBuild, idToMod) {
      _.forEach(json.build_list, function (build) {
        if (build.to_build !== toBuild) {
          return;
        }

        if (idToMod) {
          _.forEach(build.build_conditions, function (testArray) {
            testArray.push(_.cloneDeep(value));
          });
        } else if (_.isArray(build.build_conditions)) {
          build.build_conditions.push(_.cloneDeep(value));
        }
      });
    },
    // value: { builders: [...], except: [...] }. Zeroes every build whose
    // builders all sit in value.builders, bar the to_builds in value.except.
    silence: function (json, value) {
      _.forEach(json.build_list, function (build) {
        var inScope =
          _.isArray(build.builders) &&
          build.builders.length &&
          _.every(build.builders, function (builder) {
            return _.includes(value.builders, builder);
          });
        if (inScope && !_.includes(value.except, build.to_build)) {
          build.priority = 0;
        }
      });
    },
    // value: { type, also }. Every whole-word type in a build's unit type
    // expressions becomes "(type | also)". A group already written is kept,
    // so a repeat counts the same units.
    widen: function (json, value) {
      if (!value || !isTypeName(value.type) || !isTypeName(value.also)) {
        return;
      }
      var group = "(" + value.type + " | " + value.also + ")";
      var word = new RegExp("\\b" + value.type + "\\b", "g");
      rewriteUnitTypes(json, function (expression) {
        return _.map(expression.split(group), function (part) {
          return part.replace(word, group);
        }).join(group);
      });
    },
    // template only
    squad: function (json, value, toBuild) {
      var template = json.platoon_templates && json.platoon_templates[toBuild];
      if (template && _.isArray(template.units)) {
        template.units.push(_.cloneDeep(value));
      }
    },
  };

  // See ai-pipeline.md, "Op order".
  var REF_OPS = ["append", "prepend", "unset"];

  var orderOfOperations = function (mods) {
    var widens = _.partition(mods, { op: "widen" });
    var replaces = _.partition(widens[1], { op: "replace" });
    var qualified = _.partition(replaces[1], function (mod) {
      return _.includes(REF_OPS, mod.op) && !_.isUndefined(mod.refId);
    });
    return replaces[0].concat(qualified[0], qualified[1], widens[0]);
  };

  var applyAiMods = function (json, mods) {
    _.forEach(orderOfOperations(mods), function (mod) {
      if (!Object.prototype.hasOwnProperty.call(aiModOps, mod.op)) {
        console.error("Invalid AI mod operation: " + JSON.stringify(mod));
        return;
      }
      // Descriptors come from third-party cards, and this runs inside a
      // deferred callback where a throw is swallowed rather than rejected, so
      // one bad mod would hang the launch. Matches gw_play/specs.js.
      try {
        aiModOps[mod.op](
          json,
          mod.value,
          mod.toBuild,
          mod.idToMod,
          mod.refId,
          mod.refValue,
          mod.matchAll
        );
      } catch (e) {
        console.error(
          "applyAiMods: op threw, skipping mod " +
            JSON.stringify(mod) +
            ": " +
            ((e && e.stack) || e)
        );
      }
    });
  };

  var getRefereeInventoryAiMods = gwoAI.getInventoryAiMods;

  // As getInventoryAiMods reads aiMods: an observable on the host's, an array
  // on a record's.
  var getRefereeInventoryMods = function (inventory) {
    if (_.isFunction(inventory.mods)) {
      return inventory.mods();
    }

    return inventory.mods || [];
  };

  // Every other player's inventory: the hire's viewers' (ref.viewerInventories)
  // and, under per-player tech, its co-op AI players' (ref.coopAis).
  var getConnectedClientInventories = function (viewers, coopAis) {
    return _.pluck(
      (viewers || []).concat(refereeCoop.launchAiInventories(coopAis)),
      "inventory"
    );
  };

  var getConnectedClientAiMods = function (viewers, coopAis) {
    var connectedClientAiMods = [];

    _.forEach(
      getConnectedClientInventories(viewers, coopAis),
      function (inventory) {
        connectedClientAiMods = connectedClientAiMods.concat(
          getRefereeInventoryAiMods(inventory)
        );
      }
    );

    return connectedClientAiMods;
  };

  var getInventoryWithAllPlayerAiMods = function (inventory, viewers, coopAis) {
    var allPlayerAiMods = getRefereeInventoryAiMods(inventory).concat(
      getConnectedClientAiMods(viewers, coopAis)
    );

    return {
      aiMods: function () {
        return allPlayerAiMods;
      },
    };
  };

  var whichAIsAreBeingModified = function (clusterPresence, inventory) {
    var ai = gwoAI.currentStarAi(model.game());
    var guardians = ai.mirrorMode;

    if (
      !_.isEmpty(getRefereeInventoryAiMods(inventory)) ||
      clusterPresence === "Player"
    ) {
      if (guardians) {
        return "All";
      } else {
        return "SubCommanders";
      }
    }
    return "None";
  };

  var aiTechPath = raceAiMods.AI_TECH_PATH;

  var loadModFilePath = function (mod) {
    var filePath = raceAiMods.loadPath(mod);
    if (_.isUndefined(filePath)) {
      console.error("Invalid AI file type in load mod: " + JSON.stringify(mod));
    }
    return filePath;
  };

  var addApplicableAiLoadModsToFileList = function (
    aiPath,
    fileList,
    inventory,
    aisToModify,
    aiPaths
  ) {
    var isSubCommanderDirectory =
      aiPath === aiPaths.subCommanderSource ||
      aiPaths.enemySource === aiPaths.subCommanderSource;

    if (isSubCommanderDirectory || aisToModify === "All") {
      var aiLoadMods = _.filter(getRefereeInventoryAiMods(inventory), {
        op: "load",
      });

      _.forEach(aiLoadMods, function (file) {
        var filePath = loadModFilePath(file);
        if (filePath) {
          fileList.push(filePath);
        }
      });
    }
  };

  var pathTypeMap = {
    "/fabber_builds/": "fabber",
    "/factory_builds/": "factory",
    "/platoon_builds/": "platoon",
    "/platoon_templates/": "template",
  };

  var isLoadFile = function (filePath) {
    return _.startsWith(filePath, aiTechPath);
  };

  // A platoon build's to_build names a template, not a unit.
  var isUnitBuildList = function (filePath) {
    return (
      _.includes(filePath, "/fabber_builds/") ||
      _.includes(filePath, "/factory_builds/")
    );
  };

  var fileOwner = function (filePath, aiPaths) {
    var aisShareAPath = aiPaths.enemySource === aiPaths.subCommanderSource;

    if (aisShareAPath) {
      return "shared";
    } else if (_.startsWith(filePath, aiPaths.enemySource)) {
      return "enemy";
    }
    return "subcommander";
  };

  var classifyFile = function (filePath, aiPaths) {
    return {
      path: filePath,
      owner: fileOwner(filePath, aiPaths),
      isLoadFile: isLoadFile(filePath),
      inSubCommanderSource: _.startsWith(filePath, aiPaths.subCommanderSource),
    };
  };

  var aiModsInScopeOfFile = function (file, context) {
    if (!context.nonLoadAiMods.length) {
      return [];
    }

    var aiManager =
      _(pathTypeMap)
        .keys()
        .find(function (key) {
          return _.includes(file.path, key);
        }) || "";

    // A file a `load` pulled in from /pa/ai_tech/ is walked like any other,
    // so a card's own descriptors land on its own file unless it opts out.
    return _.filter(context.nonLoadAiMods, function (mod) {
      return (
        mod.type === pathTypeMap[aiManager] &&
        !(file.isLoadFile && mod.treeOnly)
      );
    });
  };

  var rebaseFilePath = function (filePath, destination, sourceLength) {
    return destination + filePath.slice(sourceLength);
  };

  var subCommanderSourceLength = function (file, aiPaths) {
    var sourceLength = 0;

    if (file.isLoadFile) {
      sourceLength = aiTechPath.length;
    } else if (file.owner === "shared") {
      sourceLength = aiPaths.enemySource.length;
    } else if (file.inSubCommanderSource) {
      sourceLength = aiPaths.subCommanderSource.length;
    }

    return sourceLength;
  };

  // A scoped enemy destination (Guardians) needs a full AI file tree so its
  // ai_path lookups resolve inside it. Only subcommander-owned files are excluded.
  var scopedEnemyDestinationPath = function (file, aiPaths) {
    if (
      file.owner === "subcommander" ||
      aiPaths.enemyDestination === aiPaths.enemySource
    ) {
      return null;
    }
    var sourceLength = file.isLoadFile
      ? aiTechPath.length
      : aiPaths.enemySource.length;
    return rebaseFilePath(file.path, aiPaths.enemyDestination, sourceLength);
  };

  var resolveWrites = function (file, context) {
    var aiPaths = context.aiPaths;
    var writes = { cleanCopy: false, filePaths: [], aiMods: [] };

    if (context.aisToModify === "All") {
      if (file.isLoadFile) {
        // File's source is not an AI path so it needs to be copied to the AIs' paths
        writes.filePaths.push(
          rebaseFilePath(
            file.path,
            aiPaths.enemyDestination,
            aiTechPath.length
          ),
          rebaseFilePath(
            file.path,
            aiPaths.subCommanderDestination,
            aiTechPath.length
          )
        );
      }
      writes.aiMods = aiModsInScopeOfFile(file, context);
    } else if (
      context.aisToModify === "SubCommanders" &&
      file.owner !== "enemy"
    ) {
      // A clean copy for enemy AIs, before the JSON is modified. The base
      // pass already wrote this key authoritatively, so re-running it per
      // viewer would reset that write back to pristine. A load file has
      // none: no enemy reads /pa/ai_tech/.
      writes.cleanCopy =
        file.owner === "shared" &&
        !context.forceSubCommanderScope &&
        !file.isLoadFile;
      writes.filePaths.push(
        rebaseFilePath(
          file.path,
          aiPaths.subCommanderDestination,
          subCommanderSourceLength(file, aiPaths)
        )
      );
      writes.aiMods = aiModsInScopeOfFile(file, context);
    }

    // A per-viewer pass never owns the enemy's scoped destination. The base
    // pass writes it once with every connected player's mods combined;
    // recomputing it here would race that write.
    var scopedEnemyPath = context.forceSubCommanderScope
      ? null
      : scopedEnemyDestinationPath(file, aiPaths);
    if (scopedEnemyPath) {
      // A shared source is also the subcommander's own destination, so it must
      // stay in the write list rather than fall to writeConfigFiles' fallback.
      if (_.isEmpty(writes.filePaths) && file.owner === "shared") {
        writes.filePaths.push(file.path);
      }
      writes.filePaths.push(scopedEnemyPath);
    }

    return writes;
  };

  var writeConfigFiles = function (file, context, json, writes) {
    var finalFilePaths = _.isEmpty(writes.filePaths)
      ? [file.path]
      : writes.filePaths;

    if (writes.cleanCopy) {
      context.configFiles[file.path] = _.cloneDeep(json);
    }
    applyAiMods(json, writes.aiMods);
    _.forEach(finalFilePaths, function (finalFilePath) {
      context.configFiles[finalFilePath] = json;
    });
  };

  var clusterOpsForFile = function (filePath) {
    if (!_.includes(filePath, "/factory_builds/")) {
      return [];
    }

    var clusterCommanders = ["SupportPlatform", "SupportCommander"];

    return _.map(clusterCommanders, function (commander) {
      return {
        type: "factory",
        op: "replace",
        toBuild: commander,
        idToMod: "priority",
        value: 0,
        matchAll: true,
      };
    });
  };

  // Relies on the Guardians never being Cluster. See ai-paths.md,
  // "Invariants".
  var writeClusterFile = function (file, context, json, sourceLength) {
    var clusterOps = clusterOpsForFile(file.path);
    var clusterJson = _.cloneDeep(json);
    var clusterFilePath = rebaseFilePath(
      file.path,
      refereeAIPaths.getAIPathDestination(
        "cluster",
        gwoAI.aiInUse("subcommander")
      ),
      sourceLength
    );

    applyAiMods(clusterJson, clusterOps);
    context.configFiles[clusterFilePath] = clusterJson;
  };

  // The enemy branch takes the pre-mod originalJson so an enemy Cluster foe
  // never inherits the subcommander's tech, and skips a /pa/ai_tech/ file
  // outright, since that is the player's tech by definition. The player
  // branch wants it, and so uses the mutated `json`.
  var writeClusterCopy = function (file, context, json, originalJson) {
    var aiPaths = context.aiPaths;

    if (context.clusterPresence === "Player" && file.owner !== "enemy") {
      var sourceLength = file.isLoadFile
        ? aiTechPath.length
        : aiPaths.subCommanderSource.length;
      writeClusterFile(file, context, json, sourceLength);
    } else if (
      context.clusterPresence === "Enemy" &&
      file.owner !== "subcommander" &&
      !file.isLoadFile
    ) {
      writeClusterFile(file, context, originalJson, aiPaths.enemySource.length);
    }
  };

  var writeFileCopies = function (filePath, context, json) {
    // Only writeClusterCopy's enemy branch reads this snapshot.
    var originalJson =
      context.clusterPresence === "Enemy" ? _.cloneDeep(json) : undefined;
    var file = classifyFile(filePath, context.aiPaths);
    var writes = resolveWrites(file, context);

    writeConfigFiles(file, context, json, writes);
    writeClusterCopy(file, context, json, originalJson);
  };

  // Nothing checks a third-party card's load target, so an unreadable one is
  // skipped rather than failing the battle. A failure after the read rejects.
  var skipUnreadableLoadFile = function (filePath, error) {
    if (!isLoadFile(filePath)) {
      throw error;
    }
    console.error(
      "AI file of a load mod not read, skipped: " +
        filePath +
        " (" +
        gameFilePaths.describeError(error) +
        ")"
    );
  };

  var processFile = function (filePath, context) {
    return context.treeCache.getJSON(filePath).then(
      function (json) {
        writeFileCopies(filePath, context, json);
      },
      function (error) {
        skipUnreadableLoadFile(filePath, error);
      }
    );
  };

  // One launch walks the same build trees once per tree and once per connected
  // viewer, so caching keeps that cost flat rather than scaling with co-op size.
  var createTreeCache = function () {
    var listings = {};
    var files = {};
    var cached = function (store, key, produce) {
      if (!Object.prototype.hasOwnProperty.call(store, key)) {
        store[key] = produce(key);
      }
      return store[key];
    };

    // Callers mutate what they are handed, so the cache keeps the pristine
    // result and hands out a copy. Each request is held as a native promise:
    // the engine's never settles a .then() given no error callback when the
    // call fails, and jQuery's lets a callback's throw escape. See
    // ai-pipeline.md, "The tree cache".
    return {
      list: function (aiPath) {
        return cached(listings, aiPath, function (path) {
          return Promise.resolve(api.file.list(path, true));
        }).then(function (fileList) {
          return fileList.slice();
        });
      },
      getJSON: function (filePath) {
        return cached(files, filePath, function (path) {
          return Promise.resolve($.getJSON("coui:/" + path));
        }).then(function (json) {
          return _.cloneDeep(json);
        });
      },
      // Files read before the launch, by path. A path already held keeps its
      // entry.
      seed: function (filesByPath) {
        _.forEach(filesByPath, function (json, filePath) {
          cached(files, filePath, function () {
            return Promise.resolve(json);
          });
        });
      },
    };
  };

  // `request` carries what the whole launch shares (configFiles, aiPaths,
  // clusterPresence, treeCache) alongside the per-call inventory and
  // forceSubCommanderScope. Most of it is passed straight through to the
  // per-file context below.
  var processDirectories = function (aiPath, request) {
    var deferred = $.Deferred();
    var inventory = request.inventory;
    // The listing and every file reject through `fail`. Nothing reads the
    // promise the listing's callback returns, so that callback catches its own.
    var fail = function (error) {
      deferred.reject(error);
    };

    var processList = function (fileList) {
      try {
        var aisToModify = request.forceSubCommanderScope
          ? "SubCommanders"
          : whichAIsAreBeingModified(request.clusterPresence, inventory);
        var nonLoadAiMods = _.reject(getRefereeInventoryAiMods(inventory), {
          op: "load",
        });

        addApplicableAiLoadModsToFileList(
          aiPath,
          fileList,
          inventory,
          aisToModify,
          request.aiPaths
        );

        var context = {
          configFiles: request.configFiles,
          aisToModify: aisToModify,
          aiPaths: request.aiPaths,
          clusterPresence: request.clusterPresence,
          nonLoadAiMods: nonLoadAiMods,
          forceSubCommanderScope: request.forceSubCommanderScope,
          treeCache: request.treeCache,
        };

        var inRaceLayer = raceTrees.raceLayerTest();
        var promises = _.map(fileList, function (filePath) {
          if (
            !_.endsWith(filePath, ".json") ||
            _.includes(filePath, "/neural_networks/") || // AIs fall back to /pa/ai/neural_networks/
            inRaceLayer(filePath) // a race's files belong to its own tree - see races.md
          ) {
            return;
          }

          return processFile(filePath, context);
        });

        Promise.all(promises).then(function () {
          deferred.resolve();
        }, fail);
      } catch (error) {
        fail(error);
      }
    };

    request.treeCache.list(aiPath).then(processList, fail);

    return deferred.promise();
  };

  // Every race tree a battle needs: one per distinct (source, destination),
  // the race's files layered over the brain's base files, written to the
  // race's own root. Each takes the AI mods of the inventories whose mods the
  // MLA tree in its place would take. See races.md, "Race trees".
  var raceTreeJobs = function (game, viewers, coopAis) {
    var inventory = game.inventory();
    var ai = gwoAI.currentStarAi(game);
    var playerRace = gwoRaces.raceOf(inventory);
    var guardians = ai.mirrorMode;
    var everyPlayer = [inventory].concat(
      getConnectedClientInventories(viewers, coopAis)
    );
    var jobs = {};

    // modInventories: whose AI mods the tree takes.
    var add = function (
      type,
      race,
      destination,
      sourceInventory,
      modInventories
    ) {
      if (gwoRaces.isMla(race)) {
        return;
      }
      var brain = gwoAI.aiInUse(type, race);
      var source = gwoAI.getAIPathSource(type, race, sourceInventory);
      var target =
        destination || gwoAI.getAIPathDestination(type, { race: race });
      var tree = raceTrees.treeContext(race, brain, source);
      var inventories = modInventories || [];
      jobs[source + "|" + target] = {
        source: source,
        destination: target,
        live: tree.liveRoot,
        keepLive: raceTrees.liveFilter(tree),
        overridesBrain: raceTrees.liveOverrideFilter(tree),
        keep: raceTrees.treeFilter(tree),
        raceOwned: raceTrees.raceLayerFilter(tree),
        stockBuild: raceTrees.stockBuildFilter(tree),
        aiMods: _.flatten(_.map(inventories, getRefereeInventoryAiMods)),
        remade: unitCells.remadeFiles(
          _.flatten(_.map(inventories, getRefereeInventoryMods))
        ),
        keys: function () {
          return raceCells.indexFor(race).then(function (cells) {
            return gameFilePaths.raceKeysFor({
              race: race,
              brain: brain,
              source: source,
              cells: cells,
              unitCells: unitCells,
              gwoRaces: gwoRaces,
            });
          });
        },
      };
    };

    var enemyMods = guardians ? everyPlayer : [];
    var hostSubCommanderMods = guardians ? everyPlayer : [inventory];
    add(
      "enemy",
      guardians ? playerRace : gwoRaces.raceOf(ai),
      undefined,
      undefined,
      enemyMods
    );
    _.forEach(ai.foes, function (foe) {
      add("enemy", gwoRaces.raceOf(foe), undefined, undefined, enemyMods);
    });
    // The star's ally reads this tree too: it is always the player's race.
    add("subcommander", playerRace, undefined, undefined, hostSubCommanderMods);
    // Each viewer's own race: the host's under Separate races off, and whatever
    // they picked under it on. A viewer's destination is its own either way -
    // the race decides which brain's tree is filtered into it. See coop.md.
    _.forEach(viewers, function (viewer, viewerIndex) {
      var viewerRace = gwoRaces.raceOf(viewer.inventory);
      add(
        "subcommander",
        viewerRace,
        gwoAI.getSubcommanderPathForViewer(
          viewer.inventory,
          ".player" + viewerIndex,
          viewerRace
        ),
        viewer.inventory,
        [viewer.inventory]
      );
    });
    _.forEach(
      replicateAlly.holders(
        inventory,
        viewers,
        coopAis,
        game.perPlayerTechCards()
      ),
      function (holder) {
        add(
          "subcommander",
          replicateAlly.RACE,
          gwoAI.getSubcommanderPathForViewer(
            holder.inventory,
            replicateAlly.tagFor(holder.tag),
            replicateAlly.RACE
          ),
          holder.inventory,
          [holder.inventory]
        );
      }
    );
    // A race co-op AI player's own tree, on its co-op brain, and under
    // per-player tech its Sub Commanders' as a viewer's. See coop.md.
    _.forEach(coopAis, function (coopAi) {
      add("coop", coopAi.race, coopAi.path, coopAi.inventory, [
        coopAi.inventory,
      ]);
      if (coopAi.perPlayer) {
        add(
          "subcommander",
          coopAi.race,
          gwoAI.getSubcommanderPathForViewer(
            coopAi.inventory,
            coopAi.tag,
            coopAi.race
          ),
          coopAi.inventory,
          [coopAi.inventory]
        );
      }
    });

    return _.values(jobs);
  };

  // An MLA co-op AI player's tree: the source copied to its own scoped path
  // with its AI mods, as a viewer's Sub Commanders' is. Nothing else is
  // written: the scope is its isolation, so no Cluster routing either. AIs
  // sharing a tree share one walk. Under per-player tech its Sub Commanders
  // get a tree of their own too, exactly as a viewer's do. A race AI's trees
  // are race tree jobs (raceTreeJobs).
  var coopAiTreeRequests = function (coopAis, launch) {
    var requests = {};

    _.forEach(coopAis, function (coopAi) {
      if (!gwoRaces.isMla(coopAi.race)) {
        return;
      }

      if (coopAi.perPlayer) {
        var source = gwoAI.getAIPathSource(
          "subcommander",
          undefined,
          coopAi.inventory
        );
        var destination = gwoAI.getSubcommanderPathForViewer(
          coopAi.inventory,
          coopAi.tag
        );
        requests[destination] = {
          source: source,
          request: _.assign({}, launch, {
            aiPaths: _.assign({}, launch.aiPaths, {
              subCommanderSource: source,
              subCommanderDestination: destination,
            }),
            clusterPresence: "None",
            inventory: coopAi.inventory,
            forceSubCommanderScope: true,
          }),
        };
      }

      if (requests[coopAi.path]) {
        return;
      }
      requests[coopAi.path] = {
        source: coopAi.source,
        request: _.assign({}, launch, {
          aiPaths: _.assign({}, launch.aiPaths, {
            subCommanderSource: coopAi.source,
            subCommanderDestination: coopAi.path,
          }),
          clusterPresence: "None",
          inventory: coopAi.inventory,
          forceSubCommanderScope: true,
        }),
      };
    });

    return _.values(requests);
  };

  // { relative path: true } for each file under root.
  var relativePaths = function (filePaths, root) {
    var rels = {};
    _.forEach(filePaths, function (filePath) {
      rels[filePath.slice(root.length)] = true;
    });
    return rels;
  };

  // The stock factory and fabber lists lose MLA's orders to the race's
  // builders, by the keys the race's army maps re-point, and the job's AI
  // mods are aimed at the race's keys. Without the race's cells neither is
  // done. A job with a live root also takes the race mod's own files, but
  // not those the brain ships at the same path, unless the race's `live`
  // list names them and the race mod is mounted. See races.md, "Race trees".
  var writeRaceTree = function (job, treeCache, configFiles) {
    var listed = job.live ? treeCache.list(job.live) : [];
    return Promise.all([treeCache.list(job.source), job.keys(), listed]).then(
      function (loaded) {
        var fileList = loaded[0];
        var keys = loaded[1];
        var liveList = loaded[2];
        var raceMounted = _.some(job.live ? liveList : fileList, job.raceOwned);
        var overridden = raceMounted
          ? relativePaths(_.filter(liveList, job.overridesBrain), job.live)
          : {};
        var kept = _.filter(fileList, function (filePath) {
          return (
            job.keep(filePath) && !overridden[filePath.slice(job.source.length)]
          );
        });
        var shipped = relativePaths(kept, job.source);
        var live = _.filter(liveList, function (filePath) {
          return (
            job.keepLive(filePath) && !shipped[filePath.slice(job.live.length)]
          );
        });
        var aimer =
          keys && !_.isEmpty(job.aiMods)
            ? raceAiMods.aim(raceAiMods.table(keys), job.remade)
            : undefined;
        var context = {
          nonLoadAiMods: aimer
            ? aimer.mods(_.reject(job.aiMods, { op: "load" }))
            : [],
        };
        var disabled = (keys && keys.disabled) || {};
        var write = function (filePath, json, destinationPath) {
          applyAiMods(
            json,
            aiModsInScopeOfFile(
              { path: filePath, isLoadFile: isLoadFile(filePath) },
              context
            )
          );
          // After the mods: a card's `replace` must not bring the build back.
          if (!_.isEmpty(disabled) && isUnitBuildList(filePath)) {
            gameFilePaths.silenceBuilds(json, disabled);
          }
          configFiles[destinationPath] = json;
        };

        if (!raceMounted) {
          console.warn(
            "gwoRefereeAi: no race build orders under " +
              (job.live || job.source)
          );
        }

        var treeFiles = _.map(kept, function (filePath) {
          return treeCache.getJSON(filePath).then(function (json) {
            write(
              filePath,
              keys && job.stockBuild(filePath)
                ? gameFilePaths.stripStockBuilds(json, keys.repointed)
                : json,
              job.destination + filePath.slice(job.source.length)
            );
          });
        });
        var liveFiles = _.map(live, function (filePath) {
          return treeCache.getJSON(filePath).then(function (json) {
            write(
              filePath,
              json,
              job.destination + filePath.slice(job.live.length)
            );
          });
        });
        var loadFiles = aimer
          ? _.map(_.filter(job.aiMods, { op: "load" }), function (mod) {
              var filePath = loadModFilePath(mod);
              if (!filePath) {
                return undefined;
              }
              return treeCache.getJSON(filePath).then(
                function (json) {
                  write(
                    filePath,
                    aimer.loadFile(json, mod.type),
                    job.destination + filePath.slice(aiTechPath.length)
                  );
                },
                function (error) {
                  skipUnreadableLoadFile(filePath, error);
                }
              );
            })
          : [];

        return Promise.all(treeFiles.concat(liveFiles, loadFiles));
      }
    );
  };

  var whoIsCluster = function () {
    var game = model.game();
    var inventory = game.inventory();
    var ai = gwoAI.currentStarAi(game);
    // A Replicate Sub Commander reads Replicate's tree, never Cluster's.
    var ownAllies = _.reject(inventory.minions(), replicateAlly.isAlly);
    var alliedCommanders = _.isUndefined(ai.ally)
      ? ownAllies
      : ownAllies.concat(ai.ally);
    var numberOfAllies = alliedCommanders.length;
    var playerIsCluster = gwoCard.playerIsCluster(inventory);
    var enemyIsCluster =
      gwoAI.isCluster(ai) ||
      _.some(ai.foes, function (foe) {
        return gwoAI.isCluster(foe);
      });

    if (playerIsCluster && numberOfAllies > 0) {
      return "Player";
    }
    if (enemyIsCluster) {
      return "Enemy";
    }
    return "None";
  };

  // Test-only hook - see testing.md.
  // eslint-disable-next-line no-undef
  if (typeof module !== "undefined" && module.exports) {
    // eslint-disable-next-line no-undef
    module.exports = {
      applyAiMods: applyAiMods,
      raceTreeJobs: raceTreeJobs,
      coopAiTreeRequests: coopAiTreeRequests,
      writeRaceTree: writeRaceTree,
    };
  }

  // parse AI files, apply AI mods, and load the results into self.files()
  var generate = function () {
    var deferred = $.Deferred();
    var fail = function (error) {
      deferred.reject(error);
    };

    var self = this;
    var configFiles = self.files(); // JSON files passed to the server
    var aiPaths = {
      enemySource: gwoAI.getAIPathSource("enemy"),
      enemyDestination: gwoAI.getAIPathDestination("enemy"),
      subCommanderSource: gwoAI.getAIPathSource("subcommander"),
      subCommanderDestination: gwoAI.getAIPathDestination("subcommander"),
    };
    var aisShareAPath = aiPaths.enemySource === aiPaths.subCommanderSource;
    var aiPathsToProcess = aisShareAPath
      ? [aiPaths.enemySource]
      : [aiPaths.enemySource, aiPaths.subCommanderSource];
    var clusterPresence = whoIsCluster();
    var game = model.game();
    var ai = gwoAI.currentStarAi(game);
    var guardians = ai.mirrorMode;
    var connectedClients = _.isArray(self.hireClients)
      ? self.hireClients
      : refereeCoop.getConnectedClients();
    var coopAis = self.coopAis || [];
    var viewers =
      self.viewerInventories ||
      refereeCoop.getConnectedViewerInventories(game, connectedClients);
    var playerAiModInventory = guardians
      ? getInventoryWithAllPlayerAiMods(game.inventory(), viewers, coopAis)
      : game.inventory();

    // The hire hands the launch's cache in, so a co-op host's second hire
    // reads no tree file twice; a run without one gets its own.
    var treeCache = self.treeCache || createTreeCache();

    // Shared by every processDirectories call below; the viewer ones override
    // aiPaths, inventory, clusterPresence and forceSubCommanderScope.
    var launch = {
      configFiles: configFiles,
      aiPaths: aiPaths,
      clusterPresence: clusterPresence,
      treeCache: treeCache,
    };

    var promises = _.map(aiPathsToProcess, function (aiPath) {
      return processDirectories(
        aiPath,
        _.assign({}, launch, {
          inventory: playerAiModInventory,
          forceSubCommanderScope: false,
        })
      );
    });

    // The per-player referee checks its launch clients against the list that
    // numbers these trees. See coop.md, "The two referees".
    self.hireClientKeys = _.map(viewers, function (viewer) {
      return refereeCoop.clientKey(viewer.client.id, viewer.client.name);
    });

    _.forEach(viewers, function (viewer, viewerIndex) {
      // A race viewer's tree is a race tree job (raceTreeJobs).
      if (!gwoRaces.isMla(gwoRaces.raceOf(viewer.inventory))) {
        return;
      }
      var viewerInventory = viewer.inventory;
      var viewerPlayerTag = ".player" + viewerIndex;
      // Read from the viewer's own tier, which its destination is built
      // from too: the host's Sub Commander Tactics is not the viewer's.
      var viewerSubCommanderSource = gwoAI.getAIPathSource(
        "subcommander",
        undefined,
        viewerInventory
      );
      var viewerSubCommanderDestination = gwoAI.getSubcommanderPathForViewer(
        viewerInventory,
        viewerPlayerTag
      );
      var viewerAiPaths = _.assign({}, aiPaths, {
        subCommanderSource: viewerSubCommanderSource,
        subCommanderDestination: viewerSubCommanderDestination,
      });

      promises.push(
        processDirectories(
          viewerSubCommanderSource,
          _.assign({}, launch, {
            aiPaths: viewerAiPaths,
            clusterPresence: "None",
            inventory: viewerInventory,
            forceSubCommanderScope: true,
          })
        )
      );
    });

    _.forEach(coopAiTreeRequests(coopAis, launch), function (tree) {
      promises.push(processDirectories(tree.source, tree.request));
    });

    _.forEach(raceTreeJobs(game, viewers, coopAis), function (job) {
      promises.push(writeRaceTree(job, treeCache, configFiles));
    });

    Promise.all(promises).then(function () {
      deferred.resolve();
    }, fail);

    return deferred.promise();
  };

  generate.createTreeCache = createTreeCache;

  return generate;
});
