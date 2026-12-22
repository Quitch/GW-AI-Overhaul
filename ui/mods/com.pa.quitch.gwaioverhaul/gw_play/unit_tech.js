// Applies an army's tech mods, writes down which units they changed, and marks
// those units' icons with how many cards did, for the battle to show. See
// specs.md, "The tech file".
define([
  "coui://ui/mods/com.pa.quitch.gwaioverhaul/shared/unit_tech.js",
], function (unitTech) {
  // The first rule that fits a changed path gives its stat. Only a `main` path
  // gives the percentage; an `also` path is changed to support one. An `own` rule
  // fits the unit's own file alone, a `built` one a missile that the unit builds,
  // and a `source` one a weapon fed that way.
  var RULES = [
    { stat: "health", own: true, main: /^max_health$/ },
    {
      stat: "speed",
      own: true,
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
      own: true,
      main: /^recon\.observer\.items\.\d+\.radius$/,
      also: /^recon\.observer\b/,
    },
    { stat: "build", main: /^construction_demand\.metal$/ },
    {
      stat: "cooldown",
      own: true,
      main: /^factory_cooldown_time$/,
      also: /^wait_to_rolloff_time$/,
    },
    { stat: "cost", own: true, main: /^build_metal_cost$/ },
    { stat: "missileCost", built: true, main: /^build_metal_cost$/ },
    { stat: "energy", source: "energy", main: /^ammo_demand$/ },
    { stat: "metal", source: "metal", main: /^ammo_demand$/ },
    {
      stat: "energy",
      main: /^(construction_demand\.energy|consumption\.energy|teleporter\.energy_demand)$/,
    },
    { stat: "production", own: true, main: /^production\.(energy|metal)$/ },
    { stat: "storage", own: true, main: /^storage\.(energy|metal)$/ },
  ];

  // Changed only to dress or support another change, to help the AI place a
  // building, or without effect: a unit does not pay for ammo it does not build.
  var SILENT =
    /^(audio|build_metal_cost$|collision_audio|description$|display_name$|events|firing_standard_deviation|fx_|placement_size|selection_icon|si_name$|unit_name$|wreckage_health_frac)|\.(muzzle_bone|record_index|show_range)$/;

  // A weapon's store and its cost per shot follow its demand.
  var FOLLOWS_DEMAND = /^ammo_(capacity|per_shot)$/;

  var has = function (object, key) {
    return Object.prototype.hasOwnProperty.call(object, key);
  };

  // Whether a spec sets a path itself. A spec with a list of its own takes
  // nothing from its base's list.
  var sets = function (spec, path) {
    var value = spec;
    var isList = _.some(path.split("."), function (step) {
      value = value && value[step];
      return _.isArray(value);
    });
    return isList || !_.isUndefined(value);
  };

  // What tech did to `files`, by tagged file, then by path: the ratio of the
  // new value to the old, or null where the two have none, and the cards that
  // did it, as keys.
  var recorderFor = function (files, tag) {
    var changes = {};

    // A file and its bases, nearest first. A mod's bases may loop.
    var chainOf = function (id) {
      var chain = [];
      var link = id;
      while (has(files, link) && !_.includes(chain, link)) {
        chain.push(link);
        var base = files[link] && files[link].base_spec;
        link = has(files, base + tag) ? base + tag : base;
      }
      return chain;
    };

    return {
      valueOf: function (id, path) {
        var setter = _.find(chainOf(id), function (link) {
          return !_.isUndefined(_.get(files[link], path));
        });
        return setter && _.get(files[setter], path);
      },
      // A file's own changes, and the ones its bases hand it.
      changesOf: function (id) {
        return _.reduceRight(
          chainOf(id),
          function (handed, link) {
            var kept = _.omit(handed, function (change, path) {
              return sets(files[link], path);
            });
            return _.assign(kept, changes[link]);
          },
          {}
        );
      },
      flatten: function (id) {
        changes[id] = this.changesOf(id);
      },
      write: function (mod, id, path, before, after) {
        // A conversion, not tech: it makes a unit a commander.
        if (mod.exact || _.isEqual(before, after)) {
          return;
        }
        var file = (changes[id] = changes[id] || {});
        var earlier = has(file, path) ? file[path] : { ratio: 1, cards: {} };
        var scales = _.isNumber(before) && _.isNumber(after) && before !== 0;
        var cards = _.assign({}, earlier.cards);
        cards[mod.card] = true;
        // A new object: a file that this one flattened into may hold the old.
        file[path] = {
          ratio:
            scales && earlier.ratio !== null
              ? (earlier.ratio * after) / before
              : null,
          cards: cards,
        };
      },
    };
  };

  var statOf = function (path, part) {
    if (FOLLOWS_DEMAND.test(path) && has(part.changes, "ammo_demand")) {
      return undefined;
    }
    var rule = _.find(RULES, function (candidate) {
      return (
        (!candidate.own || part.isOwn) &&
        (!candidate.built || part.isBuilt) &&
        (!candidate.source || candidate.source === part.ammoSource) &&
        (candidate.main.test(path) ||
          (candidate.also && candidate.also.test(path)))
      );
    });
    if (rule) {
      return { stat: rule.stat, isMain: rule.main.test(path) };
    }
    return SILENT.test(path) ? undefined : { stat: "other", isMain: false };
  };

  var percentOf = function (ratio) {
    return ratio === null ? true : Math.round((ratio - 1) * 100);
  };

  // stats: { stat: percent }, true where no one percentage says it. Not null,
  // which the game drops from a battle's files. cardCount: how many cards gave
  // the stats. The mods that name no card count as one.
  var summaryOf = function (parts) {
    var percents = {};
    var cards = {};
    _.forEach(parts, function (part) {
      _.forEach(part.changes, function (change, path) {
        var percent = percentOf(change.ratio);
        var found = percent === 0 ? undefined : statOf(path, part);
        if (!found) {
          return;
        }
        _.assign(cards, change.cards);
        percents[found.stat] = percents[found.stat] || [];
        if (found.isMain) {
          percents[found.stat].push(percent);
        }
      });
    });
    return {
      stats: _.mapValues(percents, function (list) {
        var distinct = _.uniq(list);
        return distinct.length === 1 ? distinct[0] : true;
      }),
      cardCount: _.size(cards),
    };
  };

  var deathAmmoOf = function (id, valueOf) {
    return _.compact([
      valueOf(id, "death_weapon.ground_ammo_spec"),
      valueOf(id, "death_weapon.air_ammo_spec"),
    ]);
  };

  // What describeUnits needs of each file as it was before the tech.
  var originalsOf = function (files, valueOf) {
    return _.mapValues(files, function (spec, id) {
      return {
        ammoSource: valueOf(id, "ammo_source"),
        hasDeathWeapon: deathAmmoOf(id, valueOf).length > 0,
      };
    });
  };

  // The files that are units, by untagged id.
  var unitsAmong = function (files, tag, valueOf) {
    var units = {};
    _.forEach(files, function (spec, id) {
      if (_.endsWith(id, ".json" + tag) && valueOf(id, "unit_types")) {
        units[id.slice(0, id.length - tag.length)] = id;
      }
    });
    return units;
  };

  // The units among `files` that tech changed, each with the summaryOf the files
  // it is made of: its weapons, build arms, and ammo, but not the other units it
  // names.
  var describeUnits = function (files, tag, recorder, originals) {
    var valueOf = recorder.valueOf;

    // A mod can bring in a file the battle had not loaded.
    var originalOf = function (id) {
      return originals[id] || {};
    };

    var ammoOf = function (id) {
      var ammo = valueOf(id, "ammo_id");
      return _.isArray(ammo) ? _.pluck(ammo, "id") : [ammo];
    };

    var missilesOf = function (id) {
      return valueOf(id, "buildable_projectiles") || [];
    };

    // A unit made with a death weapon blows up with that. Its self-destruct
    // weapon's ammo is a stand-in: the Manhattan's is the Dox's.
    var partsOf = function (id) {
      var tools = _.pluck(valueOf(id, "tools"), "spec_id");
      var firing = originalOf(id).hasDeathWeapon
        ? _.reject(tools, function (tool) {
            return valueOf(tool, "self_destruct");
          })
        : tools;
      return _([
        id,
        tools,
        deathAmmoOf(id, valueOf),
        missilesOf(id),
        _.map(firing, ammoOf),
      ])
        .flattenDeep()
        .uniq()
        .filter(function (part) {
          return _.isString(part) && has(files, part);
        })
        .value();
    };

    var changesOf = _.memoize(recorder.changesOf);

    var units = _.mapValues(unitsAmong(files, tag, valueOf), function (id) {
      return summaryOf(
        _.map(partsOf(id), function (part) {
          return {
            changes: changesOf(part),
            isOwn: part === id,
            isBuilt: _.includes(missilesOf(id), part),
            ammoSource:
              originalOf(part).ammoSource || valueOf(part, "ammo_source"),
          };
        })
      );
    });
    return _.omit(units, function (unit) {
      return unit.cardCount === 0;
    });
  };

  // Gives each of `units` the copy of its icon marked with its cardCount, and
  // every other unit its own icon, or one could take a marked one from its base.
  var markIcons = function (files, tag, units) {
    var valueOf = recorderFor(files, tag).valueOf;
    var icons = _.mapValues(
      unitsAmong(files, tag, valueOf),
      function (id, unit) {
        return (
          valueOf(id, "si_name") ||
          unit.slice(unit.lastIndexOf("/") + 1, -".json".length)
        );
      }
    );
    _.forEach(icons, function (icon, unit) {
      var spec = files[unit + tag];
      if (has(units, unit)) {
        spec.si_name = unitTech.iconFor(icon, units[unit].cardCount);
      } else if (spec.base_spec) {
        spec.si_name = icon;
      }
    });
  };

  return {
    // `gwoSpecs` is gw_play/specs.js. The retag mods are not tech, and are a
    // pass of their own: their replace would flatten the commander before the
    // army's base_commander mods run. The icons come last, as a retag can
    // change one. See specs.md.
    apply: function (gwoSpecs, files, tag, mods, retagMods) {
      var units = {};
      if (mods.length) {
        var recorder = recorderFor(files, tag);
        var originals = originalsOf(files, recorder.valueOf);
        gwoSpecs.mod(files, mods, tag, recorder);
        units = describeUnits(files, tag, recorder, originals);
      }
      if (retagMods.length) {
        gwoSpecs.mod(files, retagMods, tag);
      }
      if (!_.isEmpty(units)) {
        markIcons(files, tag, units);
      }
      files[unitTech.fileFor(tag)] = _.mapValues(units, "stats");
    },
  };
});
