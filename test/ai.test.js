"use strict";

// shared/ai.js, which derives the ai_path settings from model.game() and hands them
// to referee_ai_paths.js. That layer is covered on its own.

const { describe, it, beforeEach, afterEach } = require("node:test");
const assert = require("node:assert/strict");
const { loadCouiModule } = require("../scripts/lib/amd-loader.js");
const {
  buildGame,
  useModel,
  makeInventory,
} = require("../scripts/lib/ai-path-fixtures.js");

const gwoAI = loadCouiModule(
  "coui://ui/mods/com.pa.quitch.gwaioverhaul/shared/ai.js"
);
const gwoRng = loadCouiModule(
  "coui://ui/mods/com.pa.quitch.gwaioverhaul/shared/gwo_rng.js"
);
const gwoUnit = loadCouiModule(
  "coui://ui/mods/com.pa.quitch.gwaioverhaul/shared/units.js"
);

const installModel = useModel();

describe("aiInUse", () => {
  it("defaults to Titans when the star has no gwaio system data", () => {
    const fixture = buildGame({ aiInUse: undefined });
    installModel(fixture.game);
    assert.equal(gwoAI.aiInUse("enemy"), "Titans");
    assert.equal(gwoAI.aiInUse("subcommander"), "Titans");
  });

  it("uses gwaio.ai for both enemy and subcommander when no aiAlly override is set", () => {
    const fixture = buildGame({ aiInUse: "Queller" });
    installModel(fixture.game);
    assert.equal(gwoAI.aiInUse("enemy"), "Queller");
    assert.equal(gwoAI.aiInUse("subcommander"), "Queller");
  });

  it("uses gwaio.aiAlly for subcommander independent of the enemy's brain", () => {
    const fixture = buildGame({ aiInUse: "Titans", aiAllyInUse: "Queller" });
    installModel(fixture.game);
    assert.equal(gwoAI.aiInUse("enemy"), "Titans");
    assert.equal(gwoAI.aiInUse("subcommander"), "Queller");
  });

  it("uses gwaio.aiCoop for a co-op AI player", () => {
    const fixture = buildGame({
      aiInUse: "Titans",
      aiAllyInUse: "Penchant",
      aiCoopInUse: "Queller",
    });
    installModel(fixture.game);
    assert.equal(gwoAI.aiInUse("coop"), "Queller");
    assert.equal(gwoAI.aiInUse("enemy"), "Titans");
  });

  it("a war saved before the co-op brain runs its co-op AIs on the enemy's", () => {
    const fixture = buildGame({ aiInUse: "Penchant", aiAllyInUse: "Titans" });
    installModel(fixture.game);
    assert.equal(gwoAI.aiInUse("coop"), "Penchant");
  });
});

describe("getCoopAiPath", () => {
  it("scopes the co-op brain's tree", () => {
    const fixture = buildGame({
      aiInUse: "Titans",
      aiCoopInUse: "Queller",
      aiMods: [{ op: "load" }],
      smartSubcommanders: true,
    });
    installModel(fixture.game);
    assert.equal(
      gwoAI.getCoopAiPath(undefined, "coopai"),
      "/pa/ai_queller/q_uber/player_coopai/"
    );
    assert.equal(
      gwoAI.getAIPathSource("coop", undefined),
      "/pa/ai_queller/q_uber/"
    );
  });

  it("follows the enemy's brain in a war saved before the co-op brain", () => {
    const fixture = buildGame({ aiInUse: "Penchant" });
    installModel(fixture.game);
    assert.equal(
      gwoAI.getCoopAiPath(undefined, "coopai_1"),
      "/pa/ai_penchant/player_coopai_1/"
    );
  });
});

describe("getAIPathSource / getAIPathDestination", () => {
  it("getAIPathSource routes through aiInUse for the given type", () => {
    const fixture = buildGame({ aiInUse: "Penchant" });
    installModel(fixture.game);
    assert.equal(gwoAI.getAIPathSource("enemy"), "/pa/ai_penchant/");
  });

  // A co-op viewer's Sub Commanders read the tier its own Sub Commander
  // Tactics card picks, not the host's, in both directions.
  it("getAIPathSource reads Sub Commander Tactics from the inventory it is given", () => {
    const tactics = [{ id: "gwaio_upgrade_subcommander_tactics" }];
    const plainHost = buildGame({ aiInUse: "Queller" });
    installModel(plainHost.game);
    assert.equal(
      gwoAI.getAIPathSource("subcommander"),
      "/pa/ai_queller/q_bronze/"
    );
    assert.equal(
      gwoAI.getAIPathSource(
        "subcommander",
        undefined,
        makeInventory({ cardsList: tactics })
      ),
      "/pa/ai_queller/q_silver/"
    );

    const smartHost = buildGame({
      aiInUse: "Queller",
      smartSubcommanders: true,
    });
    installModel(smartHost.game);
    assert.equal(
      gwoAI.getAIPathSource("subcommander"),
      "/pa/ai_queller/q_silver/"
    );
    assert.equal(
      gwoAI.getAIPathSource("subcommander", undefined, makeInventory()),
      "/pa/ai_queller/q_bronze/"
    );
  });

  it("auto-scopes enemy destination to 'guardians' only for enemy+mirrorMode", () => {
    const fixture = buildGame({ aiInUse: "Titans", enemyType: "guardians" });
    installModel(fixture.game);
    assert.equal(
      gwoAI.getAIPathDestination("enemy"),
      "/pa/ai/player_guardians/"
    );
  });

  it("never auto-scopes subcommander destination to 'guardians', even under guardians", () => {
    const fixture = buildGame({
      aiInUse: "Titans",
      enemyType: "guardians",
      aiMods: [{ op: "load" }],
    });
    installModel(fixture.game);
    // guardians:true is derived and passed through to referee_ai_paths, which blocks
    // the dedicated subcommander branch regardless of aiMods - see
    // referee_ai_paths.test.js's "guardians blocks..." case.
    assert.equal(gwoAI.getAIPathDestination("subcommander"), "/pa/ai/");
  });

  it("passes an explicit scopeToken option through untouched", () => {
    const fixture = buildGame({ aiInUse: "Titans", aiMods: [{ op: "load" }] });
    installModel(fixture.game);
    assert.equal(
      gwoAI.getAIPathDestination("subcommander", { scopeToken: ".player0" }),
      "/pa/ai_subcommander/player_.player0/"
    );
  });

  it("derives aiMods/smartSubcommanders from the current inventory when not overridden", () => {
    const fixture = buildGame({
      aiInUse: "Titans",
      aiMods: [{ op: "load" }],
    });
    installModel(fixture.game);
    assert.equal(
      gwoAI.getAIPathDestination("subcommander"),
      "/pa/ai_subcommander/"
    );
  });
});

describe("getSubcommanderPathForViewer", () => {
  it("the host tag (.player) never gets a scoped path", () => {
    const fixture = buildGame({ aiInUse: "Titans", aiMods: [{ op: "load" }] });
    installModel(fixture.game);
    const inventory = makeInventory({ aiModsList: [{ op: "load" }] });
    assert.equal(
      gwoAI.getSubcommanderPathForViewer(inventory, ".player"),
      "/pa/ai_subcommander/"
    );
  });

  it("a non-host tag gets scoped by that raw tag", () => {
    const fixture = buildGame({ aiInUse: "Titans", aiMods: [{ op: "load" }] });
    installModel(fixture.game);
    const inventory = makeInventory({ aiModsList: [{ op: "load" }] });
    assert.equal(
      gwoAI.getSubcommanderPathForViewer(inventory, ".player0"),
      "/pa/ai_subcommander/player_.player0/"
    );
  });

  it("is guardians-unaware by construction, unlike getAIPathDestination('subcommander')", () => {
    const fixture = buildGame({
      aiInUse: "Titans",
      enemyType: "guardians",
      aiMods: [{ op: "load" }],
    });
    installModel(fixture.game);
    const inventory = makeInventory({ aiModsList: [{ op: "load" }] });
    assert.equal(
      gwoAI.getSubcommanderPathForViewer(inventory, ".player0"),
      "/pa/ai_subcommander/player_.player0/"
    );
  });

  it("derives smartSubcommanders from the given viewer's own inventory, not the current player's", () => {
    const fixture = buildGame({ aiInUse: "Queller" });
    installModel(fixture.game);
    const smartInventory = makeInventory({
      cardsList: [{ id: "gwaio_upgrade_subcommander_tactics" }],
    });
    const plainInventory = makeInventory({});

    assert.equal(
      gwoAI.getSubcommanderPathForViewer(smartInventory, ".player0"),
      "/pa/ai_queller/q_silver/player_.player0/"
    );
    assert.equal(
      gwoAI.getSubcommanderPathForViewer(plainInventory, ".player0"),
      "/pa/ai_queller/q_bronze/player_.player0/"
    );
  });
});

describe("builderAppendMods", () => {
  it("appends the builder to every named build, matching all lists", () => {
    assert.deepEqual(
      gwoAI.builderAppendMods("fabber", ["TML", "Wall"], "Commander"),
      [
        {
          type: "fabber",
          op: "append",
          toBuild: "TML",
          idToMod: "builders",
          value: "Commander",
          matchAll: true,
        },
        {
          type: "fabber",
          op: "append",
          toBuild: "Wall",
          idToMod: "builders",
          value: "Commander",
          matchAll: true,
        },
      ]
    );
  });

  it("returns nothing for no builds", () => {
    assert.deepEqual(gwoAI.builderAppendMods("factory", [], "UnitCannon"), []);
  });

  it("publishes the advanced structure list the fabber upgrades share", () => {
    assert.ok(gwoAI.advancedStructureBuilds.includes("NukeSilo"));
    assert.ok(gwoAI.advancedStructureBuilds.includes("UnitCannon"));
    assert.equal(
      new Set(gwoAI.advancedStructureBuilds).size,
      gwoAI.advancedStructureBuilds.length
    );
  });
});

describe("isCluster", () => {
  it("returns false for guardians even when faction is 4", () => {
    assert.equal(gwoAI.isCluster({ mirrorMode: true, faction: 4 }), false);
  });

  it("returns true for a scalar faction of 4", () => {
    assert.equal(gwoAI.isCluster({ faction: 4 }), true);
  });

  it("returns false for a scalar faction other than 4", () => {
    assert.equal(gwoAI.isCluster({ faction: 1 }), false);
  });

  it("supports the legacy array-shaped faction (pre-v5.44.0)", () => {
    assert.equal(gwoAI.isCluster({ faction: ["4"] }), true);
    assert.equal(gwoAI.isCluster({ faction: ["1"] }), false);
  });

  // A Cluster of a registered non-MLA race is an ordinary faction. A race id
  // the registry does not know reads as MLA, so such a record stays Cluster.
  it("requires an MLA race alongside faction 4", () => {
    const races = loadCouiModule(
      "coui://ui/mods/com.pa.quitch.gwaioverhaul/shared/races.js"
    );
    races.register({ id: "legion" });
    try {
      assert.equal(gwoAI.isCluster({ faction: 4, race: "legion" }), false);
      assert.equal(gwoAI.isCluster({ faction: ["4"], race: "legion" }), false);
      assert.equal(gwoAI.isCluster({ faction: 4, race: "mla" }), true);
      assert.equal(
        gwoAI.isCluster({ faction: 4, race: "not-registered" }),
        true
      );
    } finally {
      races.reset();
    }
  });
});

describe("aiEconRateWithFloor", () => {
  it("floors below the difficulty's econ base + econRatePerDist", () => {
    const fixture = buildGame({ difficultyName: "!LOC:Beginner" });
    installModel(fixture.game);
    // Beginner: econBase 0.35 + econRatePerDist 0.05 = 0.4 floor (floating-point
    // addition, so compare with a tolerance rather than strict equality).
    assert.ok(Math.abs(gwoAI.aiEconRateWithFloor(0.1) - 0.4) < 1e-9);
  });

  it("leaves a rate above the floor untouched", () => {
    const fixture = buildGame({ difficultyName: "!LOC:Beginner" });
    installModel(fixture.game);
    assert.equal(gwoAI.aiEconRateWithFloor(5), 5);
  });

  it("falls back to a floor of 1 for an unrecognized difficulty name", () => {
    const fixture = buildGame({ difficultyName: "!LOC:NotARealDifficulty" });
    installModel(fixture.game);
    assert.equal(gwoAI.aiEconRateWithFloor(0.1), 1);
  });

  // Custom is a real entry carrying no econ fields, so the lookup succeeds where
  // the case above fails. Without a field check that yields NaN, not a floor.
  it("falls back to a floor of 1 for the Custom tier, which has no econ fields", () => {
    const fixture = buildGame({ difficultyName: "!LOC:Custom" });
    installModel(fixture.game);
    assert.equal(gwoAI.aiEconRateWithFloor(0.1), 1);
  });

  it("leaves a rate above the Custom floor untouched rather than returning NaN", () => {
    const fixture = buildGame({ difficultyName: "!LOC:Custom" });
    installModel(fixture.game);
    assert.equal(gwoAI.aiEconRateWithFloor(5), 5);
  });

  it("floors a Custom war at the econ fields of its recorded snapshot", () => {
    const fixture = buildGame({
      difficultyName: "!LOC:Custom",
      customDifficulty: { econBase: 0.5, econRatePerDist: 0.25 },
    });
    installModel(fixture.game);
    assert.equal(gwoAI.aiEconRateWithFloor(0.1), 0.75);
  });

  it("floors as Beginner when the war recorded no difficulty", () => {
    const fixture = buildGame({});
    installModel(fixture.game);
    assert.ok(Math.abs(gwoAI.aiEconRateWithFloor(0.1) - 0.4) < 1e-9);
  });
});

describe("commanderCount", () => {
  const goldBosses = gwoAI.warTier({ difficulty: "!LOC:Gold" }).bossCommanders;

  it("derives a boss's count from the tier times the players generated for", () => {
    const fixture = buildGame({
      difficultyName: "!LOC:Gold",
      coopPlayerScalingCount: 2,
    });
    installModel(fixture.game);
    assert.equal(
      gwoAI.commanderCount({ boss: true, bossCommanders: 99 }),
      goldBosses * 2
    );
  });

  it("derives the Guardians' count the same way", () => {
    const fixture = buildGame({
      difficultyName: "!LOC:Gold",
      coopPlayerScalingCount: 3,
    });
    installModel(fixture.game);
    assert.equal(
      gwoAI.commanderCount({ boss: true, mirrorMode: true }),
      goldBosses * 3
    );
  });

  it("reads a Custom war's count from its snapshot", () => {
    const fixture = buildGame({
      difficultyName: "!LOC:Custom",
      customDifficulty: { bossCommanders: 4 },
      coopPlayerScalingCount: 2,
    });
    installModel(fixture.game);
    assert.equal(gwoAI.commanderCount({ boss: true }), 8);
  });

  it("keeps a boss's recorded count when the war resolves no tier", () => {
    const fixture = buildGame({
      difficultyName: "!LOC:Custom",
      coopPlayerScalingCount: 2,
    });
    installModel(fixture.game);
    assert.equal(gwoAI.commanderCount({ boss: true, bossCommanders: 3 }), 3);
  });

  it("keeps a boss's recorded count when the war has no player count", () => {
    const fixture = buildGame({ difficultyName: "!LOC:Gold" });
    installModel(fixture.game);
    assert.equal(gwoAI.commanderCount({ boss: true, bossCommanders: 3 }), 3);
  });

  it("reads a minion's or foe's recorded commanderCount", () => {
    const fixture = buildGame({
      difficultyName: "!LOC:Gold",
      coopPlayerScalingCount: 2,
    });
    installModel(fixture.game);
    assert.equal(gwoAI.commanderCount({ commanderCount: 2 }), 2);
  });

  it("falls back to the landing policy count of a legacy AI, then to 1", () => {
    const fixture = buildGame({ difficultyName: "!LOC:Gold" });
    installModel(fixture.game);
    assert.equal(gwoAI.commanderCount({ landing_policy: ["a", "b"] }), 2);
    assert.equal(gwoAI.commanderCount({}), 1);
  });
});

describe("bountyValue", () => {
  it("reads the tier's bounty value, not the one the war recorded", () => {
    const fixture = buildGame({ difficultyName: "!LOC:Gold" });
    installModel(fixture.game);
    const expected = gwoAI.warTier({ difficulty: "!LOC:Gold" }).bountyModeValue;
    assert.equal(gwoAI.bountyValue({ bountyModeValue: 99 }), expected);
  });

  it("keeps the recorded value when the war resolves no tier", () => {
    const fixture = buildGame({ difficultyName: "!LOC:Custom" });
    installModel(fixture.game);
    assert.equal(gwoAI.bountyValue({ bountyModeValue: 0.3 }), 0.3);
  });
});

describe("warTier", () => {
  it("resolves a named tier live from difficulty_levels.js", () => {
    const tier = gwoAI.warTier({ difficulty: "!LOC:Gold" });
    assert.equal(tier.difficultyName, "!LOC:Gold");
    assert.equal(typeof tier.bossCommanders, "number");
  });

  it("prefers a Custom war's recorded snapshot over any lookup", () => {
    const snapshot = { econBase: 2, econRatePerDist: 0.5 };
    assert.equal(
      gwoAI.warTier({ difficulty: "!LOC:Custom", customDifficulty: snapshot }),
      snapshot
    );
  });

  it("resolves nothing for a Custom war saved without a snapshot", () => {
    assert.equal(gwoAI.warTier({ difficulty: "!LOC:Custom" }), undefined);
  });

  it("resolves nothing for a tier name that no longer ships", () => {
    assert.equal(gwoAI.warTier({ difficulty: "!LOC:Retired" }), undefined);
  });

  it("resolves nothing without settings", () => {
    assert.equal(gwoAI.warTier(undefined), undefined);
  });
});

describe("quellerCompatibleMinions", () => {
  it("filters minions with a top-level personality.works_with_queller flag", () => {
    const minions = [
      { personality: { works_with_queller: true } },
      { personality: { works_with_queller: false } },
    ];
    assert.deepEqual(gwoAI.quellerCompatibleMinions(minions), [minions[0]]);
  });

  it("filters minions with an ai.personality.works_with_queller flag", () => {
    const minions = [
      { ai: { personality: { works_with_queller: true } } },
      { ai: { personality: { works_with_queller: false } } },
    ];
    assert.deepEqual(gwoAI.quellerCompatibleMinions(minions), [minions[0]]);
  });
});

describe("penchantTags", () => {
  it("returns the tags a recorded penchant name stands for, as a copy", () => {
    const tags = gwoAI.penchantTags("!LOC:Platoon");
    assert.deepEqual(tags, ["Platoon", "PenchantPlatoon"]);
    tags.push("marker");
    assert.deepEqual(gwoAI.penchantTags("!LOC:Platoon"), [
      "Platoon",
      "PenchantPlatoon",
    ]);
  });

  it("returns nothing for the Vanilla entry, no name, or a name no longer shipped", () => {
    assert.deepEqual(gwoAI.penchantTags(""), []);
    assert.deepEqual(gwoAI.penchantTags(undefined), []);
    assert.deepEqual(gwoAI.penchantTags("!LOC:Retired"), []);
  });
});

describe("penchants", () => {
  it("returns the same penchant for the same seed", () => {
    assert.deepEqual(
      gwoAI.penchants(gwoRng.create("penchant-seed")),
      gwoAI.penchants(gwoRng.create("penchant-seed"))
    );
  });

  it("varies across seeds", () => {
    const names = new Set();
    for (let i = 0; i < 40; i++) {
      names.add(gwoAI.penchants(gwoRng.create("penchant-" + i)).penchantName);
    }
    assert.ok(names.size > 1);
  });

  // gwc_minion.js and shared/cards_deal_helpers.js deal during play, outside the
  // seeded war-creation path, and pass no rng.
  it("still works with no rng", () => {
    const result = gwoAI.penchants();
    assert.ok(Array.isArray(result.penchants));
    assert.equal(typeof result.penchantName, "string");
  });

  const drawn = (race) => {
    const names = new Set();
    for (let i = 0; i < 200; i++) {
      names.add(
        gwoAI.penchants(gwoRng.create("penchant-" + i), race).penchantName
      );
    }
    return names;
  };

  // A seeded war keeps its MLA picks: MLA's pool is the whole table, in order.
  it("draws an MLA AI's penchant from the whole table, as with no race", () => {
    for (let i = 0; i < 40; i++) {
      const seed = "penchant-" + i;
      const before = gwoAI.penchants(gwoRng.create(seed));
      for (const race of ["mla", "MLA"]) {
        assert.deepEqual(
          gwoAI.penchants(gwoRng.create(seed), race),
          before,
          seed
        );
      }
    }
    assert.equal(drawn("mla").size, 14);
  });

  describe("for a race", () => {
    const races = loadCouiModule(
      "coui://ui/mods/com.pa.quitch.gwaioverhaul/shared/races.js"
    );

    beforeEach(() => {
      races.register({ id: "legion" });
      races.register({ id: "bugs" });
      races.register({ id: "exiles" });
      races.register({ id: "rival" });
    });

    afterEach(() => {
      races.reset();
    });

    it("draws every flavour for Legion, whatever the id's case", () => {
      assert.deepEqual(drawn("Legion"), drawn("mla"));
    });

    it("draws every flavour but Minelayer for Bugs", () => {
      const all = drawn("mla");
      assert.deepEqual(
        [...drawn("bugs")].sort(),
        [...all].filter((name) => name !== "!LOC:Minelayer").sort()
      );
    });

    it("draws every flavour but Artillery, Boomer, Minelayer, and Tactical for Exiles", () => {
      const left = [
        "!LOC:Artillery",
        "!LOC:Boomer",
        "!LOC:Minelayer",
        "!LOC:Tactical",
      ];
      assert.deepEqual(
        [...drawn("exiles")].sort(),
        [...drawn("mla")].filter((name) => !left.includes(name)).sort()
      );
    });

    it("draws only the flavours that play any race for a race Penchant AI has no build orders for", () => {
      assert.deepEqual([...drawn("rival")].sort(), ["", "!LOC:Platoon"]);
    });

    // A seeded draw picks by position, so a race's pool must keep its order.
    it("offers each race its flavours in table order", () => {
      const pool = (race) => {
        let offered = [];
        gwoAI.penchants(
          {
            pick: (list) => {
              offered = list;
              return list[0];
            },
          },
          race
        );
        return offered.map((penchant) => penchant.name);
      };
      const all = [
        "",
        "!LOC:Artillery",
        "!LOC:Fortress",
        "!LOC:All-terrain",
        "!LOC:Assault",
        "!LOC:Boomer",
        "!LOC:Heavy",
        "!LOC:Infernodier",
        "!LOC:Raider",
        "!LOC:Sniper",
        "!LOC:Nuker",
        "!LOC:Tactical",
        "!LOC:Platoon",
        "!LOC:Minelayer",
      ];
      const without = (left) => all.filter((name) => !left.includes(name));

      assert.deepEqual(pool(undefined), all);
      assert.deepEqual(pool("mla"), all);
      assert.deepEqual(pool("legion"), all);
      assert.deepEqual(pool("bugs"), without(["!LOC:Minelayer"]));
      assert.deepEqual(
        pool("exiles"),
        without([
          "!LOC:Artillery",
          "!LOC:Boomer",
          "!LOC:Minelayer",
          "!LOC:Tactical",
        ])
      );
      assert.deepEqual(pool("rival"), ["", "!LOC:Platoon"]);
    });
  });
});

describe("aiInUse with a race", () => {
  const races = loadCouiModule(
    "coui://ui/mods/com.pa.quitch.gwaioverhaul/shared/races.js"
  );
  const { FIXTURE_RACE } = require("../scripts/lib/race-fixture.js");

  it("keeps the war's brain for a race it supports and falls back to Titans otherwise", () => {
    races.register(FIXTURE_RACE);
    races.register({ id: "legion" });
    try {
      const fixture = buildGame({
        aiInUse: "Penchant",
        aiAllyInUse: "Queller",
      });
      installModel(fixture.game);

      assert.equal(gwoAI.aiInUse("enemy", "mla"), "Penchant");
      assert.equal(gwoAI.aiInUse("enemy", "fixture"), "Titans");
      assert.equal(gwoAI.aiInUse("subcommander", "legion"), "Queller");
      assert.equal(gwoAI.aiInUse("subcommander", "fixture"), "Titans");
      assert.equal(gwoAI.getAIPathSource("enemy", "fixture"), "/pa/ai/");
      assert.equal(
        gwoAI.getAIPathDestination("enemy", { race: "fixture" }),
        "/pa/ai_race_fixture/"
      );
      assert.equal(
        gwoAI.getAIPathDestination("subcommander", { race: "legion" }),
        "/pa/ai_queller_race_legion/q_bronze/"
      );
      assert.equal(
        gwoAI.getSubcommanderPathForViewer(
          makeInventory({ aiModsList: [{ op: "load" }] }),
          ".player0",
          "fixture"
        ),
        "/pa/ai_subcommander_race_fixture/player_.player0/"
      );
    } finally {
      races.reset();
    }
  });

  it("answers from the war's aiByRace row for the race and side", () => {
    races.register(FIXTURE_RACE);
    races.register({ id: "legion" });
    try {
      const fixture = buildGame({
        aiInUse: "Penchant",
        aiAllyInUse: "Penchant",
        aiByRace: {
          legion: { enemy: "Queller", ally: "Titans" },
          fixture: { enemy: "Queller", ally: "Penchant" },
        },
      });
      installModel(fixture.game);

      assert.equal(gwoAI.aiInUse("enemy", "legion"), "Queller");
      assert.equal(gwoAI.aiInUse("subcommander", "legion"), "Titans");
      // A recorded cell the race cannot run still coerces to Titans.
      assert.equal(gwoAI.aiInUse("enemy", "fixture"), "Titans");
      assert.equal(gwoAI.aiInUse("subcommander", "fixture"), "Titans");
      // MLA reads the war-wide strings, never the table.
      assert.equal(gwoAI.aiInUse("enemy", "mla"), "Penchant");
      assert.equal(gwoAI.aiInUse("enemy"), "Penchant");
      // The row routes the whole path family, not just the name.
      assert.equal(
        gwoAI.getAIPathDestination("enemy", { race: "legion" }),
        "/pa/ai_queller_race_legion/q_uber/"
      );
      assert.equal(
        gwoAI.getAIPathSource("enemy", "legion"),
        "/pa/ai_queller/q_uber/"
      );
    } finally {
      races.reset();
    }
  });

  it("answers a co-op AI player from the race's co-op cell, or its opponent's", () => {
    races.register({ id: "legion" });
    races.register(FIXTURE_RACE);
    try {
      const fixture = buildGame({
        aiInUse: "Titans",
        aiCoopInUse: "Penchant",
        aiByRace: {
          legion: { enemy: "Titans", ally: "Titans", coop: "Queller" },
          fixture: { enemy: "Titans", ally: "Titans" },
        },
      });
      installModel(fixture.game);

      assert.equal(gwoAI.aiInUse("coop", "legion"), "Queller");
      assert.equal(gwoAI.aiInUse("coop", "fixture"), "Titans");
      assert.equal(gwoAI.aiInUse("coop", "mla"), "Penchant");
      assert.equal(
        gwoAI.getCoopAiPath("legion", "coopai"),
        "/pa/ai_queller_race_legion/q_uber/player_coopai/"
      );
    } finally {
      races.reset();
    }
  });

  it("falls back to the war-wide strings for a race with no row", () => {
    races.register({ id: "legion" });
    try {
      const fixture = buildGame({
        aiInUse: "Queller",
        aiAllyInUse: "Titans",
        aiByRace: {},
      });
      installModel(fixture.game);

      assert.equal(gwoAI.aiInUse("enemy", "legion"), "Queller");
      assert.equal(gwoAI.aiInUse("subcommander", "legion"), "Titans");
    } finally {
      races.reset();
    }
  });

  it("reads a race off an AI, a live inventory and a serialised record", () => {
    races.register(FIXTURE_RACE);
    try {
      assert.equal(gwoAI.raceOf({ race: "fixture" }), "fixture");
      assert.equal(
        gwoAI.raceOf(
          makeInventory({ tags: { "global:playerRace": "fixture" } })
        ),
        "fixture"
      );
      assert.equal(
        gwoAI.raceOf({ tags: { global: { playerRace: "Fixture" } } }),
        "fixture"
      );
      assert.equal(gwoAI.raceOf({ tags: {} }), "mla");
    } finally {
      races.reset();
    }
  });
});

// gwc_minion.js's rule for an army that can fight, which co-op AI players'
// loadouts and first deals are held to. See coop.md, "AI players' tech".
describe("armyGap", () => {
  const COMMANDER = "/pa/units/commanders/imperial_able/imperial_able.json";

  it("finds nothing lacking in an army with an extractor, a basic land factory, and a unit", () => {
    for (const unit of [
      gwoUnit.dox,
      "/pa/units/land/other_mod/other_mod.json",
    ]) {
      assert.equal(
        gwoAI.armyGap([
          COMMANDER,
          gwoUnit.botFactory,
          gwoUnit.metalExtractor,
          unit,
        ]),
        undefined,
        unit
      );
    }
  });

  it("names the land factory an army lacks when it can build only fabricators", () => {
    const start = [
      COMMANDER,
      gwoUnit.metalExtractor,
      gwoUnit.botFactory,
      gwoUnit.botFabber,
      gwoUnit.laserDefenseTower,
      gwoUnit.navalFactory,
      gwoUnit.narwhal,
      gwoUnit.orbitalLauncher,
      gwoUnit.avenger,
    ];
    assert.ok(start.every(Boolean));
    assert.equal(gwoAI.armyGap(start), "landFactory");
    assert.equal(gwoAI.armyGap(start.concat(gwoUnit.ant)), undefined);
  });

  it("names the land factory an army lacks", () => {
    assert.equal(
      gwoAI.armyGap([COMMANDER, gwoUnit.navalFactory, gwoUnit.metalExtractor]),
      "landFactory"
    );
  });

  // Tourist Commander lacks both, and no card grants an extractor.
  it("names a missing extractor first", () => {
    assert.equal(gwoAI.armyGap([COMMANDER]), "extractor");
    assert.equal(
      gwoAI.armyGap([COMMANDER, gwoUnit.vehicleFactory]),
      "extractor"
    );
  });

  it("takes the advanced extractor or the Jig as an extractor", () => {
    for (const extractor of [gwoUnit.metalExtractorAdvanced, gwoUnit.jig]) {
      assert.equal(
        gwoAI.armyGap([gwoUnit.airFactory, gwoUnit.hummingbird, extractor]),
        undefined,
        extractor
      );
    }
  });
});

describe("armyGapClosable", () => {
  const landFactories = [
    gwoUnit.airFactory,
    gwoUnit.botFactory,
    gwoUnit.vehicleFactory,
  ];

  it("closes a land factory gap with a card, unless a dull strips every basic land factory", () => {
    assert.equal(gwoAI.armyGapClosable("landFactory", undefined), true);
    assert.equal(
      gwoAI.armyGapClosable("landFactory", landFactories.slice(1)),
      true
    );
    assert.equal(gwoAI.armyGapClosable("landFactory", landFactories), false);
  });

  it("never closes an extractor gap", () => {
    assert.equal(gwoAI.armyGapClosable("extractor", []), false);
  });

  // A factory card whose own factory a dull strips cannot close the gap,
  // though another card's could.
  it("judges one card by the land factories it grants", () => {
    const stripped = [gwoUnit.botFactory];
    assert.equal(
      gwoAI.armyGapClosable("landFactory", stripped, [
        gwoUnit.botFactory,
        gwoUnit.dox,
      ]),
      false
    );
    assert.equal(
      gwoAI.armyGapClosable("landFactory", stripped, [gwoUnit.airFactory]),
      true
    );
    assert.equal(
      gwoAI.armyGapClosable("landFactory", [], [gwoUnit.dox]),
      false
    );
  });
});
