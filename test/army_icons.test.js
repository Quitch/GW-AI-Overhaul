"use strict";

// shared/army_icons.js: the player-list icon of a race army that keeps a
// vanilla commander. See races.md, "Commanders".

const { describe, it } = require("node:test");
const assert = require("node:assert/strict");
const { MOD_ROOT, loadCouiModule } = require("../scripts/lib/amd-loader.js");

const armyIcons = loadCouiModule(MOD_ROOT + "/shared/army_icons.js");
const races = loadCouiModule(MOD_ROOT + "/shared/races.js");

const PUMPKIN = "/pa/units/commanders/quad_pumpkin/quad_pumpkin.json";
const UNICORN = "/pa/units/commanders/raptor_unicorn/raptor_unicorn.json";
const INVICTUS =
  "/pa/units/commanders/imperial_invictus/imperial_invictus.json";
const OVERWATCH = "/pa/units/commanders/l_overwatch/l_overwatch.json";
const BLUEBERRY = "/pa/units/commanders/exiles_blueberry/exiles_blueberry.json";
const BUG = "/pa/units/commanders/bug_commander/bug_commander.json";

const icon = (raceId) => {
  const pair = races.byId(raceId).playerIcon;
  return { fill: pair.fill, outline: pair.outline };
};

const playerInventory = (raceId) => ({
  getTag: (context, name) =>
    context === "global" && name === "playerRace" ? raceId : undefined,
});

describe("racesByTag", () => {
  it("gives the star's AI .ai0 and each foe the next tag", () => {
    assert.deepEqual(
      armyIcons.racesByTag(
        { race: "exiles", foes: [{ race: "bugs" }, { race: "mla" }] },
        "legion"
      ),
      { ".ai0": "exiles", ".ai1": "bugs", ".ai2": "mla" }
    );
  });

  it("gives The Guardians the player's race", () => {
    assert.deepEqual(
      armyIcons.racesByTag({ race: "bugs", mirrorMode: true }, "legion"),
      { ".ai0": "legion" }
    );
  });

  it("reads an AI with no race as MLA", () => {
    assert.deepEqual(armyIcons.racesByTag({}, "legion"), { ".ai0": "mla" });
  });

  it("gives nothing without an AI", () => {
    assert.deepEqual(armyIcons.racesByTag(undefined, "legion"), {});
  });
});

describe("racesForGame", () => {
  const game = (ai, currentStar) => ({
    galaxy: () => ({
      stars: () => [{ ai: () => undefined }, { ai: () => ai }],
    }),
    currentStar: () => currentStar,
    inventory: () => playerInventory("exiles"),
  });

  it("reads the current star's AI and the player's race", () => {
    assert.deepEqual(
      armyIcons.racesForGame(game({ race: "bugs", mirrorMode: true }, 1)),
      { ".ai0": "exiles" }
    );
  });

  it("gives nothing for a star without an AI or a star that is missing", () => {
    assert.deepEqual(armyIcons.racesForGame(game({ race: "bugs" }, 0)), {});
    assert.deepEqual(armyIcons.racesForGame(game({ race: "bugs" }, 7)), {});
  });
});

describe("iconsByArmy", () => {
  const raceByTag = { ".ai0": "exiles", ".ai1": "legion", ".ai2": "mla" };

  it("gives a race army on a vanilla commander its race's icon", () => {
    assert.deepEqual(
      armyIcons.iconsByArmy(
        [
          { id: 3, commanders: [PUMPKIN + ".ai0"] },
          { id: 4, commanders: [UNICORN + ".ai1"] },
        ],
        raceByTag
      ),
      { 3: icon("exiles"), 4: icon("legion") }
    );
  });

  it("gives the icon when one of the army's commanders is vanilla", () => {
    assert.deepEqual(
      armyIcons.iconsByArmy(
        [{ id: 3, commanders: [BLUEBERRY + ".ai0", PUMPKIN + ".ai0"] }],
        raceByTag
      ),
      { 3: icon("exiles") }
    );
  });

  it("leaves armies on their race's own commanders to the race mods", () => {
    assert.deepEqual(
      armyIcons.iconsByArmy(
        [
          { id: 3, commanders: [BLUEBERRY + ".ai0"] },
          { id: 4, commanders: [OVERWATCH + ".ai1"] },
        ],
        raceByTag
      ),
      {}
    );
  });

  it("leaves MLA armies, untagged and unknown tags, and players alone", () => {
    assert.deepEqual(
      armyIcons.iconsByArmy(
        [
          { id: 1, commanders: [OVERWATCH + ".player"] },
          { id: 5, commanders: [INVICTUS + ".ai2"] },
          { id: 6, commanders: [PUMPKIN + ".ai9"] },
          { id: 7, commanders: [PUMPKIN] },
          { id: 8, commanders: ["/pa/units/commanders/odd/odd"] },
        ],
        raceByTag
      ),
      {}
    );
  });

  it("leaves a race without a player-list icon alone", () => {
    assert.deepEqual(
      armyIcons.iconsByArmy([{ id: 3, commanders: [BUG + ".ai0"] }], {
        ".ai0": "replicate",
      }),
      {}
    );
    assert.deepEqual(
      armyIcons.iconsByArmy([{ id: 3, commanders: [PUMPKIN + ".ai0"] }], {
        ".ai0": "unregistered",
      }),
      {}
    );
  });

  it("ignores armies without commanders and commanders that are not paths", () => {
    assert.deepEqual(
      armyIcons.iconsByArmy(
        [
          { id: 1 },
          { id: 2, commanders: [null] },
          { id: 3, commanders: [null, PUMPKIN + ".ai0"] },
          undefined,
        ],
        raceByTag
      ),
      { 3: icon("exiles") }
    );
  });
});
