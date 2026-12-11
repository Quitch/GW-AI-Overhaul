// Glue: reads the merged unit list and every spec it reaches, and builds the
// capability-cell index for a race. The rules are in shared/unit_cells.js;
// only the fetching lives here. See races.md, "Capability cells".
define([
  "coui://ui/mods/com.pa.quitch.gwaioverhaul/gw_play/spec_cache.js",
  "coui://ui/mods/com.pa.quitch.gwaioverhaul/shared/unit_cells.js",
  "coui://ui/mods/com.pa.quitch.gwaioverhaul/shared/races.js",
  "coui://ui/mods/com.pa.quitch.gwaioverhaul/gw_play/referee_game_file_paths.js",
], function (specCache, unitCells, gwoRaces, gameFilePaths) {
  var deps = { fetch: gameFilePaths.specFetch };
  // Keyed by the unit list read: the list grows as race zips mount, so a read
  // from before a mount must not serve a later caller.
  var specsLoads = {};
  var indexes = {};

  // The whole list, so two different lists never share an entry.
  var signatureOf = function (units) {
    return units.join("|");
  };

  var UNTAGGED_LIST = "/pa/units/gwo_untagged_unit_list.json";
  // The tags the referee gives each army's units.
  var TAGGED = /\.json\.(player|ai)\d*$/;

  // coui:, not spec: - spec: pins the first read of a path for the process,
  // and the merged list is a memory file that changes as mods mount.
  var readUnitList = function (path) {
    return new Promise(function (resolve, reject) {
      $.ajax({
        url: "coui:/" + path,
        cache: false,
        success: function (data) {
          try {
            resolve(_.isString(data) ? JSON.parse(data) : data);
          } catch (error) {
            reject(error);
          }
        },
        error: function (request, status, error) {
          reject(error);
        },
      });
    });
  };

  var isTagged = function (list) {
    return _.some(list.units, function (unit) {
      return TAGGED.test(unit);
    });
  };

  var keptUnitList = function () {
    return readUnitList(UNTAGGED_LIST).then(
      function (kept) {
        if (isTagged(kept)) {
          throw new Error(UNTAGGED_LIST + " is tagged");
        }
        return kept;
      },
      function (error) {
        throw new Error(
          "the unit list is tagged, and the battle kept no untagged copy (" +
            gameFilePaths.describeError(error) +
            ")"
        );
      }
    );
  };

  // From a battle on, the list is the referee's, every unit tagged, and the
  // untagged one is the copy the referee mounted beside it.
  var loadUnitList = function () {
    return readUnitList("/pa/units/unit_list.json").then(function (list) {
      return isTagged(list) ? keptUnitList() : list;
    });
  };

  // The untagged list for the referee to mount beside its tagged one, as a
  // memory file map: empty if the list it reads is not untagged.
  var untaggedListFile = function () {
    return readUnitList("/pa/units/unit_list.json").then(function (list) {
      if (isTagged(list)) {
        throw new Error("the unit list is tagged");
      }
      var file = {};
      file[UNTAGGED_LIST] = list;
      return file;
    });
  };

  // Every listed unit and the closure of what it references, keyed by path,
  // and the paths that could not be read.
  var loadSpecs = function (units) {
    var specs = {};
    var pending = {};
    var failed = [];

    var visit = function (item) {
      if (
        !_.isString(item) ||
        Object.prototype.hasOwnProperty.call(pending, item)
      ) {
        return Promise.resolve();
      }
      pending[item] = true;
      return specCache.fetchRaw(item, deps).then(
        function (raw) {
          specs[item] = raw;
          return Promise.all(_.map(specCache.references(raw), visit));
        },
        function (error) {
          failed.push(item);
          console.log(
            "error loading spec: " +
              item +
              " (" +
              gameFilePaths.describeError(error) +
              ")"
          );
        }
      );
    };

    return Promise.all(_.map(units, visit)).then(function () {
      return { specs: specs, failed: failed };
    });
  };

  // `units` is optional: a caller that has already parsed the list hands it
  // over rather than reading it twice. Resolves to { units, specs, failed }.
  // A read in which a spec failed is not kept, so the next caller reads it
  // again: a spec read while a race's zip mounts can fail and then succeed.
  var load = function (units) {
    var listLoad = units
      ? Promise.resolve(units)
      : loadUnitList().then(function (list) {
          return list.units;
        });

    return listLoad.then(function (list) {
      var key = signatureOf(list);
      if (!specsLoads[key]) {
        specsLoads[key] = loadSpecs(list).then(function (read) {
          return { units: list, specs: read.specs, failed: read.failed };
        });
        specsLoads[key].then(
          function (loaded) {
            if (loaded.failed.length) {
              delete specsLoads[key];
            }
          },
          function () {
            delete specsLoads[key];
          }
        );
      }
      return specsLoads[key];
    });
  };

  var buildIndex = function (raceId, listed, specs) {
    // A disabled unit is in no cell. See races.md, "Disabled units".
    var units = gwoRaces.withoutDisabled(listed);
    var race = gwoRaces.byId(raceId);
    var isMla = gwoRaces.isMla(raceId);
    var addonPaths = gwoRaces.addonUnitPaths();
    var isAddon = function (path) {
      return !!addonPaths[path];
    };
    var foreign = gwoRaces.foreignUnitPaths();
    var member = isMla
      ? function (types, path) {
          return unitCells.vanillaMember(types) && isAddon(path);
        }
      : unitCells.raceMember(race.unitTypeBit);
    return {
      vanilla: unitCells.buildIndex(units, specs, function (types, path) {
        return (
          unitCells.vanillaMember(types) &&
          unitCells.classifiable(types) &&
          !isAddon(path) &&
          !foreign[path]
        );
      }),
      race: unitCells.buildIndex(
        units,
        specs,
        member,
        unitCells.exclusiveMember(gwoRaces.knownBits())
      ),
    };
  };

  var keepIndex = function (key, index, failed) {
    if (!failed.length) {
      indexes[key] = index;
    }
    return index;
  };

  // Resolves to { vanilla, race } indexes, one per race per unit list. An
  // index with no race unit in it is a list read before the race's zip was
  // mounted: it is handed back but neither kept nor published, so the deal
  // gate keeps dealing and a later read tries again. An index from a read in
  // which a spec failed is handed back and published but not kept, so the
  // deal gate has what was read and a later caller reads again.
  //
  // The `vanilla` half is the base game's units alone: an add-on's
  // vanilla-typed units are kept out of it, or they would fill the cells its
  // gantries and towers sit in and no builder could ever reach those, and so
  // is every foreign unit a race's table lists, some of which carry no bit. For
  // MLA the `race` half is the add-on index: exactly those add-on units. No
  // add-on registered means no crawl, and a list with no add-on unit in it
  // (none mounted - the usual case) resolves undefined without a word. See
  // races.md, "Add-ons".
  var indexFor = function (raceId, units) {
    var race = gwoRaces.byId(raceId);
    var isMla = gwoRaces.isMla(raceId);
    var addonPaths = gwoRaces.addonUnitPaths();
    if (!race || (isMla && _.isEmpty(addonPaths))) {
      return Promise.resolve(undefined);
    }
    return load(units).then(function (loaded) {
      var key =
        race.id + "@" + signatureOf(gwoRaces.withoutDisabled(loaded.units));
      if (!indexes[key]) {
        var index = buildIndex(race.id, loaded.units, loaded.specs);
        if (!index.race.units.length) {
          if (isMla) {
            return undefined;
          }
          console.warn(
            "gwoRaces: no " +
              race.id +
              " unit in the unit list read (" +
              loaded.units.length +
              " units) - not mounted yet?"
          );
          return index;
        }
        if (_.isEmpty(index.vanilla.fieldable)) {
          console.warn(
            "gwoRaces: no stock unit is buildable from a commander - jobs" +
              " off, " +
              race.id +
              "'s cells whole"
          );
        }
        gwoRaces.setCells(race.id, index);
        return keepIndex(key, index, loaded.failed);
      }
      gwoRaces.setCells(race.id, indexes[key]);
      return indexes[key];
    });
  };

  // Deals are synchronous, so the player's index is built ahead of the first
  // one; until it lands, races.cardUsable deals every card that names a stock
  // unit, and a race card by the race's own table. `units` is passed
  // when several races are primed together, so they share one list read - see
  // gw_play/races.js.
  var prime = function (raceId, units) {
    return indexFor(raceId, units).then(null, function (error) {
      console.error(
        "gwoRaces: cells not built for " +
          raceId +
          ": " +
          gameFilePaths.describeError(error)
      );
    });
  };

  // Test-only hook - see testing.md.
  // eslint-disable-next-line no-undef
  if (typeof module !== "undefined" && module.exports) {
    // eslint-disable-next-line no-undef
    module.exports = { signatureOf: signatureOf };
  }

  return {
    load: load,
    buildIndex: buildIndex,
    indexFor: indexFor,
    prime: prime,
    untaggedListFile: untaggedListFile,
  };
});
