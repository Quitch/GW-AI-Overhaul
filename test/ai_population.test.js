"use strict";

// Tests for gw_start/ai_population.js, with hand-built galaxies of the shape
// gw_start/war_generation.js hands it.

const { describe, it, mock, beforeEach, afterEach } = require("node:test");
const assert = require("node:assert/strict");

const { loadCouiModule } = require("../scripts/lib/amd-loader.js");
const gwoRng = loadCouiModule(
  "coui://ui/mods/com.pa.quitch.gwaioverhaul/shared/gwo_rng.js"
);
const gwoPersonality = loadCouiModule(
  "coui://ui/mods/com.pa.quitch.gwaioverhaul/shared/ai_personality.js"
);
const gwoAI = loadCouiModule(
  "coui://ui/mods/com.pa.quitch.gwaioverhaul/shared/ai.js"
);
const population = loadCouiModule(
  "coui://ui/mods/com.pa.quitch.gwaioverhaul/gw_start/ai_population.js"
);
const gwoRaces = loadCouiModule(
  "coui://ui/mods/com.pa.quitch.gwaioverhaul/shared/races.js"
);
const replicateStars = loadCouiModule(
  "coui://ui/mods/com.pa.quitch.gwaioverhaul/shared/replicate_stars.js"
);

const CLUSTER = 4;

function observable(value) {
  return () => value;
}

function settingsWith(overrides) {
  const values = Object.assign(
    {
      econBase: "1",
      econRatePerDist: "0.1",
      mandatoryMinions: 1,
      minionMod: "0.5",
      bossCommanders: 2,
      factionTechHandicap: "0",
      landAnywhereChance: 0,
      suddenDeathChance: 0,
      bountyModeChance: 0,
      eradicationModeChance: 0,
      ffaChance: 0,
      alliedCommanderChance: 0,
      paLore: false,
    },
    overrides
  );
  const settings = {};
  Object.keys(values).forEach((key) => {
    settings[key] = observable(values[key]);
  });
  return settings;
}

function minion(name) {
  return {
    name: name,
    personalityId: "uber",
    personality: { works_with_queller: true, personality_tags: [] },
  };
}

function factions() {
  return [0, 1, 2, 3, 4].map(() => ({
    minions: [minion("Alpha"), minion("Worker"), minion("Security")],
  }));
}

function star(distance, ai) {
  const system = { name: "Stock", description: "Stock", planets: [] };
  system.planets.push({ generator: {} });
  return {
    distance: () => distance,
    ai: () => ai,
    system: () => system,
  };
}

// Draws pass straight through; every stream derived is recorded by its path.
function recordStreams(rng, path, paths) {
  const recorder = () => rng();
  ["int", "float", "pick", "sample", "shuffle"].forEach((name) => {
    recorder[name] = (...args) => rng[name](...args);
  });
  recorder.stream = (label, index) => {
    const key = label + (index === undefined ? "" : "." + index);
    const child = path ? path + "/" + key : key;
    paths.push(child);
    return recordStreams(rng.stream(label, index), child, paths);
  };
  return recorder;
}

// One team: a boss at distance 3 and one worker at distance 1, plus a neutral
// star and a second worker for the Guardians to take.
function warWith(options) {
  const opts = options || {};
  const faction = opts.faction === undefined ? 0 : opts.faction;
  const boss = Object.assign(minion("Boss"), {
    boss: true,
    faction: faction,
    race: "mla",
  });
  const worker = Object.assign(minion(opts.workerName || "Alpha"), {
    faction: faction,
    race: "mla",
  });
  const guardian = Object.assign(minion("Alpha"), {
    faction: faction,
    race: "mla",
    team: 0,
    minions: [],
  });
  const stars = [
    star(0),
    star(1, guardian),
    star(1, worker),
    star(3, boss),
    star(2),
  ];
  const war = {
    galaxy: { stars: () => stars },
    factions: opts.factions || factions(),
    aiFactions: [faction, 2],
    raceByFaction: { [faction]: "mla", 2: "mla" },
    playerRace: "mla",
    playerFaction: 3,
    playerCount: opts.playerCount || 1,
    settings: settingsWith(opts.settings),
    tier: { personality_tags: [] },
    brains: opts.brains || { aiByRace: {}, ai: "Titans", aiAlly: "Titans" },
    rng: gwoRng.create(opts.seed || "population"),
    lore: opts.lore || { neutral: [], ai: [] },
    startCardBreaksAllies: !!opts.startCardBreaksAllies,
    sharedSystems: !!opts.sharedSystems,
  };
  const teamInfo = opts.withoutBoss
    ? [{ faction: faction, workers: [] }]
    : [
        {
          faction: faction,
          boss: boss,
          workers: [
            { ai: guardian, star: stars[1] },
            { ai: worker, star: stars[2] },
          ],
        },
      ];
  return { war, teamInfo, stars, boss, worker, guardian };
}

describe("populate", () => {
  it("fails with a spawn shortage when a faction has no boss", () => {
    const { war, teamInfo } = warWith({ withoutBoss: true });
    const outcome = population.populate(war, teamInfo);
    assert.equal(outcome.failed, true);
    assert.equal(outcome.spawnShortage, true);
  });

  it("gives the boss and a worker a personality, economy, buffs, and minions", () => {
    const { war, teamInfo, boss, worker } = warWith();
    const outcome = population.populate(war, teamInfo);

    assert.equal(outcome.failed, false);
    assert.equal(outcome.spawnShortage, false);
    assert.ok(boss.personality);
    assert.ok(boss.econ_rate >= 1);
    assert.ok(Array.isArray(boss.typeOfBuffs));
    // floor(1 + 3 * 0.5) at the furthest star, distance 3.
    assert.equal(boss.minions.length, 2);
    // floor(1 + 1 * 0.5) at distance 1.
    assert.equal(worker.minions.length, 1);
    assert.equal(worker.minions[0].race, "mla");
    assert.ok(worker.minions[0].personality);
    // Only a Cluster AI's minions carry a commander count.
    boss.minions.concat(worker.minions).forEach((m) => {
      assert.equal(Object.hasOwn(m, "commanderCount"), false);
    });
    assert.equal(worker.landAnywhere, false);
    assert.equal(worker.foes, undefined);
    assert.equal(worker.ally, undefined);
  });

  it("scales minions and boss buffs by player count and handicap", () => {
    const { war, teamInfo, boss } = warWith({
      playerCount: 2,
      settings: { factionTechHandicap: "0.5" },
    });
    population.populate(war, teamInfo);
    // floor(2 + 3 * 1) with two players.
    assert.equal(boss.minions.length, 5);
    // floor(3 / 2 - 0.5) buffs.
    assert.equal(boss.typeOfBuffs.length, 1);
  });

  it("is repeatable for one seed", () => {
    const first = warWith({ seed: "same", settings: { ffaChance: 50 } });
    const second = warWith({ seed: "same", settings: { ffaChance: 50 } });
    population.populate(first.war, first.teamInfo);
    population.populate(second.war, second.teamInfo);
    assert.equal(
      JSON.stringify(first.teamInfo),
      JSON.stringify(second.teamInfo)
    );
  });

  it("derives every roll from its keyed stream", () => {
    const { war, teamInfo, boss, worker, guardian } = warWith({
      settings: { ffaChance: 100, alliedCommanderChance: 100 },
    });
    [boss, worker, guardian].forEach((ai) => {
      ai.race = "legion";
    });
    war.raceByFaction = { 0: "legion", 2: "legion" };
    war.playerRace = "legion";
    const paths = [];
    war.rng = recordStreams(war.rng, "", paths);
    population.populate(war, teamInfo);

    const armies = ["boss/minion.0", "boss/minion.1"].concat(
      ...[0, 1].map((n) =>
        ["minion.0", "foe.0", "ally"].map(
          (child) => "worker." + n + "/" + child
        )
      )
    );
    const expected = ["ai.0", "ai.0/boss", "ai.0/worker.0", "ai.0/worker.1"]
      .concat(armies.map((army) => "ai.0/" + army))
      .concat(armies.map((army) => "ai.0/" + army + "/commander"))
      .concat(["treasure"]);
    assert.deepEqual([...new Set(paths)].sort(), expected.sort());
  });

  it("turns the first non-boss AI star into the Guardians", () => {
    const { war, teamInfo, guardian, stars } = warWith();
    const outcome = population.populate(war, teamInfo);

    assert.equal(outcome.treasureStar, 1);
    assert.equal(guardian.name, "The Guardians");
    assert.equal(guardian.mirrorMode, true);
    assert.equal(guardian.treasurePlanet, true);
    assert.equal(guardian.boss, true);
    assert.equal(guardian.minions, undefined);
    assert.equal(guardian.team, undefined);
    assert.equal(guardian.race, "mla");
    assert.match(stars[1].system().description, /treasure planet/);
  });

  it("writes lore onto neutral stars, and onto AI stars only with System Lore on", () => {
    const lore = {
      neutral: [
        { name: "First", description: "first" },
        { name: "Second", description: "second" },
      ],
      ai: ["ai lore"],
    };
    const off = warWith({ lore });
    population.populate(off.war, off.teamInfo);
    assert.equal(off.stars[0].system().name, "First");
    assert.equal(off.stars[4].system().description, "second");
    assert.equal(off.stars[2].system().description, "Stock");

    const on = warWith({ lore, settings: { paLore: true } });
    population.populate(on.war, on.teamInfo);
    assert.equal(on.stars[2].system().description, "ai lore");
    // A boss star keeps its own description.
    assert.equal(on.stars[3].system().description, "Stock");
  });

  it("fields MLA Cluster minions by role, and Cluster Workers as commanders", () => {
    const { war, teamInfo, boss, worker } = warWith({
      faction: CLUSTER,
      workerName: "Worker",
      settings: { bossCommanders: 4 },
    });
    population.populate(war, teamInfo);

    assert.equal(boss.minions.length, 1);
    assert.equal(boss.minions[0].name, "Security");
    assert.equal(boss.minions[0].commanderCount, 2);
    // A Worker takes commanders in place of minions: max(1 + floor(4 / 2), 2).
    assert.deepEqual(worker.minions, []);
    assert.equal(worker.commanderCount, 3);
  });

  it("gives a Cluster Worker at least two commanders", () => {
    const { war, teamInfo, worker } = warWith({
      faction: CLUSTER,
      workerName: "Worker",
      settings: { bossCommanders: 1 },
    });
    population.populate(war, teamInfo);
    // max(1 + floor(1 / 2), 2).
    assert.equal(worker.commanderCount, 2);
  });

  it("gives a non-Worker Cluster AI one Worker minion", () => {
    const { war, teamInfo, worker } = warWith({
      faction: CLUSTER,
      settings: { bossCommanders: 4 },
    });
    population.populate(war, teamInfo);
    assert.equal(worker.minions.length, 1);
    assert.equal(worker.minions[0].name, "Worker");
    // 1 + floor(4 / 2).
    assert.equal(worker.minions[0].commanderCount, 3);
  });

  it("fails the war when a minion pool is empty", () => {
    const empty = factions().map(() => ({ minions: [] }));
    const { war, teamInfo } = warWith({ factions: empty });
    assert.equal(population.populate(war, teamInfo).failed, true);
  });

  it("fails the war on an unknown brain", () => {
    const { war, teamInfo } = warWith({
      brains: { aiByRace: {}, ai: "Bogus", aiAlly: "Titans" },
    });
    assert.equal(population.populate(war, teamInfo).failed, true);
  });

  it("adds foes carrying the worker's tech, and Queller's FFA tags", () => {
    const { war, teamInfo, worker } = warWith({
      settings: { ffaChance: 100 },
      brains: { aiByRace: {}, ai: "Queller", aiAlly: "Titans" },
    });
    population.populate(war, teamInfo);

    assert.equal(worker.foes.length, 1);
    const foe = worker.foes[0];
    assert.equal(foe.faction, 2);
    // round((1 + 1) / 2) at distance 1.
    assert.equal(foe.commanderCount, 1);
    assert.equal(foe.typeOfBuffs, worker.typeOfBuffs);
    gwoPersonality.FFA_TAGS.forEach((tag) => {
      assert.ok(worker.personality.personality_tags.includes(tag));
      assert.ok(foe.personality.personality_tags.includes(tag));
    });
  });

  it("gives an MLA Cluster Worker foe the Cluster Worker's commanders", () => {
    const pools = factions();
    pools[CLUSTER] = { minions: [minion("Worker")] };
    const { war, teamInfo, worker } = warWith({
      factions: pools,
      settings: { ffaChance: 100, bossCommanders: 4 },
    });
    war.aiFactions = [0, CLUSTER];
    war.raceByFaction[CLUSTER] = "mla";
    population.populate(war, teamInfo);

    const foe = worker.foes[0];
    assert.equal(foe.faction, CLUSTER);
    // 1 + floor(4 / 2), not round((1 + 1) / 2).
    assert.equal(foe.commanderCount, 3);
  });

  it("fails the war when a foe's pool is empty", () => {
    const pools = factions();
    pools[2] = { minions: [] };
    const { war, teamInfo } = warWith({
      factions: pools,
      settings: { ffaChance: 100 },
    });
    assert.equal(population.populate(war, teamInfo).failed, true);
  });

  it("gives a Penchant ally a penchant of its own", () => {
    const { war, teamInfo, worker } = warWith({
      settings: { alliedCommanderChance: 100 },
      brains: { aiByRace: {}, ai: "Titans", aiAlly: "Penchant" },
    });
    population.populate(war, teamInfo);

    const ally = worker.ally;
    assert.equal(typeof ally.penchantName, "string");
    gwoAI.penchantTags(ally.penchantName).forEach((tag) => {
      assert.ok(ally.personality.personality_tags.includes(tag));
    });
    assert.ok(!ally.personality.personality_tags.includes("queller"));
  });

  it("draws each Penchant AI's penchant for the race it fights as", () => {
    const { war, teamInfo, boss, worker, guardian } = warWith({
      settings: { alliedCommanderChance: 100 },
      brains: { aiByRace: {}, ai: "Penchant", aiAlly: "Penchant" },
    });
    [boss, worker, guardian].forEach((ai) => {
      ai.race = "legion";
    });
    war.raceByFaction = { 0: "legion", 2: "legion" };
    const penchants = mock.method(gwoAI, "penchants", () => ({
      penchantName: "",
      penchants: [],
    }));
    try {
      population.populate(war, teamInfo);
      const races = penchants.mock.calls.map((call) => call.arguments[1]);

      assert.ok(races.includes("legion"), races.join());
      // The ally fights as the player's race: MLA here.
      assert.ok(races.includes("mla"), races.join());
      assert.equal(worker.ally.race, "mla");
    } finally {
      penchants.mock.restore();
    }
  });

  it("gives an ally the queller tag on the Queller brain alone", () => {
    const tagsOn = (brain) => {
      const { war, teamInfo, worker } = warWith({
        settings: { alliedCommanderChance: 100 },
        brains: { aiByRace: {}, ai: "Titans", aiAlly: brain },
      });
      population.populate(war, teamInfo);
      return worker.ally.personality.personality_tags;
    };

    assert.ok(tagsOn("Queller").includes("queller"));
    assert.ok(!tagsOn("Titans").includes("queller"));
  });

  it("gives an ally no economy of its own, unless the start card forbids allies", () => {
    const allowed = warWith({ settings: { alliedCommanderChance: 100 } });
    population.populate(allowed.war, allowed.teamInfo);
    const ally = allowed.worker.ally;
    assert.equal(ally.faction, 3);
    assert.equal(ally.race, "mla");
    assert.equal(ally.econ_rate, undefined);
    assert.ok(ally.personality);

    const forbidden = warWith({
      settings: { alliedCommanderChance: 100 },
      startCardBreaksAllies: true,
    });
    population.populate(forbidden.war, forbidden.teamInfo);
    assert.equal(forbidden.worker.ally, undefined);
  });

  it("raises the water on Foundation worker planets without Shared Systems", () => {
    const plain = warWith({ faction: 1 });
    population.populate(plain.war, plain.teamInfo);
    const workerPlanet = plain.stars[2].system().planets[0].generator;
    assert.equal(workerPlanet.shuffleLandingZones, true);
    assert.equal(workerPlanet.waterHeight, 50);
    assert.equal(
      plain.stars[3].system().planets[0].generator.waterHeight,
      undefined
    );

    const shared = warWith({ faction: 1, sharedSystems: true });
    population.populate(shared.war, shared.teamInfo);
    assert.equal(
      shared.stars[2].system().planets[0].generator.waterHeight,
      undefined
    );
  });
});

describe("giveRace", () => {
  it("records MLA and keeps the commander", () => {
    const ai = { commander: "/pa/units/commanders/x/x.json" };
    population.giveRace(gwoRng.create("race"), ai, "mla", false);
    assert.equal(ai.race, "mla");
    assert.equal(ai.commander, "/pa/units/commanders/x/x.json");
  });
});

describe("brainForRace", () => {
  it("falls back to the war-wide brain for each side", () => {
    const brains = { aiByRace: {}, ai: "Queller", aiAlly: "Titans" };
    assert.equal(population.brainForRace(brains, "mla", "enemy"), "Queller");
    assert.equal(population.brainForRace(brains, "mla", "ally"), "Titans");
  });
});

// warWith's stars: 0 the origin, 1 the Guardians, 2 a worker, 3 the boss, 4
// neutral. By default the boss is reachable without the worker's star.
function replicateWar(options) {
  const opts = options || {};
  const built = warWith(opts);
  const edges = opts.edges || [
    [0, 1],
    [0, 2],
    [0, 4],
    [4, 3],
    [2, 3],
  ];
  const neighbors = {};
  edges.forEach(([a, b]) => {
    (neighbors[a] = neighbors[a] || []).push(b);
    (neighbors[b] = neighbors[b] || []).push(a);
  });
  built.war.galaxy.neighborsMap = () => neighbors;
  built.war.galaxy.origin = () => 0;
  built.war.sizeIndex = 3;
  built.war.replicateActive = opts.replicateActive !== false;
  return built;
}

describe("Replicate stars", () => {
  const shipped = replicateStars.counts.slice();

  beforeEach(() => {
    gwoRaces.reset();
    gwoRaces.registerShipped();
    replicateStars.counts[3] = 1;
  });

  afterEach(() => {
    replicateStars.counts.splice(0, replicateStars.counts.length, ...shipped);
    gwoRaces.reset();
  });

  it("turn a faction worker into Replicate armies at boss strength", () => {
    const { war, teamInfo, worker } = replicateWar({
      settings: {
        landAnywhereChance: 100,
        eradicationModeChance: 100,
        ffaChance: 100,
        alliedCommanderChance: 100,
      },
      brains: { aiByRace: {}, ai: "Penchant", aiAlly: "Titans" },
    });
    worker.team = 0;

    const outcome = population.populate(war, teamInfo);

    assert.deepEqual(outcome.replicateStars, [2]);
    assert.equal(worker.race, "replicate");
    assert.equal(
      worker.commander,
      "/pa/units/commanders/replicate_commander_1/replicate_commander_1.json"
    );
    assert.equal(worker.name, "Replicate");
    assert.equal(worker.character, "!LOC:Unknown");
    assert.deepEqual(worker.color, [
      [255, 255, 255],
      [255, 192, 203],
    ]);
    // bossCommanders, 2, for one player.
    assert.equal(worker.commanderCount, 2);
    [
      "team",
      "foes",
      "ally",
      "penchantName",
      "landAnywhere",
      "suddenDeath",
      "bountyMode",
      "eradicationMode",
      "eradicationModeSubCommanders",
      "eradicationModeFactories",
      "eradicationModeFabbers",
    ].forEach((key) => {
      assert.equal(Object.hasOwn(worker, key), false, key);
    });
    // Penchant runs no Replicate, so it fights on TITANS, at the furthest
    // star's economy and buffs.
    assert.ok(worker.personality.personality_tags.includes("GalacticWar"));
    assert.ok(
      !worker.personality.personality_tags.some((tag) =>
        tag.startsWith("Penchant")
      )
    );
    assert.ok(worker.econ_rate >= 1.3 * 0.9);
    assert.equal(worker.typeOfBuffs.length, 1);
  });

  it("field the difficulty's boss commanders for every player", () => {
    const { war, teamInfo, worker } = replicateWar({ playerCount: 2 });

    population.populate(war, teamInfo);

    assert.equal(worker.commanderCount, 4);
  });

  it("field a boss's minions, every one a Replicate army", () => {
    const { war, teamInfo, worker, boss } = replicateWar();

    population.populate(war, teamInfo);

    // 1 + 0.5 * 3, the furthest star's distance; the worker's own star is at 1.
    assert.equal(worker.minions.length, 2);
    assert.equal(worker.minions.length, boss.minions.length);
    worker.minions.forEach((army) => {
      assert.equal(army.race, "replicate");
      assert.equal(
        army.commander,
        "/pa/units/commanders/replicate_commander_1/replicate_commander_1.json"
      );
      assert.equal(army.name, "Replicate");
      assert.equal(army.character, "!LOC:Unknown");
      assert.deepEqual(army.color, worker.color);
      assert.equal(army.commanderCount, undefined);
      assert.ok(army.personality.personality_tags.includes("GalacticWar"));
      assert.ok(army.econ_rate >= 1);
    });
  });

  it("field a boss's minions for every player", () => {
    const { war, teamInfo, worker } = replicateWar({ playerCount: 2 });

    population.populate(war, teamInfo);

    assert.equal(worker.minions.length, 5);
  });

  it("field no minions where a boss has none", () => {
    const { war, teamInfo, worker, boss } = replicateWar({
      settings: { mandatoryMinions: 0, minionMod: "0.3" },
    });

    population.populate(war, teamInfo);

    assert.equal(boss.minions, undefined);
    assert.equal(worker.minions, undefined);
  });

  it("field separate minion armies on a Cluster star, not one stack", () => {
    const { war, teamInfo, worker, boss } = replicateWar({ faction: CLUSTER });

    population.populate(war, teamInfo);

    assert.equal(boss.minions.length, 1);
    assert.equal(boss.minions[0].commanderCount, 2);
    assert.equal(worker.minions.length, 2);
    worker.minions.forEach((army) => {
      assert.equal(army.name, "Replicate");
      assert.equal(army.race, "replicate");
      assert.equal(army.commanderCount, undefined);
    });
  });

  it("never take the Guardians, a boss, or the only way to one", () => {
    const { war, teamInfo, worker, guardian, boss } = replicateWar({
      edges: [
        [0, 1],
        [0, 2],
        [2, 3],
        [0, 4],
      ],
    });

    const outcome = population.populate(war, teamInfo);

    assert.deepEqual(outcome.replicateStars, []);
    assert.notEqual(worker.race, "replicate");
    assert.equal(guardian.name, "The Guardians");
    assert.equal(boss.boss, true);
  });

  it("are not placed without Replicate AI, or at a size whose count is zero", () => {
    const inactive = replicateWar({ replicateActive: false });
    assert.deepEqual(
      population.populate(inactive.war, inactive.teamInfo).replicateStars,
      []
    );
    assert.notEqual(inactive.worker.race, "replicate");

    replicateStars.counts[3] = 0;
    const zero = replicateWar();
    assert.deepEqual(
      population.populate(zero.war, zero.teamInfo).replicateStars,
      []
    );
    assert.notEqual(zero.worker.race, "replicate");
  });

  it("draw only from the war's replicate stream", () => {
    const { war, teamInfo } = replicateWar();
    const paths = [];
    war.rng = recordStreams(war.rng, "", paths);

    population.populate(war, teamInfo);

    assert.deepEqual(
      [...new Set(paths)].filter((path) => path.startsWith("replicate")),
      [
        "replicate",
        "replicate/pick",
        "replicate/star.2",
        "replicate/star.2/commander",
        "replicate/star.2/minion.0",
        "replicate/star.2/minion.0/commander",
        "replicate/star.2/minion.1",
        "replicate/star.2/minion.1/commander",
      ]
    );
  });
});
