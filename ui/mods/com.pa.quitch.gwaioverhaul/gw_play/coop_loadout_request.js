// A co-op viewer's starting inventory, built by the host from PA 124753. See
// coop.md, "Loadouts built on the host".
define([
  "shared/gw_inventory",
  "coui://ui/mods/com.pa.quitch.gwaioverhaul/shared/deal.js",
  "coui://ui/mods/com.pa.quitch.gwaioverhaul/shared/starting_inventory.js",
  "coui://ui/mods/com.pa.quitch.gwaioverhaul/shared/host_loadouts.js",
  "coui://ui/mods/com.pa.quitch.gwaioverhaul/shared/ai.js",
  "coui://ui/mods/com.pa.quitch.gwaioverhaul/shared/races.js",
  "coui://ui/mods/com.pa.quitch.gwaioverhaul/shared/race_check.js",
  "coui://ui/mods/com.pa.quitch.gwaioverhaul/shared/race_mods.js",
  "coui://ui/mods/com.pa.quitch.gwaioverhaul/shared/gwo_promise.js",
  "coui://ui/mods/com.pa.quitch.gwaioverhaul/shared/coop_loadout_error.js",
], function (
  GWInventory,
  gwoDeal,
  startingInventory,
  hostLoadouts,
  gwoAI,
  gwoRaces,
  raceCheck,
  raceMods,
  gwoPromise,
  loadoutError
) {
  var ANSWER_TIMEOUT_MS = 30000;

  var raceFor = function (game, reported) {
    var inventory = game.inventory();
    var hostRace = inventory.getTag("global", "playerRace");
    var settings = gwoAI.originSettings(game);
    var recorded = settings && settings.races;

    if (
      inventory.getTag("global", "playerFaction") === gwoAI.CLUSTER_FACTION ||
      !(recorded && recorded.perPlayerRace)
    ) {
      return Promise.resolve({ race: hostRace });
    }

    return Promise.resolve(raceMods.installedRaces()).then(function (info) {
      var offer = _.pluck(
        raceCheck.activeRaces(
          gwoRaces.detect(_.pluck(recorded.mods, "identifier")),
          info
        ),
        "id"
      );

      return _.includes(offer, reported)
        ? { race: reported }
        : { error: loadoutError.raceRefused(reported) };
    });
  };

  var create = function () {
    var cards = [];
    var loaded;

    // Loaded at the first request, after any mod has registered its loadouts.
    var deck = function () {
      if (!loaded) {
        var ids = hostLoadouts.candidates();
        loaded = $.Deferred();
        gwoDeal.setupGwoDeck(cards, [], ids.length, loaded, ids);
      }
      return loaded;
    };

    // Stock's arguments, then the race: the host's when none is given.
    var build = function (loadoutCardId, commander, galaxy, star, race) {
      var inventory = model.game().inventory();

      return startingInventory.build({
        GWInventory: GWInventory,
        gwoDeal: gwoDeal,
        loaded: deck(),
        loadedCards: cards,
        loadoutCardId: loadoutCardId,
        commander: commander,
        playerFaction: inventory.getTag("global", "playerFaction"),
        playerRace: _.isUndefined(race)
          ? inventory.getTag("global", "playerRace")
          : race,
        galaxy: galaxy,
        star: star,
      });
    };

    // Always replies: the server refuses the viewer's next request until then.
    // reported is the race, or a promise of it.
    var answer = function (request, reported) {
      var send = function (result) {
        model.send_message(
          "set_player_loadout_record",
          _.assign({ client_id: request.client_id }, result),
          function (success, response) {
            if (!success) {
              console.error(
                "[GW COOP] set_player_loadout_record failed client=" +
                  request.client_id +
                  " response=" +
                  JSON.stringify(response || {})
              );
            }
          }
        );
      };
      var fail = function (reason) {
        var text = String((reason && reason.message) || reason);
        console.error(
          "[GW COOP] co-op loadout not built client=" +
            request.client_id +
            ": " +
            text
        );
        send({ error: text });
      };

      var decided = Promise.resolve(reported).then(function (race) {
        var game = model.game();
        return raceFor(game, race).then(function (decision) {
          if (decision.error) {
            return decision;
          }

          var galaxy = game.galaxy();
          return Promise.resolve(
            build(
              request.loadout_card_id,
              request.commander,
              galaxy,
              galaxy.stars()[galaxy.origin()],
              decision.race
            )
          ).then(function (inventory) {
            return { inventory: inventory };
          });
        });
      });

      return gwoPromise
        .within(decided, ANSWER_TIMEOUT_MS, "Co-op loadout answer")
        .then(function (result) {
          if (result.error) {
            fail(result.error);
            return;
          }
          send(result);
        })
        .then(null, fail);
    };

    return { build: build, answer: answer };
  };

  return { raceFor: raceFor, create: create };
});
