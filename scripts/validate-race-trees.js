"use strict";

// Validates the referee's race trees against a mount-order merge of the real
// files on disk. Local-only: CI has neither the PA install nor the mods. What
// each pass checks: testing.md, "The validators".

const path = require("node:path");
const util = require("node:util");
const { mediaDir, userDataDir } = require("./lib/pa-install.js");
const {
  byMountOrder,
  folderRoot,
  modRoots,
  priorityText,
  priorityTies,
} = require("./lib/mod-roots.js");
const { codeUnitCompare } = require("./lib/loc-keys.js");
const { MOD_ROOT, loadCouiModule } = require("./lib/amd-loader.js");
const { buildGame, installModel } = require("./lib/ai-path-fixtures.js");
const { installRefereeFakes, runRefereeAi } = require("./lib/referee-fakes.js");

const REPO_ROOT = path.resolve(__dirname, "..");
const MEDIA = mediaDir();

const races = loadCouiModule(MOD_ROOT + "/shared/races.js");
// Node has no GW Server Mods to activate add-ons, so every registered one
// counts here, as descriptorLayers() counts them.
races.activateAddons(races.addons().map((addon) => addon.id));
const refereeAi = loadCouiModule(MOD_ROOT + "/gw_play/referee_ai.js");

const MLA = races.MLA_ID;
const GUARDIANS_ROOT = "/pa/ai/player_guardians/";
const PENCHANT_ROOT = "/pa/ai_penchant/";
const PENCHANT_GUARDIANS_ROOT = PENCHANT_ROOT + "player_guardians/";
// A Penchant race tree reads the brain's files and the race mod's own.
const PENCHANT_DIRS = ["ai_penchant", "ai"];
// A war mounts AI Bugfixes beside the races while it is active. It ships
// templates that a race mod has not released: Bugs' land attack templates,
// which GWO's Penchant copy of Bugs' land platoon builds names. The
// descriptor checks leave it out: they test the race and add-on mods' files.
const AI_BUGFIXES = [
  "com.pa.quitch.AIBugfixEnhancement",
  "com.pa.quitch.AIBugfixEnhancement-dev",
];
const EMPTY_UNIT_LIST_WARNING =
  /^gwoRaces: no \S+ unit in the unit list read \(0 units\)/;

// GWO's shadows go under every server mod: from the referee's teardown on,
// GW Server Mods' server-mod layer sits over the client mods.
function layeredRoots(serverRoots) {
  return [
    folderRoot(path.join(MEDIA, "pa")),
    folderRoot(path.join(MEDIA, "pa_ex1")),
    folderRoot(path.join(REPO_ROOT, "pa")),
  ].concat(byMountOrder(serverRoots));
}

// The mount-order merge: every path under `dirs` any root holds, read from
// the last root holding it.
function mergeRoots(roots, dirs = ["ai"]) {
  const byRel = new Map();
  for (const root of roots) {
    for (const rel of dirs.flatMap((dir) => root.list(dir))) {
      byRel.set(rel, root);
    }
  }
  return {
    rels: [...byRel.keys()].sort(codeUnitCompare),
    read: (rel) => JSON.parse(byRel.get(rel).read(rel)),
    // The server mod the file is read from; undefined for the install's and
    // this repo's own.
    modOf: (rel) => byRel.get(rel).mod,
  };
}

// The layers the descriptors declare for a brain, by race id: each race's own
// `ai[brainKey]` plus every add-on's `layers[raceId][brainKey]`, MLA's
// included. Built here from the descriptors with this file's own prefix
// test, apart from races.layersFor, so the referee's arithmetic is checked
// rather than reused.
function descriptorLayers(brainKey) {
  const layers = {};
  const add = (raceId, config) => {
    const id = races.normalizeId(raceId);
    const layer = layers[id] || { unitMaps: [], sources: [] };
    layers[id] = {
      unitMaps: layer.unitMaps.concat((config && config.unitMaps) || []),
      sources: layer.sources.concat((config && config.sources) || []),
    };
  };
  for (const race of races.all()) {
    add(race.id, race.ai[brainKey]);
  }
  for (const addon of races.addons()) {
    for (const [raceId, brains] of Object.entries(addon.layers)) {
      add(raceId, brains && brains[brainKey]);
    }
  }
  return layers;
}

function claimedBy(rel, layer) {
  const sourcePath = "/pa/" + rel;
  return (
    layer.unitMaps.includes(sourcePath) ||
    layer.sources.some(
      (source) =>
        sourcePath.startsWith(source.dir) &&
        sourcePath.slice(source.dir.length).startsWith(source.match || "")
    )
  );
}

// Whether a layer other than `ownId`'s claims the file and `ownId`'s does
// not - what every tree subtracts. A platoon template never is: every tree
// carries every layer's.
function claimedByOthers(rel, layers, ownId) {
  if (/^[^/]+\/platoon_templates\//.test(rel)) {
    return false;
  }
  const own = layers[ownId];
  if (own && claimedBy(rel, own)) {
    return false;
  }
  return Object.entries(layers).some(
    ([id, layer]) => id !== ownId && claimedBy(rel, layer)
  );
}

// What the mount-order merge says a race tree read from `dir` must hold:
// everything the engine allows (only the brain's two untagged maps under
// unit_maps/, no neural_networks/, .json only) minus what other layers claim.
function expectedRaceTree(merged, destRoot, layers, raceId, dir = "ai") {
  const expected = new Map();
  for (const rel of merged.rels) {
    const sub = rel.slice(dir.length + 1);
    if (
      !rel.startsWith(dir + "/") ||
      !rel.endsWith(".json") ||
      rel.includes("/neural_networks/")
    ) {
      continue;
    }
    if (
      sub.startsWith("unit_maps/") &&
      sub !== "unit_maps/ai_unit_map.json" &&
      sub !== "unit_maps/ai_unit_map_x1.json"
    ) {
      continue;
    }
    if (claimedByOthers(rel, layers, raceId)) {
      continue;
    }
    expected.set(destRoot + sub, merged.read(rel));
  }
  return expected;
}

// A Penchant race tree: the race tree of the brain's own files, then each of
// the race mod's own files (its titans sources, not its add-ons') at a path
// the brain's tree leaves free.
function expectedPenchantTree(merged, destRoot, layers, race) {
  const expected = expectedRaceTree(
    merged,
    destRoot,
    layers,
    race.id,
    "ai_penchant"
  );
  const live = { unitMaps: [], sources: race.ai.titans.sources };
  const overrides = { unitMaps: [], sources: race.ai.penchant.live || [] };
  const excluded = (rel) =>
    (race.ai.penchant.liveExclude || []).some((fragment) =>
      rel.includes(fragment)
    );
  for (const rel of merged.rels) {
    if (!rel.startsWith("ai/") || !rel.endsWith(".json")) {
      continue;
    }
    const key = destRoot + rel.slice("ai/".length);
    const own = claimedBy(rel, live) && !excluded(rel) && !expected.has(key);
    if (claimedBy(rel, overrides) || own) {
      expected.set(key, merged.read(rel));
    }
  }
  return expected;
}

// What the sweep from `dir` into an MLA army's scoped tree must hold: every
// .json but neural_networks/, minus what a race layer claims and MLA's does
// not. Every unit map not so claimed stays, untagged, as the live listing has
// it.
function expectedMlaTree(merged, destRoot, layers, dir = "ai") {
  const expected = new Map();
  for (const rel of merged.rels) {
    if (
      !rel.startsWith(dir + "/") ||
      !rel.endsWith(".json") ||
      rel.includes("/neural_networks/")
    ) {
      continue;
    }
    if (claimedByOthers(rel, layers, MLA)) {
      continue;
    }
    expected.set(destRoot + rel.slice(dir.length + 1), merged.read(rel));
  }
  return expected;
}

// One real referee_ai.js run over the merge served as the virtual
// filesystem: the files written under destRoot.
async function refereeTree(gameOptions, merged, destRoot) {
  const fixture = buildGame(
    Object.assign({ aiInUse: "Titans", aiMods: [] }, gameOptions)
  );
  const restoreModel = installModel(fixture.game, []);
  const readCoui = (url) => merged.read(url.replace(/^coui:\/\/pa\//, ""));
  const fakes = installRefereeFakes({
    listFiles: (dir) =>
      merged.rels
        .map((rel) => "/pa/" + rel)
        .filter((filePath) => filePath.startsWith(dir)),
    getJSON: readCoui,
    // An empty unit list builds no cells, so the stock lists stay whole.
    ajax: (url) =>
      url === "coui://pa/units/unit_list.json" ? { units: [] } : readCoui(url),
  });

  const filesObj = {};
  const warn = console.warn;
  console.warn = (...args) => {
    if (args.length !== 1 || !EMPTY_UNIT_LIST_WARNING.test(args[0])) {
      warn.apply(console, args);
    }
  };
  try {
    await runRefereeAi(refereeAi, filesObj);
  } finally {
    console.warn = warn;
    fakes.restore();
    restoreModel();
  }

  const tree = new Map();
  for (const key of Object.keys(filesObj)) {
    if (key.startsWith(destRoot)) {
      tree.set(key, filesObj[key]);
    }
  }
  return tree;
}

// refereeTree swaps the global model, $ and api, so its runs cannot overlap.
function inTurn(items, step) {
  return items.reduce(
    (chain, item) => chain.then(() => step(item)),
    Promise.resolve()
  );
}

function compareTrees(label, expected, actual) {
  const problems = [];
  for (const key of expected.keys()) {
    if (!actual.has(key)) {
      problems.push("missing: " + key);
    } else if (!util.isDeepStrictEqual(actual.get(key), expected.get(key))) {
      problems.push("content differs: " + key);
    }
  }
  for (const key of actual.keys()) {
    if (!expected.has(key)) {
      problems.push("extra: " + key);
    }
  }
  if (problems.length) {
    console.error(label + ": tree does not match the manual merge");
    for (const problem of problems) {
      console.error("  " + problem);
    }
    return false;
  }
  console.log(
    label + ": " + actual.size + " files match the manual merge exactly"
  );
  return true;
}

// Every mod mounted at once: another layer's files, templates aside, must
// never reach this tree, however the shared listing interleaves.
function checkSubtraction(label, layers, ownId, actual, destRoot, dir = "ai") {
  const leaked = [...actual.keys()].filter((key) =>
    claimedByOthers(dir + "/" + key.slice(destRoot.length), layers, ownId)
  );
  if (leaked.length) {
    console.error(label + ": another layer leaked into the tree");
    for (const key of leaked) {
      console.error("  " + key);
    }
    return false;
  }
  console.log(
    label +
      ": no other layer's files among " +
      actual.size +
      " with every mod mounted"
  );
  return true;
}

// Every platoon a tree's builds name has its template in the same tree, as in
// a skirmish, where every mod's templates load together.
function checkTemplates(label, actual, destRoot) {
  const defined = new Set();
  const named = [];
  for (const [key, value] of actual) {
    const rel = key.slice(destRoot.length);
    if (rel.startsWith("platoon_templates/")) {
      Object.keys(value.platoon_templates || {}).forEach((name) =>
        defined.add(name)
      );
    } else if (rel.startsWith("platoon_builds/")) {
      for (const item of value.build_list || []) {
        if (item.to_build) {
          named.push({ rel, template: item.to_build });
        }
      }
    }
  }
  const missing = named.filter((entry) => !defined.has(entry.template));
  if (missing.length) {
    console.error(label + ": platoon templates missing from the tree");
    for (const entry of missing) {
      console.error("  " + entry.rel + " names " + entry.template);
    }
    return false;
  }
  console.log(
    label + ": all " + named.length + " platoon builds find their template"
  );
  return true;
}

function keysNamed(rel, entry) {
  const names = (entry.builders || []).slice();
  if (/^(fabber|factory)_builds\//.test(rel) && entry.to_build !== undefined) {
    names.push(entry.to_build);
  }
  return names;
}

// Every builder role, and every fabber or factory to_build, in the tree's
// build lists is a key of a map the army reads: the tree's two base maps and
// the race's own. cross-refs.js leaves a race's Penchant files to this check,
// as CI has no race map.
function checkUnitKeys(label, maps, actual, destRoot) {
  const keys = new Set(maps.flatMap((map) => Object.keys(map.unit_map || {})));
  const problems = [];
  let checked = 0;
  for (const [key, value] of actual) {
    const rel = key.slice(destRoot.length);
    const list = Array.isArray(value.build_list) ? value.build_list : [];
    for (const entry of list) {
      const names = keysNamed(rel, entry);
      checked += names.length;
      names
        .filter((name) => !keys.has(name))
        .forEach((name) =>
          problems.push(rel + ' "' + entry.name + '" names ' + name)
        );
    }
  }
  if (problems.length) {
    console.error(label + ": keys no unit map the army reads defines");
    for (const problem of problems) {
      console.error("  " + problem);
    }
    return false;
  }
  console.log(label + ": all " + checked + " unit map keys resolve");
  return true;
}

// The maps a race's Penchant army reads: the tree's two base maps and the
// race's layer's, relative ones under the brain's root.
function penchantMaps(layer, merged, actual, destRoot) {
  const base = ["ai_unit_map.json", "ai_unit_map_x1.json"]
    .map((name) => actual.get(destRoot + "unit_maps/" + name))
    .filter(Boolean);
  return base.concat(
    layer.unitMaps.map((map) =>
      merged.read(
        (map.startsWith("/") ? map : PENCHANT_ROOT + map).replace(/^\/pa\//, "")
      )
    )
  );
}

function prefixOf(source) {
  return (source.dir + (source.match || "")).replace(/^\/pa\//, "");
}

// Every `unitMaps` entry and `sources` prefix a mounted descriptor declares
// names something in the merge, and every `live` prefix something one of
// `owners`, the race's server mods, ships, else the descriptor has gone stale.
function descriptorProblems(config, merged, owners) {
  const problems = [];
  for (const map of config.unitMaps || []) {
    if (!merged.rels.includes(map.replace(/^\/pa\//, ""))) {
      problems.push("unit map not in the merge: " + map);
    }
  }
  for (const source of config.sources || []) {
    const prefix = prefixOf(source);
    if (!merged.rels.some((rel) => rel.startsWith(prefix))) {
      problems.push("source matches nothing: " + prefix);
    }
  }
  for (const source of config.live || []) {
    const prefix = prefixOf(source);
    if (
      !merged.rels.some(
        (rel) => rel.startsWith(prefix) && owners.includes(merged.modOf(rel))
      )
    ) {
      problems.push("live file the race's mods do not ship: " + prefix);
    }
  }
  return problems;
}

function checkDescriptor(label, configs, merged, owners = []) {
  const problems = configs.flatMap((config) =>
    descriptorProblems(config, merged, owners)
  );
  if (problems.length) {
    console.error(label + ": stale descriptor");
    for (const problem of problems) {
      console.error("  " + problem);
    }
    return false;
  }
  console.log(label + ": descriptor matches the files on disk");
  return true;
}

// Every AI file an add-on's own mods ship is claimed by one of its layers,
// else a layer the mod grew upstream is silently dropped from every tree.
function checkUnclaimed(label, configs, own) {
  const layer = {
    unitMaps: configs.flatMap((config) => config.unitMaps || []),
    sources: configs.flatMap((config) => config.sources || []),
  };
  const unclaimed = own.rels.filter(
    (rel) =>
      rel.endsWith(".json") &&
      !rel.includes("/neural_networks/") &&
      !claimedBy(rel, layer)
  );
  if (unclaimed.length) {
    console.error(label + ": files no layer claims");
    for (const rel of unclaimed) {
      console.error("  " + rel);
    }
    return false;
  }
  console.log(label + ": every shipped AI file is claimed");
  return true;
}

// A warning, not a failure: the copy in use is set by other mods' priorities,
// which GWO cannot change.
function warnPriorityTies(roots) {
  const ties = priorityTies(roots, "ai");
  for (const tie of ties) {
    console.warn(
      "warning: " +
        tie.rel +
        " differs between " +
        tie.mods.join(" and ") +
        " at " +
        priorityText(tie.priorities) +
        ": each player's install order picks the copy"
    );
  }
  if (!ties.length) {
    console.log(
      "server mods: none at one priority ship different copies of an AI file"
    );
  }
}

// The Penchant brain's trees: each race that has a Penchant layer, as its own
// mod alone and with every mod mounted, and a scoped MLA tree.
async function checkPenchant(
  candidates,
  addonRoots,
  raceRoots,
  allServerRoots
) {
  const layers = descriptorLayers("penchant");
  const penchantRaces = candidates.filter((race) => race.ai.penchant);
  const labelOf = (id) => id + " (Penchant)";
  let ok = true;

  const raceTree = async (race, merged) => {
    const destRoot = races.aiRoot(race.id, PENCHANT_ROOT);
    const actual = await refereeTree(
      { aiInUse: "Penchant", enemyRace: race.id },
      merged,
      destRoot
    );
    return { destRoot, actual };
  };

  await inTurn(penchantRaces, async (race) => {
    const merged = mergeRoots(
      layeredRoots(modRoots(race.serverMods).concat(addonRoots)),
      PENCHANT_DIRS
    );
    const { destRoot, actual } = await raceTree(race, merged);
    const label = labelOf(race.id);
    ok =
      compareTrees(
        label,
        expectedPenchantTree(merged, destRoot, layers, race),
        actual
      ) && ok;
    ok =
      checkUnitKeys(
        label,
        penchantMaps(layers[race.id], merged, actual, destRoot),
        actual,
        destRoot
      ) && ok;
  });

  const mlaMerged = mergeRoots(layeredRoots(addonRoots), PENCHANT_DIRS);
  const mlaActual = await refereeTree(
    { aiInUse: "Penchant", enemyType: "guardians" },
    mlaMerged,
    PENCHANT_GUARDIANS_ROOT
  );
  ok =
    compareTrees(
      labelOf(MLA),
      expectedMlaTree(
        mlaMerged,
        PENCHANT_GUARDIANS_ROOT,
        layers,
        "ai_penchant"
      ),
      mlaActual
    ) && ok;

  const allMounted = mergeRoots(layeredRoots(allServerRoots), PENCHANT_DIRS);
  const raceMounted = mergeRoots(layeredRoots(raceRoots), PENCHANT_DIRS);
  await inTurn(penchantRaces, async (race) => {
    const { destRoot, actual } = await raceTree(race, allMounted);
    const label = labelOf(race.id);
    ok =
      checkSubtraction(
        label,
        layers,
        race.id,
        actual,
        destRoot,
        "ai_penchant"
      ) && ok;
    ok = checkTemplates(label, actual, destRoot) && ok;
    ok =
      checkDescriptor(
        label,
        [race.ai.penchant],
        raceMounted,
        race.serverMods
      ) && ok;
  });
  const mlaAll = await refereeTree(
    { aiInUse: "Penchant", enemyType: "guardians" },
    allMounted,
    PENCHANT_GUARDIANS_ROOT
  );
  ok =
    checkSubtraction(
      labelOf(MLA),
      layers,
      MLA,
      mlaAll,
      PENCHANT_GUARDIANS_ROOT,
      "ai_penchant"
    ) && ok;
  return checkTemplates(labelOf(MLA), mlaAll, PENCHANT_GUARDIANS_ROOT) && ok;
}

async function main() {
  const candidates = races
    .all()
    .filter((race) => race.ai.titans && modRoots(race.serverMods).length);
  const mountedAddons = races
    .addons()
    .filter((addon) => modRoots(addon.serverMods).length);
  if (!candidates.length) {
    console.error(
      "No race server mod zips found under " +
        path.join(userDataDir(), "download")
    );
    process.exitCode = 1;
    return;
  }
  console.log(
    "Running without capability cells: the unit list is deliberately empty"
  );
  const layers = descriptorLayers("titans");
  const addonRoots = mountedAddons.flatMap((addon) =>
    modRoots(addon.serverMods)
  );

  let ok = true;

  await inTurn(candidates, async (race) => {
    const destRoot = races.aiRoot(race.id, "/pa/ai/");
    const merged = mergeRoots(
      layeredRoots(modRoots(race.serverMods).concat(addonRoots))
    );
    const actual = await refereeTree({ enemyRace: race.id }, merged, destRoot);
    ok =
      compareTrees(
        race.id,
        expectedRaceTree(merged, destRoot, layers, race.id),
        actual
      ) && ok;
  });

  const mlaMerged = mergeRoots(layeredRoots(addonRoots));
  const mlaActual = await refereeTree(
    { enemyType: "guardians" },
    mlaMerged,
    GUARDIANS_ROOT
  );
  ok =
    compareTrees(
      MLA,
      expectedMlaTree(mlaMerged, GUARDIANS_ROOT, layers),
      mlaActual
    ) && ok;

  const raceRoots = candidates
    .flatMap((race) => modRoots(race.serverMods))
    .concat(addonRoots);
  const allServerRoots = raceRoots.concat(modRoots(AI_BUGFIXES));
  warnPriorityTies(allServerRoots);
  const allMounted = mergeRoots(layeredRoots(allServerRoots));
  const raceMounted = mergeRoots(layeredRoots(raceRoots));
  await inTurn(candidates, async (race) => {
    const destRoot = races.aiRoot(race.id, "/pa/ai/");
    const actual = await refereeTree(
      { enemyRace: race.id },
      allMounted,
      destRoot
    );
    ok = checkSubtraction(race.id, layers, race.id, actual, destRoot) && ok;
    ok = checkTemplates(race.id, actual, destRoot) && ok;
  });
  const mlaAll = await refereeTree(
    { enemyType: "guardians" },
    allMounted,
    GUARDIANS_ROOT
  );
  ok = checkSubtraction(MLA, layers, MLA, mlaAll, GUARDIANS_ROOT) && ok;
  ok = checkTemplates(MLA, mlaAll, GUARDIANS_ROOT) && ok;

  for (const race of candidates) {
    ok = checkDescriptor(race.id, [race.ai.titans], raceMounted) && ok;
  }
  ok =
    (await checkPenchant(candidates, addonRoots, raceRoots, allServerRoots)) &&
    ok;
  for (const addon of mountedAddons) {
    const configs = Object.values(addon.layers)
      .map((brains) => brains && brains.titans)
      .filter(Boolean);
    ok = checkDescriptor(addon.id, configs, raceMounted) && ok;
    ok =
      checkUnclaimed(
        addon.id,
        configs,
        mergeRoots(modRoots(addon.serverMods))
      ) && ok;
  }

  if (!ok) {
    process.exitCode = 1;
  }
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
