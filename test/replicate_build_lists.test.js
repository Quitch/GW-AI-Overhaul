"use strict";

// shared/replicate_build_lists.js and its two pool cards, Self-Replicating
// Fabricators and Replicate Technology: the build lists they write, read
// against every unit the harvested fixture holds, stock, race and add-on. See
// tech-cards.md, "The Replicate pool".

const { describe, it, before, after } = require("node:test");
const assert = require("node:assert/strict");
const { MOD_ROOT, loadCouiModule } = require("../scripts/lib/amd-loader.js");
const { fixtureIndex } = require("../scripts/lib/addon-fixture.js");
const { loadAllCards } = require("../scripts/lib/card-probe.js");
const {
  createCapturingInventory,
  recordInto,
} = require("../scripts/lib/capturing-inventory.js");
const { FIXTURE_RACE } = require("../scripts/lib/race-fixture.js");
const fixture = require("./fixtures/unit_types.json");

const tech = loadCouiModule(MOD_ROOT + "/shared/replicate_build_lists.js");
const pool = loadCouiModule(MOD_ROOT + "/shared/replicate_pool.js");
const buildTypes = loadCouiModule(MOD_ROOT + "/shared/build_types.js");
const gwoUnit = loadCouiModule(MOD_ROOT + "/shared/units.js");
const gwoGroup = loadCouiModule(MOD_ROOT + "/shared/unit_groups.js");
const gwoSpecs = loadCouiModule(MOD_ROOT + "/gw_play/specs.js");
const races = loadCouiModule(MOD_ROOT + "/shared/races.js");
const helpers = loadCouiModule(MOD_ROOT + "/shared/cards_deal_helpers.js");
const cardUnits = loadCouiModule(MOD_ROOT + "/gw_play/card_units.js");
const unitNames = loadCouiModule(MOD_ROOT + "/gw_play/unit_names.js");
const replicateAlly = loadCouiModule(MOD_ROOT + "/shared/replicate_ally.js");

const cards = loadAllCards().byFile;
const fabbersCard = cards.get("gwaio_replicate_fabbers.js");
const rapidCard = cards.get("gwaio_start_rapid.js");
const gwoCluster = loadCouiModule(MOD_ROOT + "/faction/cluster_setup.js");
const techCard = cards.get("gwaio_replicate_tech.js");
const replicate = gwoUnit.replicate;
const ALL = Object.keys(fixture.units);
const CLUSTER = 4;

// `race` and `tags` are answered, so races.raceOf reads the tag as it does on
// a live inventory.
const GLOBAL_TAGS = { playerFaction: "faction", playerRace: "race" };

const inventory = (opts = {}) =>
  createCapturingInventory({
    answers: {
      race: undefined,
      tags: undefined,
      lookupCard: () => 0,
      hasCard: (id) => (opts.held || []).includes(id),
      getTag: (context, name, fallback) =>
        context === "global" && GLOBAL_TAGS[name]
          ? opts[GLOBAL_TAGS[name]]
          : fallback,
    },
    capture: opts.capture,
  });

const buffed = (card, opts = {}) => {
  const mods = [];
  const units = [];
  card.buff(
    inventory({
      ...opts,
      capture: { addMods: recordInto(mods), addUnits: recordInto(units) },
    })
  );
  return { mods, units };
};

// Every fixture unit as a spec, with `mods` applied as a battle applies them.
const specsAfter = (mods) => {
  const specs = {};
  for (const unit of ALL) {
    specs[unit] = {
      unit_types: fixture.units[unit].slice(),
      buildable_types: fixture.buildable[unit],
    };
  }
  gwoSpecs.mod(specs, mods, ".player");
  return specs;
};

const tagsOf = (spec) =>
  spec.unit_types.map((type) => type.replace(/^UNITTYPE_/, ""));

const builds = (specs, builder) =>
  ALL.filter((unit) =>
    buildTypes.matches(specs[builder].buildable_types, tagsOf(specs[unit]))
  );

const name = (path) => path.split("/").pop();

const BEFORE = specsAfter([]);

const RACES = Object.keys(tech.RACE_OWN_KIND);
const RACE_TECH = Object.keys(tech.RACE_STRUCTURES);

// Every fixture unit as a battle gives it to a `race` player who holds every
// stock unit, and Replicate Technology's two: `mods` as the referee fits
// them to the race, then the Colonel's retag. `fielded` is what the player
// has a spec for.
const raceBattle = (race, mods) => {
  const cells = fixtureIndex(race);
  const held = cells.vanilla.units.concat(tech.UNITS);
  const fielded = races.fieldedFor(
    race,
    races.ownedPaths(race, held, cells),
    cells,
    []
  );
  const specs = specsAfter(
    races.modsFor(race, mods, cells, (file) => fielded.includes(file))
  );
  gwoSpecs.mod(specs, races.unitRetagMods(race, gwoUnit.colonel), ".player");
  return { specs, fielded };
};

// A NoBuild unit is in no build bar, so a player has none.
const isBuilder = (unit) =>
  fixture.buildable[unit] !== undefined &&
  fixture.units[unit].includes("UNITTYPE_Mobile") &&
  !fixture.units[unit].includes("UNITTYPE_Commander") &&
  !fixture.units[unit].includes("UNITTYPE_NoBuild");

// Who builds the factory when no loadout or card has changed a build list: the
// Commander, the Colonel, and every fabricator but the combat and orbital ones.
const FACTORY_BUILDERS = [
  "base_commander.json",
  "bot_support_commander.json",
  "fabrication_aircraft.json",
  "fabrication_aircraft_adv.json",
  "fabrication_bot.json",
  "fabrication_bot_adv.json",
  "fabrication_ship.json",
  "fabrication_ship_adv.json",
  "fabrication_vehicle.json",
  "fabrication_vehicle_adv.json",
];

const builds1 = (specs, builder, unit) =>
  specs[builder].buildable_types !== undefined &&
  buildTypes.matches(specs[builder].buildable_types, tagsOf(specs[unit]));

const MLA = ALL.filter((unit) =>
  fixture.units[unit].includes("UNITTYPE_Custom58")
);

const onFixture = (mods) => mods.filter((mod) => fixture.units[mod.file]);

const factoryBuilders = (specs) =>
  [gwoUnit.commander]
    .concat(tech.fabbers)
    .filter((unit) => builds(specs, unit).includes(replicate.factory))
    .map(name)
    .sort();

describe("Self-Replicating Fabricators", () => {
  it("names every unit of the fabbers group that has a build list, and no other", () => {
    const listed = gwoGroup.fabbers.filter(
      (unit) => fixture.buildable[unit] !== undefined
    );
    assert.deepEqual([...tech.fabbers].sort(), [...listed].sort());
    assert.equal(fixture.buildable[gwoUnit.angel], undefined);
    assert.ok(!tech.fabbers.includes(gwoUnit.angel));
  });

  it("gives each an expression that matches it and no other unit of any race or add-on", () => {
    for (const [unit, expression] of tech.OWN_KIND) {
      const matched = ALL.filter((candidate) =>
        buildTypes.matches(expression, tagsOf(BEFORE[candidate]))
      );
      assert.deepEqual(matched.map(name), [name(unit)], expression);
    }
  });

  it("adds each unit's own kind to what it built before, and nothing else", () => {
    const after = specsAfter(buffed(fabbersCard).mods);
    for (const unit of tech.fabbers) {
      const before = builds(BEFORE, unit);
      const added = builds(after, unit).filter(
        (built) => !before.includes(built)
      );
      const already = before.includes(unit);
      assert.deepEqual(added, already ? [] : [unit], name(unit));
      assert.ok(builds(after, unit).includes(unit), name(unit));
    }
  });

  it("keeps each change on the file it names", () => {
    const { mods, units } = buffed(fabbersCard);
    assert.deepEqual(units, []);
    assert.ok(mods.every((mod) => mod.stockOnly === true));
    assert.deepEqual(
      mods.map((mod) => [mod.file, mod.path, mod.op]),
      tech.fabbers.map((unit) => [unit, "buildable_types", "add"])
    );
  });

  it("leaves a Cluster player's Colonel, a Sub Commander, unbuildable", () => {
    const { mods } = buffed(fabbersCard, { faction: CLUSTER });
    assert.ok(mods.length > 0);
    assert.ok(!mods.some((mod) => mod.file === gwoUnit.colonel));
  });

  it("is withheld from Rapid Deployment Commander", () => {
    assert.equal(fabbersCard.deal({}, {}, inventory()).chance, pool.CHANCE);
    assert.equal(
      fabbersCard.deal({}, {}, inventory({ held: ["gwaio_start_rapid"] }))
        .chance,
      0
    );
  });
});

describe("Self-Replicating Fabricators for a race", () => {
  before(() => races.registerShipped());
  after(() => {
    races.reset();
    races.registerShipped();
  });

  // A form of the orbital fabricator, which no factory builds.
  const SKIPPED = {
    bugs: [gwoUnit.bugs.landedBugOrbitalFabricator],
  };

  it("has a list for each race the card names, and for no other", () => {
    assert.deepEqual(tech.FABBER_RACES, ["mla", ...RACES]);
    assert.deepEqual(RACES, ["legion", "bugs", "exiles"]);
    for (const race of RACES) {
      assert.ok(!races.isMla(race), race);
    }
  });

  for (const race of RACES) {
    const table = tech.RACE_OWN_KIND[race];
    const units = table.map(([unit]) => unit);
    const mods = () => buffed(fabbersCard, { race }).mods;

    it(
      race + ": names every builder the race fields, the Grug among them",
      () => {
        const { fielded } = raceBattle(race, []);
        const builders = fielded.filter(isBuilder);
        assert.ok(builders.includes(replicate.grug));
        assert.deepEqual(
          [...units].sort(),
          builders
            .filter((unit) => !(SKIPPED[race] || []).includes(unit))
            .sort()
        );
        for (const skipped of SKIPPED[race] || []) {
          assert.ok(builders.includes(skipped), name(skipped));
        }
      }
    );

    it(
      race +
        ": gives each an expression that matches it and no other unit of any race or add-on",
      () => {
        const { specs } = raceBattle(race, []);
        for (const [unit, expression] of table) {
          const matched = ALL.filter((candidate) =>
            buildTypes.matches(expression, tagsOf(specs[candidate]))
          );
          assert.deepEqual(matched.map(name), [name(unit)], expression);
        }
      }
    );

    it(
      race +
        ": adds each unit's own kind to what it built before, and nothing else",
      () => {
        const before = raceBattle(race, []).specs;
        const after = raceBattle(race, mods()).specs;
        for (const unit of units) {
          const built = builds(before, unit);
          const now = builds(after, unit);
          assert.deepEqual(
            now.filter((candidate) => !built.includes(candidate)),
            [unit],
            name(unit)
          );
          assert.deepEqual(
            built.filter((candidate) => !now.includes(candidate)),
            [],
            name(unit)
          );
        }
        for (const unit of ALL.filter(
          (candidate) => !units.includes(candidate)
        )) {
          assert.equal(
            after[unit].buildable_types,
            before[unit].buildable_types,
            name(unit)
          );
        }
      }
    );

    // The engine gives a unit no build list when its expression starts with
    // a clause that ends on a type no unit of the army carries, and a race
    // army may hold no Custom58 unit. See tech-cards.md.
    it(
      race + ": puts the Colonel's own kind before its stock build list",
      () => {
        const own = table.find(([unit]) => unit === gwoUnit.colonel)[1];
        const stock = fixture.buildable[gwoUnit.colonel];
        assert.equal(tech.COLONEL_BUILDS, stock);
        assert.equal(
          raceBattle(race, mods()).specs[gwoUnit.colonel].buildable_types,
          own + " | " + stock
        );
      }
    );

    it(race + ": keeps each change on the file it names", () => {
      const applied = mods();
      assert.ok(applied.every((mod) => mod.stockOnly === true));
      assert.deepEqual(
        applied.map((mod) => [mod.file, mod.path, mod.op, mod.raceOnly]),
        units.map((unit) =>
          unit === gwoUnit.colonel
            ? [unit, "buildable_types", "replace", race]
            : [unit, "buildable_types", "add", undefined]
        )
      );
    });
  }

  // The Guardians mirror the host's race, hold a spec for every unit, and
  // take every player's mods. Every race's Colonel is the one stock file. See
  // coop.md, "Before The Guardians".
  const guardiansColonel = (hostRace, ...hands) => {
    const cells = races.isMla(hostRace) ? undefined : fixtureIndex(hostRace);
    const specs = specsAfter(
      races.modsFor(hostRace, hands.flat(), cells, (file) =>
        Object.hasOwn(fixture.units, file)
      )
    );
    gwoSpecs.mod(
      specs,
      races.unitRetagMods(hostRace, gwoUnit.colonel),
      ".player"
    );
    return specs[gwoUnit.colonel].buildable_types;
  };
  const held = (race) => buffed(fabbersCard, { race }).mods;
  const ownKind = (race) =>
    tech.RACE_OWN_KIND[race].find(([unit]) => unit === gwoUnit.colonel)[1];
  const STOCK = fixture.buildable[gwoUnit.colonel];

  for (const race of RACES) {
    it(
      race +
        ": leaves the Guardians' Colonel alone in an MLA host's war, Rapid Deployment's list included",
      () => {
        const rapid = buffed(rapidCard).mods;
        assert.notEqual(guardiansColonel("mla", rapid), STOCK);
        assert.equal(
          guardiansColonel("mla", rapid, held(race)),
          guardiansColonel("mla", rapid)
        );
        assert.equal(guardiansColonel("mla", held(race)), STOCK);
        assert.equal(
          guardiansColonel("mla", held("mla"), held(race)),
          guardiansColonel("mla", held("mla"))
        );
      }
    );

    it(
      race +
        ": gives the Guardians' Colonel the host's own kind, whichever race's player also holds the card",
      () => {
        const alone = guardiansColonel(race, held(race));
        assert.equal(alone, ownKind(race) + " | " + STOCK);
        for (const other of RACES) {
          assert.equal(guardiansColonel(race, held(race), held(other)), alone);
          assert.equal(guardiansColonel(race, held(other), held(race)), alone);
        }
      }
    );
  }
});

describe("Replicate Technology", () => {
  it("unlocks Replicate's factory and Grug, and no other unit", () => {
    assert.deepEqual(buffed(techCard).units, [
      replicate.factory,
      replicate.grug,
    ]);
    assert.equal(techCard.deal({}, {}, inventory()).chance, pool.CHANCE);
  });

  it("marks the eight structures with a bit no unit carries", () => {
    const marker = tech.MARKER;
    assert.ok(!ALL.some((unit) => fixture.units[unit].includes(marker)));
    const specs = specsAfter(buffed(techCard).mods);
    assert.deepEqual(
      ALL.filter((unit) => specs[unit].unit_types.includes(marker)).sort(),
      [...tech.STRUCTURES].sort()
    );
  });

  it("lets the Grug build exactly the eight, and the Grug too with Self-Replicating Fabricators", () => {
    const specs = specsAfter(buffed(techCard).mods);
    assert.deepEqual(
      builds(specs, replicate.grug).sort(),
      [...tech.STRUCTURES].sort()
    );
    const both = specsAfter(
      buffed(techCard).mods.concat(buffed(fabbersCard).mods)
    );
    assert.deepEqual(
      builds(both, replicate.grug).sort(),
      [...tech.STRUCTURES, replicate.grug].sort()
    );
  });

  it("gives the Grug the same list in either hand order", () => {
    const techMods = buffed(techCard).mods;
    const fabberMods = buffed(fabbersCard).mods;
    const first = specsAfter(techMods.concat(fabberMods));
    const second = specsAfter(fabberMods.concat(techMods));
    assert.equal(
      first[replicate.grug].buildable_types,
      second[replicate.grug].buildable_types
    );
  });

  it("lets the factory build the Grug alone, and the Commander and fabricators build the factory", () => {
    const specs = specsAfter(buffed(techCard).mods);
    assert.deepEqual(builds(specs, replicate.factory), [replicate.grug]);
    assert.deepEqual(factoryBuilders(specs), FACTORY_BUILDERS);
    assert.ok(!builds(BEFORE, gwoUnit.commander).includes(replicate.factory));
  });

  for (const [loadout, opts, expected] of [
    [
      "Rapid Deployment Commander",
      {},
      [
        "base_commander.json",
        "bot_support_commander.json",
        "fabrication_aircraft_adv.json",
        "fabrication_bot_adv.json",
        "fabrication_ship_adv.json",
        "fabrication_vehicle_adv.json",
      ],
    ],
    ["a Cluster player", { faction: CLUSTER }, FACTORY_BUILDERS],
  ]) {
    it("gives " + loadout + " the factory, the Grug, and the eight", () => {
      const start =
        opts.faction === CLUSTER
          ? gwoCluster.clusterCommanderMods
          : buffed(rapidCard).mods;
      const specs = specsAfter(start.concat(buffed(techCard, opts).mods));
      assert.deepEqual(factoryBuilders(specs), expected);
      assert.deepEqual(builds(specs, replicate.factory), [replicate.grug]);
      assert.deepEqual(
        builds(specs, replicate.grug).sort(),
        [...tech.STRUCTURES].sort()
      );
    });
  }

  for (const [label, start, orbital] of [
    ["no loadout", () => [], false],
    ["Rapid Deployment Commander", () => buffed(rapidCard).mods, false],
    ["a Cluster player", () => gwoCluster.clusterCommanderMods, false],
    [
      "the Orbital Fabrication Bot upgrade",
      () => buffed(cards.get("gwaio_upgrade_orbitalfabricationbot.js")).mods,
      true,
    ],
    [
      "Deep Space Commander",
      () => buffed(cards.get("nem_start_deepspace.js")).mods,
      true,
    ],
  ]) {
    it(
      "lets each unit that builds a basic factory build the factory, with " +
        label,
      () => {
        const specs = specsAfter(
          onFixture(start()).concat(buffed(techCard).mods)
        );
        // An MLA army's units, add-on units included, all carry Custom58.
        const mismatched = MLA.filter(
          (builder) =>
            builds1(specs, builder, replicate.factory) !==
            gwoGroup.factoriesBasic.some((basic) =>
              builds1(specs, builder, basic)
            )
        );
        assert.deepEqual(mismatched.map(name), []);
        assert.ok(builds1(specs, gwoUnit.commander, replicate.factory));
        assert.equal(
          builds1(specs, gwoUnit.orbitalFabber, replicate.factory),
          orbital
        );
      }
    );
  }

  it("gives the factory the basic factories' build types, less Basic", () => {
    const pushed = buffed(techCard).mods.find(
      (mod) => mod.file === replicate.factory && mod.op === "push"
    );
    assert.deepEqual(pushed.value, tech.FACTORY_BUILT_BY);
    for (const basic of gwoGroup.factoriesBasic) {
      const types = fixture.units[basic];
      for (const type of tech.FACTORY_BUILT_BY) {
        assert.ok(types.includes(type), name(basic) + " lacks " + type);
      }
    }
  });

  it("keeps each change on the file it names", () => {
    assert.ok(buffed(techCard).mods.every((mod) => mod.stockOnly === true));
  });
});

describe("Replicate Technology for a race", () => {
  before(() => races.registerShipped());
  after(() => {
    races.reset();
    races.registerShipped();
  });

  const BASIC_FACTORY_KEYS = [
    "BasicVehicleFactory",
    "BasicBotFactory",
    "BasicAirFactory",
    "BasicNavalFactory",
    "OrbitalLauncher",
  ];

  // Exiles' Hail lays their mine, and no build bar has a place for it.
  const NONE_FOR = { exiles: 1 };

  it("has a list for each race the card names, and for no other", () => {
    assert.deepEqual(tech.TECH_RACES, ["mla", ...RACE_TECH]);
    assert.deepEqual(RACE_TECH, ["legion", "bugs", "exiles"]);
  });

  for (const race of RACE_TECH) {
    const structures = tech.RACE_STRUCTURES[race];
    const descriptor = () => races.byId(race);
    const bit = () => "UNITTYPE_" + descriptor().unitTypeBit;
    const techMods = () => buffed(techCard, { race }).mods;
    const basicFactories = () =>
      BASIC_FACTORY_KEYS.map((key) => descriptor().engineKeys[key]).filter(
        Boolean
      );

    it(
      race + ": unlocks Replicate's factory and Grug, and no other unit",
      () => {
        assert.deepEqual(buffed(techCard, { race }).units, [
          replicate.factory,
          replicate.grug,
        ]);
      }
    );

    it(
      race +
        ": names one unit of the race's own for each of the eight it has one for",
      () => {
        const { fielded } = raceBattle(race, []);
        const addon = races.addonUnitPaths();
        assert.equal(
          structures.length,
          tech.STRUCTURES.length - (NONE_FOR[race] || 0)
        );
        assert.equal(new Set(structures).size, structures.length);
        for (const unit of structures) {
          assert.ok(fixture.units[unit].includes(bit()), name(unit));
          assert.ok(fielded.includes(unit), name(unit));
          assert.ok(!addon[unit], name(unit));
        }
      }
    );

    it(race + ": marks those with the bit, and no other unit", () => {
      const { specs } = raceBattle(race, techMods());
      assert.deepEqual(
        ALL.filter((unit) =>
          specs[unit].unit_types.includes(tech.MARKER)
        ).sort(),
        [...structures].sort()
      );
    });

    it(
      race +
        ": lets the Grug build exactly those, and the Grug too with Self-Replicating Fabricators",
      () => {
        const fabberMods = buffed(fabbersCard, { race }).mods;
        const alone = raceBattle(race, techMods()).specs;
        assert.deepEqual(
          builds(alone, replicate.grug).sort(),
          [...structures].sort()
        );
        const first = raceBattle(race, techMods().concat(fabberMods)).specs;
        const second = raceBattle(race, fabberMods.concat(techMods())).specs;
        assert.deepEqual(
          builds(first, replicate.grug).sort(),
          [...structures, replicate.grug].sort()
        );
        assert.equal(
          first[replicate.grug].buildable_types,
          second[replicate.grug].buildable_types
        );
      }
    );

    it(
      race +
        ": lets the factory build the Grug alone, and each unit that builds a basic factory build the factory",
      () => {
        const before = raceBattle(race, []);
        const { specs, fielded } = raceBattle(race, techMods());
        assert.deepEqual(builds(specs, replicate.factory), [replicate.grug]);
        const basics = basicFactories();
        assert.ok(basics.length > 0);
        const builders = fielded.concat(
          descriptor().commanders.map((commander) => commander.spec)
        );
        const mismatched = builders.filter(
          (builder) =>
            builds1(specs, builder, replicate.factory) !==
            basics.some((basic) => builds1(specs, builder, basic))
        );
        assert.deepEqual(mismatched.map(name), []);
        for (const commander of descriptor().commanders) {
          assert.ok(builds1(specs, commander.spec, replicate.factory));
          assert.ok(!builds1(before.specs, commander.spec, replicate.factory));
        }
      }
    );

    it(
      race +
        ": gives the factory the race's basic factories' build types, less Basic",
      () => {
        const pushed = techMods().find(
          (mod) => mod.file === replicate.factory && mod.op === "push"
        );
        assert.deepEqual(pushed.value, [
          bit(),
          "UNITTYPE_CmdBuild",
          "UNITTYPE_FabAdvBuild",
        ]);
        for (const basic of basicFactories()) {
          for (const type of pushed.value) {
            assert.ok(
              fixture.units[basic].includes(type),
              name(basic) + " lacks " + type
            );
          }
        }
      }
    );

    it(race + ": keeps each change on the file it names", () => {
      assert.ok(techMods().every((mod) => mod.stockOnly === true));
    });

    it(
      race +
        ": leaves the build lists of a Replicate Sub Commander's units alone",
      () => {
        const held = techMods().concat(buffed(fabbersCard, { race }).mods);
        const reached = races.modsFor(
          "replicate",
          replicateAlly.modsOf({ mods: held }),
          fixtureIndex("replicate"),
          (file) => Object.values(replicate).includes(file)
        );
        // Exiles ships its own units at three of Replicate's paths, so the
        // marker reaches those three. Nothing in a Replicate army builds it.
        assert.deepEqual(
          reached.filter((mod) => mod.value !== tech.MARKER),
          []
        );
        assert.ok(
          reached.every((mod) => structures.includes(mod.file)),
          race
        );
      }
    );
  }
});

describe("Who the two cards are dealt to", () => {
  before(() => races.registerShipped());
  after(() => {
    races.reset();
    races.registerShipped();
  });

  const inventoryOf = (race) => ({
    getTag: (context, key) =>
      context === "global" && key === "playerRace" ? race : undefined,
  });

  const dealtTo = (race, id) =>
    helpers.raceCanDeal(races, inventoryOf(race), id, cardUnits.cards);

  it("gwaio_replicate_fabbers goes to MLA and each race with a list", () => {
    for (const race of tech.FABBER_RACES) {
      assert.equal(dealtTo(race, "gwaio_replicate_fabbers"), true, race);
    }
    assert.ok(!races.isMla("replicate"));
    assert.equal(dealtTo("replicate", "gwaio_replicate_fabbers"), false);
  });

  it("gwaio_replicate_tech goes to MLA and each race with a list", () => {
    for (const race of tech.TECH_RACES) {
      assert.equal(dealtTo(race, "gwaio_replicate_tech"), true, race);
    }
    assert.equal(dealtTo("replicate", "gwaio_replicate_tech"), false);
  });
});

describe("An army that holds Replicate's factory and Grug", () => {
  before(() => {
    races.registerShipped();
    races.register(FIXTURE_RACE);
  });
  after(() => {
    races.reset();
    races.registerShipped();
  });

  const held = [
    replicate.factory,
    replicate.grug,
    replicate.factoryAi,
    replicate.combatGrug,
    gwoUnit.dox,
  ];

  it("fields them, but neither of Replicate AI's own units", () => {
    assert.deepEqual(races.ownedPaths("mla", held), [
      replicate.factory,
      replicate.grug,
      gwoUnit.dox,
    ]);
    for (const race of RACE_TECH) {
      assert.deepEqual(
        races.ownedPaths(race, held),
        [replicate.factory, replicate.grug, gwoUnit.dox],
        race
      );
    }
    assert.deepEqual(races.ownedPaths(FIXTURE_RACE.id, held), [gwoUnit.dox]);
  });

  it("lends them to MLA and each race the card has a list for, and to no other", () => {
    assert.deepEqual(
      races
        .all()
        .map((race) => race.id)
        .filter(races.borrowsReplicate),
      tech.TECH_RACES
    );
    assert.equal(races.borrowsReplicate(FIXTURE_RACE.id), false);
    assert.equal(races.borrowsReplicate("replicate"), false);
  });

  it("names them in a card's tooltip, as no other race's tooltip does", () => {
    const mla = races.cardUnitsFor("mla", held);
    assert.ok(mla.includes(replicate.grug));
    assert.ok(mla.includes(replicate.factory));
    assert.ok(!mla.includes(replicate.combatGrug));
    for (const race of RACE_TECH) {
      const listed = races.cardUnitsFor(race, held);
      assert.ok(listed.includes(replicate.grug), race);
      assert.ok(listed.includes(replicate.factory), race);
      assert.ok(!listed.includes(replicate.combatGrug), race);
    }
    const other = races.cardUnitsFor(FIXTURE_RACE.id, held);
    assert.ok(!other.includes(replicate.grug));
    assert.ok(!other.includes(replicate.factory));
    const named = unitNames.units.map((entry) => entry.path);
    assert.ok(named.includes(replicate.grug));
    assert.ok(named.includes(replicate.factory));
  });

  it("lends them only in a war with Replicate stars", () => {
    try {
      races.lendReplicate(false);
      assert.deepEqual(races.ownedPaths("mla", held), [gwoUnit.dox]);
      const mla = races.cardUnitsFor("mla", held);
      assert.ok(!mla.includes(replicate.grug));
      assert.ok(!mla.includes(replicate.factory));
      races.lendReplicate(true);
      assert.deepEqual(races.ownedPaths("mla", held), [
        replicate.factory,
        replicate.grug,
        gwoUnit.dox,
      ]);
      races.lendReplicate(false);
      races.reset();
      races.registerShipped();
      assert.ok(races.ownedPaths("mla", held).includes(replicate.grug));
    } finally {
      races.lendReplicate(true);
    }
  });

  it("keeps a card's mod on the Grug only once its spec is built", () => {
    const mod = {
      file: replicate.grug,
      path: "max_health",
      op: "multiply",
      value: 2,
    };
    const cells = fixtureIndex("mla");
    assert.deepEqual(
      races.modsFor("mla", [mod], cells, () => true),
      [mod]
    );
    assert.deepEqual(
      races.modsFor("mla", [mod], cells, () => false),
      []
    );
  });

  it("puts the Grug and the factory only in groups no unlock card grants", () => {
    const groupsOf = (unit) =>
      Object.keys(gwoGroup)
        .filter((key) => Array.isArray(gwoGroup[key]))
        .filter((key) => gwoGroup[key].includes(unit))
        .sort();
    assert.deepEqual(groupsOf(replicate.grug), [
      "combat",
      "combatMobile",
      "fabbers",
      "mobile",
      "mobileNoCluster",
      "units",
      "unitsNoCluster",
    ]);
    assert.deepEqual(groupsOf(replicate.factory), ["factories"]);
    assert.deepEqual(groupsOf(replicate.grugToolBuildArm), ["fabberBuildArms"]);
    assert.deepEqual(groupsOf(replicate.factoryBuildArm), ["factoryBuildArms"]);
    for (const weapon of [replicate.grugWeapon, replicate.grugAaWeapon]) {
      assert.deepEqual(groupsOf(weapon), [
        "combatMobileWeapons",
        "weapons",
        "weaponsMobile",
      ]);
    }
    for (const ammo of [replicate.grugAmmo, replicate.grugAaAmmo]) {
      assert.deepEqual(groupsOf(ammo), [
        "ammo",
        "ammoMobile",
        "combatMobileAmmo",
      ]);
    }
  });
});

describe("A stockOnly change to what a unit is", () => {
  before(() => races.registerShipped());
  after(() => {
    races.reset();
    races.registerShipped();
  });

  const health = {
    file: gwoUnit.galata,
    path: "max_health",
    op: "multiply",
    value: 2,
  };
  const marker = {
    file: gwoUnit.galata,
    path: "unit_types",
    op: "push",
    value: tech.MARKER,
  };
  const standIns = (mods) =>
    races
      .modsFor("mla", mods, fixtureIndex("mla"), () => true)
      .filter((mod) => mod.path === "max_health")
      .map((mod) => mod.file);

  it("lets the unit's other changes still reach the add-on units that stand for it", (t) => {
    const reached = standIns([health]);
    if (reached.length < 2) {
      t.skip("fixture harvested without an add-on that stands for the Galata");
      return;
    }
    assert.deepEqual(
      standIns([health, { ...marker, stockOnly: true }]),
      reached
    );
    assert.deepEqual(standIns([health, marker]), [gwoUnit.galata]);
  });
});
