(function () {
  try {
    // Before ko.applyBindings, as race_picker.js is: Join is bound to this
    // and submitLoadout reads self.ready() on the same object, so the swap
    // gates both. A locked loadout can never be joined with.
    var stockReady = model.ready;
    // Locked for the race in play, or because the host cannot apply it.
    var isLocked = function (card) {
      return !!card.gwoRaceLocked || !!card.gwoHostLocked;
    };
    // The list has been built from the resolved banks for the war's race.
    // Until then it is stock's, with nothing locked.
    var modulesReady = ko.observable(false);
    model.ready = ko.computed(function () {
      var activeCard = model.activeStartCard();
      return (
        modulesReady() && stockReady() && !!activeCard && !isLocked(activeCard)
      );
    });

    // Before ko.applyBindings too, so foreach clones it per unlocked loadout.
    // See coop.md, "Loadouts the host can apply".
    $("#start-cards .card").append(
      loadHtml(
        "coui://ui/mods/com.pa.quitch.gwaioverhaul/gw_coop_per_player_loadout/host_lock_reason.html"
      )
    );
    locTree($("#start-cards .card .gwo-loadout-host-locked"));

    // Before ko.applyBindings too. Why a loadout was refused: stock only logs
    // it. See coop.md, "Loadouts built on the host".
    model.gwoLoadoutError = ko.observable("");
    $(".div_commit_cont").before(
      loadHtml(
        "coui://ui/mods/com.pa.quitch.gwaioverhaul/gw_coop_per_player_loadout/loadout_error.html"
      )
    );

    // From PA 124753 the scene has no builder of its own: the host builds the
    // inventory, and needs the race picked here.
    var hostBuilds = !_.isFunction(model.buildStartingInventory);
    var loadoutError;
    var stockSendMessage = model.sendMessage;
    model.sendMessage = function (messageType, payload, callback) {
      if (messageType !== "set_player_loadout") {
        return stockSendMessage.apply(this, arguments);
      }

      model.gwoLoadoutError("");
      // Sent first: the host reads the race in the order the two arrive.
      if (hostBuilds) {
        stockSendMessage.call(this, "gw_campaign_viewer_operator", {
          type: "gwo_loadout_race",
          payload: { race: model.gwoViewerRace() },
          timestamp: _.now(),
        });
      }
      return stockSendMessage.call(
        this,
        messageType,
        payload,
        function (success, response) {
          if (!success && loadoutError) {
            model.gwoLoadoutError(loadoutError.message(response));
          }
          if (_.isFunction(callback)) {
            callback(success, response);
          }
        }
      );
    };

    var cardId = function (card) {
      return card && card.id ? card.id() : undefined;
    };

    requireGW(
      [
        "coui://ui/mods/com.pa.quitch.gwaioverhaul/shared/loadouts.js",
        "shared/gw_inventory",
        "coui://ui/mods/com.pa.quitch.gwaioverhaul/shared/deal.js",
        "coui://ui/mods/com.pa.quitch.gwaioverhaul/shared/loadout_banks.js",
        "coui://ui/mods/com.pa.quitch.gwaioverhaul/gw_coop_per_player_loadout/host_war.js",
        "coui://ui/mods/com.pa.quitch.gwaioverhaul/shared/loadout_selection.js",
        "coui://ui/mods/com.pa.quitch.gwaioverhaul/shared/starting_inventory.js",
        "coui://ui/mods/com.pa.quitch.gwaioverhaul/shared/coop_loadout_error.js",
      ],
      function (
        loadouts,
        GWInventory,
        gwoDeal,
        gwoLoadoutBanks,
        hostWar,
        loadoutSelection,
        startingInventory,
        coopLoadoutError
      ) {
        loadoutError = coopLoadoutError;
        var banksResolved = false;
        var war;

        // Read by shared/loadouts.js for the lock. An inventory with no race
        // tag plays MLA, so a war that records no race locks as MLA.
        model.gwoViewerPlayerRace = function () {
          return war
            ? hostWar.playerRace(war, model.gwoViewerRace()) || "mla"
            : undefined;
        };

        // Called again whenever the race changes, so a selection resting on
        // a newly locked loadout moves. See races.md. Peeked, not read:
        // race_picker.js calls this from inside a ko.computed, and a read
        // would make it rebuild the list on every selection change.
        model.gwoRebuildStartCards = function () {
          if (!banksResolved || !war) {
            return;
          }
          var activeCard = model.activeStartCard.peek();
          var activeId = activeCard && cardId(activeCard);
          model.startCards(
            loadouts.startCards(function (id) {
              return hostWar.offersLoadout(war, id);
            })
          );
          var index = loadoutSelection.selectableIndex(
            model.startCards.peek(),
            activeId,
            cardId,
            isLocked
          );
          if (index !== -1) {
            model.activeStartCardIndex(index);
          }
          modulesReady(true);
        };

        // A viewer picking their own loadout must see the mod ones they have
        // unlocked, so the banks are resolved before the list is built.
        gwoLoadoutBanks.load().then(function () {
          banksResolved = true;
          model.gwoRebuildStartCards();
        });

        // Dealt from the list the picker offers, or a loadout another card mod
        // added is selectable and then cannot be dealt, and Join does nothing.
        // The tech deck would not serve: this scene deals one card, the loadout.
        // gw_start/setup.js loads the host's start cards from allCards for the
        // same reason.
        var loadoutIds = _.uniq(_.map(loadouts.allCards, "id"));

        var cards = [];
        var deck = [];
        var loaded = $.Deferred();

        gwoDeal.setupGwoDeck(
          cards,
          deck,
          loadoutIds.length,
          loaded,
          loadoutIds
        );

        // Stock calls this before PA 124753 only. From then the host builds
        // the inventory, in gw_play/coop_loadout_request.js.
        model.buildStartingInventory = function (
          loadoutCardId,
          commander,
          galaxy,
          star
        ) {
          var result = $.Deferred();
          // This scene's view model has no player faction, but Cluster start
          // cards read global.playerFaction, so it comes from the campaign
          // game - and the race with it: the viewer's own pick under
          // Separate races, the host's otherwise.
          hostWar
            .load()
            .then(function (host) {
              return startingInventory.build({
                GWInventory: GWInventory,
                gwoDeal: gwoDeal,
                loaded: loaded,
                loadedCards: cards,
                loadoutCardId: loadoutCardId,
                commander: commander,
                playerFaction: host && host.faction,
                playerRace: hostWar.playerRace(host, model.gwoViewerRace()),
                galaxy: galaxy,
                star: star,
              });
            })
            .then(result.resolve, result.reject);

          return result.promise();
        };
        // The race picker and Join wait on the same promise, and jQuery runs
        // no later callback on it once one throws.
        hostWar.load().then(function (host) {
          try {
            war = host;
            model.gwoRebuildStartCards();
          } catch (e) {
            console.error(
              "Galactic War Overhaul (GWO): " + (e.stack || e.message || e)
            );
          }
        });
      }
    );
  } catch (e) {
    console.error(
      "Galactic War Overhaul (GWO): " + (e.stack || e.message || e)
    );
  }
})();
