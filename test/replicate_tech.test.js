"use strict";

// Replicate's own AI tech: shared/ai_inventory.js's Replicate groups, the
// table gw_play/ai_tech.js builds from them, and the loadout a Replicate army
// takes. The groups are checked against Replicate's specs in
// test/fixtures/race_specs.json. See galaxy.md, "Replicate stars".

const { describe, it, before, after } = require("node:test");
const assert = require("node:assert/strict");
const { MOD_ROOT, loadCouiModule } = require("../scripts/lib/amd-loader.js");
const { fixtureIndex } = require("../scripts/lib/addon-fixture.js");

const aiTech = loadCouiModule(MOD_ROOT + "/gw_play/ai_tech.js");
const inventory = loadCouiModule(MOD_ROOT + "/shared/ai_inventory.js");
const races = loadCouiModule(MOD_ROOT + "/shared/races.js");
const gwoUnit = loadCouiModule(MOD_ROOT + "/shared/units.js");
const replicate = loadCouiModule(MOD_ROOT + "/race/replicate.js");
const specs = require("./fixtures/race_specs.json").tables.replicate.specs;

const RACE = "replicate";
const BUFFS = [0, 1, 2, 3, 4, 6, 7];
const table = aiTech.raceTechs[RACE];

const specOf = (specPath) => {
  const origin = Object.values(specs).find((candidate) =>
    Object.hasOwn(candidate, specPath)
  );
  return origin && origin[specPath];
};

const inherited = (specPath, key) => {
  let spec = specOf(specPath);
  while (spec) {
    if (Object.hasOwn(spec, key)) {
      return spec[key];
    }
    spec = spec.base_spec && specOf(spec.base_spec);
  }
  return undefined;
};

const idOf = (entry) => (typeof entry === "string" ? entry : entry.spec_id);
const listOf = (value) => [value || []].flat();
const sorted = (paths) => [...new Set(paths)].sort();
const hasType = (type) => (unit) =>
  listOf(inherited(unit, "unit_types")).includes("UNITTYPE_" + type);

const units = Object.keys(replicate.unitNames).map(
  (key) => replicate.units[key]
);
const tools = sorted(
  units.flatMap((unit) => listOf(inherited(unit, "tools")).map(idOf))
);
const weapons = tools.filter((tool) => inherited(tool, "ammo_id"));
const fielded = {
  commanders: units.filter(hasType("Commander")),
  units: units.filter((unit) => !hasType("Commander")(unit)),
  mobile: units.filter(
    (unit) => hasType("Mobile")(unit) && !hasType("Commander")(unit)
  ),
  factories: units.filter(hasType("Factory")),
  weapons: weapons,
  ammo: weapons.flatMap((tool) => listOf(inherited(tool, "ammo_id")).map(idOf)),
  buildArms: tools.filter((tool) => !inherited(tool, "ammo_id")),
};

const filesOf = (mods) => sorted(mods.map((mod) => mod.file));
const shapeOf = (mods) =>
  sorted(
    mods.map((mod) => [mod.op, mod.path, mod.value, !!mod.ammoCost].join("|"))
  );
const multiplier = (mods, file, path) =>
  mods
    .filter((mod) => mod.file === file && mod.path === path)
    .reduce((total, mod) => total * mod.value, 1);

describe("Replicate's tech inventory", () => {
  it("names every unit Replicate fields, and each weapon, ammo and build arm they carry", () => {
    assert.equal(units.length, 13);
    assert.deepEqual(
      sorted(inventory.replicateCommanderUnits),
      sorted(fielded.commanders)
    );
    assert.deepEqual(sorted(inventory.replicateUnits), sorted(fielded.units));
    assert.deepEqual(
      sorted(inventory.replicateUnitsMobile),
      sorted(fielded.mobile)
    );
    assert.deepEqual(
      sorted(inventory.replicateUnitsFactories),
      sorted(fielded.factories)
    );
    assert.deepEqual(
      sorted(inventory.replicateWeapons),
      sorted(fielded.weapons)
    );
    assert.deepEqual(sorted(inventory.replicateAmmo), sorted(fielded.ammo));
    assert.deepEqual(
      sorted(inventory.replicateBuildArms),
      sorted(fielded.buildArms)
    );
  });

  it("counts the stock weapons its structures and commander fire", () => {
    [
      gwoUnit.commanderSecondary,
      gwoUnit.landMineWeapon,
      gwoUnit.umbrellaBeam,
    ].forEach((weapon) => {
      assert.ok(inventory.replicateWeapons.includes(weapon), weapon);
    });
    [gwoUnit.commanderSecondaryAmmo, gwoUnit.holkinsAmmo].forEach((ammo) => {
      assert.ok(inventory.replicateAmmo.includes(ammo), ammo);
    });
  });
});

describe("Replicate's tech table", () => {
  it("is not one of the five faction tables", () => {
    assert.equal(aiTech.factionTechs.length, 5);
    assert.ok(!aiTech.factionTechs.includes(table));
    assert.equal(table[5], undefined);
  });

  it("makes each change a faction's tech makes, at the same value", () => {
    BUFFS.forEach((buff) => {
      assert.deepEqual(
        shapeOf(table[buff]),
        shapeOf(aiTech.factionTechs[0][buff]),
        "buff " + buff
      );
    });
  });

  it("applies each tech to all of Replicate's units of its kind", () => {
    const own = {
      0: fielded.units,
      1: fielded.ammo.concat(fielded.weapons),
      2: fielded.units.concat(fielded.commanders),
      3: fielded.mobile.concat(fielded.commanders),
      4: fielded.buildArms,
      6: fielded.mobile.concat(
        fielded.commanders,
        fielded.ammo,
        fielded.weapons,
        fielded.units
      ),
      7: fielded.factories,
    };
    BUFFS.forEach((buff) => {
      assert.deepEqual(filesOf(table[buff]), sorted(own[buff]), "buff " + buff);
    });
  });

  it("gives its commander the commander multipliers", () => {
    const commander = replicate.units.commander;
    const legonis = aiTech.factionTechs[0];
    [
      [2, "max_health"],
      [3, "navigation.move_speed"],
      [6, "navigation.move_speed"],
    ].forEach(([buff, path]) => {
      assert.equal(
        multiplier(table[buff], commander, path),
        multiplier(legonis[buff], gwoUnit.commander, path),
        buff + " " + path
      );
    });
  });

  it("keeps every mod on the file it names", () => {
    BUFFS.forEach((buff) => {
      assert.ok(table[buff].every((mod) => mod.stockOnly === true));
    });
  });
});

describe("a Replicate army's loadout", () => {
  before(() => {
    races.reset();
    races.registerShipped();
  });
  after(() => {
    races.reset();
  });

  it("is Replicate's table for its buffs, in buff order", () => {
    const ofBuff = (buff) =>
      table[buff].map((mod) => ({ ...mod, card: "buff " + buff }));
    assert.deepEqual(
      aiTech.loadoutFor(1, [2, 0], false, RACE),
      ofBuff(2).concat(ofBuff(0))
    );
    assert.deepEqual(aiTech.loadoutFor(1, [5], false, RACE), []);
  });

  it("is the same whatever faction its star was taken from", () => {
    const expected = aiTech.loadoutFor(0, BUFFS, false, RACE);
    [1, 2, 3, 4].forEach((faction) => {
      assert.deepEqual(
        aiTech.loadoutFor(faction, BUFFS, false, RACE),
        expected
      );
      assert.deepEqual(aiTech.loadoutFor(faction, BUFFS, true, RACE), expected);
    });
  });

  it("leaves a race without a table on its faction's tech", () => {
    assert.deepEqual(
      aiTech.loadoutFor(2, [3], false, "legion"),
      aiTech.loadoutFor(2, [3], false)
    );
  });

  it("never hands out the table itself", () => {
    const loadout = aiTech.loadoutFor(0, [7], false, RACE);
    loadout.push("marker");
    assert.ok(!table[7].includes("marker"));
  });

  it("reaches the battle as it is, where a faction's tech is re-aimed by cell", () => {
    const cells = fixtureIndex(RACE);
    const has = () => true;
    const loadout = aiTech.loadoutFor(4, BUFFS, false, RACE);
    const faction = aiTech.loadoutFor(0, BUFFS, false);

    assert.deepEqual(races.modsFor(RACE, loadout, cells, has), loadout);
    assert.notDeepEqual(races.modsFor(RACE, faction, cells, has), faction);
  });
});
