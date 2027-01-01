"use strict";

// Guards the CEF (Chromium 150) CSS profile in stylelint.config.mjs. Each reject
// case is CSS that Chromium 150 drops without a warning, verified with
// CSS.supports() in PA's CEF. See constraints.md.

const { describe, it } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
// stylelint 17 is ESM-only; Node's require(ESM) interop is what lets a
// CommonJS test load it. See its "exports" field and .nvmrc.
const stylelint = require("stylelint");
const { REPO_ROOT } = require("../scripts/lib/amd-loader.js");

const CONFIG_FILE = path.join(REPO_ROOT, "stylelint.config.mjs");
const FIXTURE = path.join(
  REPO_ROOT,
  "ui/mods/com.pa.quitch.gwaioverhaul/__fixture__.css"
);

// Fixtures must be Prettier-shaped - one declaration per line, trailing newline
// - or they trip declaration-block-single-line-max-declarations and report a
// rule the case was not about.
async function rulesFired(code) {
  const { results } = await stylelint.lint({
    code,
    codeFilename: FIXTURE,
    configFile: CONFIG_FILE,
  });
  const [result] = results;
  assert.deepEqual(
    result.invalidOptionWarnings,
    [],
    "stylelint.config.mjs has invalid options"
  );
  assert.deepEqual(result.parseErrors, []);
  return [...new Set(result.warnings.map((warning) => warning.rule))].sort();
}

async function rejects(code, rule) {
  const fired = await rulesFired(code);
  assert.ok(
    fired.includes(rule),
    `expected ${rule} to reject:\n${code}\ngot: ${fired.join(", ") || "nothing"}`
  );
}

async function accepts(code) {
  assert.deepEqual(await rulesFired(code), [], `expected to pass:\n${code}`);
}

function rule(selector, declarations) {
  return `${selector} {\n${declarations.map((d) => `  ${d};\n`).join("")}}\n`;
}

describe("stylelint config resolution", () => {
  it("resolves ui/ CSS to the .mjs file, with nothing outranking it", async () => {
    // cosmiconfig ranks twenty names above stylelint.config.mjs and searches
    // upward from each file, so any of them, here or under ui/, would silently
    // shadow the whole profile while every other test here still passed.
    assert.deepStrictEqual(
      await stylelint.resolveConfig(FIXTURE),
      await stylelint.resolveConfig(FIXTURE, { configFile: CONFIG_FILE }),
      "stylelint resolves a config other than stylelint.config.mjs for ui/ CSS"
    );
  });

  it("checks against Chromium 150", () => {
    const queries = fs
      .readFileSync(path.join(REPO_ROOT, ".browserslistrc"), "utf8")
      .split(/\r?\n/)
      .filter((line) => line.trim() && !line.startsWith("#"));
    assert.deepEqual(queries, ["chrome 150"]);
  });
});

describe("CSS Chromium 150 drops", () => {
  it("rejects at-rules that never shipped", async () => {
    await rejects(
      "@custom-media --narrow (max-width: 30em);\n",
      "at-rule-disallowed-list"
    );
    await rejects(
      "@viewport {\n  width: device-width;\n}\n",
      "at-rule-disallowed-list"
    );
  });

  it("rejects properties with no working spelling", async () => {
    await rejects(rule("a", ["line-clamp: 2"]), "property-disallowed-list");
    await rejects(
      rule("a", ["-webkit-backdrop-filter: blur(1px)"]),
      "property-disallowed-list"
    );
    await rejects(
      rule("a", ["-webkit-hyphens: auto"]),
      "property-disallowed-list"
    );
    await rejects(
      rule("a", ["-webkit-mask-type: alpha"]),
      "property-disallowed-list"
    );
    await rejects(
      rule("a", ["-webkit-overflow-scrolling: touch"]),
      "property-disallowed-list"
    );
    await rejects(
      rule("a", ["-webkit-text-decoration-color: red"]),
      "property-disallowed-list"
    );
  });

  it("rejects functions and selectors that never shipped", async () => {
    await rejects(
      rule("a", ["padding-top: constant(safe-area-inset-top)"]),
      "function-disallowed-list"
    );
    await rejects(
      rule("a", [
        'background-image: cross-fade(url("a.png") 50%, url("b.png"))',
      ]),
      "function-disallowed-list"
    );
    await rejects(
      rule("a:matches(.x)", ["color: #fff"]),
      "selector-pseudo-class-disallowed-list"
    );
  });

  it("rejects position: -webkit-sticky", async () => {
    await rejects(
      rule("a", ["position: -webkit-sticky"]),
      "declaration-property-value-disallowed-list"
    );
  });
});

describe("CSS Chromium 150 has", () => {
  it("accepts what Chrome 40 lacked", async () => {
    await accepts(rule(":root", ["--brand: #fff"]));
    await accepts(rule("a", ["color: var(--brand)"]));
    await accepts("@keyframes gwo-spin {\n  from {\n    opacity: 0;\n  }\n}\n");
    await accepts(rule("a", ["animation: gwo-spin 1s linear"]));
    await accepts(rule("a", ["display: grid", "gap: 4px"]));
    await accepts(rule("a", ["filter: blur(2px)", "user-select: none"]));
    await accepts(rule("a", ["position: sticky", "inset: 0"]));
    await accepts(
      rule("a", ["display: flex", "justify-content: space-evenly"])
    );
    await accepts(rule("a:is(.x, .y)", ["color: #fff"]));
    await accepts(rule("a:has(> .x)", ["color: #fff"]));
  });

  it("accepts the notations the shipped CSS uses", async () => {
    await accepts(rule("a", ["color: rgba(0, 179, 255, 0.5)"]));
    await accepts(rule("a", ['-webkit-mask-image: url("x.png")']));
    await accepts(rule("a", ["-webkit-filter: blur(2px)"]));
    await accepts(rule("a", ["overflow-x: hidden", "overflow-y: auto"]));
    await accepts(
      rule("a", [
        "position: absolute",
        "top: 0",
        "right: 0",
        "bottom: 0",
        "left: 0",
      ])
    );
  });

  it("leaves a legacy gradient's prefix for a person to remove", async () => {
    // Unprefixed, 0deg would point up rather than right.
    const code = rule("a", [
      "background: -webkit-linear-gradient(0deg, red, blue)",
    ]);
    const { code: fixed } = await stylelint.lint({
      code,
      codeFilename: FIXTURE,
      configFile: CONFIG_FILE,
      fix: true,
    });
    assert.equal(fixed, code);
    await rejects(code, "value-no-vendor-prefix");
  });
});
