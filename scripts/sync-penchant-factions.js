"use strict";

// Copies Penchant AI's (AI-Personalities') files for one race into
// pa/ai_penchant/, without the PenchantAI gates and minified, or with --check
// reports where the copy differs. The race descriptor's `ai.penchant` sources
// say which files are the race's. See testing.md and races.md, "Race trees".
//
//   node scripts/sync-penchant-factions.js <AI-Personalities checkout> <race> [--check]

const fs = require("node:fs");
const path = require("node:path");
const { MOD_ROOT, REPO_ROOT, loadCouiModule } = require("./lib/amd-loader.js");
const { walkFiles } = require("./lib/walk.js");
const { codeUnitCompare } = require("./lib/loc-keys.js");
const { transform, claims } = require("./lib/penchant-factions.js");

const OUT =
  process.env.GWO_PENCHANT_ROOT || path.join(REPO_ROOT, "pa", "ai_penchant");

function claimedFiles(root, sources) {
  if (!fs.existsSync(root)) {
    return [];
  }
  return walkFiles(root, (name) => name.endsWith(".json"))
    .map((file) => path.relative(root, file).split(path.sep).join("/"))
    .filter((rel) => claims(sources, rel))
    .sort(codeUnitCompare);
}

function readJson(file) {
  return JSON.parse(fs.readFileSync(file, "utf8").replace(/^\uFEFF/, ""));
}

function fail(lines) {
  for (const line of lines) {
    console.error(line);
  }
  process.exitCode = 1;
}

// The race's claimed files in the checkout's pa/ai/, by rel.
function readInputs(aipAi, sources) {
  const inputs = {};
  for (const rel of claimedFiles(aipAi, sources)) {
    inputs[rel] = readJson(path.join(aipAi, rel));
  }
  return inputs;
}

// Writes each expected file that differs, or with check lists it.
function writeExpected(expected, check) {
  const problems = [];
  for (const [rel, json] of Object.entries(expected)) {
    const file = path.join(OUT, rel);
    const text = JSON.stringify(json);
    const current = fs.existsSync(file)
      ? fs.readFileSync(file, "utf8")
      : undefined;
    if (current === text) {
      continue;
    }
    if (check) {
      problems.push((current === undefined ? "missing: " : "differs: ") + rel);
    } else {
      fs.mkdirSync(path.dirname(file), { recursive: true });
      fs.writeFileSync(file, text);
      console.log("wrote " + rel);
    }
  }
  return problems;
}

// Removes each claimed file the transform no longer gives, or with check
// lists it.
function removeExtra(expected, present, check) {
  const problems = [];
  for (const rel of present) {
    if (Object.prototype.hasOwnProperty.call(expected, rel)) {
      continue;
    }
    if (check) {
      problems.push("extra: " + rel);
    } else {
      fs.unlinkSync(path.join(OUT, rel));
      console.log("removed " + rel);
    }
  }
  return problems;
}

function main() {
  const args = process.argv.slice(2);
  const check = args.includes("--check");
  const [aipRoot, raceId] = args.filter((arg) => arg !== "--check");
  if (!aipRoot || !raceId) {
    fail([
      "Usage: node scripts/sync-penchant-factions.js <AI-Personalities checkout> <race> [--check]",
    ]);
    return;
  }

  const races = loadCouiModule(MOD_ROOT + "/shared/races.js");
  const race = races.byId(raceId);
  const sources = race && race.ai.penchant && race.ai.penchant.sources;
  if (!sources) {
    fail(["sync-penchant-factions: " + raceId + " has no ai.penchant"]);
    return;
  }

  const aipAi = path.join(aipRoot, "pa", "ai");
  const inputs = readInputs(aipAi, sources);
  if (!Object.keys(inputs).length) {
    fail(["sync-penchant-factions: no " + raceId + " files in " + aipAi]);
    return;
  }

  const expected = transform(inputs);
  const problems = writeExpected(expected, check).concat(
    removeExtra(expected, claimedFiles(OUT, sources), check)
  );
  if (problems.length) {
    fail(
      [
        "sync-penchant-factions: pa/ai_penchant does not match " +
          aipRoot +
          " for " +
          raceId,
      ].concat(problems.map((problem) => "  " + problem))
    );
    return;
  }
  console.log(
    "sync-penchant-factions: " +
      Object.keys(expected).length +
      " " +
      raceId +
      " files " +
      (check ? "match" : "in step with") +
      " " +
      aipRoot
  );
}

main();
