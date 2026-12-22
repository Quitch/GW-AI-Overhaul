# Testing and validation

There is no way to run PA in CI. Everything here therefore works by loading the
mod's shipped AMD modules under plain Node and asserting against them.

```bash
npm test                  # node --test, everything under test/
npm run test:coverage     # same, plus lcov for the Sonar job
npm run validate          # every validate:* check in sequence
npm run verify            # exactly what CI runs
```

Run one file with `node --test test/specs.test.js`. Run one test with
`--test-name-pattern="<pattern>"`.

## The AMD harness

`scripts/lib/amd-loader.js` loads shipped modules by stubbing `define()` and a
handful of engine globals.

The whole loader rests on one rule. **Shipped files reference engine globals
only inside function bodies, never at the top level of a `define()` factory.**
The loader therefore deliberately leaves `api`, `model`, `ko`, `$`, `createjs`,
`window` and `requireGW` _unstubbed_ at define time. A file that breaks the rule
then fails loudly and specifically. It does not silently pass against a fake
engine.

Two kinds of file are sanctioned exceptions:

- **A module that seeds a `model.gwo*` modder-API array at load**:
  `shared/loadouts.js` and `gw_play/referee_game_files.js`.
- **A singleton built at load**: `shared/bank.js` and `gw_start/favourites.js`
  construct their one instance at load, from `ko` observables, and the bank
  reads `localStorage` then too.

A test that loads such a file, or anything that requires one, sets those
globals first: `model` for the first kind, `ko` (and `localStorage` for the
bank) for the second. `scripts/lib/global-stubs.js` sets and restores them, and
`scripts/lib/fake-knockout.js` supplies a `ko`.

The loader has two entry points, and the difference between them matters:

| Function                      | Returns                                                                                  |
| ----------------------------- | ---------------------------------------------------------------------------------------- |
| `loadCouiModule(entry)`       | Whatever the target's `define()` factory returned, which is the normal public interface. |
| `requireShippedModule(entry)` | The file's plain Node `module.exports`.                                                  |

`requireShippedModule` is only for files that carry a deliberate, additive,
dead-in-production test hook. That hook is the `typeof module` hook described
under "Coverage" below.

`loadCouiModule` resolves both `coui://` paths and bare AMD ids (`"cards/x"`,
`"shared/x"`) the same way the game's loader would.

### `NOT_SHIPPED`

A bare AMD id this repo does not ship is a **base-game** module. The loader throws
a distinct `NOT_SHIPPED` error for it rather than a generic failure. CI has no
base install to use instead, and the two cases must be distinguishable.

This is why a quarter of the cards cannot be shape-checked. They transitively
depend on `shared/gw_common`. Some sweeps would test nothing if they skipped
those cards. For those sweeps, `registerModuleStub` is an opt-in escape hatch.
It does **not** weaken the default.

`scripts/lib/card-probe.js` takes that hatch, and so do `validate:ai-mods` and
five tests: `coop_ai_effects`, `cost_artillery`, `host_war`, `modder_api`, and
`save` (each `test/<name>.test.js`). With `shared/gw_common` stubbed, every card
loads. That sits oddly beside `validate:cards`'s `MIN_CHECKED` floor until you
notice that they answer different questions. The validator refuses the hatch on
purpose. Its number is therefore what can be checked with no stand-in at all.

A bare `catch` around a load also swallows syntax errors and genuine breakage.
The validators therefore discriminate on the reason. A bare catch once reported
real failures as "excluded" while the run stayed green.

## The validators

Every `validate:*` script that `npm run validate` runs has a row here.
`validate:docs` checks that it does. `validate:race-trees` and
`validate:queller-maps` are local-only and are described separately below.

| Command                 | Catches                                                                                                                                                                                                                                          |
| ----------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `validate:json`         | Any `.json` in the repo that does not parse. The check is cheap. Otherwise this class of bug breaks the game silently, with no error until something loads that exact file.                                                                      |
| `validate:manifest`     | `modinfo.json` `scenes` entries that point at files that no longer exist. This fails silently in-game.                                                                                                                                           |
| `validate:cards`        | Every card exports the fixed contract shape.                                                                                                                                                                                                     |
| `validate:ai-mods`      | Every card's `buff()`/`dull()` emits descriptors matching `referee_ai.js`'s contract.                                                                                                                                                            |
| `validate:schemas`      | AI build-order JSON and difficulty/personality data: type consistency.                                                                                                                                                                           |
| `validate:refs`         | Cross-references: loadout ids against card files, unit keys, AI builder roles and fabber/factory `to_build` keys against the unit maps. A race's Penchant files are left to `validate:race-trees`, as their keys are in the race's map.          |
| `validate:sonar`        | `sonar-project.properties`: no stale exclusion or issue-ignore paths, every issue-ignore criterion listed and complete, every analysed file is UTF-8.                                                                                            |
| `validate:docs`         | The hand-maintained inventories in `docs/` (scene, shadowed-file, `pa/` tree, AI-path tree and validator tables) against the tree and `package.json`.                                                                                            |
| `validate:translations` | The translation files under `translations/`: PA locale names, PA's table shape, sorted unique keys, the en-US catalog equal to the keys the tree asks the game to translate, other files a subset of it, placeholders and style codes preserved. |

Several are worth understanding rather than just running.

**`validate:ai-mods` works by execution, not inspection.** AI-mod descriptors have
no static JSON form. The only way to check their shape is to call every card's
`buff()`/`dull()` against a mock inventory.

A loadout adds its AI mods only as the war's start card, the first card in the
hand on its first buff. Anywhere else its `buff()` only banks it. The validator
therefore runs a loadout down that path, with both banks stubbed to accept and
keep nothing. Every card runs twice: once on the stub's answers, and once as a
Cluster player who holds no cards. The stub alone never takes the Cluster side
of `playerIsCluster()` or the "not held" side of `hasCard()`, so the second run
checks the AI mods added only there. The validator fails if `playerIsCluster()`
does not read the second run's answers as Cluster, or if no card asks it.
`MIN_CARDS_CHECKED` counts cards, not runs.
It fails the run when fewer cards add AI mods than do today, and an excluded
card is listed by name.

`scripts/lib/auto-stub.js` provides that mock. It is a Proxy that answers any
property access or call with another instance of itself. The check therefore
does not need to hand-mock the whole inventory API. It special-cases the
primitive conversion traps. Arithmetic on a stubbed value
(`inventory.maxCards() + 1`) should produce garbage rather than throw. Garbage
is fine here.

**`validate:schemas` carries `KNOWN_TEST_TYPES`**, every `test_type` the engine
implements. That list was collected by hand from the base game's own AI data:
no script harvests it. The engine does not report an unrecognised value as an
error. The condition simply never validates, so the build entry silently never
fires. That is how `HasEcoForAdvanced` (the real test is `HaveEcoForAdvanced`)
went unnoticed.

CI has no base install, so this list has to be committed. **Collect it again, by
hand, after a PA patch adds tests.** With `PA_MEDIA` set to the install's media
folder, this lists every `test_type` the base game's AI data uses, the stock AI
and its Queller copy included. Compare it with `KNOWN_TEST_TYPES` in
`scripts/validate/schemas.js`:

```sh
grep -rhoE '"test_type" *: *"[A-Za-z0-9_]+"' "$PA_MEDIA"/pa/ai* "$PA_MEDIA"/pa_ex1/ai* \
  | sed -E 's/.*"([A-Za-z0-9_]+)"$/\1/' | sort -u
```

**`test/fixtures/unit_types.json` is harvested from the install too, by a
script.** `npm run harvest:unit-types` writes it. It holds every listed unit's
effective `unit_types`, with their `buildable_types`. The sources are the
installed game (`pa_ex1` over `pa`) and the race and add-on server mods'
`download/` zips. A `server_mods/` build is never read, because it can hold
changes the mod has not released.
The mods are the shipped descriptors' `serverMods`, every race's and then
every add-on's. A companion mod that a
descriptor does not list, such as the Bugs commander-merge, is in
`scripts/lib/server-mods.js`. The harvest sorts them with `byMountOrder`, as
`validate:race-trees` sorts the server mods, so the mod first in Community
Mods' mount order wins a shared spec: commander-merge, at priority 90, beats
Bugs, at 100, on the Bugs commander. Mods at one priority keep that list
order, and the later one wins. In game they mount in each player's install
order. So when two of them ship copies of a spec under `units/` that give it
different `unit_types` or `buildable_types`, up its `base_spec` chain, the
harvest prints a warning. It also warns for a field that the copies agree on,
when the chain they read for that field reaches a spec that it warns about
for the field. It skips a pair when a copy is not a JSON object, or when a
chain cannot be followed. The harvest does not fail, because GWO cannot
change the other mods' priorities.

The top-level `units` and `buildable` are that runtime view, so a mod's copy of
a stock spec replaces the stock one there. `stock` holds the same two tables
from the installed game alone. A test about the base game reads `stock`, because
a mod's shadow can hide a change PA made, or pass off the mod's change as PA's:
PA build 124720 made the Skitter cannon-buildable, and Legion's copy hid it
until Legion's zip caught up. The harvest prints each stock unit whose types the
mods change. `scripts/lib/unit-types-harvest.js` builds both views, and
`test/unit_types_harvest.test.js` checks it over in-memory roots.
`test/harvest_unit_types.test.js` runs the script over fixture installs.

With that fixture, `test/unit_groups_cells.test.js` can check the cell
classifier against `unit_groups.js` in CI, over `stock`,
`test/race_legion.test.js` can see Legion's cells, and
`test/addon_second_wave.test.js` can see what an add-on brings
(`scripts/lib/addon-fixture.js` builds the index as `race_cells.js`
does). `test/unit_jobs.test.js` checks the job rule over every registered
race's index: a job pinned for each mobile combat unit and each defence and
superweapon structure `shared/units.js` names, a vanilla unit a card can grant
standing for each race unit of those cells, and no bit on a unit of those cells
that the rule does not know. With a PA
install present, `test/unit_groups_cells.test.js` re-harvests and asserts that
the fixture is fresh, its `buildable_types` as well as its `unit_types`.
**Re-harvest it after a PA, race or add-on patch.**

**`test/fixtures/race_specs.json` is the race tables' source, harvested the
same way.** `scripts/harvest-race-specs.js` (`npm run harvest:race-specs`)
writes it. For each table in `scripts/lib/race-table-inputs.js` it holds the
mod's unit list and the specs that the listed units reach through `base_spec`,
`tools`, `ammo_id` and `death_weapon`, trimmed to the fields that name and key
a unit, and grouped by the mod that ships each spec. A spec two of the table's
mods ship is read from the mod first in mount order, as in game, so
commander-merge supplies the Bugs and Exiles commanders. At one priority the
mod the table lists first wins. A spec that does not parse stops the harvest
with the mod and spec path, so a broken unit cannot drop out of a table
unseen.
`unit_types.json` cannot stand in for it: it carries no display names and no
parts. `test/race_tables.test.js` calls `generateAll` from
`scripts/lib/race-tables.js`, the generator behind
`scripts/generate-race-tables.js`, in memory and requires every `race/` and
`addon/` file to come out byte for byte as committed. It also requires every
path a table names to be a spec the harvest found in the table's own mods,
and, where those mods are on disk, a file they ship. Every commander a
descriptor offers must be such a spec too. With a PA install and every table's
mods on disk, it re-harvests and asserts that the fixture is fresh. So after a PA,
race or add-on patch, run both harvests. After a re-harvest,
`npm run generate:race-tables` rewrites the tables, and the diff is the review. See
[races.md](races.md), "Unit tables".

**`i18n:missing`, `i18n:glossary` and `i18n:playglot` are local-only for the
same reason.** They read the game's own translation tables from the PA install
(`--pa <path>`, or as below) to list what each language still lacks, how the
stock UI renders shared terms, and the game's text for the Playglot export. `validate:translations` needs no install and runs in `verify`. See
[translations.md](translations.md).

**`npm run validate:race-trees` is local-only for the same reason.** It runs
the real `referee_ai.js` over the actual files on disk. Those files are the PA
install (`pa_ex1` over `pa`), GWO's own shadows, each race's server mod and
every add-on's, merged in the order that the referee reads them in. From
GW Server Mods 1.6.3, the referee's teardown adds GW Server Mods' server-mod
layer before the referee reads, and that layer puts every server mod over
GWO ([architecture.md](architecture.md), "Battle launch, end to end").
Among the server mods, the mod first in Community
Mods' mount order wins a shared path: the lowest `priority` in its
`modinfo.json`, or 100 where it has none or it is 0. Mods at the same
priority mount in each player's install order. So when two of them ship
different copies of an AI file, the validator prints a warning. It warns even
when a mod at a lower priority ships the file too, because that mod settles it
only for players who enable it. It does not fail, because GWO cannot
change the other mods' priorities. Node has no GW Server Mods to activate
add-ons, so the validator activates every registered one itself, matching
its own `descriptorLayers()`. The check requires the Titans race
tree to match that merge exactly, minus every other layer. An MLA pass then
requires the sweep into `/pa/ai/player_guardians/` to hold the base files
and MLA's add-on files, untagged add-on maps included, and no race layer but
its templates. It then re-runs with every mod mounted to prove that no other
layer's files but its templates leak into any tree, and that every platoon
build in each tree finds its template there. Those runs also mount AI
Bugfixes and Enhancements' store zip where it is installed, because a war
mounts it beside the races while it is active. It ships templates that a race
mod has not released, such as the Bugs land attack templates that GWO's
Penchant copy of Bugs' land platoon builds names. Without that zip, the
`bugs (Penchant)` runs report those templates missing. It also checks each mounted descriptor's `unitMaps` and `sources`
against a merge of the race and add-on mods alone, so a descriptor that has gone stale fails rather than
silently claiming nothing. The reverse holds too: every AI file an add-on's
server mod ships must be claimed by one of its layers, so a layer the mod
grows upstream (Second Wave's Bugs layer in 0.16.1) fails here instead of
being dropped from every tree.

A Penchant pass does the same for each race with an `ai.penchant` layer, over
`ai_penchant/` and `ai/` merged together. The race's Penchant tree must match
the merge: the brain's files minus every other Penchant layer, then the race
mod's own files (its `titans` sources, less its `liveExclude` names) at each
path GWO's copies leave free, and the merge's copy of each file its `live`
list names. Every builder role and fabber or factory `to_build` in that tree must be a key
of the tree's two base maps or the race's map, which `validate:refs` cannot
check without the race mod. The scoped MLA tree under
`/pa/ai_penchant/player_guardians/` must hold no race's Penchant layer. Each
race's Penchant tree, and the scoped MLA tree, are checked again with every
mod mounted, and each race's `ai.penchant` against the merge: a file its
`live` list names must come from one of the race's own server mods.

CI has none of those files, so the unit tests pin the same contract on mocked
listings (`test/race_trees.test.js`, `test/races.test.js`,
`test/referee_ai_file_processing.test.js`), and
`test/validate_race_trees.test.js` runs the script itself over a fixture
install, so a break in the script fails `verify`. Run it after a PA, race or
add-on patch. Also run it after you change `race_trees.treeFilter`,
`race_trees.raceLayerTest` or `referee_ai.js`'s tree writing.

**Penchant AI's race files.** GWO ships Penchant AI's (`AI-Personalities`) files
for a race under `pa/ai_penchant/`, at the paths the race's `ai.penchant`
sources claim. `node scripts/sync-penchant-factions.js <AI-Personalities
checkout> <race>` copies them from the checkout's `pa/ai/`, minified, and
removes a claimed file the checkout no longer has. `--check` changes nothing
and fails on a file that is missing, differs, or is extra. The copy is not
verbatim. Penchant AI gates its race files on a `PenchantAI` personality tag,
and only a Penchant brain reads GWO's copies, so the script takes the gates out
(`scripts/lib/penchant-factions.js`):

- Each entry gated off is replaced, in place and under its own name, by the
  entry gated on that builds the same `to_build` with the same `builders`.
- An entry gated off with no such twin is dropped.
- A file of twins alone is dropped.

It stops on a gate it does not know: one that not every condition group
carries, that differs between groups, or that a group tests twice, and a twin
that no entry gated off uses. Run it after Penchant AI changes a race's files,
then `npm run validate:race-trees`. `test/penchant_factions.test.js` tests the
transform and runs the script over a fixture checkout.

The validator runs the referee without the races' capability cells (it
serves an empty unit list), so the race trees it checks keep the stock
factory and fabber lists whole. Their
stripping (`races.md`, "Race trees") is pinned by unit tests alone
(`test/referee_game_files_ai_paths.test.js`,
`test/referee_ai_race_trees.test.js`).

**`npm run validate:queller-maps` is local-only too.** It reads GWO's three
Queller unit-map shadows (`pa/ai_queller/q_{bronze,silver,uber}/unit_maps/ai_unit_map.json`)
and the install's `pa_ex1/ai_queller/q_<tier>/unit_maps/` files. Each shadow
must equal its tier's `ai_unit_map.json` with that tier's `mla.json`
`unit_map` entries added. An `mla.json` entry that the base map also has fails,
as does an `mla.json` key other than `unit_map`. The `q_bronze` and `q_silver`
shadows must also equal the `q_uber` one, and so must the install's `q_bronze`
and `q_silver` `ai_unit_map.json` and `ai_unit_map_x1.json`. The referee reads
only the `q_uber` maps as base maps ([shadowing.md](shadowing.md), "Which copy
each `pa/ai_queller/` file replaces"). A failure names each missing key, extra
key, and differing value by its path in the file. A file with no `unit_map`
object is named once instead. A file that is missing or does not parse is named
with its path, and the script exits non-zero before comparing anything, as it
does without the install. `test/validate_queller_maps.test.js` tests the
comparison on fixtures and runs the script over fixture installs that match
and that differ, so CI covers both. Run it after a PA patch.

**`npm run diff:titans-ai` is local-only too, and it reports rather than
fails.** It compares each file under `pa/ai/` with the install's base copy
(`pa_ex1/` first, then `pa/`), entry by entry. A build list is keyed by entry
name, with a repeated name numbered, and a platoon template file by template
name. Key order is ignored, and `1.0` equals `1`. For each entry that differs it
prints the changed fields and the condition groups or unit rows that only one
side has, or says that the same ones are in another order. It also names entries
that only one side has, a different entry order, and any other top-level key
that differs. Then it lists every commit that added, changed, or removed each
differing entry, across every layout the copies have had (`pa/ai/`,
`pa/ai/bugfix/`, `ai/`). Each commit shows its date, its subject, how it reached
the branch, and the changelog lines it added. How it reached the branch is
`direct` for a commit on the first-parent line, else `PR #<n>` for the pull
request that merged it, the subject of a merge that is not a pull request, or
`not on this branch`. `--no-history` skips git, and `--json <file>` also writes
the whole report. It exits non-zero without the install, on an unknown argument
or a `--json` with no file, on a file that does not parse, and when git cannot
read the history: outside a clone, or in a shallow clone, where every entry older
than the oldest commit fetched would look added by it. The last says to use
`--no-history`.

What it cannot see: an entry renamed in GWO shows as removed and added; entries
that share a name pair up by position, so a repeat inserted earlier in a list
pairs the wrong ones; a merge commit's conflict resolution is not read; and a
base change made after GWO copied a file looks the same as a GWO change, because
Steam keeps no old file bodies.
`test/diff_titans_ai.test.js` tests the comparison and the history walk on
fixtures, and runs the script with `--no-history` over fixture installs, because
CI's clone has no history. Run it after a PA patch, and update the list in
[shadowing.md](shadowing.md), "What GWO changes in the `pa/ai/` files, and why".

The local-only scripts find the PA install through `scripts/lib/pa-install.js`.
The media folder is `PA_MEDIA`, else Steam's default Windows path. PA's user
data folder, which holds `download/` and `server_mods/`, is `PA_USER_DATA`,
else `Uber Entertainment/Planetary Annihilation` under `%LOCALAPPDATA%`.
The two harvests and `validate:race-trees` read `pa/` files through
`scripts/lib/mod-roots.js`, which reads a server mod from its `download/` zip
only, so they see what players have, not unreleased work in a `server_mods/`
build. The race and add-on tests that check a mod's files read them the same
way, through `scripts/lib/addon-fixture.js`'s `modFiles`, so they see what
the harvests saw. Without the zip, those tests are skipped.

`npm run minify:json -- <dir>` is the one data script that is not a check. It
rewrites every `.json` under `<dir>` onto one line, which is how `pa/**` is
kept ([architecture.md](architecture.md)). It skips `.git`, `node_modules`
and `coverage`, and exits non-zero on a file that does not parse.

**`validate:schemas` checks whatever files it finds, which is why
`test/ai_source_files.test.js` exists alongside it.** The walk covers `pa/ai`,
`pa/ai_penchant` and `pa/ai_tech`. A build list renamed or deleted out from
under the code therefore leaves the run green. The run simply has one fewer file
to check.

That test is the existence half, and it deliberately asserts nothing about
shape. Duplicated schema checks there would be strictly weaker than the
validator and would drift from it. This was verified by renaming a build list,
which reports `schemas: 0 problems` and one failed test.

**`validate:sonar` exists because that config is live but unreferenced.** The
scanner genuinely reads `sonar-project.properties`, so its exclusions and
coverage settings are real config. But nothing else reads it. Its paths
therefore drift silently and only fail on SonarCloud after a push. A rename out
from under an exclusion once put a GBK-encoded readme back into analysis.

The scanner applies only the issue-ignore criteria that
`sonar.issue.ignore.multicriteria` lists. So the validator also checks that the
list names every criterion, and that each criterion it names has both a
`ruleKey` and a `resourceKey`.

The validator sees only what `git ls-files` returns. A new file that needs an
exclusion is invisible to it until git tracks it, so run `git add -N <file>`
before `npm run verify`.

Do not run the `sonar` CLI locally. It does not perform real rule analysis for
this org.

## The one test that lints

`test/stylelint_config.test.js` is the odd one out. It loads no shipped module.
Instead it runs stylelint's Node API over CSS fixtures. It asserts that stylelint
rejects each Chrome 40 limit and accepts each supported feature. It exists
because `stylelint.config.mjs` is the only guard against a class of bug the game
cannot report. The engine silently drops an unsupported declaration, so nothing
fails loudly.

Two details are load-bearing:

- It passes `configFile` rather than importing the config module. It also
  asserts that stylelint's own config search, run for a file under `ui/`,
  resolves to that same config, so the lint cases exercise the file the CLI
  actually uses. cosmiconfig ranks twenty names above `stylelint.config.mjs` and
  searches upward from each file. Any of them, at the root or under `ui/`, would
  otherwise silently shadow the whole profile while every other assertion here
  still passed.
- `require("stylelint")` works even though stylelint 17 is ESM-only. Node's
  `require(ESM)` interop on the pinned Node version makes that possible.

The accept cases matter more than the reject cases. Several of these rules are
fixable, and `format:css` runs `stylelint --fix` repo-wide. An over-broad
denylist would therefore rewrite working CSS into CSS the engine drops.

## Test fixtures

`scripts/lib/ai-path-fixtures.js` holds the shared scenario matrix, so no test
file reinvents its own list. Two things about it are load-bearing:

- `model.game()` returns the same game on every call, and the game's
  `inventory()`, and its star's `system()` and `ai()`, the same objects. That
  matches production code, which calls them repeatedly rather than caching a
  snapshot. `galaxy()` is the exception: each call builds a new wrapper, around
  the same star.
- A suite passes connected clients separately to
  `installModel(game, connectedClients)`, **not** through `buildGame`'s options.
  `useModel()` is the same installer with the `afterEach` restore built in. A
  suite therefore does not track the restore itself. `withTwoViewers()` builds
  the usual list, a host and viewers `v1` and `v2`. It also sets the game's
  `findCoopPlayerInventoryData` to return each viewer's inventory.

The game from `buildGame()` answers `coopPlayerInventoryData()` from its
`coopRecords` option, which is empty by default, so a test can put co-op AI
players' records in the war. `installModel()` answers `gwCampaignActive()` too,
true while any client is connected, because an AI player counts only in a
session.

`scripts/lib/fake-jquery.js` covers only the `$`/`api` subset the shipped code
under test uses. A request for a URL with no configured resolver rejects. A
fixture that drifts from what the code actually asks for therefore sends the
code down its error path. Like any failure the fake passes on, the rejection
reports nothing by itself, so a test asserts on what the code does next.

By default it returns the Promise itself rather than an object with a `then`
property. That keeps `.then` chaining on the real inherited
`Promise.prototype.then`. An object with its own `then` property is the shape
that SonarLint's "objects should not have a then property" rule warns about.
What `.then` gives back also carries `promise`/`done`/`fail`/`always`, as
jQuery's does.

The default `when` keeps jQuery 2's shape: its callbacks get each argument's
value as an argument of its own, which is what shipped code that reads
`_.toArray(arguments)` expects. It identifies a promise by a `promise`
**method**. An argument without one therefore passes straight through, and
`when` never waits for it, exactly as `constraints.md` describes. That is why it
is hand-built rather than wrapped around `Promise.all`. A native promise
resolved with a thenable adopts it, which would wait after all.

The default `.then` applies the same test to what a callback returns. jQuery 2
waits for the returned value only when it has a `promise` method, and passes an
engine or native promise on as a value, unwaited. The inherited `.then` would
adopt it and wait, so the fake fails the test instead. The callback throws,
and the fake reports that throw as it reports any other (see below), so a
`.fail()` further down cannot swallow the error. What a `done`, `fail` or
`always` callback returns is not tested, because jQuery ignores it.
`$.getJSON` returns a Promise carrying the
same members as a Deferred's, as jQuery's does, so a callback may return it.

An error callback given to the default `.then` cannot recover the chain by
returning a value. jQuery 2 fails the next promise with whatever that callback
returns, `undefined` included, unless it has a `promise` method. The inherited
`.then` would resolve the next promise instead, so the fake fails it. Only a
returned jQuery promise, such as `$.Deferred().resolve().promise()`, decides
the outcome. `$.when`'s `.then` does the same.

A failed jQuery Deferred reports nothing in the game, whether or not anything is
chained to it, and however many steps with no error callback pass the failure
on. The fake therefore marks every promise it makes as handled, `$.when`'s
included, and Node reports none of them as an unhandled rejection. A test of
shipped `x.done(update)` whose `x` fails needs no `fail` handler of its own.
What the fake does report is a callback's throw. In jQuery 2.1.4 that throw
escapes through the call that settled the Deferred, and no `.fail()` further
down sees it. The fake rejects the chain with it, as the inherited `.then`
does, and throws it again out of band. The test therefore fails even when a
`.fail()` further down handles the rejection.

A chain that shipped code first wraps in `Promise.resolve`, as the referee's
tree cache does, is native in the game: a jqXHR is not a `Promise`, so the
wrapper adopts it. The fake's promises are real Promises, which
`Promise.resolve` and `await` would hand back unwrapped, jQuery rules and all.
So the fake clears their `constructor`, and both wrap them as they wrap a jqXHR.

`installFakeJQuery(stubs, { sync: true })` swaps in a Deferred that models
jQuery 2.1.4 itself, and jQuery 2.1.4's `when`, which waits on every argument
without a tick. Its callbacks
run inside `resolve()` and `reject()`, a callback's throw escapes through the
call that settled it, and the Deferred is stuck afterwards. The default fake
runs callbacks a tick later, reports a callback's throw out of band rather than
through the call that settled it, and never sticks, so it cannot show a bug
that depends on any of those. Use the sync mode for such code, as
`race_mods.test.js`, `gwo_promise.test.js`, and `gwo_breeder.test.js` do.

Modelling thenables is the file's whole job. `sonar-project.properties`
therefore scopes Sonar's `javascript:S7739` ("Do not add `then` to an object")
out of this one file. The rule stays active everywhere else.

`installFakeJQuery` puts a callable `$` carrying the lot behind a suite's global
stubs. The file also exports `enginePromise()`. That is the
`then`-and-nothing-else shape every `api.*` call returns. Hold one pending to
prove that the code under test waits for it. `failedEngineCall(reason)` is a
failed `api.*` call, chained as PA's `coherent.js` chains one: a `.then` given
an error callback gets the failure, and the promise a `.then` given none
returns never settles. The file also exports
`resolved()`/`rejected()`. Those are jQuery-shaped settled promises for a fixture
that stands in for stock code that returns one.

`scripts/lib/global-stubs.js` saves and restores the engine globals that shipped
code reads at call time. It is a factory, not a singleton, so two suites never
share a restore stack. It saves each global's property rather than reading its
value, because Node 26 defines `localStorage` as an accessor whose getter warns
when it is read. `trackActive(setup)` is the factory-test scaffold built on
it. Its `build()` runs the suite's setup and keeps the result. The `afterEach`
that the helper registers can then call the result's `restore()`.

`scripts/lib/card-probe.js` runs a card's `deal()` and `buff()`. That is what
`test/card_deal_unit_gate.test.js` needs, and it is what `validate:cards`
deliberately refuses to do. Four decisions in it are load-bearing:

- Its `numberOfSystems` is a **real nine-entry array**, not `createAutoStub()`.
  `farForSize` walks `Math.min(numberOfSystems.length, thresholds.length) - 1`,
  and a stub makes that `NaN`. The tier loop then never runs and every card
  scores at tier 0. The sweep stays green while it tests almost nothing. The
  array has nine entries, not the base game's five. `shared/cards.js`'s own
  `distances` tables are cut for the four sizes Bigger Galactic War adds as
  well.
- It installs **no `model` global**, for the reason `amd-loader.js` gives for
  leaving `api`/`model`/`ko` undefined. No card in scope reads one inside
  `deal()`. A card that starts to should therefore throw rather than be weighted
  against a fake galaxy.
- `makeInventory` is a plain object rather than an auto-stub. A card that
  reaches for something unanticipated therefore fails loudly. It is not scored
  against a Proxy that says yes to everything. `lookupCard` answers `-1`, which
  is `gw_inventory`'s "absent". `0` means "the first card in the hand".
- The starter unit set is **recorded from `gwc_start.buff()`**, never restated.
  A change to `gwoGroup.orbitalBasic` therefore moves the baseline instead of
  silently disagreeing with it.

The test carries four coverage floors: `MIN_PROBED`, `MIN_GATED`,
`MIN_DEALABLE` and the partition assertion that no card is unclassified. The
sweeps read two things for each card: the units it gates on and the chances it
reaches. `MIN_GATED` and `MIN_DEALABLE` keep each of them from emptying unseen.
A `grantedUnits` that over-reported would leave no card a unit to gate on, and
each sweep would then skip every card. A broken `gw_common` stub that made
every `deal()` return 0 would leave no card a chance. The sweep that offers a
card to a player who owns its units also fails then, but it reads only the
cards with a unit to gate on. Raise the floors when coverage genuinely rises.
Never lower one to make a run pass.

`scripts/lib/capturing-inventory.js` is the inventory every card sweep hands to
`buff()`/`dull()`. The caller's explicit answers steer a card down the branch
under test. A recorder captures the calls the sweep is collecting. Everything
else is auto-stubbed, so a new call a card makes needs no fixture update.
`recordInto` is the recorder for `addMods`/`addAIMods`. Those methods concat, and
so they take a bare descriptor as readily as an array. `recordUnitsInto` records
`addUnits` as `gw_inventory.js` reads it: a group nested in the list flattened,
and a whole race table ignored.

`scripts/lib/fake-knockout.js` is enough knockout for what shipped code does with
an observable. That is read, write, subscribe, `push`/`remove`,
`valueHasMutated`, and a `computed` that is just its function. Its `hooks` let a
test watch writes and mutations without a subscription of its own.
`makeInertObservable` is the one whose subscriptions never fire. The card sweeps
need it because `shared/bank.js` subscribes to its own `startCards` at define
time and the callback reaches `api.tally`.

`scripts/lib/coop-fixtures.js` holds what the tests for the co-op card factory
share. It holds a connected `viewer` and its inventory `record`. It holds the
`inventoryClass` stand-in for the base game's `GWInventory`, which only loads a
record's saved cards, counts them and applies them. Its apply rebuilds the
slots from the cards alone, as `applyCards` does, since an apply is handed a
copy of the cards and tags and nothing else. It holds `rejection`,
because those host handlers reject with a plain string that `assert.rejects`
will not take as an error. The `HOST_CARDS` trap stays in each file. It hangs
off that test's own game stub.

`scripts/lib/coop-ai-fixtures.js` holds what the co-op AI player tests share:
an AI's co-op record as the lobby writes it, one entry of the battle roster
`coop_ai_roster.launchAis` builds, and a colour resolver shaped like the base
game's `resolvePlayerColorPairs`. Where the PA install is present,
`test/coop_ai_roster.test.js` also runs against the stock resolver and the stock
AI name list.

The tests of a co-op AI player's tech pin behaviour rather than weights.
`test/coop_ai_cards.test.js` asserts orderings and policies, because the
weights in `shared/coop_ai_cards.js` are tuning. `test/coop_ai_driver.test.js`
drives the driver through a fake apply over a small unit table, so each test
reads off what the AI did. `test/coop_ai_effects.test.js` is the one that
applies for real. It loads the shadowed `gw_inventory.js` with the shipped cards
and bank, and stubs only `shared/gw_common`, `shared/gw_bank`,
`shared/gw_game_patches`, and `shared/gw_factions`. Its `ko.toJS` copies the
prototype's methods as knockout's does, so a save carries `GWInventory`'s
methods as it does in the game. Three fixture cards stand in for a card mod:
one grants a unit that it names nowhere else, one throws, and one writes to a
tag of its own and to its params. It also checks the copies an apply makes
([`tech-cards.md`](tech-cards.md), "Applying the card") against a whole deep
copy, on an inventory of some 2000 mods. `test/coop_ai_units.test.js` checks the
spec lookup on a small spec table and the group lookup on the shipped unit
groups. `test/coop_ai_fielded.test.js` checks a race AI's view of what its army
fields on the harvested fixture's specs and cells, through
`scripts/lib/addon-fixture.js`'s `fixtureIndex`, and scores with it. `test/starting_inventory.test.js` covers the build that the per-player
loadout scene and the host share. `test/coop_ai_pings.test.js` drives an AI's
ping windows through fake timers and values, and `test/star_threat.test.js`
pins the threat the intelligence panel and the pings share.

`scripts/lib/harvested-race.js` holds what the `race_*.test.js` files share.
Each file builds its race's cell index from `unit_types.json` with
`scripts/lib/addon-fixture.js`'s `fixtureIndex`, as `race_cells.js` builds it.
`withheldCards` and `expectedWithheld` compare the cards the race is not dealt
with the MLA-only cards plus the race's own list. `unnamedCardUnits` lists each
tooltip unit that has no name. `disabledUnderAibfStates` lists the race's
disabled units under each server-mod set an AI Bugfixes gate tells apart, then
resets the registry to the shipped races, so call it where no cells or server
mods are set. What each race expects stays in its own file.

`scripts/lib/fake-lodash-timers.js` captures `_.delay` and `_.debounce`.
`node:test`'s timer mocks cannot reach them, because lodash 3 binds
`context.setTimeout` once, at load. So the helper swaps the global lodash for a
context bound to a recording `setTimeout`, with an optional driven clock behind
`_.now()`. It returns the recorded calls and a restore.

`scripts/lib/fake-message-channel.js` stands in for the `MessageChannel` that
`gwo_promise.js`'s `soon` posts to. Node's real one keeps the process alive once
a port has an `onmessage`, so a test file that reaches `soon`, for example
through a held apply in `bank.js`, a driver built without `defer`, or
`gwo_promise.js`'s `later` and `inSeries`, installs the fake before it does. By
default the fake queues each message for the test to deliver; with `auto`, it
delivers each one by `setImmediate`, and `setAuto` switches between the two.
`soon` sends a call through a timer instead once 50 ms have passed since its
last timer turn, so a test that steps through a series task by task takes the
next task from either queue with `soonTasks`.

`scripts/lib/referee-fakes.js` builds on `fake-jquery.js` to install the `$`/`api`
wiring that `referee_ai.js`'s file discovery needs. It returns its own restore
function. It records every `api.file.list` and `$.getJSON` call unconditionally.
A test that asserts which paths were walked therefore needs no second, subtly
different, local installer. Four test files and `validate:race-trees` use it,
and each would otherwise have grown one. As in `fake-jquery.js`, a listing or
file that no option answers rejects, so a test configures every path the
referee reads.

## Coverage

CI runs SonarCloud's default quality gate, which requires **≥ 80% coverage on
_new code_** (the lines a change adds or edits) - not on the whole repo, so the
large body of pre-existing untested `ui/**` is not retroactively measured. The
aim is honest coverage, never padding to hit the number:

- **New/changed logic gets a unit test.** Add coverage under `test/**` for the
  branching you introduce in the measured logic layer (`shared/**` helpers,
  `gw_play/referee_*.js`, `gw_play/ai_tech.js`, and similar). Follow the
  existing harness in `test/*.test.js` (`node:test` +
  `scripts/lib/amd-loader.js`, engine globals stubbed only where a function
  reads them).
- **Keep non-trivial logic in a measured `shared/` helper, not inline in a tech
  card.** Tech cards (`cards/**`) are excluded from the coverage metric because
  their contract and AI-mod behaviour are already enforced by
  `validate:cards`/`validate:ai-mods`; that exclusion is only honest while cards
  stay thin, so real logic belongs in a `shared/` module where it is both
  testable and tested.
- **Genuinely-untestable new code is excluded, not faked.**
  DOM/knockout/createjs glue and pure `define({...})` data blobs (whose
  correctness is guarded by `validate:schemas`/`validate:refs`) belong in
  `sonar.coverage.exclusions` in `sonar-project.properties` - each with a
  one-line rationale matching the categories already documented there - rather
  than being given assertionless "tests" just to move coverage.
- **Renaming or deleting an excluded file means updating its exclusion.**
  Nothing in the game or the rest of the tooling reads
  `sonar-project.properties`, so a path left pointing at a file that no longer
  exists looks deliberate and silently puts that file back into analysis - which
  is how a GBK-encoded readme reintroduced SonarCloud's "problems with file
  encoding" warning. `validate:sonar` (part of `npm run validate`) fails on any
  exclusion pattern matching no tracked file, and on any file still in analysis
  that isn't valid UTF-8; a genuinely non-UTF-8 asset needs an exclusion rather
  than a re-encode.

Files that are pure `model`/`ko`/`api` glue are coverage-excluded. Their testable
logic is extracted into measured sibling modules. See
[`shadowing.md`](shadowing.md).

Each sibling is a `define()` with no dependency the repo does not ship, so it
loads under the Node AMD harness. Several read engine globals (`model`, `ko`,
`api`, `$`) at call time. Their tests stub those with
`scripts/lib/global-stubs.js` (see "Test fixtures"). Where a helper needs one
of the excluded file's injected modules, it takes it as an explicit parameter
rather than closing over it.

The glue file depends on the unshipped `shared/gw_common`. That dependency is
what stops it loading in the harness in the first place.
[`shadowing.md`](shadowing.md) carries the list of pairs. It is one list, and
this page is not a second copy of it.

### The `typeof module` hook

Several scene scripts are not modules at all. `gw_play/cards.js` is
self-invoking and never calls `define()`, so the harness cannot load it in
place. Its pure logic is extracted into `define()` modules. The siblings
`cards_dealer.js`, `cards_ai_star_deal.js`, `cards_explore.js`, `cards_win.js`,
`cards_coop_deal.js`, `cards_coop_reroll.js`, `cards_card_name_sync.js`,
`cards_cheats.js`, `cards_coop_ai_tech.js`, `cards_coop_ai_pings.js`,
`coop_ai_driver.js`, and `coop_ai_effects.js` each return a factory that
`cards.js`, or another of them, calls with its collaborators.
`shared/cards_deal_helpers.js` returns its helpers directly, and
`shared/loadouts.js` requires it too. The per-player loadout scene's
`gwo_loadouts.js` is self-invoking too, and the starting inventory it builds
lives in `shared/starting_inventory.js`, which `gw_play/cards_coop_ai_tech.js`
uses for a co-op AI player's, and `gw_play/coop_loadout_request.js` for a
viewer's from PA 124753.

Where a helper inside such a module is not reachable through the returned
factory, it is re-exported through:

```js
// eslint-disable-next-line no-undef
if (typeof module !== "undefined" && module.exports) {
  // eslint-disable-next-line no-undef
  module.exports = { applyAiMods: applyAiMods };
}
```

`module` is a Node/CommonJS global that does not exist in the game's Chromium
runtime. The branch is therefore dead in production and exists purely for the
test suite. The suite reaches it with `requireShippedModule`. The global is
deliberately absent from these files' configured globals. That is why each
occurrence carries an `eslint-disable-next-line no-undef`. Many modules carry the
hook, among them `gw_play/referee_ai.js` for `applyAiMods`, which `define()`
never returns. A search for `typeof module` under `ui/` lists them all.

**A test file is named for the module it loads, not the feature it belongs to.**
Once the pure logic is extracted, the bootstrap that is left has nothing the
AMD harness can reach, and usually no test. `gw_play/coop_ping.js` injects a
button, defines the `model` members it binds to, and hands the modules it loads
through `requireGW` their collaborators.

That is expected, but it only stays visible if the tests around it are named
honestly. `coop_ping_operators.test.js` and `coop_ping_marker.test.js` say which
module each covers. By saying it, they leave `coop_ping.js` conspicuously
unclaimed. A `coop_ping.test.js` covering the operators would read as though the
bootstrap were tested.

### Scene scripts

Where the fault is in the glue itself, `scripts/lib/scene-script.js` runs the
shipped scene script. `runSceneScript(entry)` reads the file and runs it in the
test's own context, so the script reads the globals the test stubbed through
`global-stubs.js`, `requireGW` included. The test answers `requireGW` with
stand-ins for the modules the script asks for. It suits what a script does
before its `requireGW` callback, or a callback small enough to stub:
`test/bugfixes.test.js`, `test/coop_ai_add_slot.test.js`,
`test/coop_ai_commanders.test.js`, `test/coop_ai_race_for.test.js`,
`test/gwo_panel.test.js`, `test/per_player_loadout_gwo_loadouts.test.js`,
`test/per_player_loadout_race_picker.test.js`,
`test/race_picker_view.test.js`, `test/referee_hire_clients.test.js`, and
`test/replicate_tabs.test.js` use it. A callback that needs
dozens of modules and much of `model`, as the one in `gw_play/cards.js` does,
gets no such test. Its testable logic is extracted instead.

`test/gw_start_setup.test.js` is the exception. War generation fails on timing
across its steps: a seed read late, a run another has replaced, a source that
fails while the rest load. `test/war_generation.test.js` pins the steps in
`gw_start/war_generation.js`, but only the script shows them against the Go To
War gate that `gw_start/setup.js` keeps. The test answers 21 of the script's 25
modules with stand-ins, holds Shared Systems for Galactic War's sources and the
galaxy build, and acts while they wait. It uses the sync fake jQuery, so
settling a held step runs the rest of the chain in that call.

A file run this way stays coverage-excluded, because most of it is still glue
that no test reaches.

`test/version.test.js` deliberately covers the one-line version bump. The
SonarCloud new-code baseline is the previous version, so a bump always lands
inside the new-code period. An uncovered bump drags "Coverage on New Code" to 0%
by itself.

`shared/gwo_rng.js` is deliberately **not** excluded. It carries its own PRNG
precisely so that it loads in Node, because `Math.seedrandom` is browser-only.
Its stream-independence and no-`Math.random` suites are what the rest of the
seeding work rests on.

## What tests cannot cover

No test here starts PA. Anything that only fails at runtime is verified by
loading the game with the mod enabled and starting a war. That includes a
renamed identifier in shipped `ui/**`, a CSS class rename that spans HTML and
CSS, a `modinfo.json` path and a localisation directive. CI gates the rest.
[live-testing.md](live-testing.md) covers how to make that check.
