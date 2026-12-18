// Engine glue for shared/races.js: which races' server mods GW Server Mods
// has active, and the root mount that makes their files readable. Every
// function copes with GW Server Mods being absent - then there are no races.
// See races.md.
define([
  "coui://ui/mods/com.pa.quitch.gwaioverhaul/shared/races.js",
  "coui://ui/mods/com.pa.quitch.gwaioverhaul/shared/gwsm.js",
], function (races, gwsm) {
  var manifest = gwsm.manifest;

  // Whatever a mod pushed onto model.gwoRaces and model.gwoAddons before this
  // ran; GWO's own were registered when races.js loaded. Adopted, never
  // assigned over - see tech-cards.md.
  var registerAll = function () {
    var registered = [];
    model.gwoRaces = _.isArray(model.gwoRaces) ? model.gwoRaces : [];
    model.gwoAddons = _.isArray(model.gwoAddons) ? model.gwoAddons : [];

    _.forEach(model.gwoRaces, function (descriptor) {
      try {
        registered.push(races.register(descriptor));
      } catch (e) {
        console.error("gwoRaceMods: race not registered: " + (e.message || e));
      }
    });
    _.forEach(model.gwoAddons, function (descriptor) {
      try {
        races.registerAddon(descriptor);
      } catch (e) {
        console.error(
          "gwoRaceMods: add-on not registered: " + (e.message || e)
        );
      }
    });

    return registered;
  };

  // Resolves { races, mods, addons, addonMods, known, gwsm }: the races whose
  // server mod is active, the identifier, name and version of each such mod
  // for the war to record, the same pair for add-ons, whether the installed
  // mods could be read at all, and whether GW Server Mods is here to mount
  // them. `mods` stays race-only: race_check, host_war.js and war_record.js
  // read it as the race mods. `known` false is "cannot tell" - Community Mods
  // absent and nothing in the IndexedDB fallback - which a resume check must
  // not mistake for "not installed". `gwsm` false is not that: no race can be
  // mounted whatever is installed, so the answer is a definite none, and it
  // is the thing to tell the player about. Also activates the detected
  // add-ons in the registry, so only their layers apply, and hands it the
  // active server mods, which decide its disabled units. See races.md.
  var installedRaces = function () {
    var done = $.Deferred();
    var mfst = manifest();

    if (!mfst) {
      races.activateAddons([]);
      races.setActiveServerMods([]);
      done.resolve({
        races: races.detect([]),
        mods: [],
        addons: [],
        addonMods: [],
        known: true,
        gwsm: false,
      });
      return done.promise();
    }

    // A throw here, the consumers' included, would reach GW Server Mods'
    // manifest load and surface only as a reason-less unhandled rejection.
    $.when(mfst.load()).always(function () {
      var settle;
      try {
        var known = !_.isFunction(mfst.listed) || !!mfst.listed();
        var active = mfst.activeServerMods();
        races.setActiveServerMods(active);
        var identifiers = _.map(active, "identifier");
        var detected = races.detect(identifiers);
        var detectedAddons = races.detectAddons(identifiers);
        races.activateAddons(_.pluck(detectedAddons, "id"));
        var modsOf = function (descriptors) {
          var wanted = _.flatten(_.pluck(descriptors, "serverMods"));

          return _.map(
            _.filter(active, function (mod) {
              return _.includes(wanted, mod.identifier);
            }),
            function (mod) {
              return {
                identifier: mod.identifier,
                // GW Server Mods falls back to the identifier when a mod ships no
                // display name, so this is always something to show a player.
                displayName: mod.displayName || mod.identifier,
                version: mod.version,
              };
            }
          );
        };

        var result = {
          races: detected,
          mods: modsOf(detected),
          addons: detectedAddons,
          addonMods: modsOf(detectedAddons),
          known: known,
          gwsm: true,
        };
        settle = function () {
          done.resolve(result);
        };
      } catch (e) {
        console.error(
          "gwoRaceMods: installed races not read: " +
            (e.stack || e.message || e)
        );
        settle = function () {
          done.reject(e);
        };
      }
      // A try of its own: jQuery 2 runs .then and .fail callbacks inside
      // resolve() and reject(), so a consumer's throw lands here, and is not
      // a failed read.
      try {
        settle();
      } catch (e) {
        console.error(
          "gwoRaceMods: a consumer of installed races threw: " +
            (e.stack || e.message || e)
        );
      }
    });

    return done.promise();
  };

  // The server zips at the root, so a race's commander specs and portraits can
  // be read before a war exists. gw_start has no battle to prepare, and the
  // UI reads them through coui:, so the renderer's content catalogue - the
  // remount that freezes the scene for seconds - is left alone.
  var mountRoot = function () {
    var gwsm = window.GwServerMods;

    if (!gwsm || !gwsm.mount || !_.isFunction(gwsm.mount.run)) {
      return $.Deferred().resolve(false).promise();
    }

    return $.when(gwsm.mount.run({ rootOnly: true, remountContent: false }));
  };

  return {
    registerAll: registerAll,
    installedRaces: installedRaces,
    mountRoot: mountRoot,
  };
});
