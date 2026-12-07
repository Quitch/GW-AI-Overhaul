"use strict";

// The roots the two harvests and validate-race-trees.js read `pa/` files
// through: a folder, or a server mod's store zip.
// Each root serves paths relative to its `pa/` folder. See testing.md.

const fs = require("node:fs");
const path = require("node:path");
const util = require("node:util");
const { userDataDir } = require("./pa-install.js");
const { walkFiles } = require("./walk.js");
const { ZipReader } = require("./zip-read.js");

// Community Mods gives a mod with no priority 100.
const DEFAULT_PRIORITY = 100;

// `list(sub)` gives every file under `sub`, as "sub/..." paths; `list("")`
// gives every file.
function folderRoot(dir) {
  return {
    name: dir,
    has: (rel) => fs.existsSync(path.join(dir, rel)),
    read: (rel) => fs.readFileSync(path.join(dir, rel), "utf8"),
    list: (sub) => {
      const subDir = path.join(dir, sub);
      if (!fs.existsSync(subDir)) {
        return [];
      }
      return walkFiles(subDir, () => true).map((file) =>
        path.relative(dir, file).replaceAll("\\", "/")
      );
    },
  };
}

// Buffer.toString keeps a byte order mark, which JSON.parse rejects.
function withoutBom(text) {
  return text.codePointAt(0) === 0xfeff ? text.slice(1) : text;
}

// The raw value, as Community Mods keeps it, with its default for a falsy one.
function zipPriority(zip, file) {
  if (!zip.has("modinfo.json")) {
    return DEFAULT_PRIORITY;
  }
  const text = withoutBom(zip.read("modinfo.json").toString("utf8"));
  try {
    return JSON.parse(text).priority || DEFAULT_PRIORITY;
  } catch (error) {
    throw new Error(
      file + ": cannot read the priority in modinfo.json: " + error.message
    );
  }
}

function zipRoot(file) {
  const zip = new ZipReader(file);
  return {
    name: file,
    priority: zipPriority(zip, file),
    has: (rel) => zip.has("pa/" + rel),
    read: (rel) => zip.read("pa/" + rel).toString("utf8"),
    list: (sub) =>
      zip
        .names()
        .filter((name) => name.startsWith(sub ? "pa/" + sub + "/" : "pa/"))
        .map((name) => name.slice("pa/".length)),
  };
}

// Each mod's store zip under download/, tagged with its identifier. A
// server_mods/ build is never read: it can hold changes the mod has not
// released.
function modRoots(identifiers) {
  const userData = userDataDir();
  const roots = [];
  for (const id of identifiers) {
    const zip = path.join(userData, "download", id + ".zip");
    if (fs.existsSync(zip)) {
      roots.push(Object.assign(zipRoot(zip), { mod: id }));
    }
  }
  return roots;
}

// Community Mods sorts priorities with lodash 3.9.3's baseCompareAscending,
// which for a value it has defaulted is plain > and <: two strings compare as
// text, and a string against a number as numbers.
function comparePriority(a, b) {
  if (a > b) {
    return 1;
  }
  return a < b ? -1 : 0;
}

// Server mods ordered for a merge where the last root wins: Community Mods
// mounts them in ascending priority, and the first mounted wins a shared
// path. Equal priorities keep the order given.
function byMountOrder(roots) {
  return [...roots].sort((a, b) => comparePriority(b.priority, a.priority));
}

function sameCopy(a, b, rel) {
  const left = withoutBom(a.read(rel));
  const right = withoutBom(b.read(rel));
  if (left === right) {
    return true;
  }
  try {
    return util.isDeepStrictEqual(JSON.parse(left), JSON.parse(right));
  } catch {
    return false;
  }
}

// Each path under `sub` whose mods at the lowest priority that ships it hold
// different copies. Equal priorities mount in each player's install order, so
// no one copy wins.
function priorityTies(roots, sub) {
  const byRel = new Map();
  for (const root of roots) {
    for (const rel of root.list(sub)) {
      byRel.set(rel, (byRel.get(rel) || []).concat(root));
    }
  }
  const ties = [];
  for (const [rel, shipping] of byRel) {
    const { priority } = byMountOrder(shipping).at(-1);
    const first = shipping.filter(
      (root) => comparePriority(root.priority, priority) === 0
    );
    if (first.some((root) => !sameCopy(first[0], root, rel))) {
      ties.push({ rel, priority, mods: first.map((root) => root.mod) });
    }
  }
  return ties;
}

module.exports = {
  DEFAULT_PRIORITY,
  byMountOrder,
  folderRoot,
  modRoots,
  priorityTies,
  zipRoot,
};
