"use strict";

// shared/replicate_stars.js: how many Replicate stars a war has, which stars
// they take, and what a war records of them.

const { describe, it, afterEach } = require("node:test");
const assert = require("node:assert/strict");
const { MOD_ROOT, loadCouiModule } = require("../scripts/lib/amd-loader.js");

const replicateStars = loadCouiModule(MOD_ROOT + "/shared/replicate_stars.js");
const gwoRng = loadCouiModule(MOD_ROOT + "/shared/gwo_rng.js");

const shipped = replicateStars.counts.slice();

afterEach(() => {
  replicateStars.counts.splice(0, replicateStars.counts.length, ...shipped);
});

// Undirected, as stock's neighborsMap is.
function neighborsOf(edges) {
  const map = {};
  edges.forEach(([a, b]) => {
    (map[a] = map[a] || []).push(b);
    (map[b] = map[b] || []).push(a);
  });
  return map;
}

function pick(edges, options) {
  return replicateStars.pickStars(
    Object.assign(
      {
        neighbors: neighborsOf(edges),
        origin: 0,
        rng: gwoRng.create("replicate"),
      },
      options
    )
  );
}

describe("countFor", () => {
  it("is zero at every galaxy size until the stars are switched on", () => {
    assert.equal(replicateStars.counts.length, 9);
    for (let size = 0; size < 9; size++) {
      assert.equal(replicateStars.countFor(size), 0);
    }
  });

  it("reads the table at each call, so a test can set it", () => {
    replicateStars.counts[4] = 2;
    assert.equal(replicateStars.countFor(4), 2);
  });

  it("is zero past the table, and never negative or fractional", () => {
    replicateStars.counts[1] = -1;
    replicateStars.counts[2] = 2.7;
    assert.equal(replicateStars.countFor(9), 0);
    assert.equal(replicateStars.countFor(undefined), 0);
    assert.equal(replicateStars.countFor(1), 0);
    assert.equal(replicateStars.countFor(2), 2);
  });
});

describe("reachable", () => {
  it("walks from the origin around the removed stars", () => {
    const neighbors = neighborsOf([
      [0, 1],
      [1, 2],
      [0, 3],
    ]);
    assert.deepEqual(
      Object.keys(replicateStars.reachable(neighbors, 0, [1])).sort(),
      ["0", "3"]
    );
  });
});

describe("pickStars", () => {
  it("never takes the only way to a required star", () => {
    // 0 - 1 - 2 (boss); 0 - 3.
    const picked = pick(
      [
        [0, 1],
        [1, 2],
        [0, 3],
      ],
      { candidates: [1, 3], required: [2], count: 2 }
    );
    assert.deepEqual(picked, [3]);
  });

  it("checks every pick removed together, not one at a time", () => {
    // Two ways to the boss at 3: through 1 or through 2.
    const picked = pick(
      [
        [0, 1],
        [0, 2],
        [1, 3],
        [2, 3],
      ],
      { candidates: [1, 2], required: [3], count: 2 }
    );
    assert.equal(picked.length, 1);
  });

  it("takes no more than the count, in star order", () => {
    const edges = [1, 2, 3, 4, 5].map((star) => [0, star]);
    const picked = pick(edges, {
      candidates: [5, 4, 3, 2, 1],
      required: [],
      count: 3,
    });
    assert.equal(picked.length, 3);
    assert.deepEqual(
      picked,
      [...picked].sort((a, b) => a - b)
    );
  });

  it("is the same for the same seed", () => {
    const edges = [1, 2, 3, 4, 5, 6].map((star) => [0, star]);
    const options = { candidates: [1, 2, 3, 4, 5, 6], required: [], count: 2 };
    assert.deepEqual(pick(edges, options), pick(edges, options));
  });

  it("takes nothing at a count of zero", () => {
    assert.deepEqual(
      pick([[0, 1]], { candidates: [1], required: [], count: 0 }),
      []
    );
  });
});

describe("what a war records", () => {
  it("names a Replicate star by index", () => {
    const gwaio = { replicateStars: [2, 5] };
    assert.equal(replicateStars.isReplicateStar(gwaio, 5), true);
    assert.equal(replicateStars.isReplicateStar(gwaio, 3), false);
    assert.equal(replicateStars.isReplicateStar({}, 2), false);
    assert.equal(replicateStars.isReplicateStar(undefined, 2), false);
  });

  it("needs Replicate as a war race once it has had a Replicate star", () => {
    assert.deepEqual(replicateStars.warRaces({ replicateStars: [2] }), [
      "replicate",
    ]);
    assert.deepEqual(replicateStars.warRaces({ replicateStars: [] }), []);
    assert.deepEqual(replicateStars.warRaces(undefined), []);
  });
});
