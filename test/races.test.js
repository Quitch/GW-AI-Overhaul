"use strict";

// shared/races.js: the race registry and the pure brain, path and deal rules
// every race-aware caller routes through. See races.md.

const { describe, it, beforeEach, afterEach } = require("node:test");
const assert = require("node:assert/strict");
const { MOD_ROOT, loadCouiModule } = require("../scripts/lib/amd-loader.js");
const {
  FIXTURE_RACE,
  fixtureIndex,
  predictableRng,
} = require("../scripts/lib/race-fixture.js");

const races = loadCouiModule(MOD_ROOT + "/shared/races.js");
const gwoUnit = loadCouiModule(MOD_ROOT + "/shared/units.js");
const shipped = loadCouiModule(MOD_ROOT + "/shared/races_shipped.js");
const harvested = require("./fixtures/unit_types.json").units;

beforeEach(() => {
  races.reset();
  races.register(FIXTURE_RACE);
});

afterEach(() => {
  races.reset();
});

describe("registry", () => {
  it("lists MLA first and normalises a race's id and server mod identifiers", () => {
    assert.deepEqual(
      races.all().map((race) => race.id),
      ["mla", "fixture"]
    );
    assert.deepEqual(races.byId("FIXTURE").serverMods, [
      "com.example.fixture-server",
      "com.example.fixture-server-dev",
    ]);
    assert.equal(races.byId(undefined), races.byId("mla"));
    assert.equal(races.byId("nope"), undefined);
  });

  it("refuses a race without an id, or one calling itself mla", () => {
    assert.throws(() => races.register({}), /needs an id/);
    assert.throws(() => races.register({ id: "MLA" }), /needs an id/);
  });

  it("re-registering an id replaces it without duplicating the listing", () => {
    races.register(Object.assign({}, FIXTURE_RACE, { name: "Again" }));

    assert.equal(races.all().length, 2);
    assert.equal(races.byId("fixture").name, "Again");
  });

  it("compiles unit names by path and keeps the race table", () => {
    races.register({
      id: "odd",
      units: { x: "/pa/units/x.json", y: "/pa/units/y.json" },
      unitNames: { x: "Ex", z: "Zed" },
    });

    assert.deepEqual(races.byId("odd").unitNames, { "/pa/units/x.json": "Ex" });
    assert.equal(races.byId("odd").units.y, "/pa/units/y.json");
  });

  it("treats an unknown id as MLA", () => {
    assert.equal(races.isMla("nope"), true);
    assert.equal(races.isMla("fixture"), false);
    assert.equal(races.isMla(""), true);
  });
});

describe("detect", () => {
  it("keeps MLA and any race with one of its server mods active, in any case", () => {
    assert.deepEqual(
      races.detect(["Com.Example.Fixture-Server-DEV"]).map((r) => r.id),
      ["mla", "fixture"]
    );
    assert.deepEqual(
      races.detect(["com.other"]).map((r) => r.id),
      ["mla"]
    );
    assert.deepEqual(
      races.detect(undefined).map((r) => r.id),
      ["mla"]
    );
  });
});

describe("AI-only races", () => {
  it("takes aiOnly from the descriptor only when it is true", () => {
    races.register(
      Object.assign({}, FIXTURE_RACE, { id: "machines", aiOnly: true })
    );
    races.register(
      Object.assign({}, FIXTURE_RACE, { id: "almost", aiOnly: "true" })
    );

    assert.equal(races.byId("machines").aiOnly, true);
    assert.equal(races.byId("almost").aiOnly, false);
    assert.equal(races.byId("fixture").aiOnly, false);
    assert.equal(races.isAiOnly("MACHINES"), true);
    assert.equal(races.isAiOnly(races.byId("machines")), true);
    assert.equal(races.isAiOnly({ id: "raw", aiOnly: true }), true);
    for (const race of ["almost", "fixture", "mla", "nope", undefined, null]) {
      assert.equal(races.isAiOnly(race), false, String(race));
    }
  });

  it("leaves AI-only races out of an offer of descriptors or ids, in order", () => {
    races.register(
      Object.assign({}, FIXTURE_RACE, { id: "machines", aiOnly: true })
    );
    races.register(Object.assign({}, FIXTURE_RACE, { id: "second" }));

    assert.deepEqual(
      races.offerable(races.all()).map((race) => race.id),
      ["mla", "fixture", "second"]
    );
    assert.deepEqual(races.offerable(["second", "machines", "mla"]), [
      "second",
      "mla",
    ]);
    assert.deepEqual(races.offerable(undefined), []);
  });

  it("still detects an AI-only race whose server mod is active", () => {
    races.register(
      Object.assign({}, FIXTURE_RACE, {
        id: "machines",
        aiOnly: true,
        serverMods: ["com.example.machines-ai"],
      })
    );

    assert.deepEqual(
      races.detect(["com.example.machines-ai"]).map((race) => race.id),
      ["mla", "machines"]
    );
  });
});

describe("brains", () => {
  it("supports MLA everywhere, Legion, Bugs and Exiles on Queller and Penchant, and every race on Titans", () => {
    assert.equal(races.supportedBy("Penchant", "mla"), true);
    assert.equal(races.supportedBy("Penchant", "fixture"), false);
    races.register({ id: "legion" });
    races.register({ id: "bugs" });
    races.register({ id: "exiles" });
    assert.equal(races.supportedBy("Queller", "legion"), true);
    assert.equal(races.supportedBy("Penchant", "legion"), true);
    assert.equal(races.supportedBy("Penchant", "bugs"), true);
    assert.equal(races.supportedBy("Queller", "bugs"), true);
    assert.equal(races.supportedBy("Penchant", "exiles"), true);
    assert.equal(races.supportedBy("Queller", "exiles"), true);
    assert.equal(races.supportedBy("Queller", "fixture"), false);
    assert.equal(races.supportedBy("Titans", "fixture"), true);
    assert.equal(races.supportedBy("Unknown", "fixture"), false);
  });

  it("runs a race whose layer names server mods while one is active as a zip, or before the first read", () => {
    races.register({
      id: "bugs",
      ai: { queller: { serverMods: ["com.example.brain"] } },
    });

    assert.equal(races.supportedBy("Queller", "bugs"), true);
    races.setActiveServerMods([]);
    assert.equal(races.supportedBy("Queller", "bugs"), false);
    assert.equal(races.brainFor("Queller", "bugs"), "Titans");
    assert.deepEqual(races.brainsFor(["bugs"]), ["Titans", "Penchant"]);
    assert.equal(races.supportedBy("Penchant", "bugs"), true);
    assert.equal(races.supportedBy("Queller", "mla"), true);
    races.setActiveServerMods([
      { identifier: "com.example.brain", fileSystem: true },
    ]);
    assert.equal(races.supportedBy("Queller", "bugs"), false);
    races.setActiveServerMods([{ identifier: "COM.Example.Brain" }]);
    assert.equal(races.supportedBy("Queller", "bugs"), true);
    assert.equal(races.brainFor("Queller", "bugs"), "Queller");
  });

  it("runs the shipped Bugs and Exiles on Queller only while a zip copy of Queller AI is active", () => {
    const RELEASE = "com.pa.quitch.qQuellerAI";
    races.registerShipped();

    for (const race of ["bugs", "exiles"]) {
      const brainWith = (mods) => {
        races.setActiveServerMods(mods);
        return races.brainFor("Queller", race);
      };

      assert.equal(brainWith([]), "Titans", race);
      assert.equal(brainWith([{ identifier: RELEASE }]), "Queller", race);
      assert.equal(
        brainWith([{ identifier: RELEASE + "-dev" }]),
        "Queller",
        race
      );
      assert.equal(
        brainWith([{ identifier: RELEASE, fileSystem: true }]),
        "Titans",
        race
      );
      assert.equal(races.brainFor("Penchant", race), "Penchant", race);
    }
  });

  it("falls back to Titans for an unsupported pair", () => {
    assert.equal(races.brainFor("Penchant", "fixture"), "Titans");
    assert.equal(races.brainFor("Penchant", "mla"), "Penchant");
    races.register({ id: "legion" });
    assert.equal(races.brainFor("Queller", "legion"), "Queller");
    assert.equal(races.brainFor("Penchant", "legion"), "Penchant");
  });

  it("lists the brains that support every race in play", () => {
    races.register({ id: "legion" });

    assert.deepEqual(races.brainsFor([]), ["Titans", "Queller", "Penchant"]);
    assert.deepEqual(races.brainsFor(["mla"]), [
      "Titans",
      "Queller",
      "Penchant",
    ]);
    assert.deepEqual(races.brainsFor(["mla", "legion"]), [
      "Titans",
      "Queller",
      "Penchant",
    ]);
    assert.deepEqual(races.brainsFor(["legion", "fixture"]), ["Titans"]);
    assert.deepEqual(races.brainsFor(["fixture"]), ["Titans"]);
  });
});

describe("cardUsable", () => {
  it("is true for MLA, for a card naming no units, and until the race's cells are built", () => {
    assert.equal(races.cardUsable("mla", [gwoUnit.dox]), true);
    assert.equal(races.cardUsable("fixture", []), true);
    assert.equal(races.cardUsable("fixture", undefined), true);
    assert.equal(races.cellsOf("fixture"), undefined);
    assert.equal(races.cardUsable("fixture", [gwoUnit.dox]), true);
  });

  it("reads the race's cells once set: a card the race can own something of", () => {
    const index = fixtureIndex();
    races.setCells("Fixture", index);

    assert.equal(races.cellsOf("fixture"), index);
    assert.equal(races.cardUsable("fixture", [gwoUnit.dox, gwoUnit.ant]), true);
    assert.equal(races.cardUsable("fixture", [gwoUnit.dox]), false);
    assert.equal(races.cardUsable("fixture", [gwoUnit.vehicleFactory]), true);
    races.reset();
    assert.equal(races.cellsOf("fixture"), undefined);
  });
});

describe("cardUsable for race and add-on units", () => {
  const {
    FIXTURE_ADDON,
    fixtureAddonIndex,
  } = require("../scripts/lib/race-fixture.js");
  const FX_TANK = FIXTURE_RACE.units.fxTank;
  const FX_ADDON_TANK = FIXTURE_ADDON.units.fxAddonTank;
  const OTHER_TANK = "/pa/units/land/o_tank/o_tank.json";

  it("counts every non-stock path of a race or add-on table as foreign", () => {
    races.register({
      id: "other",
      unitTypeBit: "Custom9",
      units: { oTank: OTHER_TANK, sharedAmmo: gwoUnit.antAmmo },
    });
    races.registerAddon(FIXTURE_ADDON);

    const foreign = races.foreignUnitPaths();
    assert.equal(foreign[FX_TANK], true);
    assert.equal(foreign[OTHER_TANK], true);
    assert.equal(foreign[FX_ADDON_TANK], true);
    assert.equal(foreign[gwoUnit.antAmmo], undefined);
    assert.equal(foreign[gwoUnit.ant], undefined);
    assert.equal(races.namesForeignUnit([gwoUnit.ant, [FX_TANK]]), true);
    assert.equal(races.namesForeignUnit([gwoUnit.antAmmo]), false);
    assert.equal(races.cardUsable("mla", [gwoUnit.antAmmo]), true);
    races.reset();
    assert.deepEqual(races.foreignUnitPaths(), {});
  });

  it("offers a race-only card to that race alone, before and after its cells", () => {
    races.register({ id: "other", unitTypeBit: "Custom9", units: {} });

    assert.equal(races.cardUsable("fixture", [FX_TANK]), true);
    assert.equal(races.cardUsable("mla", [FX_TANK]), false);
    assert.equal(races.cardUsable("other", [FX_TANK]), false);

    races.setCells("fixture", fixtureIndex());
    assert.equal(races.cardUsable("fixture", [FX_TANK]), true);
    assert.equal(
      races.cardUsable("fixture", [FIXTURE_RACE.units.fxTankAmmo]),
      true
    );
    assert.equal(races.cardUsable("mla", [FX_TANK]), false);
  });

  it("offers a mixed card by either half, and reads a nested group", () => {
    races.setCells("fixture", fixtureIndex());

    assert.equal(races.cardUsable("mla", [FX_TANK, gwoUnit.dox]), true);
    assert.equal(races.cardUsable("fixture", [FX_TANK, gwoUnit.dox]), true);
    assert.equal(races.cardUsable("fixture", [[FX_TANK], gwoUnit.dox]), true);
    assert.equal(races.cardUsable("mla", [[[FX_TANK]]]), false);
    assert.equal(races.cardUsable("fixture", [[gwoUnit.dox]]), false);
  });

  it("offers an add-on card only once the player's index holds the unit", () => {
    races.registerAddon(FIXTURE_ADDON);
    races.activateAddons(["fixture_addon"]);

    assert.equal(races.cardUsable("mla", [FX_ADDON_TANK]), false);
    assert.equal(races.cardUsable("fixture", [FX_ADDON_TANK]), false);

    races.setCells("mla", fixtureAddonIndex());
    races.setCells("fixture", fixtureIndex());
    assert.equal(races.fieldsUnit("mla", FX_ADDON_TANK), true);
    assert.equal(
      races.fieldsUnit("mla", FIXTURE_ADDON.units.fxExclusive),
      true
    );
    assert.equal(races.cardUsable("mla", [FX_ADDON_TANK]), true);
    assert.equal(races.cardUsable("fixture", [FX_ADDON_TANK]), false);
  });

  it("counts an exclusive unit only for a race that can build it", () => {
    const {
      FIXTURE_ADDON_SPECS,
      FIXTURE_ADDON_UNITS,
      FIXTURE_SPECS,
      FIXTURE_UNITS,
    } = require("../scripts/lib/race-fixture.js");
    const unitCells = loadCouiModule(MOD_ROOT + "/shared/unit_cells.js");
    const units = FIXTURE_UNITS.concat(FIXTURE_ADDON_UNITS);
    const specs = Object.assign({}, FIXTURE_SPECS, FIXTURE_ADDON_SPECS);
    const exclusive = FIXTURE_ADDON.units.fxExclusive;
    races.registerAddon(FIXTURE_ADDON);
    races.setCells("mla", fixtureAddonIndex());
    const addonPaths = races.addonUnitPaths();
    races.setCells("fixture", {
      vanilla: unitCells.buildIndex(
        units,
        specs,
        (types, path) => unitCells.vanillaMember(types) && !addonPaths[path]
      ),
      race: unitCells.buildIndex(
        units,
        specs,
        unitCells.raceMember("Custom7"),
        unitCells.exclusiveMember(races.knownBits())
      ),
    });

    assert.equal(races.cellsOf("fixture").race.exclusive[exclusive], true);
    assert.equal(races.fieldsUnit("fixture", exclusive), false);
    assert.equal(races.fieldsUnit("mla", exclusive), true);
  });
});

describe("what a race player fields, and the mods that reach it", () => {
  const {
    FIXTURE_SPECS,
    FIXTURE_UNITS,
  } = require("../scripts/lib/race-fixture.js");
  const unitCells = loadCouiModule(MOD_ROOT + "/shared/unit_cells.js");
  const FX_TANK = FIXTURE_RACE.units.fxTank;
  const OTHER_TANK = "/pa/units/land/o_tank/o_tank.json";
  const STALE = "/pa/units/land/fx_gone/fx_gone.json";
  // A race file that carries no faction bit: the vanilla index holds it in
  // the Ant's cell.
  const BITLESS = "/pa/units/land/fx_bitless/fx_bitless.json";
  const mod = (file) => ({
    file,
    path: "max_health",
    op: "multiply",
    value: 2,
  });

  beforeEach(() => {
    races.reset();
    races.register(
      Object.assign({}, FIXTURE_RACE, {
        units: Object.assign({}, FIXTURE_RACE.units, {
          fxGone: STALE,
          fxBitless: BITLESS,
        }),
      })
    );
    races.register({
      id: "other",
      unitTypeBit: "Custom9",
      units: { oTank: OTHER_TANK },
    });
  });

  const bitlessIndex = () => {
    const units = FIXTURE_UNITS.concat(BITLESS);
    const specs = Object.assign({}, FIXTURE_SPECS, {
      [BITLESS]: {
        unit_types: ["Basic", "Land", "Mobile", "Offense", "Tank"].map(
          (tag) => "UNITTYPE_" + tag
        ),
      },
    });
    return {
      vanilla: unitCells.buildIndex(units, specs, unitCells.vanillaMember),
      race: unitCells.buildIndex(units, specs, unitCells.raceMember("Custom7")),
    };
  };

  it("owns stock paths and the race's own, never another race's", () => {
    const held = [gwoUnit.ant, FX_TANK, OTHER_TANK];

    assert.deepEqual(races.ownedPaths("fixture", held), [gwoUnit.ant, FX_TANK]);
    assert.deepEqual(races.ownedPaths("mla", held), [gwoUnit.ant]);
    assert.deepEqual(races.fieldedFor("fixture", held), held);

    const index = fixtureIndex();
    const owned = races.ownedPaths("fixture", held.concat(STALE), index);
    const fielded = races.fieldedFor("fixture", owned, index);
    assert.ok(fielded.includes(FX_TANK));
    assert.ok(fielded.includes(STALE));
    assert.equal(fielded.includes(OTHER_TANK), false);
  });

  // See races.md, "Capability cells": a removal holds through translation.
  it("brings no removed path in, but keeps a held one", () => {
    const held = [gwoUnit.ant, FX_TANK];

    assert.deepEqual(
      races.fieldedFor("fixture", held, undefined, [FX_TANK]),
      held
    );

    const index = fixtureIndex();
    const owned = races.ownedPaths("fixture", [gwoUnit.ant], index);
    assert.ok(races.fieldedFor("fixture", owned, index).includes(FX_TANK));
    assert.ok(races.fieldedFor("fixture", owned, index, []).includes(FX_TANK));
    assert.equal(
      races.fieldedFor("fixture", owned, index, [FX_TANK]).includes(FX_TANK),
      false
    );
  });

  it("reads the index it is handed, not only the published one", () => {
    const {
      FIXTURE_ADDON,
      fixtureAddonIndex,
    } = require("../scripts/lib/race-fixture.js");
    const addonTank = FIXTURE_ADDON.units.fxAddonTank;
    races.registerAddon(FIXTURE_ADDON);
    const index = fixtureAddonIndex();

    assert.equal(races.cellsOf("mla"), undefined);
    assert.equal(races.fieldsUnit("mla", addonTank), false);
    assert.equal(races.fieldsUnit("mla", addonTank, index), true);
    assert.deepEqual(races.ownedPaths("mla", [addonTank], index), [addonTank]);
  });

  it("keeps a mod on a file the player's specs hold, whoever's table lists it", () => {
    const has = (file) => file === OTHER_TANK;

    assert.deepEqual(
      races.modsFor("fixture", [mod(OTHER_TANK)], undefined, has),
      [mod(OTHER_TANK)]
    );
    assert.deepEqual(races.modsFor("fixture", [mod(OTHER_TANK)]), []);
  });

  it("drops a mod on another race's path, and keeps stock, own, and file-less mods", () => {
    const filelessMod = { path: "x", op: "replace", value: 1 };
    const mods = [
      mod(gwoUnit.dox),
      mod(FX_TANK),
      mod(OTHER_TANK),
      mod(STALE),
      filelessMod,
    ];

    assert.deepEqual(races.modsFor("fixture", mods), [
      mod(gwoUnit.dox),
      mod(FX_TANK),
      mod(STALE),
      filelessMod,
    ]);
    assert.deepEqual(races.modsFor("mla", mods), [
      mod(gwoUnit.dox),
      filelessMod,
    ]);
  });

  it("keeps a raceOnly mod for an army of the race it names, and for no other", () => {
    const own = Object.assign(mod(gwoUnit.dox), { raceOnly: "fixture" });
    const mla = Object.assign(mod(gwoUnit.dox), { raceOnly: "mla" });
    const index = fixtureIndex();

    assert.deepEqual(races.modsFor("fixture", [own, mla]), [own]);
    assert.deepEqual(
      races
        .modsFor("fixture", [own, mla], index, () => true)
        .filter((kept) => kept.file === gwoUnit.dox),
      [own]
    );
    for (const army of ["mla", undefined, "not-registered"]) {
      assert.deepEqual(races.modsFor(army, [own, mla]), [mla], String(army));
    }
  });

  it("changes a race file as named once the cells are built, never re-aimed by cell", () => {
    const index = bitlessIndex();
    races.setCells("fixture", index);

    assert.equal(
      index.vanilla.cellOf[BITLESS],
      index.vanilla.cellOf[gwoUnit.ant]
    );
    assert.deepEqual(
      unitCells.expandMods([mod(BITLESS)], index.vanilla, index.race),
      [mod(FX_TANK)]
    );
    assert.deepEqual(races.modsFor("fixture", [mod(BITLESS)], index), [
      mod(BITLESS),
    ]);
    assert.deepEqual(races.modsFor("fixture", [mod(gwoUnit.ant)], index), [
      mod(FX_TANK),
    ]);
  });

  it("lists a card's units for the tooltip: fielded race units, and stock units by cell", () => {
    const index = fixtureIndex();
    races.setCells("fixture", index);

    assert.deepEqual(
      races.cardUnitsFor(
        "fixture",
        [gwoUnit.ant, [gwoUnit.dox, OTHER_TANK], FX_TANK],
        index
      ),
      [FX_TANK]
    );
    assert.deepEqual(races.cardUnitsFor("mla", [gwoUnit.ant, FX_TANK]), [
      gwoUnit.ant,
    ]);
  });

  describe("a card whose every mod is stockOnly", () => {
    const kept = (file) => Object.assign({ stockOnly: true }, mod(file));

    it("lists a race player the units its entry and its mods name, with no stand-ins", () => {
      const index = fixtureIndex();
      races.setCells("fixture", index);

      assert.deepEqual(
        races.cardUnitsFor("fixture", [gwoUnit.ant, gwoUnit.commander], index, [
          kept(FX_TANK),
          kept(FIXTURE_RACE.units.fxTankAmmo),
          kept(gwoUnit.ant),
          kept(gwoUnit.antAmmo),
          kept(OTHER_TANK),
        ]),
        [gwoUnit.commander, FX_TANK]
      );
    });

    it("lists a race player the Colonel its mod names, as it lists the commander", () => {
      const index = fixtureIndex();
      races.setCells("fixture", index);
      const of = (entry) =>
        races.cardUnitsFor("fixture", entry, index, [
          kept(gwoUnit.colonel),
          kept(FX_TANK),
        ]);

      assert.deepEqual(of([gwoUnit.colonel, gwoUnit.ant]), [
        gwoUnit.colonel,
        FX_TANK,
      ]);
      index.vanilla.cellOf[gwoUnit.colonel] = "Bot/Advanced/Commander";
      assert.deepEqual(of([gwoUnit.colonel, gwoUnit.ant]), [
        gwoUnit.colonel,
        FX_TANK,
      ]);
      assert.deepEqual(of([gwoUnit.ant]), [gwoUnit.colonel, FX_TANK]);
    });

    it("lists an MLA player with an add-on no stand-in, unless a mod travels", () => {
      const {
        FIXTURE_ADDON,
        fixtureAddonIndex,
      } = require("../scripts/lib/race-fixture.js");
      races.registerAddon(FIXTURE_ADDON);
      const index = fixtureAddonIndex();
      const addonTank = FIXTURE_ADDON.units.fxAddonTank;
      const of = (mods) =>
        races.cardUnitsFor("mla", [gwoUnit.ant], index, mods);

      assert.deepEqual(of(undefined), [gwoUnit.ant, addonTank]);
      assert.deepEqual(of([]), [gwoUnit.ant, addonTank]);
      assert.deepEqual(of([kept(gwoUnit.ant), mod(gwoUnit.antAmmo)]), [
        gwoUnit.ant,
        addonTank,
      ]);
      assert.deepEqual(of([kept(gwoUnit.ant), kept(gwoUnit.antWeapon)]), [
        gwoUnit.ant,
      ]);
      assert.deepEqual(of([kept(gwoUnit.antAmmo)]), [gwoUnit.ant]);
    });

    it("lists the entry alone before the cells are built", () => {
      assert.deepEqual(
        races.cardUnitsFor("mla", [gwoUnit.ant], undefined, [
          kept(gwoUnit.dox),
        ]),
        [gwoUnit.ant]
      );
    });
  });
});

describe("raceOf", () => {
  it("reads an AI's race, an inventory's tag, and defaults to MLA", () => {
    assert.equal(races.raceOf({ race: "Fixture" }), "fixture");
    assert.equal(races.raceOf({ race: "unregistered" }), "mla");
    assert.equal(
      races.raceOf({
        getTag: (ns, key) =>
          ns === "global" && key === "playerRace" ? "fixture" : undefined,
      }),
      "fixture"
    );
    assert.equal(races.raceOf({ getTag: () => undefined }), "mla");
    assert.equal(races.raceOf({}), "mla");
    assert.equal(races.raceOf(undefined), "mla");
  });

  // A host's co-op record holds inventory.save(), which is ko.toJS: the
  // prototype's getTag is copied, and it reads tags() as the observable a
  // plain copy no longer has.
  it("reads a saved inventory's plain tags without calling its copied getTag", () => {
    const saved = {
      tags: { global: { playerRace: "Fixture" } },
      getTag: function () {
        return this.tags().global;
      },
    };

    assert.equal(races.raceOf(saved), "fixture");
  });
});

describe("liveRootOf", () => {
  it("gives Penchant the root its race trees read the race mod from, and no other brain one", () => {
    assert.equal(races.liveRootOf("Penchant"), "/pa/ai/");
    assert.equal(races.liveRootOf("penchant"), "/pa/ai/");
    for (const brain of ["Titans", "Queller", "constructor", undefined]) {
      assert.equal(races.liveRootOf(brain), undefined, String(brain));
    }
  });
});

describe("aiRoot", () => {
  it("inserts the race into the first path segment and leaves MLA alone", () => {
    assert.equal(races.aiRoot("fixture", "/pa/ai/"), "/pa/ai_race_fixture/");
    assert.equal(
      races.aiRoot("fixture", "/pa/ai_queller/q_uber/"),
      "/pa/ai_queller_race_fixture/q_uber/"
    );
    assert.equal(
      races.aiRoot("fixture", "/pa/ai_penchant/player_guardians/"),
      "/pa/ai_penchant_race_fixture/player_guardians/"
    );
    assert.equal(races.aiRoot("mla", "/pa/ai/"), "/pa/ai/");
    assert.equal(races.aiRoot("fixture", "/pa/ai"), "/pa/ai_race_fixture");
  });
});

describe("commanderRetagMods", () => {
  it("swaps the vanilla unit-type bit for the race's and replaces the build list and metal extractor names", () => {
    const unicorn = "/pa/units/commanders/raptor_unicorn/raptor_unicorn.json";

    assert.deepEqual(races.unitRetagMods("fixture", gwoUnit.colonel), [
      {
        file: gwoUnit.colonel,
        path: "unit_types",
        op: "pull",
        value: ["UNITTYPE_Custom58"],
      },
      {
        file: gwoUnit.colonel,
        path: "unit_types",
        op: "push",
        value: ["UNITTYPE_Custom7"],
      },
    ]);
    assert.deepEqual(races.unitRetagMods("mla", gwoUnit.colonel), []);

    assert.deepEqual(races.commanderRetagMods("fixture", unicorn), [
      {
        file: unicorn,
        path: "unit_types",
        op: "pull",
        value: ["UNITTYPE_Custom58"],
      },
      {
        file: unicorn,
        path: "unit_types",
        op: "push",
        value: ["UNITTYPE_Custom7"],
      },
      {
        file: unicorn,
        path: "buildable_types",
        op: "replace",
        value: "CmdBuild & Custom7",
      },
      {
        file: unicorn,
        path: "ai_metal_extractor_names",
        op: "replace",
        value: {
          basic: "FixtureBasicMetalExtractor",
          advanced: "FixtureAdvancedMetalExtractor",
        },
      },
    ]);
    assert.deepEqual(races.commanderRetagMods("mla", unicorn), []);
  });

  it("names no metal extractors for a race that declares none", () => {
    const unicorn = "/pa/units/commanders/raptor_unicorn/raptor_unicorn.json";
    races.register(
      Object.assign({}, FIXTURE_RACE, {
        commanderTypes: {
          unitType: "UNITTYPE_Custom7",
          buildable: "CmdBuild & Custom7",
        },
      })
    );

    assert.deepEqual(
      races.commanderRetagMods("fixture", unicorn).map((mod) => mod.path),
      ["unit_types", "unit_types", "buildable_types"]
    );
  });
});

describe("commanderArtHue", () => {
  it("reads the race's art hue and defaults to MLA's blue", () => {
    assert.equal(races.commanderArtHue("mla"), 210);
    assert.equal(races.commanderArtHue("fixture"), 210);
    races.register(Object.assign({}, FIXTURE_RACE, { commanderArtHue: 0 }));
    assert.equal(races.commanderArtHue("fixture"), 0);
  });
});

describe("raceBadge", () => {
  const factions = [
    { color: [[0, 176, 255]] },
    { color: [[145, 87, 199]] },
    { color: [[126, 226, 101]] },
    { color: [[236, 34, 35]] },
  ];

  it("gives MLA the stock player icon in Legonis Machina blue", () => {
    assert.deepEqual(races.raceBadge(races.byId("mla"), factions), {
      id: "mla",
      name: "!LOC:MLA",
      fill: races.STOCK_PLAYER_ICON.fill,
      outline: races.STOCK_PLAYER_ICON.outline,
      colour: "rgb(0,176,255)",
    });
    assert.deepEqual(
      races.raceBadge(undefined, factions),
      races.raceBadge(races.byId("mla"), factions)
    );
  });

  it("reads each shipped player race's player icon and faction colour", () => {
    const colours = {
      legion: "rgb(236,34,35)",
      bugs: "rgb(126,226,101)",
      exiles: "rgb(145,87,199)",
    };
    const playerRaces = races.offerable(shipped);
    assert.deepEqual(
      playerRaces.map((descriptor) => descriptor.id).sort(),
      Object.keys(colours).sort()
    );
    for (const descriptor of playerRaces) {
      const badge = races.raceBadge(descriptor, factions);
      assert.equal(badge.colour, colours[descriptor.id], descriptor.id);
      assert.equal(badge.fill, descriptor.playerIcon.fill, descriptor.id);
      assert.equal(badge.outline, descriptor.playerIcon.outline, descriptor.id);
    }
  });

  it("falls back to raceColour, then grey, and to the stock player icon", () => {
    const own = races.raceBadge(
      { id: "x", name: "X", raceColour: [10.4, 20, 30] },
      factions
    );
    assert.equal(own.colour, "rgb(10,20,30)");
    assert.equal(own.fill, races.STOCK_PLAYER_ICON.fill);

    const bare = races.raceBadge({ id: "x", name: "X" }, factions);
    assert.equal(bare.colour, "rgb(160,160,160)");
    assert.equal(bare.outline, races.STOCK_PLAYER_ICON.outline);
  });

  it("takes the stock pair whole when the race's pair is incomplete", () => {
    for (const playerIcon of [
      { fill: "coui://x/fill.png" },
      { fill: "coui://x/fill.png", outline: "" },
      { fill: 7, outline: "coui://x/outline.png" },
      "coui://x/fill.png",
    ]) {
      const badge = races.raceBadge({ id: "x", playerIcon }, factions);
      assert.equal(badge.fill, races.STOCK_PLAYER_ICON.fill);
      assert.equal(badge.outline, races.STOCK_PLAYER_ICON.outline);
    }
  });

  it("ignores a faction index or colour it cannot read", () => {
    for (const raceColour of [
      [Number.NaN, 0, 0],
      [Infinity, 0, 0],
      [1, 2],
    ]) {
      assert.equal(
        races.raceBadge({ id: "x", raceColour }, factions).colour,
        "rgb(160,160,160)",
        String(raceColour)
      );
    }
    for (const colourFaction of [9, -1, "1", null]) {
      assert.equal(
        races.raceBadge({ id: "x", colourFaction }, factions).colour,
        "rgb(160,160,160)",
        String(colourFaction)
      );
    }
    assert.equal(
      races.raceBadge({ id: "x", colourFaction: 0 }, [{ color: [["a"]] }])
        .colour,
      "rgb(160,160,160)"
    );
    assert.equal(
      races.raceBadge({ id: "x", colourFaction: 0, raceColour: [1, 2, 3] })
        .colour,
      "rgb(1,2,3)"
    );
  });
});

describe("commanderFor", () => {
  it("draws one of the race's commanders, and nothing for MLA", () => {
    assert.equal(
      races.commanderFor(predictableRng(), "fixture"),
      "/pa/units/commanders/fx_alpha/fx_alpha.json"
    );
    assert.equal(races.commanderFor(predictableRng(), "mla"), undefined);
    assert.match(
      races.commanderFor(undefined, "fixture"),
      /\/pa\/units\/commanders\/fx_(alpha|beta)\//
    );
  });
});

describe("assign", () => {
  it("draws independently by default, so repeats are allowed", () => {
    assert.deepEqual(
      races.assign(predictableRng(), [0, 1, 2], ["mla", "fixture"]),
      { 0: "mla", 1: "mla", 2: "mla" }
    );
  });

  it("draws without replacement when unique, refilling once the pool is spent", () => {
    assert.deepEqual(
      races.assign(predictableRng(), [0, 1, 2, 3, 4], ["mla", "Fixture"], {
        unique: true,
      }),
      { 0: "fixture", 1: "mla", 2: "fixture", 3: "mla", 4: "fixture" }
    );
  });

  it("falls back to MLA for an empty pool", () => {
    assert.deepEqual(races.assign(predictableRng(), [0], []), { 0: "mla" });
  });

  it("skips a taken race in the first pass, then refills with the whole pool", () => {
    assert.deepEqual(
      races.assign(predictableRng(), [0, 1, 2, 3], ["mla", "fixture"], {
        unique: true,
        taken: ["Fixture"],
      }),
      { 0: "mla", 1: "fixture", 2: "mla", 3: "fixture" }
    );
  });

  it("draws from the whole pool when every race is taken", () => {
    assert.deepEqual(
      races.assign(predictableRng(), [0, 1], ["mla"], {
        unique: true,
        taken: ["mla"],
      }),
      { 0: "mla", 1: "mla" }
    );
  });

  it("ignores taken without unique", () => {
    assert.deepEqual(
      races.assign(predictableRng(), [0], ["mla", "fixture"], {
        taken: ["mla"],
      }),
      { 0: "mla" }
    );
  });
});

describe("engineKeysFor", () => {
  it("gives the race's engine keys, and none for MLA or an unknown race", () => {
    const engineKeys = {
      BasicVehicleFactory: "/pa/units/fixture/factory.json",
      BasicBotFactory: null,
    };
    races.register(Object.assign({}, FIXTURE_RACE, { engineKeys }));

    assert.deepEqual(races.engineKeysFor("fixture"), engineKeys);
    assert.deepEqual(races.engineKeysFor("mla"), {});
    assert.deepEqual(races.engineKeysFor("nope"), {});
  });
});

describe("stockUnitsFor", () => {
  it("gives the race's stock units, and none for MLA, an unknown race, or a race without the field", () => {
    const stockUnits = [gwoUnit.vehicleFactory];

    assert.deepEqual(races.stockUnitsFor("fixture"), []);
    races.register(Object.assign({}, FIXTURE_RACE, { stockUnits }));

    assert.deepEqual(races.stockUnitsFor("fixture"), stockUnits);
    assert.deepEqual(races.stockUnitsFor("mla"), []);
    assert.deepEqual(races.stockUnitsFor("nope"), []);
  });
});

describe("disabled units", () => {
  const FX_TANK = FIXTURE_RACE.units.fxTank;
  const FX_FACTORY = FIXTURE_RACE.units.fxVehicleFactory;
  const FIX = "com.example.Fix";
  const disable = (unlessServerMods) =>
    races.register(
      Object.assign({}, FIXTURE_RACE, {
        disabledUnits: [{ units: [FX_TANK], unlessServerMods }],
      })
    );

  it("disables nothing until the active server mods are read", () => {
    disable([FIX]);

    assert.deepEqual(races.disabledUnits(), {});
    assert.deepEqual(races.withoutDisabled([FX_TANK]), [FX_TANK]);
  });

  it("disables an entry's units while none of its server mods is active", () => {
    disable([FIX, "com.example.other-fix"]);

    races.setActiveServerMods([{ identifier: "com.example.unrelated" }]);
    assert.deepEqual(races.disabledUnits(), { [FX_TANK]: true });
    assert.deepEqual(races.withoutDisabled([FX_TANK, FX_FACTORY]), [
      FX_FACTORY,
    ]);

    races.setActiveServerMods([{ identifier: " com.example.fix " }]);
    assert.deepEqual(races.disabledUnits(), {});

    races.setActiveServerMods([]);
    assert.deepEqual(races.disabledUnits(), { [FX_TANK]: true });
  });

  it("does not count a server mod installed as a folder", () => {
    disable([FIX]);

    races.setActiveServerMods([{ identifier: FIX, fileSystem: true }]);
    assert.deepEqual(races.disabledUnits(), { [FX_TANK]: true });

    races.setActiveServerMods([{ identifier: FIX, fileSystem: false }]);
    assert.deepEqual(races.disabledUnits(), {});
  });

  it("refuses a descriptor whose entries are not units of its own table and server mod identifiers", () => {
    const refused = (disabledUnits) =>
      assert.throws(
        () =>
          races.register(
            Object.assign({}, FIXTURE_RACE, { id: "refused", disabledUnits })
          ),
        /disabledUnits takes/
      );

    refused({ units: [FX_TANK], unlessServerMods: [FIX] });
    refused([null]);
    refused([{ units: FX_TANK, unlessServerMods: [FIX] }]);
    refused([{ units: [FX_TANK], unlessServerMods: FIX }]);
    refused([{ units: [FX_TANK], unlessServerMods: [7] }]);
    refused([{ units: [FX_TANK] }]);
    refused([{ units: [gwoUnit.ant], unlessServerMods: [FIX] }]);
    refused([{ units: ["constructor"], unlessServerMods: [FIX] }]);
    assert.throws(
      () =>
        races.register(
          Object.assign({}, FIXTURE_RACE, {
            id: "refused",
            units: Object.assign({ ant: gwoUnit.ant }, FIXTURE_RACE.units),
            disabledUnits: [{ units: [gwoUnit.ant], unlessServerMods: [FIX] }],
          })
        ),
      /disabledUnits takes/
    );

    assert.ok(!races.all().some((race) => race.id === "refused"));
    races.setActiveServerMods([]);
    assert.deepEqual(races.disabledUnits(), {});
  });

  it("reads a descriptor registered after the server mods", () => {
    races.setActiveServerMods([]);
    assert.deepEqual(races.disabledUnits(), {});

    disable([FIX]);
    assert.deepEqual(races.disabledUnits(), { [FX_TANK]: true });
  });

  it("never fields a disabled unit, held or brought by a cell", () => {
    disable([FIX]);
    const cells = fixtureIndex();
    const fielded = () => ({
      byCell: races.fieldedFor("fixture", [gwoUnit.ant], cells),
      held: races.fieldedFor("fixture", [FX_TANK, FX_FACTORY], cells),
      cellLess: races.fieldedFor("fixture", [FX_TANK, FX_FACTORY]),
      owned: races.ownedPaths("fixture", [FX_TANK, FX_FACTORY], cells),
      fields: races.fieldsUnit("fixture", FX_TANK, cells),
    });

    assert.deepEqual(fielded(), {
      byCell: [FX_TANK],
      held: [FX_TANK, FX_FACTORY],
      cellLess: [FX_TANK, FX_FACTORY],
      owned: [FX_TANK, FX_FACTORY],
      fields: true,
    });

    races.setActiveServerMods([]);

    assert.deepEqual(fielded(), {
      byCell: [],
      held: [FX_FACTORY],
      cellLess: [FX_FACTORY],
      owned: [FX_FACTORY],
      fields: false,
    });
  });
});

describe("every unit a shipped descriptor's engineKeys, stockUnits and disabledUnits name", () => {
  const ENGINE_KEYS = [
    "AntiNukeSilo",
    "BasicAirFactory",
    "BasicBotFactory",
    "BasicNavalFactory",
    "BasicVehicleFactory",
    "ControlModule",
    "OrbitalLauncher",
  ];

  for (const descriptor of shipped) {
    it(descriptor.id + ": is in the harvested unit list", () => {
      const named = Object.values(descriptor.engineKeys)
        .filter((unit) => unit !== null)
        .concat(descriptor.stockUnits || [])
        .concat(
          (descriptor.disabledUnits || []).flatMap((entry) => entry.units)
        );

      assert.deepEqual(Object.keys(descriptor.engineKeys).sort(), ENGINE_KEYS);
      assert.deepEqual(
        named.filter((unit) => !Object.hasOwn(harvested, unit)),
        []
      );
    });
  }
});

describe("unitMapsFor", () => {
  it("resolves relative map paths against the source root and keeps absolute ones", () => {
    races.register(
      Object.assign({}, FIXTURE_RACE, {
        ai: {
          titans: { unitMaps: ["/pa/ai/unit_maps/fixture.json"] },
          queller: { unitMaps: ["unit_maps/fixture.json"] },
        },
      })
    );

    assert.deepEqual(races.unitMapsFor("fixture", "Titans", "/pa/ai/"), [
      "/pa/ai/unit_maps/fixture.json",
    ]);
    assert.deepEqual(
      races.unitMapsFor("fixture", "Queller", "/pa/ai_queller/q_uber/"),
      ["/pa/ai_queller/q_uber/unit_maps/fixture.json"]
    );
    assert.deepEqual(
      races.unitMapsFor("fixture", "Penchant", "/pa/ai_penchant/"),
      []
    );
    assert.deepEqual(races.unitMapsFor("mla", "Titans", "/pa/ai/"), []);
  });
});

describe("add-ons", () => {
  const { FIXTURE_ADDON } = require("../scripts/lib/race-fixture.js");

  it("registers an add-on apart from the races, normalised, and detects it by server mod", () => {
    races.registerAddon(FIXTURE_ADDON);

    assert.deepEqual(
      races.addons().map((addon) => addon.id),
      ["fixture_addon"]
    );
    assert.deepEqual(
      races.all().map((race) => race.id),
      ["mla", "fixture"]
    );
    assert.deepEqual(races.addonById("FIXTURE_ADDON").serverMods, [
      "com.example.fixture-addon",
    ]);
    assert.equal(races.isMla("fixture_addon"), true);
    assert.deepEqual(
      races.detectAddons(["Com.Example.Fixture-Addon"]).map((a) => a.id),
      ["fixture_addon"]
    );
    assert.deepEqual(races.detectAddons(["com.other"]), []);
    assert.deepEqual(races.detectAddons(undefined), []);
  });

  it("refuses an add-on without an id, replaces on re-register, and is cleared by reset", () => {
    assert.throws(() => races.registerAddon({}), /needs an id/);
    races.registerAddon(FIXTURE_ADDON);
    races.registerAddon(Object.assign({}, FIXTURE_ADDON, { name: "Again" }));

    assert.equal(races.addons().length, 1);
    assert.equal(races.addonById("fixture_addon").name, "Again");
    races.reset();
    assert.deepEqual(races.addons(), []);
  });

  it("knows vanilla's bit and every race's, and every add-on unit path", () => {
    assert.deepEqual(races.knownBits(), ["Custom58", "Custom7"]);
    assert.deepEqual(races.addonUnitPaths(), {});
    races.registerAddon(FIXTURE_ADDON);

    const paths = races.addonUnitPaths();
    assert.equal(paths[FIXTURE_ADDON.units.fxGantry], true);
    assert.equal(
      Object.keys(paths).length,
      Object.keys(FIXTURE_ADDON.units).length
    );
  });

  it("names a unit from the race's table, else from an add-on's", () => {
    races.registerAddon(FIXTURE_ADDON);

    assert.equal(
      races.unitName("fixture", FIXTURE_RACE.units.fxTank),
      "Fixture Tank"
    );
    assert.equal(
      races.unitName("fixture", FIXTURE_ADDON.units.fxAddonTank),
      "Fixture Add-on Tank"
    );
    assert.equal(
      races.unitName("mla", FIXTURE_ADDON.units.fxExclusive),
      "Fixture Exclusive"
    );
    assert.equal(
      races.unitName("mla", FIXTURE_ADDON.units.fxGantry),
      undefined
    );
    assert.equal(races.unitName("nope", gwoUnit.dox), undefined);
  });

  it("registers the shipped add-ons beside the shipped races, none of them active", () => {
    races.registerShipped();

    assert.deepEqual(
      races.addons().map((addon) => addon.id),
      ["second_wave", "section17", "osmech"]
    );
    assert.deepEqual(races.activeAddons(), []);
    assert.ok(races.byId("legion"));
  });

  it("activates add-ons by normalised id in registration order, replacing the set, and reset clears it", () => {
    races.registerAddon({ id: "second" });
    races.registerAddon(FIXTURE_ADDON);

    races.activateAddons([" Fixture_Addon ", "nope"]);
    assert.deepEqual(
      races.activeAddons().map((addon) => addon.id),
      ["fixture_addon"]
    );

    races.activateAddons(["fixture_addon", "second"]);
    assert.deepEqual(
      races.activeAddons().map((addon) => addon.id),
      ["second", "fixture_addon"]
    );

    races.activateAddons(["second"]);
    assert.deepEqual(
      races.activeAddons().map((addon) => addon.id),
      ["second"]
    );

    races.activateAddons(undefined);
    assert.deepEqual(races.activeAddons(), []);

    races.activateAddons(["second"]);
    races.reset();
    races.registerAddon({ id: "second" });
    assert.deepEqual(races.activeAddons(), []);
  });
});

describe("layersFor", () => {
  const { FIXTURE_ADDON } = require("../scripts/lib/race-fixture.js");

  it("merges each race's ai block with every active add-on's layer for it, MLA and unregistered ids included", () => {
    races.registerAddon(FIXTURE_ADDON);
    races.registerAddon({
      id: "ghost",
      layers: {
        phantom: {
          titans: {
            sources: [{ dir: "/pa/ai/platoon_builds/", match: "phantom/" }],
          },
        },
      },
    });
    races.activateAddons(["fixture_addon", "ghost"]);

    const layers = races.layersFor("titans");
    assert.deepEqual(Object.keys(layers).sort(), ["fixture", "mla", "phantom"]);
    assert.deepEqual(layers.mla, {
      unitMaps: [
        "/pa/ai/unit_maps/fixture_addon.json",
        "/pa/ai/unit_maps/fixture_addon_aux.json",
      ],
      sources: [{ dir: "/pa/ai/fabber_builds/", match: "mla/" }],
    });
    assert.deepEqual(layers.fixture.unitMaps, [
      "/pa/ai/unit_maps/fixture.json",
      "/pa/ai/unit_maps/fixture_addon_fx.json",
      "/pa/ai/unit_maps/fixture_addon_aux.json",
    ]);
    assert.equal(layers.fixture.sources.length, 3);
    assert.equal(layers.phantom.sources.length, 1);
    assert.deepEqual(races.layersFor("queller").fixture, {
      unitMaps: [],
      sources: [],
    });
  });

  it("gives an inactive add-on no layer: registered is not active", () => {
    races.registerAddon(FIXTURE_ADDON);

    const layers = races.layersFor("titans");
    assert.deepEqual(Object.keys(layers).sort(), ["fixture", "mla"]);
    assert.deepEqual(layers.mla, { unitMaps: [], sources: [] });
    assert.deepEqual(layers.fixture, {
      unitMaps: ["/pa/ai/unit_maps/fixture.json"],
      sources: FIXTURE_RACE.ai.titans.sources,
    });
  });
});

describe("unitMapsFor with add-ons", () => {
  const { FIXTURE_ADDON } = require("../scripts/lib/race-fixture.js");

  it("adds the race's add-on maps after its own", () => {
    races.registerAddon(FIXTURE_ADDON);
    races.activateAddons(["fixture_addon"]);

    assert.deepEqual(races.unitMapsFor("fixture", "Titans", "/pa/ai/"), [
      "/pa/ai/unit_maps/fixture.json",
      "/pa/ai/unit_maps/fixture_addon_fx.json",
      "/pa/ai/unit_maps/fixture_addon_aux.json",
    ]);
    assert.deepEqual(races.unitMapsFor("nope", "Titans", "/pa/ai/"), []);
  });

  it("gives MLA its add-on maps, for the brain the add-on ships them for", () => {
    races.registerAddon(FIXTURE_ADDON);
    races.activateAddons(["fixture_addon"]);

    assert.deepEqual(races.unitMapsFor("mla", "Titans", "/pa/ai/"), [
      "/pa/ai/unit_maps/fixture_addon.json",
      "/pa/ai/unit_maps/fixture_addon_aux.json",
    ]);
    assert.deepEqual(
      races.unitMapsFor("mla", "Queller", "/pa/ai_queller/q_uber/"),
      []
    );
  });

  it("omits an inactive add-on's maps: its files are not on disk to read", () => {
    races.registerAddon(FIXTURE_ADDON);
    races.activateAddons([]);

    assert.deepEqual(races.unitMapsFor("fixture", "Titans", "/pa/ai/"), [
      "/pa/ai/unit_maps/fixture.json",
    ]);
    assert.deepEqual(races.unitMapsFor("mla", "Titans", "/pa/ai/"), []);
  });
});

describe("allowedRaces", () => {
  it("returns the pool in order when nothing is excluded", () => {
    const pool = ["mla", "legion", "bugs"];

    assert.deepEqual(races.allowedRaces(pool, []), pool);
    assert.deepEqual(races.allowedRaces(pool, undefined), pool);
    assert.deepEqual(races.allowedRaces(pool, "legion"), pool);
  });

  it("leaves out an excluded race, MLA included", () => {
    assert.deepEqual(
      races.allowedRaces(["mla", "legion", "bugs"], [" Legion "]),
      ["mla", "bugs"]
    );
    assert.deepEqual(races.allowedRaces(["mla", "legion"], ["mla"]), [
      "legion",
    ]);
  });

  // isMla reads an unknown id as MLA; an exclusion must not.
  it("ignores an id that is not in the pool, and never reads it as MLA", () => {
    assert.deepEqual(races.allowedRaces(["mla", "legion"], ["zeta", ""]), [
      "mla",
      "legion",
    ]);
  });

  it("can leave nothing", () => {
    assert.deepEqual(races.allowedRaces(["mla"], ["mla"]), []);
    assert.deepEqual(races.allowedRaces(undefined, ["mla"]), []);
  });
});

describe("excludedAfter", () => {
  it("excludes the listed races left off", () => {
    assert.deepEqual(
      races.excludedAfter([], ["mla", "legion", "bugs"], ["mla", "bugs"]),
      ["legion"]
    );
  });

  it("allows again a stored race switched back on", () => {
    assert.deepEqual(
      races.excludedAfter(["legion"], ["mla", "legion"], ["mla", "legion"]),
      []
    );
  });

  it("keeps a stored race the table did not list", () => {
    assert.deepEqual(
      races.excludedAfter(["Exiles", "legion"], ["mla", "legion"], ["mla"]),
      ["exiles", "legion"]
    );
  });

  it("stores each id once, and no empty id", () => {
    assert.deepEqual(
      races.excludedAfter(["exiles", "exiles", "", 7], ["mla"], ["mla"]),
      ["exiles"]
    );
    assert.deepEqual(races.excludedAfter(undefined, undefined, undefined), []);
  });
});

describe("restrictionRecord", () => {
  it("records nothing for a war that leaves no active race out", () => {
    assert.deepEqual(races.restrictionRecord(["mla", "legion"], [], []), {});
    // An excluded race whose mod is not active takes nothing from the war.
    assert.deepEqual(
      races.restrictionRecord(["mla", "legion"], ["bugs"], ["exiles"]),
      {}
    );
    assert.deepEqual(races.restrictionRecord(undefined), {});
  });

  it("records each side's allowed races, MLA first", () => {
    assert.deepEqual(
      races.restrictionRecord(["legion", "bugs"], ["legion"], ["mla", "bugs"]),
      { enemyAllowed: ["mla", "bugs"], coopAiAllowed: ["legion"] }
    );
  });

  it("records only the side that is restricted", () => {
    assert.deepEqual(races.restrictionRecord(["mla", "legion"], ["mla"], []), {
      enemyAllowed: ["legion"],
    });
    assert.deepEqual(races.restrictionRecord(["mla"], [], ["mla"]), {
      coopAiAllowed: [],
    });
  });
});
