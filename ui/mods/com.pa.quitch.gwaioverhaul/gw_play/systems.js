(function () {
  var game = model.game();

  if (game.isTutorial()) {
    return;
  }

  try {
    var galaxy = game.galaxy();
    var gwoSettings = galaxy.stars()[galaxy.origin()].system().gwaio;
    if (gwoSettings) {
      console.log(
        "War created using Galactic War Overhaul v" + gwoSettings.version
      );
    } else {
      console.log(
        "War created using base game, or Galactic War Overhaul v4.12.1 or earlier"
      );
    }

    // Don't allow starting zoom higher than maximum zoom
    _.defer(function () {
      model.galaxy.zoom(Math.max(model.galaxy.zoom(), model.galaxy.minZoom()));
      model.centerOnPlayer();
    });

    // createBitmap and sortContainer are adapted from the base game's own
    // gw_play.js - reformatted to this repo's style, otherwise unchanged. Their
    // guards are stock's, not a GWO precaution, so leave them be.
    var createBitmap = function (params) {
      if (!params.url) {
        throw new Error("No URL specified");
      }
      if (!params.size) {
        throw new Error("No size specified");
      }

      var result = new createjs.Bitmap(params.url);
      result.x = 0;
      result.y = 0;
      result.regX = params.size[0] / 2;
      result.regY = params.size[1] / 2;

      var scale = params.scale;
      if (!_.isUndefined(scale)) {
        result.scaleX = scale;
        result.scaleY = scale;
      }

      result.color = ko.observable(params.color);
      if (_.isArray(result.color())) {
        if (params.noCache) {
          throw new Error("noCache incompatible with color");
        }

        var updateFilters = function () {
          var color = result.color();
          result.filters = [];
          if (color) {
            result.filters.push(
              new createjs.ColorFilter(
                color[0],
                color[1],
                color[2],
                color.length >= 4 ? color[3] : 1
              )
            );
          }
        };
        updateFilters();

        result.color.subscribe(function () {
          updateFilters();
          result.updateCache();
        });
      }

      if (!_.isUndefined(params.alpha)) {
        result.alpha = params.alpha;
      }

      if (!params.noCache) {
        // Note: Extra pixel compensates for bad filtering on the edges
        result.cache(-1, -1, params.size[0] + 2, params.size[1] + 2);
        $(result.image).on("load", function () {
          result.updateCache();
        });
      }
      return result;
    };

    var sortContainer = function (container) {
      container.sortChildren(function (a, b) {
        if (_.isUndefined(a.z)) {
          if (_.isUndefined(b.z)) {
            return 0;
          }
          return -1;
        } else if (_.isUndefined(b.z)) {
          return 1;
        }
        return a.z - b.z;
      });
    };

    $(".all-planets").replaceWith(
      loadHtml("coui://ui/mods/com.pa.quitch.gwaioverhaul/gw_play/planets.html")
    );

    var SelectionViewModel = function (config) {
      var self = this;
      var galaxyView = config.galaxy;
      var hover = !!config.hover;
      var iconUrl = config.iconUrl;
      var color = config.color;

      if (!iconUrl) {
        if (hover) {
          iconUrl = "coui://ui/main/game/galactic_war/shared/img/hover.png";
        } else {
          iconUrl = "coui://ui/main/game/galactic_war/shared/img/selection.png";
        }
      }

      if (!color) {
        if (hover) {
          color = [0.5, 0.9, 1];
        } else {
          color = [0, 0.8, 1];
        }
      }

      self.visible = ko.observable(true);
      self.star = ko.observable(-1);
      self.system = ko.computed(function () {
        return self.star() >= 0 ? galaxyView.systems()[self.star()] : undefined;
      });

      var extractor = function (field) {
        return ko.pureComputed(function () {
          var system = self.system();
          if (system) {
            return loc(system[field]()) || "";
          }
          return "";
        });
      };

      self.name = extractor("name");
      self.html = extractor("html");
      self.description = extractor("description");
      self.scale = new createjs.Container();
      self.scale.scaleY = 0.5;
      self.scale.z = -1;
      self.icon = createBitmap({
        url: iconUrl,
        size: [240, 240],
        color: color,
      });
      self.scale.addChild(self.icon);

      ko.computed(function () {
        var system = self.system();
        var visible = !!system && self.visible();
        if (hover && visible) {
          visible = system.mouseOver() !== system.mouseOut();
        }
        self.icon.visible = visible;
        if (self.icon.visible) {
          var container = system.systemDisplay;
          container.addChild(self.scale);
          sortContainer(container);
        } else if (self.scale.parent) {
          self.scale.parent.removeChild(self.scale);
        }
      });

      if (!hover) {
        self.icon.addEventListener("tick", function () {
          self.icon.rotation = (_.now() * 0.02) % 360;
        });

        self.system.subscribe(
          function (oldSystem) {
            if (oldSystem) {
              oldSystem.selected(false);
            }
          },
          null,
          "beforeChange"
        );

        self.system.subscribe(function () {
          var newSystem = self.system();

          if (newSystem) {
            newSystem.selected(true);

            var radius = loc("!LOC:Radius:");
            var metalSpots = loc("!LOC:Metal Spots:");
            var metalClusters = loc("!LOC:Metal Clusters:");
            var metalDensity = loc("!LOC:Metal Density:");
            var temperature = loc("!LOC:Temperature:");
            var waterHeight = loc("!LOC:Water Height:");
            var flat = loc("!LOC:Flat");
            // As gwoFlatPlanets.footprint and the server, which default a
            // side a system file leaves out. That module has not loaded
            // when the first tooltip is built.
            var flatSide = function (side, generator) {
              if (typeof side === "number") {
                return Math.round(Math.min(Math.max(side, 200), 20000));
              }
              return 2 * (generator.radius || 700);
            };

            model.gwoPlanetData = _.map(newSystem.planets(), function (planet) {
              var generator = planet.generator;
              var tooltip =
                generator.shape === "flat"
                  ? flat +
                    " " +
                    flatSide(generator.width, generator) +
                    " x " +
                    flatSide(generator.length, generator)
                  : radius + " " + generator.radius;

              if (planet.generator.biome === "gas") {
                return tooltip;
              }

              if (planet.metal_spots) {
                tooltip +=
                  "<br>" + metalSpots + " " + planet.metal_spots.length;
              } else {
                tooltip +=
                  "<br>" +
                  metalClusters +
                  " " +
                  Math.round(planet.generator.metalClusters) +
                  "<br>" +
                  metalDensity +
                  " " +
                  Math.round(planet.generator.metalDensity);
              }
              if (
                planet.generator.biome !== "metal" &&
                planet.generator.biome !== "metal_boss" &&
                planet.generator.biome !== "moon"
              ) {
                tooltip +=
                  "<br>" +
                  temperature +
                  " " +
                  Math.round(planet.generator.temperature) +
                  "<br>" +
                  waterHeight +
                  " " +
                  Math.round(planet.generator.waterHeight);
              }
              return tooltip;
            });
          }
        });
      }
    };

    // Turn off the original selection icon before replacing model.selection()
    model.selection.visible(false);
    model.selection = new SelectionViewModel({
      galaxy: model.galaxy,
      hover: false,
    });
    model.selection.star(game.currentStar());

    model.hoverSystem = new SelectionViewModel({
      galaxy: model.galaxy,
      hover: true,
    });

    model.canMove = ko.computed(function () {
      if (model.isCampaignViewer() && !model.gwCampaignReplayingAction) {
        return false;
      }

      if (model.player.moving()) {
        return false;
      }

      if (model.gwoAiStarsDealing && model.gwoAiStarsDealing()) {
        return false;
      }

      var from = game.currentStar();
      var to = model.selection.star();

      if (to < 0 || to >= galaxy.stars().length) {
        return false;
      }

      if (!model.canSelectOrMovePrefix()) {
        return false;
      }

      if (from === to) {
        return false;
      }

      return galaxy.pathBetween(from, to, model.cheats.noFog());
    });

    requireGW(
      ["coui://ui/mods/com.pa.quitch.gwaioverhaul/shared/star_paths.js"],
      function (starPaths) {
        starPaths.install(galaxy);
      },
      function (err) {
        console.error(
          "Galactic War Overhaul (GWO): star paths not loaded: " +
            err.requireModules +
            ": " +
            (err.stack || err.message || err)
        );
      }
    );

    model.displayMove = ko.computed(function () {
      return model.canShowCampaignActionButtons() && model.canMove();
    });

    model.displayFight = ko.computed(function () {
      return (
        model.canShowCampaignActionButtons() &&
        model.canFight() &&
        !model.allowLoad() &&
        model.selection.star() === game.currentStar()
      );
    });

    model.displayExplore = ko.computed(function () {
      return (
        model.canShowCampaignActionButtons() &&
        model.canExplore() &&
        model.selection.star() === game.currentStar()
      );
    });

    model.displayLoadSave = ko.computed(function () {
      return (
        model.canShowCampaignActionButtons() &&
        model.canFight() &&
        model.allowLoad() &&
        model.selection.star() === game.currentStar()
      );
    });

    requireGW(
      [
        "shared/gw_common",
        "coui://ui/mods/com.pa.quitch.gwaioverhaul/gw_play/victory.js",
        "coui://ui/mods/com.pa.quitch.gwaioverhaul/gw_play/save.js",
        "coui://ui/mods/com.pa.quitch.gwaioverhaul/gw_play/treasure_loadouts.js",
        "coui://ui/mods/com.pa.quitch.gwaioverhaul/shared/bank.js",
        "coui://ui/mods/com.pa.quitch.gwaioverhaul/shared/races.js",
        "coui://ui/mods/com.pa.quitch.gwaioverhaul/gw_play/victory_wait_state.js",
      ],
      function (
        GW,
        gwoVictory,
        gwoSave,
        gwoTreasure,
        gwoBank,
        gwoRaces,
        createVictoryWait
      ) {
        var wait = model.gwoVictoryWait;
        var playersReturned = createVictoryWait({
          visible: wait.visible,
          message: wait.message,
          connectedClients: model.gwCampaignConnectedClients,
          maxClients: model.gwCampaignMaxClients,
          connected: model.gwCampaignConnected,
          // Stock restores max_clients from this over an async round trip.
          expectedFromBattle: function () {
            var context = model.gwCampaignRestartContext();
            return context && context.settings
              ? context.settings.battle_launch_clients
              : undefined;
          },
          labels: {
            message: function (back, expected) {
              return (
                loc("!LOC:Players returned") + ": " + back + " / " + expected
              );
            },
          },
        });
        wait.state(playersReturned);

        gwoVictory({
          game: game,
          gwoSettings: gwoSettings,
          save: gwoSave,
          treasure: gwoTreasure,
          stockBank: GW.bank,
          gwoBank: gwoBank,
          race: gwoRaces.raceOf(game.inventory()),
          playersReturned: playersReturned,
        });
      }
    );

    requireGW(["shared/gw_factions"], function (GWFactions) {
      var normalizedColor = function (faction) {
        return _.map(faction.color[0], function (c) {
          return c / 255;
        });
      };

      var innerRingColour = function (ai) {
        var occupant = ai && (ai.ally || _.first(ai.foes));
        return occupant
          ? normalizedColor(GWFactions[occupant.faction]).concat(7)
          : undefined;
      };

      _.forEach(model.galaxy.systems(), function (system) {
        // Every system gets a ring: Conquest rolls allies and foes turn by
        // turn, and War's defeatTeam rewrites them, so load-time state is not final
        var innerRing = createBitmap({
          url: "coui://ui/mods/com.pa.quitch.gwaioverhaul/gw_play/img/inner_ring.png",
          size: [240, 240],
          color: innerRingColour(system.star.ai()) || [1, 1, 1, 7],
          scale: 0.71,
          alpha: 0.8,
        });

        var scaleInnerRing = new createjs.Container();
        scaleInnerRing.addChild(innerRing);
        scaleInnerRing.z = 0;
        system.systemDisplay.addChild(scaleInnerRing);

        innerRing.visible = false;

        var ringColour = ko.computed(function () {
          return innerRingColour(system.star.ai());
        });
        ringColour.subscribe(function (colour) {
          if (colour) {
            innerRing.color(colour);
          }
        });

        ko.computed(function () {
          innerRing.visible =
            !!ringColour() &&
            (system.connected() || model.cheats.noFog()) &&
            !!system.ownerColor() &&
            system.ownerColor()[0] !== model.player.color()[0];

          // Toggling hover makes stock's hover-ring computed re-sort the star's
          // display list, which is what puts this ring at its z.
          if (innerRing.visible === true) {
            system.mouseOver(1);
            system.mouseOver(0);
            system.mouseOut(0);
          }

          // Dependencies. These will cause the base code that updates color to rerun
          // so we have to run under the same conditions, and pray we run later than that code.
          system.connected();
          model.cheats.noFog();
          system.star.hasCard();
        });
      });
    });

    requireGW(
      ["coui://ui/mods/com.pa.quitch.gwaioverhaul/shared/replicate_stars.js"],
      function (replicateStars) {
        // Stock draws an AI's icon only for a boss. This one sits where a
        // boss's would, shown once the star is in reach and gone with its AI.
        // See galaxy.md, "Replicate stars".
        _.forEach(model.galaxy.systems(), function (system, starIndex) {
          if (!replicateStars.isReplicateStar(gwoSettings, starIndex)) {
            return;
          }

          var offset = new createjs.Container();
          offset.x = 12;
          offset.y = -19;
          offset.addChild(
            createBitmap({
              url: "coui://ui/mods/com.pa.quitch.gwaioverhaul/gw_play/img/replicate.png",
              size: [128, 128],
              scale: 0.5,
            })
          );
          var marker = new createjs.Container();
          marker.z = Infinity;
          marker.scaleX = 2;
          marker.scaleY = 2;
          marker.addChild(offset);

          ko.computed(function () {
            var shown =
              !!system.star.ai() &&
              (system.connected() || model.cheats.noFog());
            if (shown && !marker.parent) {
              system.systemDisplay.addChild(marker);
              sortContainer(system.systemDisplay);
            } else if (!shown && marker.parent) {
              marker.parent.removeChild(marker);
            }
          });
        });
      }
    );
  } catch (e) {
    console.error(
      "Galactic War Overhaul (GWO): " + (e.stack || e.message || e)
    );
  }
})();
