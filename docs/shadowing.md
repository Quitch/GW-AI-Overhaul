# Shadowing and function hijacking

GWO changes base-game behaviour three ways. In order of preference:

1. **Inject into a scene** via `modinfo.json`'s `scenes` block. This is a new
   file in the mod's own namespace, and the game loads it alongside the stock UI.
2. **Hijack a function** the base game exposed on `self`/`model`.
3. **Shadow the file**: ship a file at the identical relative path, so the game
   loads GWO's copy instead of the stock one.

Shadowing is the last resort. This page is mostly about why.

## Why shadowing is expensive

A shadowed file is a **full copy**, not a diff. GWO silently loses any future
base-game update to the parts it did not touch. The loss lasts until somebody
notices and manually re-syncs. CI has no base install to diff against. That drift
is therefore invisible until it appears as an in-game bug.

Shadow only when neither injection nor hijacking can work. Two cases are typical.
The change alters markup or DOM structure that the base file owns outright. Or the
change touches logic that the base file keeps in a private closure and never
exposes.

### A shadowed path can only have one owner

Two mods that shadow one path do not merge. One wins outright, and the other's copy
simply is not there. **Check whether a third-party mod already shadows a path before
adding it to the inventory below.** The loser fails silently: its module still
loads. The symptom is therefore a missing function on an otherwise-working object,
and it appears far from the cause.

GWO hit this with `systems/template-loader.js`. Shared Systems for Galactic War
replaces that file wholesale to add `loadOptions`/`useSources`. GWO's shadow of the
same path won. That mod's whole Systems panel then rendered as a bare header, because
its `loadOptions()` call threw. The seeded loader now lives at
`gw_start/gwo_system_templates.js` in GWO's own namespace. When the base path carries
`loadOptions`, the loader defers to whatever owns that path.

The general shape is this. Where a mod might reasonably contend for a base path, put
the replacement in GWO's namespace. Then choose between the replacement and the base
module at the call site, rather than compete for the file.

## Function hijacking

The base game assigns functions onto `self`, usually in the context of the global
`model`. GWO can overwrite one such function without copying the file:

```js
model.someFunction = function () {
  /* GWO's version */
};
```

A prototype method works the same way. This is how GWO reaches galaxy generation:
`gw_start/galaxy_build.js` replaces `GWGalaxy.prototype.build` and
`GalaxyBuilder.prototype.buildGraph` rather than shadow either file. Both have
exactly one consumer in the base install. A full copy would freeze every other
method that GWO never calls.

`gw_play/cards.js` is the largest hijack. It replaces `model.explore`,
`model.win`, `model.rerollTech` and the `CardViewModel` global rather than the
files that own them, the first two through its siblings `cards_explore.js` and
`cards_win.js`. It also carries its own dealer, `cards_dealer.js`, in place of
stock's `gw_dealer`. Stock's dealer deals from a fixed card list with a fresh
`Math.seedrandom()`. It knows nothing of third-party decks, the war seed or
co-op per-player hands. There is therefore no single function in it to patch: the
deal is GWO's end to end.

A base-game module's export can be hijacked the same way, when its consumer reads
the property off the module object at call time. `gw_play/referee.js` replaces
`GWReferee.hire`, `gw_play/per_player_tech_install.js` replaces
`GWPerPlayerTechReferee.apply` with `gw_play/per_player_tech_referee.js`'s, and
`gw_play/save_limit_install.js` replaces `GW.manifest.saveGame`. Each
loads its modules with `requireGW` and an errback. A listed module that fails to
load or throws at define time, and usually a deeper one, reaches that errback,
which logs and leaves stock's function in place. In a shadow, the same throw
stops stock `gw_play.js`'s own `requireGW` callback, which has no errback, and
the scene never runs its mods.

`gw_play/coop_loadout_install.js` replaces `model.answerCoopPlayerLoadoutRequest`
and `model.buildCoopPlayerStartingInventory` the same way, and falls back to
stock's answer when its module does not load ([`coop.md`](coop.md), "Loadouts
built on the host").

This only works for functions that the base file actually assigns onto
`self`/`model` or a prototype. A function kept as a private closure variable with
no such assignment is unreachable this way. The need to reach such a function is a
legitimate reason to shadow instead.

Two hijacking traps are worth knowing. Both are recorded at their call sites:

- **Write into an existing observable. Do not replace it.** The base game's
  computeds subscribed to the _original_. A replacement leaves those subscriptions
  pointing at the old object. The patched value then only appears when some
  unrelated dependency happens to fire. See `live_game/menu.js`.
- **Write through the observableArray, not into the array it returns.** Assigning
  into the returned array skips `valueHasMutated`, so nothing is notified. See
  `gw_play/card_tooltips.js`.

## The complete shadowing inventory

`validate:docs` checks the four tables below against the tree. A file added or
removed without its row therefore fails `npm run verify`.

Nothing checks [`THIRD-PARTY-NOTICES.md`](../THIRD-PARTY-NOTICES.md). It lists the
content that comes from the base game or another mod, so add any new file that
holds some.

### `ui/main/` — everything but the cards

| File                                                   | What GWO changed                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  |
| ------------------------------------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `game/galactic_war/shared/js/gw_factions.js`           | Adds the Cluster faction.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                         |
| `game/galactic_war/shared/js/gw_faction_0.js`          | Overhauls personalities (Legonis Machina). Replaces a co-op palette entry that is also a Sub Commander colour ([`coop.md`](coop.md), "Colour allocation").                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        |
| `game/galactic_war/shared/js/gw_faction_1.js`          | Overhauls personalities (Foundation).                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             |
| `game/galactic_war/shared/js/gw_faction_2.js`          | Overhauls personalities (Synchronous). Its faction colour and co-op palette are GWO's greens ([`coop.md`](coop.md), "Colour allocation").                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                         |
| `game/galactic_war/shared/js/gw_faction_3.js`          | Overhauls personalities (Revenants). Replaces a co-op palette entry that is also a Sub Commander colour ([`coop.md`](coop.md), "Colour allocation").                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                              |
| `game/galactic_war/shared/js/gw_inventory.js`          | Adds the `aiMods` observable that the whole AI-mod pipeline depends on. Names a card's mods after the card, in `card` ([`specs.md`](specs.md), "The tech file"). Changes `removeUnits` to remove _every_ copy of a unit, and adds the `removedUnits` observable it records each removed path in ([`races.md`](races.md), "Capability cells"). `addUnits` and `removeUnits` flatten a group nested in the list and ignore a whole `gwoUnit` race table. Deletes the per-pass `setTag` override beside `getTag`'s, and makes `getTag` and `setTag` call `tags.valueHasMutated()` so tag readers update. Suspends loadout banking while a co-op viewer applies the host's inventory ([`coop.md`](coop.md)). An inventory with `gwoFinish`, which `bank.applyInventoryHeld` sets, runs a pass whose card modules are all loaded without the loader's timer, and hands `done` to `gwoFinish` ([`tech-cards.md`](tech-cards.md), "Applying the card"). A loadout in first place whose module fails to load gives the standard start, `cards/gwc_start` ([`coop.md`](coop.md), "Records at launch"). No card buffs or dulls until every card's module has loaded or failed, so the cards run in hand order however their modules arrive ([`specs.md`](specs.md)). Installs GWO's `defeatTeam` from the same `patch` hijack ([`architecture.md`](architecture.md), "Returning from a battle"). Drops stock's `cards.subscribe(applyCards)`, which double-applied - every stock mutator (`gw_game.js` `winTurn`/`load`, `gw_play.js`'s discard splices, `gw_start.js`'s start card) already calls `applyCards`. The extra pass in `gw_start` marked the start card processed before `gw_play` ran its buffs. Records what each card's `buff` adds, and applies a Replicated Card record as the card it copies, with only the parts that stack ([`tech-cards.md`](tech-cards.md), "The Replicate pool"). Marks the mods an MLA player's `_upgrade_` card adds `stockOnly` ([`tech-cards.md`](tech-cards.md), "Which races a card reaches"). |
| `game/galactic_war/shared/js/systems/titans-normal.js` | Changes the Players arrays and adds classic systems.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                              |
| `game/galactic_war/shared/img/icon_faction_4.png`      | Added, not shadowed: the Cluster faction icon, at the path that stock's `icon_faction_<n>.png` pattern expects.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   |

`gw_inventory.js`'s `removeUnits` change is a **reversal of documented base-game
behaviour**. Stock explicitly notes that it does not perform set removes. In stock,
multiple adds and a single remove therefore leave the unit available. Anyone who
reasons from base-game knowledge will be wrong here. Every loadout's `dull`
depends on the new behaviour: `gwoCard.loadout` in `shared/cards.js` removes the
loadout's `dulls` with a single `removeUnits`, which must hold even where another
card has added the same unit.

### `ui/main/game/galactic_war/cards/`

The prefix tells you exactly which is which. There are no exceptions in either
direction:

| Prefix   | Status                                     |
| -------- | ------------------------------------------ |
| `gwc_`   | **Shadows** a stock card of the same name  |
| `gwaio_` | GWO-authored, new file at a base-game path |
| `nem_`   | New file, adapted from Nemuneko's loadouts |
| `tgw_`   | New file, adapted from trialq's loadouts   |

A file at a base-game _path_ does not necessarily shadow a base-game _file_. Only
the `gwc_` cards replace something. The rest simply live in the same directory,
because that is where the game reads cards from.

### `pa/`

| Tree              | Status                                                                                                                                                                                                                                                                                                      |
| ----------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `pa/ai_penchant/` | The Penchant brain's own tree, at a path the base game does not have. Mostly base-game entries, some changed, and the Legion, Bugs, and Exiles files of Penchant AI.                                                                                                                                        |
| `pa/ai_queller/`  | Shadows Queller's unit map in each tier GWO selects, merged with the tier's `unit_maps/mla.json` so that file needs no mounting of its own. See the second re-sync table below.                                                                                                                             |
| `pa/ai_tech/`     | The files that AI-mod `load` descriptors name. GWO-authored, apart from five in `fabber_builds/`: `gwaio_enable_planetaryradar.json`, `gwaio_start_ceo.json`, and `gwaio_start_rapid.json` change base-game entries, and `gwaio_start_paratrooper.json` and `nem_start_deepspace.json` change Queller AI's. |
| `pa/units/`       | The CEO Commander's Colonel buildbar icon, a copy of the stock Colonel's under a new name.                                                                                                                                                                                                                  |

That last one is the reminder that **a file at a base-game path is not a shadow**.
`bot_support_commander_ceo_icon_buildbar.png` sits in the stock unit's own
directory. The stock icon there is `bot_support_commander_icon_buildbar.png`. That
is a different name, so nothing is replaced.

#### TITANS AI fixes belong to AI Bugfixes

GWO ships nothing under `pa/ai/`. The fixes to the TITANS AI that its copies held
are in the base game, or in
[AI Bugfixes and Enhancements](https://github.com/Quitch/AI-Bugfixes), a
dependency. GW Server Mods, another dependency, puts that mod's files over the
base game's before the referee reads `/pa/ai/`, so every Titans tree is built from
them ([`races.md`](races.md), "Race trees"). A `-dev` folder of AI Bugfixes does
not reach a war: GW Server Mods mounts zips only.

- **Fix a TITANS AI fault there, not here.** A copy in GWO would do nothing,
  because every server mod wins over GWO in a battle.
- **Make the same fix here where GWO's own files have the same fault**: in
  `pa/ai_penchant/`, and in the `pa/ai_tech/` entries taken from the base game.

AI Bugfixes numbers its TITANS AI fixes, with the reason for each, in its
[`docs/titans-ai.md`](https://github.com/Quitch/AI-Bugfixes/blob/develop/docs/titans-ai.md).
Those numbers are the ones GWO's docs and tests cite as "TITANS AI fix 12".
`npm run diff:titans-ai` in that repo lists every entry that differs from the base
game's.

#### Which copy each `pa/ai_queller/` file replaces

Queller ships only under `pa_ex1/`, so there is one base copy of each. Every GWO
copy is that file plus the five `AnyMLA*Factory` entries from the same tier's
`unit_maps/mla.json`, which Queller's build orders reference. Merging them keeps
the map a single file, so `mla.json` needs no mounting of its own.

| GWO file                              | Base copy to diff against |
| ------------------------------------- | ------------------------- |
| `q_bronze/unit_maps/ai_unit_map.json` | `pa_ex1/` (the only one)  |
| `q_silver/unit_maps/ai_unit_map.json` | `pa_ex1/` (the only one)  |
| `q_uber/unit_maps/ai_unit_map.json`   | `pa_ex1/` (the only one)  |

The referee reads only the `q_uber` maps as the base unit maps, for every
Queller army. `getAIUnitMapPath` in `gw_play/referee_game_file_paths.js` gets
the brain, not the tier, so a `q_bronze` or `q_silver` Sub Commander's tagged
maps are built from `q_uber`'s `ai_unit_map.json` and `ai_unit_map_x1.json` too.
The `q_bronze` and `q_silver` maps reach a tree only as the untagged maps the
engine lists (`baseMaps` in `shared/race_trees.js`). This is correct while each
map is the same in all three tiers, which is why they must stay so. GWO does not
shadow `ai_unit_map_x1.json`, so for that file the base game's own tiers must
agree.

`npm run validate:queller-maps` does this re-diff against the install. It checks
each copy against its tier's base map merged with that tier's `mla.json`. It
also checks the `q_bronze` and `q_silver` shadows, and the install's `q_bronze`
and `q_silver` `ai_unit_map.json` and `ai_unit_map_x1.json`, against the
`q_uber` ones. Run it after a PA patch. See [testing.md](testing.md), "The
validators".

## Marking a shadowed file

Every shadowed file should say, at the top, what GWO changed relative to stock.
These markers are the highest-value comments in the repo. They are the only thing
that tells a reader which of several hundred lines actually matters. They are also
what a re-sync after a PA patch is done against.

The convention is a `// GWO - …` prefix. Some older files use a bare descriptive
line.

The `gwc_` cards are the exception. Each is a wholesale rewrite onto `gwoCard`,
`gwoGroup` and `gwoUnit`, so a line-by-line marker would name every line; the
cards table above is their record. `gwc_start_orbital.js` carries one anyway,
because its unit list deliberately departs from stock's.

The marker goes on line 1. It replaces stock's `// !LOCNS:galactic_war` where the
upstream file has one. That directive is build-time only and has no consumer in
this repo. GWO therefore deliberately does not carry it. See
[`constraints.md`](constraints.md).

## Registry files have no append mechanism

A mod that adds entries to `pa/units/unit_list.json`,
`pa/units/commanders/commander_list.json` or their `pa_ex1/` equivalents must ship
the entire list. Those copies go stale when a game patch adds or renames stock
content. Check them first when a vanilla unit disappears with the mod enabled.

GWO does not currently ship any of these. The constraint applies the moment one is
added.

## Reaching shadowed logic from tests

A shadowed file usually cannot load under the Node AMD harness. Its `define()`
depends on base-game modules that this repo does not ship (`shared/gw_common`
above all). The pattern is to extract the testable logic into a **measured sibling
module** in the mod's own namespace. The glue file then requires that sibling. The
same split serves files in GWO's own namespace that are not shadows but depend on
base-game modules all the same:

| Glue file                                        | Measured sibling                                                                                                                                           |
| ------------------------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `gw_play/per_player_tech_referee.js` (GWO's own) | `gw_play/per_player_tech.js`                                                                                                                               |
| `gw_faction_*.js` (shadows)                      | `faction/faction_builder.js`, `faction/faction_seed.js`, `shared/ai_personality.js`                                                                        |
| `gw_play/referee_game_files.js` (GWO's own)      | `gw_play/referee_game_file_paths.js`                                                                                                                       |
| `gw_play/referee_config.js` (GWO's own)          | `gw_play/referee_config_setup.js`                                                                                                                          |
| `gw_play/referee.js` (GWO's own)                 | `gw_play/referee_biomes.js`                                                                                                                                |
| `gw_play/cards_start_subcdr.js` (GWO's own)      | `gw_play/general_commander_setup.js`                                                                                                                       |
| `gw_play/coop_ai.js` (GWO's own)                 | `gw_play/coop_ai_roster.js`, `gw_play/coop_ai_lobby.js`                                                                                                    |
| `gw_play/gwo_panel.js` (GWO's own)               | `gw_play/gwo_panel_view.js`                                                                                                                                |
| `gw_start/setup.js` (GWO's own)                  | `gw_start/war_generation.js`, `gw_start/ai_population.js`, `gw_start/war_record.js`, `gw_start/war_generation_failure.js`, `gw_start/replicate_systems.js` |

The glue file keeps only the `model`/`ko`/`api` glue and is coverage-excluded,
bar `gw_play/referee_config.js` and `gw_play/per_player_tech_referee.js`, which
tests load (the second with `shared/gw_common` and `shared/gw_inventory`
stubbed), so they stay measured.
The sibling holds the logic and is unit-tested. Do **not** instead hoist helpers
to file top level. In PA's RequireJS runtime that creates a `window` global. See
[`constraints.md`](constraints.md).

## Galaxy generation is a hijack, and `gw_play` replaces `pathBetween`

GWO shadowed `gw_galaxy.js` until PA 124670. That patch added the
`neighborsMap[node] || []` guard that GWO carried in its own copy of the
constructor. With that guard upstream, stock's `pathBetween`, `neighborsMap` and
`areNeighbors` are equivalent to the copies GWO kept in `shared/gw_galaxy_graph.js`.
GWO therefore dropped both that module and the shadow. `gw_start/galaxy_build.js`
patches the two prototype methods that actually differ and leaves the rest of the
file to the base game.

`shared/gw_galaxy` cannot load under the Node harness, so there is nothing
to load directly. `gw_start/gw_galaxy_connect.js` and `gw_start/gw_system_brackets.js`
remain measured and tested. The patched `buildGraph` calls the first and `build` the
second, not the constructor.

This was measured on a live client rather than reasoned about. One seed built the
same galaxy before and after the swap: the same gate count, the same origin, and the
same distance for all 18 stars. Across the swap,
`model.game().galaxy().pathBetween.toString()` flips from GWO's body to stock's.
Routing still works on stock's body: `canSelect` returns the same paths that
`neighborsMap` implies, `move()` walks them, and `noFog` widens the reachable set.
**A file that appears or disappears needs a PA restart.** Only edits to files that
already existed at launch take effect live. A measurement without a restart
therefore reads the shadow as absent when it is on disk.

If a future PA patch changes `pathBetween` again, check it against these fog-of-war
rules. The last hop is allowed when either endpoint is explored, or under `noFog`.
An intermediate star is traversable when explored, or when visited at all under
`noFog`.

In `gw_play`, `systems.js` replaces the war's `pathBetween` with
`shared/star_paths.js`. Stock's search queues a fresh `_.cloneDeep` of the path for
every star it reaches, and can queue a star more than once. `model.canSelect` runs it
for one star at a time. With 120 of 234 stars explored, asking it about every star
took 207 to 242 ms; with `star_paths.js`, 8 to 10 ms. It finds the same path:
a breadth-first search that never queues a star twice returns the first path stock's
returns, because stock's extra copies of a star are queued behind the first one
and are checked against the same rules. `test/star_paths.test.js` compares the two on
random galaxies, against a copy of stock's search and, where the PA install is
present, against the search its `gw_galaxy.js` holds. `pathBetween` is an own property
that each `GWGalaxy` sets in its constructor, so the replacement goes on the instance.
`gw_start` keeps stock's search. A PA patch that changes stock's `pathBetween`
fails that last test, and has to be carried into `star_paths.js` and the copy.

The AI star deal, the co-op star cards, and the co-op AI pings each ask about every
star in turn, and a co-op turn with three AI players runs about 30 such sweeps. They
do not call `model.canSelect`: `starPaths.selectable(model)` answers it for every star
from one search, `pathsFrom`, which keeps each star's first allowed last hop, the hop
at which `pathBetween` stops. With 125 of 234 stars explored, a co-op turn's sweeps
took 218 to 233 ms with a search per star, and 12 to 23 ms with one per sweep. A mod
that wraps `model.canSelect` is not consulted by these sweeps. `selectable` copies
stock's `canSelect` from `gw_play.js`, but answers the current star with the path
`[current]` where stock answers `true`, and `null` where stock answers `false`, so it
always returns a path or `null`. `test/star_paths.test.js` compares the two
where the PA install is present, so a PA patch that changes `canSelect` fails there
and has to be carried into `selectable`.

## Where to look next

- [`architecture.md`](architecture.md): how scenes and entry points work.
- [`testing.md`](testing.md): the harness, and why some files cannot load in it.
- [`testing.md`](testing.md), "Coverage".
