// Player-list icons for race armies that keep a vanilla commander. See
// races.md, "Commanders".
define([
  "coui://ui/mods/com.pa.quitch.gwaioverhaul/shared/races.js",
  "coui://ui/mods/com.pa.quitch.gwaioverhaul/shared/ai.js",
], function (gwoRaces, gwoAI) {
  var JSON_END = ".json";

  var splitTag = function (path) {
    var end = path.lastIndexOf(JSON_END);
    if (end === -1) {
      return { spec: path, tag: "" };
    }
    end += JSON_END.length;
    return { spec: path.slice(0, end), tag: path.slice(end) };
  };

  var racesByTag = function (ai, playerRace) {
    var result = {};
    if (!ai) {
      return result;
    }
    var armies = [ai].concat(ai.foes || []);
    _.forEach(gwoAI.aiTags(ai), function (tag, n) {
      result[tag] = ai.mirrorMode ? playerRace : gwoRaces.raceOf(armies[n]);
    });
    return result;
  };

  var racesForGame = function (game) {
    var star = game.galaxy().stars()[game.currentStar()];
    return racesByTag(star && star.ai(), gwoRaces.raceOf(game.inventory()));
  };

  var iconFor = function (army, raceByTag) {
    var commanders = _.map(
      _.filter((army && army.commanders) || [], _.isString),
      splitTag
    );
    var tagged = _.find(commanders, function (commander) {
      return _.has(raceByTag, commander.tag);
    });
    var race = tagged && gwoRaces.byId(raceByTag[tagged.tag]);
    var icon = race && race.playerIcon;
    if (
      !icon ||
      race.id === gwoRaces.MLA_ID ||
      !_.isString(icon.fill) ||
      !_.isString(icon.outline)
    ) {
      return undefined;
    }
    var keepsVanilla = _.some(commanders, function (commander) {
      return !gwoRaces.isRaceCommander(race.id, commander.spec);
    });
    return keepsVanilla
      ? { fill: icon.fill, outline: icon.outline }
      : undefined;
  };

  var iconsByArmy = function (armies, raceByTag) {
    var result = {};
    _.forEach(armies, function (army) {
      var icon = iconFor(army, raceByTag);
      if (icon) {
        result[army.id] = icon;
      }
    });
    return result;
  };

  return {
    racesByTag: racesByTag,
    racesForGame: racesForGame,
    iconsByArmy: iconsByArmy,
  };
});
