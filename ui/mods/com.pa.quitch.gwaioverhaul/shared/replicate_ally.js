// Replicate Sub Commander. See tech-cards.md, "The Replicate pool".
define(["coui://ui/mods/com.pa.quitch.gwaioverhaul/shared/units.js"], function (
  gwoUnit
) {
  var RACE = "replicate";
  var NAME = "Replicate";
  var CHARACTER = "!LOC:Absurd";
  // Replicate cannot leave its planet.
  var LANDING = "on_player_planet";
  var LENT_DIRS = _.map(
    [gwoUnit.replicate.factory, gwoUnit.replicate.grug],
    function (path) {
      return path.slice(0, path.lastIndexOf("/") + 1);
    }
  );

  var isAlly = function (minion) {
    return !!minion && minion.race === RACE;
  };

  var listOf = function (inventory, key) {
    var value = inventory && inventory[key];
    return (_.isFunction(value) ? value.call(inventory) : value) || [];
  };

  // The tag a holder's Replicate allies fight on. It starts with .ai, so
  // referee.js adds its unit list to the battle's.
  var tagFor = function (holderTag) {
    return ".ai_replicate" + String(holderTag || "").replace(/^\./, "_");
  };

  var recordFor = function (minionPool) {
    var minion = _.cloneDeep(
      _.find(minionPool || [], { character: CHARACTER }) || {}
    );
    delete minion.econ_rate;
    minion.name = NAME;
    minion.character = CHARACTER;
    minion.race = RACE;
    minion.commander = gwoUnit.replicate.commander;
    return minion;
  };

  // Viewers are tagged by position, as referee_ai.js tags their trees.
  var holders = function (host, viewers, coopAis, perPlayer) {
    var all = [{ tag: ".player", inventory: host }];
    if (perPlayer) {
      _.forEach(viewers || [], function (viewer, index) {
        all.push({ tag: ".player" + index, inventory: viewer.inventory });
      });
    }
    _.forEach(coopAis || [], function (coopAi) {
      if (coopAi.perPlayer) {
        all.push({ tag: coopAi.tag, inventory: coopAi.inventory });
      }
    });
    return _.filter(all, function (holder) {
      return _.some(listOf(holder.inventory, "minions"), isAlly);
    });
  };

  var isLentFile = function (mod) {
    return (
      !!mod &&
      _.isString(mod.file) &&
      _.some(LENT_DIRS, function (dir) {
        return _.startsWith(mod.file, dir);
      })
    );
  };

  // The factory and Grug lent to the player are in MLA's unit groups, so a
  // card mods them by name and again by cell. A Replicate army takes them by
  // cell alone.
  var modsOf = function (inventory) {
    return _.reject(listOf(inventory, "mods"), isLentFile);
  };

  var depthOf = function (specFiles, file, tag) {
    var seen = {};
    var depth = 0;
    var spec = specFiles[file + tag];
    while (spec && _.isString(spec.base_spec) && !seen[spec.base_spec]) {
      seen[spec.base_spec] = true;
      depth += 1;
      spec = specFiles[spec.base_spec] || specFiles[spec.base_spec + tag];
    }
    return depth;
  };

  // specs.mod flattens a spec at its first mod, from its base as it stands
  // then, so the Combat Grug, a Grug, must take its mods before the Grug does.
  // See specs.md, "A modded spec is flattened".
  var childFirst = function (mods, specFiles, tag) {
    return _(mods)
      .map(function (mod) {
        return {
          mod: mod,
          depth:
            mod && _.isString(mod.file)
              ? depthOf(specFiles || {}, mod.file, tag)
              : 0,
        };
      })
      .sortBy(function (entry) {
        return -entry.depth;
      })
      .pluck("mod")
      .value();
  };

  var armyParams = function (holder, faction, gwoAI, gwoPersonality) {
    var tag = tagFor(holder.tag);
    return {
      isAlly: isAlly,
      tag: tag,
      landing: LANDING,
      aiPath: function () {
        return gwoAI.getSubcommanderPathForViewer(holder.inventory, tag, RACE);
      },
      resolvePersonality: function (minion) {
        return gwoPersonality.resolve(minion, {
          side: "ally",
          faction: faction,
          brain: gwoAI.aiInUse("subcommander", RACE),
          penchantTags: gwoAI.penchantTags(minion.penchantName),
        });
      },
    };
  };

  return {
    RACE: RACE,
    NAME: NAME,
    LANDING: LANDING,
    isAlly: isAlly,
    tagFor: tagFor,
    recordFor: recordFor,
    holders: holders,
    armyParams: armyParams,
    modsOf: modsOf,
    childFirst: childFirst,
  };
});
