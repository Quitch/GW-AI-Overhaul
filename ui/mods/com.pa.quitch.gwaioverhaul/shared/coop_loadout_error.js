// See coop.md, "Loadouts built on the host".
define(function () {
  // The server wraps the host's error in a sentence of its own.
  var RACE_REFUSED = "GWO race not offered";

  var raceRefused = function (race) {
    return RACE_REFUSED + ": " + race;
  };

  var message = function (response) {
    if (_.isString(response) && _.includes(response, RACE_REFUSED)) {
      return loc(
        "!LOC:The host cannot field the race you picked. Choose another race."
      );
    }
    return loc(
      "!LOC:The host could not set up this loadout. Choose another loadout, or try again."
    );
  };

  return { raceRefused: raceRefused, message: message };
});
