"use strict";

// shared/replicate_ally.js: the Replicate Sub Commander a Replicate star deals.
// It fights as Replicate on a tag of its own, so its record, its tag and the
// players who field one are worked out here. See tech-cards.md, "The Replicate
// pool".

const { describe, it } = require("node:test");
const assert = require("node:assert/strict");
const { loadCouiModule } = require("../scripts/lib/amd-loader.js");

const MOD = "coui://ui/mods/com.pa.quitch.gwaioverhaul/";
const replicateAlly = loadCouiModule(MOD + "shared/replicate_ally.js");
const gwoUnit = loadCouiModule(MOD + "shared/units.js");
const specs = loadCouiModule(MOD + "gw_play/specs.js");

const ally = { name: "Replicate", race: "replicate" };
const sub = { name: "Sub" };
const live = (minions) => ({ minions: () => minions, mods: () => [] });
const saved = (minions) => ({ minions: minions, mods: [] });

describe("the Replicate Sub Commander", () => {
  it("is the minion that fights as Replicate", () => {
    assert.equal(replicateAlly.isAlly(ally), true);
    assert.equal(replicateAlly.isAlly(sub), false);
    assert.equal(replicateAlly.isAlly({ race: "mla" }), false);
    assert.equal(replicateAlly.isAlly(undefined), false);
  });

  it("fights on an .ai tag named for the player who holds it", () => {
    assert.equal(replicateAlly.tagFor(".player"), ".ai_replicate_player");
    assert.equal(replicateAlly.tagFor(".player0"), ".ai_replicate_player0");
    assert.equal(replicateAlly.tagFor(".coop_ai_1"), ".ai_replicate_coop_ai_1");
    assert.equal(replicateAlly.tagFor(undefined), ".ai_replicate");
  });

  it("copies the faction's Absurd Sub Commander, named and built as Replicate", () => {
    const absurd = {
      name: "Absurd One",
      character: "!LOC:Absurd",
      econ_rate: 2,
      personality: { micro_type: 2 },
    };
    const pool = [{ name: "Other", character: "!LOC:Normal" }, absurd];

    const minion = replicateAlly.recordFor(pool);

    assert.deepEqual(minion, {
      name: "Replicate",
      character: "!LOC:Absurd",
      race: "replicate",
      commander: gwoUnit.replicate.commander,
      personality: { micro_type: 2 },
    });
    assert.notEqual(minion.personality, absurd.personality);
    assert.equal(absurd.econ_rate, 2);
    assert.equal(absurd.name, "Absurd One");
  });

  it("still makes a record from a pool with no Absurd Sub Commander", () => {
    for (const pool of [[], undefined]) {
      assert.deepEqual(replicateAlly.recordFor(pool), {
        name: "Replicate",
        character: "!LOC:Absurd",
        race: "replicate",
        commander: gwoUnit.replicate.commander,
      });
    }
  });

  it("lands on the player's planet, because Replicate cannot leave it", () => {
    assert.equal(replicateAlly.LANDING, "on_player_planet");
    assert.equal(replicateAlly.RACE, "replicate");
    assert.equal(replicateAlly.NAME, "Replicate");
  });

  it("reads the mods of a live or a saved inventory", () => {
    const mod = { file: "/pa/units/land/tank/tank.json" };
    assert.deepEqual(
      replicateAlly.modsOf({ mods: () => [mod], minions: () => [] }),
      [mod]
    );
    assert.deepEqual(replicateAlly.modsOf({ mods: [mod] }), [mod]);
    assert.deepEqual(replicateAlly.modsOf(undefined), []);
  });

  it("leaves out the mods that name the factory and Grug lent to MLA", () => {
    const kept = [
      { file: "/pa/units/land/tank/tank.json", op: "multiply" },
      { file: "/pa/units/addon/r_grug_combat/r_grug_combat.json" },
      { file: "/pa/units/addon/factory_1_ai/factory_1_ai.json" },
      { file: "/pa/units/addon/r_wall/r_wall.json" },
      { op: "load" },
    ];
    const lent = [
      { file: gwoUnit.replicate.grug, path: "max_health" },
      { file: "/pa/units/addon/r_grug/r_grug_tool_weapon.json" },
      { file: "/pa/units/addon/r_grug/r_grug_ammo.json" },
      { file: gwoUnit.replicate.factory, path: "unit_types" },
      { file: "/pa/units/addon/factory_1/factory_1_build_arm.json" },
    ];

    assert.deepEqual(
      replicateAlly.modsOf({ mods: lent.concat(kept, [null]) }),
      kept.concat([null])
    );
  });
});

describe("the order a Replicate army takes its mods in", () => {
  const TAG = ".ai_replicate_player";
  const BOT = "/pa/units/land/base_bot/base_bot.json";
  const GRUG = gwoUnit.replicate.grug;
  const COMBAT = gwoUnit.replicate.combatGrug;
  const WALL = "/pa/units/addon/r_wall/r_wall.json";
  const files = () => ({
    [BOT + TAG]: { max_health: 10 },
    [GRUG + TAG]: { base_spec: BOT + TAG, max_health: 84 },
    [COMBAT + TAG]: { base_spec: GRUG + TAG },
    [WALL + TAG]: {
      base_spec: "/pa/units/land/base_structure/base_structure.json",
    },
  });
  const half = (file) => ({
    file,
    path: "max_health",
    op: "multiply",
    value: 0.5,
  });

  it("puts a child's mods before its base's, and keeps each file's order", () => {
    const mods = [
      half(GRUG),
      { op: "load" },
      half(WALL),
      half(COMBAT),
      half(GRUG),
    ];

    assert.deepEqual(replicateAlly.childFirst(mods, files(), TAG), [
      mods[3],
      mods[0],
      mods[2],
      mods[4],
      mods[1],
    ]);
  });

  it("follows a base named without the tag, and stops at a loop", () => {
    const looped = {
      [COMBAT + TAG]: { base_spec: GRUG },
      [GRUG + TAG]: { base_spec: GRUG + TAG },
    };
    const mods = [half(GRUG), half(COMBAT)];

    assert.deepEqual(replicateAlly.childFirst(mods, looped, TAG), [
      mods[1],
      mods[0],
    ]);
    assert.deepEqual(replicateAlly.childFirst(mods, undefined, TAG), mods);
  });

  it("gives the Combat Grug a card's change once", () => {
    const mods = [half(GRUG), half(COMBAT)];
    const inOrder = files();
    const ordered = files();

    specs.mod(inOrder, mods, TAG);
    specs.mod(ordered, replicateAlly.childFirst(mods, ordered, TAG), TAG);

    assert.equal(inOrder[COMBAT + TAG].max_health, 21);
    assert.equal(ordered[COMBAT + TAG].max_health, 42);
    assert.equal(ordered[GRUG + TAG].max_health, 42);
  });
});

describe("the players who field a Replicate Sub Commander", () => {
  const host = live([sub, ally]);
  const viewers = [
    { inventory: saved([ally]) },
    { inventory: saved([sub]) },
    { inventory: saved([ally, sub]) },
  ];
  const coopAis = [
    { tag: ".coop_ai_0", inventory: saved([ally]), perPlayer: true },
    { tag: ".coop_ai_1", inventory: saved([sub]), perPlayer: true },
    { tag: ".player", inventory: saved([ally]), perPlayer: false },
  ];

  it("are the host, the viewers and the co-op AI players with their own tech", () => {
    const holders = replicateAlly.holders(host, viewers, coopAis, true);

    assert.deepEqual(
      holders.map((holder) => holder.tag),
      [".player", ".player0", ".player2", ".coop_ai_0"]
    );
    assert.equal(holders[0].inventory, host);
    assert.equal(holders[1].inventory, viewers[0].inventory);
    assert.equal(holders[3].inventory, coopAis[0].inventory);
  });

  it("leave out the viewers when the players share the host's tech", () => {
    const holders = replicateAlly.holders(host, viewers, coopAis, false);

    assert.deepEqual(
      holders.map((holder) => holder.tag),
      [".player", ".coop_ai_0"]
    );
  });

  it("leave out a host with none, and read no viewer or AI that is absent", () => {
    assert.deepEqual(
      replicateAlly.holders(live([sub]), undefined, undefined, true),
      []
    );
    assert.deepEqual(replicateAlly.holders(undefined, [], [], true), []);
  });
});

describe("a Replicate Sub Commander's army", () => {
  const holder = { tag: ".player1", inventory: saved([ally]) };
  const calls = [];
  const gwoAI = {
    getSubcommanderPathForViewer: (inventory, tag, race) => {
      calls.push({ inventory, tag, race });
      return "/pa/ai_subcommander" + tag + "/";
    },
    aiInUse: (alignment, race) => alignment + ":" + race,
    penchantTags: (name) => (name ? [name] : []),
  };
  const gwoPersonality = {
    resolve: (minion, options) => ({ minion: minion.name, options }),
  };

  it("fights on the holder's Replicate tag and lands on the player's planet", () => {
    const params = replicateAlly.armyParams(holder, 2, gwoAI, gwoPersonality);

    assert.equal(params.tag, ".ai_replicate_player1");
    assert.equal(params.landing, "on_player_planet");
    assert.equal(params.isAlly(ally), true);
    assert.equal(params.isAlly(sub), false);
  });

  it("reads Replicate's tree at the tag's path, only when it is asked", () => {
    calls.length = 0;
    const params = replicateAlly.armyParams(holder, 2, gwoAI, gwoPersonality);
    assert.equal(calls.length, 0);

    assert.equal(params.aiPath(), "/pa/ai_subcommander.ai_replicate_player1/");
    assert.deepEqual(calls, [
      {
        inventory: holder.inventory,
        tag: ".ai_replicate_player1",
        race: "replicate",
      },
    ]);
  });

  it("resolves its personality as an ally of the faction on Replicate's brain", () => {
    const params = replicateAlly.armyParams(holder, 2, gwoAI, gwoPersonality);

    assert.deepEqual(
      params.resolvePersonality({ name: "Replicate", penchantName: "Rush" }),
      {
        minion: "Replicate",
        options: {
          side: "ally",
          faction: 2,
          brain: "subcommander:replicate",
          penchantTags: ["Rush"],
        },
      }
    );
  });
});
