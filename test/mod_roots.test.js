"use strict";

// scripts/lib/mod-roots.js: a server mod is read from its download/ zip, and
// never from a server_mods/ build, which can hold unreleased changes. Its
// priority, and the merge and lookup orders and ties that follow from it.

const { describe, it, before, after } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const {
  DEFAULT_PRIORITY,
  byMountOrder,
  inMountOrder,
  modRoots,
  priorityTies,
} = require("../scripts/lib/mod-roots.js");
const { writeZip } = require("../scripts/lib/zip-write.js");

const MOD = "com.example.fixture-server";
const SPEC = "units/land/fx_tank/fx_tank.json";

describe("modRoots", () => {
  let dir;
  let saved;

  before(() => {
    dir = fs.mkdtempSync(path.join(os.tmpdir(), "gwo-mod-roots-"));
    saved = process.env.PA_USER_DATA;
    process.env.PA_USER_DATA = dir;
    writeZip(path.join(dir, "download", MOD + ".zip"), {
      ["pa/" + SPEC]: '{"from":"zip"}',
    });
    for (const folder of [MOD, MOD + "-dev"]) {
      const file = path.join(dir, "server_mods", folder, "pa", SPEC);
      fs.mkdirSync(path.dirname(file), { recursive: true });
      fs.writeFileSync(file, JSON.stringify({ from: folder }));
    }
    const devOnly = path.join(dir, "server_mods", "com.example.dev-only", "pa");
    fs.mkdirSync(path.join(devOnly, "units"), { recursive: true });
    fs.writeFileSync(path.join(devOnly, "units", "unit_list.json"), "{}");
  });

  after(() => {
    if (saved === undefined) {
      delete process.env.PA_USER_DATA;
    } else {
      process.env.PA_USER_DATA = saved;
    }
    fs.rmSync(dir, { recursive: true, force: true });
  });

  it("reads the zip alone when server_mods/ builds sit beside it", () => {
    const roots = modRoots([MOD]);

    assert.equal(roots.length, 1);
    assert.equal(roots[0].mod, MOD);
    assert.equal(roots[0].read(SPEC), '{"from":"zip"}');
  });

  it("finds nothing for a mod that has only a server_mods/ build", () => {
    assert.deepEqual(modRoots(["com.example.dev-only"]), []);
  });
});

describe("modRoots priority", () => {
  let dir;
  let saved;

  function zipWith(id, files) {
    writeZip(path.join(dir, "download", id + ".zip"), files);
    return modRoots([id])[0].priority;
  }

  before(() => {
    dir = fs.mkdtempSync(path.join(os.tmpdir(), "gwo-mod-priority-"));
    saved = process.env.PA_USER_DATA;
    process.env.PA_USER_DATA = dir;
  });

  after(() => {
    if (saved === undefined) {
      delete process.env.PA_USER_DATA;
    } else {
      process.env.PA_USER_DATA = saved;
    }
    fs.rmSync(dir, { recursive: true, force: true });
  });

  it("reads the priority from the zip's modinfo.json", () => {
    assert.equal(zipWith("a", { "modinfo.json": '{"priority":95}' }), 95);
  });

  it("gives 100 where Community Mods does", () => {
    assert.equal(DEFAULT_PRIORITY, 100);
    assert.equal(zipWith("b", { "modinfo.json": "{}" }), 100);
    assert.equal(zipWith("c", { "modinfo.json": '{"priority":0}' }), 100);
    assert.equal(zipWith("d", { "pa/x.json": "{}" }), 100);
  });

  it("reads a priority behind a byte order mark, and keeps its raw value", () => {
    assert.equal(zipWith("e", { "modinfo.json": '\uFEFF{"priority":90}' }), 90);
    assert.equal(zipWith("f", { "modinfo.json": '{"priority":"95"}' }), "95");
    assert.equal(
      zipWith("h", { "modinfo.json": '{"priority":1e999}' }),
      Infinity
    );
  });

  it("names the zip whose modinfo.json gives no priority to read", () => {
    for (const [id, text] of [
      ["g", "{"],
      ["i", "null"],
    ]) {
      assert.throws(
        () => zipWith(id, { "modinfo.json": text }),
        (error) =>
          error.message.includes(
            id + ".zip: cannot read the priority in modinfo.json: "
          )
      );
    }
  });
});

function fakeRoot(mod, priority, files) {
  return {
    mod,
    priority,
    list: (sub) => Object.keys(files).filter((rel) => rel.startsWith(sub)),
    read: (rel) => files[rel],
  };
}

describe("byMountOrder", () => {
  it("puts the lowest priority last, keeping the order of equals", () => {
    const roots = [
      fakeRoot("a", 90, {}),
      fakeRoot("b", 100, {}),
      fakeRoot("c", 95, {}),
      fakeRoot("d", 100, {}),
    ];

    assert.deepEqual(
      byMountOrder(roots).map((root) => root.mod),
      ["b", "d", "c", "a"]
    );
    assert.deepEqual(
      roots.map((root) => root.mod),
      ["a", "b", "c", "d"]
    );
  });

  it("compares priorities as Community Mods does", () => {
    const order = (...roots) => byMountOrder(roots).map((root) => root.mod);

    assert.deepEqual(
      order(fakeRoot("text95", "95", {}), fakeRoot("text100", "100", {})),
      ["text95", "text100"]
    );
    assert.deepEqual(
      order(fakeRoot("text95", "95", {}), fakeRoot("number100", 100, {})),
      ["number100", "text95"]
    );
    assert.deepEqual(
      order(fakeRoot("infinite", Infinity, {}), fakeRoot("number", 100, {})),
      ["infinite", "number"]
    );
  });
});

describe("inMountOrder", () => {
  it("puts the lowest priority first, keeping the order of equals", () => {
    const roots = [
      fakeRoot("a", 100, {}),
      fakeRoot("b", 90, {}),
      fakeRoot("c", 100, {}),
      fakeRoot("d", "95", {}),
    ];

    assert.deepEqual(
      inMountOrder(roots).map((root) => root.mod),
      ["b", "d", "a", "c"]
    );
    assert.deepEqual(
      roots.map((root) => root.mod),
      ["a", "b", "c", "d"]
    );
  });
});

describe("priorityTies", () => {
  it("ignores a path shared across priorities", () => {
    const roots = [
      fakeRoot("a", 90, { "ai/x.json": "1" }),
      fakeRoot("b", 100, { "ai/x.json": "2" }),
    ];

    assert.deepEqual(priorityTies(roots, "ai"), []);
  });

  it("ignores equal copies, compared as JSON without a byte order mark", () => {
    const roots = [
      fakeRoot("a", 100, { "ai/x.json": '{"k":1}' }),
      fakeRoot("b", 100, { "ai/x.json": '{ "k": 1 }' }),
      fakeRoot("c", 100, { "ai/y.json": String.fromCodePoint(0xfeff) + "{}" }),
      fakeRoot("d", 100, { "ai/y.json": "{}" }),
    ];

    assert.deepEqual(priorityTies(roots, "ai"), []);
  });

  it("names each pair at one priority whose copies differ", () => {
    const roots = [
      fakeRoot("a", 100, { "ai/x.json": '{"k":1}', "ai/y.json": "{}" }),
      fakeRoot("b", 100, { "ai/x.json": '{"k":1}' }),
      fakeRoot("c", 100, { "ai/x.json": '{"k":2}' }),
      fakeRoot("d", 110, { "ai/x.json": '{"k":3}' }),
    ];

    assert.deepEqual(priorityTies(roots, "ai"), [
      { rel: "ai/x.json", mods: ["a", "c"], priorities: [100, 100] },
      { rel: "ai/x.json", mods: ["b", "c"], priorities: [100, 100] },
    ]);
  });

  it("keeps a tie that a mod at a lower priority settles only when enabled", () => {
    const roots = [
      fakeRoot("a", 100, { "ai/x.json": '{"k":1}' }),
      fakeRoot("b", 100, { "ai/x.json": '{"k":2}' }),
      fakeRoot("c", 90, { "ai/x.json": '{"k":3}' }),
      fakeRoot("d", 90, { "ai/x.json": '{"k":4}' }),
    ];

    assert.deepEqual(priorityTies(roots, "ai"), [
      { rel: "ai/x.json", mods: ["a", "b"], priorities: [100, 100] },
      { rel: "ai/x.json", mods: ["c", "d"], priorities: [90, 90] },
    ]);
  });

  it("ties a string priority with the number it spells", () => {
    const roots = [
      fakeRoot("a", "100", { "ai/x.json": '{"k":1}' }),
      fakeRoot("b", 100, { "ai/x.json": '{"k":2}' }),
    ];

    assert.deepEqual(priorityTies(roots, "ai"), [
      { rel: "ai/x.json", mods: ["a", "b"], priorities: ["100", 100] },
    ]);
  });

  it("finds a tie in any order when string and number priorities mix", () => {
    const a = fakeRoot("a", "100", { "ai/x.json": '{"k":1}' });
    const b = fakeRoot("b", 100, { "ai/x.json": '{"k":2}' });
    const c = fakeRoot("c", "95", { "ai/x.json": '{"k":3}' });

    for (const roots of [
      [a, b, c],
      [b, c, a],
      [c, a, b],
      [c, b, a],
    ]) {
      const ties = priorityTies(roots, "ai");

      assert.equal(ties.length, 1, JSON.stringify(ties));
      assert.deepEqual([...ties[0].mods].sort(), ["a", "b"]);
    }
  });

  function permutations(items) {
    if (items.length < 2) {
      return [items];
    }
    return items.flatMap((item, index) =>
      permutations(items.filter((_, other) => other !== index)).map((rest) => [
        item,
        ...rest,
      ])
    );
  }

  function tiedPairs(roots) {
    return priorityTies(roots, "ai")
      .map((tie) => [...tie.mods].sort().join("+"))
      .sort();
  }

  it("finds the same pairs in every order when equality is not transitive", () => {
    // b equals a and c, but "100" and "1e2" differ as text.
    const a = fakeRoot("a", "100", { "ai/x.json": '{"k":1}' });
    const b = fakeRoot("b", 100, { "ai/x.json": '{"k":1}' });
    const c = fakeRoot("c", "1e2", { "ai/x.json": '{"k":2}' });

    for (const roots of permutations([a, b, c])) {
      assert.deepEqual(tiedPairs(roots), ["b+c"]);
    }
  });

  it("never pairs two numbers that differ through a priority that is text", () => {
    const high = fakeRoot("high", "high", { "ai/x.json": '{"k":1}' });
    const n90 = fakeRoot("n90", 90, { "ai/x.json": '{"k":2}' });
    const n100 = fakeRoot("n100", 100, { "ai/x.json": '{"k":3}' });

    for (const roots of permutations([high, n90, n100])) {
      assert.deepEqual(tiedPairs(roots), ["high+n100", "high+n90"]);
    }
  });

  it("counts a file that is not JSON as differing when its text does", () => {
    const roots = [
      fakeRoot("a", 100, { "ai/x.txt": "one" }),
      fakeRoot("b", 100, { "ai/x.txt": "two" }),
    ];

    assert.deepEqual(priorityTies(roots, "ai"), [
      { rel: "ai/x.txt", mods: ["a", "b"], priorities: [100, 100] },
    ]);
  });
});
