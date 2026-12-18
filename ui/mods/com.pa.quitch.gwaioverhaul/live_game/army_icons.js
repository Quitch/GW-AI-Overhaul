(function () {
  if (model.gameType() !== "Galactic War") {
    return;
  }

  try {
    model.gwoArmyIcons = ko.observable({});
    model.gwoArmyIcons.subscribe(function (icons) {
      if (api.panels.players) {
        api.panels.players.message("gwo_army_icons", icons);
      }
    });

    requireGW(
      [
        "shared/gw_common",
        "coui://ui/mods/com.pa.quitch.gwaioverhaul/shared/army_icons.js",
      ],
      function (GW, armyIcons) {
        var activeGameId = ko.observable().extend({ local: "gw_active_game" });
        GW.manifest.loadGame(activeGameId()).then(function (game) {
          var stale =
            !game ||
            (model.gwCampaignRole() === "viewer" &&
              String(game.id) !==
                window.sessionStorage.getItem(
                  "gw_campaign_authoritative_game_id"
                ));
          if (stale) {
            return;
          }
          var raceByTag = armyIcons.racesForGame(game);
          // Kept for the battle: after a surrender the player list keeps
          // emptying for a moment.
          var refresh = function (armies) {
            var icons = _.assign(
              {},
              model.gwoArmyIcons(),
              armyIcons.iconsByArmy(armies, raceByTag)
            );
            if (!_.isEqual(icons, model.gwoArmyIcons())) {
              model.gwoArmyIcons(icons);
            }
          };
          model.players.subscribe(refresh);
          refresh(model.players());
        });
      }
    );
  } catch (e) {
    console.error(
      "Galactic War Overhaul (GWO): " + (e.stack || e.message || e)
    );
  }
})();
