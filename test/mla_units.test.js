"use strict";

// shared/mla_units.js: the stock MLA unit list, pinned to the harvested
// fixture, and the repair for a mod's copy that lacks the MLA unit type.

const { describe, it } = require("node:test");
const assert = require("node:assert/strict");
const { loadCouiModule } = require("../scripts/lib/amd-loader.js");
const fixture = require("./fixtures/unit_types.json");

const mlaUnits = loadCouiModule(
  "coui://ui/mods/com.pa.quitch.gwaioverhaul/shared/mla_units.js"
);

const MLA_TYPE = "UNITTYPE_Custom58";
const BOMBER = "/pa/units/air/bomber/bomber.json";

describe("units", () => {
  it("is every stock unit with the MLA type", () => {
    const stock = fixture.stock.units;
    const expected = Object.keys(stock).filter((unit) =>
      stock[unit].includes(MLA_TYPE)
    );

    assert.deepEqual([...mlaUnits.units].sort(), expected.sort());
  });
});

describe("restoreType", () => {
  function restore(t, path, spec) {
    const warn = t.mock.method(console, "warn", () => {});
    return {
      spec: mlaUnits.restoreType(path, spec),
      warnings: warn.mock.calls.map((call) => call.arguments[0]),
    };
  }

  it("adds the type to an MLA unit that lacks it, and names the file", (t) => {
    const result = restore(t, BOMBER, {
      max_health: 80,
      unit_types: ["UNITTYPE_Air", "UNITTYPE_Mobile"],
    });

    assert.deepEqual(result.spec, {
      max_health: 80,
      unit_types: ["UNITTYPE_Air", "UNITTYPE_Mobile", MLA_TYPE],
    });
    assert.equal(result.warnings.length, 1);
    assert.ok(result.warnings[0].includes(BOMBER));
  });

  const untouched = [
    ["an MLA unit that has the type", BOMBER, { unit_types: [MLA_TYPE] }],
    [
      "an MLA unit another faction claims",
      BOMBER,
      { unit_types: ["UNITTYPE_Air", "UNITTYPE_Custom1"] },
    ],
    ["a spec that inherits its types", BOMBER, { base_spec: "/pa/x.json" }],
    [
      "a stock unit without the type",
      "/pa/units/commanders/avatar/avatar.json",
      { unit_types: ["UNITTYPE_Air"] },
    ],
    [
      "a unit the base game does not have",
      "/pa/units/air/example/example.json",
      { unit_types: ["UNITTYPE_Air"] },
    ],
    ["a file that did not parse", BOMBER, "not json"],
    ["an empty file", BOMBER, null],
  ];

  for (const [name, path, spec] of untouched) {
    it("leaves alone " + name, (t) => {
      const before = structuredClone(spec);
      const result = restore(t, path, spec);

      assert.deepEqual(result.spec, before);
      assert.deepEqual(result.warnings, []);
    });
  }
});
