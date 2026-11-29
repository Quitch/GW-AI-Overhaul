// The per-race AI brain table: a modal with one row per race and an Opponent,
// Co-op, and Ally brain per row, replacing the war-wide AI dropdowns. Each cell
// offers only the brains that know its race, so no coercion is needed at
// pick time. Cells are the scene's usual selectpicker dropdowns; the rows are
// rebuilt wholesale on every change, so each select is initialised once with
// its final option list and never needs a manual refresh. See races.md.
(function () {
  try {
    var settings = model.gwoDifficultySettings;
    // Written into by the requireGW callback below; the handlers only run on
    // clicks, which cannot arrive before the scene has rendered.
    var races;
    var brainTable;
    var warRecord;

    var buildRows = function () {
      if (!races) {
        return [];
      }

      var raceOptions = model.gwoRaceOptions();
      var namesById = {};
      _.forEach(raceOptions, function (option) {
        namesById[option.id] = option.name;
      });

      var rows = brainTable.rowsFor(
        settings.aiByRace(),
        _.pluck(raceOptions, "id"),
        settings.ai(),
        settings.aiAlly(),
        settings.aiCoop()
      );

      var built = [];
      // Pure, so each is first read once every row is built.
      var onCount = function (key) {
        return ko.pureComputed(function () {
          return _.filter(built, function (entry) {
            return !entry.stale && entry[key]();
          }).length;
        });
      };
      // A side's switch for one race. The last one on in its column is
      // locked, since a side needs a race to field. So is every switch of a
      // side the war will not restrict: it shows ON, whatever is stored, and
      // its dropdowns stay usable. Off is bound as a dropdown's disable,
      // which stock selectPicker follows only as an observable.
      var addSwitch = function (entry, side, excludedIds, count, applies) {
        var on = ko.observable(
          !_.includes(
            _.map(excludedIds, races.normalizeId),
            races.normalizeId(entry.id)
          )
        );
        entry[side + "On"] = on;
        entry[side + "Shown"] = ko.pureComputed(function () {
          return !applies() || on();
        });
        entry[side + "Locked"] = ko.pureComputed(function () {
          return entry.stale || !applies() || (on() && count() === 1);
        });
        entry[side + "Off"] = ko.pureComputed(function () {
          return entry.stale || (applies() && !on());
        });
      };
      var enemyOnCount = onCount("enemyOn");
      var coopOnCount = onCount("coopOn");
      // An AI player picks a race only under Separate races, as the war
      // records it; anywhere else it fields the host's.
      var coopApplies = ko.pureComputed(function () {
        return warRecord.separateRaces(
          settings,
          model.newGamePerPlayerTechCards()
        );
      });

      _.forEach(rows, function (row) {
        var descriptor = races.byId(row.id);
        var enemy = ko.observable(row.enemy);
        var chosenCoop = ko.observable(row.coop);
        var coopFollows = ko.observable(row.coopFollows);
        var entry = {
          id: row.id,
          stale: row.stale,
          // The race's icon as its loadout cards show it; a race nothing
          // registered takes the base game's icon in grey.
          badge: ko.pureComputed(function () {
            return model.gwoRaceBadge(
              descriptor || { id: row.id, name: row.id }
            );
          }),
          // A stale race's descriptor may still be registered (its client mod
          // outlives its server mod); failing that the id has to do.
          name:
            namesById[row.id] || (descriptor ? loc(descriptor.name) : row.id),
          options: row.options,
          allyOptions: row.allyOptions,
          coopOptions: row.coopOptions,
          enemy: enemy,
          ally: ko.observable(row.ally),
          // Until a brain is picked for it, the co-op cell shows and keeps
          // following the opponent's. The picker writes back what it shows,
          // so only a different brain breaks the link.
          coop: ko.computed({
            read: function () {
              return coopFollows() ? enemy() : chosenCoop();
            },
            write: function (value) {
              if (coopFollows() && value === enemy()) {
                return;
              }
              chosenCoop(value);
              coopFollows(false);
            },
          }),
          coopFollows: coopFollows,
        };
        addSwitch(
          entry,
          "enemy",
          settings.enemyRacesExcluded(),
          enemyOnCount,
          _.constant(true)
        );
        addSwitch(
          entry,
          "coop",
          settings.coopAiRacesExcluded(),
          coopOnCount,
          coopApplies
        );
        built.push(entry);
      });
      return built;
    };

    // Observables the markup binds to exist before the bindings are applied.
    // See shadowing.md, "Function hijacking".
    model.gwoAiModalVisible = ko.observable(false);
    model.gwoAiTableRows = ko.observableArray([]);
    model.gwoAiModalIntro = [
      loc("!LOC:TITANS: base game AI"),
      loc("!LOC:QUELLER: greater challenge at the cost of performance"),
      loc("!LOC:PENCHANT: increased personality"),
      loc("!LOC:CO-OP: the AI players a host adds to a co-op session"),
      loc("!LOC:An AI that does not know a race is not offered for it."),
      loc(
        "!LOC:A race switched off is not fielded by that side. The co-op switches need separate races enabled."
      ),
    ].join("<br>");

    // The rows are the draft: open re-seeds them from the settings, close
    // discards them, apply writes them back.
    model.openGwoAiModal = function () {
      model.gwoAiTableRows(buildRows());
      model.gwoAiModalVisible(true);
    };
    model.closeGwoAiModal = function () {
      model.gwoAiModalVisible(false);
    };
    model.applyGwoAiModal = function () {
      if (!races) {
        model.gwoAiModalVisible(false);
        return;
      }

      // Start from the stored table, so a stale race's remembered row
      // survives an apply that never rendered it editable.
      var stored = _.cloneDeep(settings.aiByRace());
      _.forEach(model.gwoAiTableRows(), function (row) {
        if (row.stale) {
          return;
        }
        // A co-op cell that follows its opponent stores nothing, so it goes
        // on following whatever the opponent becomes.
        var coop = row.coopFollows() ? undefined : row.coop();
        if (row.id === races.MLA_ID) {
          // The war-wide observables ARE the MLA row. See races.md.
          settings.ai(row.enemy());
          settings.aiAlly(row.ally());
          settings.aiCoop(coop);
          return;
        }
        stored[row.id] = { enemy: row.enemy(), ally: row.ally() };
        if (coop) {
          stored[row.id].coop = coop;
        }
      });
      settings.aiByRace(stored);

      var live = _.reject(model.gwoAiTableRows(), "stale");
      var listed = _.pluck(live, "id");
      var onIds = function (side) {
        return _.pluck(
          _.filter(live, function (row) {
            return row[side]();
          }),
          "id"
        );
      };
      settings.enemyRacesExcluded(
        races.excludedAfter(
          settings.enemyRacesExcluded(),
          listed,
          onIds("enemyOn")
        )
      );
      settings.coopAiRacesExcluded(
        races.excludedAfter(
          settings.coopAiRacesExcluded(),
          listed,
          onIds("coopOn")
        )
      );
      model.gwoAiModalVisible(false);
    };

    $("#gwo-game-options-panel").after(
      loadHtml(
        "coui://ui/mods/com.pa.quitch.gwaioverhaul/gw_start/ai_modal.html"
      )
    );
    // Same reason as the commander modal in gw_start/ui.js.
    $("#gwo-ai-modal").appendTo("body");
    locTree($("#gwo-ai-panel"));
    locTree($("#gwo-ai-modal"));

    requireGW(
      [
        "coui://ui/mods/com.pa.quitch.gwaioverhaul/shared/races.js",
        "coui://ui/mods/com.pa.quitch.gwaioverhaul/shared/brain_table.js",
        "coui://ui/mods/com.pa.quitch.gwaioverhaul/gw_start/war_record.js",
      ],
      function (racesModule, brainTableModule, warRecordModule) {
        races = racesModule;
        brainTable = brainTableModule;
        warRecord = warRecordModule;

        model.gwoAiTableRows(buildRows());
        // The installed race list lands asynchronously (race_picker.js), so
        // the table grows after first render; a foreach binding tolerates
        // that, and an open modal simply refreshes.
        model.gwoRaceOptions.subscribe(function () {
          model.gwoAiTableRows(buildRows());
        });
      }
    );
  } catch (e) {
    console.error(
      "Galactic War Overhaul (GWO): " + (e.stack || e.message || e)
    );
  }
})();
