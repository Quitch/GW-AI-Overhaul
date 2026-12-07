"use strict";

// The fixture harvest-unit-types.js writes, from root objects as
// mod-roots.js makes them: `stock` reads the base game's roots alone, and the
// top-level `units` and `buildable` read the mods' roots over them. A mod's
// shadow of a stock spec therefore never stands in for the stock spec. The
// stock unit list is the last base-game root's, as pa_ex1's replaces pa's;
// the mods' lists are merged into it. `ties` names the pairs of mods at one
// priority whose copies give a spec under units/ different types, as the
// fixture records them. See testing.md.

const { codeUnitCompare } = require("./loc-keys.js");
const { priorityText, priorityTies, withoutBom } = require("./mod-roots.js");

const FIELDS = ["unit_types", "buildable_types"];
const NO_SPEC = Symbol("no spec");

// "/pa/units/x.json" -> "units/x.json"
const relOf = (specPath) => specPath.replace(/^\/pa\//, "");

// The value the fixture records for `field`, as text that ignores the order
// of unit_types, which carries no meaning.
function recorded(field, value) {
  if (field === "unit_types") {
    return JSON.stringify(
      Array.isArray(value) ? [...value].sort(codeUnitCompare) : []
    );
  }
  return typeof value === "string" && value.length ? value : undefined;
}

// The first value of `field` up the base_spec chain, the last root that has a
// spec winning; NO_SPEC when no spec on the chain is on disk at all. Each
// path read is added to `seen`.
function chainReader(roots) {
  const readJson = (specPath) => {
    const rel = relOf(specPath);
    const root = roots.findLast((candidate) => candidate.has(rel));
    return root ? JSON.parse(withoutBom(root.read(rel))) : undefined;
  };

  return (specPath, field, seen = new Set()) => {
    let current = specPath;
    let found = false;
    while (current && !seen.has(current)) {
      seen.add(current);
      const spec = readJson(current);
      if (!spec) {
        return found ? undefined : NO_SPEC;
      }
      found = true;
      if (spec[field] !== undefined) {
        return spec[field];
      }
      current = spec.base_spec;
    }
    return undefined;
  };
}

function view(roots, listRoots) {
  const chainValue = chainReader(roots);

  const listed = new Set();
  for (const root of listRoots) {
    if (root.has("units/unit_list.json")) {
      for (const unit of JSON.parse(root.read("units/unit_list.json")).units) {
        listed.add(unit);
      }
    }
  }

  const units = {};
  const buildable = {};
  let missing = 0;
  for (const unit of [...listed].sort(codeUnitCompare)) {
    const types = chainValue(unit, "unit_types");
    if (types === NO_SPEC) {
      missing++;
      continue;
    }
    units[unit] = Array.isArray(types) ? types : [];
    const expression = chainValue(unit, "buildable_types");
    if (typeof expression === "string" && expression.length) {
      buildable[unit] = expression;
    }
  }
  return { units, buildable, missing };
}

// Each stock unit whose unit_types or buildable_types the mods change.
function shadowsOf(stock, modded) {
  const shadows = [];
  for (const unit of Object.keys(stock.units)) {
    for (const [field, key] of [
      ["unit_types", "units"],
      ["buildable_types", "buildable"],
    ]) {
      if (
        recorded(field, stock[key][unit]) !== recorded(field, modded[key][unit])
      ) {
        shadows.push({ unit, field });
      }
    }
  }
  return shadows;
}

// The fields that the two copies give different values, up the base_spec
// chain, and the paths each field's chains read. Undefined where a copy is not
// a JSON object or a chain cannot be followed: the harvest reads only the copy
// that wins, so a losing copy must not stop it.
function compareCopies(chainValue, root, otherRoot, rel) {
  try {
    const copies = [root, otherRoot].map((each) =>
      JSON.parse(withoutBom(each.read(rel)))
    );
    if (copies.some((spec) => spec === null || typeof spec !== "object")) {
      return undefined;
    }
    const fields = [];
    const read = {};
    for (const field of FIELDS) {
      const seen = copies.map(() => new Set());
      const [first, second] = copies.map((spec, index) =>
        recorded(
          field,
          spec[field] === undefined
            ? chainValue(spec.base_spec, field, seen[index])
            : spec[field]
        )
      );
      if (first !== second) {
        fields.push(field);
      }
      read[field] = [...new Set(seen.flatMap((paths) => [...paths]))].map(
        relOf
      );
    }
    return { fields, read };
  } catch {
    return undefined;
  }
}

// Marks `field` on a pair whose copies agree on it, when its chain for it
// reads a path that a pair differs on or is marked on.
function markField(entry, field, differing) {
  if (entry.fields.includes(field) || entry.via[field]) {
    return false;
  }
  const through = entry.read[field].filter((rel) => differing[field].has(rel));
  if (!through.length) {
    return false;
  }
  entry.via[field] = through;
  differing[field].add(entry.tie.rel);
  return true;
}

function markVia(checked) {
  const differing = {};
  for (const field of FIELDS) {
    differing[field] = new Set(
      checked
        .filter((entry) => entry.fields.includes(field))
        .map((entry) => entry.tie.rel)
    );
  }
  let marked = true;
  while (marked) {
    marked = false;
    for (const entry of checked) {
      for (const field of FIELDS) {
        marked = markField(entry, field, differing) || marked;
      }
    }
  }
  for (const entry of checked) {
    for (const field of Object.keys(entry.via)) {
      entry.via[field] = entry.read[field].filter((rel) =>
        differing[field].has(rel)
      );
    }
  }
}

// Each priorityTies pair under units/ that gives the spec there different
// `fields` over `roots`, or that markVia marks: `via` gives, per field, the
// paths on its chain that a pair differs on or is marked on.
function typeTies(roots, modRoots) {
  const chainValue = chainReader(roots);
  const rootOf = new Map(modRoots.map((root) => [root.mod, root]));
  const checked = [];
  for (const tie of priorityTies(modRoots, "units")) {
    const [root, otherRoot] = tie.mods.map((mod) => rootOf.get(mod));
    const compared = compareCopies(chainValue, root, otherRoot, tie.rel);
    if (compared) {
      checked.push(Object.assign({ tie, via: {} }, compared));
    }
  }
  markVia(checked);
  return checked
    .filter((entry) => entry.fields.length || Object.keys(entry.via).length)
    .map(({ tie, fields, via }) =>
      Object.assign(Object.keys(via).length ? { fields, via } : { fields }, tie)
    );
}

function tieText(tie) {
  const sources = new Map();
  for (const field of FIELDS) {
    if (tie.via && tie.via[field]) {
      const source = tie.via[field].join(" and ");
      sources.set(source, (sources.get(source) || []).concat(field));
    }
  }
  return (
    tie.rel +
    " differs between " +
    tie.mods.join(" and ") +
    " at " +
    priorityText(tie.priorities) +
    (tie.fields.length ? " in its " + tie.fields.join(" and ") : "") +
    [...sources]
      .map(
        ([source, fields]) =>
          ", and its " + fields.join(" and ") + " come from " + source
      )
      .join("") +
    ": each player's install order picks the copy"
  );
}

function harvestUnitTypes(stockRoots, modRoots) {
  const stockList = stockRoots
    .filter((root) => root.has("units/unit_list.json"))
    .slice(-1);
  const stock = view(stockRoots, stockList);
  const moddedRoots = stockRoots.concat(modRoots);
  const modded = view(moddedRoots, stockList.concat(modRoots));
  return {
    fixture: {
      units: modded.units,
      buildable: modded.buildable,
      stock: { units: stock.units, buildable: stock.buildable },
    },
    shadows: shadowsOf(stock, modded),
    missing: { stock: stock.missing, units: modded.missing },
    ties: typeTies(moddedRoots, modRoots),
  };
}

module.exports = { harvestUnitTypes, tieText };
