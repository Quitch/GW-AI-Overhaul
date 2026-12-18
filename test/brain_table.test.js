"use strict";

// shared/brain_table.js: the per-race AI brain table - cell options, row
// seeding, the effective brain per army, and what a war records. See races.md.

const { describe, it, beforeEach, afterEach } = require("node:test");
const assert = require("node:assert/strict");
const { MOD_ROOT, loadCouiModule } = require("../scripts/lib/amd-loader.js");
const { FIXTURE_RACE } = require("../scripts/lib/race-fixture.js");

const races = loadCouiModule(MOD_ROOT + "/shared/races.js");
const brainTable = loadCouiModule(MOD_ROOT + "/shared/brain_table.js");

beforeEach(() => {
  races.reset();
  races.register(FIXTURE_RACE);
  races.register({ id: "legion" });
});

afterEach(() => {
  races.reset();
});

describe("cellOptions", () => {
  it("offers only the brains that support the race", () => {
    assert.deepEqual(brainTable.cellOptions("mla"), [
      "Titans",
      "Queller",
      "Penchant",
    ]);
    assert.deepEqual(brainTable.cellOptions("legion"), [
      "Titans",
      "Queller",
      "Penchant",
    ]);
    assert.deepEqual(brainTable.cellOptions("fixture"), ["Titans"]);
  });
});

describe("seedRow", () => {
  it("carries the war-wide choice over, coerced where unsupported", () => {
    assert.deepEqual(brainTable.seedRow("legion", "Queller", "Penchant"), {
      enemy: "Queller",
      ally: "Penchant",
      coop: "Queller",
    });
    assert.deepEqual(brainTable.seedRow("fixture", "Queller", "Penchant"), {
      enemy: "Titans",
      ally: "Titans",
      coop: "Titans",
    });
    assert.deepEqual(brainTable.seedRow("mla", "Penchant", "Queller"), {
      enemy: "Penchant",
      ally: "Queller",
      coop: "Penchant",
    });
  });

  it("seeds the co-op cell from its own choice when one is set", () => {
    assert.deepEqual(
      brainTable.seedRow("legion", "Titans", "Titans", "Queller"),
      { enemy: "Titans", ally: "Titans", coop: "Queller" }
    );
    assert.equal(
      brainTable.seedRow("fixture", "Titans", "Titans", "Queller").coop,
      "Titans"
    );
  });
});

describe("rowsFor", () => {
  it("keeps a stored cell that is still offerable and seeds the rest", () => {
    const rows = brainTable.rowsFor(
      { legion: { enemy: "Titans" } },
      ["mla", "legion", "fixture"],
      "Queller",
      "Penchant"
    );

    assert.deepEqual(
      rows.map((row) => row.id),
      ["mla", "legion", "fixture"]
    );
    assert.equal(rows[1].enemy, "Titans"); // stored
    assert.equal(rows[1].ally, "Penchant"); // seeded
    assert.equal(rows[2].enemy, "Titans"); // seeded: Queller coerced
    assert.equal(rows[2].ally, "Titans"); // seeded: Penchant coerced
    assert.deepEqual(rows[1].options, ["Titans", "Queller", "Penchant"]);
    assert.equal(
      rows.some((row) => row.stale),
      false
    );
  });

  it("replaces a stored cell the race cannot run", () => {
    const rows = brainTable.rowsFor(
      { fixture: { enemy: "Queller", ally: "Penchant" } },
      ["fixture"],
      "Titans",
      "Titans"
    );

    assert.equal(rows[0].enemy, "Titans");
    assert.equal(rows[0].ally, "Titans");
  });

  it("appends a stored race no longer listed as a disabled row", () => {
    const rows = brainTable.rowsFor(
      { bugs: { enemy: "Titans", ally: "Titans" } },
      ["mla", "legion"],
      "Titans",
      "Titans"
    );

    assert.equal(rows.length, 3);
    assert.deepEqual(rows[2], {
      id: "bugs",
      stale: true,
      options: ["Titans"],
      allyOptions: ["Titans"],
      coopOptions: ["Titans"],
      enemy: "Titans",
      ally: "Titans",
      coop: "Titans",
      coopFollows: true,
    });
  });

  // The ally select binds allyOptions, so a stale row whose brains differ
  // shows its own ally brain rather than the enemy's.
  it("lists each side's own stored brain on a stale row", () => {
    const rows = brainTable.rowsFor(
      { bugs: { enemy: "Queller", ally: "Penchant" } },
      ["mla"],
      "Titans",
      "Titans"
    );

    assert.deepEqual(rows[1].options, ["Queller"]);
    assert.deepEqual(rows[1].allyOptions, ["Penchant"]);
    assert.equal(rows[1].ally, "Penchant");
    // Stored before the co-op column: it follows the opponent.
    assert.deepEqual(rows[1].coopOptions, ["Queller"]);
    assert.equal(rows[1].coop, "Queller");
  });

  it("lists a stale row's own stored co-op brain", () => {
    const rows = brainTable.rowsFor(
      { bugs: { enemy: "Queller", ally: "Penchant", coop: "Titans" } },
      ["mla"],
      "Titans",
      "Titans"
    );

    assert.deepEqual(rows[1].coopOptions, ["Titans"]);
    assert.equal(rows[1].coop, "Titans");
  });

  it("keeps a stored co-op cell, and follows the stored opponent without one", () => {
    const rows = brainTable.rowsFor(
      {
        legion: { enemy: "Titans", ally: "Titans", coop: "Queller" },
        fixture: { enemy: "Titans", ally: "Titans" },
      },
      ["mla", "legion", "fixture"],
      "Penchant",
      "Titans",
      "Queller"
    );

    assert.equal(rows[0].coop, "Queller"); // MLA: the war-wide co-op choice
    assert.equal(rows[1].coop, "Queller"); // stored
    assert.equal(rows[2].coop, "Titans"); // the stored opponent
    assert.deepEqual(rows[1].coopOptions, ["Titans", "Queller", "Penchant"]);
  });

  it("seeds an unstored co-op cell from the opponent's choice when none is set", () => {
    const rows = brainTable.rowsFor(undefined, ["mla", "legion"], "Queller");

    assert.equal(rows[0].coop, "Queller");
    assert.equal(rows[1].coop, "Queller");
  });

  it("seeds every row from nothing stored", () => {
    const rows = brainTable.rowsFor(
      undefined,
      ["mla", "fixture"],
      "Penchant",
      "Titans"
    );

    assert.deepEqual(rows[0], {
      id: "mla",
      stale: false,
      options: ["Titans", "Queller", "Penchant"],
      allyOptions: ["Titans", "Queller", "Penchant"],
      coopOptions: ["Titans", "Queller", "Penchant"],
      coopFollows: true,
      enemy: "Penchant",
      ally: "Titans",
      coop: "Penchant",
    });
    assert.equal(rows[1].enemy, "Titans"); // Penchant does not know the race
  });

  // An unset co-op cell follows the opponent, so the modal must not pin it
  // to whatever the opponent was when it opened.
  it("says which co-op cells follow their opponent", () => {
    const rows = brainTable.rowsFor(
      {
        legion: { enemy: "Queller", ally: "Titans", coop: "Titans" },
        bugs: { enemy: "Titans", ally: "Titans" },
      },
      ["mla", "legion", "bugs"],
      "Titans",
      "Titans"
    );
    assert.deepEqual(
      rows.map((row) => [row.id, row.coopFollows]),
      [
        ["mla", true],
        ["legion", false],
        ["bugs", true],
      ]
    );

    const pinned = brainTable.rowsFor(
      undefined,
      ["mla"],
      "Titans",
      "Titans",
      "Queller"
    );
    assert.equal(pinned[0].coopFollows, false);
    assert.equal(pinned[0].coop, "Queller");
  });

  // resolve gives a race with no stored row the war-wide co-op brain, so the
  // cell shows that brain rather than following the race's opponent.
  it("gives an unstored race row the war-wide co-op brain once one is picked", () => {
    const pinned = brainTable.rowsFor(
      undefined,
      ["mla", "legion"],
      "Titans",
      "Titans",
      "Queller"
    );
    assert.equal(pinned[1].coopFollows, false);
    assert.equal(pinned[1].coop, "Queller");
    assert.equal(
      pinned[1].coop,
      brainTable.resolve(
        undefined,
        "coop",
        "legion",
        "Titans",
        "Titans",
        "Queller"
      )
    );

    const following = brainTable.rowsFor(
      undefined,
      ["legion"],
      "Titans",
      "Titans"
    );
    assert.equal(following[0].coopFollows, true);
  });

  it("follows the opponent where a stored co-op brain cannot run the race", () => {
    const rows = brainTable.rowsFor(
      { fixture: { enemy: "Titans", ally: "Titans", coop: "Penchant" } },
      ["fixture"],
      "Titans",
      "Titans"
    );
    assert.equal(rows[0].coopFollows, true);
    assert.equal(rows[0].coop, "Titans");
  });
});

describe("resolve", () => {
  const table = {
    legion: { enemy: "Queller", ally: "Titans" },
    fixture: { enemy: "Queller", ally: "Penchant" },
  };

  it("answers from the race's row, per side", () => {
    assert.equal(
      brainTable.resolve(table, "enemy", "legion", "Penchant", "Penchant"),
      "Queller"
    );
    assert.equal(
      brainTable.resolve(table, "ally", "legion", "Penchant", "Penchant"),
      "Titans"
    );
  });

  it("coerces a row the race cannot run", () => {
    assert.equal(
      brainTable.resolve(table, "enemy", "fixture", "Titans", "Titans"),
      "Titans"
    );
    assert.equal(
      brainTable.resolve(table, "ally", "fixture", "Titans", "Titans"),
      "Titans"
    );
  });

  it("routes MLA to the war-wide strings, never the table", () => {
    const trap = { mla: { enemy: "Titans", ally: "Titans" } };

    assert.equal(
      brainTable.resolve(trap, "enemy", "mla", "Penchant", "Queller"),
      "Penchant"
    );
    assert.equal(
      brainTable.resolve(trap, "ally", "mla", "Penchant", "Queller"),
      "Queller"
    );
    assert.equal(
      brainTable.resolve(trap, "ally", undefined, "Penchant", undefined),
      "Penchant"
    );
  });

  it("answers the co-op side from the race's co-op cell", () => {
    const withCoop = {
      legion: { enemy: "Titans", ally: "Titans", coop: "Queller" },
    };

    assert.equal(
      brainTable.resolve(withCoop, "coop", "legion", "Titans", "Titans"),
      "Queller"
    );
    assert.equal(
      brainTable.resolve(withCoop, "enemy", "legion", "Titans", "Titans"),
      "Titans"
    );
  });

  // A war saved before the co-op column resolves its co-op side exactly like
  // its enemy side, row by row and for MLA.
  it("resolves a war saved before the co-op column like its enemy side", () => {
    for (const race of ["mla", "legion", "fixture", "bugs"]) {
      assert.equal(
        brainTable.resolve(table, "coop", race, "Penchant", "Titans"),
        brainTable.resolve(table, "enemy", race, "Penchant", "Titans"),
        race
      );
    }
  });

  it("routes MLA's co-op side to the war-wide co-op string", () => {
    assert.equal(
      brainTable.resolve(table, "coop", "mla", "Penchant", "Titans", "Queller"),
      "Queller"
    );
    // A race with no co-op cell follows its opponent, not the MLA string.
    assert.equal(
      brainTable.resolve(
        table,
        "coop",
        "legion",
        "Penchant",
        "Titans",
        "Titans"
      ),
      "Queller"
    );
    // A race with no row takes the co-op string.
    assert.equal(
      brainTable.resolve({}, "coop", "legion", "Titans", "Titans", "Queller"),
      "Queller"
    );
  });

  it("falls back to the strings for a race with no row, then to Titans", () => {
    assert.equal(
      brainTable.resolve({}, "enemy", "legion", "Queller", undefined),
      "Queller"
    );
    assert.equal(
      brainTable.resolve({}, "enemy", "fixture", "Penchant", undefined),
      "Titans"
    );
    assert.equal(
      brainTable.resolve(undefined, "enemy", "legion", undefined, undefined),
      "Titans"
    );
  });
});

describe("recordFor", () => {
  it("records one coerced row per non-MLA race", () => {
    const record = brainTable.recordFor(
      { legion: { enemy: "Queller", ally: "Penchant" } },
      ["mla", "legion", "fixture"],
      "Penchant",
      "Penchant"
    );

    assert.deepEqual(record, {
      legion: { enemy: "Queller", ally: "Penchant", coop: "Queller" },
      fixture: { enemy: "Titans", ally: "Titans", coop: "Titans" },
    });
  });

  it("records each race's co-op cell, coerced, beside the other two", () => {
    races.register({
      id: "bugs",
      ai: { queller: { serverMods: ["com.example.brain"] } },
    });
    races.setActiveServerMods([]);
    const record = brainTable.recordFor(
      {
        legion: { enemy: "Titans", ally: "Titans", coop: "Queller" },
        fixture: { enemy: "Titans", ally: "Titans", coop: "Queller" },
      },
      ["legion", "fixture", "bugs"],
      "Titans",
      "Titans",
      "Queller"
    );

    assert.deepEqual(record, {
      legion: { enemy: "Titans", ally: "Titans", coop: "Queller" },
      fixture: { enemy: "Titans", ally: "Titans", coop: "Titans" },
      // No row: the war-wide co-op choice, coerced for the race, whose
      // Queller layer's server mod is not active.
      bugs: { enemy: "Titans", ally: "Titans", coop: "Titans" },
    });
  });

  it("seeds unstored races from the strings and never records MLA", () => {
    const record = brainTable.recordFor(
      undefined,
      ["mla"],
      "Queller",
      "Titans"
    );

    assert.deepEqual(record, {});
  });
});
