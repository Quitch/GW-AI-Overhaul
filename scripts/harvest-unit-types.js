"use strict";

// Writes test/fixtures/unit_types.json: every unit the merged unit list names
// with its effective unit_types and buildable_types (base_spec chain
// resolved), from the PA install (pa_ex1 over pa) and the race and add-on
// server mods' zips under download/ over it, in mount order. `stock` holds
// the same from the PA install alone. CI has none of it, so the fixture is
// committed - re-run after a PA, race or add-on patch.
// See testing.md.

const fs = require("node:fs");
const path = require("node:path");
const { mediaDir } = require("./lib/pa-install.js");
const { byMountOrder, folderRoot, modRoots } = require("./lib/mod-roots.js");
const { shippedServerMods } = require("./lib/server-mods.js");
const { harvestUnitTypes, tieText } = require("./lib/unit-types-harvest.js");
const { writeText } = require("./lib/write-text.js");

const REPO_ROOT = path.resolve(__dirname, "..");
const OUT =
  process.env.GWO_HARVEST_OUT ||
  path.join(REPO_ROOT, "test", "fixtures", "unit_types.json");

const MEDIA = mediaDir();

function main() {
  if (!fs.existsSync(path.join(MEDIA, "pa"))) {
    console.error("harvest-unit-types: no PA install at " + MEDIA);
    process.exit(1);
  }
  const stockRoots = [
    folderRoot(path.join(MEDIA, "pa")),
    folderRoot(path.join(MEDIA, "pa_ex1")),
  ];
  const serverModRoots = byMountOrder(modRoots(shippedServerMods()));
  const { fixture, shadows, missing, ties } = harvestUnitTypes(
    stockRoots,
    serverModRoots
  );
  fs.mkdirSync(path.dirname(OUT), { recursive: true });
  writeText(OUT, JSON.stringify(fixture, null, 2) + "\n");
  console.log(
    "harvest-unit-types: " +
      Object.keys(fixture.units).length +
      " units from " +
      (stockRoots.length + serverModRoots.length) +
      " roots written to " +
      path.relative(REPO_ROOT, OUT) +
      (missing.units
        ? " (" + missing.units + " listed units have no spec)"
        : "")
  );
  if (missing.stock) {
    console.log(
      "  " + missing.stock + " units the stock list names have no stock spec"
    );
  }
  for (const { unit, field } of shadows) {
    console.log("  a mod changes the stock " + field + " of " + unit);
  }
  for (const tie of ties) {
    console.warn("warning: " + tieText(tie));
  }
}

main();
