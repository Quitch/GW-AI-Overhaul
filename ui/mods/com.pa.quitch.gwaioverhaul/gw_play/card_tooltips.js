(function () {
  if (model.game().isTutorial()) {
    return;
  }

  try {
    $("#system-card").replaceWith(
      loadHtml(
        "coui://ui/mods/com.pa.quitch.gwaioverhaul/gw_play/cards_system.html"
      )
    );
    locTree($("#system-card"));

    // This client's inventory, read as gw_play/races.js reads it: a viewer's
    // own record under per-player tech, the host's otherwise.
    var ownInventory = function () {
      var record = model.currentCoopPlayerInventoryData();
      return (record && record.inventory) || model.game().inventory();
    };

    // A live GWInventory keeps units in an observable; a co-op record holds
    // the serialised array.
    var heldUnits = function (inventory) {
      return _.isFunction(inventory.units)
        ? inventory.units()
        : inventory.units || [];
    };

    var removedUnits = function (inventory) {
      return _.isFunction(inventory.removedUnits)
        ? inventory.removedUnits()
        : inventory.removedUnits || [];
    };

    var lookupHas = function (lookup, key) {
      return Object.prototype.hasOwnProperty.call(lookup, key);
    };

    var highlightUnitName = function (unitName) {
      return "<span class='highlight'>" + unitName + "</span>";
    };

    var MAX_UNITS_ONE_PER_LINE = 12;

    requireGW(
      [
        "coui://ui/mods/com.pa.quitch.gwaioverhaul/gw_play/unit_names.js",
        "coui://ui/mods/com.pa.quitch.gwaioverhaul/gw_play/card_units.js",
        "coui://ui/mods/com.pa.quitch.gwaioverhaul/shared/races.js",
        "coui://ui/mods/com.pa.quitch.gwaioverhaul/shared/card_mods.js",
        "shared/gw_inventory",
        "shared/gw_bank",
      ],
      function (
        gwoUnitToNames,
        gwoCardsToUnits,
        gwoRaces,
        gwoCardMods,
        GWInventory,
        stockBank
      ) {
        // Build once per tooltip, not once per unit in it - a card covering
        // most of the unit list would otherwise rescan the inventory on every
        // hover. A race player owns what the referee would field for the
        // vanilla paths held (raceUnitsFor keeps base_commander, so the
        // commander card still reads owned); an MLA player with add-ons owns
        // those and the add-on units they bring. See races.md, "Capability
        // cells".
        var playerUnitLookup = function (inventory, race, cells) {
          var owned = {};
          var held = heldUnits(inventory).concat(
            "/pa/units/commanders/base_commander/base_commander.json"
          );
          var fielded = gwoRaces.fieldedFor(
            race,
            gwoRaces.ownedPaths(race, held, cells),
            cells,
            removedUnits(inventory)
          );
          _.forEach(fielded, function (unit) {
            owned[unit] = true;
          });
          return owned;
        };

        model.gwoTechCardTooltip = ko.observableArray([]);

        gwoCardsToUnits.mergeInto();
        // global for modder compatibility - New-GW-Cards pushes here
        model.gwoCardsWithoutTooltip = _.isArray(model.gwoCardsWithoutTooltip)
          ? model.gwoCardsWithoutTooltip
          : [];
        model.gwoCardsWithoutTooltip.push(
          "gwaio_anti_air",
          "gwaio_anti_bots",
          "gwaio_anti_commander",
          "gwaio_anti_hover",
          "gwaio_anti_orbital",
          "gwaio_anti_sea",
          "gwaio_anti_structure",
          "gwaio_anti_vehicles",
          "gwaio_enable_bot_aa",
          "gwaio_enable_bounties",
          "gwaio_enable_eradication",
          "gwaio_enable_landanywhere",
          "gwaio_enable_orbitalbombardment",
          "gwaio_enable_suddendeath",
          "gwaio_enable_tsunami",
          "gwaio_replicate_copy",
          "gwaio_replicate_offers",
          "gwaio_replicate_slots",
          "gwaio_replicate_subcommander",
          "gwaio_replicate_subcommanders",
          "gwaio_upgrade_subcommander_duplication",
          "gwaio_upgrade_subcommander_fabber",
          "gwaio_upgrade_subcommander_tactics",
          "gwc_add_card_slot",
          "gwc_minion"
        );

        // Rebuilt whenever it grows: gwoUnitToNames.units is a modder extension
        // point, so caching once would miss late additions.
        var unitNamesByPath = {};
        var unitNamesIndexedCount = -1;
        var unitNameFor = function (unit) {
          if (unitNamesIndexedCount !== gwoUnitToNames.units.length) {
            unitNamesByPath = {};
            _.forEach(gwoUnitToNames.units, function (entry) {
              // A mod pushes here, and this runs inside a ko subscription where
              // a throw is uncaught - skip a malformed entry rather than lose
              // the whole tooltip.
              if (entry) {
                unitNamesByPath[entry.path] = entry.name;
              }
            });
            unitNamesIndexedCount = gwoUnitToNames.units.length;
          }
          return lookupHas(unitNamesByPath, unit)
            ? unitNamesByPath[unit]
            : undefined;
        };

        // A race or add-on unit is named by its descriptor, anything else by
        // unit_names.js. Both hold "!LOC:" or bare strings for loc().
        var raceUnitNameFor = function (race, unit) {
          var name = gwoRaces.unitName(race, unit);
          return _.isUndefined(name) ? unitNameFor(unit) : name;
        };

        // One line per name: Legion ships two units each called Purger,
        // Spoiler and Meteoroid. A name is plain when any unit behind it is
        // owned - highlighting it would say the player lacks a Spoiler.
        var sortUnitNames = function (units, race, owned) {
          var ownedByName = {};
          var names = [];

          _.forEach(units, function (unit) {
            var name = raceUnitNameFor(race, unit);

            if (_.isUndefined(name)) {
              console.warn(
                unit +
                  " is invalid or missing from GWO unit_names.js" +
                  (gwoRaces.isMla(race)
                    ? ""
                    : " and the " + race + " descriptor's unitNames")
              );
              name = "!LOC:Unknown Unit";
            }

            var translatedName = loc(name);
            if (!lookupHas(ownedByName, translatedName)) {
              names.push(translatedName);
              ownedByName[translatedName] = false;
            }
            if (lookupHas(owned, unit)) {
              ownedByName[translatedName] = true;
            }
          });

          names.sort(function (a, b) {
            if (ownedByName[a] !== ownedByName[b]) {
              return ownedByName[a] ? 1 : -1;
            }
            return a.localeCompare(b);
          });
          return _.map(names, function (name) {
            return ownedByName[name] ? name : highlightUnitName(name);
          });
        };

        // What the card adds, or undefined until its module has loaded.
        var addedMods = function (card, cardId, inventory, offered) {
          var path = "cards/" + cardId;
          if (!requireGW.defined(path)) {
            return undefined;
          }
          return gwoCardMods.modsOf(
            {
              GWInventory: GWInventory,
              stockBank: stockBank,
              cardsToUnits: model.gwoCardsToUnits,
            },
            requireGW(path),
            card.params(),
            inventory,
            offered
          );
        };

        // The card's "Which Units?" list, or undefined when it has none.
        // `offered`: a star's card, not yet in the hand.
        var unitsTooltip = function (card, offered) {
          if (card.isLoadout()) {
            return undefined;
          }

          var cardId = card.id();
          var noTooltip = _.includes(model.gwoCardsWithoutTooltip, cardId);

          if (noTooltip) {
            return undefined;
          }

          var cardUnitsIndex = _.findIndex(model.gwoCardsToUnits, {
            id: cardId,
          });

          if (cardUnitsIndex === -1) {
            if (!_.isUndefined(cardId)) {
              console.warn(
                cardId + " is invalid or missing from model.gwoCardsToUnits"
              );
            }
            return undefined;
          }

          var units = model.gwoCardsToUnits[cardUnitsIndex].units;
          if (!units) {
            return undefined;
          }
          // Resolved per tooltip, not once: a third-party race registers
          // in gw_play/races.js's own callback, and its cells land later.
          var inventory = ownInventory();
          var race = gwoRaces.raceOf(inventory);
          var cells = gwoRaces.cellsOf(race);
          var mods = cells && addedMods(card, cardId, inventory, offered);
          var affectedUnits = sortUnitNames(
            gwoRaces.cardUnitsFor(race, units, cells, mods),
            race,
            playerUnitLookup(inventory, race, cells)
          );
          if (_.isEmpty(affectedUnits)) {
            return undefined;
          }
          return _.map(affectedUnits, function (unitName, index) {
            if (affectedUnits.length <= MAX_UNITS_ONE_PER_LINE) {
              return unitName.concat("<br>");
            } else if (index < affectedUnits.length - 1) {
              return unitName.concat(" | ");
            } else {
              return unitName;
            }
          });
        };

        // Slot 0 is the Data Bank card and slot i + 1 the star's card i, so
        // both show at once. Every call writes its slot: the Data Bank card
        // shows "Which Units?" only while slot 0 holds a list, so a card with
        // none must clear the list of the card before it.
        var makeCardTooltip = function (card, hoverIndex) {
          var slot = _.isUndefined(hoverIndex) ? 0 : hoverIndex + 1;
          var tooltip = unitsTooltip(card, slot > 0);

          // Write through the observableArray. Assigning into the array it returns
          // skips valueHasMutated, so nothing is notified.
          var tooltips = model.gwoTechCardTooltip().slice();
          tooltips[slot] = tooltip;
          model.gwoTechCardTooltip(tooltips);
        };

        var showSystemCardTooltips = function () {
          if (model.showSystemCard()) {
            _.forEach(model.currentSystemCardList(), makeCardTooltip);
          }
        };

        model.showSystemCard.subscribe(showSystemCardTooltips);
        // Ensure the tooltip is shown even if the UI is refreshed
        showSystemCardTooltips();

        // The cells land after the scene is up; a star opened before then was
        // named for MLA. See races.md, "Capability cells".
        model.gwoRaceCellsPrimed.subscribe(function () {
          showSystemCardTooltips();
          if (model.hoverCard()) {
            makeCardTooltip(model.hoverCard());
          }
        });

        var hoverCount = 0;
        model.setHoverCard = function (card, hoverEvent) {
          if (card === model.hoverCard()) {
            card = undefined;
          }
          ++hoverCount;

          if (card) {
            makeCardTooltip(card);
          } else {
            // Delay clears for a bit to avoid flashing
            var oldCount = hoverCount;
            _.delay(function () {
              if (oldCount !== hoverCount) {
                return;
              }
              model.hoverCard(undefined);
            }, 300);
            return;
          }

          var $block = $(hoverEvent.target);
          if (!$block.is(".one-card")) {
            $block = $block.parent(".one-card");
          }
          var left = $block.offset().left + $block.width() / 2;
          model.hoverOffset(left.toString() + "px");
          model.hoverCard(card);
        };
      }
    );
  } catch (e) {
    console.error(
      "Galactic War Overhaul (GWO): " + (e.stack || e.message || e)
    );
  }
})();
