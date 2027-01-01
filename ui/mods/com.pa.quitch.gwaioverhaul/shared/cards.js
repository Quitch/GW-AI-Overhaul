// The helper names this returns are a published API: third-party cards call
// them directly, and the New-GW-Cards template documents every one. Renaming
// or dropping one breaks those cards silently. See tech-cards.md.
define([
  "coui://ui/mods/com.pa.quitch.gwaioverhaul/shared/races.js",
  "coui://ui/mods/com.pa.quitch.gwaioverhaul/shared/unit_cells.js",
  "coui://ui/mods/com.pa.quitch.gwaioverhaul/shared/units.js",
  "coui://ui/mods/com.pa.quitch.gwaioverhaul/shared/unit_groups.js",
  "coui://ui/mods/com.pa.quitch.gwaioverhaul/shared/unlock_hold.js",
], function (races, unitCells, gwoUnit, gwoGroup, unlockHold) {
  // Mirrors gwoAI.CLUSTER_FACTION; this module imports only pure modules.
  var CLUSTER_FACTION = 4;

  var getConnectedClients = function () {
    return _.isFunction(model.gwCampaignConnectedClients) &&
      _.isArray(model.gwCampaignConnectedClients())
      ? model.gwCampaignConnectedClients()
      : [];
  };

  var isConnectedPlayerInventory = function (data, connectedClients) {
    if (!data) {
      return false;
    }

    return _.some(connectedClients, function (client) {
      if (!client) {
        return false;
      }

      // Falls through to the name on an id mismatch rather than returning. Ids and
      // names drift apart in co-op, and short-circuiting drops a viewer's cards.
      var clientId = client.id;
      var dataId = _.isUndefined(data.id) ? data.playerId : data.id;
      if (
        !_.isUndefined(clientId) &&
        !_.isUndefined(dataId) &&
        clientId === dataId
      ) {
        return true;
      }

      var clientName = client.name;
      var dataName = data.name || data.playerName;
      return !!clientName && !!dataName && clientName === dataName;
    });
  };

  // A co-op AI player's record (gwaioAi marks one) counts while a session is
  // active: an AI sits out a war played without one.
  var isActiveAiPlayer = function (data) {
    return (
      _.isPlainObject(data.gwaioAi) &&
      _.isFunction(model.gwCampaignActive) &&
      !!model.gwCampaignActive()
    );
  };

  // The saved inventories of every co-op player in the session bar the host,
  // whose own is the live GWInventory: the connected viewers, and the AI
  // players.
  var connectedPlayerInventories = function (game) {
    var activeGame = game || model.game();
    var connectedClients = getConnectedClients();
    var records =
      activeGame && _.isFunction(activeGame.coopPlayerInventoryData)
        ? activeGame.coopPlayerInventoryData()
        : [];

    return _.filter(
      _.map(records, function (data) {
        return data &&
          (isActiveAiPlayer(data) ||
            isConnectedPlayerInventory(data, connectedClients))
          ? data.inventory
          : undefined;
      }),
      function (inventory) {
        return inventory && _.isArray(inventory.cards);
      }
    );
  };

  // The host's own check honours card.unique (gw_inventory.hasCard); a
  // viewer's saved cards are matched by id alone.
  var anyPlayerHasCard = function (hostInventory, cardId, game) {
    return (
      (hostInventory &&
        _.isFunction(hostInventory.hasCard) &&
        hostInventory.hasCard(cardId)) ||
      _.some(connectedPlayerInventories(game), function (inventory) {
        return _.some(inventory.cards, { id: cardId });
      })
    );
  };

  var heldInWar = function (inventory, cardId) {
    var game = model.game();
    return (
      inventory.hasCard(cardId) ||
      anyPlayerHasCard(game.inventory(), cardId, game)
    );
  };

  var advancedNavalCards = [
    "gwc_enable_sea_all",
    "gwaio_upgrade_fabricationship",
  ];

  // Indexed by GW.balance.numberOfSystems tier - see tech-cards.md. Small shares a
  // short/moderate threshold because star distance is integer and it spans ~8 values.
  var distances = {
    short: [3, 3, 4, 5, 6, 7, 8, 9, 10],
    moderate: [3, 4, 5, 6, 7, 8, 10, 11, 12],
    far: [4, 5, 6, 7, 8, 10, 11, 12, 13],
  };

  // Clamped to the shorter table: a third-party size table longer than the
  // thresholds would index past their end, and `distance > undefined` is
  // silently false.
  var farForSize = function (system, context, numberOfSystems, thresholds) {
    var lastTier = Math.min(numberOfSystems.length, thresholds.length) - 1;
    var tier = 0;
    while (tier < lastTier && context.totalSize > numberOfSystems[tier]) {
      tier++;
    }
    return system.distance() > thresholds[tier];
  };

  var hasUnit = function (inventoryUnits, units) {
    return _.some(unitCells.unitPaths(units), function (unit) {
      return _.includes(inventoryUnits, unit);
    });
  };

  var hasAllUnits = function (inventoryUnits, units) {
    return _.every(unitCells.unitPaths(units), function (unit) {
      return _.includes(inventoryUnits, unit);
    });
  };

  var fieldedMemo = {};
  var NONE_REMOVED = [];

  // See races.md, "Capability cells".
  // A new list each call; the memo notices a new held or removed list, or a
  // new length of either.
  var fieldedUnits = function (inventory) {
    var held = inventory.units();
    var removed = _.isFunction(inventory.removedUnits)
      ? inventory.removedUnits()
      : NONE_REMOVED;
    var race = races.raceOf(inventory);
    var cells = races.cellsOf(race);
    var foreign = races.foreignUnitPaths();
    var memo = fieldedMemo;
    var same =
      memo.race === race && memo.cells === cells && memo.foreign === foreign;

    if (
      !same ||
      memo.held !== held ||
      memo.length !== held.length ||
      memo.removed !== removed ||
      memo.removedLength !== removed.length
    ) {
      var key = held.join("|") + "||" + removed.join("|");
      if (!same || memo.key !== key) {
        var owned = races.ownedPaths(race, held, cells);
        memo = {
          race: race,
          cells: cells,
          foreign: foreign,
          key: key,
          units: cells
            ? _.union(owned, races.fieldedFor(race, owned, cells, removed))
            : owned,
        };
      }
      memo.held = held;
      memo.length = held.length;
      memo.removed = removed;
      memo.removedLength = removed.length;
      fieldedMemo = memo;
    }

    return memo.units.slice();
  };

  // A unit a held card's dull() removed cannot be granted, so it is not counted.
  var missingObtainableUnit = function (inventory, units) {
    var removed = _.isFunction(inventory.removedUnits)
      ? inventory.removedUnits()
      : NONE_REMOVED;
    var obtainable = _.difference(unitCells.unitPaths(units), removed);
    return !hasAllUnits(inventory.units(), obtainable);
  };

  // The two states that flood every planet fought on. See tech-cards.md.
  var floodsPlanets = function (inventory) {
    return (
      inventory.hasCard("gwaio_start_naval") ||
      inventory.hasCard("gwaio_enable_tsunami")
    );
  };

  var playerIsCluster = function (inventory) {
    return inventory.getTag("global", "playerFaction") === CLUSTER_FACTION;
  };

  // Must run inside inventory.applyCards()'s dull phase: relies on
  // getTag/setTag's "" context resolving to the current card, and on
  // buff() having already run for every card this cycle.
  var applyDulls = function (card, inventory, units) {
    if (inventory.lookupCard(card) === 0) {
      var buffCount = inventory.getTag("", "buffCount", 0);
      if (buffCount) {
        inventory.removeUnits(units);
        inventory.setTag("", "buffCount", undefined);
      }
    }
  };

  // Every card that grants a slot says so as its own paragraph. Kept here so the
  // wording stays one translatable string rather than over a hundred copies of it.
  var withSlot = function (description) {
    return (
      description +
      "<br> <br>" +
      loc("!LOC:Adds a new slot for another technology.")
    );
  };

  var getContext = function (galaxy) {
    return {
      totalSize: galaxy.stars().length,
    };
  };

  // Tested for undefined, not falsiness: a computed weight of 0 is legitimate.
  var upgradeDeal = function (available, chance) {
    var weight = _.isUndefined(chance) ? 60 : chance;
    return {
      params: {
        allowOverflow: true,
      },
      chance: available ? weight : 0,
    };
  };

  // props is either a path -> value map, or a list of paths that all take the
  // same `value`. Emitted in the order the map's keys or the list give.
  var mods = function (file, op, props, value) {
    var byPath = _.isArray(props)
      ? _.zipObject(props, _.times(props.length, _.constant(value)))
      : props;
    return _.map(_.keys(byPath), function (path) {
      return { file: file, path: path, op: op, value: byPath[path] };
    });
  };

  return {
    getConnectedClients: getConnectedClients,

    hasUnit: hasUnit,

    hasAllUnits: hasAllUnits,

    fieldedUnits: fieldedUnits,

    missingUnit: function (inventoryUnits, units) {
      return !hasAllUnits(inventoryUnits, units);
    },

    missingObtainableUnit: missingObtainableUnit,

    missingAllUnits: function (inventoryUnits, units) {
      return !hasUnit(inventoryUnits, units);
    },

    withSlot: withSlot,

    loadoutIcon: function (loadoutId) {
      var raw = window.localStorage["gwaio_victory_" + loadoutId];
      var decoded;

      // localStorage is user-writable, and this runs while building the loadout
      // list, so one corrupt badge record must not take the whole list down.
      try {
        decoded = raw ? JSON.parse(raw) : undefined;
      } catch (e) {
        console.warn(
          "Ignoring unreadable victory record for loadout " +
            loadoutId +
            ": " +
            ((e && e.stack) || e)
        );
      }

      var icon;
      var hardcore = false;

      if (_.isArray(decoded)) {
        icon = decoded[0];
        hardcore = decoded[1];
      } else {
        icon = decoded;
      }

      var iconPath = "coui://ui/mods/com.pa.quitch.gwaioverhaul/shared/img/";
      var append = hardcore ? "_hardcore.png" : ".png";

      switch (icon) {
        case -1: {
          return iconPath + "-1_beginner" + append;
        }
        case 0: {
          return iconPath + "0_casual" + append;
        }
        case 1: {
          return iconPath + "1_iron" + append;
        }
        case 2: {
          return iconPath + "2_bronze" + append;
        }
        case 3: {
          return iconPath + "3_silver" + append;
        }
        case 4: {
          return iconPath + "4_gold" + append;
        }
        case 5: {
          return iconPath + "5_platinum" + append;
        }
        case 6: {
          return iconPath + "6_diamond" + append;
        }
        case 7: {
          return iconPath + "7_uber" + append;
        }
        default: {
          return "coui://ui/main/game/galactic_war/shared/img/red-commander.png";
        }
      }
    },

    applyDulls: applyDulls,

    // The buff/dull pair every loadout shares. The first buff of each
    // applyCards pass runs the default start and `apply`; a later one only
    // adds the slot (unless `repeatSlot` is false); a loadout that is not the
    // inventory's first card goes to `bank`, unless bank.js holds unlocks for
    // an apply of another player's cards. `always` runs on every buff of
    // the start card, and its second argument is the card's saved params. See
    // tech-cards.md.
    loadout: function (card, options) {
      return {
        buff: function (inventory, params) {
          if (inventory.lookupCard(card) === 0) {
            var buffCount = inventory.getTag("", "buffCount", 0);
            if (!buffCount) {
              options.start.buff(inventory);
              if (options.apply) {
                options.apply(inventory);
              }
            } else if (options.repeatSlot !== false) {
              inventory.maxCards(inventory.maxCards() + 1);
            }
            if (options.always) {
              options.always(inventory, params);
            }
            ++buffCount;
            inventory.setTag("", "buffCount", buffCount);
          } else {
            inventory.maxCards(inventory.maxCards() + 1);
            if (!unlockHold.held()) {
              options.bank.addStartCard(card);
            }
          }
        },
        dull: function (inventory) {
          applyDulls(
            card,
            inventory,
            _.isFunction(options.dulls)
              ? options.dulls(inventory)
              : options.dulls
          );
        },
      };
    },

    // A locked loadout's `hint`: the red commander and the loadout's name.
    lockedHint: function (description) {
      return _.constant({
        icon: "coui://ui/main/game/galactic_war/gw_play/img/tech/gwc_commander_locked.png",
        description: description,
      });
    },

    getContext: getContext,

    startCard: function () {
      return {
        params: {
          allowOverflow: true,
        },
        chance: 0,
      };
    },

    // gw_inventory.hasCard tests !card.unique, so only truthiness matters. Offset
    // into [1, 2) because a seeded zero would be permanent for that seed.
    uniqueValue: function (rng) {
      return rng ? 1 + rng() : Math.random();
    },

    upgradeDeal: upgradeDeal,

    // The whole of an upgrade card: visible, one slot, dealt through
    // upgradeDeal once `requires` is fielded (and `unless` is not held),
    // `description` wrapped by withSlot. `describe`, `available`, `deal` and
    // `chance` (a weight or a function of the inventory) override those parts;
    // `slot: false` skips the slot. See tech-cards.md.
    upgradeCard: function (options) {
      var available =
        options.available ||
        function (inventory) {
          return (
            (!options.unless || !inventory.hasCard(options.unless)) &&
            hasUnit(fieldedUnits(inventory), options.requires)
          );
        };
      return {
        visible: _.constant(true),
        describe:
          options.describe || _.constant(withSlot(loc(options.description))),
        summarize: _.constant(options.name),
        icon: _.constant(options.icon),
        audio: _.constant({ found: options.audio }),
        getContext: getContext,
        deal:
          options.deal ||
          function (system, context, inventory) {
            return upgradeDeal(
              available(inventory),
              _.isFunction(options.chance)
                ? options.chance(inventory)
                : options.chance
            );
          },
        buff: function (inventory) {
          if (options.slot !== false) {
            inventory.maxCards(inventory.maxCards() + 1);
          }
          if (options.buff) {
            options.buff(inventory);
          }
        },
        dull: function () {},
      };
    },

    conditionalDeal: function (available, chance) {
      return { chance: available ? chance : 0 };
    },

    // Scales with retinue size, capped at double base. Cluster is exempt - its
    // subcommanders are not commanders. See tech-cards.md.
    commanderWeight: function (inventory, chance) {
      var commanders = inventory.minions().length;
      var finalChance = playerIsCluster(inventory)
        ? chance
        : Math.min(chance + Math.round(chance / 3) * commanders, chance * 2);
      return finalChance;
    },

    // Worth nothing until you field one, then opens at full base weight rather
    // than creeping up. See tech-cards.md.
    subcommanderWeight: function (inventory, chance) {
      var subcommanders = inventory.minions().length;
      if (subcommanders === 0) {
        return 0;
      }
      return Math.min(
        chance + Math.round(chance / 3) * (subcommanders - 1),
        90
      );
    },

    // Full weight only for the two states that flood every planet fought on.
    // dryChance is for a card whose value collapses without water, not merely
    // dips (see gwaio_anti_sea). See tech-cards.md.
    navalWeight: function (inventory, chance, dryChance) {
      if (floodsPlanets(inventory)) {
        return chance;
      }
      return _.isUndefined(dryChance) ? Math.round(chance * 0.4) : dryChance;
    },

    floodsPlanets: floodsPlanets,

    basicTreeWeight: function (inventory, chance) {
      return hasUnit(inventory.units(), gwoGroup.landFactoriesAdvanced)
        ? Math.round(chance * 0.3)
        : chance;
    },

    playerIsCluster: playerIsCluster,

    // Prefer the wrappers below, which keep the tables private. numberOfSystems
    // is a parameter, not an import: this module imports only pure modules, as
    // every card transitively depends on it. See tech-cards.md.
    farForSize: farForSize,

    travelledShort: function (system, context, numberOfSystems) {
      return farForSize(system, context, numberOfSystems, distances.short);
    },

    travelledModerate: function (system, context, numberOfSystems) {
      return farForSize(system, context, numberOfSystems, distances.moderate);
    },

    travelledFar: function (system, context, numberOfSystems) {
      return farForSize(system, context, numberOfSystems, distances.far);
    },

    // e.g. mods(gwoUnit.x, "replace", { max_health: 100 })
    //      mods(gwoUnit.x, "multiply", gwoCard.navigationScale(1.25))
    mods: mods,

    // The same descriptors, each kept on the unit it names: never landed on
    // a race or add-on unit. See tech-cards.md, "Which races a card reaches".
    // e.g. stockOnly(mods(gwoUnit.dox, "multiply", { max_health: 1.5 }))
    stockOnly: function (list) {
      return _.map(list || [], function (mod) {
        return _.assign({}, mod, { stockOnly: true });
      });
    },

    // The same descriptors, each skipped on a weapon whose ammo refills over
    // time, where there is no cost to cut. See specs.md, "Ammo-cost mods".
    // e.g. ammoCost(mods(gwoUnit.x, "multiply", gwoCard.paths.energyWeapon, 0.25))
    ammoCost: function (list) {
      return _.map(list || [], function (mod) {
        return _.assign({}, mod, { ammoCost: true });
      });
    },

    // The attribute sets cards multiply as one, in the order they emit them.
    paths: {
      navigation: [
        "navigation.move_speed",
        "navigation.brake",
        "navigation.acceleration",
        "navigation.turn_speed",
      ],
      damage: ["damage", "splash_damage"],
      energyWeapon: ["ammo_capacity", "ammo_demand", "ammo_per_shot"],
    },

    // One value across several paths, as a props map - for merging with other
    // keys. Passing the paths straight to mods()/flatMapMods() needs no map.
    eachPath: function (paths, value) {
      return _.zipObject(paths, _.times(paths.length, _.constant(value)));
    },

    // Movement `value` times faster, as a props map. The accelerations take
    // the square, so the distance to stop stays the same; scaled by `value`
    // it would grow, and the engine warns past 150. See specs.md, "Scaling
    // movement".
    navigationScale: function (value) {
      return {
        "navigation.move_speed": value,
        "navigation.brake": value * value,
        "navigation.acceleration": value * value,
        "navigation.turn_speed": value,
        "navigation.turn_accel": value * value,
      };
    },

    // The first `count` recon.observer slots' `field`.
    observerPaths: function (count, field) {
      return _.times(count, function (i) {
        return "recon.observer.items." + i + "." + field;
      });
    },

    // `field` on every recon.observer item of that layer and channel, wherever
    // the unit puts it. See specs.md, "Path segments".
    observerPath: function (layer, channel, field) {
      return (
        "recon.observer.items.[layer=" +
        layer +
        ",channel=" +
        channel +
        "]." +
        field
      );
    },

    // mods() over every file, flattened: one file's entries before the next's.
    // `files` may nest groups.
    flatMapMods: function (files, op, props, value) {
      return _(unitCells.unitPaths(files))
        .map(function (file) {
          return mods(file, op, props, value);
        })
        .flatten()
        .value();
    },

    // The gwaio_anti_* shape: zero against its counter card, half once any other
    // anti_ tech is held. Must read the passed inventory, never the host's.
    antiTechDeal: function (inventory, baseChance, excludedCardId) {
      if (inventory.hasCard(excludedCardId)) {
        return { chance: 0 };
      }
      var hasAntiTech = _.some(inventory.cards(), function (card) {
        return _.startsWith(card.id, "gwaio_anti_");
      });
      return { chance: hasAntiTech ? baseChance / 2 : baseChance };
    },

    hasT2Access: function (inventory) {
      var cards = inventory.cards();
      var losesShips = _.some(cards, {
        id: "gwaio_enable_orbitalbombardment",
      });
      return _.some(cards, function (card) {
        return (
          _.includes(model.gwoCardsGrantingAdvancedTech, card.id) &&
          !(losesShips && _.includes(advancedNavalCards, card.id))
        );
      });
    },

    // Cluster makes the Colonel a Sub Commander that builds only what a
    // commander builds (faction/cluster_setup.js), so a Cluster player's does
    // not count.
    hasAdvancedFabber: function (inventory) {
      var fabbers = playerIsCluster(inventory)
        ? _.without(gwoGroup.fabbersAdvanced, gwoUnit.colonel)
        : gwoGroup.fabbersAdvanced;
      return hasUnit(inventory.units(), fabbers);
    },

    getAllConnectedPlayerCards: function (hostInventory, game) {
      var hostCards =
        hostInventory && _.isFunction(hostInventory.cards)
          ? hostInventory.cards().slice(0)
          : [];

      return _.reduce(
        connectedPlayerInventories(game),
        function (allCards, inventory) {
          return allCards.concat(inventory.cards);
        },
        hostCards
      );
    },

    anyPlayerHasCard: anyPlayerHasCard,

    heldInWar: heldInWar,

    warFloods: function (inventory) {
      return (
        heldInWar(inventory, "gwaio_start_naval") ||
        heldInWar(inventory, "gwaio_enable_tsunami")
      );
    },
  };
});
