"use strict";

// Tests for gw_start/war_record.js.

const { describe, it } = require("node:test");
const assert = require("node:assert/strict");

const { loadCouiModule } = require("../scripts/lib/amd-loader.js");
const gwoVersion = loadCouiModule(
  "coui://ui/mods/com.pa.quitch.gwaioverhaul/shared/version.js"
);
const warRecord = loadCouiModule(
  "coui://ui/mods/com.pa.quitch.gwaioverhaul/gw_start/war_record.js"
);

function settings(overrides) {
  const values = {
    playerFaction: 0,
    factionScaling: true,
    systemScaling: true,
    simpleSystems: false,
    largePlanets: false,
    techCardDeck: "Expanded",
    staticTech: false,
    uniqueRaces: true,
    perPlayerRace: true,
    ...overrides,
  };
  const result = {};
  Object.keys(values).forEach((key) => {
    result[key] = () => values[key];
  });
  return result;
}

function war(overrides) {
  const stars = [
    { system: () => ({}) },
    {
      system: () => ({
        gwoBiomeMods: [
          {
            identifier: "com.example.biomes",
            displayName: "Example Biomes",
            version: "1.0",
            served: "gwsm",
          },
        ],
      }),
    },
  ];
  return Object.assign(
    {
      seed: "abc",
      tier: { difficultyName: "!LOC:Gold" },
      tierData: { econBase: 1 },
      galaxySize: "!LOC:Small",
      settings: settings(),
      devMode: false,
      brains: { aiByRace: {}, ai: "Queller", aiAlly: "Titans" },
      installedRaces: ["mla"],
      treasureStar: 3,
      playerCount: 2,
      playerRace: "mla",
      raceByFaction: { 0: "mla" },
      raceInfo: { mods: [], addonMods: [] },
      perPlayerTechCards: false,
      uniqueAiLoadouts: true,
      galaxy: { stars: () => stars },
    },
    overrides
  );
}

describe("raceRestrictions", () => {
  const restricted = { enemyAllowed: ["legion"], coopAiAllowed: ["mla"] };

  it("keeps the AI players' races only under Separate races", () => {
    assert.deepEqual(warRecord.raceRestrictions(restricted, true), restricted);
    assert.deepEqual(warRecord.raceRestrictions(restricted, false), {
      enemyAllowed: ["legion"],
    });
  });

  it("gives nothing for a war without a restriction", () => {
    assert.deepEqual(warRecord.raceRestrictions(undefined, true), {});
    assert.deepEqual(warRecord.raceRestrictions({}, true), {});
  });
});

describe("separateRaces", () => {
  it("needs the setting, per-player tech, and a faction other than Cluster", () => {
    assert.equal(warRecord.separateRaces(settings(), true), true);
    assert.equal(warRecord.separateRaces(settings(), false), false);
    assert.equal(
      warRecord.separateRaces(settings({ perPlayerRace: false }), true),
      false
    );
    assert.equal(
      warRecord.separateRaces(settings({ playerFaction: 4 }), true),
      false
    );
  });
});

describe("build", () => {
  it("records the war's settings", () => {
    const record = warRecord.build(war());
    // In save order: a reorder changes the saved JSON byte for byte.
    assert.deepEqual(Object.keys(record), [
      "version",
      "seed",
      "difficulty",
      "galaxySize",
      "factionScaling",
      "systemScaling",
      "simpleSystems",
      "largePlanets",
      "ai",
      "aiAlly",
      "aiCoop",
      "aiByRace",
      "aiMods",
      "techCardDeck",
      "staticTech",
      "treasurePlanetFixed",
      "treasureLoadoutDerived",
      "treasureStar",
      "coopPlayerScalingCount",
      "races",
      "uniqueAiLoadouts",
      "biomeMods",
      "sharedSystems",
    ]);
    assert.equal(record.treasurePlanetFixed, true);
    assert.equal(record.treasureLoadoutDerived, true);
    assert.equal(record.version, gwoVersion);
    assert.equal(record.seed, "abc");
    assert.equal(record.difficulty, "!LOC:Gold");
    assert.equal(record.treasureStar, 3);
    assert.equal(record.coopPlayerScalingCount, 2);
    // The stamp's map pack is one GW Server Mods serves, so the war depends
    // on it.
    assert.deepEqual(record.biomeMods, [
      {
        identifier: "com.example.biomes",
        displayName: "Example Biomes",
        version: "1.0",
      },
    ]);
    // MLA takes the war-wide brains, so it has no row.
    assert.deepEqual(record.aiByRace, {});
    assert.deepEqual(record.races, {
      player: "mla",
      byFaction: { 0: "mla" },
      unique: true,
      mods: [],
      addons: [],
      perPlayerRace: false,
    });
  });

  it("records whether Shared Systems was in use, and any Replicate stars", () => {
    const plain = warRecord.build(war({ replicateStars: [] }));
    assert.equal(plain.sharedSystems, false);
    assert.equal(Object.hasOwn(plain, "replicateStars"), false);

    const record = warRecord.build(
      war({ sharedSystems: true, replicateStars: [4, 9] })
    );
    assert.equal(record.sharedSystems, true);
    assert.deepEqual(record.replicateStars, [4, 9]);
    assert.deepEqual(Object.keys(record).slice(-2), [
      "sharedSystems",
      "replicateStars",
    ]);
  });

  // Only an AI under per-player tech draws a loadout.
  it("records Unique AI loadouts only alongside per-player tech", () => {
    assert.equal(warRecord.build(war()).uniqueAiLoadouts, false);
    assert.equal(
      warRecord.build(war({ perPlayerTechCards: true })).uniqueAiLoadouts,
      true
    );
    assert.equal(
      warRecord.build(
        war({ perPlayerTechCards: true, uniqueAiLoadouts: false })
      ).uniqueAiLoadouts,
      false
    );
  });

  // Cluster's player side is MLA-only. See races.md, "Cluster".
  it("records Separate races only under per-player tech, and never for Cluster", () => {
    assert.equal(
      warRecord.build(war({ perPlayerTechCards: true })).races.perPlayerRace,
      true
    );
    assert.equal(
      warRecord.build(
        war({
          perPlayerTechCards: true,
          settings: settings({ perPlayerRace: false }),
        })
      ).races.perPlayerRace,
      false
    );
    assert.equal(
      warRecord.build(
        war({
          perPlayerTechCards: true,
          settings: settings({ playerFaction: 4 }),
        })
      ).races.perPlayerRace,
      false
    );
  });

  it("records no race restriction for a war without one", () => {
    const races = warRecord.build(war()).races;

    assert.equal("enemyAllowed" in races, false);
    assert.equal("coopAiAllowed" in races, false);
    assert.equal(
      "enemyAllowed" in warRecord.build(war({ raceRestrictions: {} })).races,
      false
    );
  });

  it("records the races each restricted side may field", () => {
    const races = warRecord.build(
      war({
        perPlayerTechCards: true,
        raceRestrictions: { enemyAllowed: ["legion"], coopAiAllowed: ["mla"] },
      })
    ).races;

    assert.deepEqual(races.enemyAllowed, ["legion"]);
    assert.deepEqual(races.coopAiAllowed, ["mla"]);
    assert.deepEqual(races.byFaction, { 0: "mla" });
  });

  // Without Separate races every AI player fields the host's race.
  it("records the AI players' races only for a war with Separate races", () => {
    const restricted = { enemyAllowed: ["legion"], coopAiAllowed: ["mla"] };
    const sharedTech = warRecord.build(
      war({ raceRestrictions: restricted })
    ).races;
    const sharedRace = warRecord.build(
      war({
        perPlayerTechCards: true,
        settings: settings({ perPlayerRace: false }),
        raceRestrictions: restricted,
      })
    ).races;

    assert.equal("coopAiAllowed" in sharedTech, false);
    assert.equal("coopAiAllowed" in sharedRace, false);
    assert.deepEqual(sharedTech.enemyAllowed, ["legion"]);
    assert.deepEqual(sharedRace.enemyAllowed, ["legion"]);
  });

  it("records the co-op brain, which follows the opponent's until set", () => {
    assert.equal(warRecord.build(war()).aiCoop, "Queller");

    const record = warRecord.build(
      war({
        brains: {
          aiByRace: { legion: { enemy: "Titans", ally: "Titans" } },
          ai: "Titans",
          aiAlly: "Titans",
          aiCoop: "Queller",
        },
        installedRaces: ["mla", "legion"],
      })
    );
    assert.equal(record.aiCoop, "Queller");
    // A stored row without a co-op cell follows its own opponent.
    assert.deepEqual(record.aiByRace, {
      legion: { enemy: "Titans", ally: "Titans", coop: "Titans" },
    });
  });

  it("records Custom's values and a dev-mode war", () => {
    const record = warRecord.build(
      war({
        tier: { difficultyName: "!LOC:Custom", customDifficulty: true },
        devMode: true,
        perPlayerTechCards: true,
      })
    );
    const keys = Object.keys(record);
    assert.equal(
      keys.indexOf("customDifficulty"),
      keys.indexOf("difficulty") + 1
    );
    assert.equal(keys.indexOf("cheatsUsed"), keys.indexOf("largePlanets") + 1);
    assert.deepEqual(record.customDifficulty, { econBase: 1 });
    assert.equal(record.cheatsUsed, true);
    assert.equal(record.races.perPlayerRace, true);
  });
});
