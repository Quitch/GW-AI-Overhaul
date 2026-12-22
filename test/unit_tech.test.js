"use strict";

// Unit tests for gw_play/unit_tech.js, which applies an army's tech and writes
// the tech file, and shared/unit_tech.js, which reads it. The specs referee
// runs for real, so the two halves of the recorder are tested together.

const { describe, it, beforeEach, afterEach } = require("node:test");
const assert = require("node:assert/strict");
const path = require("node:path");
const { MOD_ROOT, loadCouiModule } = require("../scripts/lib/amd-loader.js");
const { createGlobalStubs } = require("../scripts/lib/global-stubs.js");
const { loadAllCards } = require("../scripts/lib/card-probe.js");
const {
  createCapturingInventory,
  recordInto,
} = require("../scripts/lib/capturing-inventory.js");

const gwoSpecs = loadCouiModule(MOD_ROOT + "/gw_play/specs.js");
const unitTech = loadCouiModule(MOD_ROOT + "/shared/unit_tech.js");
const builder = loadCouiModule(MOD_ROOT + "/gw_play/unit_tech.js");

const TAG = ".player";
const TANK = "/pa/units/land/tank/tank.json";
const GUN = "/pa/units/land/tank/tank_gun.json";
const SHELL = "/pa/units/land/tank/tank_shell.json";
const BOT = "/pa/units/land/bot/bot.json";

// Tagged as gw_play/spec_cache.js tags them.
const tankFiles = () => ({
  [TANK + TAG]: {
    unit_types: ["UNITTYPE_Tank"],
    max_health: 100,
    build_metal_cost: 200,
    navigation: { move_speed: 10, brake: 20 },
    tools: [{ spec_id: GUN + TAG }],
  },
  [GUN + TAG]: { max_range: 100, rate_of_fire: 1, ammo_id: SHELL + TAG },
  [SHELL + TAG]: { damage: 10, splash_damage: 0 },
  [BOT + TAG]: { unit_types: ["UNITTYPE_Bot"], max_health: 50 },
});

const mod = (file, at, op, value) => ({ file, path: at, op, value });
const from = (card, entry) => ({ ...entry, card });

const techOf = (files, mods, retagMods) => {
  builder.apply(gwoSpecs, files, TAG, mods, retagMods || []);
  return files[unitTech.fileFor(TAG)];
};

describe("the tech file", () => {
  it("names the units tech changed, with the change in percent, and no others", () => {
    assert.deepEqual(
      techOf(tankFiles(), [
        mod(TANK, "max_health", "multiply", 1.5),
        mod(TANK, "navigation.move_speed", "multiply", 1.2),
        mod(TANK, "navigation.brake", "multiply", 1.44),
        mod(TANK, "build_metal_cost", "multiply", 0.75),
      ]),
      { [TANK]: { health: 50, speed: 20, cost: -25 } }
    );
  });

  it("applies the mods", () => {
    const files = tankFiles();
    techOf(files, [mod(TANK, "max_health", "multiply", 1.5)]);
    assert.equal(files[TANK + TAG].max_health, 150);
  });

  it("is written empty for an army with no tech", () => {
    assert.deepEqual(techOf(tankFiles(), []), {});
  });

  it("finds a change to a unit's weapon and to that weapon's ammo", () => {
    assert.deepEqual(
      techOf(tankFiles(), [
        mod(GUN, "max_range", "multiply", 1.1),
        mod(SHELL, "damage", "multiply", 1.25),
        mod(SHELL, "splash_damage", "multiply", 1.25),
      ]),
      { [TANK]: { range: 10, damage: 25 } }
    );
  });

  it("finds a change that a mod reaches through a reference", () => {
    assert.deepEqual(
      techOf(tankFiles(), [
        mod(TANK, "tools.0.spec_id.ammo_id.damage", "multiply", 2),
      ]),
      { [TANK]: { damage: 100 } }
    );
  });

  it("tells the cost of a launcher from the cost of the missile it builds", () => {
    const files = tankFiles();
    files[TANK + TAG].buildable_projectiles = [SHELL + TAG];
    files[SHELL + TAG].build_metal_cost = 500;
    assert.deepEqual(
      techOf(files, [
        mod(TANK, "build_metal_cost", "multiply", 0.75),
        mod(SHELL, "build_metal_cost", "multiply", 0.5),
        mod(SHELL, "max_health", "replace", 5),
      ]),
      { [TANK]: { cost: -25, missileCost: -50, other: true } }
    );
  });

  it("does not count the cost of ammo that the unit does not build", () => {
    const files = tankFiles();
    files[SHELL + TAG].build_metal_cost = 500;
    assert.deepEqual(
      techOf(files, [mod(SHELL, "build_metal_cost", "multiply", 0.5)]),
      {}
    );
  });

  it("leaves out a self-destruct weapon's ammo on a unit made with a death weapon", () => {
    const blast = "/pa/units/land/tank/tank_blast.json";
    const made = () => {
      const files = tankFiles();
      files[GUN + TAG].self_destruct = true;
      files[blast + TAG] = { damage: 1000 };
      return files;
    };
    const shell = mod(SHELL, "damage", "multiply", 10);

    const files = made();
    files[TANK + TAG].death_weapon = { ground_ammo_spec: blast + TAG };
    assert.deepEqual(techOf(files, [shell]), {});

    const given = techOf(made(), [
      shell,
      mod(TANK, "death_weapon.ground_ammo_spec", "replace", blast + TAG),
    ]);
    assert.deepEqual(given, { [TANK]: { damage: 900, other: true } });
  });

  it("reads a file that a mod adds to the battle's", () => {
    const newShell = "/pa/units/land/tank/tank_shell_new.json";
    assert.deepEqual(
      techOf(tankFiles(), [
        mod(GUN, "ammo_id", "clone", newShell),
        mod(GUN, "ammo_id", "replace", newShell),
        mod(GUN, "ammo_id", "tag"),
        mod(newShell, "damage", "multiply", 2),
      ]),
      { [TANK]: { damage: 100, other: true } }
    );
  });

  it("finds a change to a missile a launcher builds and to a death weapon", () => {
    const files = tankFiles();
    files[TANK + TAG].buildable_projectiles = [SHELL + TAG];
    files[TANK + TAG].tools = [];
    files[BOT + TAG].death_weapon = { ground_ammo_spec: SHELL + TAG };
    assert.deepEqual(techOf(files, [mod(SHELL, "damage", "multiply", 2)]), {
      [TANK]: { damage: 100 },
      [BOT]: { damage: 100 },
    });
  });

  it("reads a weapon whose ammo is a list", () => {
    const files = tankFiles();
    files[GUN + TAG].ammo_id = [{ id: SHELL + TAG }];
    assert.deepEqual(techOf(files, [mod(SHELL, "damage", "multiply", 2)]), {
      [TANK]: { damage: 100 },
    });
  });

  it("does not follow a unit to the units it builds, replaces, or leaves behind", () => {
    const files = tankFiles();
    Object.assign(files[TANK + TAG], {
      replaceable_units: [BOT + TAG],
      factory: { initial_build_spec: BOT + TAG },
      spawn_unit_on_death: BOT + TAG,
    });
    assert.deepEqual(techOf(files, [mod(BOT, "max_health", "multiply", 2)]), {
      [BOT]: { health: 100 },
    });
  });

  it("takes several changes to one value together", () => {
    assert.deepEqual(
      techOf(tankFiles(), [
        mod(TANK, "max_health", "multiply", 1.5),
        mod(TANK, "max_health", "multiply", 1.5),
      ]),
      { [TANK]: { health: 125 } }
    );
  });

  it("leaves out a unit whose changes cancel or change nothing", () => {
    assert.deepEqual(
      techOf(tankFiles(), [
        mod(TANK, "max_health", "multiply", 2),
        mod(TANK, "max_health", "multiply", 0.5),
        mod(BOT, "max_health", "replace", 50),
        mod(BOT, "build_metal_cost", "multiply", 0.5),
      ]),
      {}
    );
  });

  it("gives no percentage where the weapons differ or the old value had none", () => {
    const files = tankFiles();
    const second = "/pa/units/land/tank/tank_gun_2.json";
    files[second + TAG] = { max_range: 50 };
    files[TANK + TAG].tools.push({ spec_id: second + TAG });
    assert.deepEqual(
      techOf(files, [
        mod(GUN, "max_range", "multiply", 1.1),
        mod(second, "max_range", "multiply", 1.5),
        mod(SHELL, "splash_damage", "replace", 20),
      ]),
      { [TANK]: { range: true, damage: true } }
    );
  });

  it("files a change it has no stat for under other", () => {
    assert.deepEqual(
      techOf(tankFiles(), [mod(TANK, "unit_types", "push", "UNITTYPE_X")]),
      { [TANK]: { other: true } }
    );
  });

  it("does not count a change of name, look, or sound", () => {
    assert.deepEqual(
      techOf(tankFiles(), [
        mod(TANK, "display_name", "replace", "X"),
        mod(TANK, "si_name", "replace", "X"),
        mod(TANK, "audio.loops.build", "replace", "X"),
        mod(TANK, "tools.0.muzzle_bone", "replace", "X"),
      ]),
      {}
    );
  });

  it("does not count a building's footprint", () => {
    assert.deepEqual(
      techOf(tankFiles(), [mod(TANK, "placement_size", "replace", [50, 50])]),
      {}
    );
  });

  it("reads ammo_demand by what fed the weapon before the tech", () => {
    const useOf = (source) => {
      const files = tankFiles();
      Object.assign(files[GUN + TAG], {
        ammo_source: source,
        ammo_demand: 100,
      });
      return techOf(files, [
        mod(GUN, "ammo_demand", "multiply", 0.5),
        mod(GUN, "ammo_source", "replace", "time"),
      ])[TANK];
    };
    assert.deepEqual(useOf("energy"), { energy: -50, other: true });
    assert.deepEqual(useOf("metal"), { metal: -50, other: true });
    assert.deepEqual(useOf("factory"), { other: true });
  });

  it("reads ammo_demand by its new source on a weapon that had none", () => {
    assert.deepEqual(
      techOf(tankFiles(), [
        mod(GUN, "ammo_source", "replace", "energy"),
        mod(GUN, "ammo_demand", "replace", 300),
      ]),
      { [TANK]: { energy: true, other: true } }
    );
  });

  it("reads ammo_capacity with ammo_demand as energy use, and alone as other", () => {
    const energyGun = () => {
      const files = tankFiles();
      Object.assign(files[GUN + TAG], {
        ammo_source: "energy",
        ammo_demand: 100,
        ammo_capacity: 40,
      });
      return files;
    };
    const capacity = mod(GUN, "ammo_capacity", "multiply", 0.25);
    assert.deepEqual(
      techOf(energyGun(), [
        capacity,
        mod(GUN, "ammo_demand", "multiply", 0.25),
      ]),
      { [TANK]: { energy: -75 } }
    );
    assert.deepEqual(techOf(energyGun(), [capacity]), {
      [TANK]: { other: true },
    });
  });

  it("does not count the mods that make a unit a commander", () => {
    const conversion = Object.assign(mod(TANK, "max_health", "multiply", 5), {
      exact: true,
    });
    assert.deepEqual(techOf(tankFiles(), [conversion]), {});
    assert.deepEqual(
      techOf(tankFiles(), [
        conversion,
        mod(TANK, "max_health", "multiply", 1.5),
      ]),
      { [TANK]: { health: 50 } }
    );
  });
});

describe("the tech file, for a unit with a base_spec", () => {
  const BASE = "/pa/units/commanders/base/base.json";
  const COMMANDER = "/pa/units/commanders/one/one.json";

  const commanderFiles = (own) => ({
    [BASE + TAG]: {
      unit_types: ["UNITTYPE_Commander"],
      max_health: 1000,
      storage: { metal: 100 },
      tools: [{ spec_id: GUN + TAG }],
    },
    [COMMANDER + TAG]: Object.assign({ base_spec: BASE }, own),
    [GUN + TAG]: { max_range: 100 },
  });
  const onlyCommander = (stats) => stats[COMMANDER];

  it("hands down a change to the base and to the base's weapon", () => {
    assert.deepEqual(
      onlyCommander(
        techOf(commanderFiles(), [
          mod(BASE, "max_health", "multiply", 2),
          mod(GUN, "max_range", "multiply", 1.5),
        ])
      ),
      { health: 100, range: 50 }
    );
  });

  it("does not hand down a value the unit sets itself", () => {
    assert.equal(
      onlyCommander(
        techOf(commanderFiles({ max_health: 1200 }), [
          mod(BASE, "max_health", "multiply", 2),
        ])
      ),
      undefined
    );
  });

  it("does not hand down a change to a list that the unit has its own of", () => {
    const sight = (radius) => ({ radius, channel: "sight" });
    const files = commanderFiles({
      recon: { observer: { items: [sight(80)] } },
    });
    files[BASE + TAG].recon = {
      observer: { items: [sight(100), sight(200)] },
    };
    assert.equal(
      onlyCommander(
        techOf(files, [
          mod(BASE, "recon.observer.items.1.radius", "multiply", 2),
        ])
      ),
      undefined
    );
  });

  it("ends at a base_spec that loops", () => {
    const files = commanderFiles();
    files[BASE + TAG].base_spec = COMMANDER;
    assert.deepEqual(
      onlyCommander(techOf(files, [mod(GUN, "max_range", "multiply", 1.5)])),
      { range: 50 }
    );
  });

  it("keeps what the base had changed when a later mod flattens the unit", () => {
    const files = commanderFiles();
    const stats = techOf(files, [
      mod(BASE, "max_health", "multiply", 2),
      mod(COMMANDER, "storage.metal", "multiply", 3),
      mod(BASE, "storage.metal", "add", 1),
    ]);
    assert.equal(files[COMMANDER + TAG].max_health, 2000);
    assert.deepEqual(onlyCommander(stats), { health: 100, storage: 200 });
  });

  it("reads a base_spec that is tagged", () => {
    const files = commanderFiles();
    files[COMMANDER + TAG].base_spec = BASE + TAG;
    assert.deepEqual(
      onlyCommander(techOf(files, [mod(BASE, "max_health", "multiply", 2)])),
      { health: 100 }
    );
  });
});

describe("the icons of an army's units", () => {
  const BASE = "/pa/units/land/base/base.json";
  const HEAVY = "/pa/units/land/heavy/heavy.json";
  const LIGHT = "/pa/units/land/light/light.json";
  const health = (file) => mod(file, "max_health", "multiply", 2);

  // LIGHT sets its own health, so a change to the base's passes it by.
  const familyFiles = (base) => ({
    [HEAVY + TAG]: { base_spec: BASE },
    [BASE + TAG]: Object.assign(
      { unit_types: ["UNITTYPE_Tank"], max_health: 10 },
      base
    ),
    [LIGHT + TAG]: { base_spec: BASE, max_health: 5 },
  });
  const iconsOf = (files) =>
    [HEAVY, BASE, LIGHT].map((unit) => files[unit + TAG].si_name);

  it("marks a changed unit's, by its file's name or the icon it names", () => {
    const files = tankFiles();
    files[BOT + TAG].si_name = "robot";
    techOf(files, [health(TANK), health(BOT)]);
    assert.equal(files[TANK + TAG].si_name, "tank_gwo_tech1");
    assert.equal(files[BOT + TAG].si_name, "robot_gwo_tech1");
  });

  it("leaves an unchanged unit's, and an army's that has no tech", () => {
    const files = tankFiles();
    techOf(files, [health(TANK)]);
    assert.equal(files[BOT + TAG].si_name, undefined);

    const untouched = tankFiles();
    techOf(untouched, []);
    assert.equal(untouched[TANK + TAG].si_name, undefined);
  });

  it("does not hand a base's mark down", () => {
    const named = familyFiles({ si_name: "family" });
    techOf(named, [health(BASE)]);
    assert.deepEqual(iconsOf(named), [
      "family_gwo_tech1",
      "family_gwo_tech1",
      "family",
    ]);

    const unnamed = familyFiles();
    techOf(unnamed, [health(BASE)]);
    assert.deepEqual(iconsOf(unnamed), [
      "heavy_gwo_tech1",
      "base_gwo_tech1",
      "light",
    ]);
  });

  it("marks the icon that a retag gives, and does not count the retag", () => {
    const files = tankFiles();
    const tech = techOf(
      files,
      [health(TANK)],
      [
        mod(TANK, "si_name", "replace", "commander"),
        mod(BOT, "unit_types", "push", "UNITTYPE_Custom1"),
      ]
    );
    assert.equal(files[TANK + TAG].si_name, "commander_gwo_tech1");
    assert.deepEqual(tech, { [TANK]: { health: 100 } });
    assert.deepEqual(files[BOT + TAG].unit_types, [
      "UNITTYPE_Bot",
      "UNITTYPE_Custom1",
    ]);
  });
});

describe("the level of a unit's mark", () => {
  const BASE = "/pa/units/land/base/base.json";
  const levelOf = (files, mods, unit = TANK) => {
    techOf(files, mods);
    const icon = files[unit + TAG].si_name;
    return icon ? Number(icon.slice(-1)) : 0;
  };
  const health = mod(TANK, "max_health", "multiply", 2);
  const range = mod(GUN, "max_range", "multiply", 2);
  const damage = mod(SHELL, "damage", "multiply", 2);
  const cost = mod(TANK, "build_metal_cost", "multiply", 0.5);
  const speed = mod(TANK, "navigation.move_speed", "multiply", 2);

  it("counts a card once, however much of the unit it changes", () => {
    assert.equal(
      levelOf(tankFiles(), [from("a", health), from("a", damage)]),
      1
    );
  });

  it("counts the cards behind the unit, its weapon, and its ammo", () => {
    assert.equal(
      levelOf(tankFiles(), [
        from("a", health),
        from("b", range),
        from("c", damage),
      ]),
      3
    );
  });

  it("counts two cards that change one value", () => {
    assert.equal(
      levelOf(tankFiles(), [from("a", health), from("b", health)]),
      2
    );
  });

  it("goes no higher than the last level the atlas has", () => {
    const mods = [health, range, damage, cost, speed].map((entry, index) =>
      from("card " + index, entry)
    );
    assert.equal(levelOf(tankFiles(), mods.slice(0, 4)), 4);
    assert.equal(levelOf(tankFiles(), mods), 4);
    assert.equal(unitTech.ICON_LEVELS, 4);
  });

  it("counts the mods that name no card as one", () => {
    assert.equal(levelOf(tankFiles(), [health, range]), 1);
    assert.equal(levelOf(tankFiles(), [health, range, from("a", cost)]), 2);
  });

  it("does not count a card whose change does not show", () => {
    assert.equal(
      levelOf(tankFiles(), [
        from("a", health),
        from("b", mod(TANK, "display_name", "replace", "X")),
        from("c", mod(BOT, "max_health", "multiply", 2)),
      ]),
      1
    );
  });

  it("counts what changed the base of a unit, but not what the unit sets", () => {
    const family = () => ({
      [BASE + TAG]: { unit_types: ["UNITTYPE_Tank"], max_health: 10 },
      [TANK + TAG]: { base_spec: BASE, build_metal_cost: 5 },
    });
    const baseHealth = from("a", mod(BASE, "max_health", "multiply", 2));
    assert.equal(levelOf(family(), [baseHealth, from("b", cost)]), 2);

    const own = family();
    own[TANK + TAG].max_health = 50;
    assert.equal(levelOf(own, [baseHealth, from("b", cost)]), 1);
  });

  it("keeps the count of a unit that a later card flattens", () => {
    const files = {
      [BASE + TAG]: {
        unit_types: ["UNITTYPE_Tank"],
        max_health: 10,
        storage: { metal: 5 },
      },
      [TANK + TAG]: { base_spec: BASE },
    };
    const mods = [
      from("a", mod(BASE, "max_health", "multiply", 2)),
      from("b", mod(TANK, "storage.metal", "multiply", 2)),
      from("c", mod(BASE, "max_health", "multiply", 2)),
    ];
    assert.equal(levelOf(files, mods), 2);
    assert.equal(files[BASE + TAG].si_name, "base_gwo_tech2");
  });
});

// A stat table that filed a card's whole effect as cosmetic would hide the
// card's units.
describe("every card's changes", () => {
  it("each shipped card shows at least one of the units it changes", () => {
    const hidden = [];
    let checked = 0;
    for (const [file, card] of loadAllCards().byFile) {
      const mods = [];
      const inventory = createCapturingInventory({
        capture: { addMods: recordInto(mods) },
      });
      try {
        card.buff(inventory);
      } catch {
        continue;
      }
      const changed = mods.filter((entry) => entry.op !== "tag");
      if (!changed.length) {
        continue;
      }
      checked += 1;
      // Every file stands for a unit that holds whatever the mods look for.
      const files = {};
      for (const entry of changed) {
        files[entry.file + TAG] = { unit_types: ["UNITTYPE_X"] };
      }
      for (const entry of changed) {
        const selector = /\[layer=(\w+),channel=(\w+)\]/.exec(entry.path);
        const at = entry.path.replace(/\[[^\]]*\]/, "0").split(".");
        let spec = files[entry.file + TAG];
        at.slice(0, -1).forEach((segment, index) => {
          spec[segment] =
            spec[segment] || (/^\d+$/.test(at[index + 1]) ? [] : {});
          spec = spec[segment];
        });
        if (selector) {
          Object.assign(spec, { layer: selector[1], channel: selector[2] });
        }
        if (spec[at.at(-1)] === undefined && typeof entry.value === "number") {
          spec[at.at(-1)] = 7;
        }
      }
      if (!Object.keys(techOf(files, changed)).length) {
        hidden.push(path.basename(file));
      }
    }
    assert.ok(checked > 100, `only ${checked} cards checked`);
    assert.deepEqual(hidden, []);
  });
});

describe("shared/unit_tech.js", () => {
  const stubs = createGlobalStubs();
  beforeEach(() => stubs.setGlobal("loc", (key) => key.replace("!LOC:", "")));
  afterEach(() => stubs.restoreGlobals());

  it("splits an army's spec id into the unit and its tag", () => {
    assert.deepEqual(unitTech.split(TANK + ".ai0"), {
      unit: TANK,
      tag: ".ai0",
    });
  });

  it("answers null for a spec with no tag, and for none", () => {
    assert.equal(unitTech.split(TANK), null);
    assert.equal(unitTech.split(undefined), null);
  });

  it("lists the stats in a fixed order, with a sign, or bare without a number", () => {
    assert.equal(
      unitTech.textFor({ other: true, cost: -25, damage: true, health: 50 }),
      "Tech: Health\u00a0+50%, Damage, Cost\u00a0-25%, Abilities"
    );
  });

  it("is empty for a unit tech left alone", () => {
    assert.equal(unitTech.textFor(undefined), "");
  });

  it("has a label for every stat the builder writes", () => {
    const launched = ["build_metal_cost", "ammo_demand"];
    const written = Object.keys(
      techOf(
        {
          [SHELL + TAG]: {
            build_metal_cost: 1,
            ammo_source: "metal",
            ammo_demand: 1,
          },
          [TANK + TAG]: {
            unit_types: ["UNITTYPE_X"],
            max_health: 1,
            navigation: { move_speed: 1 },
            damage: 1,
            rate_of_fire: 1,
            max_range: 1,
            recon: { observer: { items: [{ radius: 1 }] } },
            construction_demand: { metal: 1 },
            factory_cooldown_time: 1,
            build_metal_cost: 1,
            buildable_projectiles: [SHELL + TAG],
            ammo_source: "energy",
            ammo_demand: 1,
            production: { metal: 1 },
            storage: { metal: 1 },
            guard_radius: 1,
          },
        },
        [
          "max_health",
          "navigation.move_speed",
          "damage",
          "rate_of_fire",
          "max_range",
          "recon.observer.items.0.radius",
          "construction_demand.metal",
          "factory_cooldown_time",
          "build_metal_cost",
          "ammo_demand",
          "production.metal",
          "storage.metal",
          "guard_radius",
        ]
          .map((at) => mod(TANK, at, "multiply", 2))
          .concat(launched.map((at) => mod(SHELL, at, "multiply", 2)))
      )[TANK]
    );
    assert.deepEqual(written.sort(), unitTech.STATS.slice().sort());
  });
});
