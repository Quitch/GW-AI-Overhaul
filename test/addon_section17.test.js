"use strict";

// addon/section17.js: the Section 17 descriptor, its unit table, and what
// the capability cells make of its units - four of them exclusive, reached
// only through its gantries. The cells come from the harvested fixture
// (test/fixtures/unit_types.json), which carries the mod's units when the
// mod was on disk at harvest.

const { describe, it } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { MOD_ROOT, loadCouiModule } = require("../scripts/lib/amd-loader.js");
const {
  modFiles,
  fixtureIndex,
  inFixture,
} = require("../scripts/lib/addon-fixture.js");
const { mediaDir } = require("../scripts/lib/pa-install.js");

const section17 = loadCouiModule(MOD_ROOT + "/addon/section17.js");
const races = loadCouiModule(MOD_ROOT + "/shared/races.js");
const cells = loadCouiModule(MOD_ROOT + "/shared/unit_cells.js");
const gwoUnit = loadCouiModule(MOD_ROOT + "/shared/units.js");
const buildTypes = loadCouiModule(MOD_ROOT + "/shared/build_types.js");
const fixture = require("./fixtures/unit_types.json").units;
const buildable = require("./fixtures/unit_types.json").buildable;

const MODS = ["com.pa.daedelus.experimentals"];
const EXCLUSIVE_KEYS = ["bigBill", "floater", "horntail", "pineapple"];

const harvested = inFixture(section17);

describe("the Section 17 descriptor", () => {
  it("is registered as shipped, with an MLA layer of flat files named for their units", () => {
    const addon = races.addonById("section17");

    assert.equal(addon.id, "section17");
    assert.equal(addon.name, "!LOC:Section 17");
    assert.deepEqual(addon.serverMods, ["com.pa.daedelus.experimentals"]);
    assert.deepEqual(Object.keys(addon.layers), ["mla"]);
    assert.deepEqual(addon.layers.mla.titans.unitMaps, [
      "/pa/ai/unit_maps/s17_paeiou.json",
    ]);
    assert.equal(addon.layers.mla.titans.sources.length, 7);
    for (const source of addon.layers.mla.titans.sources) {
      assert.match(source.match, /^[a-z_]+\.json$/, source.match);
    }
  });

  it("keys every Section 17 spec by a name of its own, and names each unit", () => {
    for (const [key, value] of Object.entries(section17.units)) {
      assert.match(key, /^[a-z][A-Za-z0-9]*$/, key);
      assert.match(value, /^\/pa\/(units|ammo|tools)\/.*\.json$/, key);
    }
    for (const [key, name] of Object.entries(section17.unitNames)) {
      assert.ok(key in section17.units, key + " is named but not in units");
      assert.match(name, /^!LOC:/, key);
    }
    assert.equal(Object.keys(section17.unitNames).length, 23);
    // The larva ships a bare display name; the table prefixes it.
    assert.equal(
      section17.unitNames.horntailNanoswarmBomb,
      "!LOC:Horntail Nanoswarm Bomb"
    );
    for (const key of EXCLUSIVE_KEYS) {
      assert.ok(section17.units[key], key);
    }
  });

  it("lists every unit the fixture harvested from the mod (skipped without it)", (t) => {
    if (!harvested) {
      t.skip("fixture harvested without Section 17");
      return;
    }
    const listed = new Set(Object.values(section17.units));
    const harvestedUnits = Object.keys(fixture).filter((unit) =>
      unit.startsWith("/pa/units/paeiou/")
    );
    assert.equal(harvestedUnits.length, 23);
    for (const unit of harvestedUnits) {
      assert.ok(listed.has(unit), unit + " is harvested but not in units");
    }
  });

  it("maps to files and AI data the installed mod ships (skipped without it)", (t) => {
    const files = modFiles(MODS);
    if (!files) {
      t.skip("no Section 17 mod on disk");
      return;
    }
    for (const [key, value] of Object.entries(section17.units)) {
      assert.ok(files.has(value.slice(1)), key + " -> " + value);
    }
    const layer = section17.layers.mla.titans;
    for (const map of layer.unitMaps) {
      assert.ok(files.has(map.slice(1)), map);
    }
    for (const source of layer.sources) {
      assert.ok(files.has((source.dir + source.match).slice(1)), source.match);
    }
  });

  it("names only builders the stock map supplies (skipped without the mod or the game)", (t) => {
    const files = modFiles(MODS);
    const maps = ["ai_unit_map.json", "ai_unit_map_x1.json"].map((name) =>
      path.join(mediaDir(), "pa_ex1/ai/unit_maps", name)
    );
    if (!files || !maps.every((file) => fs.existsSync(file))) {
      t.skip("no Section 17 mod or PA install on disk");
      return;
    }
    const map = Object.assign(
      {},
      ...maps.map((file) => JSON.parse(fs.readFileSync(file, "utf8")).unit_map)
    );
    const referenced = new Set();
    for (const name of files.names()) {
      if (!/^pa\/ai\/(fabber|factory)_builds\//.test(name)) {
        continue;
      }
      for (const build of files.readJson(name).build_list || []) {
        for (const builder of build.builders || []) {
          referenced.add(builder);
        }
      }
    }
    assert.ok(referenced.size > 0);
    for (const builder of referenced) {
      assert.ok(builder in map, builder);
    }
  });

  it("harvested a Solar Cell and an Energy Coil every basic MLA builder can build (skipped without it in the fixture)", (t) => {
    if (!harvested) {
      t.skip("fixture harvested without Section 17");
      return;
    }
    const canBuild = (builder, key) => {
      const unit = section17.units[key];
      assert.ok(fixture[unit], unit + " is not in the fixture");
      return buildTypes.matches(
        buildable[builder],
        fixture[unit].map(cells.bare)
      );
    };

    for (const builder of [
      "/pa/units/commanders/base_commander/base_commander.json",
      gwoUnit.botFabber,
    ]) {
      for (const key of ["energyCoil", "solarCell"]) {
        assert.ok(canBuild(builder, key), builder + " cannot build " + key);
      }
    }
  });
});

describe("Section 17 under capability cells", () => {
  it("marks the gantry builds exclusive: no cell, reached only through a gantry (skipped without it in the fixture)", (t) => {
    if (!harvested) {
      t.skip("fixture harvested without Section 17");
      return;
    }
    const index = fixtureIndex("mla");
    const exclusives = EXCLUSIVE_KEYS.map((key) => section17.units[key]);

    assert.deepEqual(Object.keys(index.race.exclusive).sort(), exclusives);
    for (const unit of exclusives) {
      assert.ok(!index.race.units.includes(unit), unit);
    }
    assert.equal(
      index.race.cellOf[section17.units.experimentalGantry],
      "Land/Basic/Factory"
    );
    assert.equal(index.vanilla.unitsByCell["Land/Basic/Factory"], undefined);

    const fielded = cells.addonUnitsFor(
      [gwoUnit.botFabberAdvanced],
      index.vanilla,
      index.race
    );
    assert.ok(fielded.includes(section17.units.experimentalGantry));
    for (const unit of exclusives) {
      assert.ok(fielded.includes(unit), unit);
    }
    const basic = cells.addonUnitsFor(
      [gwoUnit.botFabber, gwoUnit.dox],
      index.vanilla,
      index.race
    );
    assert.ok(!basic.includes(section17.units.experimentalGantry));
    for (const unit of exclusives) {
      assert.ok(!basic.includes(unit), unit);
    }
  });

  it("gives Legion its own gantry and, through it, the same exclusives (skipped without it in the fixture)", (t) => {
    if (!harvested) {
      t.skip("fixture harvested without Section 17");
      return;
    }
    const index = fixtureIndex("legion");
    const fielded = cells.raceUnitsFor(
      [gwoUnit.botFabberAdvanced],
      index.vanilla,
      index.race
    );

    assert.ok(fielded.includes(section17.units.experimentalGantryLegion));
    assert.ok(!fielded.includes(section17.units.experimentalGantry));
    for (const key of EXCLUSIVE_KEYS) {
      assert.ok(fielded.includes(section17.units[key]), key);
    }
  });

  it("brings the Dox Materializer with the Bot Factory, not the storages (skipped without it in the fixture)", (t) => {
    if (!harvested) {
      t.skip("fixture harvested without Section 17");
      return;
    }
    const index = fixtureIndex("mla");
    const brings = (units) =>
      cells
        .addonUnitsFor(units, index.vanilla, index.race)
        .includes(section17.units.doxMaterializer);

    assert.ok(brings([gwoUnit.botFactory]));
    assert.ok(!brings([gwoUnit.energyStorage, gwoUnit.metalStorage]));
  });

  it("never grants the NoBuild larva, and brings the solar cell with basic energy (skipped without it in the fixture)", (t) => {
    if (!harvested) {
      t.skip("fixture harvested without Section 17");
      return;
    }
    const index = fixtureIndex("mla");
    const everything = cells.addonUnitsFor(
      index.vanilla.units,
      index.vanilla,
      index.race
    );

    assert.ok(!everything.includes(section17.units.horntailNanoswarmBomb));
    assert.ok(
      cells
        .addonUnitsFor([gwoUnit.energyPlant], index.vanilla, index.race)
        .includes(section17.units.solarCell)
    );
  });
});
