// The moon each Replicate star is fought on, from GWO's own seeded generator
// whichever loader Shared Systems supplies. See galaxy.md, "Replicate stars".
define([
  "coui://ui/mods/com.pa.quitch.gwaioverhaul/gw_start/gwo_system_templates.js",
  "coui://ui/mods/com.pa.quitch.gwaioverhaul/shared/replicate_stars.js",
], function (gwoSystemTemplates, replicateStars) {
  var make = function (star, seed, content) {
    return gwoSystemTemplates
      .chooseFor(undefined, content)
      .generate({
        name: star.system().name,
        template: { Planets: [replicateStars.MOON] },
        seed: seed,
      })
      .then(function (system) {
        system.description = replicateStars.DESCRIPTION;
        system.biome = system.planets[0].generator.biome;
        system.planets[0].generator.shuffleLandingZones = true;
        star.system(system);
        star.biome(system.biome);
      });
  };

  // Seeded per star index, as the moons resolve out of order.
  var makeAll = function (stars, starIndexes, rng, content) {
    return $.when.apply(
      $,
      _.map(starIndexes, function (starIndex) {
        return make(
          stars[starIndex],
          rng.stream("system", starIndex).int(0, 2147483647),
          content
        );
      })
    );
  };

  return {
    makeAll: makeAll,
  };
});
