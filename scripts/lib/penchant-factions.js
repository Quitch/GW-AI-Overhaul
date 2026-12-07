"use strict";

// The Penchant brain's copy of Penchant AI's (AI-Personalities') files for a
// race: the gated copies of the race's own build files and the race's twins,
// at the paths the race descriptor's `ai.penchant` sources claim under
// /pa/ai_penchant/. Only Penchant brains read a Penchant race tree, so the
// `PenchantAI` gates come out: an entry gated off gives way to the twin gated
// on that builds the same unit with the same builders, under the entry's own
// name, and is dropped where there is no twin. See races.md, "Race trees".

const { codeUnitCompare } = require("./loc-keys.js");

const PENCHANT_ROOT = "/pa/ai_penchant/";

function isPenchantAiTest(test) {
  return (
    test.test_type === "HasPersonalityTag" && test.string0 === "PenchantAI"
  );
}

// true or false for an entry every group of which tests PenchantAI that way,
// undefined for an ungated one. A partial or mixed gate is not Penchant AI's
// shape, so it stops the sync.
function gateOf(entry) {
  const groups = entry.build_conditions || [];
  const values = groups.map((group) => {
    const tests = group.filter(isPenchantAiTest);
    if (tests.length > 1) {
      throw new Error('"' + entry.name + '" tests PenchantAI twice in a group');
    }
    return tests.length ? tests[0].boolean : undefined;
  });
  const gated = values.filter((value) => value !== undefined);
  if (!gated.length) {
    return undefined;
  }
  if (gated.length !== groups.length || new Set(gated).size !== 1) {
    throw new Error('"' + entry.name + '" is not gated alike in every group');
  }
  return gated[0];
}

function sameBuild(a, b) {
  return (
    a.to_build === b.to_build &&
    JSON.stringify(a.builders) === JSON.stringify(b.builders)
  );
}

function ungated(twin, name) {
  const entry = structuredClone(twin);
  entry.name = name;
  entry.build_conditions = entry.build_conditions.map((group) =>
    group.filter((test) => !isPenchantAiTest(test))
  );
  return entry;
}

// Every entry gated on, in rel order: the twins entries gated off give way to.
function collectTwins(files, rels) {
  const twins = [];
  for (const rel of rels) {
    for (const entry of files[rel].build_list || []) {
      if (gateOf(entry) === true) {
        twins.push({ rel, entry, used: false });
      }
    }
  }
  return twins;
}

// An entry gated on goes; one gated off takes its unused twin's place, or goes
// with no twin; an ungated one stays.
function ungatedList(buildList, twins) {
  const list = [];
  for (const entry of buildList) {
    const gate = gateOf(entry);
    if (gate === undefined) {
      list.push(entry);
    } else if (gate === false) {
      const twin = twins.find(
        (candidate) => !candidate.used && sameBuild(candidate.entry, entry)
      );
      if (twin) {
        twin.used = true;
        list.push(ungated(twin.entry, entry.name));
      }
    }
  }
  return list;
}

function onlyTwins(buildList) {
  return (
    buildList.length > 0 && buildList.every((entry) => gateOf(entry) === true)
  );
}

// files: { rel: json } under pa/ai/, as AI-Personalities ships them. Returns
// the same shape for pa/ai_penchant/, in rel order.
function transform(files) {
  const rels = Object.keys(files).sort(codeUnitCompare);
  const twins = collectTwins(files, rels);

  const out = {};
  for (const rel of rels) {
    const json = files[rel];
    if (!Array.isArray(json.build_list)) {
      out[rel] = json;
    } else if (!onlyTwins(json.build_list)) {
      out[rel] = Object.assign({}, json, {
        build_list: ungatedList(json.build_list, twins),
      });
    }
  }

  const unused = twins.filter((twin) => !twin.used);
  if (unused.length) {
    throw new Error(
      "no entry gated off for " +
        unused
          .map((twin) => '"' + twin.entry.name + '" (' + twin.rel + ")")
          .join(", ")
    );
  }
  return out;
}

// Whether the race's `ai.penchant` sources claim pa/ai_penchant/<rel>.
function claims(sources, rel) {
  const filePath = PENCHANT_ROOT + rel;
  return sources.some(
    (source) =>
      filePath.startsWith(source.dir) &&
      filePath.slice(source.dir.length).startsWith(source.match || "")
  );
}

module.exports = { PENCHANT_ROOT, gateOf, transform, claims };
