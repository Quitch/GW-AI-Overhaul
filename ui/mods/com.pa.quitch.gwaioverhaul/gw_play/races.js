// Registers the races before any referee runs, and refuses to fight a war whose
// races - or, through gw_play/biomes.js, whose map packs - the player is no
// longer running. See races.md.
(function () {
  try {
    model.gwoRaces = _.isArray(model.gwoRaces) ? model.gwoRaces : [];
    model.gwoAddons = _.isArray(model.gwoAddons) ? model.gwoAddons : [];

    // All six are made here, before any asynchronous work. This scene script
    // is first in modinfo's gw_play list, so the war panel, the fight gate,
    // biomes.js and card_tooltips.js always find them, however early the
    // manifest read finishes.
    // gw_start's rule for showing its race picker: a race beside MLA is on
    // offer.
    model.gwoRacesAvailable = ko.observable(false);
    model.gwoRaceWarning = ko.observable("");
    model.gwoRaceBlock = ko.observableArray([]);
    model.gwoBiomeWarning = ko.observable("");
    model.gwoBiomeBlock = ko.observableArray([]);
    // True once every race this client primes has its cells built (or has
    // given up); card_tooltips.js renames the open star's cards on it.
    model.gwoRaceCellsPrimed = ko.observable(false);

    var blocked = function () {
      return (
        model.gwoRaceBlock().length > 0 || model.gwoBiomeBlock().length > 0
      );
    };

    var blockMessage = function () {
      return (
        loc("!LOC:This war cannot be fought:") +
        "<br/>" +
        // Both lists say "GW Server Mods is not enabled" when that is what
        // is missing; the dialog says it once.
        _.uniq(model.gwoRaceBlock().concat(model.gwoBiomeBlock())).join(
          "<br/>"
        ) +
        "<br/><br/>" +
        loc(
          "!LOC:Enable the missing mods and restart Planetary Annihilation to continue this war."
        )
      );
    };

    var showBlockPopUp = function () {
      model.popUp({ msg: blockMessage(), tags: { primary: "!LOC:OK" } });
    };

    // biomes.js raises the same dialog once its own check is in.
    model.gwoShowFightBlock = showBlockPopUp;

    // Knockout reads a click binding's value accessor when the click happens,
    // so replacing these holds however late this runs. The stock fight path
    // never consults gwCampaignFightBlocked, so this is the gate, not the
    // greying below. GW Server Mods wraps model.fight too, to mount before the
    // referee; whichever wrapper is outermost, a blocked war never launches.
    var gateAction = function (name) {
      var stock = model[name];

      model[name] = function () {
        if (blocked()) {
          showBlockPopUp();
          return;
        }

        return stock.apply(this, arguments);
      };
    };

    // The stock co-op gate already greys the Fight button and gives it a
    // reason; a missing race or map pack is one more reason to say no.
    var gateButton = function () {
      var stockBlocked = model.gwCampaignFightBlocked;
      var stockTooltip = model.gwCampaignFightTooltip;

      model.gwCampaignFightBlocked = ko.computed(function () {
        return blocked() || stockBlocked();
      });

      model.gwCampaignFightTooltip = ko.computed(function () {
        if (model.gwoRaceBlock().length > 0) {
          return "!LOC:A race this war fields is missing";
        }
        return blocked()
          ? "!LOC:A map pack this war uses is missing"
          : stockTooltip();
      });
    };

    // A binding captures the computed it was given, so the swap has to precede
    // ko.applyBindings - which a scene script may run either side of. gw_play
    // sets gwCampaignPlayStarted immediately after binding, so that says which.
    var whenBound = function (install) {
      if (model.gwCampaignPlayStarted) {
        install();
        return;
      }

      var applyBindings = ko.applyBindings;

      ko.applyBindings = function () {
        ko.applyBindings = applyBindings;
        install();
        return applyBindings.apply(this, arguments);
      };
    };
    // For the gw_play scripts after this one. A later caller's install runs
    // first, so each install reads what it wraps when it runs.
    model.gwoWhenBound = whenBound;

    whenBound(function () {
      gateButton();
      gateAction("fight");
      gateAction("restartFight");
    });

    requireGW(
      [
        "coui://ui/mods/com.pa.quitch.gwaioverhaul/shared/race_mods.js",
        "coui://ui/mods/com.pa.quitch.gwaioverhaul/shared/ai.js",
        "coui://ui/mods/com.pa.quitch.gwaioverhaul/shared/races.js",
        "coui://ui/mods/com.pa.quitch.gwaioverhaul/gw_play/race_cells.js",
        "coui://ui/mods/com.pa.quitch.gwaioverhaul/shared/race_check.js",
        "coui://ui/mods/com.pa.quitch.gwaioverhaul/shared/replicate_stars.js",
      ],
      function (
        raceMods,
        gwoAI,
        gwoRaces,
        raceCells,
        raceCheck,
        replicateStars
      ) {
        raceMods.registerAll();

        var settings = gwoAI.originSettings(model.game());
        var recorded = settings && settings.races;

        // Every race this client has to answer for. See coop.md, "Shared tech
        // versus per-player tech".
        var racesToPrime = function (info) {
          var record = model.currentCoopPlayerInventoryData();
          var own = gwoRaces.raceOf(
            (record && record.inventory) || model.game().inventory()
          );

          if (
            !(recorded && recorded.perPlayerRace) ||
            !model.isCampaignHost()
          ) {
            return [own];
          }

          return _.uniq(
            [own].concat(
              _.pluck(
                raceCheck.activeRaces(
                  gwoRaces.detect(_.pluck(recorded.mods, "identifier")),
                  info
                ),
                "id"
              )
            )
          );
        };

        // One unit list read for every race, taken once the race zips are
        // mounted. MLA is primed only while an add-on is active: its cells
        // are the add-on units, and the shipped descriptors are registered
        // whether or not their mods are. See races.md, "Capability cells".
        var primeRaces = function (info) {
          var toPrime = _.filter(racesToPrime(info), function (race) {
            return !gwoRaces.isMla(race) || !_.isEmpty(info.addons);
          });

          if (!toPrime.length) {
            return;
          }

          var markPrimed = function () {
            model.gwoRaceCellsPrimed(true);
          };
          var renameFailed = function (error) {
            console.error(
              "gwoRaces: star cards not renamed: " +
                ((error && error.stack) || error)
            );
          };
          // prime swallows its own errors, so this always settles.
          var primeAll = function (loaded) {
            Promise.all(
              _.map(toPrime, function (race) {
                return raceCells.prime(race, loaded.units);
              })
            )
              .then(markPrimed)
              .then(null, renameFailed);
          };
          var unitListFailed = function (error) {
            console.error(
              "gwoRaces: unit list not read: " +
                ((error && error.stack) || error)
            );
          };

          raceMods.mountRoot().always(function () {
            raceCells.load().then(primeAll, unitListFailed);
          });
        };

        // A war resumed without the mods behind its races loses units with no
        // other warning, so say so and stop it being fought. See races.md.
        var ais = _.map(model.game().galaxy().stars(), function (star) {
          return star.ai();
        });
        // Under Separate races a viewer's race lives only on its co-op
        // record - recorded.player and byFaction never see it. See coop.md.
        var records = model.game().coopPlayerInventoryData();
        var warRaceIds = _.uniq(
          raceCheck
            .warRaces(recorded, ais, records)
            .concat(replicateStars.warRaces(settings))
        );

        var describe = function (entry) {
          if (entry.reason === "descriptor") {
            return (
              loc(entry.name) + " - " + loc("!LOC:its mod is not installed")
            );
          }

          // Not a race's own line: without GW Server Mods no race at all can
          // be mounted.
          if (entry.reason === "gwServerMods") {
            return loc("!LOC:GW Server Mods is not enabled");
          }

          return (
            loc(entry.name) +
            " - " +
            entry.mods[0] +
            " " +
            loc("!LOC:is not enabled")
          );
        };

        raceMods.installedRaces().then(function (info) {
          model.gwoRacesAvailable(gwoRaces.offerable(info.races).length > 1);

          // Priming is not behind the warRaceIds gate: an all-MLA war under
          // Separate races still primes the offer for a viewer joining later.
          // A priming throw must not skip the race check below.
          try {
            primeRaces(info);
          } catch (e) {
            console.error(
              "gwoRaces: race offer not primed: " + (e.stack || e.message || e)
            );
          }

          // An all-MLA war has nothing to block on, but may have begun with
          // add-ons it should mention losing.
          if (!warRaceIds.length && _.isEmpty(recorded && recorded.addons)) {
            return;
          }

          var result = raceCheck.evaluate(recorded, warRaceIds, info);

          var byReason = _.groupBy(result.warnings, "reason");
          var changed = _.map(byReason.version, function (warning) {
            return warning.name + " " + warning.from + " -> " + warning.to;
          });
          var gone = _.map(byReason.addon, function (warning) {
            return loc(warning.name);
          });
          var lines = [];

          if (changed.length) {
            lines.push(
              loc("!LOC:Race mods changed since this war began:") +
                " " +
                changed.join("; ")
            );
          }
          if (gone.length) {
            lines.push(
              loc(
                "!LOC:Add-on mods this war began with are no longer enabled:"
              ) +
                " " +
                gone.join(", ")
            );
          }
          if (lines.length) {
            console.warn("gwoRaces: " + lines.join(" "));
            model.gwoRaceWarning(lines.join(" "));
          }

          if (!result.blocked.length) {
            return;
          }

          var missing = _.map(result.blocked, describe);
          console.error("gwoRaces: " + missing.join("; "));
          model.gwoRaceBlock(missing);
          showBlockPopUp();
        });
      },
      // No race check runs, so Fight is not blocked for a missing race mod.
      function (err) {
        console.error(
          "Galactic War Overhaul (GWO): race modules not loaded: " +
            err.requireModules +
            ": " +
            (err.stack || err.message || err)
        );
      }
    );
  } catch (e) {
    console.error(
      "Galactic War Overhaul (GWO): " + (e.stack || e.message || e)
    );
  }
})();
