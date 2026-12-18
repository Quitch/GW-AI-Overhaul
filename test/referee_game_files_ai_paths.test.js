"use strict";

// Unit tests for every helper gw_play/referee_game_file_paths.js returns, the
// measured half of the game-files referee: unit maps, the player's and co-op
// AIs' files, spec reads, and the race trees' stock builds. The referee file
// itself depends on the unshipped shared/gw_common and cannot load here, so
// this loads the extracted module.

const { describe, it } = require("node:test");
const assert = require("node:assert/strict");
const { loadCouiModule } = require("../scripts/lib/amd-loader.js");
const { createGlobalStubs } = require("../scripts/lib/global-stubs.js");
const {
  installFakeJQuery,
  makeDeferred,
  rejected: jqRejected,
  resolved: jqResolved,
} = require("../scripts/lib/fake-jquery.js");
const {
  buildGame,
  SCENARIO_AXES,
  useModel,
} = require("../scripts/lib/ai-path-fixtures.js");

const refereeGameFiles = loadCouiModule(
  "coui://ui/mods/com.pa.quitch.gwaioverhaul/gw_play/referee_game_file_paths.js"
);
const gwoAI = loadCouiModule(
  "coui://ui/mods/com.pa.quitch.gwaioverhaul/shared/ai.js"
);
const gwoSpecs = loadCouiModule(
  "coui://ui/mods/com.pa.quitch.gwaioverhaul/gw_play/specs.js"
);
const specCache = loadCouiModule(
  "coui://ui/mods/com.pa.quitch.gwaioverhaul/gw_play/spec_cache.js"
);

const installModel = useModel();

const isClusterTrue = () => true;
const isClusterFalse = () => false;

describe("armyInventory", () => {
  const loadoutFor = (faction, buffs, isCluster) => [
    { faction, buffs, isCluster },
  ];
  const factionIndex = (army) => army.faction;

  it("derives the inventory from a recorded typeOfBuffs", () => {
    assert.deepEqual(
      refereeGameFiles.armyInventory(
        { faction: 2, typeOfBuffs: [0, 6], inventory: ["baked"] },
        loadoutFor,
        factionIndex,
        isClusterFalse
      ),
      [{ faction: 2, buffs: [0, 6], isCluster: false }]
    );
  });

  it("passes the cluster test's answer through", () => {
    assert.deepEqual(
      refereeGameFiles.armyInventory(
        { faction: 4, typeOfBuffs: [] },
        loadoutFor,
        factionIndex,
        isClusterTrue
      ),
      [{ faction: 4, buffs: [], isCluster: true }]
    );
  });

  it("passes the army's race through, for a race with tech of its own", () => {
    const raced = (faction, buffs, isCluster, race) => [race];

    assert.deepEqual(
      refereeGameFiles.armyInventory(
        { faction: 0, typeOfBuffs: [2] },
        raced,
        factionIndex,
        isClusterFalse,
        "replicate"
      ),
      ["replicate"]
    );
  });

  it("uses the baked inventory of a war saved without typeOfBuffs", () => {
    assert.deepEqual(
      refereeGameFiles.armyInventory(
        { faction: 1, inventory: ["baked"] },
        loadoutFor,
        factionIndex,
        isClusterFalse
      ),
      ["baked"]
    );
  });

  it("carries nothing for an army with neither", () => {
    assert.deepEqual(
      refereeGameFiles.armyInventory(
        { faction: 1 },
        loadoutFor,
        factionIndex,
        isClusterFalse
      ),
      []
    );
  });
});

describe("getAIUnitMapPath", () => {
  it("Queller source is under q_uber/, with and without _x1", () => {
    assert.equal(
      refereeGameFiles.getAIUnitMapPath(false, "Queller"),
      "/pa/ai_queller/q_uber/unit_maps/ai_unit_map.json"
    );
    assert.equal(
      refereeGameFiles.getAIUnitMapPath(true, "Queller"),
      "/pa/ai_queller/q_uber/unit_maps/ai_unit_map_x1.json"
    );
  });

  it("Penchant source is under /pa/ai_penchant/", () => {
    assert.equal(
      refereeGameFiles.getAIUnitMapPath(false, "Penchant"),
      "/pa/ai_penchant/unit_maps/ai_unit_map.json"
    );
  });

  it("Titans (default) source is under /pa/ai/", () => {
    assert.equal(
      refereeGameFiles.getAIUnitMapPath(false, "Titans"),
      "/pa/ai/unit_maps/ai_unit_map.json"
    );
  });

  it("x1=false never produces an _x1.json path", () => {
    for (const aiInUse of SCENARIO_AXES.AI_BRAINS) {
      assert.ok(
        !refereeGameFiles.getAIUnitMapPath(false, aiInUse).includes("_x1")
      );
    }
  });
});

describe("getAIUnitMapDestinationPath", () => {
  it("appends unit_maps/ai_unit_map.json to the given aiPath", () => {
    assert.equal(
      refereeGameFiles.getAIUnitMapDestinationPath(
        false,
        "/pa/ai_subcommander/"
      ),
      "/pa/ai_subcommander/unit_maps/ai_unit_map.json"
    );
  });

  it("appends the _x1 suffix when titans is true", () => {
    assert.equal(
      refereeGameFiles.getAIUnitMapDestinationPath(
        true,
        "/pa/ai_subcommander/"
      ),
      "/pa/ai_subcommander/unit_maps/ai_unit_map_x1.json"
    );
  });
});

describe("clusterArmyIndex", () => {
  it("returns -1 for guardians, even if faction is also 4", () => {
    const ai = { mirrorMode: true, faction: 4 };
    assert.equal(refereeGameFiles.clusterArmyIndex(ai, isClusterTrue), -1);
  });

  it("returns 0 when the primary AI's own faction is Cluster", () => {
    const ai = { faction: 4 };
    assert.equal(refereeGameFiles.clusterArmyIndex(ai, gwoAI.isCluster), 0);
  });

  // A war saved before v5.44.0 stores faction as ["4"]. clusterArmyIndex must
  // read it through gwoAI.isCluster, which understands both forms, or the unit
  // map and the build orders land in different trees.
  it("returns 0 for a pre-v5.44.0 war whose faction is the legacy array", () => {
    const ai = { faction: ["4"] };
    assert.equal(refereeGameFiles.clusterArmyIndex(ai, gwoAI.isCluster), 0);
  });

  it("returns index+1 for a specific FFA foe that is Cluster (not first/last)", () => {
    const ai = {
      faction: 1,
      foes: [{ faction: 1 }, { faction: 4 }, { faction: 1 }],
    };
    const isCluster = (foe) => foe.faction === 4;
    assert.equal(refereeGameFiles.clusterArmyIndex(ai, isCluster), 2);
  });

  it("returns -1 when nothing is Cluster", () => {
    const ai = { faction: 1, foes: [{ faction: 1 }, { faction: 1 }] };
    assert.equal(refereeGameFiles.clusterArmyIndex(ai, isClusterFalse), -1);
  });
});

describe("resolveAiUnitMapPaths", () => {
  const normalPaths = {
    unitMapPath: "/normal/",
    unitMapTitansPath: "/normal-x1/",
  };
  const clusterPaths = {
    unitMapPath: "/cluster/",
    unitMapTitansPath: "/cluster-x1/",
  };

  it("returns the cluster path pair when clusterArmyIndex matches currentCount", () => {
    const ai = { faction: 4 };
    const resolved = refereeGameFiles.resolveAiUnitMapPaths(
      ai,
      0,
      normalPaths,
      clusterPaths,
      gwoAI.isCluster
    );
    assert.deepEqual(resolved, clusterPaths);
  });

  // Unit-map routing and gwoAI.isCluster - which is what setAIPath routes the
  // build orders on - must agree for every faction form a saved war can hold,
  // or the unit map and the build orders land in different trees.
  for (const faction of [4, ["4"], 1]) {
    it(`agrees with gwoAI.isCluster for faction ${JSON.stringify(faction)}`, () => {
      const ai = { faction: faction, foes: [{ faction: 1 }] };
      const resolved = refereeGameFiles.resolveAiUnitMapPaths(
        ai,
        0,
        normalPaths,
        clusterPaths,
        gwoAI.isCluster
      );
      assert.equal(resolved === clusterPaths, gwoAI.isCluster(ai));
    });
  }

  it("returns the normal path pair when clusterArmyIndex does not match currentCount", () => {
    const ai = { faction: 1 };
    const resolved = refereeGameFiles.resolveAiUnitMapPaths(
      ai,
      0,
      normalPaths,
      clusterPaths,
      isClusterFalse
    );
    assert.deepEqual(resolved, normalPaths);
  });
});

describe("buildPlayerFiles", () => {
  it("Cluster player writes ai_unit_map under /pa/ai_cluster/", () => {
    const fixture = buildGame({
      aiInUse: "Titans",
      subcommanderType: "cluster",
    });
    installModel(fixture.game);

    const files = refereeGameFiles.buildPlayerFiles(
      {
        playerAIUnitMap: { unit_map: {} },
        playerX1AIUnitMap: { unit_map: {} },
        playerSpecFiles: {},
        inventory: fixture.inventory,
      },
      gwoAI,
      gwoSpecs
    );

    assert.ok("/pa/ai_cluster/unit_maps/ai_unit_map.json.player" in files);
    assert.ok("/pa/ai_cluster/unit_maps/ai_unit_map_x1.json.player" in files);
  });

  it("non-Cluster player on Titans writes the x1 unit map under that same path", () => {
    const fixture = buildGame({
      aiInUse: "Titans",
      subcommanderType: "notCluster",
      aiMods: [{ op: "load" }],
    });
    installModel(fixture.game);

    const files = refereeGameFiles.buildPlayerFiles(
      {
        playerAIUnitMap: { unit_map: {} },
        playerX1AIUnitMap: { unit_map: {} },
        playerSpecFiles: {},
        inventory: fixture.inventory,
      },
      gwoAI,
      gwoSpecs
    );

    const expectedPath = gwoAI.getAIPathDestination("subcommander");
    assert.ok(expectedPath + "unit_maps/ai_unit_map.json.player" in files);
    assert.ok(expectedPath + "unit_maps/ai_unit_map_x1.json.player" in files);
  });
});

describe("coopAiMapFiles", () => {
  // Stands in for GW.specs.genAIUnitMap, which tags every spec path.
  const genAIUnitMap = (map, tag) => ({ from: map, tag });

  it("writes each AI's tagged maps into its own tree's unit_maps/", () => {
    const maps = {
      "/pa/ai/player_coopai_1/": { classic: "q1", x1: "q1x" },
      "/pa/ai_penchant/player_coopai_2/": { classic: "p", x1: "px" },
    };
    const files = refereeGameFiles.coopAiMapFiles(
      [
        { path: "/pa/ai/player_coopai_1/", tag: ".player1" },
        { path: "/pa/ai_penchant/player_coopai_2/", tag: ".player2" },
      ],
      (coopAi) => maps[coopAi.path],
      genAIUnitMap
    );

    assert.deepEqual(files, {
      "/pa/ai/player_coopai_1/unit_maps/ai_unit_map.json.player1": {
        from: "q1",
        tag: ".player1",
      },
      "/pa/ai/player_coopai_1/unit_maps/ai_unit_map_x1.json.player1": {
        from: "q1x",
        tag: ".player1",
      },
      "/pa/ai_penchant/player_coopai_2/unit_maps/ai_unit_map.json.player2": {
        from: "p",
        tag: ".player2",
      },
      "/pa/ai_penchant/player_coopai_2/unit_maps/ai_unit_map_x1.json.player2": {
        from: "px",
        tag: ".player2",
      },
    });
  });

  it("writes one pair for AIs sharing a tree and a tag", () => {
    const shared = { path: "/pa/ai/player_coopai/", tag: ".player" };
    const files = refereeGameFiles.coopAiMapFiles(
      [shared, Object.assign({}, shared)],
      () => ({ classic: "c", x1: "x" }),
      genAIUnitMap
    );
    assert.deepEqual(Object.keys(files).sort(), [
      "/pa/ai/player_coopai/unit_maps/ai_unit_map.json.player",
      "/pa/ai/player_coopai/unit_maps/ai_unit_map_x1.json.player",
    ]);
  });

  it("writes nothing without AI players", () => {
    assert.deepEqual(
      refereeGameFiles.coopAiMapFiles([], () => undefined, genAIUnitMap),
      {}
    );
  });
});

describe("specPlan", () => {
  const fieldedRemoved = [];
  const unitCells = {
    heldCommanderUnits: (held) => held.filter((unit) => unit.includes("cdr")),
  };
  const gwoRaces = {
    ownedPaths: (race, paths) =>
      paths.filter((unit) => !unit.startsWith("foreign")),
    fieldedFor: (race, held, cells, removed) => {
      fieldedRemoved.push(removed);
      if (!cells) {
        return held;
      }
      return race === "mla"
        ? held.concat("addon")
        : held.map((unit) => "race:" + unit);
    },
    commanderModsFor: (race, commander) => [race + " retags " + commander],
    unitRetagMods: (race, unit) => [race + " keeps " + unit],
  };
  const plan = (overrides) =>
    refereeGameFiles.specPlan(
      Object.assign(
        {
          units: ["bot.json", "colonel_cdr.json"],
          cells: undefined,
          race: "mla",
          isMla: true,
          commanders: ["ai_cdr.json"],
          unitCells,
          gwoRaces,
        },
        overrides
      )
    );

  it("keeps everything held while no cells are built", () => {
    assert.deepEqual(plan(), {
      specs: ["bot.json", "colonel_cdr.json"],
      retagMods: ["mla retags ai_cdr.json"],
    });
  });

  it("gives an MLA player the add-on units of its cells", () => {
    assert.deepEqual(plan({ cells: {} }).specs, [
      "bot.json",
      "colonel_cdr.json",
      "addon",
    ]);
  });

  // The Colonel stays vanilla, so the race is taught to build it.
  it("gives a race player its race's units and retags a kept vanilla commander unit", () => {
    const result = plan({ cells: {}, race: "legion", isMla: false });
    assert.deepEqual(result.specs, ["race:bot.json", "race:colonel_cdr.json"]);
    assert.deepEqual(result.retagMods, [
      "legion retags ai_cdr.json",
      "legion keeps colonel_cdr.json",
    ]);
  });

  // See races.md, "Capability cells": a removal holds through translation.
  it("passes the removed units on, and none when it is given none", () => {
    fieldedRemoved.length = 0;
    plan({ removed: ["tank.json"], cells: {} });
    plan({ cells: {} });
    assert.deepEqual(fieldedRemoved, [["tank.json"], []]);
  });

  it("drops another race's units from the inventory but keeps every extra spec", () => {
    const result = plan({
      units: ["bot.json", "foreign_bot.json"],
      extra: ["foreign_cdr.json"],
      cells: {},
      race: "legion",
      isMla: false,
    });
    assert.deepEqual(result.specs, ["race:bot.json", "race:foreign_cdr.json"]);
    assert.deepEqual(result.retagMods, [
      "legion retags ai_cdr.json",
      "legion keeps foreign_cdr.json",
    ]);
  });
});

describe("buildCoopAiFiles", () => {
  it("adds the AI's Sub Commanders' tagged maps and mods its files on its tag", () => {
    const modded = [];
    const files = refereeGameFiles.buildCoopAiFiles({
      tag: ".player2",
      specFiles: { "/pa/units/bot.json.player2": { spec: 1 } },
      subcommanderPath: "/pa/ai/player2/",
      maps: { classic: "c", x1: "x" },
      genAIUnitMap: (map, tag) => ({ from: map, tag }),
      mods: ["own"],
      extraMods: ["retag"],
      gwoSpecs: {
        mod: (target, mods, tag) =>
          modded.push([Object.keys(target), mods, tag]),
      },
    });

    assert.deepEqual(files, {
      "/pa/units/bot.json.player2": { spec: 1 },
      "/pa/ai/player2/unit_maps/ai_unit_map.json.player2": {
        from: "c",
        tag: ".player2",
      },
      "/pa/ai/player2/unit_maps/ai_unit_map_x1.json.player2": {
        from: "x",
        tag: ".player2",
      },
    });
    assert.deepEqual(modded, [
      [Object.keys(files), ["own"], ".player2"],
      [Object.keys(files), ["retag"], ".player2"],
    ]);
  });

  it("runs the retag alone when the AI holds no other mods", () => {
    const modded = [];
    refereeGameFiles.buildCoopAiFiles({
      tag: ".player1",
      specFiles: {},
      subcommanderPath: "/pa/ai/player1/",
      maps: { classic: "c", x1: "x" },
      genAIUnitMap: (map) => map,
      extraMods: ["retag"],
      gwoSpecs: { mod: (target, mods) => modded.push(mods) },
    });
    assert.deepEqual(modded, [["retag"]]);
  });

  it("mods nothing when the AI holds no mods", () => {
    let called = false;
    refereeGameFiles.buildCoopAiFiles({
      tag: ".player1",
      specFiles: {},
      subcommanderPath: "/pa/ai/player1/",
      maps: { classic: "c", x1: "x" },
      genAIUnitMap: (map) => map,
      gwoSpecs: {
        mod: () => {
          called = true;
        },
      },
    });
    assert.equal(called, false);
  });
});

describe("specFetch", () => {
  // Drives specFetch with a fake $.ajax that invokes success/error synchronously, so we
  // can pin its parse-on-success, parse-fallback, and reject-on-error behaviour without
  // a real network/game runtime.
  function withAjax(handler, run) {
    const stubs = createGlobalStubs();
    stubs.setGlobal("$", { ajax: handler });
    return Promise.resolve().then(run).finally(stubs.restoreGlobals);
  }

  it("parses a JSON response body and resolves the object", () => {
    return withAjax(
      (opts) => opts.success('{ "a": 1 }'),
      () =>
        refereeGameFiles.specFetch("/pa/units/x.json").then((data) => {
          assert.deepEqual(data, { a: 1 });
        })
    );
  });

  it("resolves the raw body when it is not valid JSON (mirrors base behaviour)", () => {
    return withAjax(
      (opts) => opts.success("not json"),
      () =>
        refereeGameFiles.specFetch("/pa/units/x.json").then((data) => {
          assert.equal(data, "not json");
        })
    );
  });

  it("prefixes the request url with coui:/ and rejects on an ajax error", () => {
    let requestedUrl;
    return withAjax(
      (opts) => {
        requestedUrl = opts.url;
        opts.error({}, "error", "boom");
      },
      () =>
        refereeGameFiles.specFetch("/pa/units/x.json").then(
          () => assert.fail("expected specFetch to reject"),
          (err) => {
            assert.equal(err, "boom");
            // "coui:/" + a leading-slash spec path yields a coui:// url.
            assert.equal(requestedUrl, "coui://pa/units/x.json");
          }
        )
    );
  });

  describe("the Ward's anti-nuke targets", () => {
    const WARD = "/pa/units/land/tank_anti_nuke/tank_anti_nuke.json";
    const WARD_TOOL =
      "/pa/units/land/tank_anti_nuke/tank_anti_nuke_tool_weapon.json";
    const WARD_AMMO =
      "/pa/units/land/anti_nuke_launcher/anti_nuke_launcher_ammo.json";
    const NUKE = "/pa/units/land/nuke_launcher/nuke_launcher_ammo.json";
    const LEGION_NUKE =
      "/pa/units/land/l_nuke_launcher/l_nuke_launcher_ammo.json";
    const ALL_SIX = [
      NUKE,
      "/pa/units/structure/bug_nuke/ammo/bug_nuke_ammo.json",
      LEGION_NUKE,
      "/pa/units/land/missile_facility/large_stun_ammo.json",
      "/pa/units/land/missile_facility/large_DOT_ammo.json",
      "/pa/units/land/missile_facility/precision_strike_ammo.json",
    ];

    // Serves each file by its coui:// url, as JSON text.
    function serve(files) {
      return (opts) => {
        const item = opts.url.slice("coui:/".length);
        if (Object.prototype.hasOwnProperty.call(files, item)) {
          opts.success(JSON.stringify(files[item]));
        } else {
          opts.error({}, "error", "no such file: " + item);
        }
      };
    }

    const fetchTargets = (item, targets) =>
      withAjax(serve({ [item]: { anti_entity_targets: targets } }), () =>
        refereeGameFiles.specFetch(item)
      ).then((data) => data.anti_entity_targets);

    it("gives the stock Ward tool the six targets in Commander-Merger's order", async () => {
      assert.deepEqual(await fetchTargets(WARD_TOOL, [NUKE]), ALL_SIX);
    });

    it("keeps Legion's two targets first and adds the other four once each", async () => {
      assert.deepEqual(await fetchTargets(WARD_TOOL, [NUKE, LEGION_NUKE]), [
        NUKE,
        LEGION_NUKE,
        ALL_SIX[1],
        ALL_SIX[3],
        ALL_SIX[4],
        ALL_SIX[5],
      ]);
    });

    it("leaves a Ward tool that already holds the six as it was read", async () => {
      const read = [
        ALL_SIX[5],
        ALL_SIX[0],
        ALL_SIX[1],
        ALL_SIX[2],
        ALL_SIX[3],
        ALL_SIX[4],
      ];
      assert.deepEqual(await fetchTargets(WARD_TOOL, read), read);
    });

    it("leaves another tool's anti-nuke targets alone", async () => {
      const launcherTool =
        "/pa/units/land/anti_nuke_launcher/anti_nuke_launcher_tool_weapon.json";
      assert.deepEqual(await fetchTargets(launcherTool, [NUKE]), [NUKE]);
    });

    it("passes through a Ward tool that does not parse, or has no list", async () => {
      const text = await withAjax(
        (opts) => opts.success("not json"),
        () => refereeGameFiles.specFetch(WARD_TOOL)
      );
      assert.equal(text, "not json");
      const nothing = await withAjax(
        (opts) => opts.success("null"),
        () => refereeGameFiles.specFetch(WARD_TOOL)
      );
      assert.equal(nothing, null);
      const noList = await withAjax(
        (opts) => opts.success('{ "max_range": 300 }'),
        () => refereeGameFiles.specFetch(WARD_TOOL)
      );
      assert.deepEqual(noList, { max_range: 300 });
    });

    it("lands in the player's and an AI's tagged Ward tool, the targets untagged", async () => {
      specCache.clearCache();
      const files = {
        [WARD]: { tools: [{ spec_id: WARD_TOOL }] },
        [WARD_TOOL]: { ammo_id: WARD_AMMO, anti_entity_targets: [NUKE] },
        [WARD_AMMO]: {},
      };
      const deps = { fetch: refereeGameFiles.specFetch };
      const [player, ai] = await withAjax(serve(files), () =>
        Promise.all([
          specCache.genUnitSpecs([WARD], ".player", deps),
          specCache.genUnitSpecs([WARD], ".ai0", deps),
        ])
      );
      specCache.clearCache();
      assert.equal(
        player[WARD_TOOL + ".player"].ammo_id,
        WARD_AMMO + ".player"
      );
      assert.deepEqual(
        player[WARD_TOOL + ".player"].anti_entity_targets,
        ALL_SIX
      );
      assert.equal(ai[WARD_TOOL + ".ai0"].ammo_id, WARD_AMMO + ".ai0");
      assert.deepEqual(ai[WARD_TOOL + ".ai0"].anti_entity_targets, ALL_SIX);
    });
  });
});

describe("races", () => {
  const races = loadCouiModule(
    "coui://ui/mods/com.pa.quitch.gwaioverhaul/shared/races.js"
  );
  const gwoUnit = loadCouiModule(
    "coui://ui/mods/com.pa.quitch.gwaioverhaul/shared/units.js"
  );
  const { FIXTURE_RACE } = require("../scripts/lib/race-fixture.js");
  const { afterEach, beforeEach } = require("node:test");

  beforeEach(() => races.register(FIXTURE_RACE));
  afterEach(() => races.reset());

  it("mergeUnitMaps lays each race map over the brain's, race keys winning, without touching either", () => {
    const base = {
      unit_map: { Commander: { a: 1 }, Tank: { b: 1 } },
      other: true,
    };
    const race = { unit_map: { RaceTank: { c: 1 }, Tank: { b: 2 } } };

    assert.deepEqual(refereeGameFiles.mergeUnitMaps(base, [race, undefined]), {
      unit_map: { Commander: { a: 1 }, Tank: { b: 2 }, RaceTank: { c: 1 } },
      other: true,
    });
    assert.deepEqual(base.unit_map.Tank, { b: 1 });
    assert.deepEqual(refereeGameFiles.mergeUnitMaps(undefined, []), {
      unit_map: {},
    });
  });

  it("buildPlayerFiles puts a race player's map at the race tree and applies the mods it is handed", () => {
    const fixture = buildGame({ aiInUse: "Titans", playerRace: "fixture" });
    installModel(fixture.game);
    const recorded = [];
    const specs = {
      mod: (files, mods, tag) => recorded.push({ files, mods, tag }),
    };
    const inventory = Object.assign(fixture.inventory, {
      mods: () => [
        { file: gwoUnit.ant, path: "max_health", op: "multiply", value: 2 },
        { file: gwoUnit.dox, path: "max_health", op: "multiply", value: 2 },
      ],
    });

    const files = refereeGameFiles.buildPlayerFiles(
      {
        playerAIUnitMap: { unit_map: {} },
        playerX1AIUnitMap: { unit_map: {} },
        playerSpecFiles: {},
        inventory: inventory,
        race: "fixture",
        mods: [
          {
            file: "/pa/units/land/fx_tank/fx_tank.json",
            path: "max_health",
            op: "multiply",
            value: 2,
          },
        ],
        extraMods: [{ file: "x", path: "y", op: "replace", value: 1 }],
      },
      gwoAI,
      specs
    );

    assert.deepEqual(Object.keys(files), [
      "/pa/ai_race_fixture/unit_maps/ai_unit_map.json.player",
      "/pa/ai_race_fixture/unit_maps/ai_unit_map_x1.json.player",
    ]);
    assert.deepEqual(recorded[0].mods, [
      {
        file: "/pa/units/land/fx_tank/fx_tank.json",
        path: "max_health",
        op: "multiply",
        value: 2,
      },
    ]);
    assert.deepEqual(recorded[1].mods, [
      { file: "x", path: "y", op: "replace", value: 1 },
    ]);
    assert.equal(recorded[1].files, recorded[0].files);
    assert.equal(recorded[0].tag, ".player");
    assert.equal(recorded[1].tag, ".player");
  });

  describe("a retagged stock commander", () => {
    const base = "/pa/units/commanders/base_commander/base_commander.json";
    const unicorn = "/pa/units/commanders/raptor_unicorn/raptor_unicorn.json";
    const specFiles = (tag) => {
      const files = {};
      files[base + tag] = { max_health: 12500, buildable_types: "Stock" };
      files[unicorn + tag] = { base_spec: base, model: "unicorn" };
      return files;
    };
    const armour = [
      { file: base, path: "max_health", op: "multiply", value: 2 },
    ];
    const retag = [
      { file: unicorn, path: "buildable_types", op: "replace", value: "Race" },
    ];

    it("takes the player's base_commander mods", () => {
      const fixture = buildGame({ aiInUse: "Titans", playerRace: "fixture" });
      installModel(fixture.game);
      const files = refereeGameFiles.buildPlayerFiles(
        {
          playerAIUnitMap: { unit_map: {} },
          playerX1AIUnitMap: { unit_map: {} },
          playerSpecFiles: specFiles(".player"),
          inventory: fixture.inventory,
          race: "fixture",
          mods: armour,
          extraMods: retag,
        },
        gwoAI,
        gwoSpecs
      );

      assert.equal(files[unicorn + ".player"].max_health, 25000);
      assert.equal(files[unicorn + ".player"].buildable_types, "Race");
    });

    it("takes a co-op AI's base_commander mods", () => {
      const files = refereeGameFiles.buildCoopAiFiles({
        tag: ".player1",
        specFiles: specFiles(".player1"),
        subcommanderPath: "/pa/ai/player1/",
        maps: { classic: "c", x1: "x" },
        genAIUnitMap: (map) => map,
        mods: armour,
        extraMods: retag,
        gwoSpecs: gwoSpecs,
      });

      assert.equal(files[unicorn + ".player1"].max_health, 25000);
      assert.equal(files[unicorn + ".player1"].buildable_types, "Race");
    });
  });
});

describe("loadMap", () => {
  it("reads each map through spec:// once and hands out the parsed promise", async () => {
    const stubs = createGlobalStubs();
    const gets = [];
    const $ = function () {};
    $.get = (url) => {
      gets.push(url);
      return { then: (fn) => Promise.resolve(fn(JSON.stringify({ url }))) };
    };
    stubs.setGlobal("$", $);
    stubs.setGlobal("parse", JSON.parse);
    try {
      const first = refereeGameFiles.loadMap(
        "/pa/ai/unit_maps/ai_unit_map.json"
      );
      const second = refereeGameFiles.loadMap(
        "/pa/ai/unit_maps/ai_unit_map.json"
      );
      refereeGameFiles.loadMap("/pa/ai/unit_maps/ai_unit_map_x1.json");

      assert.equal(first, second);
      assert.deepEqual(await first, {
        url: "spec://pa/ai/unit_maps/ai_unit_map.json",
      });
      assert.deepEqual(gets, [
        "spec://pa/ai/unit_maps/ai_unit_map.json",
        "spec://pa/ai/unit_maps/ai_unit_map_x1.json",
      ]);
    } finally {
      stubs.restoreGlobals();
    }
  });

  it("drops a failed read from the cache and rejects with an Error naming the file, so the next read tries again", async () => {
    const stubs = createGlobalStubs();
    // A fresh path: mapCache is module-level and the case above filled it.
    const path = "/pa/ai/unit_maps/second_wave_legion.json";
    const outcomes = [
      jqRejected({ status: 404, statusText: "Not Found" }),
      jqResolved(JSON.stringify({ unit_map: { ok: true } })),
    ];
    const gets = [];
    const $ = function () {};
    $.Deferred = makeDeferred;
    $.get = (url) => {
      gets.push(url);
      return outcomes.shift();
    };
    stubs.setGlobal("$", $);
    stubs.setGlobal("parse", JSON.parse);
    try {
      await assert.rejects(refereeGameFiles.loadMap(path), (error) => {
        assert.ok(error instanceof Error);
        assert.equal(
          error.message,
          "unit map not read: " + path + " (HTTP 404 Not Found)"
        );
        return true;
      });

      assert.deepEqual(await refereeGameFiles.loadMap(path), {
        unit_map: { ok: true },
      });
      assert.deepEqual(gets, ["spec:/" + path, "spec:/" + path]);
    } finally {
      stubs.restoreGlobals();
    }
  });
});

describe("cookFiles", () => {
  it("gives every file as JSON text, and leaves text as it is", () => {
    const script = "var x = 1;";
    const cooked = refereeGameFiles.cookFiles({
      "/pa/units/bot.json.player": {
        max_health: 10,
        tools: [{ spec_id: "a" }],
      },
      "/ui/main/game/live_game/live_game.js": script,
    });

    assert.deepEqual(cooked, {
      "/pa/units/bot.json.player": JSON.stringify({
        max_health: 10,
        tools: [{ spec_id: "a" }],
      }),
      "/ui/main/game/live_game/live_game.js": script,
    });
  });

  // Stock deep-clones a co-op host's own files before mounting them, and a
  // string copies at no cost however much a file holds.
  it("leaves no object for a deep clone to walk", () => {
    const cooked = refereeGameFiles.cookFiles({
      "/a.json": { nested: { deep: [1, 2, 3] } },
      "/b.json": [],
    });
    assert.ok(
      Object.values(cooked).every((value) => typeof value === "string")
    );
  });
});

describe("describeError", () => {
  const describeError = refereeGameFiles.describeError;

  it("prefers an Error's stack, then its message, then a jqXHR's status, else the value", () => {
    const error = new Error("boom");
    assert.equal(describeError(error), error.stack);
    assert.equal(
      describeError({ message: "just a message" }),
      "just a message"
    );
    assert.equal(
      describeError({ status: 404, statusText: "Not Found" }),
      "HTTP 404 Not Found"
    );
    assert.equal(describeError({ status: 0, statusText: "" }), "HTTP 0");
    assert.equal(describeError("plain"), "plain");
    assert.equal(describeError(undefined), "undefined");
  });
});

describe("race army maps", () => {
  const base = {
    unit_map: {
      Tank: { spec_id: "/pa/units/tank.json" },
      Factory: { spec_id: "/pa/units/factory.json" },
      BotFactory: { spec_id: "/pa/units/bot_factory.json" },
      Commander: { unit_types: "Commander & Custom58" },
    },
  };
  const raceMap = {
    unit_map: { RaceTank: { spec_id: "/pa/units/r_tank.json" } },
  };
  const fallback = (merged) => ({
    unit_map: Object.assign({}, merged.unit_map, {
      Tank: { spec_id: "/pa/units/r_tank.json" },
      Factory: { spec_id: "/pa/units/r_token.json" },
      BotFactory: { spec_id: "/pa/units/r_token2.json" },
    }),
  });

  it("raceUnitMap translates the merge, then lays the race's engine keys over it, null keeping the stock unit", () => {
    const seen = [];
    const unitCells = {
      unitMapFallback: (merged, raceMaps, vanilla, race, avoid) => {
        seen.push({ raceMaps, vanilla, race, avoid });
        return fallback(merged);
      },
    };
    const gwoRaces = {
      isMla: () => false,
      addonUnitPaths: () => ({ "/pa/units/addon.json": true }),
      engineKeysFor: (race) => {
        assert.equal(race, "fixture");
        return {
          Factory: "/pa/units/r_factory.json",
          BotFactory: null,
          Missing: "/pa/units/r_missing.json",
        };
      },
      stockUnitsFor: () => [],
    };

    const map = refereeGameFiles.raceUnitMap({
      base,
      raceMaps: [raceMap],
      cells: { vanilla: "V", race: "R" },
      race: "fixture",
      unitCells,
      gwoRaces,
    });

    assert.deepEqual(map.unit_map, {
      Tank: { spec_id: "/pa/units/r_tank.json" },
      Factory: { spec_id: "/pa/units/r_factory.json" },
      BotFactory: { spec_id: "/pa/units/bot_factory.json" },
      Commander: { unit_types: "Commander & Custom58" },
      RaceTank: { spec_id: "/pa/units/r_tank.json" },
    });
    assert.deepEqual(seen, [
      {
        raceMaps: [raceMap],
        vanilla: "V",
        race: "R",
        avoid: { "/pa/units/addon.json": true },
      },
    ]);
  });

  it("raceUnitMap keeps a key on one of the race's stock units, unless an engine key names another unit", () => {
    const unitCells = { unitMapFallback: fallback };
    const gwoRaces = {
      isMla: () => false,
      addonUnitPaths: () => ({}),
      engineKeysFor: () => ({ Factory: "/pa/units/r_factory.json" }),
      stockUnitsFor: (race) => {
        assert.equal(race, "fixture");
        return ["/pa/units/tank.json", "/pa/units/factory.json"];
      },
    };
    const merged = refereeGameFiles.mergeUnitMaps(base, [raceMap]);

    const map = refereeGameFiles.raceUnitMap({
      base,
      raceMaps: [raceMap],
      cells: { vanilla: "V", race: "R" },
      race: "fixture",
      unitCells,
      gwoRaces,
    });

    assert.deepEqual(map.unit_map, {
      Tank: { spec_id: "/pa/units/tank.json" },
      Factory: { spec_id: "/pa/units/r_factory.json" },
      BotFactory: { spec_id: "/pa/units/r_token2.json" },
      Commander: { unit_types: "Commander & Custom58" },
      RaceTank: { spec_id: "/pa/units/r_tank.json" },
    });
    assert.deepEqual(refereeGameFiles.repointedKeys(merged, map), {
      Factory: true,
      BotFactory: true,
    });
  });

  it("raceUnitMap without cells is the merge alone", () => {
    const map = refereeGameFiles.raceUnitMap({
      base,
      raceMaps: [raceMap],
      cells: undefined,
      race: "fixture",
      unitCells: {},
      gwoRaces: {},
    });

    assert.deepEqual(map, refereeGameFiles.mergeUnitMaps(base, [raceMap]));
  });

  it("raceUnitMap for MLA with add-on cells is the merge alone, the host's map", () => {
    const addonMap = {
      unit_map: { AddonTank: { spec_id: "/pa/units/addon.json" } },
    };
    const seen = [];
    const unitCells = {
      unitMapFallback: (merged) => {
        seen.push(merged);
        return fallback(merged);
      },
    };
    const gwoRaces = {
      isMla: (race) => race === "mla",
      addonUnitPaths: () => ({ "/pa/units/addon.json": true }),
      engineKeysFor: () => {
        throw new Error("engineKeysFor reached for MLA");
      },
    };

    const map = refereeGameFiles.raceUnitMap({
      base,
      raceMaps: [addonMap],
      cells: { vanilla: "V", race: "R" },
      race: "mla",
      unitCells,
      gwoRaces,
    });

    assert.deepEqual(seen, []);
    assert.deepEqual(map, refereeGameFiles.mergeUnitMaps(base, [addonMap]));
    assert.deepEqual(map.unit_map.AddonTank, addonMap.unit_map.AddonTank);
  });

  it("repointedKeys names the keys whose spec_id the translation changed", () => {
    const merged = refereeGameFiles.mergeUnitMaps(base, [raceMap]);

    assert.deepEqual(refereeGameFiles.repointedKeys(merged, fallback(merged)), {
      Tank: true,
      Factory: true,
      BotFactory: true,
    });
  });

  it("stripStockBuilds drops re-pointed builders, then items left with none or building a re-pointed unit", () => {
    const kept = { builders: ["Stock"], to_build: "StockUnit" };
    const json = {
      build_list: [
        { builders: ["Factory", "Stock"], to_build: "StockUnit", priority: 1 },
        { builders: ["Factory"], to_build: "StockUnit" },
        { builders: ["Stock"], to_build: "Tank" },
        kept,
      ],
    };

    const stripped = refereeGameFiles.stripStockBuilds(json, {
      Factory: true,
      Tank: true,
    });

    assert.deepEqual(stripped.build_list, [
      { builders: ["Stock"], to_build: "StockUnit", priority: 1 },
      kept,
    ]);
    assert.equal(stripped.build_list[1], kept);
    assert.equal(json.build_list.length, 4);
    assert.deepEqual(json.build_list[0].builders, ["Factory", "Stock"]);
    const templates = { platoon_templates: {} };
    assert.equal(refereeGameFiles.stripStockBuilds(templates, {}), templates);
  });

  it("armyUnitMaps reads the brain's two maps and the race's once, and translates both, the merge alone without cells", async () => {
    const stubs = createGlobalStubs();
    const x1Base = {
      unit_map: { Launcher: { spec_id: "/pa/units/launcher.json" } },
    };
    const maps = {
      "spec://pa/ai_queller/q_uber/unit_maps/ai_unit_map.json": base,
      "spec://pa/ai_queller/q_uber/unit_maps/ai_unit_map_x1.json": x1Base,
      "spec://pa/ai/unit_maps/fixture_army.json": raceMap,
    };
    const gets = [];
    const $ = installFakeJQuery(stubs);
    $.get = (url) => {
      gets.push(url);
      return jqResolved(JSON.stringify(maps[url]));
    };
    stubs.setGlobal("parse", JSON.parse);
    const cells = { vanilla: {}, race: { units: ["/pa/units/r_tank.json"] } };
    const params = {
      race: "fixture",
      brain: "Queller",
      source: "/pa/ai_queller/q_uber/",
      unitCells: { unitMapFallback: fallback },
      gwoRaces: {
        unitMapsFor: (race, brain, source) => {
          assert.deepEqual(
            [race, brain, source],
            ["fixture", "Queller", "/pa/ai_queller/q_uber/"]
          );
          return ["/pa/ai/unit_maps/fixture_army.json"];
        },
        isMla: () => false,
        addonUnitPaths: () => ({}),
        engineKeysFor: () => ({ Launcher: "/pa/units/r_launcher.json" }),
        stockUnitsFor: () => [],
      },
    };
    const translate = (map, given) =>
      refereeGameFiles.raceUnitMap(
        Object.assign({}, params, {
          base: map,
          raceMaps: [raceMap],
          cells: given,
        })
      );
    try {
      const army = await refereeGameFiles.armyUnitMaps(
        Object.assign({}, params, { cells })
      );
      assert.deepEqual(army.classic, translate(base, cells));
      assert.deepEqual(army.x1, translate(x1Base, cells));
      assert.deepEqual(army.bases, [base, x1Base]);
      assert.deepEqual(army.raceMaps, [raceMap]);

      const cellLess = await refereeGameFiles.armyUnitMaps(params);
      assert.deepEqual(
        cellLess.classic,
        refereeGameFiles.mergeUnitMaps(base, [raceMap])
      );
      assert.deepEqual(
        cellLess.x1,
        refereeGameFiles.mergeUnitMaps(x1Base, [raceMap])
      );
      assert.deepEqual(gets, Object.keys(maps));
    } finally {
      stubs.restoreGlobals();
    }
  });

  it("raceKeysFor unions the classic and Titans maps' re-pointed and stock keys, merges the race maps, or resolves null without cells or a race unit in them", async () => {
    const stubs = createGlobalStubs();
    const maps = {
      "spec://pa/ai_penchant/unit_maps/ai_unit_map.json": base,
      "spec://pa/ai_penchant/unit_maps/ai_unit_map_x1.json": {
        unit_map: { Launcher: { spec_id: "/pa/units/launcher.json" } },
      },
      "spec://pa/ai/unit_maps/fixture_repointed.json": raceMap,
    };
    const gets = [];
    const $ = installFakeJQuery(stubs);
    $.get = (url) => {
      gets.push(url);
      return jqResolved(JSON.stringify(maps[url]));
    };
    stubs.setGlobal("parse", JSON.parse);
    const cells = { vanilla: {}, race: { units: ["/pa/units/r_tank.json"] } };
    const gwoRaces = {
      unitMapsFor: (race, brain, source) => {
        assert.deepEqual(
          [race, brain, source],
          ["fixture", "Penchant", "/pa/ai_penchant/"]
        );
        return ["/pa/ai/unit_maps/fixture_repointed.json"];
      },
      isMla: () => false,
      addonUnitPaths: () => ({}),
      engineKeysFor: () => ({ Launcher: "/pa/units/r_launcher.json" }),
      stockUnitsFor: () => [],
      disabledUnits: () => ({
        "/pa/units/r_tank.json": true,
        "/pa/units/r_launcher.json": true,
        "/pa/units/tank.json": true,
      }),
    };
    const unitCells = { unitMapFallback: fallback };
    try {
      for (const without of [undefined, { vanilla: {}, race: { units: [] } }]) {
        assert.equal(
          await refereeGameFiles.raceKeysFor({
            race: "fixture",
            brain: "Penchant",
            source: "/pa/ai_penchant/",
            cells: without,
            unitCells,
            gwoRaces,
          }),
          null
        );
      }
      assert.deepEqual(gets, []);

      const keys = await refereeGameFiles.raceKeysFor({
        race: "fixture",
        brain: "Penchant",
        source: "/pa/ai_penchant/",
        cells,
        unitCells,
        gwoRaces,
      });

      assert.deepEqual(keys.repointed, {
        Tank: true,
        Factory: true,
        BotFactory: true,
        Launcher: true,
      });
      assert.deepEqual(
        Object.keys(keys.stock),
        Object.keys(base.unit_map).concat("Launcher")
      );
      assert.deepEqual(keys.race, raceMap.unit_map);
      assert.equal(keys.cells, cells);
      assert.deepEqual(keys.engineKeys, {
        Launcher: "/pa/units/r_launcher.json",
      });
      assert.deepEqual(keys.disabled, {
        Tank: true,
        RaceTank: true,
        Launcher: true,
      });
    } finally {
      stubs.restoreGlobals();
    }
  });

  it("raceKeysFor fits both maps by the vanilla half of the cells it is given", async () => {
    const stubs = createGlobalStubs();
    const $ = installFakeJQuery(stubs);
    $.get = () => jqResolved(JSON.stringify(base));
    stubs.setGlobal("parse", JSON.parse);
    const given = {
      vanilla: { given: true },
      race: { units: ["/pa/units/r_tank.json"] },
    };
    const seen = [];
    try {
      const keys = await refereeGameFiles.raceKeysFor({
        race: "fixture",
        brain: "Titans",
        source: "/pa/ai/",
        cells: given,
        unitCells: {
          unitMapFallback: (merged, raceMaps, vanilla) => {
            seen.push(vanilla);
            return merged;
          },
        },
        gwoRaces: {
          unitMapsFor: () => [],
          isMla: () => false,
          addonUnitPaths: () => ({}),
          engineKeysFor: () => ({}),
          stockUnitsFor: () => [],
          disabledUnits: () => ({}),
        },
      });

      assert.equal(keys.cells, given);
      assert.deepEqual(seen, [given.vanilla, given.vanilla]);
      assert.deepEqual(keys.repointed, {});
      assert.deepEqual(keys.disabled, {});
    } finally {
      stubs.restoreGlobals();
    }
  });
});

describe("silenceBuilds", () => {
  it("zeroes the priority of every build of a named unit and leaves the rest", () => {
    const json = {
      build_list: [
        { to_build: "Turret", priority: 261 },
        { to_build: "Tank", priority: 90 },
        { to_build: "Turret" },
        null,
        { to_build: "constructor", priority: 5 },
      ],
    };

    assert.equal(refereeGameFiles.silenceBuilds(json, { Turret: true }), json);
    assert.deepEqual(json.build_list, [
      { to_build: "Turret", priority: 0 },
      { to_build: "Tank", priority: 90 },
      { to_build: "Turret", priority: 0 },
      null,
      { to_build: "constructor", priority: 5 },
    ]);
  });

  it("passes a file with no build list through", () => {
    const templates = { platoon_templates: {} };

    assert.equal(
      refereeGameFiles.silenceBuilds(templates, { Turret: true }),
      templates
    );
    assert.equal(refereeGameFiles.silenceBuilds(undefined, {}), undefined);
  });
});

describe("loadAiTechFiles", () => {
  const FABBER = "/pa/ai_tech/fabber_builds/card.json";
  const FACTORY = "/pa/ai_tech/factory_builds/card.json";

  // One case: the cache is the page's, so the failures come before the read
  // that fills it.
  it("rejects an empty listing or a failed read and lists again, then reads each .json once through coui:// by path", async () => {
    const stubs = createGlobalStubs();
    const listings = [
      ["/pa/ai_tech/fabber_builds/"],
      [FABBER],
      ["/pa/ai_tech/fabber_builds/", FABBER, FACTORY],
    ];
    const files = {
      [FABBER]: [undefined, { build_list: [] }],
      [FACTORY]: [{ build_list: [1] }],
    };
    const lists = [];
    const reads = [];
    stubs.setGlobal("api", {
      file: {
        list: (path, recursive) => {
          lists.push([path, recursive]);
          return Promise.resolve(listings.shift());
        },
      },
    });
    const $ = installFakeJQuery(stubs);
    $.getJSON = (url) => {
      reads.push(url);
      const json = files[url.slice("coui:/".length)].shift();
      return json
        ? jqResolved(json)
        : jqRejected({ status: 404, statusText: "Not Found" });
    };
    try {
      await assert.rejects(
        refereeGameFiles.loadAiTechFiles(),
        /nothing listed under \/pa\/ai_tech\//
      );
      await assert.rejects(refereeGameFiles.loadAiTechFiles());
      const first = await refereeGameFiles.loadAiTechFiles();
      const again = await refereeGameFiles.loadAiTechFiles();

      assert.deepEqual(first, {
        [FABBER]: { build_list: [] },
        [FACTORY]: { build_list: [1] },
      });
      assert.equal(again, first);
      assert.deepEqual(lists, [
        ["/pa/ai_tech/", true],
        ["/pa/ai_tech/", true],
        ["/pa/ai_tech/", true],
      ]);
      assert.deepEqual(reads, [
        "coui:/" + FABBER,
        "coui:/" + FABBER,
        "coui:/" + FACTORY,
      ]);
    } finally {
      stubs.restoreGlobals();
    }
  });
});
