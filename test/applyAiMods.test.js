"use strict";

// referee_ai.js's applyAiMods, reached through its test-only export hook - hence
// requireShippedModule rather than loadCouiModule. See testing.md.

const { describe, it, mock, afterEach } = require("node:test");
const assert = require("node:assert/strict");
const { requireShippedModule } = require("../scripts/lib/amd-loader.js");

const { applyAiMods } = requireShippedModule(
  "coui://ui/mods/com.pa.quitch.gwaioverhaul/gw_play/referee_ai.js"
);

afterEach(() => {
  mock.restoreAll();
});

function buildJson(builds) {
  return { build_list: builds };
}

describe("applyAiMods - append", () => {
  it("concatenates onto an existing array field", () => {
    const json = buildJson([{ to_build: "Bot", builders: ["A"] }]);
    applyAiMods(json, [
      { op: "append", toBuild: "Bot", idToMod: "builders", value: "B" },
    ]);
    assert.deepEqual(json.build_list[0].builders, ["A", "B"]);
  });

  it("adds to a numeric field", () => {
    const json = buildJson([{ to_build: "Bot", priority: 100 }]);
    applyAiMods(json, [
      { op: "append", toBuild: "Bot", idToMod: "priority", value: 50 },
    ]);
    assert.equal(json.build_list[0].priority, 150);
  });

  it("only affects builds matching to_build", () => {
    const json = buildJson([
      { to_build: "Bot", builders: ["A"] },
      { to_build: "Tank", builders: ["A"] },
    ]);
    applyAiMods(json, [
      { op: "append", toBuild: "Bot", idToMod: "builders", value: "B" },
    ]);
    assert.deepEqual(json.build_list[0].builders, ["A", "B"]);
    assert.deepEqual(json.build_list[1].builders, ["A"]);
  });

  it("with refId/refValue but no matchAll, falls through to build_conditions when the ref doesn't match the build itself", () => {
    const json = buildJson([
      {
        to_build: "Bot",
        priority: 100,
        build_conditions: [[{ test_type: "SomeTest", priority: 5 }]],
      },
    ]);
    applyAiMods(json, [
      {
        op: "append",
        toBuild: "Bot",
        idToMod: "priority",
        value: 1,
        refId: "test_type",
        refValue: "SomeTest",
      },
    ]);
    // build.priority has no `test_type` field to match refId against, so the build-level
    // branch is skipped and the matching build_conditions test is updated instead.
    assert.equal(json.build_list[0].priority, 100);
    assert.equal(json.build_list[0].build_conditions[0][0].priority, 6);
  });
});

describe("applyAiMods - prepend", () => {
  // prepend concats value-first, so a bare scalar must be wrapped or it dispatches
  // to String.prototype.concat. Both branches below pin that.
  it("concatenates in front of an existing array field, given an array value", () => {
    const json = buildJson([{ to_build: "Bot", builders: ["B"] }]);
    applyAiMods(json, [
      { op: "prepend", toBuild: "Bot", idToMod: "builders", value: ["A"] },
    ]);
    assert.deepEqual(json.build_list[0].builders, ["A", "B"]);
  });

  it("with a bare scalar value, prepends it as a single array element", () => {
    const json = buildJson([{ to_build: "Bot", builders: ["B"] }]);
    applyAiMods(json, [
      { op: "prepend", toBuild: "Bot", idToMod: "builders", value: "A" },
    ]);
    assert.deepEqual(json.build_list[0].builders, ["A", "B"]);
  });

  it("with a bare scalar value, prepends it as a single array element in a build_conditions test", () => {
    const json = buildJson([
      {
        to_build: "Bot",
        build_conditions: [[{ test_type: "SomeTest", builders: ["B"] }]],
      },
    ]);
    applyAiMods(json, [
      {
        op: "prepend",
        toBuild: "Bot",
        idToMod: "builders",
        value: "A",
        matchAll: true,
      },
    ]);
    assert.deepEqual(json.build_list[0].build_conditions[0][0].builders, [
      "A",
      "B",
    ]);
  });

  // One descriptor can match both array and non-array targets, and reassigning the
  // shared `value` leaks the wrapper into the later ones. Pinned on a numeric
  // target, where [1] + 2 is "12"; a string target would hide it.
  it("does not let an array target corrupt a later non-array target", () => {
    const json = buildJson([
      { to_build: "Bot", priority: [10] },
      { to_build: "Bot", priority: 2 },
    ]);
    applyAiMods(json, [
      { op: "prepend", toBuild: "Bot", idToMod: "priority", value: 1 },
    ]);
    assert.deepEqual(json.build_list[0].priority, [1, 10]);
    assert.equal(json.build_list[1].priority, 3);
  });
});

describe("applyAiMods - replace", () => {
  it("overwrites a matched field", () => {
    const json = buildJson([{ to_build: "Bot", priority: 100 }]);
    applyAiMods(json, [
      { op: "replace", toBuild: "Bot", idToMod: "priority", value: 999 },
    ]);
    assert.equal(json.build_list[0].priority, 999);
  });

  // A later op that edits one entry's conditions in place must not reach
  // another entry's, or the descriptor's own value.
  it("gives each entry its own copy of an object value", () => {
    const json = buildJson([
      { to_build: "Bot", build_conditions: [[{ test_type: "Old" }]] },
      { to_build: "Bot", build_conditions: [[{ test_type: "Old" }]] },
    ]);
    const value = [[{ test_type: "A" }]];
    applyAiMods(json, [
      { op: "replace", toBuild: "Bot", idToMod: "build_conditions", value },
      { op: "new", toBuild: "Bot", idToMod: true, value: { test_type: "B" } },
    ]);
    const expected = [[{ test_type: "A" }, { test_type: "B" }]];
    assert.deepEqual(json.build_list[0].build_conditions, expected);
    assert.deepEqual(json.build_list[1].build_conditions, expected);
    assert.deepEqual(value, [[{ test_type: "A" }]]);
  });

  it("with matchAll replaces every matching build_conditions test entry", () => {
    const json = buildJson([
      {
        to_build: "SupportCommander",
        build_conditions: [
          [{ test_type: "A", priority: 1 }],
          [{ test_type: "B", priority: 1 }],
        ],
      },
    ]);
    applyAiMods(json, [
      {
        op: "replace",
        toBuild: "SupportCommander",
        idToMod: "priority",
        value: 0,
        matchAll: true,
      },
    ]);
    assert.equal(json.build_list[0].build_conditions[0][0].priority, 0);
    assert.equal(json.build_list[0].build_conditions[1][0].priority, 0);
  });
});

describe("applyAiMods - a condition field whose value is falsy", () => {
  function conditions(tests) {
    return buildJson([{ to_build: "Bot", build_conditions: [tests] }]);
  }

  it("replace reaches a test whose field is false", () => {
    const json = conditions([{ test_type: "AloneOnPlanet", boolean: false }]);
    applyAiMods(json, [
      {
        op: "replace",
        toBuild: "Bot",
        idToMod: "boolean",
        value: true,
        refId: "test_type",
        refValue: "AloneOnPlanet",
      },
    ]);
    assert.equal(json.build_list[0].build_conditions[0][0].boolean, true);
  });

  it("append adds to a test whose field is 0", () => {
    const json = conditions([{ test_type: "UnitCount", value0: 0 }]);
    applyAiMods(json, [
      {
        op: "append",
        toBuild: "Bot",
        idToMod: "value0",
        value: 3,
        refId: "test_type",
        refValue: "UnitCount",
      },
    ]);
    assert.equal(json.build_list[0].build_conditions[0][0].value0, 3);
  });

  it("prepend writes onto a test whose field is an empty string", () => {
    const json = conditions([{ test_type: "UnitCount", string0: "" }]);
    applyAiMods(json, [
      {
        op: "prepend",
        toBuild: "Bot",
        idToMod: "string0",
        value: "Enemy",
        refId: "test_type",
        refValue: "UnitCount",
      },
    ]);
    assert.equal(json.build_list[0].build_conditions[0][0].string0, "Enemy");
  });

  for (const op of ["append", "prepend"]) {
    it(op + " leaves a test whose field is null", () => {
      const json = conditions([{ test_type: "UnitCount", string0: null }]);
      applyAiMods(json, [
        {
          op: op,
          toBuild: "Bot",
          idToMod: "string0",
          value: "Enemy",
          refId: "test_type",
          refValue: "UnitCount",
        },
      ]);
      assert.equal(json.build_list[0].build_conditions[0][0].string0, null);
    });
  }

  it("replace writes over a test whose field is null", () => {
    const json = conditions([{ test_type: "UnitCount", string0: null }]);
    applyAiMods(json, [
      {
        op: "replace",
        toBuild: "Bot",
        idToMod: "string0",
        value: "Enemy",
        refId: "test_type",
        refValue: "UnitCount",
      },
    ]);
    assert.equal(json.build_list[0].build_conditions[0][0].string0, "Enemy");
  });

  for (const op of ["append", "prepend", "replace"]) {
    it("with matchAll, " + op + " still skips a test without the field", () => {
      const json = conditions([
        { test_type: "A", value0: 0 },
        { test_type: "B" },
      ]);
      applyAiMods(json, [
        { op: op, toBuild: "Bot", idToMod: "value0", value: 2, matchAll: true },
      ]);
      assert.deepEqual(json.build_list[0].build_conditions[0], [
        { test_type: "A", value0: 2 },
        { test_type: "B" },
      ]);
    });
  }
});

describe("applyAiMods - fields append and prepend cannot extend", () => {
  for (const op of ["append", "prepend"]) {
    for (const value of [undefined, null, NaN, Infinity]) {
      it(op + " does nothing without a value (" + value + ")", () => {
        const json = buildJson([
          {
            to_build: "Bot",
            builders: ["A"],
            build_conditions: [[{ test_type: "A", list: ["B"] }]],
          },
        ]);
        applyAiMods(json, [
          { op: op, toBuild: "Bot", idToMod: "builders", value },
          { op: op, toBuild: "Bot", idToMod: "list", value, matchAll: true },
        ]);
        assert.deepEqual(json.build_list[0].builders, ["A"]);
        assert.deepEqual(json.build_list[0].build_conditions[0][0].list, ["B"]);
      });
    }

    for (const value of [NaN, Infinity]) {
      it(op + " leaves a number field given " + value, () => {
        const json = buildJson([{ to_build: "Bot", priority: 5 }]);
        applyAiMods(json, [
          { op: op, toBuild: "Bot", idToMod: "priority", value },
        ]);
        assert.equal(json.build_list[0].priority, 5);
      });
    }

    const mismatches = [
      ["a string field", "Enemy", undefined],
      ["a string field", "Enemy", { a: 1 }],
      ["a string field", "Enemy", 3],
      ["a number field", 5, "x"],
      ["a boolean field", false, "x"],
      ["a boolean field", false, true],
    ];
    for (const [field, current, value] of mismatches) {
      it(op + " leaves " + field + " given " + JSON.stringify(value), () => {
        const json = buildJson([
          {
            to_build: "Bot",
            build_conditions: [[{ test_type: "A", field0: current }]],
          },
        ]);
        applyAiMods(json, [
          { op: op, toBuild: "Bot", idToMod: "field0", value, matchAll: true },
        ]);
        assert.equal(json.build_list[0].build_conditions[0][0].field0, current);
      });
    }

    for (const current of [null, undefined]) {
      it(op + " leaves a build field that holds " + current, () => {
        const json = buildJson([{ to_build: "Bot", priority: current }]);
        applyAiMods(json, [
          { op: op, toBuild: "Bot", idToMod: "priority", value: 10 },
        ]);
        assert.equal(json.build_list[0].priority, current);
        assert.ok(Object.hasOwn(json.build_list[0], "priority"));
      });
    }

    it(op + " leaves a string build field when the value is an array", () => {
      const json = buildJson([{ to_build: "Bot", name: "X", builders: ["B"] }]);
      applyAiMods(json, [
        { op: op, toBuild: "Bot", idToMod: "name", value: ["A"] },
        { op: op, toBuild: "Bot", idToMod: "builders", value: ["A"] },
      ]);
      assert.equal(json.build_list[0].name, "X");
      assert.equal(json.build_list[0].builders.length, 2);
    });

    it(op + " leaves a string test field when the value is an array", () => {
      const json = buildJson([
        {
          to_build: "Bot",
          build_conditions: [
            [
              { test_type: "A", string0: "Enemy" },
              { test_type: "B", string0: ["Ally"] },
            ],
          ],
        },
      ]);
      applyAiMods(json, [
        {
          op: op,
          toBuild: "Bot",
          idToMod: "string0",
          value: ["X", "Y"],
          matchAll: true,
        },
      ]);
      const tests = json.build_list[0].build_conditions[0];
      assert.equal(tests[0].string0, "Enemy");
      assert.equal(tests[1].string0.length, 3);
    });
  }
});

describe("applyAiMods - unset", () => {
  it("deletes a field narrowed by refId/refValue", () => {
    const json = buildJson([
      { to_build: "Mex", task_type: "AreaBuild", priority: 261 },
      { to_build: "Mex", task_type: "Something", priority: 262 },
    ]);
    applyAiMods(json, [
      {
        op: "unset",
        toBuild: "Mex",
        idToMod: "task_type",
        refId: "task_type",
        refValue: "AreaBuild",
      },
    ]);
    assert.equal("task_type" in json.build_list[0], false);
    assert.equal(json.build_list[0].priority, 261);
    assert.equal(json.build_list[1].task_type, "Something");
  });

  it("with matchAll deletes the field from every build_conditions test", () => {
    const json = buildJson([
      {
        to_build: "Bot",
        build_conditions: [
          [{ test_type: "A", boolean: true }],
          [{ test_type: "B", boolean: false }],
        ],
      },
    ]);
    applyAiMods(json, [
      {
        op: "unset",
        toBuild: "Bot",
        idToMod: "boolean",
        matchAll: true,
      },
    ]);
    assert.deepEqual(json.build_list[0].build_conditions, [
      [{ test_type: "A" }],
      [{ test_type: "B" }],
    ]);
  });
});

describe("applyAiMods - remove", () => {
  it("removes matching entries from build_conditions", () => {
    const json = buildJson([
      {
        to_build: "Bot",
        build_conditions: [[{ test_type: "AloneOnPlanet", boolean: false }]],
      },
    ]);
    applyAiMods(json, [
      {
        op: "remove",
        toBuild: "Bot",
        value: { test_type: "AloneOnPlanet", boolean: false },
      },
    ]);
    assert.deepEqual(json.build_list[0].build_conditions, [[]]);
  });

  it("keeps every test that does not equal the value", () => {
    const json = buildJson([
      {
        to_build: "Bot",
        build_conditions: [
          [
            { test_type: "AloneOnPlanet", boolean: false },
            { test_type: "AloneOnPlanet", boolean: true },
          ],
          [{ test_type: "HaveEcoForAdvanced", boolean: true }],
        ],
      },
    ]);
    applyAiMods(json, [
      {
        op: "remove",
        toBuild: "Bot",
        value: { test_type: "AloneOnPlanet", boolean: false },
      },
    ]);
    assert.deepEqual(json.build_list[0].build_conditions, [
      [{ test_type: "AloneOnPlanet", boolean: true }],
      [{ test_type: "HaveEcoForAdvanced", boolean: true }],
    ]);
  });
});

describe("applyAiMods - new", () => {
  it("without idToMod, pushes a new build_conditions group", () => {
    const json = buildJson([{ to_build: "Bot", build_conditions: [] }]);
    applyAiMods(json, [
      { op: "new", toBuild: "Bot", value: [{ test_type: "NewTest" }] },
    ]);
    assert.deepEqual(json.build_list[0].build_conditions, [
      [{ test_type: "NewTest" }],
    ]);
  });

  it("with idToMod, pushes into every existing build_conditions group", () => {
    const json = buildJson([
      { to_build: "Bot", build_conditions: [[{ test_type: "Existing" }]] },
    ]);
    applyAiMods(json, [
      {
        op: "new",
        toBuild: "Bot",
        idToMod: true,
        value: { test_type: "Extra" },
      },
    ]);
    assert.deepEqual(json.build_list[0].build_conditions, [
      [{ test_type: "Existing" }, { test_type: "Extra" }],
    ]);
  });
});

describe("applyAiMods - copies of an object value", () => {
  // A later op that edits one written value in place must not reach another
  // entry's, or the descriptor's own value.
  for (const op of ["append", "prepend"]) {
    it(
      "gives each build its own copy of the groups that " + op + " adds",
      () => {
        const json = buildJson([
          { to_build: "Bot", build_conditions: [] },
          { to_build: "Bot", build_conditions: [] },
        ]);
        const value = [[{ test_type: "A" }]];
        applyAiMods(json, [
          { op: op, toBuild: "Bot", idToMod: "build_conditions", value },
          {
            op: "new",
            toBuild: "Bot",
            idToMod: true,
            value: { test_type: "B" },
          },
        ]);
        const expected = [[{ test_type: "A" }, { test_type: "B" }]];
        assert.deepEqual(json.build_list[0].build_conditions, expected);
        assert.deepEqual(json.build_list[1].build_conditions, expected);
        assert.deepEqual(value, [[{ test_type: "A" }]]);
      }
    );

    it(
      "gives each test its own copy of the objects that " + op + " adds",
      () => {
        const json = buildJson([
          {
            to_build: "Bot",
            build_conditions: [[{ test_type: "A", list: [] }], [{ list: [] }]],
          },
        ]);
        const value = [{ n: 1 }];
        applyAiMods(json, [
          { op: op, toBuild: "Bot", idToMod: "list", value, matchAll: true },
        ]);
        const groups = json.build_list[0].build_conditions;
        groups[0][0].list[0].n = 2;
        assert.deepEqual(groups[1][0].list, [{ n: 1 }]);
        assert.deepEqual(value, [{ n: 1 }]);
      }
    );
  }

  it("gives each condition group its own copy of a new test", () => {
    const json = buildJson([
      { to_build: "Bot", build_conditions: [[], []] },
      { to_build: "Bot", build_conditions: [[]] },
    ]);
    const value = { test_type: "A", value0: 1 };
    applyAiMods(json, [
      { op: "new", toBuild: "Bot", idToMod: true, value },
      {
        op: "append",
        toBuild: "Bot",
        idToMod: "value0",
        value: 1,
        matchAll: true,
      },
    ]);
    const pushed = { test_type: "A", value0: 2 };
    assert.deepEqual(json.build_list[0].build_conditions, [[pushed], [pushed]]);
    assert.deepEqual(json.build_list[1].build_conditions, [[pushed]]);
    assert.deepEqual(value, { test_type: "A", value0: 1 });
  });

  it("gives each build its own copy of a new condition group", () => {
    const json = buildJson([
      { to_build: "Bot", build_conditions: [] },
      { to_build: "Bot", build_conditions: [] },
    ]);
    const value = [{ test_type: "A" }];
    applyAiMods(json, [{ op: "new", toBuild: "Bot", value }]);
    json.build_list[0].build_conditions[0].push({ test_type: "B" });
    assert.deepEqual(json.build_list[1].build_conditions, [
      [{ test_type: "A" }],
    ]);
    assert.deepEqual(value, [{ test_type: "A" }]);
  });

  it("gives each template its own copy of a squad", () => {
    const first = { platoon_templates: { Squad1: { units: [] } } };
    const second = { platoon_templates: { Squad1: { units: [] } } };
    const value = { unit_types: "Tank", min_count: 0 };
    const mods = [{ op: "squad", toBuild: "Squad1", value }];
    applyAiMods(first, mods);
    applyAiMods(second, mods);
    first.platoon_templates.Squad1.units[0].min_count = 5;
    assert.deepEqual(second.platoon_templates.Squad1.units, [
      { unit_types: "Tank", min_count: 0 },
    ]);
    assert.deepEqual(value, { unit_types: "Tank", min_count: 0 });
  });
});

describe("applyAiMods - silence", () => {
  const silence = {
    op: "silence",
    value: {
      builders: ["BasicBotFactory", "AdvancedBotFactory"],
      except: ["BasicBotFabber"],
    },
  };
  const build = (toBuild, builders) => ({
    to_build: toBuild,
    priority: 100,
    builders: builders,
  });
  const priorities = (json) => json.build_list.map((entry) => entry.priority);

  it("zeroes a build whose builders are all in scope", () => {
    const json = buildJson([
      build("BasicAssaultBot", ["BasicBotFactory"]),
      build("BasicBotCombatFabber", ["BasicBotFactory", "AdvancedBotFactory"]),
    ]);
    applyAiMods(json, [silence]);
    assert.deepEqual(priorities(json), [0, 0]);
  });

  it("spares a to_build named in except", () => {
    const json = buildJson([build("BasicBotFabber", ["BasicBotFactory"])]);
    applyAiMods(json, [silence]);
    assert.deepEqual(priorities(json), [100]);
  });

  it("spares a build with any builder out of scope", () => {
    const json = buildJson([
      build("Nuke", ["NukeSilo"]),
      build("BasicAssaultBot", ["BasicBotFactory", "LegionFactoryBasicBot"]),
    ]);
    applyAiMods(json, [silence]);
    assert.deepEqual(priorities(json), [100, 100]);
  });

  it("spares a build with no builders, or an empty list", () => {
    const json = buildJson([
      { to_build: "BasicAssaultBot", priority: 100 },
      build("BasicAssaultBot", []),
    ]);
    applyAiMods(json, [silence]);
    assert.deepEqual(priorities(json), [100, 100]);
  });
});

describe("applyAiMods - squad", () => {
  it("pushes a unit onto a platoon template", () => {
    const json = { platoon_templates: { Squad1: { units: ["Bot"] } } };
    applyAiMods(json, [{ op: "squad", toBuild: "Squad1", value: "Tank" }]);
    assert.deepEqual(json.platoon_templates.Squad1.units, ["Bot", "Tank"]);
  });

  it("is a no-op when the template does not exist", () => {
    const json = { platoon_templates: {} };
    assert.doesNotThrow(() => {
      applyAiMods(json, [{ op: "squad", toBuild: "Missing", value: "Tank" }]);
    });
  });
});

describe("applyAiMods - widen", () => {
  const widen = {
    op: "widen",
    value: { type: "Structure", also: "Custom49" },
  };
  const test = (expression) => ({
    test_type: "UnitCountInBase",
    unit_type_string0: expression,
  });
  const written = (json) =>
    json.build_list.map((build) => build.build_conditions[0][0]);

  it("widens every whole-word type in every build's tests, whatever its to_build", () => {
    const json = buildJson([
      {
        to_build: "BasicRadar",
        build_conditions: [
          [test("Recon & Structure - Orbital"), test("Mobile | Structure")],
        ],
      },
      {
        to_build: "BasicLandDefense",
        build_conditions: [[test("Structure & Basic & SurfaceDefense")]],
      },
    ]);
    applyAiMods(json, [widen]);
    assert.deepEqual(
      json.build_list.flatMap((build) =>
        build.build_conditions[0].map((entry) => entry.unit_type_string0)
      ),
      [
        "Recon & (Structure | Custom49) - Orbital",
        "Mobile | (Structure | Custom49)",
        "(Structure | Custom49) & Basic & SurfaceDefense",
      ]
    );
  });

  it("widens unit_type_string1 too, and leaves other fields alone", () => {
    const json = buildJson([
      {
        to_build: "Bot",
        build_conditions: [
          [
            {
              test_type: "UnitRatio",
              string0: "Structure",
              unit_type_string0: "Structure",
              unit_type_string1: "Factory - Structure",
            },
          ],
        ],
      },
    ]);
    applyAiMods(json, [widen]);
    assert.deepEqual(written(json), [
      {
        test_type: "UnitRatio",
        string0: "Structure",
        unit_type_string0: "(Structure | Custom49)",
        unit_type_string1: "Factory - (Structure | Custom49)",
      },
    ]);
  });

  it("widens the unit counts of a build's placement rules", () => {
    const json = buildJson([
      {
        to_build: "BasicLandDefense",
        placement_rules: {
          placement_type: "FromMainBasePerimeter",
          unit_count_rules: [
            { unit_type_string: "Structure & Basic & SurfaceDefense" },
            { unit_type_string: "Factory", alliance: "Ally" },
          ],
        },
      },
    ]);
    applyAiMods(json, [widen]);
    assert.deepEqual(json.build_list[0].placement_rules, {
      placement_type: "FromMainBasePerimeter",
      unit_count_rules: [
        { unit_type_string: "(Structure | Custom49) & Basic & SurfaceDefense" },
        { unit_type_string: "Factory", alliance: "Ally" },
      ],
    });
  });

  it("leaves a type that only contains the name", () => {
    const json = buildJson([
      {
        to_build: "Bot",
        build_conditions: [[test("StructureX | XStructure")]],
      },
    ]);
    applyAiMods(json, [widen]);
    assert.equal(written(json)[0].unit_type_string0, "StructureX | XStructure");
  });

  it("changes nothing on a second copy", () => {
    const json = buildJson([
      { to_build: "Bot", build_conditions: [[test("Structure & Defense")]] },
    ]);
    applyAiMods(json, [widen, widen]);
    assert.equal(
      written(json)[0].unit_type_string0,
      "(Structure | Custom49) & Defense"
    );
  });

  it("nests a second widen of the same type with another type", () => {
    const json = buildJson([
      { to_build: "Bot", build_conditions: [[test("Structure & Defense")]] },
    ]);
    applyAiMods(json, [
      widen,
      { op: "widen", value: { type: "Structure", also: "Custom48" } },
    ]);
    assert.equal(
      written(json)[0].unit_type_string0,
      "((Structure | Custom48) | Custom49) & Defense"
    );
  });

  for (const value of [
    undefined,
    {},
    { type: "Structure" },
    { type: "Structure", also: "Custom49 | Bot" },
    { type: "Struct.*", also: "Custom49" },
    { type: "UNITTYPE_Structure", also: "Custom49" },
    { type: "Structure", also: "UNITTYPE_Custom49" },
    { type: 7, also: "Custom49" },
  ]) {
    it("does nothing with the value " + JSON.stringify(value), () => {
      const json = buildJson([
        { to_build: "Bot", build_conditions: [[test("Structure")]] },
      ]);
      applyAiMods(json, [{ op: "widen", value: value }]);
      assert.equal(written(json)[0].unit_type_string0, "Structure");
    });
  }

  it("does not throw on a build without conditions or a test that is not an object", () => {
    const json = buildJson([
      { to_build: "Bot" },
      { to_build: "Tank", build_conditions: [[null, "Structure"]] },
      { to_build: "Wall", placement_rules: { unit_count_rules: [null] } },
    ]);
    assert.doesNotThrow(() => {
      applyAiMods(json, [widen]);
    });
  });
});

describe("applyAiMods - op order", () => {
  const ADVANCED_ONLY = ["AdvancedBotFactory"];

  it("runs widen after every other op, so a refValue still finds the type as written", () => {
    const json = buildJson([
      {
        to_build: "BasicLandDefenseSingle",
        build_conditions: [
          [
            {
              test_type: "UnitCountInBase",
              unit_type_string0: "Structure & Basic & SurfaceDefense",
              value0: 3,
            },
          ],
        ],
      },
      {
        to_build: "TML",
        build_conditions: [
          [
            {
              test_type: "UnitCountInBase",
              unit_type_string0: "Structure & Basic & SurfaceDefense",
            },
          ],
        ],
      },
    ]);
    applyAiMods(json, [
      { op: "widen", value: { type: "Structure", also: "Custom49" } },
      {
        op: "replace",
        toBuild: "BasicLandDefenseSingle",
        idToMod: "value0",
        value: 1,
        refId: "unit_type_string0",
        refValue: "Structure & Basic & SurfaceDefense",
      },
      {
        op: "append",
        toBuild: "TML",
        idToMod: "unit_type_string0",
        value: " - Construction",
        refId: "unit_type_string0",
        refValue: "Structure & Basic & SurfaceDefense",
      },
      {
        op: "new",
        toBuild: "TML",
        idToMod: true,
        value: {
          test_type: "UnitCountOnPlanet",
          unit_type_string0: "Structure",
        },
      },
    ]);
    assert.deepEqual(json.build_list[0].build_conditions[0][0], {
      test_type: "UnitCountInBase",
      unit_type_string0: "(Structure | Custom49) & Basic & SurfaceDefense",
      value0: 1,
    });
    assert.deepEqual(
      json.build_list[1].build_conditions[0].map(
        (entry) => entry.unit_type_string0
      ),
      [
        "(Structure | Custom49) & Basic & SurfaceDefense - Construction",
        "(Structure | Custom49)",
      ]
    );
  });

  it("runs a replace before an append written ahead of it", () => {
    const json = buildJson([
      { to_build: "Bot", priority: 199, builders: ADVANCED_ONLY },
    ]);
    applyAiMods(json, [
      {
        op: "append",
        toBuild: "Bot",
        idToMod: "builders",
        value: "BasicBotFactory",
        refId: "builders",
        refValue: ADVANCED_ONLY,
      },
      {
        op: "replace",
        toBuild: "Bot",
        idToMod: "priority",
        value: 97,
        refId: "builders",
        refValue: ADVANCED_ONLY,
      },
    ]);
    assert.deepEqual(json.build_list[0], {
      to_build: "Bot",
      priority: 97,
      builders: ["AdvancedBotFactory", "BasicBotFactory"],
    });
  });

  it("keeps the written order among replaces and among the other ops", () => {
    const json = buildJson([{ to_build: "Bot", priority: 1, builders: ["A"] }]);
    const mod = (op, idToMod, value) => ({
      op: op,
      toBuild: "Bot",
      idToMod: idToMod,
      value: value,
    });
    applyAiMods(json, [
      mod("append", "builders", "B"),
      mod("replace", "priority", 10),
      mod("prepend", "builders", "C"),
      mod("replace", "priority", 20),
      mod("append", "priority", 5),
    ]);
    assert.deepEqual(json.build_list[0].builders, ["C", "A", "B"]);
    assert.equal(json.build_list[0].priority, 25);
  });

  it("runs silence after a replace written after it", () => {
    const json = buildJson([
      { to_build: "Bot", priority: 199, builders: ["BasicBotFactory"] },
    ]);
    applyAiMods(json, [
      {
        op: "silence",
        value: { builders: ["BasicBotFactory"], except: [] },
      },
      { op: "replace", toBuild: "Bot", idToMod: "priority", value: 97 },
    ]);
    assert.equal(json.build_list[0].priority, 0);
  });

  it("runs a descriptor with a refId before an unqualified append written ahead of it", () => {
    const json = buildJson([
      { to_build: "Bot", priority: 199, builders: ADVANCED_ONLY },
    ]);
    applyAiMods(json, [
      {
        op: "append",
        toBuild: "Bot",
        idToMod: "builders",
        value: "UnitCannon",
        matchAll: true,
      },
      {
        op: "append",
        toBuild: "Bot",
        idToMod: "builders",
        value: "BasicBotFactory",
        refId: "builders",
        refValue: ADVANCED_ONLY,
      },
    ]);
    assert.deepEqual(json.build_list[0].builders, [
      "AdvancedBotFactory",
      "BasicBotFactory",
      "UnitCannon",
    ]);
  });

  it("leaves a remove or new that carries a refId in list order", () => {
    const test = { test_type: "T" };
    const json = buildJson([
      { to_build: "Bot", build_conditions: [[{ test_type: "T" }]] },
    ]);
    applyAiMods(json, [
      { op: "remove", toBuild: "Bot", value: test },
      {
        op: "new",
        toBuild: "Bot",
        idToMod: true,
        value: test,
        refId: "test_type",
        refValue: "T",
      },
    ]);
    assert.deepEqual(json.build_list[0].build_conditions, [[test]]);

    const later = buildJson([
      { to_build: "Bot", build_conditions: [[{ test_type: "T" }]] },
    ]);
    applyAiMods(later, [
      { op: "new", toBuild: "Bot", idToMod: true, value: test },
      {
        op: "remove",
        toBuild: "Bot",
        value: test,
        refId: "test_type",
        refValue: "T",
      },
    ]);
    assert.deepEqual(later.build_list[0].build_conditions, [[]]);
  });

  it("keeps the written order among descriptors with a refId", () => {
    const json = buildJson([{ to_build: "Bot", priority: 1, tag: "a" }]);
    applyAiMods(json, [
      {
        op: "append",
        toBuild: "Bot",
        idToMod: "priority",
        value: 10,
        refId: "tag",
        refValue: "a",
      },
      {
        op: "unset",
        toBuild: "Bot",
        idToMod: "tag",
        refId: "tag",
        refValue: "a",
      },
      {
        op: "append",
        toBuild: "Bot",
        idToMod: "priority",
        value: 100,
        refId: "tag",
        refValue: "a",
      },
    ]);
    assert.equal(json.build_list[0].priority, 11);
  });
});

describe("applyAiMods - invalid input", () => {
  it("logs and skips an unknown op without throwing or blocking later mods", () => {
    const errorMock = mock.method(console, "error", () => {});
    const json = buildJson([{ to_build: "Bot", priority: 1 }]);
    applyAiMods(json, [
      { op: "not_a_real_op", toBuild: "Bot", idToMod: "priority", value: 5 },
      { op: "replace", toBuild: "Bot", idToMod: "priority", value: 42 },
    ]);
    assert.equal(json.build_list[0].priority, 42);
    assert.equal(errorMock.mock.callCount(), 1);
  });

  it("op: load is not handled by applyAiMods (filtered out upstream) and is reported as invalid", () => {
    const errorMock = mock.method(console, "error", () => {});
    const json = buildJson([{ to_build: "Bot", priority: 1 }]);
    applyAiMods(json, [
      { op: "load", type: "fabber", value: "some_file.json" },
    ]);
    assert.equal(json.build_list[0].priority, 1);
    assert.equal(errorMock.mock.callCount(), 1);
  });

  // The whole pass runs inside a deferred callback, so one card's bad descriptor
  // would otherwise hang the battle launch rather than costing its own effect.
  it("logs and skips a descriptor whose op throws, and still applies later mods", () => {
    const errorMock = mock.method(console, "error", () => {});
    // A null build entry throws the moment any build op reads its to_build.
    const json = {
      build_list: [null],
      platoon_templates: { Squad1: { units: [] } },
    };

    assert.doesNotThrow(() => {
      applyAiMods(json, [
        { op: "remove", toBuild: "Bot", value: 1 },
        { op: "squad", toBuild: "Squad1", value: "Tank" },
      ]);
    });

    assert.equal(errorMock.mock.callCount(), 1);
    assert.deepEqual(
      json.platoon_templates.Squad1.units,
      ["Tank"],
      "the descriptor after the throwing one still applied"
    );
  });

  it("does not throw on a new op where the build entry has no build_conditions", () => {
    const json = buildJson([{ to_build: "Bot" }]);
    assert.doesNotThrow(() => {
      applyAiMods(json, [{ op: "new", toBuild: "Bot", value: { a: 1 } }]);
    });
    assert.equal(json.build_list[0].build_conditions, undefined);
  });

  it("does not throw on a squad op where the template has no units array", () => {
    const json = { platoon_templates: { Squad1: {} } };
    assert.doesNotThrow(() => {
      applyAiMods(json, [{ op: "squad", toBuild: "Squad1", value: "Tank" }]);
    });
  });

  it("does not throw on a squad op where the file has no platoon_templates", () => {
    assert.doesNotThrow(() => {
      applyAiMods({}, [{ op: "squad", toBuild: "Squad1", value: "Tank" }]);
    });
  });
});
