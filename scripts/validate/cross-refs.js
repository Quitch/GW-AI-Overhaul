"use strict";

// Cross-reference checks within this repo only, so they run in CI:
//
//   1. Every loadout card id has a file under ui/main/game/galactic_war/cards/.
//   2. Every `<unitsParam>.someKey` (or `.table.someKey`) reference in a card,
//      card_units.js or unit_groups.js resolves against units.js, and none
//      names a whole race table. A typo there is `undefined` at runtime, with
//      no error.
//   3. Every `builders` role in AI build-order JSON, and every `to_build` in a
//      fabber or factory build list, resolves against the penchant unit maps.
//      A race's Penchant files name the race's keys, from a unit map CI does
//      not have, so validate-race-trees.js checks those instead.

const fs = require("node:fs");
const path = require("node:path");
const { REPO_ROOT, loadCouiModule } = require("../lib/amd-loader.js");
const { CARDS_DIR } = require("../lib/card-files.js");
const { reportProblems } = require("../lib/report-failures.js");
const { aiDataFiles } = require("../lib/walk.js");
const { claims } = require("../lib/penchant-factions.js");

const LOADOUT_IDS_COUI =
  "coui://ui/mods/com.pa.quitch.gwaioverhaul/shared/loadout_ids.js";
const UNITS_COUI = "coui://ui/mods/com.pa.quitch.gwaioverhaul/shared/units.js";
const RACES_COUI = "coui://ui/mods/com.pa.quitch.gwaioverhaul/shared/races.js";
const PENCHANT_DIR = path.join(REPO_ROOT, "pa", "ai_penchant");
const MOD_DIR = path.join(
  REPO_ROOT,
  "ui",
  "mods",
  "com.pa.quitch.gwaioverhaul"
);
const UNIT_LIST_FILES = [
  path.join(MOD_DIR, "gw_play", "card_units.js"),
  path.join(MOD_DIR, "shared", "unit_groups.js"),
];
// The engine loads every map under a tree's unit_maps/ into one namespace, and
// the _x1 map holds the keys TITANS added.
const UNIT_MAP_PATHS = ["ai_unit_map.json", "ai_unit_map_x1.json"].map((file) =>
  path.join(REPO_ROOT, "pa", "ai_penchant", "unit_maps", file)
);
// A platoon build's to_build names a platoon template, not a unit.
const UNIT_BUILD_DIRS = new Set(["fabber_builds", "factory_builds"]);

const failures = [];
function fail(message) {
  failures.push(message);
}

// Without this, a commented-out reference reads as a live one. Not a real parser,
// so a `//` inside a string literal is stripped too - harmless here.
//
// Line comments match up to the next terminator rather than anchoring on $ per
// line: these files are CRLF and "." never matches "\r". Block comments go first,
// so a `//` inside one cannot swallow the closing delimiter.
function stripComments(src) {
  return src.replace(/\/\*[\s\S]*?\*\//g, "").replace(/\/\/[^\n\r]*/g, "");
}

function checkLoadoutCardsExist() {
  // loadout_ids.js is plain data, so load it rather than scraping source.
  // loadouts.js needs the unshipped shared/gw_common and cannot be loaded.
  const ids = loadCouiModule(LOADOUT_IDS_COUI).all;

  if (!ids.length) {
    fail("cross-refs: loadout_ids.js exported no card ids");
    return;
  }

  for (const id of ids) {
    const cardPath = path.join(CARDS_DIR, id + ".js");
    if (!fs.existsSync(cardPath)) {
      fail(
        'cross-refs: loadout_ids.js references card id "' +
          id +
          '" with no matching file: ' +
          cardPath
      );
    }
  }
  console.log(
    "cross-refs: " + ids.length + " loadout card ids checked against cards/."
  );
}

// Index-matches the define() dependency array against the factory's parameter
// list, rather than assuming every card names it `gwoUnit`.
function findUnitsParamName(src) {
  // Negated character classes, not lazy dot-all: no deps array or parameter list
  // here contains a literal `]`/`)`, and this cannot backtrack pathologically.
  const match = src.match(
    /define\(\s*\[([^\]]*)\]\s*,\s*function\s*\(([^)]*)\)/
  );
  if (!match) {
    return null;
  }
  const deps = match[1]
    .split(",")
    .map((s) => s.trim().replace(/^["']|["']$/g, ""))
    .filter(Boolean);
  const params = match[2]
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);
  const index = deps.indexOf(UNITS_COUI);
  return index === -1 ? null : params[index] || null;
}

// A bare table followed by `,`, `]` or `)` is an element or an argument - a
// table handed over as a unit list. A guard (`&&`) or a bracketed key is not.
function handedOverAsList(code, end) {
  const next = code.slice(end).match(/^\s*(\S)/);
  return Boolean(next) && ",])".includes(next[1]);
}

// Every `<paramName>.key` and `<paramName>.table.key` in a file's code, and a
// bare table where it is handed over as a list.
function unitReferences(code, paramName, units) {
  const escaped = paramName.replace(/[.*+?^${}()|[\]\\]/g, String.raw`\$&`);
  const refPattern = new RegExp(
    String.raw`\b${escaped}\.([A-Za-z_$][A-Za-z0-9_$]*)(?:\.([A-Za-z_$][A-Za-z0-9_$]*))?`,
    "g"
  );
  const referenced = new Set();
  for (const m of code.matchAll(refPattern)) {
    const isTable = typeof units[m[1]] === "object";
    if (!isTable || m[2]) {
      referenced.add(isTable ? m[1] + "." + m[2] : m[1]);
    } else if (handedOverAsList(code, m.index + m[0].length)) {
      referenced.add(m[1]);
    }
  }
  return referenced;
}

// What is wrong with one reference, or undefined.
function referenceProblem(units, unitKeys, paramName, key) {
  const [table, unit] = key.split(".");
  if (!unit && typeof units[table] === "object") {
    return (
      "names the whole table " +
      paramName +
      "." +
      table +
      " - a card names one unit of it"
    );
  }
  if (!unitKeys.has(table) || (unit && !Object.hasOwn(units[table], unit))) {
    return (
      "references " +
      paramName +
      "." +
      key +
      ", which does not exist in units.js"
    );
  }
  return undefined;
}

function checkUnitReferencesInCards() {
  const units = loadCouiModule(UNITS_COUI);
  const unitKeys = new Set(Object.keys(units));

  const files = fs
    .readdirSync(CARDS_DIR)
    .filter((f) => f.endsWith(".js"))
    .map((f) => path.join(CARDS_DIR, f))
    .concat(UNIT_LIST_FILES);
  let checkedCards = 0;
  let checkedRefs = 0;

  for (const filePath of files) {
    const src = fs.readFileSync(filePath, "utf8");
    const paramName = findUnitsParamName(src);
    if (!paramName) {
      continue;
    }
    checkedCards++;

    for (const key of unitReferences(stripComments(src), paramName, units)) {
      checkedRefs++;
      const problem = referenceProblem(units, unitKeys, paramName, key);
      if (problem) {
        fail(
          "cross-refs: " + path.relative(REPO_ROOT, filePath) + " " + problem
        );
      }
    }
  }

  console.log(
    "cross-refs: " +
      checkedRefs +
      " unit references across " +
      checkedCards +
      " files checked against units.js (" +
      unitKeys.size +
      " known units)."
  );
}

// [what, key] for each unit-map key a build entry names. An entry with no
// to_build is an action, such as a Commander teleport.
function unitMapReferences(entry, buildsUnits) {
  const references = (entry.builders || []).map((builder) => [
    "builder role",
    builder,
  ]);
  if (buildsUnits && entry.to_build !== undefined) {
    references.push(["to_build", entry.to_build]);
  }
  return references;
}

function checkUnitMapKeys() {
  const unitMapKeys = new Set(
    UNIT_MAP_PATHS.flatMap((file) =>
      Object.keys(JSON.parse(fs.readFileSync(file, "utf8")).unit_map)
    )
  );

  const raceSources = loadCouiModule(RACES_COUI)
    .all()
    .flatMap((race) => (race.ai.penchant && race.ai.penchant.sources) || []);
  const isRaceFile = (file) => {
    const rel = path.relative(PENCHANT_DIR, file);
    return (
      !rel.startsWith("..") &&
      claims(raceSources, rel.split(path.sep).join("/"))
    );
  };

  let checked = 0;
  let raceFiles = 0;
  for (const file of aiDataFiles()) {
    if (isRaceFile(file)) {
      raceFiles++;
      continue;
    }
    const data = JSON.parse(fs.readFileSync(file, "utf8"));
    if (!Array.isArray(data.build_list)) {
      continue;
    }
    const where = path.relative(REPO_ROOT, file);
    const buildsUnits = where
      .split(path.sep)
      .some((segment) => UNIT_BUILD_DIRS.has(segment));

    for (const entry of data.build_list) {
      for (const [what, key] of unitMapReferences(entry, buildsUnits)) {
        checked++;
        if (!unitMapKeys.has(key)) {
          fail(
            "cross-refs: " +
              where +
              ' build_list entry "' +
              entry.name +
              '" has unresolvable ' +
              what +
              ' "' +
              key +
              '"'
          );
        }
      }
    }
  }

  console.log(
    "cross-refs: " +
      checked +
      " builder roles and fabber/factory to_build keys checked against the penchant unit maps; " +
      raceFiles +
      " race files left to validate-race-trees.js."
  );
}

function main() {
  checkLoadoutCardsExist();
  checkUnitReferencesInCards();
  checkUnitMapKeys();

  console.log("cross-refs: " + failures.length + " problems.");
  reportProblems(failures);
}

main();
