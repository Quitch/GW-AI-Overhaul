"use strict";

// shared/mla_units.js: the repair for a mod's copy of a stock MLA unit that
// lacks the MLA unit type, and the files it covers, checked against the
// harvested fixture.

const { describe, it } = require("node:test");
const assert = require("node:assert/strict");
const { loadCouiModule } = require("../scripts/lib/amd-loader.js");
const fixture = require("./fixtures/unit_types.json");

const mlaUnits = loadCouiModule(
  "coui://ui/mods/com.pa.quitch.gwaioverhaul/shared/mla_units.js"
);

const gwoUnit = loadCouiModule(
  "coui://ui/mods/com.pa.quitch.gwaioverhaul/shared/units.js"
);

const MLA_TYPE = "UNITTYPE_Custom58";
const BOMBER = "/pa/units/air/bomber/bomber.json";

const BASE_COMMANDER =
  "/pa/units/commanders/base_commander/base_commander.json";

describe("files", () => {
  const stock = fixture.stock.units;

  // The other commanders inherit base_commander's types.
  it("covers every stock unit with the MLA type", () => {
    const missing = Object.keys(stock).filter(
      (unit) =>
        stock[unit].includes(MLA_TYPE) &&
        (unit === BASE_COMMANDER ||
          !unit.startsWith("/pa/units/commanders/")) &&
        !mlaUnits.files.includes(unit)
    );

    assert.deepEqual(missing, []);
  });

  it("covers no stock unit without the MLA type", () => {
    const wrong = mlaUnits.files.filter(
      (file) => stock[file] && !stock[file].includes(MLA_TYPE)
    );

    assert.deepEqual(wrong, []);
  });

  it("covers no race or add-on file", () => {
    const tables = Object.values(gwoUnit).filter(
      (value) => typeof value === "object"
    );
    const modFiles = tables.flatMap((table) => Object.values(table));

    assert.ok(modFiles.length > 0);
    assert.deepEqual(
      mlaUnits.files.filter((file) => modFiles.includes(file)),
      []
    );
  });
});

describe("restoreType", () => {
  function warningsFrom(t, path, spec) {
    const warn = t.mock.method(console, "warn", () => {});
    mlaUnits.restoreType(path, spec);
    return warn.mock.calls.map((call) => call.arguments[0]);
  }

  it("adds the type to an MLA unit that lacks it, and names the file", (t) => {
    const spec = {
      max_health: 80,
      unit_types: ["UNITTYPE_Air", "UNITTYPE_Mobile"],
    };
    const warnings = warningsFrom(t, BOMBER, spec);

    assert.deepEqual(spec, {
      max_health: 80,
      unit_types: ["UNITTYPE_Air", "UNITTYPE_Mobile", MLA_TYPE],
    });
    assert.equal(warnings.length, 1);
    assert.ok(warnings[0].includes(BOMBER));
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
      "the nuke, whose ammo has unit types",
      "/pa/units/land/nuke_launcher/nuke_launcher_ammo.json",
      { unit_types: ["UNITTYPE_Mobile", "UNITTYPE_Orbital"] },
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
      const warnings = warningsFrom(t, path, spec);

      assert.deepEqual(spec, before);
      assert.deepEqual(warnings, []);
    });
  }
});
