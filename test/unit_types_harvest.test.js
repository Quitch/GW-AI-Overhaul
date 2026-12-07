"use strict";

// scripts/lib/unit-types-harvest.js over in-memory roots: a mod's shadow of a
// stock spec reaches the top-level view and never the stock one, and mods at
// one priority are named where their copies would change the fixture.

const { describe, it } = require("node:test");
const assert = require("node:assert/strict");
const {
  harvestUnitTypes,
  tieText,
} = require("../scripts/lib/unit-types-harvest.js");

const SCOUT = "/pa/units/land/scout/scout.json";
const CANNON = "/pa/units/land/cannon/cannon.json";
const BASE = "/pa/units/land/base_bot/base_bot.json";
const BOT = "/pa/units/land/bot/bot.json";
const TANK = "/pa/units/land/tank/tank.json";
const MOD_TANK = "/pa/units/land/mod_tank/mod_tank.json";
const GHOST = "/pa/units/land/ghost/ghost.json";
const CLASSIC = "/pa/units/land/classic/classic.json";
const NULLED = "/pa/units/land/nulled/nulled.json";

// A string is a file's text; anything else is written as JSON.
function memoryRoot(files) {
  const byRel = {};
  for (const [specPath, content] of Object.entries(files)) {
    byRel[specPath.replace(/^\/pa\//, "")] =
      typeof content === "string" ? content : JSON.stringify(content);
  }
  return {
    has: (rel) => Object.prototype.hasOwnProperty.call(byRel, rel),
    read: (rel) => byRel[rel],
    list: (sub) => Object.keys(byRel).filter((rel) => rel.startsWith(sub)),
  };
}

const unitList = (units) => ({ "/pa/units/unit_list.json": { units } });

const pa = memoryRoot(
  Object.assign(unitList([SCOUT, CANNON, BOT, TANK, CLASSIC]), {
    [SCOUT]: { unit_types: ["UNITTYPE_Land"] },
    [CANNON]: { unit_types: ["UNITTYPE_Factory"], buildable_types: "Land" },
    [BASE]: { unit_types: ["UNITTYPE_Bot"] },
    [BOT]: { base_spec: BASE },
    [TANK]: { unit_types: ["UNITTYPE_Tank", "UNITTYPE_Land"] },
    [CLASSIC]: { unit_types: ["UNITTYPE_Land"] },
    [NULLED]: { unit_types: null },
  })
);
const paEx1 = memoryRoot(
  Object.assign(unitList([SCOUT, CANNON, BOT, TANK, GHOST, NULLED]), {
    [SCOUT]: { unit_types: ["UNITTYPE_Land", "UNITTYPE_CannonBuildable"] },
  })
);
const mod = memoryRoot(
  Object.assign(unitList([SCOUT, CANNON, BOT, TANK, MOD_TANK]), {
    [SCOUT]: { unit_types: ["UNITTYPE_Land"] },
    [CANNON]: {
      unit_types: ["UNITTYPE_Factory"],
      buildable_types: "Land | Naval",
    },
    [BASE]: { unit_types: ["UNITTYPE_Bot", "UNITTYPE_Custom1"] },
    [TANK]: { unit_types: ["UNITTYPE_Land", "UNITTYPE_Tank"] },
    [MOD_TANK]: { unit_types: ["UNITTYPE_Tank"], buildable_types: "" },
  })
);

describe("harvestUnitTypes", () => {
  const { fixture, shadows, missing } = harvestUnitTypes([pa, paEx1], [mod]);

  it("keeps the stock spec in `stock` where a mod shadows it", () => {
    assert.deepEqual(fixture.stock.units[SCOUT], [
      "UNITTYPE_Land",
      "UNITTYPE_CannonBuildable",
    ]);
    assert.deepEqual(fixture.units[SCOUT], ["UNITTYPE_Land"]);
  });

  it("resolves a base_spec the mod shadows only in the top-level view", () => {
    assert.deepEqual(fixture.stock.units[BOT], ["UNITTYPE_Bot"]);
    assert.deepEqual(fixture.units[BOT], ["UNITTYPE_Bot", "UNITTYPE_Custom1"]);
  });

  it("keeps the stock buildable_types where a mod changes them", () => {
    assert.equal(fixture.stock.buildable[CANNON], "Land");
    assert.equal(fixture.buildable[CANNON], "Land | Naval");
  });

  it("lists a mod's own unit only in the top-level view, without an empty buildable_types", () => {
    assert.deepEqual(fixture.units[MOD_TANK], ["UNITTYPE_Tank"]);
    assert.ok(!(MOD_TANK in fixture.stock.units));
    assert.ok(!(MOD_TANK in fixture.buildable));
  });

  it("takes the stock unit list from the last base-game root alone", () => {
    assert.ok(!(CLASSIC in fixture.stock.units));
    assert.ok(!(CLASSIC in fixture.units));
  });

  it("records a unit_types of null as none, not as a missing spec", () => {
    assert.deepEqual(fixture.stock.units[NULLED], []);
    assert.deepEqual(fixture.units[NULLED], []);
  });

  it("counts a listed unit with no spec as missing in each view", () => {
    assert.ok(!(GHOST in fixture.units));
    assert.ok(!(GHOST in fixture.stock.units));
    assert.deepEqual(missing, { stock: 1, units: 1 });
  });

  it("reports each stock unit the mods change, and not one they only reorder", () => {
    assert.deepEqual(fixture.units[TANK], ["UNITTYPE_Land", "UNITTYPE_Tank"]);
    assert.deepEqual(shadows, [
      { unit: BOT, field: "unit_types" },
      { unit: CANNON, field: "buildable_types" },
      { unit: SCOUT, field: "unit_types" },
    ]);
  });
});

describe("harvestUnitTypes ties", () => {
  const spec = (name) => "/pa/units/land/" + name + "/" + name + ".json";
  const rel = (name) => spec(name).replace(/^\/pa\//, "");
  const types = (...names) => names.map((name) => "UNITTYPE_" + name);
  const BASE_BOT = spec("base_bot");
  const BASE_TANK = spec("base_tank");
  const BASE_NAVAL = spec("base_naval");
  const stock = memoryRoot({
    [BASE_BOT]: { unit_types: types("Bot"), buildable_types: "Land" },
    [BASE_TANK]: { unit_types: types("Tank") },
    [BASE_NAVAL]: { unit_types: types("Naval"), buildable_types: "Naval" },
  });

  const copies = {
    own: [
      { unit_types: types("Bot") },
      String.fromCodePoint(0xfeff) +
        JSON.stringify({ unit_types: types("Tank") }),
    ],
    buildable: [
      { unit_types: types("Bot"), buildable_types: "Land" },
      { unit_types: types("Bot"), buildable_types: "Naval" },
    ],
    inherited: [
      { base_spec: BASE_BOT },
      { base_spec: BASE_BOT, unit_types: types("Tank") },
    ],
    rebased: [{ base_spec: BASE_BOT }, { base_spec: BASE_TANK }],
    tied_base: [{ unit_types: types("Bot") }, { unit_types: types("Tank") }],
    child: [
      { base_spec: spec("tied_base"), max_health: 1 },
      { base_spec: spec("tied_base"), max_health: 2 },
    ],
    child_own: [
      { base_spec: spec("tied_base"), unit_types: types("Bot"), max_health: 1 },
      { base_spec: spec("tied_base"), unit_types: types("Bot"), max_health: 2 },
    ],
    same_inherited: [
      { base_spec: BASE_BOT },
      { base_spec: BASE_BOT, unit_types: types("Bot"), max_health: 2 },
    ],
    other: [
      { unit_types: types("Bot"), max_health: 1 },
      { unit_types: types("Bot"), max_health: 2 },
    ],
    reordered: [
      { unit_types: types("Bot", "Land") },
      { unit_types: types("Land", "Bot"), max_health: 2 },
    ],
    empty_buildable: [
      { unit_types: types("Bot"), buildable_types: "" },
      { unit_types: types("Bot") },
    ],
    deep_base: [{ unit_types: types("Bot") }, { unit_types: types("Tank") }],
    mid: [{ base_spec: spec("deep_base") }, { unit_types: types("Tank") }],
    top: [
      { base_spec: spec("mid"), max_health: 1 },
      { base_spec: spec("mid"), max_health: 2 },
    ],
    bom_child: [{ base_spec: spec("bom_base") }, { unit_types: types("Tank") }],
    nulled: [{ unit_types: null }, { unit_types: [] }],
    build_base: [{ buildable_types: "Land" }, { buildable_types: "Naval" }],
    build_mid: [
      { base_spec: spec("build_base"), unit_types: types("Bot") },
      { base_spec: BASE_NAVAL, unit_types: types("Tank") },
    ],
    build_top: [
      { base_spec: spec("build_mid"), unit_types: types("Land") },
      {
        base_spec: spec("build_mid"),
        unit_types: types("Land"),
        max_health: 2,
      },
    ],
    broken: ["{", { unit_types: types("Bot") }],
    broken_base: [
      { base_spec: spec("broken_base") },
      { unit_types: types("Bot") },
    ],
    bad_base: [{ base_spec: 7 }, { unit_types: types("Bot") }],
    not_object: ["null", { unit_types: types("Bot") }],
  };
  const files = (index) => {
    const out = {
      "/pa/units/unit_list.json": { units: [spec("u" + index)] },
      "/pa/units/land/own/own.papa": "model " + index,
    };
    for (const [name, pair] of Object.entries(copies)) {
      out[spec(name)] = pair[index];
    }
    if (index === 0) {
      out[spec("broken_base")] = "{";
      out[spec("bom_base")] =
        String.fromCodePoint(0xfeff) +
        JSON.stringify({ unit_types: types("Bot") });
    }
    return out;
  };
  const modRoot = (mod, priority, root) =>
    Object.assign({ mod, priority }, root);
  const a = modRoot("a", 100, memoryRoot(files(0)));
  const b = modRoot("b", 100, memoryRoot(files(1)));
  const lower = modRoot(
    "lower",
    90,
    memoryRoot({ [spec("own")]: { unit_types: types("Air") } })
  );

  const tie = (name, fields, via) =>
    Object.assign({ fields }, via ? { via } : {}, {
      rel: rel(name),
      mods: ["a", "b"],
      priorities: [100, 100],
    });
  const byRel = (left, right) => (left.rel < right.rel ? -1 : 1);

  it("names each pair whose copies give a spec different types, up its chain", () => {
    const { ties } = harvestUnitTypes([stock], [a, b, lower]);

    assert.deepEqual(
      [...ties].sort(byRel),
      [
        tie("bom_child", ["unit_types"]),
        tie("buildable", ["buildable_types"]),
        tie("deep_base", ["unit_types"]),
        tie("mid", [], { unit_types: [rel("deep_base")] }),
        tie("top", [], { unit_types: [rel("mid")] }),
        tie("child", [], { unit_types: [rel("tied_base")] }),
        tie("build_base", ["buildable_types"]),
        tie("build_mid", ["unit_types"], {
          buildable_types: [rel("build_base")],
        }),
        tie("build_top", [], { buildable_types: [rel("build_mid")] }),
        tie("inherited", ["unit_types"]),
        tie("own", ["unit_types"]),
        tie("rebased", ["unit_types", "buildable_types"]),
        tie("tied_base", ["unit_types"]),
      ].sort(byRel)
    );
  });

  it("names every marked path on a chain, whatever order the files are in", () => {
    const chain = (health) => ({
      [spec("p")]: { unit_types: types(health === 1 ? "Bot" : "Tank") },
      [spec("q")]: { base_spec: spec("p"), max_health: health },
      [spec("e")]: { base_spec: spec("q"), max_health: health },
    });
    const reversed = (files) =>
      Object.fromEntries(Object.entries(files).reverse());

    for (const order of [(files) => files, reversed]) {
      const { ties } = harvestUnitTypes(
        [],
        [
          modRoot("a", 100, memoryRoot(order(chain(1)))),
          modRoot("b", 100, memoryRoot(order(chain(2)))),
        ]
      );

      assert.deepEqual(ties.find((each) => each.rel === rel("e")).via, {
        unit_types: [rel("q"), rel("p")],
      });
    }
  });

  it("names no pair across priorities", () => {
    assert.deepEqual(harvestUnitTypes([stock], [a, lower]).ties, []);
  });

  it("words a pair that differs itself, through its chain, or both", () => {
    assert.equal(
      tieText(tie("rebased", ["unit_types", "buildable_types"])),
      "units/land/rebased/rebased.json differs between a and b at priority" +
        " 100 in its unit_types and buildable_types: each player's install" +
        " order picks the copy"
    );
    assert.equal(
      tieText(
        Object.assign(tie("child", [], { unit_types: [rel("tied_base")] }), {
          priorities: ["100", 100],
        })
      ),
      "units/land/child/child.json differs between a and b at priorities" +
        ' "100" and 100, and its unit_types come from' +
        " units/land/tied_base/tied_base.json: each player's install order" +
        " picks the copy"
    );
    assert.equal(
      tieText(
        tie("build_mid", ["unit_types"], {
          buildable_types: [rel("build_base")],
        })
      ),
      "units/land/build_mid/build_mid.json differs between a and b at" +
        " priority 100 in its unit_types, and its buildable_types come from" +
        " units/land/build_base/build_base.json: each player's install order" +
        " picks the copy"
    );
    assert.equal(
      tieText(
        tie("top", [], {
          unit_types: [rel("mid"), rel("deep_base")],
          buildable_types: [rel("mid"), rel("deep_base")],
        })
      ),
      "units/land/top/top.json differs between a and b at priority 100, and" +
        " its unit_types and buildable_types come from units/land/mid/mid.json" +
        " and units/land/deep_base/deep_base.json: each player's install" +
        " order picks the copy"
    );
  });
});
