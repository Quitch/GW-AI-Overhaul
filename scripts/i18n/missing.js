"use strict";

// Per shipped locale, the catalog keys the game's own tables do not translate.
// Local-only: reads the PA install (--pa, else PA_MEDIA, else the default).
// Prints counts; --out writes work lists to
// scripts/i18n/out/missing.<L>.<n>.json in --chunk sized pieces, replacing the
// locale's earlier ones; --all writes every key instead, with PA's current
// text as `existing`, for reviewing shipped translations; --report lists
// entries in GWO's own files that override a PA entry, and exits 1 for any not
// in DELIBERATE_OVERRIDES. See docs/translations.md.

const fs = require("node:fs");
const path = require("node:path");

const {
  CATALOG_LOCALE,
  SHIPPED_LOCALES,
  TRANSLATIONS_DIR,
} = require("../lib/loc-keys.js");
const { paMedia, readLocale } = require("../lib/pa-locales.js");

const OUT_DIR = path.join(__dirname, "out");
const DEFAULT_CHUNK = 100;

// Per locale, each key GWO overrides on purpose, with the PA text it replaces.
// Once PA's text changes, the report fails until someone reviews the entry.
const DELIBERATE_OVERRIDES = {
  // PA gives Raider the same text.
  "zh-CN": { Rush: "突袭" },
};

function readJson(file) {
  return JSON.parse(fs.readFileSync(file, "utf8"));
}

function catalog() {
  const file = path.join(TRANSLATIONS_DIR, CATALOG_LOCALE + ".json");
  if (!fs.existsSync(file)) {
    throw new Error("no catalog; run npm run i18n:catalog first");
  }
  return readJson(file);
}

function shippedFile(locale) {
  const file = path.join(TRANSLATIONS_DIR, locale + ".json");
  return fs.existsSync(file) ? readJson(file) : null;
}

function option(argv, name, fallback) {
  const at = argv.indexOf(name);
  return at >= 0 && argv[at + 1] ? argv[at + 1] : fallback;
}

// --all is a kind of --out: its work lists hold every key, not only the
// missing ones.
function parseArgs(argv) {
  const all = argv.includes("--all");
  const given = option(argv, "--chunk", String(DEFAULT_CHUNK));
  const chunk = Number(given);
  if (!Number.isInteger(chunk) || chunk < 1) {
    throw new Error("--chunk takes a whole number above 0, not " + given);
  }
  return {
    out: all || argv.includes("--out"),
    all: all,
    report: argv.includes("--report"),
    chunk: chunk,
  };
}

// The locale's work lists from an earlier run are removed first, so a stale
// chunk cannot reach i18n:merge.
function writeChunks(dir, locale, entries, chunk) {
  fs.mkdirSync(dir, { recursive: true });
  const prefix = "missing." + locale + ".";
  for (const name of fs.readdirSync(dir)) {
    if (
      name.startsWith(prefix) &&
      /^\d+\.json$/.test(name.slice(prefix.length))
    ) {
      fs.rmSync(path.join(dir, name));
    }
  }
  const keys = Object.keys(entries);
  let written = 0;
  for (let i = 0; i < keys.length; i += chunk) {
    const piece = {};
    for (const key of keys.slice(i, i + chunk)) {
      piece[key] = entries[key];
    }
    const file = path.join(dir, prefix + (i / chunk + 1) + ".json");
    fs.writeFileSync(file, JSON.stringify(piece, null, 2) + "\n");
    written += 1;
  }
  return written;
}

function main(argv) {
  const { out, all, report, chunk } = parseArgs(argv);
  const install = paMedia(argv);
  const cat = catalog();
  const keys = Object.keys(cat);
  const locales = SHIPPED_LOCALES.filter((l) => l !== CATALOG_LOCALE);

  console.log(
    "i18n:missing: " + keys.length + " catalog keys against " + install.locales
  );

  for (const locale of locales) {
    const pa = readLocale(install.locales, locale);
    const missing = keys.filter((key) => !Object.hasOwn(pa, key));
    const line =
      "  " +
      locale.padEnd(6) +
      String(missing.length).padStart(5) +
      " missing of " +
      keys.length;

    if (report) {
      reportOverrides(locale, line, pa);
    } else if (!out) {
      console.log(line);
    } else {
      writeWorkList(locale, line, pa, all ? keys : missing, {
        cat: cat,
        all: all,
        chunk: chunk,
      });
    }
  }
}

function splitOverrides(shipped, pa, deliberate) {
  const split = { deliberate: [], unexpected: [] };
  for (const key of Object.keys(shipped)) {
    if (!Object.hasOwn(pa, key)) {
      continue;
    }
    const text = pa[key].message;
    const known =
      Object.hasOwn(deliberate, key) &&
      deliberate[key] === text &&
      shipped[key].message !== text;
    split[known ? "deliberate" : "unexpected"].push(key);
  }
  return split;
}

// --report: GWO's own entries that shadow one PA already ships.
function reportOverrides(locale, line, pa) {
  const shipped = shippedFile(locale) || {};
  const { deliberate, unexpected } = splitOverrides(
    shipped,
    pa,
    DELIBERATE_OVERRIDES[locale] || {}
  );
  console.log(
    line +
      ", " +
      unexpected.length +
      " overrides in GWO's file" +
      (deliberate.length
        ? ", and deliberate: " +
          deliberate.map((k) => JSON.stringify(k)).join(", ")
        : "")
  );
  if (unexpected.length) {
    process.exitCode = 1;
  }
  for (const key of unexpected) {
    console.log(
      "    " +
        JSON.stringify(key) +
        "\n      PA  (" +
        pa[key].file +
        "): " +
        pa[key].message +
        "\n      GWO: " +
        shipped[key].message
    );
  }
}

// --out: the work list for `keys`, chunked; --all carries PA's current text.
function writeWorkList(locale, line, pa, keys, options) {
  const entries = {};
  for (const key of keys) {
    entries[key] = { message: "", description: options.cat[key].description };
    if (options.all && Object.hasOwn(pa, key)) {
      entries[key].existing = pa[key].message;
    }
  }
  const files = writeChunks(OUT_DIR, locale, entries, options.chunk);
  console.log(
    line +
      (options.all ? ", all " + keys.length + " keys" : "") +
      " -> " +
      files +
      " file" +
      (files === 1 ? "" : "s")
  );
}

if (require.main === module) {
  try {
    main(process.argv.slice(2));
  } catch (e) {
    console.error("i18n:missing: " + e.message);
    process.exitCode = 1;
  }
}

module.exports = { parseArgs, splitOverrides, writeChunks };
