"use strict";

// Tests for the hand-placed spots in faction/cluster_planets.js. The engine
// adds no energy spots to a planet with hand-placed metal.

const { describe, it } = require("node:test");
const assert = require("node:assert/strict");

const { loadCouiModule } = require("../scripts/lib/amd-loader.js");
const clusterPlanets = loadCouiModule(
  "coui://ui/mods/com.pa.quitch.gwaioverhaul/faction/cluster_planets.js"
);

// One energy spot for about every 30 metal spots. Outpost has two, because its
// terrain is mirrored.
const PLANETS = [
  { name: "The Hive", planet: clusterPlanets.planet1, metal: 68, energy: 2 },
  { name: "Outpost", planet: clusterPlanets.planet2, metal: 56, energy: 2 },
  { name: "Hive Sentry", planet: clusterPlanets.planet3, metal: 42, energy: 1 },
  {
    name: "Miynde",
    planet: clusterPlanets.planet4.planets[0],
    metal: 35,
    energy: 1,
  },
];
const MIN_GAP = 40;

const distance = (a, b) => Math.hypot(...a.map((value, i) => value - b[i]));

describe("cluster_planets", () => {
  for (const { name, planet, metal, energy } of PLANETS) {
    it("gives " + name + " energy spots to match its metal", () => {
      assert.equal(planet.metal_spots.length, metal);
      assert.equal(planet.energy_spots.length, energy);
    });

    it("keeps the energy spots of " + name + " clear of its metal", () => {
      for (const spot of planet.energy_spots) {
        for (const metalSpot of planet.metal_spots) {
          assert.ok(distance(spot, metalSpot) > MIN_GAP);
        }
      }
    });
  }

  it("mirrors Outpost's energy spots, as its terrain is", () => {
    const [[x, y, z], twin] = clusterPlanets.planet2.energy_spots;
    assert.deepEqual(twin, [x, y, -z]);
  });
});
