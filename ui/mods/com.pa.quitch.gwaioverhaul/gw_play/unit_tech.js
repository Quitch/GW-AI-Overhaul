// Applies an army's tech mods and writes down which units they changed, for the
// battle to show. See specs.md, "The tech file".
define([
  "coui://ui/mods/com.pa.quitch.gwaioverhaul/shared/unit_tech.js",
], function (unitTech) {
  // The first rule that fits a changed path gives its stat. Only a `main` path
  // gives the percentage; an `also` path is changed to support one.
  var RULES = [
    { stat: "health", main: /^max_health$/ },
    {
      stat: "speed",
      main: /^navigation\.move_speed$/,
      also: /^navigation\.(acceleration|brake|turn_accel|turn_speed)$/,
    },
    {
      stat: "damage",
      main: /^(splash_)?damage$/,
      also: /^(armor_damage_map|burn_damage|burn_radius|damage_volume|full_damage_splash_radius|splash_radius)\b/,
    },
    {
      stat: "fireRate",
      main: /^rate_of_fire$/,
      also: /^tools\.\d+\.projectiles_per_fire$/,
    },
    {
      stat: "range",
      main: /^max_range$/,
      also: /^(initial_velocity|lifetime|max_firing_velocity|max_velocity)$/,
    },
    {
      stat: "vision",
      main: /^recon\.observer\.items\.\d+\.radius$/,
      also: /^recon\.observer\b/,
    },
    { stat: "build", main: /^construction_demand\.metal$/ },
    {
      stat: "cooldown",
      main: /^factory_cooldown_time$/,
      also: /^wait_to_rolloff_time$/,
    },
    { stat: "cost", main: /^build_metal_cost$/ },
    {
      stat: "energy",
      main: /^(ammo_demand|construction_demand\.energy|consumption\.energy|teleporter\.energy_demand)$/,
    },
    { stat: "production", main: /^production\.(energy|metal)$/ },
    { stat: "storage", main: /^storage\.(energy|metal)$/ },
  ];

  // Changed only to dress or support another change.
  var SILENT =
    /^(audio|collision_audio|description$|display_name$|events|firing_standard_deviation|fx_|selection_icon|unit_name$|wreckage_health_frac)|\.(muzzle_bone|record_index|show_range)$/;

  // A weapon's store and its cost per shot follow its demand.
  var FOLLOWS_DEMAND = /^ammo_(capacity|per_shot)$/;

  var has = function (object, key) {
    return Object.prototype.hasOwnProperty.call(object, key);
  };

  // What tech did to `files`, by tagged file, then by path: the ratio of the
  // new value to the old, or null where the two have none.
  var recorderFor = function (files, tag) {
    var changes = {};

    var baseOf = function (id) {
      var base = files[id] && files[id].base_spec;
      if (!base) {
        return undefined;
      }
      return has(files, base + tag) ? base + tag : base;
    };

    // A file's own changes, and the ones its base_spec chain hands it. A file
    // still naming a base_spec was never written to.
    var changesOf = function (id) {
      var base = baseOf(id);
      if (!base) {
        return changes[id] || {};
      }
      return _.omit(changesOf(base), function (ratio, path) {
        return !_.isUndefined(_.get(files[id], path));
      });
    };

    return {
      baseOf: baseOf,
      changesOf: changesOf,
      flatten: function (id) {
        changes[id] = _.clone(changesOf(id));
      },
      write: function (mod, id, path, before, after) {
        // A conversion, not tech: it makes a unit a commander.
        if (mod.exact || _.isEqual(before, after)) {
          return;
        }
        var file = (changes[id] = changes[id] || {});
        var earlier = has(file, path) ? file[path] : 1;
        var scales = _.isNumber(before) && _.isNumber(after) && before !== 0;
        file[path] =
          scales && earlier !== null ? (earlier * after) / before : null;
      },
    };
  };

  var statOf = function (path, change) {
    if (FOLLOWS_DEMAND.test(path) && has(change, "ammo_demand")) {
      return undefined;
    }
    if (SILENT.test(path)) {
      return undefined;
    }
    var rule = _.find(RULES, function (candidate) {
      return (
        candidate.main.test(path) ||
        (candidate.also && candidate.also.test(path))
      );
    });
    return rule
      ? { stat: rule.stat, isMain: rule.main.test(path) }
      : { stat: "other", isMain: false };
  };

  var percentOf = function (ratio) {
    return ratio === null ? null : Math.round((ratio - 1) * 100);
  };

  // { stat: percent }, null where no one percentage says it.
  var statsOf = function (changeList) {
    var percents = {};
    _.forEach(changeList, function (change) {
      _.forEach(change, function (ratio, path) {
        var found = percentOf(ratio) === 0 ? undefined : statOf(path, change);
        if (!found) {
          return;
        }
        percents[found.stat] = percents[found.stat] || [];
        if (found.isMain) {
          percents[found.stat].push(percentOf(ratio));
        }
      });
    });
    return _.mapValues(percents, function (list) {
      var distinct = _.uniq(list);
      return distinct.length === 1 ? distinct[0] : null;
    });
  };

  // The units among `files`, and the files each is made of: its weapons, build
  // arms, and ammo, but not the other units it names.
  var describeUnits = function (files, tag, recorder) {
    var inherited = function (id, path) {
      var value = _.get(files[id], path);
      var base = _.isUndefined(value) && recorder.baseOf(id);
      return base ? inherited(base, path) : value;
    };

    var partsOf = function (id) {
      var ammo = inherited(id, "ammo_id");
      return _.filter(
        _.flatten([
          _.pluck(inherited(id, "tools"), "spec_id"),
          _.isArray(ammo) ? _.pluck(ammo, "id") : [ammo],
          inherited(id, "buildable_projectiles") || [],
          inherited(id, "death_weapon.ground_ammo_spec"),
          inherited(id, "death_weapon.air_ammo_spec"),
        ]),
        function (part) {
          return _.isString(part) && has(files, part);
        }
      );
    };

    var changesOf = _.memoize(recorder.changesOf);

    var withParts = function (id, seen) {
      if (!seen[id]) {
        seen[id] = true;
        _.forEach(partsOf(id), function (part) {
          withParts(part, seen);
        });
      }
      return seen;
    };

    var units = {};
    _.forEach(files, function (spec, id) {
      if (!_.endsWith(id, ".json" + tag) || !inherited(id, "unit_types")) {
        return;
      }
      var stats = statsOf(_.map(_.keys(withParts(id, {})), changesOf));
      if (!_.isEmpty(stats)) {
        units[id.slice(0, id.length - tag.length)] = stats;
      }
    });
    return units;
  };

  return {
    // `gwoSpecs` is gw_play/specs.js. Call before a retag pass, which is not
    // tech and flattens the commanders.
    apply: function (gwoSpecs, files, mods, tag) {
      var recorder = recorderFor(files, tag);
      if (mods.length) {
        gwoSpecs.mod(files, mods, tag, recorder);
      }
      files[unitTech.fileFor(tag)] = mods.length
        ? describeUnits(files, tag, recorder)
        : {};
    },
  };
});
