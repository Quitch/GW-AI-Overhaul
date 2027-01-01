"use strict";

// A card that puts a tool on a unit tags it by its index in the stock list, so
// a game patch that adds a tool leaves the card's own untagged, and the
// player's tech stops reaching it. See specs.md, "Writing a spec reference".

const { describe, it } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { MOD_ROOT, loadCouiModule } = require("../scripts/lib/amd-loader.js");
const { createAutoStub } = require("../scripts/lib/auto-stub.js");
const { loadAllCards } = require("../scripts/lib/card-probe.js");
const {
  createCapturingInventory,
  recordInto,
} = require("../scripts/lib/capturing-inventory.js");
const { mediaDir } = require("../scripts/lib/pa-install.js");

const cards = loadAllCards().byFile;
const specs = loadCouiModule(MOD_ROOT + "/gw_play/specs.js");
const gwoUnit = loadCouiModule(MOD_ROOT + "/shared/units.js");

const TAG = ".player";
const CLUSTER = 4;

function modsOf(card, faction) {
  const mods = [];
  const tags = { commander: gwoUnit.commander, playerFaction: faction };
  card.buff(
    createCapturingInventory({
      answers: {
        maxCards: () => 0,
        lookupCard: () => 0,
        hasCard: () => false,
        getTag: (context, name, def) =>
          context === "global" && name in tags ? tags[name] : def,
      },
      capture: { addMods: recordInto(mods) },
    }),
    createAutoStub()
  );
  return mods;
}

// The unit's tool paths once the card's mods have run on the stock list.
function cookedTools(file, stockTools, mods) {
  const data = {
    [file + TAG]: {
      tools: stockTools.map((tool) =>
        Object.assign({}, tool, { spec_id: tool.spec_id + TAG })
      ),
    },
  };
  specs.mod(
    data,
    mods.filter(
      (mod) => mod.file === file && String(mod.path).startsWith("tools")
    ),
    TAG
  );
  return data[file + TAG].tools.map((tool) => tool.spec_id);
}

describe("CEO Commander's Uber Cannon", () => {
  // The Colonel's tools as the base game ships them.
  const stockTools = [
    gwoUnit.colonelBuildArm,
    gwoUnit.colonelWeapon,
    gwoUnit.colonelCaptureArm,
  ].map((spec) => ({ spec_id: spec }));

  for (const [army, faction, colonel] of [
    ["the Colonel", 0, gwoUnit.colonel],
    ["Cluster's copy of the Colonel", CLUSTER, gwoUnit.clusterCeoColonel],
  ]) {
    it("is tagged on " + army, () => {
      const mods = modsOf(cards.get("gwaio_start_ceo.js"), faction);
      assert.deepEqual(
        cookedTools(colonel, stockTools, mods),
        stockTools
          .map((tool) => tool.spec_id + TAG)
          .concat(gwoUnit.commanderSecondary + TAG)
      );
    });
  }
});

describe("the tools cards put on stock units", () => {
  function stockSpec(file) {
    const onDisk = ["pa_ex1/", "pa/"]
      .map((tree) => path.join(mediaDir(), file.replace(/^\/pa\//, tree)))
      .find((candidate) => fs.existsSync(candidate));
    return onDisk && JSON.parse(fs.readFileSync(onDisk, "utf8"));
  }

  it("are all tagged (skipped without the game)", (t) => {
    if (!fs.existsSync(path.join(mediaDir(), "pa_ex1"))) {
      t.skip("no PA install on disk");
      return;
    }
    const untagged = [];
    let checked = 0;
    for (const [name, card] of cards) {
      const mods = modsOf(card, 0);
      const files = new Set(
        mods
          .filter((mod) => String(mod.path).startsWith("tools"))
          .map((mod) => mod.file)
      );
      for (const file of files) {
        const tools = cookedTools(file, stockSpec(file).tools || [], mods);
        checked += tools.length;
        untagged.push(
          ...tools
            .filter((spec) => !spec.endsWith(TAG))
            .map((spec) => name + ": " + spec)
        );
      }
    }
    assert.ok(checked > 0);
    assert.deepEqual(untagged, []);
  });
});
