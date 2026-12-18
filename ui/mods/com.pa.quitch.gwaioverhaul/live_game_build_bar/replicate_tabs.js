(function () {
  try {
    var LENT = [
      "/pa/units/addon/factory_1/factory_1.json",
      "/pa/units/addon/r_grug/r_grug.json",
    ];
    var GRUG = LENT[1];
    // Build Bar Tabs shows one race's tabs at a time, picked by these prefixes.
    var RACE_PREFIXES = ["L_", "bug_", "t_"];

    var untagged = function (id) {
      var end = id.lastIndexOf(".json");
      return end === -1 ? id : id.slice(0, end + ".json".length);
    };

    var prefixOf = function (group) {
      return _.find(RACE_PREFIXES, function (prefix) {
        return _.startsWith(group, prefix);
      });
    };

    // Replicate Technology gives a race player a Grug that builds the race's
    // own structures, so their tabs name the race.
    var racePrefix = function (payload, grid, tag) {
      var grug = payload[GRUG + tag];
      var prefixes = _((grug && grug.build) || [])
        .map(function (id) {
          var target = grid[untagged(id)];
          return target && prefixOf(target[0]);
        })
        .compact()
        .uniq()
        .value();
      return prefixes.length === 1 ? prefixes[0] : undefined;
    };

    var stockProcessUnitSpecs = model.processUnitSpecs;
    model.processUnitSpecs = function (payload) {
      var grid = model.buildHotkeyModel.SpecIdToGridMap();
      var prefix = racePrefix(payload || {}, grid, model.specTag || "");
      if (prefix) {
        _.forEach(LENT, function (id) {
          var target = grid[id];
          if (target && !prefixOf(target[0])) {
            grid[id] = [prefix + target[0]].concat(_.rest(target));
          }
        });
      }
      return stockProcessUnitSpecs.apply(this, arguments);
    };
  } catch (e) {
    console.error(
      "Galactic War Overhaul (GWO): " + (e.stack || e.message || e)
    );
  }
})();
