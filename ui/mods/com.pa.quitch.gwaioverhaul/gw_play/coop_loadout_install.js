(function () {
  try {
    var stockAnswer = model.answerCoopPlayerLoadoutRequest;
    // Before PA 124753 the viewer builds its own, in gwo_loadouts.js.
    if (!_.isFunction(stockAnswer)) {
      return;
    }

    // Installed before the module loads: a request can arrive on connect.
    var reports = {};
    model.registerCampaignViewerOperatorHandler(
      "gwo_loadout_race",
      function (operator) {
        reports[operator.client_id] = operator.payload.race;
      }
    );

    var builder = $.Deferred();
    requireGW(
      [
        "coui://ui/mods/com.pa.quitch.gwaioverhaul/gw_play/coop_loadout_request.js",
      ],
      function (coopLoadoutRequest) {
        var created = coopLoadoutRequest.create();
        model.buildCoopPlayerStartingInventory = created.build;
        builder.resolve(created);
      },
      function (err) {
        console.error(
          "Galactic War Overhaul (GWO): co-op loadout builder not loaded: " +
            err.requireModules +
            ": " +
            (err.stack || err.message || err)
        );
        builder.reject();
      }
    );

    // The race report goes through the campaign queue, so it is read there.
    // See coop.md, "Loadouts built on the host".
    model.answerCoopPlayerLoadoutRequest = function (request) {
      var reported = new Promise(function (resolve) {
        model.enqueueGwCampaignStateApply("gwo_player_loadout", function () {
          var race = reports[request.client_id];
          delete reports[request.client_id];
          resolve(race);
        });
      });
      builder.then(
        function (created) {
          created.answer(request, reported);
        },
        function () {
          stockAnswer(request);
        }
      );
    };
  } catch (e) {
    console.error(
      "Galactic War Overhaul (GWO): " + (e.stack || e.message || e)
    );
  }
})();
