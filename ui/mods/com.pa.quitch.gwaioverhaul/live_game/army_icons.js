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
          if (!game) {
            return;
          }
          var armyByTag = armyIcons.armiesForGame(game);
          // After a client restart the role reads "solo" until a
          // server_state sets it.
          var stale = function () {
            return (
              model.gwCampaignRole() === "viewer" &&
              String(game.id) !==
                window.sessionStorage.getItem(
                  "gw_campaign_authoritative_game_id"
                )
            );
          };
          // Kept for the battle: after a surrender the player list keeps
          // emptying for a moment.
          var refresh = function () {
            var icons = stale()
              ? {}
              : _.assign(
                  {},
                  model.gwoArmyIcons(),
                  armyIcons.iconsByArmy(model.players(), armyByTag)
                );
            if (!_.isEqual(icons, model.gwoArmyIcons())) {
              model.gwoArmyIcons(icons);
            }
          };
          model.players.subscribe(refresh);
          model.gwCampaignRole.subscribe(refresh);
          refresh();
        });
      }
    );
  } catch (e) {
    console.error(
      "Galactic War Overhaul (GWO): " + (e.stack || e.message || e)
    );
  }
})();
