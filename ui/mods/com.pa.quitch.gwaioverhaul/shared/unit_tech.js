// The tech file: which of an army's units its tech changed, one file per spec
// tag. gw_play/unit_tech.js writes it. See specs.md, "The tech file".
define(function () {
  // By stat, in the order shown.
  var LABELS = {
    health: "!LOC:Health",
    damage: "!LOC:Damage",
    fireRate: "!LOC:Rate of fire",
    range: "!LOC:Range",
    speed: "!LOC:Speed",
    vision: "!LOC:Vision and radar",
    build: "!LOC:Build speed",
    cooldown: "!LOC:Factory cooldown",
    cost: "!LOC:Cost",
    missileCost: "!LOC:Missile cost",
    energy: "!LOC:Energy use",
    metal: "!LOC:Metal use",
    production: "!LOC:Production",
    storage: "!LOC:Storage",
    other: "!LOC:Abilities",
  };

  // A no-break space, so a line never ends between a stat and its number.
  var amount = function (percent) {
    if (!_.isNumber(percent)) {
      return "";
    }
    return "\u00a0" + (percent > 0 ? "+" : "") + percent + "%";
  };

  return {
    STATS: _.keys(LABELS),

    // Ends the strategic icon name of a unit that tech changed. The scripts of
    // icon_atlas and live_game hold it too.
    ICON_SUFFIX: "_gwo_tech",

    fileFor: function (tag) {
      return "/pa/gwo/unit_tech.json" + tag;
    },

    // An army's spec id as { unit, tag }, or null for one with no tag.
    split: function (specId) {
      var match = /^(.+\.json)(\.[^/]+)$/.exec(specId || "");
      return match && { unit: match[1], tag: match[2] };
    },

    // One line for a unit's entry in the file, empty for a unit without one.
    textFor: function (stats) {
      var parts = [];
      _.forEach(LABELS, function (label, stat) {
        if (_.has(stats, stat)) {
          parts.push(loc(label) + amount(stats[stat]));
        }
      });
      return parts.length ? loc("!LOC:Tech:") + " " + parts.join(", ") : "";
    },
  };
});
