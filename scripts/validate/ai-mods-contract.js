"use strict";

// Validates every AI-mod descriptor a card's buff()/dull() passes to addAIMods
// against what referee_ai.js's applyAiMods implements. Descriptors exist only as
// runtime objects, so checking them means calling buff()/dull() for real.
//
// The contract, as referee_ai.js reads it:
//   - Every descriptor has `type` and `op`, and no key referee_ai.js does not
//     read for that op.
//   - op "load" carries only `value`, the name of a file this repo ships under
//     pa/ai_tech/.
//   - Every other op carries `value` and `toBuild`; append/prepend/replace also
//     need `idToMod`, whose absence silently makes the mod a no-op.
//   - op "unset" is the exception: it deletes `idToMod` rather than writing it,
//     so it carries `toBuild` and `idToMod` but no `value`.
//   - op "silence" matches on builders rather than `toBuild`, so it carries
//     only `value`: `{ builders, except }`, both arrays of strings.
//   - op "widen" reaches every build, so it too carries only `value`:
//     `{ type, also }`, both unit type names.
//   - `refId` and `refValue` come as a pair.
//   - `treeOnly`, when present, is a boolean on any op but load. It keeps the
//     descriptor off files a `load` pulled in from /pa/ai_tech/.

const fs = require("node:fs");
const path = require("node:path");
const {
  REPO_ROOT,
  loadCouiModule,
  registerModuleStub,
} = require("../lib/amd-loader.js");
const { listCardFiles, loadCard } = require("../lib/card-files.js");
const { createAutoStub } = require("../lib/auto-stub.js");
const {
  createCapturingInventory,
  recordInto,
} = require("../lib/capturing-inventory.js");
const { reportFailures } = require("../lib/report-failures.js");
const { GW_COMMON_STUB, installCardHarness } = require("../lib/card-probe.js");

// The cards that add AI mods today. A harness change that silently skipped
// cards would otherwise leave the run green while checking less.
const MIN_CARDS_CHECKED = 25;

// A loadout card banks itself in buff(), into the base game's bank and GWO's.
// Only the AI mods buff() adds matter here, so both banks take the call and
// keep nothing.
const INERT_BANK = {
  addStartCard: () => false,
  hasStartCard: () => false,
};

const VALID_TYPES = new Set(["fabber", "factory", "platoon", "template"]);
const BUILD_LIST_TYPES = new Set(["fabber", "factory", "platoon"]);
// The fields each op needs. referee_ai.js checks none of them, so a missing one
// goes unreported at runtime.
const REQUIRED_FIELDS_BY_OP = {
  load: ["value"],
  append: ["value", "toBuild", "idToMod"],
  prepend: ["value", "toBuild", "idToMod"],
  replace: ["value", "toBuild", "idToMod"],
  unset: ["toBuild", "idToMod"],
  remove: ["value", "toBuild"],
  new: ["value", "toBuild"],
  silence: ["value"],
  widen: ["value"],
  squad: ["value", "toBuild"],
};

// Every key referee_ai.js reads, bar `type` and `op`: each op's own arguments
// in applyAiMods, and the `treeOnly` aiModsInScopeOfFile reads for every op but
// load. Any other key does nothing, so a misspelt `refId` widens the match and
// a misspelt `treeOnly` lets the descriptor reach a loaded file.
const MATCH_KEYS = ["toBuild", "idToMod", "refId", "refValue", "matchAll"];
const KEYS_READ_BY_OP = {
  load: ["value"],
  append: ["value", "treeOnly", ...MATCH_KEYS],
  prepend: ["value", "treeOnly", ...MATCH_KEYS],
  replace: ["value", "treeOnly", ...MATCH_KEYS],
  unset: ["treeOnly", ...MATCH_KEYS],
  remove: ["value", "toBuild", "treeOnly"],
  new: ["value", "toBuild", "idToMod", "treeOnly"],
  silence: ["value", "treeOnly"],
  widen: ["value", "treeOnly"],
  squad: ["value", "toBuild", "treeOnly"],
};

// Which `type` each op can legally target. A mismatched pair passes the field
// shape check and is then dropped at runtime, silently for a shipped card -
// which is why it is caught here instead. `load` routes through managerPath()
// instead of the ops table, and accepts every type.
const VALID_TYPES_BY_OP = {
  load: VALID_TYPES,
  append: BUILD_LIST_TYPES,
  prepend: BUILD_LIST_TYPES,
  replace: BUILD_LIST_TYPES,
  unset: BUILD_LIST_TYPES,
  remove: BUILD_LIST_TYPES,
  new: BUILD_LIST_TYPES,
  silence: BUILD_LIST_TYPES,
  widen: BUILD_LIST_TYPES,
  squad: new Set(["template"]),
};

// A loadout only adds its AI mods as the war's start card: the first card in
// the hand, on the first buff. Anywhere else buff() only banks it, so a loadout
// is run down that path.
function startCardAnswers() {
  return {
    lookupCard: () => 0,
    getTag: (context, name) =>
      context === "" && name === "buffCount" ? 0 : createAutoStub(),
  };
}

// Cluster's faction index, which shared/cards.js's playerIsCluster() tests for.
const CLUSTER_FACTION = 4;
const CARDS_JS = "coui://ui/mods/com.pa.quitch.gwaioverhaul/shared/cards.js";
const raceAiMods = loadCouiModule(
  "coui://ui/mods/com.pa.quitch.gwaioverhaul/shared/race_ai_mods.js"
);

// How often the Cluster run answered playerFaction, so main() can tell that
// the run reached a Cluster branch at all.
let clusterAnswers = 0;

// The stub alone takes one side of each fork: playerIsCluster() is never true
// and hasCard() always is. This run takes the other side of both, so AI mods
// added only for a Cluster player or one without a card are checked too.
function clusterWithoutCards(answers) {
  const getTag = answers.getTag || createAutoStub;
  return Object.assign({}, answers, {
    hasCard: () => false,
    getTag: (context, name) => {
      if (context === "global" && name === "playerFaction") {
        clusterAnswers++;
        return CLUSTER_FACTION;
      }
      return getTag(context, name);
    },
  });
}

function runCard(card, answers, label) {
  const captured = [];
  const inventory = createCapturingInventory({
    answers,
    capture: { addAIMods: recordInto(captured) },
  });

  for (const method of ["buff", "dull"]) {
    if (typeof card[method] !== "function") {
      continue;
    }
    try {
      // params is what the card's own deal() returned at runtime; a card that
      // reads it (gwc_minion) gets a stub, since no deal() ran here.
      card[method](inventory, createAutoStub());
    } catch (e) {
      throw new Error(
        method +
          "() threw against the mock inventory (" +
          label +
          "): " +
          e.message,
        {
          cause: e,
        }
      );
    }
  }

  return captured;
}

// A descriptor both runs add is checked, and reported, once.
function collectAiMods(card, file) {
  const answers = file.includes("_start_") ? startCardAnswers() : {};
  const byKey = new Map();
  for (const mod of [
    ...runCard(card, answers, "stub answers"),
    ...runCard(card, clusterWithoutCards(answers), "Cluster, no cards held"),
  ]) {
    const key = JSON.stringify(mod);
    if (!byKey.has(key)) {
      byKey.set(key, mod);
    }
  }
  return [...byKey.values()];
}

function checkType(problems, where, mod) {
  if (!Object.prototype.hasOwnProperty.call(mod, "type")) {
    problems.push(where + ": missing `type`");
  } else if (!VALID_TYPES.has(mod.type)) {
    problems.push(
      where +
        ': invalid `type` "' +
        mod.type +
        '" (expected one of: ' +
        [...VALID_TYPES].join(", ") +
        ")"
    );
  }
}

function checkTreeOnly(problems, where, mod) {
  if (Object.hasOwn(mod, "treeOnly") && typeof mod.treeOnly !== "boolean") {
    problems.push(where + ": `treeOnly` must be a boolean");
  }
}

function checkKeysRead(problems, where, mod) {
  const read = KEYS_READ_BY_OP[mod.op];
  for (const key of Object.keys(mod)) {
    if (key !== "type" && key !== "op" && !read.includes(key)) {
      problems.push(
        where + ": `" + key + '` is not read by op "' + mod.op + '"'
      );
    }
  }
}

// A refId alone matches every entry and test that lacks that field; a
// refValue alone is never read.
function checkRefPair(problems, where, mod) {
  if (
    KEYS_READ_BY_OP[mod.op].includes("refId") &&
    (mod.refId === undefined) !== (mod.refValue === undefined)
  ) {
    problems.push(where + ": `refId` and `refValue` come as a pair");
  }
}

function checkLoadTarget(problems, where, mod) {
  const file = mod.op === "load" ? raceAiMods.loadPath(mod) : undefined;
  if (file === undefined) {
    return;
  }
  const target =
    typeof mod.value === "string" &&
    fs.statSync(path.join(REPO_ROOT, file), { throwIfNoEntry: false });
  if (!target || !target.isFile()) {
    problems.push(where + ": `value` names no file: " + file);
  }
}

function isStringArray(value) {
  return (
    Array.isArray(value) && value.every((item) => typeof item === "string")
  );
}

// A malformed `silence` value matches nothing at runtime, so the card ships a
// descriptor that silently does no work.
function checkSilenceValue(problems, where, mod) {
  if (mod.op !== "silence" || mod.value === undefined) {
    return;
  }
  for (const field of ["builders", "except"]) {
    if (!mod.value || !isStringArray(mod.value[field])) {
      problems.push(
        where + ": `value." + field + "` must be an array of strings"
      );
    }
  }
}

// A `widen` value that is not two bare type names does nothing at runtime:
// the build expressions name `Structure`, never `UNITTYPE_Structure`.
function checkWidenValue(problems, where, mod) {
  if (mod.op !== "widen" || mod.value === undefined) {
    return;
  }
  for (const field of ["type", "also"]) {
    const name = mod.value && mod.value[field];
    if (typeof name !== "string" || !/^\w+$/.test(name)) {
      problems.push(where + ": `value." + field + "` must be a unit type name");
    } else if (name.startsWith("UNITTYPE_")) {
      problems.push(
        where +
          ": `value." +
          field +
          "` must be the bare type name, without UNITTYPE_"
      );
    }
  }
}

// The checks that need a known op: its required fields, the keys it reads,
// treeOnly, the refId/refValue pair, a load's file, and the types it may
// target.
function checkOp(problems, where, mod, requiredFields) {
  for (const field of requiredFields) {
    if (
      !Object.prototype.hasOwnProperty.call(mod, field) ||
      mod[field] === undefined
    ) {
      problems.push(where + ': op "' + mod.op + '" requires `' + field + "`");
    }
  }

  checkKeysRead(problems, where, mod);
  checkTreeOnly(problems, where, mod);
  checkRefPair(problems, where, mod);
  checkLoadTarget(problems, where, mod);
  checkSilenceValue(problems, where, mod);
  checkWidenValue(problems, where, mod);

  const allowedTypes = VALID_TYPES_BY_OP[mod.op];
  if (VALID_TYPES.has(mod.type) && !allowedTypes.has(mod.type)) {
    problems.push(
      where +
        ': op "' +
        mod.op +
        '" cannot target type "' +
        mod.type +
        '" (expected one of: ' +
        [...allowedTypes].join(", ") +
        ")"
    );
  }
}

function checkMod(mod, index) {
  const problems = [];
  const where = "mod[" + index + "] (op=" + mod.op + ")";

  checkType(problems, where, mod);

  const requiredFields = REQUIRED_FIELDS_BY_OP[mod.op];
  if (requiredFields) {
    checkOp(problems, where, mod, requiredFields);
  } else {
    problems.push(
      where +
        ': invalid `op` "' +
        mod.op +
        '" (expected one of: ' +
        Object.keys(REQUIRED_FIELDS_BY_OP).join(", ") +
        ")"
    );
  }

  return problems;
}

// The second try/catch is separate from loadCard's on purpose: that one
// discriminates why a card would not load, this one reports a card that loaded
// but whose descriptors could not be collected.
function checkFile(file) {
  const loaded = loadCard(file);
  if (loaded.skip) {
    return { excluded: true, file };
  }
  if (loaded.error) {
    return { problems: ["failed to load: " + loaded.error.message] };
  }

  let mods;
  try {
    mods = collectAiMods(loaded.card, file);
  } catch (e) {
    return { problems: [e.message] };
  }

  if (!mods.length) {
    return {};
  }

  return {
    cardsChecked: 1,
    modsChecked: mods.length,
    problems: mods.flatMap((mod, i) => checkMod(mod, i)),
  };
}

// The Cluster run checks nothing more unless shared/cards.js reads its answers
// as Cluster and a card asks.
function clusterRunProblems() {
  const problems = [];
  const clusterInventory = createCapturingInventory({
    answers: clusterWithoutCards({}),
  });
  if (!loadCouiModule(CARDS_JS).playerIsCluster(clusterInventory)) {
    problems.push(
      "the Cluster run's answers do not make shared/cards.js's playerIsCluster() true"
    );
  }
  return problems;
}

function main() {
  installCardHarness();
  registerModuleStub(
    "shared/gw_common",
    Object.assign({}, GW_COMMON_STUB, { bank: INERT_BANK })
  );
  registerModuleStub(
    "coui://ui/mods/com.pa.quitch.gwaioverhaul/shared/bank.js",
    INERT_BANK
  );
  const files = listCardFiles();

  let cardsChecked = 0;
  let modsChecked = 0;
  const excluded = [];
  const failures = [];
  const clusterProblems = clusterRunProblems();
  clusterAnswers = 0;

  for (const file of files) {
    const result = checkFile(file);
    if (result.excluded) {
      excluded.push(result.file);
    }
    cardsChecked += result.cardsChecked || 0;
    modsChecked += result.modsChecked || 0;
    if (result.problems && result.problems.length) {
      failures.push({ file, problems: result.problems });
    }
  }

  console.log(
    "ai-mods-contract: " +
      cardsChecked +
      " cards / " +
      modsChecked +
      " AI-mod descriptors checked, " +
      excluded.length +
      " cards excluded (base-game dependency unavailable outside the game), " +
      failures.length +
      " cards failed."
  );
  if (excluded.length) {
    console.log("ai-mods-contract: excluded: " + excluded.join(", "));
  }
  if (cardsChecked < MIN_CARDS_CHECKED) {
    failures.push({
      file: "ai-mods-contract",
      problems: [
        cardsChecked +
          " cards added AI mods, fewer than the " +
          MIN_CARDS_CHECKED +
          " expected: a card stopped adding them, or the harness stopped reaching it",
      ],
    });
  }
  if (!clusterAnswers) {
    clusterProblems.push(
      "no card asked the Cluster run for global:playerFaction, so it reached no Cluster branch"
    );
  }
  if (clusterProblems.length) {
    failures.push({ file: "ai-mods-contract", problems: clusterProblems });
  }

  reportFailures(failures);
}

main();
