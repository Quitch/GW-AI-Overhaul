define([
  "coui://ui/mods/com.pa.quitch.gwaioverhaul/shared/cards.js",
  "coui://ui/mods/com.pa.quitch.gwaioverhaul/shared/replicate_pool.js",
  "coui://ui/mods/com.pa.quitch.gwaioverhaul/shared/replicate_copy.js",
], function (gwoCard, replicatePool, replicateCopy) {
  var ICON =
    "coui://ui/main/game/galactic_war/gw_play/img/tech/gwc_intelligence_fabrication.png";

  var copiedCard = function (copy) {
    var id = _.isString(copy) ? copy : copy.id;
    var path = "cards/" + id;
    return requireGW.defined(path) ? requireGW(path) : undefined;
  };

  // Read when dealt, so the view can name the copy without loading the copied
  // card.
  var looksOf = function (copy) {
    var looks = {};
    var params = _.isString(copy) ? undefined : copy;
    try {
      var card = copiedCard(copy);
      looks.copyName = card && card.summarize && card.summarize(params);
      looks.copyIcon = card && card.icon && card.icon(params);
    } catch (e) {
      console.error("GWO card threw while being copied: " + e);
    }
    return _.omit(looks, _.isUndefined);
  };

  return {
    visible: _.constant(true),
    describe: _.constant(
      "!LOC:Applies the copied card again, but only the parts that stack: changes to unit stats by a multiplier or an amount, extra Data Bank slots, and Sub Commanders. Unlocks and other changes are not copied."
    ),
    summarize: function (params) {
      return params && params.copyName
        ? [].concat("!LOC:Replicated Card:", " ", params.copyName)
        : "!LOC:Replicated Card";
    },
    icon: function (params) {
      return (params && params.copyIcon) || ICON;
    },
    audio: _.constant({
      found: "/VO/Computer/gw/board_tech_available_databank",
    }),
    getContext: function (galaxy, inventory) {
      return { candidates: replicateCopy.candidates(inventory) };
    },
    deal: function (system, context, inventory, rng) {
      var candidates = (context && context.candidates) || [];
      if (!candidates.length) {
        return { chance: 0 };
      }
      var roll = rng ? rng() : Math.random();
      var copy = _.cloneDeep(
        candidates[
          Math.min(candidates.length - 1, Math.floor(roll * candidates.length))
        ]
      );
      return {
        params: _.assign(
          { copy: copy, unique: gwoCard.uniqueValue(rng) },
          looksOf(copy)
        ),
        chance: replicatePool.CHANCE,
      };
    },
    // performed in shared/js/gw_inventory.js
    buff: function () {},
    dull: function () {},
  };
});
