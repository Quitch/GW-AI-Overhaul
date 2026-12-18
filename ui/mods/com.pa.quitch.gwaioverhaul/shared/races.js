// The race registry: what a unit faction is to Galactic War, and the pure
// arithmetic every race-aware caller routes through. No engine globals, no
// model - see races.md.
define([
  "coui://ui/mods/com.pa.quitch.gwaioverhaul/shared/unit_cells.js",
  "coui://ui/mods/com.pa.quitch.gwaioverhaul/shared/races_shipped.js",
  "coui://ui/mods/com.pa.quitch.gwaioverhaul/shared/addons_shipped.js",
  "coui://ui/mods/com.pa.quitch.gwaioverhaul/shared/ids.js",
  "coui://ui/mods/com.pa.quitch.gwaioverhaul/shared/units.js",
], function (unitCells, shipped, shippedAddons, ids, gwoUnit) {
  var MLA_ID = "mla";
  var TITANS = "Titans";

  // Which unit factions each AI brain has build orders for. Titans reads the
  // race mod's own files; Queller ships Legion beside MLA, and its server mod
  // Bugs and Exiles too; Penchant ships Penchant AI's copies of the race's
  // files and reads the rest from the mod.
  var BRAINS = {
    Titans: "*",
    Queller: [MLA_ID, "legion", "bugs", "exiles"],
    Penchant: [MLA_ID, "legion", "bugs", "exiles"],
  };

  // Brains whose race trees also take the race mod's own files, as the race's
  // `titans` layer names them, from this root. See races.md, "Race trees".
  var LIVE_ROOTS = { penchant: "/pa/ai/" };

  var VANILLA_BIT = "Custom58";
  var VANILLA_UNIT_TYPE = "UNITTYPE_" + VANILLA_BIT;
  // The hue MLA's commander preview art ships in (blue team paint).
  var MLA_ART_HUE = 210;
  // The base game's player-list icon, which MLA and any race without its own
  // pair shows.
  var STOCK_PLAYER_ICON = {
    fill: "coui://ui/main/game/live_game/img/players_list_panel/icon_player_fill.png",
    outline:
      "coui://ui/main/game/live_game/img/players_list_panel/icon_player_outline.png",
  };
  var NEUTRAL_COLOUR = [160, 160, 160];

  var registry = {};
  var order = [];
  // Add-ons: server mods that add units to races that exist rather than
  // being one. A separate registry; nothing here is ever MLA. Registered is
  // not active: the shipped descriptors register at load whether or not
  // their mods are enabled, and race_mods.js activates the ones whose mod
  // is. See races.md, "Add-ons".
  var addonRegistry = {};
  var addonOrder = [];
  var activeAddonIds = [];
  // Capability-cell indexes by race id, built by race_cells.js once the specs
  // are read. See unit_cells.js.
  var cellsById = {};
  // foreignUnitPaths, rebuilt after any registration.
  var foreignCache;
  // { identifier: true } for the active server mods, as race_mods.js last
  // read them. Undefined until then, and nothing is disabled.
  var activeMods;
  var disabledCache;

  var normalizeId = ids.normalize;

  // See races.md, "Capability cells".
  var stockPaths = {};
  _.forEach(gwoUnit, function (path) {
    if (_.isString(path)) {
      stockPaths[path] = true;
    }
  });

  // `unitNames` names units by the keys of `units` and is compiled to
  // path -> name.
  var compileNames = function (units, unitNames) {
    var byPath = {};

    _.forEach(unitNames || {}, function (name, key) {
      if (!_.isUndefined(units[key])) {
        byPath[units[key]] = name;
      }
    });

    return byPath;
  };

  // Only a race tree's builds are silenced, so an entry names race units
  // alone. This refuses the stock paths it can tell (a table can key one),
  // not every one. See races.md, "Disabled units".
  var compileDisabled = function (entries, unitPaths) {
    var valid =
      _.isArray(entries) &&
      _.every(entries, function (entry) {
        return (
          _.isPlainObject(entry) &&
          _.isArray(entry.units) &&
          _.every(entry.units, function (path) {
            return unitPaths[path] === true && !stockPaths[path];
          }) &&
          _.isArray(entry.unlessServerMods) &&
          _.every(entry.unlessServerMods, _.isString)
        );
      });

    if (!valid) {
      throw new Error(
        "gwoRaces: disabledUnits takes [{ units, unlessServerMods }], with" +
          " units from the race's own table that are not stock"
      );
    }

    return entries;
  };

  // `units` is the race's own table (race key -> race path), for cards
  // written for the race alone.
  var compile = function (descriptor) {
    var units = descriptor.units || {};
    var unitPaths = {};

    _.forEach(units, function (path) {
      if (_.isString(path)) {
        unitPaths[path] = true;
      }
    });

    return _.assign({}, descriptor, {
      id: normalizeId(descriptor.id),
      aiOnly: descriptor.aiOnly === true,
      serverMods: _.map(descriptor.serverMods || [], normalizeId),
      commanders: descriptor.commanders || [],
      ai: descriptor.ai || {},
      disabledUnits: compileDisabled(descriptor.disabledUnits || [], unitPaths),
      units: units,
      unitPaths: unitPaths,
      unitNames: compileNames(units, descriptor.unitNames),
    });
  };

  // `layers` is { [raceId]: { [brainKey]: { unitMaps, sources } } }: the AI
  // files the add-on ships for each race, which join that race's layer.
  var compileAddon = function (descriptor) {
    var units = descriptor.units || {};

    return _.assign({}, descriptor, {
      id: normalizeId(descriptor.id),
      serverMods: _.map(descriptor.serverMods || [], normalizeId),
      layers: descriptor.layers || {},
      units: units,
      unitNames: compileNames(units, descriptor.unitNames),
    });
  };

  var MLA = compile({
    id: MLA_ID,
    name: "!LOC:MLA",
    serverMods: [],
    unitTypeBit: VANILLA_BIT,
    colourFaction: 0,
    commanderTypes: {
      unitType: VANILLA_UNIT_TYPE,
      buildable: "CmdBuild & Custom58",
    },
    commanders: [],
    ai: {},
    units: {},
  });

  var register = function (descriptor) {
    var id = normalizeId(descriptor && descriptor.id);

    if (!id || id === MLA_ID) {
      throw new Error("gwoRaces: a race needs an id other than mla");
    }

    var compiled = compile(descriptor);

    if (!registry[id]) {
      order.push(id);
    }

    registry[id] = compiled;
    foreignCache = undefined;
    disabledCache = undefined;

    return registry[id];
  };

  var byId = function (id) {
    var wanted = normalizeId(id);

    if (!wanted || wanted === MLA_ID) {
      return MLA;
    }

    return registry[wanted];
  };

  var all = function () {
    return [MLA].concat(
      _.map(order, function (id) {
        return registry[id];
      })
    );
  };

  var isMla = function (id) {
    var wanted = normalizeId(id);

    return !wanted || wanted === MLA_ID || !registry[wanted];
  };

  // A race only GWO's own AI armies field: never offered to a player, an
  // enemy faction, or a brain table row. Takes a descriptor or an id. See
  // races.md, "AI-only races".
  var isAiOnly = function (race) {
    var descriptor = _.isString(race) ? byId(race) : race;

    return !!(descriptor && descriptor.aiOnly);
  };

  var offerable = function (list) {
    return _.reject(list || [], isAiOnly);
  };

  var hasServerMod = function (active, descriptor) {
    return _.some(descriptor.serverMods, function (identifier) {
      return _.includes(active, identifier);
    });
  };

  // The races whose server mod is active: any of the identifiers a race
  // lists, matched exactly. MLA is always present.
  var detect = function (activeIdentifiers) {
    var active = _.map(activeIdentifiers || [], normalizeId);

    return _.filter(all(), function (race) {
      return race.id === MLA_ID || hasServerMod(active, race);
    });
  };

  var registerAddon = function (descriptor) {
    var id = normalizeId(descriptor && descriptor.id);

    if (!id) {
      throw new Error("gwoRaces: an add-on needs an id");
    }

    if (!addonRegistry[id]) {
      addonOrder.push(id);
    }

    addonRegistry[id] = compileAddon(descriptor);
    foreignCache = undefined;

    return addonRegistry[id];
  };

  var addonById = function (id) {
    return addonRegistry[normalizeId(id)];
  };

  var addons = function () {
    return _.map(addonOrder, function (id) {
      return addonRegistry[id];
    });
  };

  var detectAddons = function (activeIdentifiers) {
    var active = _.map(activeIdentifiers || [], normalizeId);

    return _.filter(addons(), function (addon) {
      return hasServerMod(active, addon);
    });
  };

  // Which add-ons' server mods are enabled, by add-on id; replaces the set.
  // An id nothing registered is harmless.
  var activateAddons = function (ids) {
    activeAddonIds = _.map(ids || [], normalizeId);
  };

  var activeAddons = function () {
    return _.filter(addons(), function (addon) {
      return _.includes(activeAddonIds, addon.id);
    });
  };

  // The faction bits a unit may carry and still belong to something: vanilla's
  // and every registered race's. A unit under any other Custom bit is
  // exclusive - built only by whatever's buildable_types names it. See
  // races.md, "Add-ons".
  var knownBits = function () {
    return _.uniq(
      [VANILLA_BIT].concat(_.filter(_.pluck(all(), "unitTypeBit"), _.isString))
    );
  };

  // Every add-on unit, as { path: true }: MLA's add-on index is these and
  // nothing else.
  var addonUnitPaths = function () {
    var paths = {};

    _.forEach(addons(), function (addon) {
      _.forEach(addon.units, function (path) {
        paths[path] = true;
      });
    });

    return paths;
  };

  // Every path in a registered race's or add-on's `units` table that is not
  // stock, as { path: true }. See races.md, "Capability cells".
  var foreignUnitPaths = function () {
    if (!foreignCache) {
      foreignCache = {};
      _.forEach(
        _.map(all(), "units").concat(_.map(addons(), "units")),
        function (units) {
          _.forEach(units, function (path) {
            if (_.isString(path) && !stockPaths[path]) {
              foreignCache[path] = true;
            }
          });
        }
      );
    }

    return foreignCache;
  };

  var hasOwn = function (object, key) {
    return Object.prototype.hasOwnProperty.call(object, key);
  };

  var ownTable = function (raceId, path) {
    return !isMla(raceId) && hasOwn(byId(raceId).unitPaths, path);
  };

  // Replaces the set. `mods` is [{ identifier, fileSystem }]. A mod installed
  // as a folder is left out: its files reach no Galactic War battle.
  var setActiveServerMods = function (mods) {
    activeMods = {};
    _.forEach(mods || [], function (mod) {
      var identifier = normalizeId(mod && mod.identifier);
      if (identifier && !mod.fileSystem) {
        activeMods[identifier] = true;
      }
    });
    disabledCache = undefined;
  };

  var serverModActive = function (identifier) {
    return hasOwn(activeMods, normalizeId(identifier));
  };

  // { path: true } for every unit a race disables while none of the server
  // mods its entry names is active. See races.md, "Disabled units".
  var disabledUnits = function () {
    if (!disabledCache) {
      disabledCache = {};
      _.forEach(activeMods ? all() : [], function (race) {
        _.forEach(race.disabledUnits, function (entry) {
          if (!_.some(entry.unlessServerMods, serverModActive)) {
            _.forEach(entry.units, function (path) {
              disabledCache[path] = true;
            });
          }
        });
      });
    }

    return disabledCache;
  };

  var withoutDisabled = function (paths) {
    var disabled = disabledUnits();

    if (_.isEmpty(disabled)) {
      return paths;
    }

    return _.reject(paths, function (path) {
      return hasOwn(disabled, path);
    });
  };

  // What a player of this race fields for the paths held, through its cells.
  // A path in `removed` is never brought in by translation, and a disabled
  // unit is never fielded. See races.md, "Capability cells".
  var fieldedFor = function (raceId, held, cells, removed) {
    if (!cells) {
      return withoutDisabled(held || []);
    }

    if (isMla(raceId)) {
      return withoutDisabled(
        unitCells.addonUnitsFor(held, cells.vanilla, cells.race, removed)
      );
    }

    return withoutDisabled(
      unitCells.buildableStockUnits(
        unitCells.raceUnitsFor(held, cells.vanilla, cells.race, removed),
        held,
        stockUnitsFor(raceId),
        cells.vanilla,
        cells.race
      )
    );
  };

  // Kept per race until its index is replaced.
  var reachable = {};
  var reachableUnits = function (raceId, index) {
    var id = normalizeId(raceId) || MLA_ID;

    if (!reachable[id] || reachable[id].index !== index) {
      var units = {};
      _.forEach(
        fieldedFor(raceId, index.vanilla.units, index),
        function (path) {
          units[path] = true;
        }
      );
      reachable[id] = { index: index, units: units };
    }

    return reachable[id].units;
  };

  // `index` defaults to the race's published cells. See races.md,
  // "Capability cells".
  var fieldsUnit = function (raceId, path, index) {
    if (hasOwn(disabledUnits(), path)) {
      return false;
    }

    if (ownTable(raceId, path)) {
      return true;
    }

    var cells = index || cellsOf(raceId);
    if (!cells) {
      return false;
    }

    if (cells.race.exclusive[path]) {
      return !!reachableUnits(raceId, cells)[path];
    }

    return (
      hasOwn(cells.race.cellOf, path) || hasOwn(cells.race.partIndex, path)
    );
  };

  // Replicate Technology's units, which an army of MLA or of a race the card
  // has a list for fields once it holds them, in a war with Replicate stars.
  // See races.md, "Replicate".
  var lent = {};
  lent[gwoUnit.replicate.factory] = true;
  lent[gwoUnit.replicate.grug] = true;
  var BORROWERS = ["legion", "bugs", "exiles"];
  var lending = true;

  var lendReplicate = function (on) {
    lending = !!on;
  };

  var borrowsReplicate = function (raceId) {
    return isMla(raceId) || _.includes(BORROWERS, normalizeId(raceId));
  };

  var fieldsForeign = function (raceId, path, cells) {
    return (
      (lending && hasOwn(lent, path) && borrowsReplicate(raceId)) ||
      fieldsUnit(raceId, path, cells)
    );
  };

  // See races.md, "Capability cells".
  var ownedPaths = function (raceId, paths, cells) {
    var foreign = foreignUnitPaths();

    return _.filter(paths || [], function (path) {
      return !foreign[path] || fieldsForeign(raceId, path, cells);
    });
  };

  // A raceOnly mod is for the armies of the race it names. See
  // tech-cards.md, "Which races a card reaches".
  var forRace = function (raceId, mod) {
    return (
      !mod ||
      !mod.raceOnly ||
      normalizeId(mod.raceOnly) ===
        (isMla(raceId) ? MLA_ID : normalizeId(raceId))
    );
  };

  // See races.md, "Capability cells".
  var modsFor = function (raceId, mods, cells, has) {
    var foreign = foreignUnitPaths();
    var owned = _.filter(mods || [], function (mod) {
      var file = mod && mod.file;
      return (
        forRace(raceId, mod) &&
        (!_.isString(file) ||
          !foreign[file] ||
          (_.isFunction(has) && has(file)) ||
          fieldsUnit(raceId, file, cells))
      );
    });

    if (!cells) {
      return owned;
    }

    return unitCells.expandMods(owned, cells.vanilla, cells.race, has, foreign);
  };

  var hasName = function (descriptor, path) {
    return !!descriptor && hasOwn(descriptor.unitNames, path);
  };

  // A unit's display name: the race's, else any add-on's, else undefined for
  // the caller's own table.
  var unitName = function (raceId, path) {
    var race = byId(raceId);

    if (hasName(race, path)) {
      return race.unitNames[path];
    }

    var addon = _.find(addons(), function (candidate) {
      return hasName(candidate, path);
    });

    return addon ? addon.unitNames[path] : undefined;
  };

  // A race layer that names server mods ships in them alone, so the brain
  // runs the race while one is active, or before the first read. See
  // races.md, "Brains".
  var layerModActive = function (brain, raceId) {
    var config = byId(raceId).ai[brainKeyOf(brain)];
    var mods = (config && config.serverMods) || [];

    return !mods.length || !activeMods || _.some(mods, serverModActive);
  };

  var supportedBy = function (brain, raceId) {
    var supported = BRAINS[brain];

    if (isMla(raceId)) {
      return true;
    }

    return (
      (supported === "*" || _.includes(supported || [], normalizeId(raceId))) &&
      layerModActive(brain, raceId)
    );
  };

  // The brain an army of this race actually runs: the war's, or Titans when
  // the war's has no build orders for the race. See races.md.
  var brainFor = function (brain, raceId) {
    return supportedBy(brain, raceId) ? brain : TITANS;
  };

  // The brains that support every race listed - the war picker's options.
  var brainsFor = function (raceIds) {
    return _.filter(_.keys(BRAINS), function (brain) {
      return _.every(raceIds || [], function (raceId) {
        return supportedBy(brain, raceId);
      });
    });
  };

  var setCells = function (raceId, index) {
    cellsById[normalizeId(raceId)] = index;
  };

  var cellsOf = function (raceId) {
    return cellsById[normalizeId(raceId)];
  };

  var namesForeignUnit = function (cardUnits) {
    var foreign = foreignUnitPaths();

    return _.some(unitCells.unitList(cardUnits), function (path) {
      return !!foreign[path];
    });
  };

  // Until the race's cells are built, every card naming a stock unit is
  // offered rather than nothing. See races.md, "Capability cells".
  var cardUsable = function (raceId, cardUnits) {
    var units = unitCells.unitList(cardUnits);

    if (_.isEmpty(units)) {
      return true;
    }

    var foreign = foreignUnitPaths();
    var split = _.partition(units, function (path) {
      return !!foreign[path];
    });

    if (
      _.some(split[0], function (path) {
        return fieldsUnit(raceId, path);
      })
    ) {
      return true;
    }

    if (_.isEmpty(split[1])) {
      return false;
    }

    if (isMla(raceId)) {
      return true;
    }

    var index = cellsOf(raceId);

    return !index || unitCells.cardUsable(split[1], index.vanilla, index.race);
  };

  // The units a card reaches for a player of this race, for the tooltips.
  // `mods` are what the card adds; when each is stockOnly, the units they
  // name join the entry's, and no stand-in is listed. See races.md,
  // "Capability cells".
  var cardUnitsFor = function (raceId, cardUnits, cells, mods) {
    var foreign = foreignUnitPaths();
    var isForeign = function (path) {
      return !!foreign[path];
    };
    // A race's table names its weapons and ammo too.
    var isForeignUnit = function (path) {
      return hasOwn(cells.race.cellOf, path) || hasOwn(lent, path);
    };
    var stockOnly = !!cells && unitCells.allStockOnly(mods);
    var named = _.partition(unitCells.unitList(cardUnits), isForeign);
    var changed = _.partition(
      stockOnly
        ? unitCells.unitList(_.filter(_.pluck(mods, "file"), _.isString))
        : [],
      isForeign
    );
    var fielded = _.filter(
      named[0].concat(_.filter(changed[0], isForeignUnit)),
      function (path) {
        return fieldsForeign(raceId, path, cells);
      }
    );
    var stock = named[1];

    if (stockOnly) {
      stock = unitCells.stockOnlyCardUnitsFor(
        stock,
        changed[1],
        cells.vanilla,
        isMla(raceId)
      );
    } else if (cells) {
      stock = (
        isMla(raceId) ? unitCells.addonCardUnitsFor : unitCells.cardUnitsFor
      )(stock, cells.vanilla, cells.race);
    }

    return _.uniq(stock.concat(fielded));
  };

  // An AI descriptor carries `race`; an inventory carries the global tag,
  // through getTag on the live GWInventory or as plain `tags` once serialised
  // into a co-op record. Plain tags are read first: a save() copy carries
  // getTag too (ko.toJS copies the prototype), and it throws off a live one.
  var raceOf = function (source) {
    if (!source) {
      return MLA_ID;
    }

    var id = source.race;

    if (_.isUndefined(id) && _.isPlainObject(source.tags)) {
      id = source.tags.global && source.tags.global.playerRace;
    } else if (_.isUndefined(id) && _.isFunction(source.getTag)) {
      id = source.getTag("global", "playerRace");
    }

    return isMla(id) ? MLA_ID : normalizeId(id);
  };

  // A race's own build tree sits beside the brain's, never inside it:
  // /pa/ai/ -> /pa/ai_race_legion/, /pa/ai_queller/q_uber/ ->
  // /pa/ai_queller_race_legion/q_uber/. See ai-paths.md.
  var aiRoot = function (raceId, basePath) {
    if (isMla(raceId)) {
      return basePath;
    }

    return basePath.replace(
      /^(\/pa\/[^/]+)(\/|$)/,
      function (match, root, sep) {
        return root + "_race_" + normalizeId(raceId) + sep;
      }
    );
  };

  // A vanilla unit a race army keeps (the Colonel): the race's unit-type bit
  // in place of the vanilla one, so the race's builders may build it.
  var unitRetagMods = function (raceId, unitPath) {
    var race = byId(raceId);

    if (!race || race.id === MLA_ID || !race.commanderTypes) {
      return [];
    }

    return [
      {
        file: unitPath,
        path: "unit_types",
        op: "pull",
        value: [VANILLA_UNIT_TYPE],
      },
      {
        file: unitPath,
        path: "unit_types",
        op: "push",
        value: [race.commanderTypes.unitType],
      },
    ];
  };

  // A vanilla commander fielded by a race: the retag plus the race's build
  // list and metal extractor names. See races.md.
  var commanderRetagMods = function (raceId, commanderPath) {
    var mods = unitRetagMods(raceId, commanderPath);

    if (!mods.length) {
      return mods;
    }

    var types = byId(raceId).commanderTypes;
    mods.push({
      file: commanderPath,
      path: "buildable_types",
      op: "replace",
      value: types.buildable,
    });
    if (types.metalExtractorNames) {
      mods.push({
        file: commanderPath,
        path: "ai_metal_extractor_names",
        op: "replace",
        value: _.clone(types.metalExtractorNames),
      });
    }

    return mods;
  };

  var brainKeyOf = function (brain) {
    return _.isString(brain) ? brain.toLowerCase() : "";
  };

  var liveRootOf = function (brain) {
    var key = brainKeyOf(brain);

    return _.has(LIVE_ROOTS, key) ? LIVE_ROOTS[key] : undefined;
  };

  // Every layer a brain's merged source listing carries beside the base
  // files, by race id: each race's own `ai` block plus what every active
  // add-on ships for that race under the brain, MLA's included. An inactive
  // add-on's files are not on disk, and unitMapsFor reads each map it names.
  // An add-on layer for a race id nothing registered still appears - its
  // files are not base files either way. See races.md, "Add-ons".
  var layersFor = function (brainKey) {
    var layers = {};
    var add = function (raceId, config) {
      var layer = layers[raceId] || { unitMaps: [], sources: [] };

      layers[raceId] = {
        unitMaps: layer.unitMaps.concat((config && config.unitMaps) || []),
        sources: layer.sources.concat((config && config.sources) || []),
      };
    };

    _.forEach(all(), function (race) {
      add(race.id, race.ai[brainKey]);
    });
    _.forEach(activeAddons(), function (addon) {
      _.forEach(addon.layers, function (brains, raceId) {
        add(normalizeId(raceId), brains && brains[brainKey]);
      });
    });

    return layers;
  };

  // The race's own unit for each stock key the engine reads by name; null
  // keeps the stock unit. None for MLA.
  var engineKeysFor = function (raceId) {
    var race = byId(raceId);

    return (race && race.engineKeys) || {};
  };

  // The stock units the race builds with MLA builders it fields, although a
  // race unit shares their cell. None for MLA. See races.md, "Units a race
  // builds itself".
  var stockUnitsFor = function (raceId) {
    var race = byId(raceId);

    return (race && race.stockUnits) || [];
  };

  // The race's unit map files for a brain, its add-ons' included, absolute.
  // MLA's are its add-ons' alone: the engine loads only tagged maps, so an
  // add-on's untagged map beside the brain's is never read.
  var unitMapsFor = function (raceId, brain, sourceRoot) {
    var race = byId(raceId);

    if (!race) {
      return [];
    }

    var layer = layersFor(brainKeyOf(brain))[race.id];

    return _.map(layer.unitMaps, function (map) {
      return _.startsWith(map, "/") ? map : sourceRoot + map;
    });
  };

  // The hue a race's commander preview art ships in, for the picker's tint.
  var commanderArtHue = function (raceId) {
    var race = byId(raceId);
    var hue = race && race.commanderArtHue;

    return _.isNumber(hue) ? hue : MLA_ART_HUE;
  };

  var isRgb = function (value) {
    return (
      _.isArray(value) &&
      value.length >= 3 &&
      _.every(value.slice(0, 3), _.isFinite)
    );
  };

  var factionColour = function (factions, index) {
    var faction = _.isNumber(index) && factions && factions[index];
    var colour = faction && _.isArray(faction.color) && faction.color[0];

    return isRgb(colour) ? colour : undefined;
  };

  var isIconPair = function (icon) {
    return (
      !!icon &&
      _.isString(icon.fill) &&
      icon.fill.length > 0 &&
      _.isString(icon.outline) &&
      icon.outline.length > 0
    );
  };

  // A loadout card's icon for the race: its player-list icon in its GW
  // faction's colour. `factions` is shared/gw_factions. See races.md,
  // "Loadout card race icons".
  var raceBadge = function (race, factions) {
    var descriptor = race || MLA;
    var rgb =
      factionColour(factions, descriptor.colourFaction) ||
      (isRgb(descriptor.raceColour) ? descriptor.raceColour : NEUTRAL_COLOUR);
    var icon = isIconPair(descriptor.playerIcon)
      ? descriptor.playerIcon
      : STOCK_PLAYER_ICON;

    return {
      id: descriptor.id,
      name: descriptor.name,
      fill: icon.fill,
      outline: icon.outline,
      colour: "rgb(" + _.map(rgb.slice(0, 3), Math.round).join(",") + ")",
    };
  };

  var isRaceCommander = function (raceId, commanderPath) {
    var race = byId(raceId);

    return !!race && _.some(race.commanders, "spec", commanderPath);
  };

  // The spec mods a race army needs for its commander: none for one of the
  // race's own, the retag for a vanilla one it keeps (Pumpkin, Unicorn).
  var commanderModsFor = function (raceId, commanderPath) {
    if (
      isMla(raceId) ||
      !_.isString(commanderPath) ||
      isRaceCommander(raceId, commanderPath)
    ) {
      return [];
    }

    return commanderRetagMods(raceId, commanderPath);
  };

  var commanderFor = function (rng, raceId) {
    var race = byId(raceId);

    if (!race || !race.commanders.length) {
      return undefined;
    }

    var chosen = rng ? rng.pick(race.commanders) : _.sample(race.commanders);

    return chosen && chosen.spec;
  };

  // One race per faction. Independent draws by default; `unique` draws without
  // replacement until the pool is spent, then refills it, and `taken` (races
  // already in play) count as drawn in the first pass. See galaxy.md.
  var assign = function (rng, factionIds, pool, options) {
    var unique = !!(options && options.unique);
    var taken = _.map((options && options.taken) || [], normalizeId);
    var choices = _.filter(_.map(pool || [], normalizeId), "length");
    var result = {};
    var remaining = [];

    if (!choices.length) {
      choices = [MLA_ID];
    }

    // A refill is the whole pool, so a taken race is reused only once every
    // other race has been.
    var firstPass = _.difference(choices, taken);
    var passes = unique && firstPass.length ? [firstPass] : [];

    _.forEach(factionIds || [], function (factionId) {
      if (!unique) {
        result[factionId] = rng.pick(choices);
        return;
      }

      if (!remaining.length) {
        remaining = rng.shuffle(
          passes.length ? passes.shift() : choices.slice()
        );
      }

      result[factionId] = remaining.shift();
    });

    return result;
  };

  // The pool less the excluded ids, in the pool's order. An id matches as
  // written: isMla reads an unknown id as MLA, which would take MLA out with
  // every uninstalled race.
  var allowedRaces = function (pool, excluded) {
    var out = _.map(_.isArray(excluded) ? excluded : [], normalizeId);
    return _.reject(pool || [], function (id) {
      return _.includes(out, normalizeId(id));
    });
  };

  // A side's excluded ids after its switches are applied: the stored ids the
  // table did not list, which stay, and the listed ids left off.
  var excludedAfter = function (stored, listedIds, onIds) {
    var listed = _.map(listedIds || [], normalizeId);
    var kept = _.filter(
      _.map(_.isArray(stored) ? stored : [], normalizeId),
      function (id) {
        return id.length > 0 && !_.includes(listed, id);
      }
    );
    return _.uniq(
      kept.concat(_.difference(listed, _.map(onIds || [], normalizeId)))
    );
  };

  // What a war records of its race restrictions: the races each side may
  // field, and only for a side that loses an active race.
  var restrictionRecord = function (installed, enemyExcluded, coopAiExcluded) {
    var pool = _.uniq([MLA_ID].concat(installed || []));
    var record = {};
    var enemyAllowed = allowedRaces(pool, enemyExcluded);
    var coopAiAllowed = allowedRaces(pool, coopAiExcluded);
    if (enemyAllowed.length < pool.length) {
      record.enemyAllowed = enemyAllowed;
    }
    if (coopAiAllowed.length < pool.length) {
      record.coopAiAllowed = coopAiAllowed;
    }
    return record;
  };

  // Registered as this module loads, so every module that depends on it sees
  // the shipped races at once - the war panel reads them before any scene
  // script's requireGW callback has run. Third-party races arrive through
  // race_mods.js. See races.md.
  var registerShipped = function () {
    _.forEach(shipped, function (descriptor) {
      try {
        register(descriptor);
      } catch (e) {
        console.error(
          "gwoRaces: shipped race not registered: " + (e.message || e)
        );
      }
    });
    _.forEach(shippedAddons, function (descriptor) {
      try {
        registerAddon(descriptor);
      } catch (e) {
        console.error(
          "gwoRaces: shipped add-on not registered: " + (e.message || e)
        );
      }
    });
  };

  registerShipped();

  return {
    MLA_ID: MLA_ID,
    TITANS: TITANS,
    BRAINS: BRAINS,
    register: register,
    normalizeId: normalizeId,
    byId: byId,
    all: all,
    isMla: isMla,
    isAiOnly: isAiOnly,
    offerable: offerable,
    detect: detect,
    registerAddon: registerAddon,
    addonById: addonById,
    addons: addons,
    detectAddons: detectAddons,
    activateAddons: activateAddons,
    activeAddons: activeAddons,
    setActiveServerMods: setActiveServerMods,
    disabledUnits: disabledUnits,
    withoutDisabled: withoutDisabled,
    knownBits: knownBits,
    addonUnitPaths: addonUnitPaths,
    foreignUnitPaths: foreignUnitPaths,
    namesForeignUnit: namesForeignUnit,
    fieldsUnit: fieldsUnit,
    lendReplicate: lendReplicate,
    borrowsReplicate: borrowsReplicate,
    ownedPaths: ownedPaths,
    fieldedFor: fieldedFor,
    modsFor: modsFor,
    cardUnitsFor: cardUnitsFor,
    unitName: unitName,
    brainKeyOf: brainKeyOf,
    liveRootOf: liveRootOf,
    layersFor: layersFor,
    supportedBy: supportedBy,
    brainFor: brainFor,
    brainsFor: brainsFor,
    setCells: setCells,
    cellsOf: cellsOf,
    cardUsable: cardUsable,
    raceOf: raceOf,
    aiRoot: aiRoot,
    unitRetagMods: unitRetagMods,
    commanderRetagMods: commanderRetagMods,
    commanderModsFor: commanderModsFor,
    isRaceCommander: isRaceCommander,
    commanderArtHue: commanderArtHue,
    STOCK_PLAYER_ICON: STOCK_PLAYER_ICON,
    raceBadge: raceBadge,
    commanderFor: commanderFor,
    engineKeysFor: engineKeysFor,
    stockUnitsFor: stockUnitsFor,
    unitMapsFor: unitMapsFor,
    assign: assign,
    allowedRaces: allowedRaces,
    excludedAfter: excludedAfter,
    restrictionRecord: restrictionRecord,
    // Test-only: a registered race outlives the module, and the harness loads
    // each module once per process.
    reset: function () {
      registry = {};
      order = [];
      addonRegistry = {};
      addonOrder = [];
      activeAddonIds = [];
      cellsById = {};
      foreignCache = undefined;
      activeMods = undefined;
      disabledCache = undefined;
      reachable = {};
      lending = true;
    },
    registerShipped: registerShipped,
  };
});
