"use strict";

// race/bugs.js: the Bug Faction descriptor, its unit table, and what the
// capability cells make of Bugs' units - research included - against GWO's
// cards. Bugs' units come from the harvested fixture
// (test/fixtures/unit_types.json) when the mod's zip was on disk at harvest.

const { describe, it, before, after } = require("node:test");
const assert = require("node:assert/strict");
const { MOD_ROOT, loadCouiModule } = require("../scripts/lib/amd-loader.js");

const bugs = loadCouiModule(MOD_ROOT + "/race/bugs.js");
const races = loadCouiModule(MOD_ROOT + "/shared/races.js");
const cells = loadCouiModule(MOD_ROOT + "/shared/unit_cells.js");
const gwoUnit = loadCouiModule(MOD_ROOT + "/shared/units.js");
const {
  withheldCards,
  expectedWithheld,
  unnamedCardUnits,
} = require("../scripts/lib/harvested-race.js");
const { fixtureIndex } = require("../scripts/lib/addon-fixture.js");
const fixture = require("./fixtures/unit_types.json");

const bugsUnits = Object.keys(fixture.units).filter((unit) =>
  fixture.units[unit].includes("UNITTYPE_Custom2")
);

describe("the Bugs descriptor", () => {
  it("is registered as shipped, with one commander and its AI layouts", () => {
    const race = races.byId("bugs");

    assert.equal(race.id, "bugs");
    assert.deepEqual(race.serverMods, ["com.pa.ferretmaster.bugs"]);
    assert.equal(race.commanders.length, 1);
    assert.equal(race.unitTypeBit, "Custom2");
    assert.equal(race.commanderArtHue, 120);
    assert.equal(race.commanderTypes.buildable, "CmdBuild & Custom2");
    assert.deepEqual(race.commanderTypes.metalExtractorNames, {
      basic: "BugBasicMetalExtractor",
      advanced: "BugAdvancedMetalExtractor",
    });
    assert.deepEqual(race.engineKeys, {
      BasicVehicleFactory: "/pa/units/structure/basic_hive/basic_hive.json",
      BasicBotFactory: null,
      BasicAirFactory: "/pa/units/structure/basic_air_hive/basic_air_hive.json",
      BasicNavalFactory:
        "/pa/units/structure/basic_naval_hive/basic_naval_hive.json",
      OrbitalLauncher:
        "/pa/units/structure/bug_orbital_launcher/bug_orbital_launcher.json",
      AntiNukeSilo: "/pa/units/structure/bug_anti_nuke/bug_anti_nuke.json",
      ControlModule: "/pa/units/structure/bug_catalyst/bug_catalyst.json",
    });
    assert.equal(race.ai.titans.sources.length, 4);
    assert.deepEqual(race.ai.queller, {
      serverMods: ["com.pa.quitch.qQuellerAI", "com.pa.quitch.qQuellerAI-dev"],
      unitMaps: ["unit_maps/bugs.json"],
      exclude: ["/mla/", "/legion/", "/exiles/"],
      strip: ["/subpersonalities/"],
    });
    assert.ok(race.playerIcon.fill && race.playerIcon.outline);
  });

  it("keys every Bugs spec by a Bugs name and names the units", () => {
    for (const [key, value] of Object.entries(bugs.units)) {
      assert.match(key, /^[a-z][A-Za-z0-9]*$/, key);
      assert.match(value, /^\/pa\/(units|ammo|tools)\/.*\.json$/, key);
    }
    for (const [key, name] of Object.entries(bugs.unitNames)) {
      assert.ok(key in bugs.units, key + " is named but not in units");
      assert.match(name, /^!LOC:/, key);
    }
    assert.ok(Object.keys(bugs.units).length >= 240);
    assert.equal(bugs.unitNames.crusher, "!LOC:Crusher");
  });

  it("disables the Scourge Toxin Launcher unless a zip copy of AI Bugfixes is active", () => {
    const DISABLED = [bugs.units.scourgeToxinLauncher];
    const bugsPaths = Object.values(bugs.units);
    const RELEASE = "com.pa.quitch.AIBugfixEnhancement";
    const disabledWith = (mods) => {
      races.setActiveServerMods(mods);
      return Object.keys(races.disabledUnits()).filter((path) =>
        bugsPaths.includes(path)
      );
    };

    try {
      assert.deepEqual(
        disabledWith([{ identifier: "com.pa.ferretmaster.bugs" }]),
        DISABLED
      );
      assert.deepEqual(disabledWith([]), DISABLED);
      assert.deepEqual(disabledWith([{ identifier: RELEASE }]), []);
      assert.deepEqual(disabledWith([{ identifier: RELEASE + "-dev" }]), []);
      assert.deepEqual(
        disabledWith([{ identifier: RELEASE + "-dev", fileSystem: true }]),
        DISABLED
      );
    } finally {
      races.reset();
      races.registerShipped();
    }
  });
});

describe("Bugs under capability cells", () => {
  before(() => {
    if (bugsUnits.length) {
      races.setCells("bugs", fixtureIndex("bugs"));
    }
  });
  after(() => {
    races.reset();
    races.registerShipped();
  });

  it("fills the cells the starter set and the gwc_ cards open (skipped without Bugs in the fixture)", (t) => {
    if (!bugsUnits.length) {
      t.skip("fixture harvested without Bugs");
      return;
    }
    const index = races.cellsOf("bugs");
    for (const cell of [
      "Bot/Basic/Combat",
      "Vehicle/Basic/Combat",
      "Vehicle/Advanced/Combat",
      "Air/Basic/Combat",
      "Air/Advanced/Combat",
      "Orbital/Basic/Combat",
      "Bot/Basic/Fabber",
      "Bot/Basic/Factory",
      "Vehicle/Basic/Factory",
      "Land/Basic/Metal",
      "Land/Basic/Energy",
      "Land/Basic/Storage",
      "Land/Basic/Defense",
      "Land/Advanced/Superweapon",
      "Land/Basic/Intel",
      "Land/Basic/Teleporter",
      "Land/Basic/Commander",
    ]) {
      assert.ok(index.race.unitsByCell[cell], cell + " has no Bugs unit");
    }
    // The commander and the base spec commander-merge gives it.
    assert.ok(
      index.race.unitsByCell["Land/Basic/Commander"].includes(
        bugs.commanders[0].spec
      )
    );
  });

  it("grants the research factories with the factories and their unlock tokens with them", (t) => {
    if (!bugsUnits.length) {
      t.skip("fixture harvested without Bugs");
      return;
    }
    const index = races.cellsOf("bugs");
    const granted = cells.raceUnitsFor(
      [gwoUnit.botFactoryAdvanced],
      index.vanilla,
      index.race
    );

    assert.ok(granted.includes(bugs.units.crusherResearch), "research factory");
    assert.ok(granted.includes(bugs.units.crusherUnlock), "unlock token");
    assert.ok(
      !granted.includes(bugs.units.crusher),
      "the Crusher itself waits for its cell"
    );
  });

  it("withholds only the MLA-only cards", (t) => {
    if (!bugsUnits.length) {
      t.skip("fixture harvested without Bugs");
      return;
    }
    const withheld = withheldCards("bugs");

    assert.deepEqual(withheld, expectedWithheld([]));
  });

  it("names every unit the tooltip lists for a card Bugs can be dealt (skipped without Bugs in the fixture)", (t) => {
    if (!bugsUnits.length) {
      t.skip("fixture harvested without Bugs");
      return;
    }
    assert.deepEqual(unnamedCardUnits("bugs"), []);
  });
});

// What every player without AI Bugfixes gets. See races.md, "Disabled units".
describe("Bugs with the Scourge Toxin Launcher disabled", () => {
  before(() => {
    races.setActiveServerMods([]);
    if (bugsUnits.length) {
      races.setCells("bugs", fixtureIndex("bugs"));
    }
  });
  after(() => {
    races.reset();
    races.registerShipped();
  });

  it("puts the launcher in no cell, so the Nuclear Missile Launcher stands only for the Pariah Control Node (skipped without Bugs in the fixture)", (t) => {
    if (!bugsUnits.length) {
      t.skip("fixture harvested without Bugs");
      return;
    }
    const index = races.cellsOf("bugs");
    const standIns = cells.standInsFor(index.vanilla, index.race);

    assert.equal(index.race.cellOf[bugs.units.scourgeToxinLauncher], undefined);
    assert.deepEqual(standIns(gwoUnit.nukeLauncher), [
      bugs.units.pariahControlNode,
    ]);
  });

  it("is dealt every card it is dealt with the launcher (skipped without Bugs in the fixture)", (t) => {
    if (!bugsUnits.length) {
      t.skip("fixture harvested without Bugs");
      return;
    }
    assert.deepEqual(withheldCards("bugs"), expectedWithheld([]));
    assert.deepEqual(unnamedCardUnits("bugs"), []);
  });
});
