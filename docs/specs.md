# Unit spec modification

`ui/mods/com.pa.quitch.gwaioverhaul/gw_play/specs.js` applies a card's
`inventory.addMods()` descriptors to unit specs before a battle launches.

## Descriptor shape

```js
inventory.addMods([
  { file: gwoUnit.dox, path: "max_health", op: "multiply", value: 1.5 },
]);
```

`shared/cards.js` provides `mods(file, op, props)` for the common case of one file
and op applied to several paths:

```js
gwoCard.mods(gwoUnit.dox, "replace", { max_health: 100, max_speed: 12 });
```

It also provides `flatMapMods(files, op, props)` for the same props over a list of
files. A single file is accepted too. It emits one file's entries before the
next's, in `props` key order. That order matters where a later descriptor overrides
an earlier one:

```js
gwoCard.flatMapMods(gwoGroup.botsAmmo, "multiply", {
  damage: 1.25,
  splash_damage: 1.25,
});
```

Where every path takes the **same** value, pass the paths as a list and give the
value last. This avoids repeating the value per key. The attribute sets that cards
scale together are published as `gwoCard.paths`: `navigation` (the four movement
stats), `damage` (`damage` and `splash_damage`) and `energyWeapon` (the ammo
triple). To make units faster or slower, use `navigationScale(value)` and not
`paths.navigation` ([Scaling movement](#scaling-movement)). The example is
therefore also:

```js
gwoCard.flatMapMods(gwoGroup.botsAmmo, "multiply", gwoCard.paths.damage, 1.25);
```

To scale one of those sets **and** something else in the same pass, build the map
with `eachPath(paths, value)` and merge the rest into it. Two concatenated
`flatMapMods` calls would emit every unit's damage entries before any unit's
splash radius. This form keeps each unit's entries together:

```js
gwoCard.flatMapMods(
  gwoGroup.botsAmmo,
  "multiply",
  _.assign(gwoCard.eachPath(gwoCard.paths.damage, 1.25), {
    splash_radius: 1.25,
  })
);
```

`navigationScale(value)` already returns a props map, so it merges the same
way:

```js
gwoCard.flatMapMods(
  gwoGroup.botsMobile,
  "multiply",
  _.assign(gwoCard.navigationScale(1.5), { max_health: 1.5 })
);
```

Vision and radar radii live in a unit's `recon.observer.items` array, one slot per
layer and channel. A radar card therefore scales the first few slots at once.
`observerPaths(count, field)` names that field on the first `count` slots:

```js
gwoCard.mods(
  gwoUnit.radar,
  "multiply",
  gwoCard.observerPaths(5, "radius"),
  1.5
);
```

Units do not agree on the slot order. Stock's Radar Jamming Station has its
jammer in slot 2, and Legion's and Second Wave's jammers have underwater sight
there. A mod re-aimed at a race or add-on unit keeps its path, so an index lands
on whatever that unit keeps in the slot. To change one item, name it by layer and
channel. `observerPath(layer, channel, field)` builds that path
([Path segments](#path-segments)):

```js
gwoCard.mods(
  gwoUnit.radarJammingStation,
  "multiply",
  [gwoCard.observerPath("surface_and_air", "radar_jammer", "radius")],
  2
);
```

## The op table

| Op                 | Behaviour                                                                                                        |
| ------------------ | ---------------------------------------------------------------------------------------------------------------- |
| `multiply`         | Numeric multiply. Skips a missing target. Warns and leaves unchanged if it is not a number.                      |
| `add`              | Numeric add or string concat. A nullish target becomes the value.                                                |
| `replace`          | Overwrites outright.                                                                                             |
| `merge`            | `_.assign` into a plain object. Warns if the target is not one.                                                  |
| `push`             | Appends to an array, wrapping a non-array target first.                                                          |
| `pull`             | `_.pull`: removes values from an array.                                                                          |
| `prepend`          | **GWO addition.** The counterpart to `push`, value-first. A string value on a string target goes in front of it. |
| `wipe`             | **GWO addition.** String substitution: `[from, to]`, or a bare value to delete every occurrence.                 |
| `multiplyOrCreate` | **GWO addition.** Multiplies if numeric, creates the value if absent.                                            |
| `clone`            | Deep-copies a spec to a new tagged id. Runs first, so other ops can target the copy.                             |
| `tag`              | Rewrites a `.json` reference to carry the current `specTag`.                                                     |

`prepend` and `wipe` exist because the base ops cannot do those jobs. `prepend`
puts a string value in front of a string target, so a card can put a clause at
the front of a `buildable_types` expression, where `add` puts it at the end. Any
other target becomes a list, as with `push`. The order of an expression's clauses
matters before build 124761: a unit gets no build list at all when the first
clause ends on a unit type that no unit of the army carries
([`tech-cards.md`](tech-cards.md), "The Replicate pool"). From build 124761 the
order no longer matters, but a mistake in an expression stops the server: an
unknown type, two types with nothing between them, a missing bracket, or an
operator with nothing on one side. The battle never starts, and the player is
back at the main menu. So `add` a clause that starts with `|` only to a unit
that has a `buildable_types` of its own. `prepend` runs after
every `add` and `replace` (see the op ordering), so it puts its value in front of
what those left. `wipe` substitutes _within_ a string value. Every base op
replaces the whole thing.

`multiplyOrCreate` is a GWO addition, but the behaviour it provides is not new. It
is what the base game's `multiply` did: `attribute !== undefined ? attribute * value : value`.
GWO's `multiply` no longer creates. A missing target is skipped. A target that is
present but not a number, including `null`, warns and is left alone. A card that
wants creation therefore has to ask for it by name. The split stops a typo'd path
from silently inventing a stat. It does not report the typo: cards routinely
multiply paths that a unit lacks, such as `navigation.*` leaves and vanilla
attributes on faction units. A missing target therefore cannot be told apart from a
mistake. When `multiply` warned on one, a normal Legion war with Bugs, Exiles, and
three add-ons logged 119 such warnings per referee hire, none of them a real fault.
Noise at that volume buries any real typo, so a typo'd or stale path now fails
silently instead. The split is also why
`multiplyOrCreate` runs before `multiply` in the op ordering.

An op at a path is handed a deep copy of the mod's `value`, never the value
itself. One descriptor reaches several specs. It reaches every spec set built
from the inventory: a co-op host's two referee hires, and the Guardians' specs
beside the player's. In one spec set, it reaches each race and add-on file that
stands for its stock file, because `shared/unit_cells.js` copies the descriptor
shallowly for each. An op that stored the value would let a later mod, such as
a `multiply` into a replaced object or a `tag` inside replaced `tools`, write
into that one shared object, so the change would land once for every spec that
holds it.

This op table deliberately lacks stock's `eval` op. A descriptor that uses it is
skipped like any unknown op: once its file is found, `specs.mod` logs
`Invalid operation in mod`. The rest of the hand still applies.

### The op ordering

`specs.mod` applies a list by op, not in list order: every `clone`, then every
`replace`, `multiplyOrCreate`, `multiply`, and `add`, and then the other ops in
list order (`orderOfOperations`). A `replace` therefore never discards a change
that another descriptor makes with a later op, whatever the order of the hand.
Two `replace` descriptors on one value still apply in list order, and the last
one wins.

### Ammo-cost mods

A descriptor can carry `ammoCost: true`. `specs.mod` skips that descriptor on a
spec whose `ammo_source` is `"time"`, and applies it to every other spec.
`gwoCard.ammoCost(list)` returns copies of the descriptors with the flag set:

```js
gwoCard.ammoCost(
  gwoCard.mods(gwoUnit.x, "multiply", gwoCard.paths.energyWeapon, 0.25)
);
```

The flag marks a mod that cuts what a weapon's ammo costs. On metal or energy
ammo, `ammo_capacity`, `ammo_demand`, and `ammo_per_shot` set that cost. Time
ammo has no cost. It refills by itself, and the three keys do not set how fast:
the Lob with Lob Upgrade Tech (capacity 17, demand 0, 2 per shot) fired 9
shells about every 18 seconds in game. A cut to capacity and per shot therefore
only shortens the wait between volleys.

A weapon with `carpet_fire` and `carpet_wait_for_full_ammo` fires until its
ammo runs out, then waits for a full load. Where a cut takes what the weapon
spends per second below the refill, the volley never ends, and the unit
ignores Stop and Hold Fire while it fires. This was GWO #173: Lob Upgrade Tech
with Artillery Ammunition Tech left the Lob at capacity 1.7 and 0.2 per shot.

The check is in `specs.mod` and not in a card, because the two mods can come
from different lists. The Guardians take the AI's tech and every player's mods
(`gw_play/referee_game_files.js`), and a mod aimed at a stock weapon lands on
the race weapons that stand for it. The check reads the file that the
descriptor names, with its `base_spec` chain flattened, so an inherited
`ammo_source` counts. `replace` runs before `multiply`, so a card that turns a
weapon to time ammo is seen wherever it sits in the list.

The check does not follow the path. A flagged descriptor that names a unit and
walks into its weapon through a reference (`tools.0.spec_id.ammo_capacity`) is
tested against the unit, which has no `ammo_source`, and is applied. A flagged
descriptor therefore names the weapon's own file, as every GWO card does.

A card's `buff()` sets the flag, so a descriptor stored before the card had it
stays unflagged. No battle that GWO's referee builds reads a stored one. The
host's cards and the AI's
tech are built again on each load. Under per-player tech, a co-op player's
record stores its mods ([`coop.md`](coop.md), "The record"), and each hire
applies that player's cards again ([`coop.md`](coop.md), "Records at launch").

GWO sets the flag on every cut to `gwoCard.paths.energyWeapon`: Artillery
Ammunition Tech, Complete Energy Tech, Improved Energy Weapons, the Bionic
Augmentation Commander's Uber Cannon cut, and the AI's Ammunition Tech
(`gw_play/ai_tech.js`), which its Combat Tech carries too.
`test/lob_upgrade_ammo_cost.test.js` fails a shipped card that cuts those
paths without the flag.

### Scaling movement

A unit made `k` times faster keeps its handling only if `brake` and
`acceleration` grow by `k²`. Its distance to stop is
`move_speed² / (2 × brake)`, and to reach full speed it is the same with
`acceleration`. Scale all four stats by `k`, as `paths.navigation` with one
value does, and both distances grow `k` times. The server then warns once the
braking distance passes 150, the radius of a small moon:

```text
WARN nav spec[/pa/units/air/bomber/bomber.json.player] moveSpeed[...] vs brake[...] results in a VERY LARGE distanceToStartBraking[...]!!!
```

Cards stack by multiplying, so the warning follows a few speed cards on an air
or orbital unit. `navigationScale(k)` gives `move_speed` and `turn_speed` `k`,
which keeps the turning circle, and `brake`, `acceleration`, and `turn_accel`
`k²`. `multiply` skips a path a unit lacks, so only the ships, titans, and other
units that set `turn_accel` get it. Stacked, `k₁²·k₂²` is `(k₁k₂)²`, so the
distances hold whatever cards a unit has. The unit stops and starts in `1/k` of
the time instead.

The co-op AI's card scorer reads a squared multiply by its root, but only beside
a `move_speed` multiply of that root on the same file. A card that scales every
path by one value is read at that value.

`multiply` leaves a `navigation.brake` or `navigation.acceleration` of 0 or less
alone. A `brake` of `-1` stops a unit on the next sim tick (commanders and
bots), and a multiple of it cannot stop it sooner. Every other path, and every
other op, is unaffected.

### Creating an attribute that doesn't exist

No op ever learns whether the attribute was there. The path walker creates the leaf
key _before_ it calls the op. The key is created as `undefined`, or as an empty
container for `push`, `pull` and `merge`. For `multiply`, `tag`, and `clone` it is
not created at all (see below). An op therefore branches only on the value
it was handed. Most ops treat a missing attribute and one that explicitly holds
`null` alike. The two exceptions, `multiply` and `merge`, are noted under the table.

The walker creates missing intermediate segments too, for every op but `multiply`,
`tag`, and `clone`. A path that goes several levels deeper than the stock spec therefore
still lands. `replace` writes whatever it is given regardless. It is therefore the
op to use, unless the new value has to be derived from the old one.

`multiply`, `tag`, and `clone` hand a missing target back unchanged. A container
made on the way to one would therefore be left behind empty. So at a missing
intermediate segment the walk stops, and nothing is written. The op is still handed
the missing target, as at a missing leaf, so `tag` and `clone` warn and `multiply`
stays silent. A `clone` of a missing target creates no copy, so a later mod that
names the copy is dropped with `"Warning: File not found in mod"`. A radar
card's `observerPaths(5, "radius")` therefore scales the observer items a unit has
and adds none. A `multiply` of `gwoCard.navigationScale(1.5)` gives a structure
no `navigation` at all.

| Op                        | Attribute missing                             | Attribute present, holding `null` |
| ------------------------- | --------------------------------------------- | --------------------------------- |
| `replace`                 | Writes the value.                             | Writes the value.                 |
| `multiplyOrCreate`        | Writes the value.                             | Writes the value.                 |
| `add`                     | Writes the value.                             | Writes the value.                 |
| `push`, `prepend`, `pull` | Creates the array.                            | Creates the array.                |
| `wipe`                    | Creates the string.                           | Creates the string.               |
| `multiply`                | **Writes nothing, silently.**                 | **Warns, writes nothing.**        |
| `tag`                     | **Warns, writes nothing.**                    | **Warns, writes nothing.**        |
| `clone`                   | **Warns, creates no copy.**                   | **Warns, creates no copy.**       |
| `merge`                   | Creates the object. The walker seeds it `{}`. | **Warns, writes nothing.**        |

`multiply` is the one to watch. It deliberately does not create (see above), and it
skips a missing target without a warning. A card that wants creation asks for
`multiplyOrCreate` by name.

For `multiply` and `merge`, a missing attribute and a `null` value do not behave
alike. `multiply` skips a missing target but warns on a `null` one. `merge` needs a
plain object to `_.assign` into, and a `null` is not one. To seed over an explicit
`null`, use a `replace` first, or a `replace` alone.

### Writing a spec reference

Mods run **after** `genUnitSpecs` tags the army's specs. A `.json` path that a mod
writes therefore arrives untagged. Untagged paths still resolve, to the stock file.
That is why the mistake is invisible: the weapon fires, the unit spawns, and none of
the player's other tech touches it.

Every mod whose value is a spec reference therefore needs a second mod, `op: "tag"`,
on the same path:

```js
{ file: gwoUnit.wyrm, path: "tools.0.spec_id", op: "replace", value: gwoUnit.typhoonWeapon },
{ file: gwoUnit.wyrm, path: "tools.0.spec_id", op: "tag" },
```

Three things follow from this.

The tag needs the **final** index. `clone` and `replace` run before `push`, `prepend`
and `tag` (see the op ordering). A tool pushed onto a four-tool unit is therefore
tagged at `tools.4.spec_id`. The index comes from the stock spec, not the card.

That count holds only while no other card in the hand changes the unit's `tools`
list. The ops that `orderOfOperations` does not move to the front, `push`,
`prepend`, and `tag` among them, run in one list, in the order of the cards in the
hand. A `push` from an earlier card moves the index of a pushed tool, and a
`prepend` from an earlier card moves every index. A `replace` of the whole `tools`
list runs before all of them, so the count then starts from the replaced list,
whatever the hand order. The tag lands on the wrong tool or on none. The pushed
tool stays untagged, so the player's other cards do not reach it. Under co-op
per-player tech, the Guardians' list holds every player's hand in turn (see
below), so another player's card, or their copy of the same card, moves the
index too.

A `replace` of the whole list that keeps its length moves no index. But the
`replace`s run in hand order among themselves, so it drops an earlier card's
`replace` of one tool in the list, and that card's `tag` then marks GWO's tool.

GWO's own cards change these units' `tools` lists. Test a card that adds a tool to
one of them, replaces one, or tags one, with GWO's card in the hand, before it and
after it:

| Unit                       | File                        | GWO card                                | Change                 |
| -------------------------- | --------------------------- | --------------------------------------- | ---------------------- |
| Advanced Fabrication Bot   | `fabrication_bot_adv`       | `gwaio_upgrade_advancedfabricationbot`  | `push`                 |
| Avenger                    | `orbital_fighter`           | `gwaio_upgrade_avenger`                 | `push`                 |
| Bluehawk                   | `bot_tactical_missile`      | `gwaio_upgrade_bluehawk`                | two `push`es           |
| Catapult                   | `tactical_missile_launcher` | `gwaio_upgrade_catapult`                | `push`                 |
| Colonel                    | `bot_support_commander`     | `gwaio_start_ceo`                       | `push`                 |
| Firefly                    | `air_scout`                 | `gwaio_upgrade_firefly`                 | `replace`, 0 to 1      |
| Horsefly                   | `strafer`                   | `gwaio_upgrade_horsefly`                | `push`                 |
| Inferno                    | `tank_armor`                | `gwaio_upgrade_inferno`                 | `push`                 |
| Kaiju                      | `hover_ship`                | `gwaio_upgrade_kaiju`                   | `replace`, same length |
| Single Laser Defense Tower | `laser_defense_single`      | `gwaio_upgrade_singlelaserdefensetower` | `replace`, same length |
| Skitter                    | `land_scout`                | `gwaio_upgrade_skitter`                 | `replace`, same length |
| Solar Array                | `solar_array`               | `gwaio_upgrade_solararray`              | `push` of two          |
| Stinger                    | `bot_aa`                    | `gwaio_upgrade_stinger`                 | `replace`, same length |
| Stingray                   | `missile_ship`              | `gwaio_upgrade_stingray`                | `push`                 |
| Storm                      | `tank_flak`                 | `gwaio_upgrade_storm`                   | `push`                 |
| Stryker                    | `attack_vehicle`            | `gwaio_upgrade_stryker`                 | `prepend`              |
| Vanguard                   | `tank_heavy_armor`          | `gwaio_upgrade_vanguard`                | `push`                 |

The target must **exist tagged**. Otherwise the tag points at nothing, and the tool
is lost outright. A file that the unit already references is covered, because
`tagSpec` walked it. A file borrowed from another unit is not covered. It belongs in
`additionalSpecs`, which is concatenated onto every army's spec list. Tagging
cascades from there: tag a weapon, and its `ammo_id` comes with it, and so does any
`spawn_unit_on_death` that ammo has.

`tag` **rewrites** the suffix rather than append one. A second application is
therefore harmless. It has to be idempotent, because the op ordering hoists every
`replace` ahead of every `tag`. When two cards tag the same path, the paired
`replace` that would reset the value no longer sits between them. The second `tag`
then sees a value that the first already tagged. `gwaio_protocol_killswitch` and
`gwaio_upgrade_colonel` both tag the Colonel's `death_weapon.ground_ammo_spec`, so
a player who holds both hits this.

Co-op per-player tech hits it too. There, `guardianMods` concatenates every viewer's
mods, and two players who hold one card contribute its `tag` twice.

The reference fields that count are the ones `tagSpec` renames: `base_spec`,
`tools[].spec_id`, `ammo_id`, `replaceable_units`, `buildable_projectiles`,
`factory.initial_build_spec`, `death_weapon.ground_ammo_spec`,
`death_weapon.air_ammo_spec` and `spawn_unit_on_death`.

### Pathless mods

```js
var opsWithoutPath = { clone: true };
```

Only `clone` does something useful when applied to a whole spec with no path. It
writes to `specs` directly. Every other op merely returns a new value, so a
pathless mod for it is a silent no-op.

A pathless `clone` is the only way to mint a new spec id. That is why it leads the
op ordering. A mod that names the copy has to find it already in `specs`. Otherwise
`load` returns nothing, and the mod is dropped with
`"Warning: File not found in mod"`. The ordering also means `replace`, `multiply`,
`multiplyOrCreate` and `add` can all target a copy. The ops after them (`merge`,
`push`, `pull`, `prepend`, `wipe`, `tag`) apply to the copy in the order the card
declares them.

## Path segments

A `path` walks into nested spec structure. There are three conventions:

- A **numeric** segment indexes into an array.
- `"+"` **appends**. This is the base game's own convention for adding an array
  element.
- `[layer=<layer>,channel=<channel>]` **selects** every item of an array whose
  `layer` and `channel` equal those values. It is a GWO addition, made for
  `recon.observer.items`.

`specs.mod` resolves a selector against the spec as it stands when the mod
applies, so it sees what earlier op buckets did, such as a whole-array
`replace`. The mod then applies once for each matching item, with that item's
index in place of the selector. A later selector in the path resolves inside
each item. The walk to the selector only reads. A missing segment, a prefix that
is not an array, or no matching item writes nothing and logs nothing, for every
op, so a selector never creates an item or a container. A selector needs both
keys, in that order. Any other form logs `Invalid selector in mod`, and the mod
is skipped.

When an intermediate segment is missing, the walker creates a container. It creates
an array if the _next_ segment indexes into one, otherwise a plain object.
`multiply`, `tag`, and `clone` stop there instead, and to them a `"+"` is always missing
([Creating an attribute that doesn't exist](#creating-an-attribute-that-doesnt-exist)).
The walker treats the leaf segment differently. The leaf is allowed to see a real
"missing" signal, so that ops like `multiplyOrCreate` and `add` can tell "absent"
from "present".

## A modded spec is flattened

The first mod on a spec flattens it: `specs.mod` merges the spec's `base_spec`
chain into it and drops `base_spec`. It reads each base as it stands at that
moment, so a base that an earlier mod changed passes the change down. A child
modded after its base therefore takes the change twice on every key it
inherits: once from the base, and once as its own mod. A key that the child
sets itself is not affected, because the child's value wins the merge.

So a group that names a child and its base lists the child first.
`gwoGroup.commanderAmmo` lists the main gun's ammo
(`base_commander_ammo_bullet.json`, `base_commander_ammo_laser.json`) before
`base_commander_ammo.json`. Both set their own `damage`. They inherit other
keys, such as the `armor_damage_map` that the armour cards create. Ops run in
buckets ([the op table](#the-op-table)), and each bucket keeps the list's
order, so the rule holds for every op. `test/specs.test.js` pins both the
doubling and this order.

`unitCells.expandMods` applies the same rule when it lands one change on
several files: it lands the change on a spec before any of its bases
([`races.md`](races.md), "Capability cells"). Legion's commanders inherit
`l_base.json` and `base_commander.json`, and its Minion inherits the Purger, so
each takes such a change once. Two changes on two files keep the list's order.

The buckets cut across that rule: a child flattened in an earlier bucket does
not get a later bucket's mods on the keys it inherits. A `replace` on a child and a
`multiply` on its base in one call leave the child with the base's old value.
The race retag (`races.commanderModsFor`, `races.unitRetagMods`) is a `replace`
on a stock commander, so every referee site applies it in a second
`specs.mod` call on the same files. The army's mods then reach
`base_commander.json` first, and the retag's flatten copies the changed values.
A second call does not apply the first call's mods again: a file that the
first call flattened has no `base_spec` left to read.

Without a mod, a spec keeps its `base_spec`. The engine then resolves the chain
itself, and a key that the child sets replaces the key of the base. A mod on a
base alone therefore never reaches a child that sets the same key.

## Arrays replace, they do not merge

`_.merge`'s default behaviour for arrays is index-by-index, which is wrong for PA
specs. Arrays here represent **complete lists**: ammo layers, unit type tags, target
priorities. A derived spec's array must therefore fully replace the base's rather
than merge element-wise. An index-by-index merge was the root cause of the
`ammo_id` string/array corruption.

The customiser handles arrays and returns `undefined` for everything else. That
`undefined` falls through to `_.merge`'s default. This is deliberate: objects
_should_ merge key-by-key, which is what `events` and `audio` need.

No defensive `cloneDeep` is needed around this. Specs contain only plain objects,
arrays and primitives. `_.merge` creates a new object without mutating its
arguments. The array replacer clones any array it returns.

## The empty-navigation trap

The game treats any unit with a `navigation` object as mobile, **even an empty
one**. A mod that writes into `navigation` and then removes the value leaves
`navigation: {}` behind, once JSON serialisation drops the now-`undefined` key. A
`merge` of `{}` into a missing `navigation` leaves one too. The result is a
structure wrongly marked mobile, which adds needless Nav Agent load.

A `multiply` of `navigation.*` on a structure never gets this far. It stops at the
missing `navigation` and writes nothing
([Creating an attribute that doesn't exist](#creating-an-attribute-that-doesnt-exist)).

`pruneEmptyNavigation` handles the rest. It must inspect the _file's top-level_
spec. That is why the reference to that spec is captured before the path walk
reassigns `spec` to a nested container. The first path segment (e.g.
`"navigation"`) is always a key of the top-level spec.

Only `navigation` is pruned. Elsewhere an empty object can carry meaning:
`teleportable: {}` makes a unit teleportable, and the Nomad loadout writes exactly
that.

Note that "empty" here means _empty after serialisation_. `JSON.stringify` drops a
key whose value is `undefined`. `navigation` therefore counts as non-empty only if
at least one value survives it.

## Spec caching

Galactic War calls the base game's `GW.specs.genUnitSpecs(units, tag)` once per AI
faction **and** once for the player. Each call re-fetches and re-parses every spec
file it walks. `gw_play/spec_cache.js` is a drop-in replacement that fetches and
parses each file at most once and reuses it across every tag.

The invariant that makes it safe is this: **tag a clone, never the cached pristine
copy.** A failed fetch is deliberately not cached. A later tag can therefore retry
rather than inherit a permanent failure. A spec that fails to fetch or to tag, such
as a file that parses to `null`, is logged and left out of that tag's set, so one
bad file cannot stall the launch. `fetchRaw` hands a caller the pristine
parsed spec through the same cache. `references` lists a spec's untagged references
without touching it. `gw_play/race_cells.js` uses both to read every spec ahead of
the referee, which then fetches nothing twice.

The per-player tech referee generates each viewer's specs through the same cache
too. A co-op launch therefore fetches a spec file once, however many players hold
it. The stock `GW.specs.genUnitSpecs` that it replaced re-fetched all of them per
viewer. `gw_play/referee_game_file_paths.js` does the same for AI unit maps with
`loadMap`, which both referees share. `loadMap` drops a failed read from its
cache and rejects with an `Error` naming the file, so the next Fight reads the
file again instead of inheriting the rejection.

`forEachReference()` carries the field list that the base game's
`gw_specs.js:tagSpec` renames. GWO must keep it in sync with that list. `tagSpec`
and `references` are both walks over it, so the two cannot disagree about what
counts as a reference. Projectiles such as Lob ammo can spawn units when they
expire, so `spawn_unit_on_death` is one of them.

## Stock units without the MLA type

Every MLA builder in the base game, and most class keys in the AI's unit maps,
require `UNITTYPE_Custom58`. An outdated mod can ship a copy of a stock unit from
before that type existed. No builder can then build the unit, and an AI does not
recognise a commander, fabber, or factory that lacks it. In a skirmish only a
server mod has this effect. In Galactic War a client mod has it too, because the
referee sends the client's merged files to the server.

`specFetch` (`gw_play/referee_game_file_paths.js`) passes each spec it reads to
`restoreType` in `shared/mla_units.js`. That adds the type to a stock MLA unit
and logs a warning that names the file. Every army's specs and the race cells read
through `specFetch`, so nothing else in the launch needs to know. It changes the
spec only if all of these are true:

- The path is a stock file in `shared/units.js`, or one of the few MLA units that
  file does not name. GWO sees only the merged file, so it cannot read which types
  the base game gave the unit. The base game also has units with no faction type on
  purpose, such as the Avatar. The module leaves out the files in `units.js` that
  have unit types but not the MLA one.
- The spec has its own `unit_types`. A spec that inherits them needs no repair,
  because its base spec is read and repaired the same way. That is why the module
  covers `base_commander` and no other commander.
- The spec has no other `Custom*` type. A faction may claim a stock unit.

The repair adds the type and nothing else. The mod's other old values stay.

`test/mla_units.test.js` checks the files the module covers against the `stock`
view of `test/fixtures/unit_types.json`. After a harvest from a new PA build, a
failure there names the units to add or leave out. The fixture holds units only, so
it cannot catch an ammo file with unit types, such as the nuke's.

## The lobby overlay

Every client of a Galactic War battle passes through stock's `gw_lobby`, which
mounts the files the referee sent. A client that rejoins a battle passes
through `gw_reconnect_loading`, which does the same with the files the server
sends again. Before it mounts them, each scene's `buildLocalClientOverlayFiles`
rebuilds every army tag from local files with stock `GW.specs.genUnitSpecs`.
For a player tag (`.player`, and each `.player<N>` of per-player tech) it also
applies the saved inventory's mods with stock `GW.specs.modSpecs`. An enemy AI's
tag (`.ai<N>`) gets no mods at all, where the referee applied its AI tech. The
result is mounted over the referee's files.

Stock's `modSpecs` has no `wipe`, `prepend` or `multiplyOrCreate`, and it logs
`Invalid operation in mod` for each of them. It cannot read a selector segment
either: it logs `Invalid attribute encountered` and skips the mod. It has no op order, and it never
lands a mod on race or add-on units. Its `tag` also tags a reference a second
time after a skipped `prepend` (`.player.player`). So a client mounted specs
that differed from the ones the referee built and the server ran, for players
and enemy AIs alike.

`gw_lobby/specs.js`, listed in both scenes, wraps the handler that receives
the files (`gw_config` in `gw_lobby`, `memory_files` in
`gw_reconnect_loading`). It holds the stock handler until it has swapped
`GW.specs.genUnitSpecs` and `modSpecs` for the stand-ins in
`shared/lobby_specs.js`. Stock looks both up on the module when it calls them,
through the loader it chooses (`requireGW` when defined), so the script uses
the same loader. If the modules fail to load, stock runs unchanged.

- For a tag whose `/pa/units/unit_list.json<tag>` the referee sent,
  `genUnitSpecs` resolves `{}` at once, so nothing is fetched. For a player
  tag, `modSpecs` then deletes every file the referee also sent, so the
  referee's copy is the one mounted. What is left is the tag's AI unit maps
  that stock builds and the referee did not send, as before.
- A tag the referee did not send goes to stock's `genUnitSpecs`. A player tag
  of that kind then takes GWO's `gw_play/specs.js` `mod` in place of stock's
  `modSpecs`: GWO's ops and their order, with no race expansion.

The client therefore mounts exactly what the server runs for every army. A
client's own skin mods no longer apply to the units of a battle's armies: the
referee's files win.

## The tech file

In battle, the panel for the unit under the mouse says what tech changed on that
unit, whichever army owns it: `Tech: Health +50%, Damage +25%`. A client cannot
work that out from the specs, because the battle holds only the changed ones. So
the referee writes it down while it applies the tech.

Each army tag gets one file, `/pa/gwo/unit_tech.json<tag>`, in the battle's file
set. It names only the units that tech changed:

```json
{
  "/pa/units/land/tank_light_laser/tank_light_laser.json": {
    "health": 50,
    "damage": true
  }
}
```

A number is the change in percent. `true` means that no one number says it: two
weapons changed by different amounts, or the old value was 0, absent, or not a
number. It is not `null`, because the game drops a `null` from the battle's files
on their way to the clients. One file per tag, not one for the battle, because
the per-player tech referee adds each viewer's files to the host's by key.

`gw_play/unit_tech.js` `apply` stands in for `specs.mod` wherever a pass applies
an army's tech: the enemies, the host, the co-op AIs and Replicate allies, and the
viewers. It hands `specs.mod` a recorder, which hears of each value written, with
the value before it. It therefore sees what the mods did and not what they asked
for. A mod that found nothing to multiply, or two mods that cancel, leave no
trace. These are not tech, so they are not recorded:

- The retag passes. `apply` runs each one after the tech, without the recorder.
- A mod with `exact: true`. That is a conversion, which makes a unit a commander.

A loadout's bonuses are in the same mod list as its cards' and count as tech.

`apply` then finds the units. Most tech lands on a weapon or its ammo, so a unit
has the changes of every file it is made of: `tools[].spec_id`, `ammo_id`,
`buildable_projectiles`, and `death_weapon`. It does not have the changes of
the other units it names (`replaceable_units`, `factory.initial_build_spec`,
`spawn_unit_on_death`), nor of the ammo of a self-destruct weapon where the unit
was made with a death weapon: the Manhattan's names the Dox's ammo. A change to a
base spec reaches each unit below it that does not set the value itself, or set a
list that holds it. When a mod flattens a spec
([A modded spec is flattened](#a-modded-spec-is-flattened)), the recorder first
copies down what the base had changed by then, since the link is gone afterwards.

`RULES` in that file gives a changed path its stat. What a path means can depend on
the file it is in: `build_metal_cost` is the unit's cost in the unit's own file, and
the missile's in a file that the unit builds. `ammo_demand` is a use of energy or of
metal, by the weapon's `ammo_source` before the tech. A path with no rule is
`other`, shown as "Abilities", so a card of another mod still marks its units. These
are dropped: a path that dresses or supports another change, such as a sound or a
muzzle bone; the cost of ammo that the unit does not build, which has no effect; and
`placement_size`, which is changed so that the AI can fit a building in and is not a
bonus. `test/unit_tech.test.js` fails if that hides every unit a card changes.

`shared/unit_tech.js` holds the file's path, the stats' labels, and the text.
`live_game_hover/unit_tech.js` reads a tag's file the first time the player points
at a unit of that tag. A unit's tag is the end of its spec id. A battle outside
Galactic War has no tags, so it reads nothing. A radar blip gets no line.

The same units carry a mark on their strategic icons: a dot for each card or AI buff
that changed the unit, up to four. A card counts once, however many values it
changes, and only if the unit has a stat in the tech file from it. So the recorder
keeps the cards behind each value beside the change to it.

Each mod names its card in `card`, which `specs.mod` ignores:

- `gw_inventory.js` writes the card's id as it applies the card, and numbers the
  hand's second copy and later ones: `gwc_health_air#2`. A Replicated Card counts as
  a copy of the card it names.
- `gw_play/ai_tech.js` writes the buff. Combat is one buff, though it also
  holds the damage and health buffs' mods.
- The Guardians get every player's mods, so `referee_game_files.js` puts the
  player's number in front. Two players' copies of one card count as two.

Mods with no `card` count as one card together. A co-op AI judges a card by comparing
mods, and the same card's number can change when another card goes. So
`shared/coop_ai_cards.js` `keyOf`, which makes the keys it compares, leaves `card`
out.

The game draws a unit with the icon that `si_name` names in its spec, or else its
file's name. `apply` ends by giving each changed unit the icon
`<name>_gwo_tech<count>`. `si_name` comes down from a `base_spec` like any other
value, so `apply` reads every icon before it writes one, and gives each unit that
tech left alone its own name back where it has a base.

No image has that name. `icon_atlas/unit_tech.js` adds a copy of every icon for each
count to the page the game draws its icons from, and puts that count's row of
`tech_mark.svg` on top of the stock image, so the icons of any other mod get a mark
too. Other mods add icons after that script has run, so it adds the copies again on
each change to the list.

The script reads each image to find what it shows, and the mark sits just above it,
over its middle. Race mods give a blank icon to helper units that the player should
not see, such as one that carries a stun. A blank image shows nothing, so its copy
gets no mark. Almost every icon has its middle between two pixels, so each row of
`tech_mark.svg` is an even number of pixels wide: that is why two dots and four dots
have a wider gap in the middle.

Keep the mark small and close to the icon: in a large army the icons overlap, and a
mark that sticks out hides the units behind it. So a higher count adds width and not
height, which hides more. An advanced unit's own icon has a chevron at the bottom, so
the mark stays at the top.

The mark is drawn as every icon is: the game turns yellow into the army's colour
and red into black.

The interface takes a unit's icon from the image named for it, so
`live_game/unit_tech.js` takes the suffix and the count off the names in the battle's
unit data. The suffix is `ICON_SUFFIX` in `shared/unit_tech.js`, and both scripts hold
a copy of it. The highest count is `ICON_LEVELS` there, and the atlas script holds a
copy of that. `test/icon_atlas.test.js` fails if they differ.

## Where to look next

- [`tech-cards.md`](tech-cards.md): where `addMods` gets called from.
- `test/specs.test.js`: the op semantics, pinned.
