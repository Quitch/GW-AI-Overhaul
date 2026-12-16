// Replicate stars: how many a war has, which stars they take, and the moon
// each is fought on. See galaxy.md, "Replicate stars".
define(function () {
  var RACE = "replicate";

  // By galaxy size index, read at each call so a test can change it.
  var counts = [0, 0, 0, 0, 0, 0, 0, 0, 0];

  var MOON = {
    starting_planet: true,
    mass: 50000,
    Thrust: [0, 0],
    Radius: [500, 800],
    Height: [5, 15],
    Water: [0, 0],
    Temp: [0, 0],
    MetalDensity: [50, 70],
    MetalClusters: [25, 49],
    BiomeScale: [100, 100],
    Position: [50000, 0],
    Velocity: [0, 100],
    Biomes: ["moon"],
  };

  var DESCRIPTION =
    "!LOC:A Replicate swarm holds this moon. It answers to no faction, and fights on after its neighbours fall. The moon holds no water, so naval factories cannot be built here. Defeat it to claim its technology.";

  var countFor = function (sizeIndex) {
    var count = counts[sizeIndex];
    return _.isFinite(count) && count > 0 ? Math.floor(count) : 0;
  };

  // The stars origin reaches without passing through a removed one.
  var reachable = function (neighbors, origin, removed) {
    var seen = {};
    var queue = [origin];
    seen[origin] = true;
    while (queue.length) {
      _.forEach(neighbors[queue.shift()] || [], function (next) {
        if (!seen[next] && !_.includes(removed, next)) {
          seen[next] = true;
          queue.push(next);
        }
      });
    }
    return seen;
  };

  // Up to count candidates, in a shuffled order, each kept only while every
  // required star stays reachable with all the picks removed together.
  var pickStars = function (options) {
    var picked = [];
    _.forEach(options.rng.shuffle(options.candidates), function (candidate) {
      if (picked.length >= options.count) {
        return false;
      }
      var seen = reachable(
        options.neighbors,
        options.origin,
        picked.concat([candidate])
      );
      if (
        _.every(options.required, function (star) {
          return seen[star];
        })
      ) {
        picked.push(candidate);
      }
    });
    return _.sortBy(picked);
  };

  var starsOf = function (gwaio) {
    return (gwaio && gwaio.replicateStars) || [];
  };

  var isReplicateStar = function (gwaio, starIndex) {
    return _.includes(starsOf(gwaio), starIndex);
  };

  // A won star clears its AI, so the war still needs Replicate while it has
  // ever had a Replicate star.
  var warRaces = function (gwaio) {
    return starsOf(gwaio).length ? [RACE] : [];
  };

  return {
    RACE: RACE,
    MOON: MOON,
    DESCRIPTION: DESCRIPTION,
    counts: counts,
    countFor: countFor,
    reachable: reachable,
    pickStars: pickStars,
    isReplicateStar: isReplicateStar,
    warRaces: warRaces,
  };
});
