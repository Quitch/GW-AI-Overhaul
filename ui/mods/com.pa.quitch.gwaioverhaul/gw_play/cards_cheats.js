// GWO dev cheats. testCards deals one of every card in the deck, validating
// minions on the way. giveCard deals the one model.cheats.giveCardId() names.
// Both use GWO's deck, not the base game's.
define([
  "coui://ui/mods/com.pa.quitch.gwaioverhaul/gw_play/coop_publish.js",
], function (coopPublish) {
  return function (params) {
    var game = params.game;
    var galaxy = params.galaxy;
    var inventory = params.inventory;
    var gwoSettings = params.gwoSettings;
    var playerFaction = params.playerFaction;
    var gwoDeal = params.gwoDeal;
    var gwoAI = params.gwoAI;
    var GWFactions = params.GWFactions;
    var gwoSave = params.gwoSave;
    var cards = params.cards;
    var loaded = params.loaded;
    var dealCardToSelectableAI = params.dealCardToSelectableAI;
    var helpers = params.helpers;
    var races = params.races;

    var setupNewCardSlot = function (product) {
      product.allowOverflow = true;
      product.unique = Math.random();

      return product;
    };

    var testMinions = function (product) {
      // Flattened up front, so units.js is required once rather than per minion.
      requireGW(
        ["coui://ui/mods/com.pa.quitch.gwaioverhaul/shared/units.js"],
        function (gwoUnit) {
          var clusterSecurity = gwoUnit.colonel;
          var clusterWorker = gwoUnit.angel;

          var allMinions = _.reduce(
            GWFactions,
            function (collected, faction) {
              return collected.concat(faction.minions || []);
            },
            []
          );

          _.forEach(allMinions, function (minion) {
            var minionStock = _.cloneDeep(product);
            minionStock.minion = minion;

            if (!minionStock.minion.commander) {
              // This will use the player's commander
              return;
            }

            if (
              !CommanderUtility.bySpec.getObjectName(
                minionStock.minion.commander
              ) &&
              minionStock.minion.commander !== clusterSecurity &&
              minionStock.minion.commander !== clusterWorker
            ) {
              console.error(
                "Minion commander unit spec " +
                  minionStock.minion.commander +
                  " invalid"
              );
            }
          });
        }
      );
    };

    // Draws from the pool the Sub Commander card deals from (gwc_minion.js).
    var dealSubCommander = function (product) {
      var race = races.raceOf(inventory);
      var pool = GWFactions[playerFaction].minions;
      if (gwoAI.aiInUse("subcommander", race) === "Queller") {
        pool = gwoAI.quellerCompatibleMinions(pool);
      }
      var subcommander = _.cloneDeep(_.sample(pool));
      helpers.applyPenchantToSubcommander(
        subcommander,
        gwoSettings,
        gwoAI,
        undefined,
        race
      );
      helpers.applyRaceToSubcommander(subcommander, races, race);
      product.minion = subcommander;
      product.unique = Math.random();

      return product;
    };

    var prepareProduct = function (product, testing) {
      if (product.id === "gwc_minion") {
        if (testing) {
          testMinions(product);
        }
        return dealSubCommander(product);
      }
      if (product.id === "gwc_add_card_slot") {
        return setupNewCardSlot(product);
      }
      return product;
    };

    // The AI stars' re-deal publishes their star cards. Held, the cheat's
    // snapshot replaces theirs without relying on its publish running before
    // the deferred settle.
    var finishCheat = function (snapshotName) {
      var release = coopPublish.hold();
      return dealCardToSelectableAI(false).then(function () {
        try {
          if (model.gwCampaignActive() && model.isCampaignHost()) {
            coopPublish.publish(snapshotName);
          }
        } finally {
          release();
        }
        gwoSave(game, true);
      });
    };

    var expandInventorySize = function (galaxy, inventory, star, maxCards) {
      var sizeDifference = inventory.cards().length - maxCards;
      var deferredQueue = [];
      _.times(sizeDifference, function () {
        deferredQueue.push(
          gwoDeal
            .dealCard(
              {
                id: "gwc_add_card_slot",
                galaxy: galaxy,
                inventory: inventory,
                star: star,
              },
              loaded,
              cards
            )
            .then(function (product) {
              inventory.cards.push(setupNewCardSlot(product));
            })
        );
      });
      return $.when.apply($, deferredQueue);
    };

    // We need cheats to deal from our deck
    model.cheats.testCards = function () {
      if (model.isCampaignViewer()) {
        console.error(
          "[GW COOP] cheats.testCards is unavailable for co-op viewers"
        );
        return;
      }

      var star = galaxy.stars()[game.currentStar()];
      var maxCards = inventory.maxCards() + 1; // start card doesn't use a slot
      var deferredQueue = [];
      var failed = false;
      // $.when rejects on the first failure, before the other deals settle, so
      // each is settled here and the cards that did deal are still applied.
      // jQuery 2 keeps a rejection rejected unless the handler returns a
      // resolved promise.
      var settle = function (deferred) {
        return deferred.then(null, function (error) {
          failed = true;
          console.error("GWO cheats.testCards deal failed: " + error);
          return $.Deferred().resolve().promise();
        });
      };

      _.forEach(model.gwoCards, function (cardId) {
        deferredQueue.push(
          settle(
            gwoDeal
              .dealCard(
                {
                  id: cardId,
                  galaxy: galaxy,
                  inventory: inventory,
                  star: star,
                },
                loaded,
                cards
              )
              .then(function (product) {
                inventory.cards.push(prepareProduct(product, true));
              })
          )
        );
      });
      deferredQueue.push(
        settle(expandInventorySize(galaxy, inventory, star, maxCards))
      );

      $.when.apply($, deferredQueue).then(function () {
        // Once per cheat, not per card: each applyCards re-applies every card
        // held.
        inventory.applyCards(function () {
          if (!failed) {
            finishCheat("gwo_cheat_test_cards");
          }
        });
      });
    };

    model.cheats.giveCard = function () {
      if (model.isCampaignViewer()) {
        console.error(
          "[GW COOP] cheats.giveCard is unavailable for co-op viewers"
        );
        return;
      }

      var id = model.cheats.giveCardId();
      var cardId = _.includes(model.gwoCards, id) ? id : undefined;

      if (cardId) {
        gwoDeal
          .dealCard(
            {
              id: cardId,
              galaxy: galaxy,
              inventory: inventory,
              star: galaxy.stars()[game.currentStar()],
            },
            loaded,
            cards
          )
          .then(function (product) {
            inventory.cards.push(prepareProduct(product));
            inventory.applyCards(function () {
              finishCheat("gwo_cheat_give_card");
            });
          });
      } else {
        console.error(
          "Unable to find a card called " + model.cheats.giveCardId()
        );
      }
    };
  };
});
