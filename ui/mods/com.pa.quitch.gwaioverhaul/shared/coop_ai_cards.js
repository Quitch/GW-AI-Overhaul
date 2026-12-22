// How a co-op AI player values a tech card, and what it does with a hand: by
// what the card observably does to its inventory, never by its id. Pure, as
// is shared/cards_deal_helpers.js, whose weighted draw it shares: the effect
// comes from gw_play/coop_ai_effects.js and the units from
// shared/coop_ai_units.js. The weights are tuned from the debug lines this
// module formats. See tech-cards.md, "How AI players judge a card".
define([
  "coui://ui/mods/com.pa.quitch.gwaioverhaul/shared/cards_deal_helpers.js",
], function (cardsDealHelpers) {
  var WEIGHTS = {
    // A unit's worth by class, and by tier.
    classes: {
      Factory: 10,
      Titan: 10,
      Superweapon: 6,
      Combat: 6,
      Fabber: 4,
      Defense: 3,
      Metal: 2,
      Energy: 2,
      Storage: 1,
      Intel: 1,
      Teleporter: 1,
      Structure: 1,
      Commander: 0,
    },
    advanced: 1.3,
    // Each further unit of a cell is worth this much of the one before.
    decay: 0.6,
    // A unit the commander cannot reach, for now.
    unreachable: 0.25,
    // Per domain fielded, so opening one is worth it on its own.
    domain: 8,
    // A domain no teammate fields.
    teamDomain: 1.5,
    // A stat mod: its direction times the worth of the units it touches.
    modScale: 1,
    // The same, on the domain the AI fields most.
    focus: 1.2,
    // A commander's worth, for stat mods alone.
    commander: 10,
    // A unit the AI does not field yet, against 1 for one it fields.
    future: 0.25,
    // The most the AI's held stat mods on a unit raise its worth, or lower it.
    heldTech: 0.5,
    // The battle length a health drain is judged over, in seconds.
    drainSeconds: 1200,
    // An add or a replace: known to change, not by how much.
    addStep: 0.25,
    otherOp: 0.25,
    // The first Sub Commander, and what each one held already leaves of it.
    minion: 12,
    minionDecay: 0.7,
    aiMod: 0.5,
    aiModCap: 3,
    // A slot's price rises as the bank fills.
    slotBase: 0.5,
    slotFull: 6,
    // A card whose effect shows only in battle, at a full deal chance.
    floor: 4,
    // A starting loadout that does what no other part sizes: deals more cards,
    // or changes its units in ways only known to change.
    extra: 30,
    // What a starting loadout's units keep of their worth when a card could
    // grant them later: the head start alone.
    headStart: 0.25,
    // Reroll while the best card is under this; it rises as the bank fills
    // and falls with each reroll spent.
    rerollBase: 4,
    rerollFull: 6,
    rerollStep: 3,
    // A card replaces a held one only when it is worth this much more.
    swapMargin: 3,
  };

  // Cost and delay grow worse as they grow.
  var INVERTED =
    /cost|cooldown|delay|build_time|_demand|consumption|reload|per_shot/i;
  var STAT_OPS = ["multiply", "add"];
  // gwoCard.navigationScale squares these, so their root is the speed-up.
  var SQUARED = /^navigation\.(brake|acceleration|turn_accel)$/;
  // Paths whose unknown-size mods earn no extra: build lists, which reach
  // sizes, and where a built unit spawns; orders, which an AI never gives;
  // and text and looks.
  var NO_EXTRA =
    /^(unit_types|buildable_types|spawn_layers|command_caps|description|display_name|model|si_name)(\.|$)/;

  // The card that made a mod does not change what it does.
  var keyOf = function (mod) {
    return JSON.stringify(_.omit(mod, "card"));
  };

  // A list's keys, and how often each occurs. Kept on memo by instance, as
  // heldTechFor keeps its own, so a list a hand compares often is keyed once.
  var keyedOf = function (list, memo) {
    if (!list) {
      return { keys: [], counts: {} };
    }
    var cached =
      memo &&
      _.find(
        memo.keyed,
        // By instance, not by the deep equality the shorthand would use.
        // eslint-disable-next-line lodash/matches-prop-shorthand
        function (entry) {
          return entry.list === list;
        }
      );
    if (cached) {
      return cached.keyed;
    }
    var keyed = { keys: _.map(list, keyOf), counts: {} };
    _.forEach(keyed.keys, function (k) {
      keyed.counts[k] = (keyed.counts[k] || 0) + 1;
    });
    if (memo) {
      memo.keyed = memo.keyed || [];
      memo.keyed.push({ list: list, keyed: keyed });
    }
    return keyed;
  };

  // `list` less `other`, one for one: a card adding a second copy of a mod the
  // inventory holds adds one.
  var minus = function (list, other, memo) {
    var keys = keyedOf(list, memo).keys;
    var counts = keyedOf(other, memo).counts;
    var seen = {};
    return _.filter(list || [], function (item, index) {
      var k = keys[index];
      seen[k] = (seen[k] || 0) + 1;
      return seen[k] > (counts[k] || 0);
    });
  };

  // What applying a card changed. before and after are saved inventories;
  // memo, if given, a hand's context.memo.
  var effectOf = function (before, after, memo) {
    return {
      addedUnits: _.difference(_.uniq(after.units || []), before.units || []),
      removedUnits: _.difference(_.uniq(before.units || []), after.units || []),
      addedMods: minus(after.mods, before.mods, memo),
      removedMods: minus(before.mods, after.mods, memo),
      addedAiMods: minus(after.aiMods, before.aiMods, memo).length,
      addedMinions: Math.max(
        0,
        (after.minions || []).length - (before.minions || []).length
      ),
      netSlots:
        (after.maxCards || 0) -
        (before.maxCards || 0) -
        ((after.cards || []).length - (before.cards || []).length),
    };
  };

  var unitWorth = function (cell) {
    var worth = _.has(WEIGHTS.classes, cell.cls)
      ? WEIGHTS.classes[cell.cls]
      : WEIGHTS.classes.Structure;
    return worth * (cell.tier === "Advanced" ? WEIGHTS.advanced : 1);
  };

  // A saved inventory as the AI's army fields it, when the context carries
  // its race's view (shared/coop_ai_fielded.js); as saved otherwise.
  var fieldedOf = function (inventory, context) {
    return context.fielded ? context.fielded.inventory(inventory) : inventory;
  };

  // Whether the view fields the same units, all reached, either side of
  // every card, so a card unlocks nothing.
  var fixedUnits = function (context) {
    return !!context.fielded && context.fielded.fixedUnits === true;
  };

  // The units a card could grant.
  var obtainableOf = function (context) {
    return context.fielded
      ? context.fielded.obtainable
      : context.lookup.obtainable || [];
  };

  var reachedOf = function (inventory, context) {
    return (context.fielded || context.lookup).reachable(
      inventory.units || [],
      context.commander,
      inventory.mods
    );
  };

  // The worth of an inventory's units: a cell's units worth less the more of
  // them there are, a unit the commander cannot reach a quarter, a domain no
  // teammate fields more, plus a bonus per domain fielded. inventory: units,
  // and mods, whose build types decide reach, as fielded when the context
  // carries a view. context: lookup, commander, teamDomains, fielded.
  // boost(unit), if given, scales a unit's worth.
  var setValue = function (inventory, context, boost) {
    var lookup = context.lookup;
    var units = inventory.units || [];
    var reached = {};
    _.forEach(reachedOf(inventory, context), function (unit) {
      reached[unit] = true;
    });
    var cells = {};
    var domains = {};
    var total = 0;

    _.forEach(_.uniq(units).sort(), function (unit) {
      var cell = lookup.classOf(unit);
      if (cell) {
        cells[cell.key] = cells[cell.key] || { cell: cell, units: [] };
        cells[cell.key].units.push(unit);
      }
    });

    _.forEach(cells, function (entry) {
      var worth = unitWorth(entry.cell);
      var team = _.includes(context.teamDomains || [], entry.cell.domain)
        ? 1
        : WEIGHTS.teamDomain;
      var ordered = _.sortBy(entry.units, function (unit) {
        return reached[unit] === true ? 0 : 1;
      });

      _.forEach(ordered, function (unit, index) {
        var live = reached[unit] === true;
        total +=
          worth *
          Math.pow(WEIGHTS.decay, index) *
          (live ? 1 : WEIGHTS.unreachable) *
          team *
          (boost ? boost(unit) : 1);
        if (live && worth > 0) {
          domains[entry.cell.domain] = true;
        }
      });
    });

    return total + WEIGHTS.domain * _.keys(domains).length;
  };

  var sign = function (value) {
    if (value > 0) {
      return 1;
    }
    return value < 0 ? -1 : 0;
  };

  var isDrain = function (mod) {
    return (
      mod.op === "add" &&
      mod.path === "passive_health_regen" &&
      _.isNumber(mod.value) &&
      mod.value < 0
    );
  };

  // A health drain by the share of the unit's health it takes over a battle,
  // and all of it where the health is unknown.
  var drainDirection = function (mod, lookup) {
    var health = lookup && lookup.healthOf && lookup.healthOf(mod.file);
    if (!health) {
      return -1;
    }
    return -Math.min(1, (-mod.value * WEIGHTS.drainSeconds) / health);
  };

  var isSquared = function (mod) {
    return (
      mod.op === "multiply" &&
      SQUARED.test(mod.path || "") &&
      _.isNumber(mod.value) &&
      mod.value > 0
    );
  };

  var multipliesBy = function (mods, file, path, value) {
    return _.filter(mods, function (mod) {
      return (
        mod.op === "multiply" &&
        mod.file === file &&
        mod.path === path &&
        _.isNumber(mod.value) &&
        Math.abs(mod.value - value) < 1e-9
      );
    }).length;
  };

  // How many move_speed multiplies of `mod`'s value paths.navigation with
  // one value left on its file: those that no navigationScale set, marked by
  // its turn_accel, accounts for, while a brake and an acceleration of that
  // value are there too.
  var alikeSpeeds = function (mods, mod) {
    var file = mod.file;
    var value = mod.value;
    if (
      mod.path === "navigation.turn_accel" ||
      !multipliesBy(mods, file, "navigation.brake", value) ||
      !multipliesBy(mods, file, "navigation.acceleration", value)
    ) {
      return 0;
    }
    return (
      multipliesBy(mods, file, "navigation.move_speed", value) -
      multipliesBy(mods, file, "navigation.turn_accel", value * value)
    );
  };

  // Which of `mods` read by their root. Each move_speed multiply on a file
  // stands for one card, so it pairs with one squared multiply per path:
  // first a brake or acceleration of its own value where the file holds
  // both, as paths.navigation with one value leaves them, then one of its
  // square (navigationScale). Values alone cannot tell every mix apart:
  // where one card's speed-up is another's square, a pair can be misread.
  var rootedIn = function (mods) {
    var speeds = {};
    _.forEach(mods, function (mod) {
      if (
        mod.op === "multiply" &&
        mod.path === "navigation.move_speed" &&
        _.isNumber(mod.value)
      ) {
        if (!_.has(speeds, mod.file)) {
          speeds[mod.file] = [];
        }
        speeds[mod.file].push(mod.value);
      }
    });
    var taken = {};
    var claim = function (mod, wanted) {
      var key = mod.file + "|" + mod.path;
      if (!_.has(taken, key)) {
        taken[key] = {};
      }
      var pool = _.has(speeds, mod.file) ? speeds[mod.file] : [];
      var match = _.findIndex(pool, function (speed, i) {
        return !taken[key][i] && Math.abs(speed - wanted) < 1e-9;
      });
      if (match === -1) {
        return false;
      }
      taken[key][match] = true;
      return true;
    };
    var squared = _.map(mods, isSquared);
    var alikeTaken = {};
    var linear = _.map(mods, function (mod, i) {
      if (!squared[i]) {
        return false;
      }
      var key = mod.file + "|" + mod.path + "|" + mod.value;
      var used = _.has(alikeTaken, key) ? alikeTaken[key] : 0;
      if (used >= alikeSpeeds(mods, mod) || !claim(mod, mod.value)) {
        return false;
      }
      alikeTaken[key] = used + 1;
      return true;
    });
    return _.map(mods, function (mod, i) {
      return squared[i] && !linear[i] && claim(mod, Math.sqrt(mod.value));
    });
  };

  var modDirection = function (mod, lookup, rooted) {
    if (isDrain(mod)) {
      return drainDirection(mod, lookup);
    }
    var value = mod.value;
    var direction = WEIGHTS.otherOp;

    if (mod.op === "multiply" && _.isNumber(value)) {
      direction = (rooted && isSquared(mod) ? Math.sqrt(value) : value) - 1;
    } else if (mod.op === "add" && _.isNumber(value)) {
      direction = WEIGHTS.addStep * sign(value);
    }
    if (
      (mod.op === "multiply" || mod.op === "add") &&
      INVERTED.test(mod.path || "")
    ) {
      direction = -direction;
    }
    return Math.max(-1, Math.min(2, direction));
  };

  // The domain whose fielded units are worth most, for the focus bonus.
  var focusDomain = function (fielded, lookup) {
    var byDomain = {};
    _.forEach(fielded, function (unit) {
      var cell = lookup.classOf(unit);
      if (cell && cell.cls !== "Commander") {
        byDomain[cell.domain] = (byDomain[cell.domain] || 0) + unitWorth(cell);
      }
    });
    var best;
    _.forEach(_.keys(byDomain).sort(), function (domain) {
      if (!best || byDomain[domain] > byDomain[best]) {
        best = domain;
      }
    });
    return best;
  };

  var modDirections = function (mods, lookup) {
    var rooted = rootedIn(mods);
    return _.map(mods, function (mod, i) {
      return modDirection(mod, lookup, rooted[i]);
    });
  };

  var meanDirection = function (mods, lookup) {
    return _.sum(modDirections(mods, lookup)) / mods.length;
  };

  var totalDirection = function (mods, lookup) {
    return _.sum(modDirections(mods, lookup));
  };

  // A file's drains are scored as one, apart from its other mods, so a buff
  // on the same file does not average them away.
  var drainSplit = function (mods) {
    var parts = _.partition(mods, isDrain);
    var lists = _.isEmpty(parts[1]) ? [] : [parts[1]];
    if (!_.isEmpty(parts[0])) {
      lists.push([
        _.assign({}, parts[0][0], { value: _.sum(parts[0], "value") }),
      ]);
    }
    return lists;
  };

  // A mod list by what it changes, whichever file it is on.
  var changesOf = function (mods) {
    return JSON.stringify(
      _.map(mods, function (mod) {
        return [mod.path, mod.op, mod.value];
      })
    );
  };

  // Per unit, the distinct mod lists on the files it owns: the same change
  // written into each of a unit's weapons changes the unit once. byFile:
  // mods grouped by file.
  var listsByUnit = function (byFile, lookup) {
    var lists = {};
    _.forEach(byFile, function (fileMods, file) {
      _.forEach(drainSplit(fileMods), function (mods) {
        var changes = changesOf(mods);
        _.forEach(lookup.ownersOf(file), function (unit) {
          lists[unit] = lists[unit] || {};
          lists[unit][changes] = mods;
        });
      });
    });
    return lists;
  };

  var commanderLists = function (byFile, lookup, commander) {
    var lists = {};
    _.forEach(byFile, function (mods, file) {
      if (lookup.ownedBy(file, commander)) {
        _.forEach(drainSplit(mods), function (list) {
          lists[changesOf(list)] = list;
        });
      }
    });
    return lists;
  };

  var boostOf = function (total) {
    return 1 + WEIGHTS.heldTech * Math.tanh(total);
  };

  // What the stat mods an inventory holds make of each unit's worth, and each
  // commander's.
  var heldTechOf = function (inventory, lookup) {
    var byFile = _.groupBy(
      _.filter(inventory.mods || [], function (mod) {
        return _.includes(STAT_OPS, mod.op);
      }),
      "file"
    );
    var total = function (lists) {
      return _.sum(lists, function (list) {
        return totalDirection(list, lookup);
      });
    };
    var totals = _.mapValues(listsByUnit(byFile, lookup), total);
    var commanders = {};

    return {
      unit: function (unit) {
        return boostOf(totals[unit] || 0);
      },
      commander: function (commander) {
        if (!_.has(commanders, commander)) {
          commanders[commander] = boostOf(
            total(commanderLists(byFile, lookup, commander))
          );
        }
        return commanders[commander];
      },
    };
  };

  // Kept on context.memo: a hand's cards share the inventory before them.
  var heldTechFor = function (inventory, context) {
    var memo = context.memo;
    var cached =
      memo &&
      _.find(
        memo.heldTech,
        // Not the value shorthand: lodash 3 compares an object value by deep
        // equality, and this lookup must be by instance.
        // eslint-disable-next-line lodash/matches-prop-shorthand
        function (entry) {
          return entry.inventory === inventory;
        }
      );
    if (cached) {
      return cached.heldTech;
    }
    var heldTech = heldTechOf(inventory, context.lookup);
    if (memo) {
      memo.heldTech = (memo.heldTech || []).concat({
        inventory: inventory,
        heldTech: heldTech,
      });
    }
    return heldTech;
  };

  // The units a stat mod meets in an inventory: those the AI fields, its
  // commanders (its own and each Sub Commander's, one each), and those it
  // could field later - held out of reach, or obtainable and not stripped.
  var profileOf = function (inventory, context) {
    var lookup = context.lookup;
    var units = inventory.units || [];
    var cells = {};
    var cellOf = function (unit) {
      if (!_.has(cells, unit)) {
        var cell = lookup.classOf(unit);
        cells[unit] = cell && cell.cls !== "Commander" ? cell : undefined;
      }
      return cells[unit];
    };
    var fielded = _.filter(_.uniq(reachedOf(inventory, context)), cellOf);
    var later = _.difference(
      _.uniq(obtainableOf(context).concat(units)),
      fielded.concat(inventory.strippedUnits || [])
    ).sort();

    return {
      fielded: fielded,
      later: _.filter(later, cellOf),
      cellOf: cellOf,
      commanders: _.filter(
        [context.commander].concat(_.pluck(inventory.minions, "commander")),
        _.isString
      ),
    };
  };

  // A card's stat mods on a profile, each unit's direction scaled by its
  // held-tech boost. now: each fielded unit's worth, and WEIGHTS.commander
  // per commander. later: each later unit's worth at WEIGHTS.future, the
  // units the mods touch in a cell decaying on from the cell's fielded ones.
  var modsParts = function (mods, profile, context, heldTech) {
    var lookup = context.lookup;
    var byFile = _.groupBy(mods, "file");
    var direction = function (lists) {
      return _.sum(lists, function (list) {
        return meanDirection(list, lookup);
      });
    };
    var directions = _.mapValues(listsByUnit(byFile, lookup), direction);
    var commanderDirection = _.memoize(function (commander) {
      return direction(commanderLists(byFile, lookup, commander));
    });
    var focus = focusDomain(profile.fielded, lookup);
    var cellKey = function (unit) {
      return profile.cellOf(unit).key;
    };
    var fieldedInCell = _.countBy(profile.fielded, cellKey);
    var worth = function (unit) {
      return (
        directions[unit] *
        unitWorth(profile.cellOf(unit)) *
        WEIGHTS.modScale *
        heldTech.unit(unit)
      );
    };
    var parts = { now: 0, later: 0 };

    _.forEach(profile.fielded, function (unit) {
      if (directions[unit]) {
        parts.now +=
          worth(unit) *
          (profile.cellOf(unit).domain === focus ? WEIGHTS.focus : 1);
      }
    });
    _.forEach(profile.commanders, function (commander) {
      var direction = commanderDirection(commander);
      if (direction) {
        parts.now +=
          direction * WEIGHTS.commander * heldTech.commander(commander);
      }
    });

    var touched = _.filter(profile.later, function (unit) {
      return !!directions[unit];
    });
    _.forEach(_.groupBy(touched, cellKey), function (units, cell) {
      _.forEach(units, function (unit, index) {
        parts.later +=
          worth(unit) *
          WEIGHTS.future *
          Math.pow(WEIGHTS.decay, (fieldedInCell[cell] || 0) + index);
      });
    });

    return parts;
  };

  // The classes a player fields a domain with.
  var FIELDING = ["Factory", "Combat", "Fabber", "Titan"];

  // Every domain the given players field between them, for the team factor.
  // players: { units, commander, mods } each.
  var teamDomains = function (players, lookup) {
    var domains = [];
    _.forEach(players, function (player) {
      _.forEach(
        lookup.reachable(player.units || [], player.commander, player.mods),
        function (unit) {
          var cell = lookup.classOf(unit);
          if (cell && _.includes(FIELDING, cell.cls)) {
            domains.push(cell.domain);
          }
        }
      );
    });
    return _.uniq(domains).sort();
  };

  var round = function (value) {
    return Math.round(value * 10) / 10;
  };

  var PARTS = [
    "unlock",
    "mods",
    "later",
    "minions",
    "aiMods",
    "slots",
    "floor",
    "extra",
  ];

  // A card's value by part, unrounded. See scoreCard.
  var partsOf = function (before, after, context) {
    var effect = effectOf(before, after, context.memo);
    var fullness = before.maxCards ? before.cards.length / before.maxCards : 1;
    var heldTech = heldTechFor(before, context);
    var modsOn = function (mods, inventory) {
      return mods.length
        ? modsParts(mods, profileOf(inventory, context), context, heldTech)
        : { now: 0, later: 0 };
    };
    var added = modsOn(effect.addedMods, after);
    var removed = modsOn(effect.removedMods, before);
    var held = before.minions || [];
    var parts = {
      unlock: fixedUnits(context)
        ? 0
        : setValue(after, context, heldTech.unit) -
          setValue(before, context, heldTech.unit),
      mods: added.now - removed.now,
      later: added.later - removed.later,
      minions: 0,
      aiMods: Math.min(WEIGHTS.aiModCap, effect.addedAiMods) * WEIGHTS.aiMod,
      slots: effect.netSlots * (WEIGHTS.slotBase + WEIGHTS.slotFull * fullness),
      floor: 0,
      extra: 0,
    };

    _.forEach(_.drop(after.minions || [], held.length), function (minion, i) {
      parts.minions +=
        WEIGHTS.minion *
        Math.pow(WEIGHTS.minionDecay, held.length + i) *
        (minion && _.isString(minion.commander)
          ? heldTech.commander(minion.commander)
          : 1);
    });

    var seen =
      parts.unlock !== 0 ||
      parts.mods !== 0 ||
      parts.later !== 0 ||
      parts.minions !== 0 ||
      parts.aiMods !== 0 ||
      effect.netSlots !== -1;
    if (!seen && !context.namesUnits) {
      // A function when finding it costs a deal() call.
      var chance = _.isFunction(context.chance)
        ? context.chance()
        : context.chance;
      parts.floor =
        (WEIGHTS.floor * Math.min(Math.max(chance || 0, 0), 100)) / 100;
    }
    return parts;
  };

  // The total, then each part, rounded.
  var rounded = function (parts) {
    parts.total = round(
      parts.unlock +
        parts.mods +
        parts.later +
        parts.minions +
        parts.aiMods +
        parts.slots +
        parts.floor +
        parts.extra
    );
    _.forEach(PARTS, function (part) {
      parts[part] = round(parts[part]);
    });
    return parts;
  };

  // A card's value, by part. before and after are the saved inventories either
  // side of the card; context: lookup, commander, teamDomains, memo (shared
  // by the cards of a hand), fielded (a shared/coop_ai_fielded.js view, for
  // an AI whose race or add-ons field other units than those saved), and for
  // a card with no effect to see, namesUnits (it registers units in
  // gwoCardsToUnits) and chance (its own deal() weight for this inventory).
  // The held-tech boost is before's on both sides.
  var scoreCard = function (before, after, context) {
    return rounded(
      partsOf(fieldedOf(before, context), fieldedOf(after, context), context)
    );
  };

  // Whether after is offered more cards a deal than before.
  var dealsMore = function (before, after) {
    var view = function (inventory) {
      var ids = _.pluck(inventory.cards || [], "id");
      return {
        hasCard: function (id) {
          return _.includes(ids, id);
        },
      };
    };
    return (
      cardsDealHelpers.cardsOfferedCount(1, view(after)) >
      cardsDealHelpers.cardsOfferedCount(1, view(before))
    );
  };

  // A mod modDirection counts at WEIGHTS.otherOp: known to change, not by
  // how much.
  var unsized = function (mod) {
    return (
      !(_.includes(STAT_OPS, mod.op) && _.isNumber(mod.value)) &&
      !NO_EXTRA.test(mod.path || "")
    );
  };

  // A starting loadout's value: scoreCard's parts, less what its units are
  // worth beyond a head start where a card could grant them later, plus the
  // extra for doing what no part sizes. Its other parts stack with cards, so
  // they stand, and its mods decide what reaches the units a card could grant.
  var scoreLoadout = function (saved, next, context) {
    var before = fieldedOf(saved, context);
    var after = fieldedOf(next, context);
    var parts = partsOf(before, after, context);
    var boost = heldTechFor(before, context).unit;
    var effect = effectOf(before, after, context.memo);
    var grantable = _.intersection(effect.addedUnits, obtainableOf(context));
    var held = before.units || [];
    var replaceable =
      setValue(
        { units: held.concat(grantable), mods: after.mods },
        context,
        boost
      ) - setValue({ units: held, mods: after.mods }, context, boost);
    parts.unlock -= (1 - WEIGHTS.headStart) * replaceable;
    if (dealsMore(before, after) || _.some(effect.addedMods, unsized)) {
      parts.extra = WEIGHTS.extra;
    }
    return rounded(parts);
  };

  // Why a hand whose every card the prune would delete is rerolled or
  // declined.
  var PRUNED = "would be pruned";

  var rerollThreshold = function (fullness, rerollsUsed) {
    return round(
      WEIGHTS.rerollBase +
        WEIGHTS.rerollFull * fullness -
        WEIGHTS.rerollStep * rerollsUsed
    );
  };

  // The best of scored cards, ties broken by the stream so the same deal
  // always settles the same way.
  var best = function (scored, rng) {
    var top = _.max(_.pluck(scored, "total"));
    var tied = _.filter(scored, { total: top });
    return rng ? rng.pick(tied) : tied[0];
  };

  var drawWeight = function (entry) {
    return Math.max(entry.total, 0);
  };

  // A starting loadout drawn from scored ones, each with a chance in
  // proportion to its total; one at 0 or less is never drawn. undefined when
  // none is above 0. rng is the AI's loadout stream, or undefined in a war
  // without a seed.
  var chooseLoadout = function (scored, rng) {
    var index = cardsDealHelpers.chooseDealIndex(
      _.map(scored, function (entry) {
        return { chance: drawWeight(entry) };
      }),
      rng ? rng() : Math.random()
    );
    return _.isUndefined(index) ? undefined : scored[index];
  };

  // What to do with a hand. params: scored ({ index, id, total, loadout,
  // wouldPrune }), rerollsLeft, rerollsUsed, fullness, roomFor(card) (whether
  // the bank takes it without a deletion), held ({ index, id, total },
  // removable cards only), rng. A card that wouldPrune is never chosen.
  // Returns { action, index, deleteIndex, best, threshold, reason }; a
  // decline for a full bank carries the best card's index, to judge the held
  // cards against.
  var decide = function (params) {
    var scored = params.scored || [];

    if (!scored.length) {
      return { action: "decline", reason: "no cards" };
    }
    // A loadout is banked, never held, and an AI never banks.
    if (_.some(scored, "loadout")) {
      return { action: "decline", reason: "loadout" };
    }

    var threshold = rerollThreshold(params.fullness, params.rerollsUsed);
    var choosable = _.reject(scored, "wouldPrune");

    if (!choosable.length) {
      return params.rerollsLeft > 0
        ? { action: "reroll", threshold: threshold, reason: PRUNED }
        : { action: "decline", reason: PRUNED };
    }

    var choice = best(choosable, params.rng);

    if (params.rerollsLeft > 0 && choice.total < threshold) {
      return {
        action: "reroll",
        best: choice.total,
        threshold: threshold,
      };
    }

    if (choice.total <= 0) {
      return { action: "decline", reason: "nothing worth a slot" };
    }

    if (params.roomFor(choice)) {
      return { action: "take", index: choice.index, best: choice.total };
    }

    var weakest = _.first(_.sortBy(params.held || [], "total"));
    if (weakest && choice.total > weakest.total + WEIGHTS.swapMargin) {
      return {
        action: "swap",
        index: choice.index,
        deleteIndex: weakest.index,
        deleteId: weakest.id,
        best: choice.total,
      };
    }

    return { action: "decline", reason: "bank full", index: choice.index };
  };

  var formatParts = function (parts) {
    return (
      "unlock " +
      parts.unlock +
      " mods " +
      parts.mods +
      " later " +
      parts.later +
      " minions " +
      parts.minions +
      " aiMods " +
      parts.aiMods +
      " slots " +
      parts.slots +
      " floor " +
      parts.floor +
      " extra " +
      parts.extra
    );
  };

  var formatAction = function (decision, scored) {
    var chosen = _.find(scored, { index: decision.index });
    switch (decision.action) {
      case "reroll":
        if (decision.reason) {
          return "reroll (" + decision.reason + ")";
        }
        return (
          "reroll (best " +
          decision.best +
          " < threshold " +
          decision.threshold +
          ")"
        );
      case "take":
        return "took " + chosen.id;
      case "swap":
        return "deleted " + decision.deleteId + " took " + chosen.id;
      default:
        return "declined (" + decision.reason + ")";
    }
  };

  // A card's worth to The Guardians, where the deal judged it.
  var formatGuardians = function (card) {
    if (!_.isNumber(card.guardians)) {
      return "";
    }
    return (
      ", guardians " + card.guardians + (card.wouldPrune ? ", would prune" : "")
    );
  };

  // One log line per hand offered, for tuning the weights: everything the AI
  // was offered, how it scored each card, and what it did.
  var describeHand = function (params) {
    return (
      "[GW COOP AI] " +
      params.name +
      " deal=" +
      params.deal +
      " star=" +
      params.star +
      " hand=" +
      params.scored.length +
      " via=" +
      params.via +
      " offered: " +
      _.map(params.scored, function (card) {
        return (
          card.id +
          "=" +
          card.total +
          " (" +
          formatParts(card) +
          formatGuardians(card) +
          ")"
        );
      }).join(", ") +
      " -> " +
      formatAction(params.decision, params.scored)
    );
  };

  var percent = function (share) {
    return Math.round(share * 1000) / 10;
  };

  // The same for the starting loadout: every candidate, its score, and its
  // chance of being drawn from the pool (all of them unless given); the
  // candidates dropped, with the gap no card closes; and under Unique AI
  // loadouts, the loadouts in use and whether the draw fell back to the whole
  // pool.
  var describeLoadouts = function (params) {
    var pool = params.pool || params.scored;
    var weight = _.sum(_.map(pool, drawWeight));
    var chanceOf = function (card) {
      return weight && _.includes(pool, card)
        ? percent(drawWeight(card) / weight)
        : 0;
    };
    var dropped = _.map(params.dropped, function (entry) {
      return entry.id + " (" + entry.gap + ")";
    });
    var fallback = params.fullPool ? " (all in use: full pool)" : "";
    var used = params.used
      ? " used: " + (params.used.join(", ") || "none") + fallback
      : "";

    return (
      "[GW COOP AI] " +
      params.name +
      " loadout via=" +
      params.via +
      " candidates: " +
      _.map(params.scored, function (card) {
        return (
          card.id +
          "=" +
          card.total +
          " (" +
          formatParts(card) +
          " chance " +
          chanceOf(card) +
          "%)"
        );
      }).join(", ") +
      (dropped.length ? " dropped: " + dropped.join(", ") : "") +
      used +
      " -> " +
      (params.chosen ? "chose " + params.chosen : "none")
    );
  };

  return {
    WEIGHTS: WEIGHTS,
    keyOf: keyOf,
    effectOf: effectOf,
    unitWorth: unitWorth,
    setValue: setValue,
    modDirection: modDirection,
    modDirections: modDirections,
    focusDomain: focusDomain,
    teamDomains: teamDomains,
    scoreCard: scoreCard,
    scoreLoadout: scoreLoadout,
    rerollThreshold: rerollThreshold,
    best: best,
    chooseLoadout: chooseLoadout,
    decide: decide,
    describeHand: describeHand,
    describeLoadouts: describeLoadouts,
  };
});
