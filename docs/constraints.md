# Runtime constraints

PA renders its UI with CEF, which embeds **Chromium 150**. Shipped code must
run there, unbundled and untranspiled. This page is the answer to "may I use
X?".

The scope is `ui/**` only. `scripts/**` and `test/**` are Node-only tooling and
are exempt. `eslint.config.mjs` has a separate override block for them.

The same `ui/**` scope carries the `eslint-plugin-lodash` `v3` rules, because `_`
is a PA runtime global the Node tooling does not have. Every non-`prefer-*` rule is
on. Every `prefer-*` rule is off, as a style preference over a native equivalent.
ESLint is held at 9.x because the plugin calls `context.getSourceCode`, which
ESLint 10 removed, and `eslint-plugin-es-x` is held at 9.x for the same reason
(its 10.x needs ESLint >= 10.6).

## ES2026, and nothing later

`eslint.config.mjs` applies `eslint-plugin-es-x`'s `no-new-in-esnext` and
`no-new-in-esnext-intl-api` rules to `ui/**`. They ban what came after ES2026,
the newest edition that Chromium 150 runs in full. In es-x 9.x they miss
`Iterator.prototype.chunks`, `includes`, `join` and `windows`, which Chromium 150
lacks, so `no-nonstandard-iterator-prototype-properties` bans those. es-x cannot
tell the type of a function parameter, so a call on one passes lint. es-x has no
`restrict-to-es2026` preset. es-x 9.x also still files the ES2026 additions
under esnext, so the config turns those rules off again one at a time.

The level was measured in a running PA (CEF, build 124755): a sample of ES2015
to ES2021 features, and every ES2022 to ES2026 feature and Intl addition that
es-x has a rule for. All of them work. Chromium 150 also has some ESNext
features (`using` and `DisposableStack`, `Atomics.pause`, and `Temporal`), but
not `Iterator.zip`. ESNext stays banned until an ES edition includes it.

`ecmaVersion` is 2026, so syntax newer than ES2026 fails to parse even where
es-x has no rule for it.

`ui/main/shared/js/helpers.js` installs one-argument `String.prototype.startsWith`
and `endsWith` polyfills only where the built-ins are missing. Chromium 150 has
them, so the built-ins apply.

A parse error disables the **whole script**, not just the offending line.

## Top-level declarations

Every script in a scene shares one global scope with stock code and every other
mod. A top-level `let`, `const` or `class` whose name another script also
declares is a SyntaxError, and the script that declares it second does not run
at all. `no-restricted-syntax` fails any top-level `let`, `const` or `class` in
`ui/**`. GWO declares nothing at file top level anyway (see "Function scoping,
and Sonar S7721" below).

Scene scripts also run in sloppy mode, where a function declared inside a block
replaces the enclosing function's variable of the same name once the block runs.
ESLint parses the scripts as strict, where the block keeps its own function, so
it cannot see the difference. `es-x/no-block-scoped-functions` stays on: declare
the function at the top of its function, or assign a function expression to a
`var`.

## Available libraries

The globals in every scene are **lodash** (`_`), **jQuery** (`$`), **Knockout**
(`ko`), and **`Math.seedrandom`**, all from stock's `ui/boot.json`. **createjs**
(EaselJS) is not among them: only `gw_play.html` loads it.
`ui/main/shared/js/thirdparty` holds what else the engine ships.

`Math.seedrandom` exists in the game but **not** in Node, so nothing on a
testable path can use it. That is why `shared/gwo_rng.js` exists and carries its
own PRNG. See [`galaxy.md`](galaxy.md), "Why a bespoke PRNG".

Lodash is the workaround for most missing builtins. GWO relies on two of its
behaviours deliberately:

- `_.sortBy` is **stable**. That is what keeps non-host clients in their existing
  order during colour allocation.
- The bounds of `_.random` are **both inclusive**, so `_.random(100)` has 101
  outcomes. A chance of N would fire at (N+1)/101. So a 0% setting still landed
  roughly one roll in a hundred, until the code accounted for that.
  `gwoRng.int` matches this.

Lodash also captures `nativeRandom = Math.random` at load. So reseeding
`Math.random` cannot make `_.sample`/`_.shuffle`/`_.random` deterministic. War
generation draws from `shared/gwo_rng.js` instead.

jQuery 2.x has a trap that has bitten this repo three times. **It does not
convert a `throw` inside a deferred callback into a rejection.** A `TypeError`
there escapes `.fail()` entirely. There is no retry, and the caller hangs.
Callbacks that can fail must `reject` explicitly rather than throw or fall
through. Where a chain of steps needs a fail handler that runs for any of them,
`shared/gwo_promise.js`'s `steps` wraps each step so a synchronous throw rejects
the chain; `GWReferee.hire` is built on it.

Also, `$.when()` and `deferred.then` identify a promise by a `promise`
**method**. An engine promise (what every `api.*` call returns) has no such
method, and a native promise has none either. So jQuery reads both as plain
values and never waits for either one, with no error and no log line.
`shared/gwo_promise.js` adapts one into a jQuery promise.
`scripts/lib/fake-jquery.js` applies the same test, so a shipped file that skips
the adapter fails a test rather than skipping the wait in a war. An audit on
2026-08-31 found that every other `$.when` in the mod is handed a jQuery promise
or a plain value.

An engine promise has a trap of its own. PA's `coherent.js` settles the promise
that `.then` returns only through a handler, so when the call fails, a `.then`
given no error callback leaves it pending for good, with no error.
`api.file.list` fails this way for a path it cannot list. Give an engine call's
`.then` an error callback, or adopt the call into a native promise first, as the
AI tree cache does.

`requireGW` is configured `waitSeconds: 0`, so a module that never arrives never
errors either. The callback simply never fires. A tally that counts callbacks
must count failures too. Otherwise the promise it gates is never settled at all.
An errback can also run a second time for the same failed module, when a later
require reports the failure again, so a tally counts each module once
(`_.once`).

A `requireGW` callback runs **after** `ko.applyBindings`. A scene script runs
before it, so markup the script injects is bound, but a model property that a
callback creates does not exist yet when the bindings first evaluate. An eager
binding (`visible`, `text`, `if`) that reads one throws "Unable to process
binding … undefined is not a function", and an enclosing `foreach` stops after
its first item. Create the property at scene-script time, or read it only from a
binding that evaluates later: PA's `tooltip` binding reads its value on hover.

## Where a defensive check belongs

A guard marks a **trust boundary**. Its presence should tell a reader that the
data came from somewhere GWO does not control. A guard anywhere else costs that
signal and buys nothing. A check on a value that GWO itself built moments
earlier cannot prevent a crisis. It can only hide a crisis that already
happened. That turns a stack trace into a war that silently plays wrong.

Guard when the data is:

- **Third-party**: a card object and its methods, `addMods`/`addAIMods`
  descriptors, `model.gwo*` entries, a registered loadout bank, a system
  template. The validators cover shipped cards only ([`tech-cards.md`](tech-cards.md)).
- **Remote**: an operator payload from another peer ([`coop.md`](coop.md)).
- **Persisted**: an older GWO's save, or user-writable `localStorage`. Name the
  version the field appeared in, as `shared/decks.js`'s `cardsFor` does.
- **Scene- or mod-conditional**: a symbol genuinely absent from a scene the
  module also loads into, or a base path another mod may own.
- **Optional by contract**: `rng` on `deal()`, `keep`/`discard`.

Do not guard a hard invariant. Do not re-check what a named gate upstream
already validated. Do not write a half-guard. `card.deal && card.deal(…)`
followed by an unguarded read of the result is worse than neither, because it
advertises a safety it does not provide.

`gw_play/gwo_panel.js` is the calibration. It walks
`model.game() → galaxy() → stars()[origin()].system()` unguarded, and checks
`_.isPlainObject(originSystem.gwaio)`. It trusts the base game's loaded war and
checks the field that an old save may lack.

Two shapes satisfy this rather than scattering checks. The first is a **named
pre-flight gate** that refuses the whole operation with a diagnostic
(`gw_play/per_player_tech.js`). The second is a **per-item `try`/`catch`**, so
one bad entry in a batch is skipped rather than aborting the rest
(`gw_play/specs.js`).

That second shape is not optional where third-party code is _called_ rather
than read, because of the jQuery trap above. Every such call site in this mod
sits inside a deferred or `requireGW` callback, past the scene-entry `try`.
There, a throw is not an error but a permanent hang.

## Function scoping, and Sonar S7721

Keep module-private helpers **inside** the `define(...)` factory, and keep a scene
script **inside** one IIFE.

In PA's RequireJS runtime, a file-top-level declaration becomes a `window`
global. Hoisting to the "outer scope" that Sonar's `javascript:S7721` wants
therefore leaks a global for no gain. The factory runs once anyway. S7721 is
accepted and scoped out of `ui/**` in `sonar-project.properties`. It stays
active for `scripts/**` and `test/**`.

The scene scripts that `modinfo.json` lists have no `define(...)` to hide
inside. So each is one `(function () { ... })();` that holds its `try`/`catch`
and any scene-specific early return. Each declares nothing at file top level.
Sharing between scene scripts goes through `model.gwo*`, never `window`.

When a base-game-shadowed module needs its logic tested, extract that logic into
a measured sibling module. Do not hoist helpers to file top level. See
[`shadowing.md`](shadowing.md).

Two Sonar rules look as if the same reasoning covers them, and it does not.
Both are fixed, not accepted:

- `javascript:S2004` (functions nested too deeply). Name the callback one or two
  levels up, still inside the `define(...)` factory or the scene IIFE. That
  flattens the nesting and leaks nothing. Only a verbatim copy of stock code
  keeps the finding.
- `javascript:S8786` (a regular expression that can backtrack super-linearly).
  Anchor the overlapping quantifier, as in `\s+(\S.*)$`, `\b(\w+)`, or
  `[^<>]*`.

## CSS

An unsupported CSS declaration is not a parse error. The engine **silently
drops** it. There is no console message and no failed rule. The page just
renders wrong.

`stylelint.config.mjs` works through two nets:

- **`.browserslistrc` + `stylelint-no-unsupported-browser-features`** checks
  every declaration against caniuse for `chrome 150`.
- **Hand-written lists** ban what Chromium 150 drops and caniuse does not
  track: at-rules, properties, functions and selectors that never shipped in
  Blink, and `position: -webkit-sticky`. Each entry was checked in PA's CEF on
  build 124755, with `CSS.supports()` or, for an at-rule, by parsing a style
  sheet.

The shipped CSS was written for Chrome 40. It uses `-webkit-` prefixes, legacy
colour notation and longhands where Chromium 150 has the modern form. The config
relaxes the `stylelint-config-standard` rules that would rewrite it
(`alpha-value-notation`, `color-function-notation`,
`color-function-alias-notation`, `property-no-vendor-prefix` and
`declaration-block-no-redundant-longhand-properties`), so `format:css` leaves
the shipped CSS as it is. `value-no-vendor-prefix` runs without `--fix`: the fix
unprefixes `-webkit-linear-gradient(0deg, …)` without converting the angle,
which turns the gradient. `test/stylelint_config.test.js` pins the lists and the
relaxations.

### Where this repo diverges from stock deliberately

The repo uses the `::first-letter` double-colon (stock writes `:before`). It
uses `selector-class-pattern` lower-case-only (stock has camelCase classes and
ids). It uses `function-url-quotes: "always"` (stock is split three ways). Stock
is not linted, so a stock violation of a rule is not a reason to loosen the
rule.

CSS load order is also not what it looks like. Mod CSS is injected at runtime
via `head.appendChild` in `loadCSS`, when the scene loads its mods (in
`gw_start`, from a delayed `ko.computed`). So it loads **after** the scene's own
static `<link>` stylesheets, not before.
Overrides should out-specify rather than rely on source order.

## Localisation

Base-game files that carry `!LOC:` strings open with a `// !LOCNS:<namespace>`
directive on line 1. **GWO deliberately does not carry it**, including in
shadowed copies of files that have it upstream.

It is a build-time directive, not a runtime one. Nothing in the shipped game
parses it. Every occurrence in the base install is the directive itself, and
`localization.js` has no namespace handling. The directive tells Uber's
string-extraction tooling which translation file (`galactic_war.json`,
`leaderboard.json`, …) a file's strings belong in. GWO's strings never go
through that tooling, so the directive would do nothing here. At runtime,
`loc()` resolves against the merged tables regardless.

Do not restore it in a shadowed file "to match stock". It has no effect and no
consumer in this repo.

`loc()` lookups are **case sensitive**, and the shipped translation tables are
inconsistent about casing. `PLAYER` has entries in 20 locales where `Player` has 14,
and `LOCKED` in 18 where `Locked` has 14. That is why several UI strings
are requested in a shouty casing and then down-cased in CSS rather than written
naturally. `locTree` only rewrites an element's `innerHTML`, so attributes (and
therefore CSS classes) survive translation. That is what makes the trick work.

Three rules follow from that, and GWO's HTML applies each:

- **A trailing colon sits outside the `<loc>`.** Keys are character-sensitive
  too. The game ships entries for the bare label (`ECONOMY`) but none for the
  label plus colon (`ECONOMY:`). So `gw_start/ai_settings.html` writes
  `<loc>ECONOMY</loc>:`.
- **Where the entry's casing differs from what the panel displays**, the `<loc>`
  spells the label the way the entry does and carries `.gwo-uppercase`.
  `gw_start/gwo_start.css` restores the display casing after translation.
- **`Mod:` in the war panel is deliberately left untranslatable.** It is one
  `<loc>Mod:</loc>` with no entry, rather than `<loc>Mod</loc>:`, which would
  resolve. The only `Mod` the game ships is the server browser's column. It
  means something else there ("Modifizieren" in de, and 模型, "model", in
  zh-CN). Six more locales leave it as the English "Mod" anyway. Adopting it
  would mislead more players than it would help (`gw_play/gwo_panel.html`).

### Where GWO's translations come from

GWO ships `translations/<lang>.json` in its own namespace and hands them to the
**Mod Translations** mod, which adds them to the store `loc()` reads. How they are
loaded, and the tooling that builds them: [`translations.md`](translations.md).

## HTML

HTML lives in its own file, never inline in JS.

Knockout virtual bindings look like comments but are **executable markup**:

```html
<!-- ko foreach: items -->
<!-- /ko -->
```

They are not comments. Never remove them as comments.
