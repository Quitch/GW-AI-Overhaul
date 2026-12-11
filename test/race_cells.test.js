"use strict";

// gw_play/race_cells.js: signatureOf, the cache key for a unit list read,
// which decides whether a later caller may reuse an earlier read's specs and
// cells; and what load and indexFor keep of a read in which a spec failed.

const { describe, it, beforeEach, afterEach, mock } = require("node:test");
const assert = require("node:assert/strict");
const {
  MOD_ROOT,
  loadCouiModule,
  requireShippedModule,
} = require("../scripts/lib/amd-loader.js");
const { createGlobalStubs } = require("../scripts/lib/global-stubs.js");
const {
  FIXTURE_RACE,
  FIXTURE_SPECS,
  FIXTURE_UNITS,
} = require("../scripts/lib/race-fixture.js");

const { signatureOf } = requireShippedModule(
  MOD_ROOT + "/gw_play/race_cells.js"
);
const raceCells = loadCouiModule(MOD_ROOT + "/gw_play/race_cells.js");
const races = loadCouiModule(MOD_ROOT + "/shared/races.js");
const specCache = loadCouiModule(MOD_ROOT + "/gw_play/spec_cache.js");

describe("signatureOf", () => {
  it("is the same for the same list", () => {
    assert.equal(
      signatureOf(["/pa/units/a.json", "/pa/units/b.json"]),
      signatureOf(["/pa/units/a.json", "/pa/units/b.json"])
    );
  });

  // One unit swapped for another of the same path length: the count and the
  // joined length match, and the key must still differ.
  it("differs for a list with the same count and total length", () => {
    assert.notEqual(
      signatureOf(["/pa/units/a.json", "/pa/units/b.json"]),
      signatureOf(["/pa/units/a.json", "/pa/units/c.json"])
    );
  });
});

// A spec read while a race's zip mounts can fail and then succeed. A read in
// which one failed was kept for the scene, so the race's cells never had the
// unit. The module caches per unit list, so each test reads its own list, and
// spec_cache.js keeps what it read, so each test starts it empty.
describe("a read in which a spec failed", () => {
  const stubs = createGlobalStubs();
  const [FX_TANK] = FIXTURE_UNITS.filter((path) => path.includes("/fx_tank/"));

  beforeEach(() => {
    specCache.clearCache();
    mock.method(console, "log", () => {});
    mock.method(console, "warn", () => {});
  });

  afterEach(() => {
    stubs.restoreGlobals();
    races.reset();
    mock.restoreAll();
  });

  // $.ajax as gameFilePaths.specFetch calls it, over the fixture's specs. The
  // path a test adds to make its list its own reads as an empty spec. A path
  // in `bodies` is served that text instead.
  function serveSpecs(unreadable, bodies = {}) {
    stubs.setGlobal("$", {
      ajax: (options) => {
        const item = options.url.slice("coui:/".length);
        setImmediate(() => {
          if (unreadable.has(item)) {
            options.error({}, "error", "not mounted yet");
          } else if (Object.hasOwn(bodies, item)) {
            options.success(bodies[item]);
          } else {
            options.success(JSON.stringify(FIXTURE_SPECS[item] || {}));
          }
        });
      },
    });
  }

  it("is read again by the next caller, and kept once whole", async () => {
    const unreadable = new Set([FX_TANK]);
    serveSpecs(unreadable);
    const units = FIXTURE_UNITS.concat(["/pa/units/load_test.json"]);

    const first = await raceCells.load(units);
    unreadable.clear();
    const second = await raceCells.load(units);
    const third = await raceCells.load(units);

    assert.ok(!Object.hasOwn(first.specs, FX_TANK));
    assert.ok(Object.hasOwn(second.specs, FX_TANK));
    assert.equal(third, second);
  });

  it("builds the race's cells again for the next caller, and keeps them once whole", async () => {
    races.register(FIXTURE_RACE);
    const unreadable = new Set([FX_TANK]);
    serveSpecs(unreadable);
    const units = FIXTURE_UNITS.concat(["/pa/units/index_test.json"]);

    const first = await raceCells.indexFor("fixture", units);
    unreadable.clear();
    const second = await raceCells.indexFor("fixture", units);
    const third = await raceCells.indexFor("fixture", units);

    assert.ok(!first.race.units.includes(FX_TANK));
    assert.ok(second.race.units.includes(FX_TANK));
    assert.equal(races.cellsOf("fixture"), second);
    assert.equal(third, second);
  });

  it("builds the race's cells again when its disabled units change", async () => {
    races.register(
      Object.assign({}, FIXTURE_RACE, {
        disabledUnits: [
          { units: [FX_TANK], unlessServerMods: ["com.example.fix"] },
        ],
      })
    );
    serveSpecs(new Set());
    const units = FIXTURE_UNITS.concat(["/pa/units/disabled_test.json"]);

    races.setActiveServerMods([]);
    const disabled = await raceCells.indexFor("fixture", units);
    races.setActiveServerMods([{ identifier: "com.example.fix" }]);
    const enabled = await raceCells.indexFor("fixture", units);

    assert.ok(!disabled.race.units.includes(FX_TANK));
    assert.equal(disabled.race.cellOf[FX_TANK], undefined);
    assert.ok(enabled.race.units.includes(FX_TANK));
    assert.equal(races.cellsOf("fixture"), enabled);

    races.setActiveServerMods([]);
    assert.equal(await raceCells.indexFor("fixture", units), disabled);
    assert.equal(races.cellsOf("fixture"), disabled);
  });

  it("still hands the partial cells to the caller that read them", async () => {
    races.register(FIXTURE_RACE);
    serveSpecs(new Set([FX_TANK]));
    const units = FIXTURE_UNITS.concat(["/pa/units/partial_test.json"]);

    const index = await raceCells.indexFor("fixture", units);

    assert.ok(index.race.units.length > 0);
    assert.equal(races.cellsOf("fixture"), index);
  });

  it("keeps the cells of a read in which a spec holds only null", async () => {
    races.register(FIXTURE_RACE);
    serveSpecs(new Set(), { [FX_TANK]: "null" });
    const units = FIXTURE_UNITS.concat(["/pa/units/null_test.json"]);

    const first = await raceCells.indexFor("fixture", units);
    const loaded = await raceCells.load(units);
    const second = await raceCells.indexFor("fixture", units);

    assert.ok(first.race.units.length > 0);
    assert.ok(!first.race.units.includes(FX_TANK));
    assert.deepEqual(loaded.failed, []);
    assert.equal(second, first);
  });
});

// After a battle the referee's memory file holds /pa/units/unit_list.json:
// its armies' units, each tagged. Beside it the referee mounts the untagged
// list it read.
describe("the unit list read", () => {
  const stubs = createGlobalStubs();
  const BARE = "coui://pa/units/unit_list.json";
  const KEPT = "coui://pa/units/gwo_untagged_unit_list.json";
  let lists;
  let listUrls;

  beforeEach(() => {
    specCache.clearCache();
    listUrls = [];
    stubs.setGlobal("$", {
      ajax: (options) => {
        setImmediate(() => {
          if (options.url === BARE || options.url === KEPT) {
            listUrls.push(options.url);
            const list = lists[options.url];
            if (typeof list === "string") {
              options.success(list);
            } else if (list) {
              options.success(JSON.stringify({ units: list }));
            } else {
              options.error({}, "error", "Not Found");
            }
          } else {
            options.success("{}");
          }
        });
      },
    });
  });

  afterEach(() => {
    stubs.restoreGlobals();
  });

  it("reads the bare list alone when it is untagged", async () => {
    lists = { [BARE]: ["/pa/units/bare_a.json"] };

    const loaded = await raceCells.load();

    assert.deepEqual(loaded.units, ["/pa/units/bare_a.json"]);
    assert.deepEqual(listUrls, [BARE]);
  });

  it("reads the kept list when the bare one is tagged", async () => {
    lists = {
      [BARE]: ["/pa/units/b.json.player0", "/pa/units/b.json.ai0"],
      [KEPT]: ["/pa/units/kept_b.json", "/pa/units/kept_c.json"],
    };

    const loaded = await raceCells.load();

    assert.deepEqual(loaded.units, [
      "/pa/units/kept_b.json",
      "/pa/units/kept_c.json",
    ]);
    assert.deepEqual(listUrls, [BARE, KEPT]);
  });

  it("rejects when the bare list is tagged and none is kept", async () => {
    lists = { [BARE]: ["/pa/units/d.json.player"] };

    await assert.rejects(raceCells.load(), /kept no untagged copy/);
  });

  it("counts only the referee's tags as tagged", async () => {
    lists = { [BARE]: ["/pa/units/i.JSON", "/pa/units/j.json "] };

    const loaded = await raceCells.load();

    assert.deepEqual(loaded.units, ["/pa/units/i.JSON", "/pa/units/j.json "]);
    assert.deepEqual(listUrls, [BARE]);
  });

  it("rejects a list that does not parse", async () => {
    lists = { [BARE]: "{ not json" };

    await assert.rejects(raceCells.load(), SyntaxError);
  });

  it("rejects when the kept list is tagged too", async () => {
    lists = {
      [BARE]: ["/pa/units/e.json.player"],
      [KEPT]: ["/pa/units/e.json.player"],
    };

    await assert.rejects(raceCells.load(), /is tagged/);
  });

  it("hands the referee the bare list to keep while it is untagged", async () => {
    lists = { [BARE]: ["/pa/units/f.json"] };

    assert.deepEqual(await raceCells.untaggedListFile(), {
      "/pa/units/gwo_untagged_unit_list.json": { units: ["/pa/units/f.json"] },
    });
  });

  it("hands the referee nothing to keep once the bare list is tagged", async () => {
    lists = {
      [BARE]: ["/pa/units/g.json.player"],
      [KEPT]: ["/pa/units/g.json"],
    };

    await assert.rejects(raceCells.untaggedListFile(), /is tagged/);
    assert.deepEqual(listUrls, [BARE]);
  });
});
