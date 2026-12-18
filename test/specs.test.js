"use strict";

// Unit tests for gw_play/specs.js. Only `mod` and `additionalSpecs` are exposed, so
// flattenBaseSpecs and orderOfOperations are reached through mod()'s behaviour.

const { describe, it, mock, afterEach } = require("node:test");
const assert = require("node:assert/strict");
const { loadCouiModule } = require("../scripts/lib/amd-loader.js");

const specs = loadCouiModule(
  "coui://ui/mods/com.pa.quitch.gwaioverhaul/gw_play/specs.js"
);
const gwoCard = loadCouiModule(
  "coui://ui/mods/com.pa.quitch.gwaioverhaul/shared/cards.js"
);

afterEach(() => {
  mock.restoreAll();
});

describe("specs.mod - basic ops", () => {
  it("replace overwrites the value at path", () => {
    const data = { "unit.json": { hp: 100 } };
    specs.mod(
      data,
      [{ file: "unit.json", path: "hp", op: "replace", value: 200 }],
      ""
    );
    assert.equal(data["unit.json"].hp, 200);
  });

  it("multiply scales a numeric value", () => {
    const data = { "unit.json": { hp: 100 } };
    specs.mod(
      data,
      [{ file: "unit.json", path: "hp", op: "multiply", value: 2 }],
      ""
    );
    assert.equal(data["unit.json"].hp, 200);
  });

  it("multiply on a non-number logs a warning and leaves the value unchanged", () => {
    const warnMock = mock.method(console, "warn", () => {});
    const data = { "unit.json": { hp: "not-a-number" } };
    specs.mod(
      data,
      [{ file: "unit.json", path: "hp", op: "multiply", value: 2 }],
      ""
    );
    assert.equal(data["unit.json"].hp, "not-a-number");
    assert.equal(warnMock.mock.callCount(), 1);
  });

  it("multiply on null logs a warning and leaves the value unchanged", () => {
    const warnMock = mock.method(console, "warn", () => {});
    const data = { "unit.json": { hp: null } };
    specs.mod(
      data,
      [{ file: "unit.json", path: "hp", op: "multiply", value: 2 }],
      ""
    );
    assert.equal(data["unit.json"].hp, null);
    assert.equal(warnMock.mock.callCount(), 1);
  });

  it("multiply on a missing path leaves it missing without a warning", () => {
    const warnMock = mock.method(console, "warn", () => {});
    const data = { "unit.json": { hp: 100 } };
    specs.mod(
      data,
      [{ file: "unit.json", path: "armor", op: "multiply", value: 2 }],
      ""
    );
    assert.deepEqual(JSON.parse(JSON.stringify(data["unit.json"])), {
      hp: 100,
    });
    assert.equal(warnMock.mock.callCount(), 0);
  });

  it("add sums a numeric value", () => {
    const data = { "unit.json": { hp: 100 } };
    specs.mod(
      data,
      [{ file: "unit.json", path: "hp", op: "add", value: 50 }],
      ""
    );
    assert.equal(data["unit.json"].hp, 150);
  });

  it("add on a nullish value sets it directly, creating the field", () => {
    const data = { "unit.json": {} };
    specs.mod(
      data,
      [{ file: "unit.json", path: "newField", op: "add", value: 5 }],
      ""
    );
    assert.equal(data["unit.json"].newField, 5);
  });

  it("merge shallow-assigns onto an existing object", () => {
    const data = { "unit.json": { audio: { found: "a" } } };
    specs.mod(
      data,
      [{ file: "unit.json", path: "audio", op: "merge", value: { lost: "b" } }],
      ""
    );
    assert.deepEqual(data["unit.json"].audio, { found: "a", lost: "b" });
  });

  it("push appends to an existing array", () => {
    const data = { "unit.json": { tags: ["a"] } };
    specs.mod(
      data,
      [{ file: "unit.json", path: "tags", op: "push", value: "b" }],
      ""
    );
    assert.deepEqual(data["unit.json"].tags, ["a", "b"]);
  });

  it("push on a missing path creates the array", () => {
    const data = { "unit.json": {} };
    specs.mod(
      data,
      [{ file: "unit.json", path: "tags", op: "push", value: "a" }],
      ""
    );
    assert.deepEqual(data["unit.json"].tags, ["a"]);
  });

  it("pull removes a matching element from an array", () => {
    const data = { "unit.json": { tags: ["a", "b", "c"] } };
    specs.mod(
      data,
      [{ file: "unit.json", path: "tags", op: "pull", value: "b" }],
      ""
    );
    assert.deepEqual(data["unit.json"].tags, ["a", "c"]);
  });

  it("wipe substitutes one substring for another, given a [from, to] pair", () => {
    const data = { "unit.json": { description: "hello world" } };
    specs.mod(
      data,
      [
        {
          file: "unit.json",
          path: "description",
          op: "wipe",
          value: ["world", "there"],
        },
      ],
      ""
    );
    assert.equal(data["unit.json"].description, "hello there");
  });

  it("prepend adds to the front of an array", () => {
    const data = { "unit.json": { tags: ["b"] } };
    specs.mod(
      data,
      [{ file: "unit.json", path: "tags", op: "prepend", value: "a" }],
      ""
    );
    assert.deepEqual(data["unit.json"].tags, ["a", "b"]);
  });

  it("multiplyOrCreate sets the value when nullish", () => {
    const data = { "unit.json": {} };
    specs.mod(
      data,
      [{ file: "unit.json", path: "mult", op: "multiplyOrCreate", value: 5 }],
      ""
    );
    assert.equal(data["unit.json"].mult, 5);
  });

  it("multiplyOrCreate multiplies when already a number", () => {
    const data = { "unit.json": { mult: 3 } };
    specs.mod(
      data,
      [{ file: "unit.json", path: "mult", op: "multiplyOrCreate", value: 5 }],
      ""
    );
    assert.equal(data["unit.json"].mult, 15);
  });

  it("tag rewrites a file reference's spec-tag suffix", () => {
    const data = { "unit.json": { ref: "other_unit.json.oldtag" } };
    specs.mod(data, [{ file: "unit.json", path: "ref", op: "tag" }], ".newtag");
    assert.equal(data["unit.json"].ref, "other_unit.json.newtag");
  });

  it("clone (pathless) deep-clones the whole spec under a new tagged key", () => {
    const data = { "unit.json": { hp: 100 } };
    specs.mod(
      data,
      [{ file: "unit.json", op: "clone", value: "unit_copy.json" }],
      ".tag1"
    );
    assert.deepEqual(data["unit_copy.json.tag1"], { hp: 100 });
    assert.notEqual(data["unit_copy.json.tag1"], data["unit.json"]); // real clone, not aliased
  });
});

describe("specs.mod - path walking", () => {
  it("auto-creates intermediate objects for a nested path", () => {
    const data = { "unit.json": {} };
    specs.mod(
      data,
      [{ file: "unit.json", path: "weapon.damage", op: "replace", value: 50 }],
      ""
    );
    assert.deepEqual(data["unit.json"].weapon, { damage: 50 });
  });

  it("addresses an existing array element by numeric index", () => {
    const data = { "unit.json": { list: [{ a: 1 }, { a: 2 }] } };
    specs.mod(
      data,
      [{ file: "unit.json", path: "list.0.a", op: "replace", value: 99 }],
      ""
    );
    assert.equal(data["unit.json"].list[0].a, 99);
    assert.equal(data["unit.json"].list[1].a, 2);
  });

  it('appends a new array element via a "+" path segment', () => {
    const data = { "unit.json": { list: [] } };
    specs.mod(
      data,
      [{ file: "unit.json", path: "list.+.a", op: "replace", value: 5 }],
      ""
    );
    assert.deepEqual(data["unit.json"].list, [{ a: 5 }]);
  });

  it("replace creates a full missing path, building an array where a segment indexes", () => {
    const data = { "unit.json": {} };
    specs.mod(
      data,
      [
        {
          file: "unit.json",
          path: "recon.observer.items.1.radius",
          op: "replace",
          value: 50,
        },
      ],
      ""
    );
    const items = data["unit.json"].recon.observer.items;
    assert.ok(Array.isArray(items), "items should be created as an array");
    assert.equal(items[1].radius, 50);
  });

  it("multiplyOrCreate sets the value along a missing array path", () => {
    const data = { "unit.json": {} };
    specs.mod(
      data,
      [
        {
          file: "unit.json",
          path: "recon.observer.items.1.radius",
          op: "multiplyOrCreate",
          value: 50,
        },
      ],
      ""
    );
    const items = data["unit.json"].recon.observer.items;
    assert.ok(Array.isArray(items), "items should be created as an array");
    assert.equal(items[1].radius, 50);
  });

  it("populates a missing index in an existing array without disturbing others", () => {
    const data = { "unit.json": { list: [{ a: 1 }] } };
    specs.mod(
      data,
      [{ file: "unit.json", path: "list.1.a", op: "replace", value: 7 }],
      ""
    );
    assert.ok(Array.isArray(data["unit.json"].list));
    assert.equal(data["unit.json"].list[0].a, 1);
    assert.equal(data["unit.json"].list[1].a, 7);
  });
});

// multiply and tag return a missing target unchanged, so a container made on
// the way to it would be left behind empty. See specs.md.
describe("specs.mod - a missing intermediate segment", () => {
  const observerItem = {
    layer: "surface_and_air",
    channel: "sight",
    shape: "capsule",
    radius: 100,
  };
  const oneObserverItem = () => ({
    recon: { observer: { items: [{ ...observerItem }] } },
  });

  it("multiply scales the observer items a unit has and adds none", () => {
    const data = { "unit.json": oneObserverItem() };
    specs.mod(
      data,
      gwoCard.mods(
        "unit.json",
        "multiply",
        gwoCard.observerPaths(2, "radius"),
        1.5
      ),
      ""
    );
    assert.deepEqual(data["unit.json"].recon.observer.items, [
      { ...observerItem, radius: 150 },
    ]);
  });

  it('multiply appends no element for a "+" segment', () => {
    const data = { "unit.json": { list: [{ a: 1 }] } };
    specs.mod(
      data,
      [{ file: "unit.json", path: "list.+.a", op: "multiply", value: 2 }],
      ""
    );
    assert.deepEqual(data["unit.json"].list, [{ a: 1 }]);
  });

  // The last segment too: a "+" or an index past the end is a missing target.
  for (const [op, path, start] of [
    ["multiply", "list.+", [1]],
    ["multiply", "list.3", [1]],
    ["tag", "list.+", ["tool.json"]],
    ["tag", "list.2", ["tool.json"]],
  ]) {
    it(`${op} on ${path} leaves the array as it was`, () => {
      mock.method(console, "warn", () => {});
      const data = { "unit.json": { list: start.slice() } };
      specs.mod(
        data,
        [{ file: "unit.json", path: path, op: op, value: 2 }],
        ".player"
      );
      assert.deepEqual(data["unit.json"].list, start);
    });
  }

  it("tag adds no tool the unit lacks, and warns as for a missing value", () => {
    const warnMock = mock.method(console, "warn", () => {});
    const data = { "unit.json": { tools: [{ spec_id: "tool.json" }] } };
    specs.mod(
      data,
      [{ file: "unit.json", path: "tools.1.spec_id", op: "tag" }],
      ".player"
    );
    assert.deepEqual(data["unit.json"].tools, [{ spec_id: "tool.json" }]);
    assert.equal(warnMock.mock.callCount(), 1);
  });

  for (const path of ["x.y.z", "x", "list.+", "list.1"]) {
    it(`clone on ${path} adds nothing to the unit, creates no copy, and warns`, () => {
      const warnMock = mock.method(console, "warn", () => {});
      const data = { "unit.json": { a: 1, list: ["tool.json"] } };
      specs.mod(
        data,
        [{ file: "unit.json", path, op: "clone", value: "/new.json" }],
        ".player"
      );
      assert.deepEqual(data["unit.json"], { a: 1, list: ["tool.json"] });
      assert.deepEqual(Object.keys(data), ["unit.json"]);
      assert.equal(warnMock.mock.callCount(), 1);
    });
  }

  // A segment the walker cannot follow makes a malformed path, not a missing
  // one, so it is still reported.
  for (const [spec, path] of [
    [{ a: 5 }, "a.b"],
    [{ list: [{ a: 1 }] }, "list.x.a"],
  ]) {
    it("multiply still reports " + path + ", which cannot be walked", () => {
      const errorMock = mock.method(console, "error", () => {});
      const data = { "unit.json": structuredClone(spec) };
      specs.mod(
        data,
        [{ file: "unit.json", path, op: "multiply", value: 2 }],
        ""
      );
      assert.deepEqual(data["unit.json"], spec);
      assert.equal(errorMock.mock.callCount(), 1);
    });
  }

  for (const [op, value] of [
    ["replace", 5],
    ["multiplyOrCreate", 5],
    ["add", 5],
    ["merge", { a: 1 }],
    ["push", 5],
    ["prepend", 5],
    ["pull", 5],
    ["wipe", ["a", "b"]],
  ]) {
    it(op + " still creates the observer item it writes to", () => {
      const data = { "unit.json": oneObserverItem() };
      specs.mod(
        data,
        [
          {
            file: "unit.json",
            path: "recon.observer.items.1.radius",
            op,
            value,
          },
        ],
        ""
      );
      const items = data["unit.json"].recon.observer.items;
      assert.equal(items.length, 2);
      assert.ok("radius" in items[1]);
    });
  }
});

describe("specs.mod - base_spec inheritance", () => {
  it("flattens an inherited base_spec onto the child before applying the mod", () => {
    const data = {
      "base.json": { hp: 100, tags: ["base"] },
      "child.json": { base_spec: "base.json", armor: 10 },
    };
    specs.mod(
      data,
      [{ file: "child.json", path: "armor", op: "replace", value: 20 }],
      ""
    );
    assert.equal(data["child.json"].hp, 100);
    assert.deepEqual(data["child.json"].tags, ["base"]);
    assert.equal(data["child.json"].armor, 20);
    assert.equal("base_spec" in data["child.json"], false);
  });

  it("gives a child modded after its base the change twice on a key it inherits", () => {
    const mods = (order) =>
      order.map((file) => ({
        file,
        path: "armor_damage_map.AT_Commander",
        op: "multiplyOrCreate",
        value: 2,
      }));
    const fresh = () => ({
      "base.json": { armor_damage_map: { AT_Commander: 1 } },
      "child.json": { base_spec: "base.json", damage: 80 },
    });

    const childFirst = fresh();
    specs.mod(childFirst, mods(["child.json", "base.json"]), "");
    assert.equal(childFirst["child.json"].armor_damage_map.AT_Commander, 2);

    const baseFirst = fresh();
    specs.mod(baseFirst, mods(["base.json", "child.json"]), "");
    assert.equal(baseFirst["child.json"].armor_damage_map.AT_Commander, 4);
  });

  describe("a child replace and a base multiply", () => {
    const fresh = () => ({
      "base.json.ai0": { max_health: 100, buildable_types: "Base" },
      "child.json.ai0": { base_spec: "base.json", model: "child" },
    });
    const baseMods = [
      { file: "base.json", path: "max_health", op: "multiply", value: 2 },
    ];
    const childMods = [
      {
        file: "child.json",
        path: "buildable_types",
        op: "replace",
        value: "Race",
      },
    ];

    it("in one call flattens the child before the multiply reaches it", () => {
      const data = fresh();
      specs.mod(data, baseMods.concat(childMods), ".ai0");
      assert.equal(data["base.json.ai0"].max_health, 200);
      assert.equal(data["child.json.ai0"].max_health, 100);
      assert.equal("base_spec" in data["child.json.ai0"], false);
    });

    it("in a second call gives the child the multiplied value it inherits", () => {
      const data = fresh();
      specs.mod(data, baseMods, ".ai0");
      assert.equal("base_spec" in data["child.json.ai0"], true);
      specs.mod(data, childMods, ".ai0");
      assert.deepEqual(data["child.json.ai0"], {
        max_health: 200,
        buildable_types: "Race",
        model: "child",
      });
      assert.equal(data["base.json.ai0"].max_health, 200);
    });
  });

  it("does not apply a first call's mods again in a second call", () => {
    const data = {
      "base.json.ai0": { max_health: 100 },
      "child.json.ai0": { base_spec: "base.json" },
    };
    specs.mod(
      data,
      [
        { file: "child.json", path: "max_health", op: "multiply", value: 2 },
        { file: "base.json", path: "max_health", op: "multiply", value: 3 },
      ],
      ".ai0"
    );
    specs.mod(
      data,
      [{ file: "child.json", path: "model", op: "replace", value: "x" }],
      ".ai0"
    );
    assert.equal(data["child.json.ai0"].max_health, 200);
    assert.equal(data["base.json.ai0"].max_health, 300);
  });

  it("lists the commander's main gun ammo before the base it inherits from", () => {
    const gwoUnit = loadCouiModule(
      "coui://ui/mods/com.pa.quitch.gwaioverhaul/shared/units.js"
    );
    const gwoGroup = loadCouiModule(
      "coui://ui/mods/com.pa.quitch.gwaioverhaul/shared/unit_groups.js"
    );
    for (const group of ["commanderAmmo", "ammo", "combatMobileAmmo"]) {
      const list = gwoGroup[group];
      const base = list.indexOf(gwoUnit.commanderAmmo);
      for (const child of ["commanderAmmoBullet", "commanderAmmoLaser"]) {
        const at = list.indexOf(gwoUnit[child]);
        assert.ok(at !== -1 && at < base, group + " lists " + child + " first");
      }
    }
  });

  it("lists the commander's air death blast before the base it inherits from", () => {
    const gwoUnit = loadCouiModule(
      "coui://ui/mods/com.pa.quitch.gwaioverhaul/shared/units.js"
    );
    const gwoGroup = loadCouiModule(
      "coui://ui/mods/com.pa.quitch.gwaioverhaul/shared/unit_groups.js"
    );
    const holding = Object.keys(gwoGroup).filter(
      (group) =>
        Array.isArray(gwoGroup[group]) &&
        gwoGroup[group].includes(gwoUnit.commanderDeathAir)
    );
    assert.ok(holding.includes("ammo"));
    for (const group of holding) {
      const list = gwoGroup[group];
      const base = list.indexOf(gwoUnit.commanderDeath);
      assert.ok(
        base === -1 || list.indexOf(gwoUnit.commanderDeathAir) < base,
        group + " lists commanderDeathAir first"
      );
    }
  });

  it("prefers the spec-tagged base variant when one exists", () => {
    const data = {
      "base.json.mytag": { hp: 200 },
      "base.json": { hp: 100 },
      "child.json": { base_spec: "base.json", armor: 5 },
    };
    specs.mod(
      data,
      [{ file: "child.json", path: "armor", op: "replace", value: 5 }],
      ".mytag"
    );
    assert.equal(data["child.json"].hp, 200);
  });

  it("child arrays fully replace base arrays rather than merging index-by-index", () => {
    const data = {
      "base.json": { ammo_id: ["a", "b", "c"] },
      "child.json": { base_spec: "base.json", ammo_id: ["x"] },
    };
    specs.mod(
      data,
      [{ file: "child.json", path: "other", op: "replace", value: 1 }],
      ""
    );
    assert.deepEqual(data["child.json"].ammo_id, ["x"]);
  });

  it("drops an unresolvable base_spec and warns, rather than throwing", () => {
    const warnMock = mock.method(console, "warn", () => {});
    const data = { "child.json": { base_spec: "missing.json", armor: 5 } };
    specs.mod(
      data,
      [{ file: "child.json", path: "armor", op: "replace", value: 10 }],
      ""
    );
    assert.equal(data["child.json"].armor, 10);
    assert.equal("base_spec" in data["child.json"], false);
    assert.equal(warnMock.mock.callCount(), 1);
  });
});

describe("specs.mod - operation ordering", () => {
  it("applies replace, then multiply, then add, regardless of input order", () => {
    const data = { "unit.json": { hp: 10 } };
    specs.mod(
      data,
      [
        { file: "unit.json", path: "hp", op: "add", value: 5 },
        { file: "unit.json", path: "hp", op: "multiply", value: 2 },
        { file: "unit.json", path: "hp", op: "replace", value: 10 },
      ],
      ""
    );
    // replace -> 10, multiply -> 20, add -> 25 (not the input order: 10*2's result +5 would
    // differ from any other application order, so this also pins the order itself)
    assert.equal(data["unit.json"].hp, 25);
  });

  // A clone is the only op that creates a spec id, so it has to run before the
  // ops that name the copy. Declared last here to prove the ordering, not luck.
  it("clones before the ops that target the copy", () => {
    const data = { "unit.json": { hp: 10 } };
    specs.mod(
      data,
      [
        { file: "copy.json", path: "hp", op: "replace", value: 50 },
        { file: "copy.json", path: "armour", op: "push", value: "plate" },
        { file: "unit.json", op: "clone", value: "copy.json" },
      ],
      ".tag1"
    );
    assert.deepEqual(data["copy.json.tag1"], { hp: 50, armour: ["plate"] });
    assert.equal(data["unit.json"].hp, 10, "the source must be left alone");
  });

  // Hoisting every replace ahead of every tag leaves the two tags adjacent, with
  // no replace between them to reset the value. Shipped pairing: killswitch and
  // the Colonel upgrade both tag the Colonel's death_weapon.ground_ammo_spec.
  it("tags a path only once when two cards tag it", () => {
    const data = { "unit.json": { ref: "stock.json.player" } };
    specs.mod(
      data,
      [
        { file: "unit.json", path: "ref", op: "replace", value: "a.json" },
        { file: "unit.json", path: "ref", op: "tag" },
        { file: "unit.json", path: "ref", op: "replace", value: "b.json" },
        { file: "unit.json", path: "ref", op: "tag" },
      ],
      ".player"
    );
    assert.equal(data["unit.json"].ref, "b.json.player");
  });

  // Mirror mode concatenates the host's mods onto the guardians' inventory, and
  // per-player tech adds every viewer's on top, so one card's mods can arrive twice.
  it("tags a path only once when one card's mods are duplicated", () => {
    const mods = [
      { file: "unit.json", path: "ref", op: "replace", value: "a.json" },
      { file: "unit.json", path: "ref", op: "tag" },
    ];
    const data = { "unit.json": { ref: "stock.json.ai0" } };
    specs.mod(data, mods.concat(mods), ".ai0");
    assert.equal(data["unit.json"].ref, "a.json.ai0");
  });
});

describe("specs.mod - malformed-mod tolerance", () => {
  it("logs and skips an unknown op without throwing or blocking later mods", () => {
    const errorMock = mock.method(console, "error", () => {});
    const data = { "unit.json": { hp: 100 } };
    specs.mod(
      data,
      [
        { file: "unit.json", path: "hp", op: "not_a_real_op", value: 1 },
        { file: "unit.json", path: "hp", op: "replace", value: 555 },
      ],
      ""
    );
    assert.equal(data["unit.json"].hp, 555);
    assert.equal(errorMock.mock.callCount(), 1);
  });

  it("logs and skips a pathless op that requires a path", () => {
    const errorMock = mock.method(console, "error", () => {});
    const data = { "unit.json": { hp: 100 } };
    specs.mod(
      data,
      [
        { file: "unit.json", op: "multiply", value: 2 },
        { file: "unit.json", path: "hp", op: "replace", value: 777 },
      ],
      ""
    );
    // The pathless multiply is a no-op; the later mod still applies.
    assert.equal(data["unit.json"].hp, 777);
    assert.equal(errorMock.mock.callCount(), 1);
  });

  it("logs and skips a mod whose intermediate path segment is not traversable", () => {
    const errorMock = mock.method(console, "error", () => {});
    const data = { "unit.json": { a: 5 } };
    specs.mod(
      data,
      [{ file: "unit.json", path: "a.b", op: "replace", value: 1 }],
      ""
    );
    // `a` is a primitive, so it can't be walked into; the mod aborts unchanged.
    assert.equal(data["unit.json"].a, 5);
    assert.equal(errorMock.mock.callCount(), 1);
  });

  it("warns and continues when the target file is missing", () => {
    const warnMock = mock.method(console, "warn", () => {});
    const data = {};
    assert.doesNotThrow(() => {
      specs.mod(
        data,
        [{ file: "missing.json", path: "hp", op: "replace", value: 1 }],
        ""
      );
    });
    assert.equal(warnMock.mock.callCount(), 1);
  });

  it("logs and skips eval, which GWO does not support", () => {
    const errorMock = mock.method(console, "error", () => {});
    const data = { "unit.json": { hp: 100, armor: 1 } };
    specs.mod(
      data,
      [
        { file: "unit.json", path: "hp", op: "eval", value: "return 5;" },
        { file: "unit.json", op: "eval", value: "attribute.hp = 5;" },
        { file: "unit.json", path: "armor", op: "replace", value: 2 },
      ],
      ""
    );
    assert.deepEqual(data["unit.json"], { hp: 100, armor: 2 });
    assert.equal(errorMock.mock.callCount(), 2);
    errorMock.mock.calls.forEach((call) => {
      assert.match(call.arguments[0], /^Invalid operation in mod /);
    });
  });

  it("catches a throwing mod and continues with the rest", () => {
    const errorMock = mock.method(console, "error", () => {});
    const data = { "unit.json": { hp: 100 } };
    specs.mod(
      data,
      [
        { file: "unit.json", path: 5, op: "replace", value: 1 },
        { file: "unit.json", path: "hp", op: "replace", value: 999 },
      ],
      ""
    );
    assert.equal(data["unit.json"].hp, 999);
    assert.equal(errorMock.mock.callCount(), 1);
    assert.match(errorMock.mock.calls[0].arguments[0], /applyMod threw/);
  });
});

describe("specs.mod - navigation pruning", () => {
  // An empty navigation object marks a structure as mobile. See specs.md.
  // The prune would delete one after the fact, so the writes are recorded.
  it("never writes navigation onto a structure for a multiply of its movement stats", () => {
    const warnMock = mock.method(console, "warn", () => {});
    const struct = { hp: 100 };
    const written = [];
    const data = {
      "struct.json": new Proxy(struct, {
        set(target, key, value) {
          written.push(key);
          target[key] = value;
          return true;
        },
      }),
    };
    specs.mod(
      data,
      gwoCard.mods("struct.json", "multiply", gwoCard.paths.navigation, 1.5),
      ""
    );
    assert.deepEqual(written, []);
    assert.deepEqual(struct, { hp: 100 });
    assert.equal(warnMock.mock.callCount(), 0);
  });

  it("removes a navigation object a later mod leaves empty", () => {
    const data = { "struct.json": { hp: 100 } };
    specs.mod(
      data,
      [
        {
          file: "struct.json",
          path: "navigation.move_speed",
          op: "replace",
          value: 10,
        },
        {
          file: "struct.json",
          path: "navigation.move_speed",
          op: "replace",
          value: undefined,
        },
      ],
      ""
    );
    assert.deepEqual(data["struct.json"], { hp: 100 });
  });

  it("removes the empty navigation a merge of nothing makes on a structure", () => {
    const data = { "struct.json": { hp: 100 } };
    specs.mod(
      data,
      [{ file: "struct.json", path: "navigation", op: "merge", value: {} }],
      ""
    );
    assert.deepEqual(data["struct.json"], { hp: 100 });
  });

  // An empty teleportable means true, so no other empty object is pruned.
  it("keeps the empty teleportable the Nomad loadout writes", () => {
    const data = { "struct.json": { hp: 100 } };
    specs.mod(
      data,
      [{ file: "struct.json", path: "teleportable", op: "replace", value: {} }],
      ""
    );
    assert.deepEqual(data["struct.json"], { hp: 100, teleportable: {} });
  });

  it("keeps a populated navigation object on a genuinely mobile unit", () => {
    const data = { "unit.json": { navigation: { move_speed: 10 } } };
    specs.mod(
      data,
      [
        {
          file: "unit.json",
          path: "navigation.move_speed",
          op: "multiply",
          value: 1.5,
        },
      ],
      ""
    );
    assert.equal("navigation" in data["unit.json"], true);
    assert.equal(data["unit.json"].navigation.move_speed, 15);
  });

  it("keeps navigation when a replace sets a real value alongside an undefined leaf", () => {
    const data = { "struct.json": { hp: 100 } };
    specs.mod(
      data,
      [
        {
          file: "struct.json",
          path: "navigation.type",
          op: "replace",
          value: "Hover",
        },
        {
          file: "struct.json",
          path: "navigation.move_speed",
          op: "multiply",
          value: 1.5,
        },
      ],
      ""
    );
    // navigation.type is a real value, so navigation must survive (JSON would only
    // drop the undefined move_speed leaf, not the whole object).
    assert.equal("navigation" in data["struct.json"], true);
    assert.equal(data["struct.json"].navigation.type, "Hover");
  });

  it("leaves an existing empty navigation untouched for a non-navigation mod", () => {
    const data = { "unit.json": { hp: 100, navigation: {} } };
    specs.mod(
      data,
      [{ file: "unit.json", path: "hp", op: "replace", value: 200 }],
      ""
    );
    // Pruning is scoped to navigation-targeting mods; unrelated mods don't trigger it.
    assert.equal("navigation" in data["unit.json"], true);
    assert.equal(data["unit.json"].hp, 200);
  });

  // Only an object can be "empty" in the sense pruning cares about. A mod that
  // makes navigation something else has said what it wants; the prune must not
  // second-guess it.
  it("leaves a navigation that is not an object alone", () => {
    const data = { "unit.json": { navigation: { type: "Air" } } };
    specs.mod(
      data,
      [{ file: "unit.json", path: "navigation", op: "replace", value: "walk" }],
      ""
    );
    assert.equal(data["unit.json"].navigation, "walk");
  });
});

describe("specs.additionalSpecs", () => {
  // By content, not count: a length check would pass on a swapped entry, which is
  // the mistake worth catching.
  it("holds every spec a card lends to a unit that does not already reference it", () => {
    assert.deepEqual(
      [...specs.additionalSpecs].sort(),
      [
        "/pa/units/air/air_scout/air_scout_ammo.json",
        "/pa/units/air/air_scout/air_scout_tool_weapon.json",
        "/pa/units/air/bomber/bomber_tool_weapon.json",
        "/pa/units/land/air_defense_adv/air_defense_adv_tool_weapon.json",
        "/pa/units/land/artillery_long/artillery_long_tool_weapon.json",
        "/pa/units/land/bot_bomb/bot_bomb_tool_weapon.json",
        "/pa/units/land/bot_sniper/bot_sniper_beam_tool_weapon.json",
        "/pa/units/land/bot_support_commander/bot_support_commander_tool_weapon.json",
        "/pa/units/land/fabrication_bot_combat/fabrication_bot_combat_build_arm.json",
        "/pa/units/land/fabrication_bot_combat_adv/fabrication_bot_combat_adv_build_arm.json",
        "/pa/units/land/land_scout/land_scout_ammo.json",
        "/pa/units/land/land_scout/land_scout_tool_weapon.json",
        "/pa/units/land/tank_flak/tank_flak_tool_weapon.json",
        "/pa/units/orbital/ion_defense/ion_defense_tool_antidrop.json",
        "/pa/units/orbital/orbital_laser/orbital_laser_tool_weapon.json",
        "/pa/units/orbital/orbital_railgun/orbital_railgun_tool_weapon.json",
        "/pa/units/sea/destroyer/destroyer_tool_torpedo.json",
        "/pa/units/sea/destroyer/destroyer_torpedo_ammo.json",
        "/pa/units/sea/drone_carrier/carrier/carrier_tool_weapon.json",
      ].sort()
    );
  });
});

// Every op is handed whatever the spec already holds at the path, which for a
// card written against the wrong unit is routinely the wrong shape. These pin
// the two answers to that: warn and leave it alone, or coerce it.
describe("specs.mod - ops given the wrong shape", () => {
  const refuses = (spec, mod, expected) => {
    const warnMock = mock.method(console, "warn", () => {});
    const data = { "unit.json": spec };
    specs.mod(data, [Object.assign({ file: "unit.json" }, mod)], "");
    assert.deepEqual(data["unit.json"], expected);
    assert.equal(warnMock.mock.callCount(), 1);
  };

  it("add refuses a value that is neither number, string nor absent", () => {
    refuses(
      { types: ["bot"] },
      { path: "types", op: "add", value: 1 },
      { types: ["bot"] }
    );
  });

  it("merge refuses a value that is not an object", () => {
    refuses(
      { hp: 100 },
      { path: "hp", op: "merge", value: { armour: 1 } },
      { hp: 100 }
    );
  });

  it("multiplyOrCreate refuses a value that is neither number nor absent", () => {
    refuses(
      { hp: "lots" },
      { path: "hp", op: "multiplyOrCreate", value: 2 },
      { hp: "lots" }
    );
  });

  it("tag refuses a value that is not a string", () => {
    refuses({ model: 100 }, { path: "model", op: "tag" }, { model: 100 });
  });

  // tag rewrites a ".json" suffix, so a value without one has nothing to
  // rewrite - appending the tag anyway would invent a path to a missing spec.
  it("tag refuses a string that names no .json file", () => {
    refuses({ model: "tank" }, { path: "model", op: "tag" }, { model: "tank" });
  });
});

// The list and string ops coerce instead of refusing, so a card can target a
// field whose base value is a bare scalar without knowing it in advance.
describe("specs.mod - ops that coerce what they are given", () => {
  const apply = (spec, mod) => {
    const data = { "unit.json": spec };
    specs.mod(data, [Object.assign({ file: "unit.json" }, mod)], "");
    return data["unit.json"];
  };

  it("push wraps a bare value into an array before appending", () => {
    assert.deepEqual(
      apply({ types: "bot" }, { path: "types", op: "push", value: "tank" }),
      { types: ["bot", "tank"] }
    );
  });

  it("push treats an explicit null as an empty list", () => {
    assert.deepEqual(
      apply({ types: null }, { path: "types", op: "push", value: "tank" }),
      { types: ["tank"] }
    );
  });

  it("push appends every element when the value is itself a list", () => {
    assert.deepEqual(
      apply(
        { types: ["bot"] },
        { path: "types", op: "push", value: ["tank", "air"] }
      ),
      { types: ["bot", "tank", "air"] }
    );
  });

  it("pull wraps a bare value before removing from it", () => {
    assert.deepEqual(
      apply({ types: "bot" }, { path: "types", op: "pull", value: "bot" }),
      { types: [] }
    );
  });

  it("pull treats an explicit null as an empty list", () => {
    assert.deepEqual(
      apply({ types: null }, { path: "types", op: "pull", value: "bot" }),
      { types: [] }
    );
  });

  it("pull removes every element when the value is a list", () => {
    assert.deepEqual(
      apply(
        { types: ["a", "b", "c"] },
        { path: "types", op: "pull", value: ["a", "c"] }
      ),
      { types: ["b"] }
    );
  });

  it("prepend puts a string value in front of a string target", () => {
    assert.deepEqual(
      apply(
        { buildable_types: "Bot & Basic" },
        { path: "buildable_types", op: "prepend", value: "Tank | " }
      ),
      { buildable_types: "Tank | Bot & Basic" }
    );
  });

  it("prepend wraps a string target when the value is a list", () => {
    assert.deepEqual(
      apply(
        { types: "bot" },
        { path: "types", op: "prepend", value: ["tank", "air"] }
      ),
      { types: ["tank", "air", "bot"] }
    );
  });

  it("prepend wraps a string target when the value is not a string", () => {
    assert.deepEqual(
      apply({ types: "bot" }, { path: "types", op: "prepend", value: 5 }),
      { types: [5, "bot"] }
    );
  });

  it("prepend wraps a target that is not a string or a list", () => {
    assert.deepEqual(
      apply({ types: 5 }, { path: "types", op: "prepend", value: "tank" }),
      { types: ["tank", 5] }
    );
  });

  it("prepend creates a list on a missing target", () => {
    assert.deepEqual(
      apply({}, { path: "types", op: "prepend", value: "tank" }),
      { types: ["tank"] }
    );
  });

  it("prepend treats an explicit null as an empty list", () => {
    assert.deepEqual(
      apply({ types: null }, { path: "types", op: "prepend", value: "tank" }),
      { types: ["tank"] }
    );
  });

  it("prepend puts a whole list in front, in its own order", () => {
    assert.deepEqual(
      apply(
        { types: ["bot"] },
        { path: "types", op: "prepend", value: ["tank", "air"] }
      ),
      { types: ["tank", "air", "bot"] }
    );
  });

  it("wipe stringifies a value that is not a string", () => {
    assert.deepEqual(
      apply({ hp: 1200 }, { path: "hp", op: "wipe", value: ["0", ""] }),
      { hp: "12" }
    );
  });

  it("wipe treats an absent value as an empty string", () => {
    assert.deepEqual(
      apply({}, { path: "missing", op: "wipe", value: ["a", "b"] }),
      { missing: "" }
    );
  });

  // A bare value means "delete every occurrence", which is what makes wipe
  // usable for stripping a path fragment.
  it("wipe deletes every occurrence when given a bare value", () => {
    assert.deepEqual(
      apply(
        { model: "/pa/units/land/tank/tank.json" },
        { path: "model", op: "wipe", value: "/tank" }
      ),
      { model: "/pa/units/land.json" }
    );
  });
});

// A spec field holding a path to another spec is walked into rather than
// treated as a leaf, which is how a card reaches a unit's tool or ammo without
// naming that file itself.
describe("specs.mod - walking into a referenced spec", () => {
  it("follows a string field to the spec it names and mods that", () => {
    const data = {
      "unit.json": { tools: "tool.json" },
      "tool.json": { damage: 10 },
    };

    specs.mod(
      data,
      [{ file: "unit.json", path: "tools.damage", op: "multiply", value: 2 }],
      ""
    );

    assert.equal(data["tool.json"].damage, 20);
    // The reference itself is untouched - only what it points at changed.
    assert.equal(data["unit.json"].tools, "tool.json");
  });

  it("logs and skips a reference to a spec that is not loaded", () => {
    const errorMock = mock.method(console, "error", () => {});
    const data = { "unit.json": { tools: "missing.json" } };

    specs.mod(
      data,
      [{ file: "unit.json", path: "tools.damage", op: "multiply", value: 2 }],
      ""
    );

    assert.deepEqual(data["unit.json"], { tools: "missing.json" });
    assert.equal(errorMock.mock.callCount(), 1);
  });
});

describe("specs.mod - clone through a reference", () => {
  it("clones the spec a string field names, not the string", () => {
    const data = {
      "unit.json": { tools: "tool.json" },
      "tool.json": { damage: 10 },
    };

    specs.mod(
      data,
      [{ file: "unit.json", path: "tools", op: "clone", value: "copy.json" }],
      ""
    );

    assert.deepEqual(data["copy.json"], { damage: 10 });
    assert.notEqual(
      data["copy.json"],
      data["tool.json"],
      "the copy must not alias the spec it was taken from"
    );
    assert.equal(data["unit.json"].tools, "tool.json");
  });

  it("stores the raw string when it names no loaded spec", () => {
    const data = { "unit.json": { tools: "missing.json" } };

    specs.mod(
      data,
      [{ file: "unit.json", path: "tools", op: "clone", value: "copy.json" }],
      ""
    );

    assert.equal(data["copy.json"], "missing.json");
  });

  it("creates no copy of a null field, and warns", () => {
    const warnMock = mock.method(console, "warn", () => {});
    const data = { "unit.json": { tools: null } };

    specs.mod(
      data,
      [{ file: "unit.json", path: "tools", op: "clone", value: "copy.json" }],
      ""
    );

    assert.equal(Object.hasOwn(data, "copy.json"), false);
    assert.equal(data["unit.json"].tools, null);
    assert.equal(warnMock.mock.callCount(), 1);
  });
});

describe("specs.mod - circular base_spec", () => {
  // Two specs naming each other would otherwise recurse until the stack blew,
  // taking the whole scene with it.
  it("warns and stops at the repeat rather than recursing forever", () => {
    const warnMock = mock.method(console, "warn", () => {});
    const data = {
      "a.json": { base_spec: "b.json", hp: 1 },
      "b.json": { base_spec: "a.json", armour: 2 },
    };

    specs.mod(
      data,
      [{ file: "a.json", path: "hp", op: "replace", value: 9 }],
      ""
    );

    assert.deepEqual(data["a.json"], { hp: 9, armour: 2 });
    assert.equal(warnMock.mock.callCount(), 1);
    assert.match(warnMock.mock.calls[0].arguments[0], /circular base_spec/);
  });
});

describe("specs.mod - a card's value is not shared", () => {
  // A co-op host hires the referee twice from one inventory, so the same
  // descriptors reach two spec sets. See specs.md, "The op table".
  function radarMods() {
    return [
      {
        file: "radar.json",
        path: "recon.observer.items",
        op: "replace",
        value: [{ radius: 300 }, { radius: 1200 }],
      },
      {
        file: "radar.json",
        path: "recon.observer.items.0.radius",
        op: "multiply",
        value: 33.33,
      },
      {
        file: "radar.json",
        path: "recon.observer.items.1.radius",
        op: "multiply",
        value: 8.3325,
      },
    ];
  }

  it("leaves a replaced value unchanged when a later mod writes into it", () => {
    const mods = radarMods();
    const original = structuredClone(mods[0].value);
    const data = { "radar.json": { recon: {} } };

    specs.mod(data, mods, "");

    assert.deepEqual(mods[0].value, original);
    assert.notEqual(data["radar.json"].recon.observer.items, mods[0].value);
  });

  it("gives two spec sets the same radar radii from one mod list", () => {
    const mods = radarMods();
    const first = { "radar.json": { recon: {} } };
    const second = { "radar.json": { recon: {} } };

    specs.mod(first, mods, "");
    specs.mod(second, mods, "");

    const radii = (data) =>
      data["radar.json"].recon.observer.items.map((item) => item.radius);
    assert.deepEqual(radii(first), [9999, 9999]);
    assert.deepEqual(radii(second), [9999, 9999]);
  });

  it("gives two spec sets the same armour damage map from one mod list", () => {
    const mods = [
      {
        file: "ammo.json",
        path: "armor_damage_map",
        op: "replace",
        value: {},
      },
      {
        file: "ammo.json",
        path: "armor_damage_map.AT_Air",
        op: "multiplyOrCreate",
        value: 2,
      },
      {
        file: "ammo.json",
        path: "armor_damage_map.AT_Orbital",
        op: "multiplyOrCreate",
        value: 0.5,
      },
    ];
    const first = { "ammo.json": { armor_damage_map: { AT_Air: 1 } } };
    const second = { "ammo.json": { armor_damage_map: { AT_Air: 1 } } };

    specs.mod(first, mods, "");
    specs.mod(second, mods, "");

    const expected = { AT_Air: 2, AT_Orbital: 0.5 };
    assert.deepEqual(first["ammo.json"].armor_damage_map, expected);
    assert.deepEqual(second["ammo.json"].armor_damage_map, expected);
    assert.deepEqual(mods[0].value, {});
  });

  it("leaves a nested object in a merge value unchanged", () => {
    const mods = [
      {
        file: "unit.json",
        path: "weapon",
        op: "merge",
        value: { targeting: { layers: ["WL_Air"] } },
      },
      {
        file: "unit.json",
        path: "weapon.targeting.layers",
        op: "push",
        value: "WL_Orbital",
      },
    ];
    const data = { "unit.json": { weapon: { range: 5 } } };

    specs.mod(data, mods, "");

    assert.deepEqual(data["unit.json"].weapon, {
      range: 5,
      targeting: { layers: ["WL_Air", "WL_Orbital"] },
    });
    assert.deepEqual(mods[0].value, { targeting: { layers: ["WL_Air"] } });
  });

  it("keeps one army's tag when another army's pass tags the same replaced tools", () => {
    const mods = [
      {
        file: "tower.json",
        path: "tools",
        op: "replace",
        value: [{ spec_id: "/pa/tools/arm/arm.json" }],
      },
      { file: "tower.json", path: "tools.0.spec_id", op: "tag" },
    ];
    const player = { "tower.json": { tools: [] } };
    const guardians = { "tower.json": { tools: [] } };

    specs.mod(player, mods, ".player");
    specs.mod(guardians, mods, ".ai0");

    assert.equal(
      player["tower.json"].tools[0].spec_id,
      "/pa/tools/arm/arm.json.player"
    );
    assert.equal(
      guardians["tower.json"].tools[0].spec_id,
      "/pa/tools/arm/arm.json.ai0"
    );
    assert.equal(mods[0].value[0].spec_id, "/pa/tools/arm/arm.json");
  });
});

describe("specs.mod - selecting an observer item by layer and channel", () => {
  const JAMMER =
    "recon.observer.items.[layer=surface_and_air,channel=radar_jammer]";
  const item = (layer, channel, radius) => ({ layer, channel, radius });
  const unit = (items) => ({ "unit.json": { recon: { observer: { items } } } });
  const radii = (data) =>
    data["unit.json"].recon.observer.items.map((entry) => entry.radius);

  it("changes every matching item, and only those", () => {
    const data = unit([
      item("surface_and_air", "radar_jammer", 100),
      item("underwater", "sight", 200),
      item("surface_and_air", "sight", 300),
      item("surface_and_air", "radar_jammer", 400),
    ]);
    specs.mod(
      data,
      [
        {
          file: "unit.json",
          path: JAMMER + ".radius",
          op: "multiply",
          value: 2,
        },
      ],
      ""
    );
    assert.deepEqual(radii(data), [200, 200, 300, 800]);
  });

  it("writes nothing when no item matches, for replace and multiply", () => {
    const errorMock = mock.method(console, "error", () => {});
    const warnMock = mock.method(console, "warn", () => {});
    const data = unit([item("surface_and_air", "sight", 100)]);
    const before = structuredClone(data);
    specs.mod(
      data,
      [
        {
          file: "unit.json",
          path: JAMMER + ".radius",
          op: "replace",
          value: 1,
        },
        {
          file: "unit.json",
          path: JAMMER + ".radius",
          op: "multiply",
          value: 2,
        },
        { file: "unit.json", path: JAMMER, op: "replace", value: {} },
      ],
      ""
    );
    assert.deepEqual(data, before);
    assert.equal(errorMock.mock.callCount(), 0);
    assert.equal(warnMock.mock.callCount(), 0);
  });

  it("creates nothing on a missing prefix or a prefix that is not an array", () => {
    const data = {
      "unit.json": { max_health: 10 },
      "scalar.json": { recon: { observer: { items: 5 } } },
    };
    const before = structuredClone(data);
    specs.mod(
      data,
      ["unit.json", "scalar.json"].map((file) => ({
        file,
        path: JAMMER + ".radius",
        op: "replace",
        value: 1,
      })),
      ""
    );
    assert.deepEqual(data, before);
  });

  it("matches against the array an earlier whole-array replace left", () => {
    const data = unit([item("surface_and_air", "radar_jammer", 100)]);
    specs.mod(
      data,
      [
        {
          file: "unit.json",
          path: JAMMER + ".radius",
          op: "multiply",
          value: 2,
        },
        {
          file: "unit.json",
          path: "recon.observer.items",
          op: "replace",
          value: [
            item("surface_and_air", "sight", 50),
            item("surface_and_air", "radar_jammer", 300),
          ],
        },
      ],
      ""
    );
    assert.deepEqual(radii(data), [50, 600]);
  });

  for (const segment of [
    "[layer=surface_and_air]",
    "[channel=radar_jammer,layer=surface_and_air]",
    "[layer=surface_and_air,channel=]",
    "[layer=surface_and_air,channel=radar_jammer",
    "[layer=surface_and_air,channel=radar_jammer,shape=capsule]",
  ]) {
    it("logs and skips a malformed selector: " + segment, () => {
      const errorMock = mock.method(console, "error", () => {});
      const data = unit([item("surface_and_air", "radar_jammer", 100)]);
      specs.mod(
        data,
        [
          {
            file: "unit.json",
            path: "recon.observer.items." + segment + ".radius",
            op: "multiply",
            value: 2,
          },
        ],
        ""
      );
      assert.deepEqual(radii(data), [100]);
      assert.equal(errorMock.mock.callCount(), 1);
      assert.match(errorMock.mock.calls[0].arguments[0], /Invalid selector/);
    });
  }

  it("reaches a selector in a referenced spec through its reference", () => {
    const data = {
      "unit.json": { recon: "recon.json" },
      "recon.json": {
        observer: { items: [item("surface_and_air", "radar_jammer", 100)] },
      },
    };
    specs.mod(
      data,
      [
        {
          file: "unit.json",
          path: JAMMER + ".radius",
          op: "multiply",
          value: 3,
        },
      ],
      ""
    );
    assert.equal(data["recon.json"].observer.items[0].radius, 300);
    assert.equal(data["unit.json"].recon, "recon.json");
  });

  it("resolves a later selector inside each matched item", () => {
    const data = {
      "unit.json": {
        groups: [
          {
            layer: "a",
            channel: "b",
            items: [item("c", "d", 1), item("e", "f", 2)],
          },
          { layer: "x", channel: "y", items: [item("c", "d", 3)] },
        ],
      },
    };
    specs.mod(
      data,
      [
        {
          file: "unit.json",
          path: "groups.[layer=a,channel=b].items.[layer=c,channel=d].radius",
          op: "multiply",
          value: 10,
        },
      ],
      ""
    );
    assert.deepEqual(
      data["unit.json"].groups.map((group) =>
        group.items.map((entry) => entry.radius)
      ),
      [[10, 2], [3]]
    );
  });
});

describe("specs.mod - ammo-cost mods", () => {
  const cut = (file, flagged) => {
    const mods = gwoCard.mods(
      file,
      "multiply",
      gwoCard.paths.energyWeapon,
      0.1
    );
    return flagged ? gwoCard.ammoCost(mods) : mods;
  };
  const weapon = (source) => ({
    ammo_source: source,
    ammo_capacity: 400,
    ammo_demand: 10,
    ammo_per_shot: 50,
  });
  const ammo = (spec) => [
    spec.ammo_source,
    spec.ammo_capacity,
    spec.ammo_demand,
    spec.ammo_per_shot,
  ];

  it("skips a flagged mod on a weapon whose ammo refills over time", () => {
    const data = { "weapon.json": weapon("time") };
    specs.mod(data, cut("weapon.json", true), "");
    assert.deepEqual(ammo(data["weapon.json"]), ["time", 400, 10, 50]);
  });

  ["metal", "energy", undefined].forEach((source) => {
    it("applies a flagged mod where ammo_source is " + source, () => {
      const data = { "weapon.json": weapon(source) };
      specs.mod(data, cut("weapon.json", true), "");
      assert.deepEqual(ammo(data["weapon.json"]), [source, 40, 1, 5]);
    });
  });

  it("applies an unflagged mod to a time-ammo weapon", () => {
    const data = { "weapon.json": weapon("time") };
    specs.mod(data, cut("weapon.json", false), "");
    assert.deepEqual(ammo(data["weapon.json"]), ["time", 40, 1, 5]);
  });

  it("skips on an ammo_source the weapon inherits", () => {
    const data = {
      "base.json": weapon("time"),
      "weapon.json": { base_spec: "base.json", ammo_capacity: 20 },
    };
    specs.mod(data, cut("weapon.json", true), "");
    assert.deepEqual(ammo(data["weapon.json"]), ["time", 20, 10, 50]);
  });

  it("reads the tagged spec", () => {
    const data = { "weapon.json.ai0": weapon("time") };
    specs.mod(data, cut("weapon.json", true), ".ai0");
    assert.deepEqual(ammo(data["weapon.json.ai0"]), ["time", 400, 10, 50]);
  });

  // replace runs before multiply, so a card that makes the weapon time-ammo
  // is seen wherever it sits in the list.
  it("skips after a replace to time ammo, in either list order", () => {
    const toTime = gwoCard.mods("weapon.json", "replace", {
      ammo_source: "time",
      ammo_capacity: 17,
      ammo_demand: 0,
      ammo_per_shot: 2,
    });
    const flagged = cut("weapon.json", true);
    [toTime.concat(flagged), flagged.concat(toTime)].forEach((mods) => {
      const data = { "weapon.json": weapon("metal") };
      specs.mod(data, mods, "");
      assert.deepEqual(ammo(data["weapon.json"]), ["time", 17, 0, 2]);
    });
  });

  it("skips a flagged mod whose path holds a selector", () => {
    const data = {
      "weapon.json": {
        ammo_source: "time",
        items: [{ layer: "a", channel: "b", cost: 10 }],
      },
    };
    specs.mod(
      data,
      gwoCard.ammoCost([
        {
          file: "weapon.json",
          path: "items.[layer=a,channel=b].cost",
          op: "multiply",
          value: 0.5,
        },
      ]),
      ""
    );
    assert.equal(data["weapon.json"].items[0].cost, 10);
  });
});
