"use strict";

const { describe, it } = require("node:test");
const assert = require("node:assert/strict");
const { loadCouiModule } = require("../scripts/lib/amd-loader.js");
const { grantedUnits, loadAllCards } = require("../scripts/lib/card-probe.js");

const { byFile } = loadAllCards();
const shared = (name) =>
  loadCouiModule(
    "coui://ui/mods/com.pa.quitch.gwaioverhaul/shared/" + name + ".js"
  );
const gwoUnit = shared("units");
const gwoGroup = shared("unit_groups");

describe("Orbital Launcher Upgrade Tech", () => {
  const granted = grantedUnits(
    byFile.get("gwaio_upgrade_orbitallauncher.js"),
    gwoUnit
  );

  it("unlocks the units its launcher can build", () => {
    assert.deepEqual(
      [...granted].sort(),
      [...gwoGroup.orbitalAdvancedMobile].sort()
    );
  });

  it("leaves the Orbital Factory and the Jig to Complete Orbital Tech", () => {
    const complete = grantedUnits(
      byFile.get("gwc_enable_orbital_all.js"),
      gwoUnit
    );
    for (const structure of [gwoUnit.orbitalFactory, gwoUnit.jig]) {
      assert.ok(!granted.has(structure));
      assert.ok(complete.has(structure));
    }
  });
});
