"use strict";

// race/replicate.js: the Replicate descriptor, an AI-only race. Its table
// comes from the Replicate and Replicate AI zips through
// test/fixtures/race_specs.json.

const { describe, it, beforeEach, afterEach } = require("node:test");
const assert = require("node:assert/strict");
const { MOD_ROOT, loadCouiModule } = require("../scripts/lib/amd-loader.js");

const replicate = loadCouiModule(MOD_ROOT + "/race/replicate.js");
const races = loadCouiModule(MOD_ROOT + "/shared/races.js");
const specs = require("./fixtures/race_specs.json").tables.replicate.specs;

const specOf = (specPath) =>
  Object.values(specs).find((origin) => Object.hasOwn(origin, specPath))[
    specPath
  ];

beforeEach(() => {
  races.reset();
  races.registerShipped();
});

afterEach(() => {
  races.reset();
});

describe("the Replicate descriptor", () => {
  it("is registered as shipped, AI-only, with one commander and Replicate AI's layout", () => {
    const race = races.byId("replicate");

    assert.equal(race.aiOnly, true);
    assert.deepEqual(race.serverMods, ["com.pa.quitch.replicate-ai"]);
    assert.equal(race.unitTypeBit, "Custom5");
    assert.deepEqual(race.commanderTypes, {
      unitType: "UNITTYPE_Custom5",
      buildable: "Custom5 - Bot - NoBuild",
    });
    assert.deepEqual(race.commanders, [{ spec: replicate.units.commander }]);
    assert.deepEqual(Object.keys(race.ai), ["titans"]);
    assert.deepEqual(race.ai.titans.unitMaps, [
      "/pa/ai/unit_maps/replicate.json",
    ]);
  });

  it("keeps every engine key on the stock unit", () => {
    const keys = Object.values(replicate.engineKeys);

    assert.equal(keys.length, 7);
    assert.ok(keys.every((unit) => unit === null));
  });

  it("keys the two factories and the two Grugs apart", () => {
    assert.equal(
      replicate.units.factory,
      "/pa/units/addon/factory_1/factory_1.json"
    );
    assert.equal(
      replicate.units.factoryAi,
      "/pa/units/addon/factory_1_ai/factory_1_ai.json"
    );
    assert.equal(replicate.units.grug, "/pa/units/addon/r_grug/r_grug.json");
    assert.equal(
      replicate.units.combatGrug,
      "/pa/units/addon/r_grug_combat/r_grug_combat.json"
    );
  });

  it("names only units that carry Replicate's bit", () => {
    const named = Object.keys(replicate.unitNames).map(
      (key) => replicate.units[key]
    );

    assert.equal(named.length, 13);
    for (const specPath of named) {
      assert.ok(
        specOf(specPath).unit_types.includes("UNITTYPE_Custom5"),
        specPath
      );
    }
  });

  it("runs on Titans alone, so the brain table could offer it nothing else", () => {
    assert.deepEqual(races.brainsFor(["replicate"]), [races.TITANS]);
    assert.equal(races.brainFor("Queller", "replicate"), races.TITANS);
    assert.equal(races.brainFor("Penchant", "replicate"), races.TITANS);
  });

  it("is detected with Replicate AI active, and offered nowhere", () => {
    const installed = races.detect(["com.pa.quitch.replicate-ai"]);

    assert.ok(installed.some((race) => race.id === "replicate"));
    assert.ok(
      !races.offerable(installed).some((race) => race.id === "replicate")
    );
    assert.ok(races.isAiOnly("replicate"));
  });
});
