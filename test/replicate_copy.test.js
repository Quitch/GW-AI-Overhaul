"use strict";

// shared/replicate_copy.js: what of a card's effect stacks, the copies that
// re-apply only that, and the held cards Replicated Card can copy. See
// tech-cards.md, "The Replicate pool".

const { describe, it } = require("node:test");
const assert = require("node:assert/strict");
const { MOD_ROOT, loadCouiModule } = require("../scripts/lib/amd-loader.js");
const {
  makeObservable,
  makeObservableArray,
} = require("../scripts/lib/fake-knockout.js");

const replicateCopy = loadCouiModule(MOD_ROOT + "/shared/replicate_copy.js");

const mod = (op, value) => ({ file: "/pa/a.json", path: "x", op, value });

function inventoryOf(state = {}) {
  return {
    units: makeObservableArray(state.units || []),
    removedUnits: makeObservableArray(state.removedUnits || []),
    mods: makeObservableArray(state.mods || []),
    aiMods: makeObservableArray(state.aiMods || []),
    maxCards: makeObservable(state.maxCards || 0),
    minions: makeObservableArray(state.minions || []),
    cards: makeObservableArray(state.cards || []),
    tags: makeObservable(state.tags || {}),
  };
}

describe("replicate_copy - which mods stack", () => {
  it("stacks a numeric multiply other than 1 and a numeric add other than 0", () => {
    assert.equal(replicateCopy.stackingMod(mod("multiply", 1.25)), true);
    assert.equal(replicateCopy.stackingMod(mod("multiply", 0.5)), true);
    assert.equal(replicateCopy.stackingMod(mod("add", 2)), true);
    assert.equal(replicateCopy.stackingMod(mod("add", -1)), true);
  });

  it("does not stack a multiply by 1, an add of 0, or a string add", () => {
    assert.equal(replicateCopy.stackingMod(mod("multiply", 1)), false);
    assert.equal(replicateCopy.stackingMod(mod("add", 0)), false);
    assert.equal(replicateCopy.stackingMod(mod("add", "Custom1")), false);
    assert.equal(replicateCopy.stackingMod(mod("multiply", "2")), false);
    assert.equal(replicateCopy.stackingMod(mod("multiply", Infinity)), false);
    assert.equal(replicateCopy.stackingMod(mod("add", NaN)), false);
  });

  it("never stacks the other spec ops", () => {
    for (const op of [
      "replace",
      "merge",
      "tag",
      "pull",
      "clone",
      "push",
      "prepend",
      "wipe",
    ]) {
      assert.equal(replicateCopy.stackingMod(mod(op, 2)), false, op);
    }
  });

  it("reads nothing into a missing mod", () => {
    assert.equal(replicateCopy.stackingMod(undefined), false);
  });
});

describe("replicate_copy - what a card added", () => {
  it("keeps the stacking mods, the slots, and the Sub Commanders added after the snapshot", () => {
    const earlier = mod("multiply", 3);
    const inventory = inventoryOf({ mods: [earlier], maxCards: 4 });
    const before = replicateCopy.snapshot(inventory);
    const stacking = mod("multiply", 2);
    inventory.mods(inventory.mods().concat(stacking, mod("push", "Custom1")));
    inventory.maxCards(6);
    inventory.minions([{ name: "Sub" }]);

    assert.deepEqual(replicateCopy.stackingParts(inventory, before), {
      mods: [stacking],
      slots: 2,
      minions: [{ name: "Sub" }],
    });
  });

  it("counts no slots for a card that lowers maxCards", () => {
    const inventory = inventoryOf({ maxCards: 5 });
    const before = replicateCopy.snapshot(inventory);
    inventory.maxCards(2);

    assert.equal(replicateCopy.stackingParts(inventory, before).slots, 0);
  });

  it("undoes everything but the stacking parts for a copy", () => {
    const earlier = mod("multiply", 3);
    const inventory = inventoryOf({
      units: ["/pa/a.json"],
      removedUnits: ["/pa/b.json"],
      mods: [earlier],
      aiMods: [{ op: "load" }],
      maxCards: 4,
      tags: { gwc_x: { count: 1 } },
    });
    const before = replicateCopy.snapshot(inventory);
    const stacking = mod("add", 5);
    inventory.tags().gwc_x.count = 2;
    inventory.tags().gwc_y = { seen: true };
    inventory.units(["/pa/c.json"]);
    inventory.removedUnits(["/pa/b.json", "/pa/a.json"]);
    inventory.mods([earlier, mod("replace", 1), stacking]);
    inventory.aiMods([{ op: "load" }, { op: "replace" }]);
    inventory.maxCards(5);
    inventory.minions([{ name: "Sub" }]);

    const parts = replicateCopy.keepStacking(inventory, before);

    assert.deepEqual(parts.mods, [stacking]);
    assert.deepEqual(inventory.units(), ["/pa/a.json"]);
    assert.deepEqual(inventory.removedUnits(), ["/pa/b.json"]);
    assert.deepEqual(inventory.mods(), [earlier, stacking]);
    assert.deepEqual(inventory.aiMods(), [{ op: "load" }]);
    assert.equal(inventory.maxCards(), 5);
    assert.deepEqual(inventory.minions(), [{ name: "Sub" }]);
    assert.deepEqual(inventory.tags(), { gwc_x: { count: 1 } });
  });

  it("puts back the slots a copy would take away", () => {
    const inventory = inventoryOf({ maxCards: 8 });
    const before = replicateCopy.snapshot(inventory);
    inventory.maxCards(5);

    replicateCopy.keepStacking(inventory, before);

    assert.equal(inventory.maxCards(), 8);
  });
});

describe("replicate_copy - what can be copied", () => {
  const parts = (over) =>
    Object.assign({ mods: [], slots: 0, minions: [] }, over);

  it("copies a stacking mod, a Sub Commander, or a slot beyond the card's own", () => {
    assert.equal(
      replicateCopy.stacks(parts({ mods: [mod("multiply", 2)] })),
      true
    );
    assert.equal(replicateCopy.stacks(parts({ minions: [{}] })), true);
    assert.equal(replicateCopy.stacks(parts({ slots: 2 })), true);
  });

  it("does not copy a card that only makes room for itself, or adds nothing", () => {
    assert.equal(replicateCopy.stacks(parts({ slots: 1 })), false);
    assert.equal(replicateCopy.stacks(parts()), false);
    assert.equal(replicateCopy.stacks(undefined), false);
  });

  it("does not copy a hidden card that adds slots beyond its own", () => {
    const stacking = [mod("multiply", 2)];
    assert.equal(
      replicateCopy.stacks(parts({ hidden: true, slots: 2, mods: stacking })),
      false
    );
    assert.equal(
      replicateCopy.stacks(parts({ hidden: true, slots: 1, mods: stacking })),
      true
    );
    assert.equal(
      replicateCopy.stacks(parts({ hidden: true, minions: [{}] })),
      true
    );
  });

  it("reads a card as hidden from its visible, as the card view does", () => {
    const params = { id: "gwc_x", shown: false };
    assert.equal(
      replicateCopy.hiddenCard({ visible: (p) => p.shown }, params),
      true
    );
    assert.equal(
      replicateCopy.hiddenCard({ visible: () => true }, params),
      false
    );
    assert.equal(replicateCopy.hiddenCard({ visible: false }, params), true);
    assert.equal(replicateCopy.hiddenCard({ visible: true }, params), false);
    assert.equal(replicateCopy.hiddenCard({}, params), true);
    assert.equal(replicateCopy.hiddenCard({ visible: "yes" }, params), true);
    const throwing = () => {
      throw new Error("bad params");
    };
    for (const key of ["describe", "summarize", "icon", "audio"]) {
      assert.equal(
        replicateCopy.hiddenCard({ visible: true, [key]: throwing }, params),
        true,
        key
      );
    }
    assert.equal(
      replicateCopy.hiddenCard({ visible: true, summarize: "!LOC:x" }, params),
      true
    );
    const seen = [];
    const shown = {
      visible: true,
      describe: (p) => seen.push(p),
      icon: (p) => seen.push(p),
    };
    assert.equal(replicateCopy.hiddenCard(shown, params), false);
    assert.deepEqual(seen, [params, params]);
    assert.equal(
      replicateCopy.hiddenCard(
        {
          visible: () => {
            throw new Error("no params");
          },
        },
        undefined
      ),
      true
    );
  });

  it("reads the copied card from a Replicated Card record alone", () => {
    const copy = { id: "gwc_x", bonus: 1 };

    assert.equal(
      replicateCopy.copied({ id: replicateCopy.COPY_ID, copy }),
      copy
    );
    assert.equal(
      replicateCopy.copied({ id: replicateCopy.COPY_ID, copy: "gwc_x" }),
      "gwc_x"
    );
    assert.equal(
      replicateCopy.copied({ id: replicateCopy.COPY_ID }),
      undefined
    );
    assert.equal(replicateCopy.copied({ id: "gwc_x", copy }), undefined);
    assert.equal(replicateCopy.copied("gwc_x"), undefined);
    assert.equal(replicateCopy.copied(undefined), undefined);
  });

  it("offers each held card that stacks, never the loadout or a card no longer held", () => {
    const loadout = { id: "gwc_start_air" };
    const multiplier = { id: "gwc_x" };
    const unlock = { id: "gwc_enable_y" };
    const copy = { id: replicateCopy.COPY_ID, copy: { id: "gwc_z" } };
    const gone = { id: "gwc_gone" };
    const stacking = parts({ mods: [mod("multiply", 2)] });
    const inventory = inventoryOf({
      cards: [loadout, multiplier, unlock, copy],
    });
    replicateCopy.setTable(inventory, [
      { record: loadout, parts: stacking },
      { record: multiplier, parts: stacking },
      { record: unlock, parts: parts({ slots: 1 }) },
      { record: copy, parts: stacking },
      { record: gone, parts: stacking },
      undefined,
    ]);

    assert.deepEqual(replicateCopy.candidates(inventory), [
      multiplier,
      { id: "gwc_z" },
    ]);
  });

  it("never offers Add Card Slot or Empty Slots, held or copied", () => {
    const loadout = { id: "gwc_start_air" };
    const slot = { id: "gwc_add_card_slot" };
    const empty = { id: "gwaio_replicate_slots", unique: 1.5 };
    const copy = { id: replicateCopy.COPY_ID, copy: "gwc_add_card_slot" };
    const multiplier = { id: "gwc_x" };
    const twoSlots = parts({ slots: 2 });
    const inventory = inventoryOf({
      cards: [loadout, slot, "gwc_add_card_slot", empty, copy, multiplier],
    });
    replicateCopy.setTable(inventory, [
      { record: loadout, parts: twoSlots },
      { record: slot, parts: twoSlots },
      { record: "gwc_add_card_slot", parts: twoSlots },
      { record: empty, parts: parts({ slots: 4 }) },
      { record: copy, parts: twoSlots },
      { record: multiplier, parts: parts({ mods: [mod("multiply", 2)] }) },
    ]);

    assert.deepEqual(replicateCopy.candidates(inventory), [multiplier]);
  });

  it("offers each distinct card once, however many copies of it are held", () => {
    const loadout = { id: "gwc_start_air" };
    const multiplier = { id: "gwc_x" };
    const minion = { id: "gwc_minion", minion: { name: "A" }, unique: 1.2 };
    const otherMinion = {
      id: "gwc_minion",
      minion: { name: "B" },
      unique: 1.7,
    };
    const copyOf = (record, unique) => ({
      id: replicateCopy.COPY_ID,
      copy: JSON.parse(JSON.stringify(record)),
      unique,
    });
    const stacking = parts({ mods: [mod("multiply", 2)] });
    const cards = [
      loadout,
      multiplier,
      copyOf(multiplier, 1.1),
      copyOf(multiplier, 1.3),
      minion,
      otherMinion,
      copyOf(minion, 1.9),
    ];
    const inventory = inventoryOf({ cards });
    replicateCopy.setTable(
      inventory,
      cards.map((record) => ({ record, parts: stacking }))
    );

    assert.deepEqual(replicateCopy.candidates(inventory), [
      multiplier,
      minion,
      otherMinion,
    ]);
  });

  it("offers nothing from an inventory that was never applied", () => {
    assert.deepEqual(
      replicateCopy.candidates(inventoryOf({ cards: [{ id: "gwc_x" }] })),
      []
    );
  });
});

describe("replicate_copy - the table of what each card added", () => {
  it("is kept out of a copy or a save of the inventory", () => {
    const inventory = inventoryOf();
    replicateCopy.setTable(inventory, [{ record: {}, parts: {} }]);
    replicateCopy.setTable(inventory, []);

    assert.equal(Object.keys(inventory).includes("gwoCardEffects"), false);
    assert.deepEqual(replicateCopy.partsOf(inventory), []);
  });

  it("gives one entry per card, and moves to an inventory loaded from its save", () => {
    const first = { id: "gwc_a" };
    const second = { id: "gwc_b" };
    const applied = inventoryOf({ cards: [first, second] });
    const stacking = { mods: [mod("add", 1)], slots: 0, minions: [] };
    replicateCopy.setTable(applied, [
      undefined,
      { record: second, parts: stacking },
    ]);

    const parts = replicateCopy.partsOf(applied);
    const loaded = inventoryOf({
      cards: [{ id: "gwc_a" }, { id: "gwc_b" }, { id: "gwc_c" }],
    });

    assert.deepEqual(parts, [undefined, stacking]);
    assert.equal(replicateCopy.attach(loaded, parts), loaded);
    assert.deepEqual(replicateCopy.candidates(loaded), [{ id: "gwc_b" }]);
  });

  it("attaches nothing when the save carried no table", () => {
    const loaded = inventoryOf({ cards: [{ id: "gwc_a" }, { id: "gwc_b" }] });

    replicateCopy.attach(loaded, undefined);

    assert.deepEqual(replicateCopy.partsOf(loaded), [undefined, undefined]);
    assert.deepEqual(replicateCopy.partsOf(inventoryOf()), []);
  });
});
