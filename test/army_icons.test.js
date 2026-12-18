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
const CYCLOPS = "/pa/units/commanders/l_cyclops/l_cyclops.json";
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

describe("armiesByTag", () => {
  it("gives the star's AI and its minions .ai0, and each foe the next tag", () => {
    assert.deepEqual(
      armyIcons.armiesByTag(
        {
          race: "exiles",
          commander: PUMPKIN,
          minions: [{ commander: BLUEBERRY }],
          foes: [
            { race: "bugs", commander: BUG, minions: [{ commander: BUG }] },
            { race: "mla", commander: INVICTUS },
          ],
        },
        "legion"
      ),
      {
        ".ai0": { race: "exiles", commanders: [PUMPKIN, BLUEBERRY] },
        ".ai1": { race: "bugs", commanders: [BUG] },
        ".ai2": { race: "mla", commanders: [INVICTUS] },
      }
    );
  });

  it("gives The Guardians the player's race", () => {
    assert.deepEqual(
      armyIcons.armiesByTag(
        { race: "bugs", mirrorMode: true, commander: UNICORN },
        "legion"
      ),
      { ".ai0": { race: "legion", commanders: [UNICORN] } }
    );
  });

  it("reads an AI with no race as MLA", () => {
    assert.deepEqual(armyIcons.armiesByTag({ commander: INVICTUS }, "legion"), {
      ".ai0": { race: "mla", commanders: [INVICTUS] },
    });
  });

  it("gives nothing without an AI", () => {
    assert.deepEqual(armyIcons.armiesByTag(undefined, "legion"), {});
  });
});

describe("armiesForGame", () => {
  const game = (ai, currentStar) => ({
    galaxy: () => ({
      stars: () => [{ ai: () => undefined }, { ai: () => ai }],
    }),
    currentStar: () => currentStar,
    inventory: () => playerInventory("exiles"),
  });

  it("reads the current star's AI and the player's race", () => {
    assert.deepEqual(
      armyIcons.armiesForGame(
        game({ race: "bugs", mirrorMode: true, commander: UNICORN }, 1)
      ),
      { ".ai0": { race: "exiles", commanders: [UNICORN] } }
    );
  });

  it("gives nothing for a star without an AI or a star that is missing", () => {
    const ai = { race: "bugs", commander: PUMPKIN };
    assert.deepEqual(armyIcons.armiesForGame(game(ai, 0)), {});
    assert.deepEqual(armyIcons.armiesForGame(game(ai, 7)), {});
  });
});

describe("iconsByArmy", () => {
  const armyByTag = {
    ".ai0": { race: "exiles", commanders: [PUMPKIN, BLUEBERRY] },
    ".ai1": { race: "legion", commanders: [UNICORN, OVERWATCH] },
    ".ai2": { race: "mla", commanders: [INVICTUS, PUMPKIN] },
  };

  it("gives a race army on a vanilla commander its race's icon", () => {
    assert.deepEqual(
      armyIcons.iconsByArmy(
        [
          { id: 3, commanders: [PUMPKIN + ".ai0"] },
          { id: 4, commanders: [UNICORN + ".ai1"] },
        ],
        armyByTag
      ),
      { 3: icon("exiles"), 4: icon("legion") }
    );
  });

  it("gives the icon when one of the army's commanders is vanilla", () => {
    assert.deepEqual(
      armyIcons.iconsByArmy(
        [{ id: 3, commanders: [BLUEBERRY + ".ai0", PUMPKIN + ".ai0"] }],
        armyByTag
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
        armyByTag
      ),
      {}
    );
  });

  it("leaves an army alone when the save does not list its commanders", () => {
    assert.deepEqual(
      armyIcons.iconsByArmy(
        [
          { id: 3, commanders: [UNICORN + ".ai0"] },
          { id: 4, commanders: [PUMPKIN + ".ai1"] },
          { id: 5, commanders: [UNICORN + ".ai1", CYCLOPS + ".ai1"] },
        ],
        armyByTag
      ),
      {}
    );
  });

  it("leaves MLA armies, untagged and unknown tags, and players alone", () => {
    assert.deepEqual(
      armyIcons.iconsByArmy(
        [
          { id: 1, commanders: [OVERWATCH + ".player"] },
          { id: 5, commanders: [PUMPKIN + ".ai2"] },
          { id: 6, commanders: [PUMPKIN + ".ai9"] },
          { id: 7, commanders: [PUMPKIN] },
          { id: 8, commanders: ["/pa/units/commanders/odd/odd"] },
        ],
        armyByTag
      ),
      {}
    );
  });

  it("leaves a race without a player-list icon alone", () => {
    assert.deepEqual(
      armyIcons.iconsByArmy([{ id: 3, commanders: [PUMPKIN + ".ai0"] }], {
        ".ai0": { race: "replicate", commanders: [PUMPKIN] },
      }),
      {}
    );
    assert.deepEqual(
      armyIcons.iconsByArmy([{ id: 3, commanders: [PUMPKIN + ".ai0"] }], {
        ".ai0": { race: "unregistered", commanders: [PUMPKIN] },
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
        armyByTag
      ),
      { 3: icon("exiles") }
    );
  });
});
