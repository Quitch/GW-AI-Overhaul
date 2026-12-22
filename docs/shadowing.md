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

`validate:docs` checks the five tables below against the tree. A file added or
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
| `pa/ai/`          | Every file shadows base-game build data. See the re-sync table below for which copy each replaces.                                                                                                                                                                                                          |
| `pa/ai_penchant/` | The Penchant brain's own tree, at a path the base game does not have. Mostly base-game entries, some changed, and the Legion, Bugs, and Exiles files of Penchant AI.                                                                                                                                        |
| `pa/ai_queller/`  | Shadows Queller's unit map in each tier GWO selects, merged with the tier's `unit_maps/mla.json` so that file needs no mounting of its own. See the second re-sync table below.                                                                                                                             |
| `pa/ai_tech/`     | The files that AI-mod `load` descriptors name. GWO-authored, apart from five in `fabber_builds/`: `gwaio_enable_planetaryradar.json`, `gwaio_start_ceo.json`, and `gwaio_start_rapid.json` change base-game entries, and `gwaio_start_paratrooper.json` and `nem_start_deepspace.json` change Queller AI's. |
| `pa/units/`       | The CEO Commander's Colonel buildbar icon, a copy of the stock Colonel's under a new name.                                                                                                                                                                                                                  |

That last one is the reminder that **a file at a base-game path is not a shadow**.
`bot_support_commander_ceo_icon_buildbar.png` sits in the stock unit's own
directory. The stock icon there is `bot_support_commander_icon_buildbar.png`. That
is a different name, so nothing is replaced.

#### Which copy each `pa/ai/` file replaces

All are written as `pa/ai/…` in this repo and addressed as `/pa/…` at runtime. The
base file to re-sync against is **not** always the one under `pa/`. TITANS is an
overlay. Where a path exists in both trees, the game loads the `pa_ex1/` copy. GWO's
copy was therefore derived from the `pa_ex1/` copy, and the diff must be against it.

| GWO file                              | Base copy to diff against |
| ------------------------------------- | ------------------------- |
| `factory_air_builds.json`             | `pa/` (the only one)      |
| `factory_misc_builds.json`            | `pa/` (the only one)      |
| `fabber_defense_builds.json`          | `pa_ex1/`                 |
| `fabber_orbital_builds.json`          | `pa_ex1/`                 |
| `factory_land_builds.json`            | `pa_ex1/`                 |
| `platoon_templates.json`              | `pa_ex1/`                 |
| `platoon_air_builds.json`             | `pa_ex1/`                 |
| `platoon_orbital_builds.json`         | `pa_ex1/`                 |
| `fabber_orbital_additional.json`      | `pa_ex1/`                 |
| `factory_air_builds_additional.json`  | `pa_ex1/`                 |
| `factory_land_builds_additional.json` | `pa_ex1/`                 |
| `factory_land_builds_x1.json`         | `pa_ex1/`                 |
| `factory_uc_builds_x1.json`           | `pa_ex1/`                 |
| `platoon_tutorial_templates.json`     | `pa_ex1/` (the only one)  |

The `_additional`, `_x1`, and tutorial files are TITANS-only and exist nowhere else, so
they are easy to get right. The trap is the middle six, which exist in **both**
trees under the same name. `pa/platoon_templates.json` is half the size of the
`pa_ex1/` one. A re-sync against the wrong copy therefore silently discards every
TITANS-era entry rather than fail. See [`ai-paths.md`](ai-paths.md) for why the
overlay is addressed as `/pa/…` regardless.

#### What GWO changes in the `pa/ai/` files, and why

Against the base copies of PA 124751, GWO's fourteen files differ in 63 entries.
Every other entry is identical. A `1` in GWO against a `1.0` in base is the same
value, from the minification, and is not counted. The list is the work to hand to
the base game so that GWO can stop shipping these copies.

`npm run diff:titans-ai` prints these differences from the install, with every
commit that touched each entry. Run it after a PA patch, and update this list to
match. See [`testing.md`](testing.md), "The validators".

GWO deleted its earlier copies of these files in c6165f792 (2023) and added the
current ones in 2402ecbfb (2024), 958d2a07c (2025) and e272959a6 (2025). Some
changes are older than the current copy, and the item says so. #757 (2026) added
`platoon_air_builds.json`, and #767 (2026) added `factory_misc_builds.json`. A
follow-up to #759 (2026) added `platoon_tutorial_templates.json`, which GWO had
not copied before, #827 (2026) added `platoon_orbital_builds.json`, and #845
(2026) added `fabber_orbital_builds.json` and `fabber_orbital_additional.json`.

A `GalacticWar` `true` group applies only to an AI with the `GalacticWar`
personality tag. The base game gives the tag to every Galactic War AI. GWO gave it
only to allies and Sub Commanders until #743 (#740), so before that fix items 1
and 2 reached no enemy.

1. **Basic Air Defense** (`fabber_defense_builds.json`). Base has one
   `GalacticWar` `true` group, with `EnemyAirPresenceOnPlanet` and no other
   limit. GWO replaces it with two `true` groups. Each keeps the limits of one
   `false` group: fewer than two basic air defences in the base, and three energy
   or factory structures or one tactical or artillery structure. Both keep base's
   `EnemyAirPresenceOnPlanet`. Why: "Improved quality and consistency of TITANS
   AI anti-air approach to Galactic War" (2402ecbfb, 2024). That copy also had a
   `HasPersonalityTag Tutorial` `false` test in every group, which base does not
   have. 958d2a07c (2025) removed it from the `false` groups, and #748 (2026)
   from the `true` groups.
2. **Basic Air Fighter** (`factory_air_builds.json`) and **Advanced Air Fighter**
   (`factory_air_builds_additional.json`). GWO adds a `GalacticWar` `true` group
   for an AI alone on its planet: `SystemThreat Air > 0`, and fewer than 20
   fighters within the planet's radius. Every base `true` group needs
   `AloneOnPlanet` `false`, so in base a Galactic War AI alone on a planet builds
   fighters only from the `BaseThreatRatio` group. Why: "Ensure the AI also
   considers being alone on a planet properly in the context of Galactic War"
   (2402ecbfb, 2024; 0449c17c5 fixed an inverted boolean the same day).
3. **Basic AA Vehicle** (`factory_land_builds.json`), **Advanced AA Vehicle**
   (`factory_land_builds_x1.json`), and **Basic AA Bot**
   (`factory_land_builds_additional.json`). GWO adds `SystemThreat Air > 0` to the
   `AloneOnPlanet` `true` group, which builds for another planet through a
   teleporter. Base has no air test in that group, so an AI alone on a planet
   sends mobile anti-air to another planet whether or not anyone has aircraft.
   Why:
   - the vehicle: "Improved quality and consistency of TITANS AI anti-air approach
     to Galactic War" (2402ecbfb, 2024);
   - the Flak Tank: "TITANS and Penchant AIs recognise that they doesn't need
     mobile AA if no one has air tech" (958d2a07c, 2025);
   - the bot: "TITANS AIs build anti-air bots for another planet only when an
     enemy has aircraft" (#733 for #713, 2026).
4. **Basic AA Bot - UC** (`factory_uc_builds_x1.json`). GWO adds
   `SystemThreat Air > 0`; base builds it whenever it can afford it. Why: "TITANS
   and Penchant AI only build AA in Unit Cannon if air units exist within the
   system" (d578a2cfe, 2022). 958d2a07c (2025) brought it back with the current
   copy. Base's own **Basic AA Vehicle - UC** (the unshadowed
   `pa/ai/factory_builds/factory_uc_builds.json`) has the same test on its
   `GalacticWar` `true` side.
5. **Basic AA Bot - UC** in `factory_land_builds_additional.json` is in base and
   not in GWO. Base has this entry twice, here and in `factory_uc_builds_x1.json`.
   GWO's earlier copy had it from 601a63e56 ("TITANS AI builds Stinger from Unit
   Cannon", 2021) until c6165f792 deleted the file in 2023. 958d2a07c (2025) added
   the file again without it. No reason is recorded. With the entry, a Unit Cannon
   could build anti-air bots from this copy, which has no air test, and skip the
   test in item 4.
6. **Land_Attack_Small, \_Medium, \_Large, \_XLarge, \_Max, \_XLarge_Transfer,
   \_Max_Transfer** (`platoon_templates.json`). The anti-nuke row takes
   `Land & NukeDefense & Mobile - Titan`. Base takes `Land & NukeDefense - Titan`,
   which also matches the anti-nuke launcher, a structure that cannot move. Why:
   "AI land attack platoons no longer accept anti-nuke launchers, which cannot
   move" (#695, 2026).
7. **Land_Attack_XLarge_Transfer** and **Land_Attack_Max_Transfer**
   (`platoon_templates.json`). GWO adds a `Bot & Mobile & SelfDestruct` row,
   squad `Suicide`, with the same maximum as its `Fast` and `General` rows (40,
   or no limit). No base row takes a Boom: `Fast` and `General` subtract
   `SelfDestruct`, and every other row needs a role a Boom does not have. Why:
   "TITANS and Penchant AI not sending Booms via teleporters" (e272959a6, 2025).
   The row has needed `Mobile` since #772 (2026), as the anti-nuke row in item 6
   does. By the PA dev team's reading of the engine, a teleport platoon drops a
   unit that cannot teleport, and the unit never returns to the unit pool. That
   is not tested in a game.
8. **Land_Attack_XLarge_Transfer** and **Land_Attack_Max_Transfer**
   (`platoon_templates.json`). GWO adds a `Bot & Mobile & Deconstruction` row,
   squad `Fast`, after the `Suicide` row, with the same maximum as its `Fast` row
   (40, or no limit). No base row takes a Locust: `Fast` and `General` subtract
   `Deconstruction`, and every other row needs a role a Locust does not have. The
   base transfer pool tests count Locusts, and base builds Locusts for a transfer
   when the AI is alone on its planet. Why: "TITANS AIs take Locusts when they
   reinforce another planet" (#752, 2026). The row needs `Mobile` for the reason
   in item 7 (#772, 2026).
9. **Heavy Bomber Attack Platoon Small, Medium, Large, XLarge, Max**
   (`platoon_air_builds.json`). GWO forms `HeavyBomber_Attack_Small` to `_Max`.
   Base forms `BomberGunship_Attack_Small` to `_Max`. The builds count
   `Air & Bomber & Advanced - Titan`, and the first row of
   `BomberGunship_Attack_*` in `platoon_templates.json` takes
   `Air & ((Bomber & Basic) | Gunship) - Titan`, so that template takes no
   Hornet or Wyrm. Base defines the same five names again in
   `platoon_templates/tutorial/platoon_tutorial_templates.json`, with a first row
   of `Air & (Bomber | Gunship | Titan)`. In a battle on the TITANS brain the
   `platoon_templates.json` definition was the one in effect: the AI's Hornets
   stayed at its base while its Bumblebees attacked. GWO's copy of the tutorial
   file no longer defines them (item 12). The `HeavyBomber_Attack_*`
   templates are in base with an `Air & Bomber & Advanced - Titan` first row,
   and no base build forms them. These five values are the only change in the
   file. Why: "TITANS AIs attack with Hornets and Wyrms" (#757, 2026).
10. **Nuke Missile**, **Nuke Missile - No Antis**, and **Anti Nuke Missile**
    (`factory_misc_builds.json`). GWO gives the `FactoryHasOpenSlot` condition
    a `string0`: `nuke` on the two nuke entries and `antinuke` on the anti-nuke
    entry. Base has the bare condition on all three. The engine keeps one
    result for each base for identical conditions, so in base a full Nuclear
    Missile Launcher answers for an Anti-Nuke Launcher in the same base, and
    the Anti-Nuke Launcher gets no missile order. `FactoryHasOpenSlot` does not
    read `string0`; a different value makes two conditions. Two launchers of
    one kind in a base still share a result, which no build data can change.
    These three values are the only change in the file. Why: "TITANS and
    Penchant AIs build anti-nuke missiles beside a full Nuclear Missile
    Launcher" (#767, 2026). The change reaches MLA armies only. A race's
    missile builds are in the race mod's own files, and the Queller brain's
    are in Queller's, and each keeps the bare condition until its owner
    changes it.
11. **Basic Artillery** (`fabber_defense_builds.json`). The
    `UnitCountAroundBase` count of enemy structures near the base takes
    `Structure - (Orbital - Land)`. Base takes `Structure`, which matches the
    Kessler, a structure that moves in orbit. With a unit that moves in orbit
    in the expression, the search is a column up to orbit, so enemy structures
    in orbit above the base count as targets, and artillery cannot hit the
    orbital layer. `(Orbital - Land)` is the base game's own term for
    structures in orbit, and without them the search is a ball. Why: "TITANS
    AIs no longer build Pelters, and Penchant AIs no longer build artillery,
    because of enemy structures in orbit" (#790, 2026). The Penchant copy of
    this entry and the Penchant artillery entries take the same change. The
    Penchant `TML` entry keeps `Structure`, because the tactical missile
    launcher can fire at the orbital layer, so the base game's TITANS `TML`
    entry is already right. The TITANS `Long Range Artillery` entry is in
    `fabber_offense_builds.json`, which GWO does not copy, so it keeps
    `Structure`.
12. **21 tutorial templates**
    (`platoon_templates/tutorial/platoon_tutorial_templates.json`). GWO's copy
    defines only `Land_Attack_Tutorial`. Base also defines 21 names there that
    `platoon_templates.json` defines, seven of them differently:
    `BomberGunship_Attack_*` (takes Hornets, Wyrms, and Zeus), `Bot_Scout`
    (takes tactical missile bots), and `Orbital_Laser_Attack` (takes the Helios,
    with no fighter escort). Which definition the engine uses for a name defined
    twice is not established. On the Penchant tree the tutorial one won; on the
    TITANS brain, in one battle, the `platoon_templates.json` one was in effect
    (item 9). The base game's tutorial builds name `Land_Attack_Tutorial`, which
    only the tutorial file defines and GWO's copy keeps unchanged, and
    `Vehicle_Scout`, which `platoon_templates.json` defines identically. Why: so
    each name has one definition, as in GWO's Penchant copy (#759, 2026). No
    change in behaviour was seen.
13. **Boom_Raid_Small, \_Medium, \_Large, \_XLarge, \_Max**
    (`platoon_templates.json`). The row takes `Bot & Mobile & SelfDestruct`.
    Base takes `Bot & SelfDestruct`, which also matches two race units that
    cannot move: Exiles' `tin_ded` and the Bugs research token
    `bug_boomer_mine_unlock`. Every base unit that matches is mobile, so an MLA
    army does not change. A Bugs army reads GWO's file through its race tree
    ([`races.md`](races.md), "Race trees"). With Exiles active, Exiles' own copy
    replaces GWO's, and that copy already requires `Mobile`. The builds that
    form these templates still count `Bot & SelfDestruct`: GWO does not copy the
    base `platoon_land_builds.json`, and its Penchant builds keep that count.
    The Penchant brain fields MLA, Legion, Bugs, and Exiles
    ([`races.md`](races.md), "Brains"). Every MLA or Legion unit that matches
    is mobile. For a Bugs army the count takes the research token too, as the
    base builds do under Titans. For an Exiles army it takes `tin_ded` too,
    which Exiles' own builds leave out under Titans: a Penchant tree reads the
    brain's `platoon_land_builds.json`, not Exiles'. The Penchant copy of the five
    templates takes the same change. Why: a Boom raid takes only units that can move, as
    the Boom row of the transfer templates does since #772 (#807, 2026).
14. **Orbital Titan Attack** (`platoon_orbital_builds.json`). The group for an
    enemy with surface units on the planet tests `CanAttackWithPoolUnits` with
    `WL_AnySurface`. Base tests `WL_Orbital`. For this test the layer only
    filters targets, so base's group also waits for a known enemy orbital unit,
    which the group for an enemy in orbit already covers. Against an enemy with
    no orbital units, a base AI never attacks with the Helios or Legion's Tyr.
    `Orbital Death Laser Attack Platoon` in the same file already tests
    `WL_AnySurface`. The Penchant copy has had this change since 969b015ea
    (2026). While Bug Faction is active, its own copy of the file replaces
    GWO's (item 15); from Bug Faction 1.41 that copy tests `WL_AnySurface` too.
    Why: "TITANS AIs'
    Helios and Legion's Tyr attack the surface even when the enemy has no
    orbital units" (#827, 2026).
15. **Every entry in `platoon_orbital_builds.json`**, and **Orbital_Fighter_Attack,
    Orbital_Titan_Attack, Orbital_Laser_Attack, Orbital_Offense_Transfer, and
    Orbital_Radar** (`platoon_templates.json`). Each unit count and template row
    requires `Mobile`, as in `Orbital & Titan & Mobile` and
    `Orbital & (Recon | Scout) & Mobile - Structure`. Base's expressions also
    match Bugs units that cannot move: three orbital research tokens, and the
    Cataclysm (`bug_rag`), a structure. A platoon that takes one stalls. Every
    base, Legion, and Exiles unit that matches is mobile, so an army without
    Bugs does not change. Bug Faction's own copy of the file, and its
    `Bugs_Orbital_*` templates, make the same change. From GW Server Mods 1.6.3,
    Bug Faction's copy of the file replaces GWO's while Bug Faction is active
    ([`testing.md`](testing.md), "The validators"). Without that layer GWO's
    copy wins, and a Bugs army reads it. With Exiles active, Exiles' own
    `platoon_templates.json` replaces GWO's, and its five templates do not
    require `Mobile`. The Penchant copies of the file and the five templates
    take the same change, so GWO's two copies of the file are the same. Why: an
    orbital platoon takes only units that can move, as Bug Faction's do (#827,
    2026).
16. **Orbital Launcher - Rush** (`fabber_orbital_builds.json`) and **Orbital
    Launcher - Rush - Commander** (`fabber_orbital_additional.json`). Each of
    the three groups counts `Fabber - Orbital` on the planet: at least three
    where the Commander wants to leave the planet, and at least two in the
    other two groups. Base counts `Fabber - (Naval & Orbital)` in the first
    group and `Fabber` in the other two. No unit is both `Naval` and
    `Orbital`, so the bracket takes nothing away, and all three groups count
    an orbital fabber, which cannot build the Orbital Launcher. Base's metal
    extractor expansion entries (`fabber_economy_builds.json`) already count
    `Fabber - Orbital`. `Move Fabber To Planet`, in the same file as the first
    entry, still counts `Fabber`. The Penchant copies of both entries take the
    same change, as does the Rapid Deployment entry
    `gwaio_start_rapid - Orbital Launcher - Rush`
    (`pa/ai_tech/fabber_builds/gwaio_start_rapid.json`). Why: an orbital
    fabber cannot build the launcher, so it does not count toward the rush
    (#845, 2026).

Items 1 to 5 are one change: the AI builds anti-air only when someone has
aircraft. Items 1 and 2 apply only with the `GalacticWar` tag. Items 3 to 5 apply
to every AI that loads these files. Items 6 to 9 and 13 to 15 are platoon fixes. Item 10
works around an engine fault. Item 11 is a target count. Item 12 removes
duplicate template definitions. Item 16 is a fabber count.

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
