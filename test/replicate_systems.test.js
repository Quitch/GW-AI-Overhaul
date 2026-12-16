"use strict";

// gw_start/replicate_systems.js: the moon each Replicate star is fought on,
// from GWO's own seeded generator. See galaxy.md, "Replicate stars".

const { describe, it, before, after } = require("node:test");
const assert = require("node:assert/strict");

const {
  MOD_ROOT,
  loadCouiModule,
  registerModuleStub,
} = require("../scripts/lib/amd-loader.js");
const { createGlobalStubs } = require("../scripts/lib/global-stubs.js");
const {
  installFakeJQuery,
  makeDeferred,
} = require("../scripts/lib/fake-jquery.js");

["pa-easy", "pa-normal", "titans-easy", "titans-normal"].forEach((name) => {
  registerModuleStub("main/game/galactic_war/shared/js/systems/" + name, []);
});

const stubs = createGlobalStubs();
const requested = [];
let failBiome = false;

before(() => {
  const $ = installFakeJQuery(stubs);
  $.get = (url) => {
    requested.push(url);
    const deferred = makeDeferred();
    return failBiome
      ? deferred.reject(new Error("no biome"))
      : deferred.resolve("{}");
  };
  stubs.setGlobal("parse", JSON.parse);
  stubs.setGlobal("api", {
    game: { getRandomPlanetName: () => Promise.resolve("Planet") },
  });
});

after(() => stubs.restoreGlobals());

const replicateSystems = loadCouiModule(
  MOD_ROOT + "/gw_start/replicate_systems.js"
);
const replicateStars = loadCouiModule(MOD_ROOT + "/shared/replicate_stars.js");
const gwoRng = loadCouiModule(MOD_ROOT + "/shared/gwo_rng.js");

function observable(value) {
  return function (next) {
    if (arguments.length) {
      value = next;
    }
    return value;
  };
}

function galaxy(size) {
  return Array.from({ length: size }, (unused, i) => ({
    system: observable({ name: "System " + i, planets: ["worker"] }),
    biome: observable("earth"),
  }));
}

function makeAll(stars, indexes) {
  return replicateSystems.makeAll(
    stars,
    indexes,
    gwoRng.create(8711).stream("replicate"),
    "PAExpansion1"
  );
}

describe("replicate_systems makeAll", () => {
  it("replaces each Replicate star's system with a generated moon", async () => {
    const stars = galaxy(4);
    await makeAll(stars, [1, 3]);

    [1, 3].forEach((i) => {
      const system = stars[i].system();
      const moon = system.planets[0];
      assert.equal(system.name, "System " + i);
      assert.equal(system.description, replicateStars.DESCRIPTION);
      assert.equal(system.isRandomlyGenerated, true);
      assert.equal(system.planets.length, 1);
      assert.equal(system.biome, "moon");
      assert.equal(stars[i].biome(), "moon");
      assert.equal(moon.generator.biome, "moon");
      assert.equal(moon.generator.shuffleLandingZones, true);
      assert.equal(moon.starting_planet, true);
      assert.ok(moon.generator.radius >= 500 && moon.generator.radius <= 800);
    });
    assert.ok(requested.includes("coui://pa/terrain/moon.json"));
    assert.deepEqual(stars[0].system().planets, ["worker"]);
    assert.deepEqual(stars[2].system().planets, ["worker"]);
    assert.equal(stars[2].biome(), "earth");
  });

  it("seeds a moon by its star, not by its place in the list", async () => {
    const both = galaxy(4);
    const alone = galaxy(4);
    await makeAll(both, [1, 3]);
    await makeAll(alone, [3]);

    assert.deepEqual(alone[3].system(), both[3].system());
    assert.notEqual(
      both[1].system().planets[0].generator.seed,
      both[3].system().planets[0].generator.seed
    );
  });

  it("rejects when a moon cannot be generated", async () => {
    failBiome = true;
    try {
      await assert.rejects(Promise.resolve(makeAll(galaxy(2), [1])), /biome/);
    } finally {
      failBiome = false;
    }
  });
});
