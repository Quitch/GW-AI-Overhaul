# Tech cards

Every file under `ui/main/game/galactic_war/cards/*.js` is a tech card. A tech
card is an AMD module that returns an object with a fixed shape.

## The contract

```js
define(["coui://ui/mods/com.pa.quitch.gwaioverhaul/shared/cards.js"], function (
  gwoCard
) {
  return {
    visible: function () { … },
    describe: function () { … },
    summarize: function () { … },
    icon: function () { … },
    deal: function (system, context, inventory, rng) { … },
    buff: function (inventory) { … },
    dull: function (inventory) { … },
    audio: function () { … },
    getContext: gwoCard.getContext,
  };
});
```

| Field                                                              | Required?                                                                                                                                                                      |
| ------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `visible`, `describe`, `summarize`, `icon`, `deal`, `buff`, `dull` | Always functions, on every card.                                                                                                                                               |
| `audio`, `getContext`                                              | On every tech card but two: a legacy exception and `gwc_start.js`. Loadout cards have neither: `gwoCard.loadout()` returns only `buff` and `dull`.                             |
| `keep`, `discard`                                                  | Optional. No card carries either today.                                                                                                                                        |
| `releaseContext`                                                   | Optional. No card carries one today. `shared/deal.js`'s `dealCard` and `gw_start/war_generation.js` call it after `keep`, with what `getContext` returned.                     |
| `hint`                                                             | Optional, loadout cards only: the icon and text of the locked-loadout hover, read by stock `gw_start.js` and `gw_coop_per_player_loadout.js`. `gwoCard.lockedHint` builds one. |

The legacy exception is `gwaio_enable_bot_aa.js`. GWO keeps it for
save-compatibility with GWO v5.9.0 and earlier. The card is deliberately invisible
and undiscardable. It exists only so that old saves that reference it still load.
`gwc_start.js` is the default start that every loadout buffs first. Of the
loadouts, `gwc_start_subcdr` alone adds a `getContext`, and nothing reads what it
returns.

The minion and card-slot redesigns dropped `keep` and `discard`.
`shared/deal.js`'s `dealCard` and `gw_start/war_generation.js` still call `keep`
when a card has it, and stock's `gw_start/gw_dealer.js` calls both. The contract
validator therefore continues to accept them. They are legitimate extension
points, not typos.

`npm run validate:cards` enforces this shape. It checks what `define()` returns. It
does not call `deal`/`buff`/`dull`. It stubs `shared/gw_common`, and skips a card as
`NOT_SHIPPED` when the card depends on any other base-game module absent from this
repo. Today it skips none.

The run prints the live tally. `MIN_CHECKED` is an enforced floor that must never be
lowered to make a run pass. See [`testing.md`](testing.md).

## Which shape to write a card in

The card's family decides which shape to use:

| Family                                 | Shape                               |
| -------------------------------------- | ----------------------------------- |
| Unit upgrades (`gwaio_upgrade_*`)      | `gwoCard.upgradeCard({})`           |
| Loadouts (`*_start_*`)                 | `gwoCard.loadout(CARD, {})`         |
| Anti-tech ammo (`gwaio_anti_*`)        | `gwoCardFactories.antiTechCard({})` |
| Factory cooldowns (`gwaio_cooldown_*`) | `gwoCardFactories.cooldownCard({})` |
| Everything else                        | The object literal above            |

The first four families each have a rigid frame that every member repeats. For an
upgrade, the frame is a slot and a `requires` gate. For a loadout, the frame is the
`buffCount` bank dance. An anti-tech card multiplies armour entries on every ammo
spec and deals through `antiTechDeal`. A cooldown card halves
`factory_cooldown_time` on a factory group and deals while one is held. The factory
carries the frame, and the card supplies only what differs. **Write a new card of
any of these families through its factory**. A card that cannot fit the frame stays
a literal, and several do (see the factory's options, and the notes at the end of
this file).

`upgradeCard` and `loadout` are in `shared/cards.js`, so they are part of the
published API. `antiTechCard` and `cooldownCard` are in `shared/card_factories.js`,
which is not published. Both of them take `name`, `description`, and `icon`. They
also take an optional `chance`, which is a function of
`(inventory, system, context)`. Without one, the anti-tech weight is 40, and the
cooldown weight is 70. An anti-tech card names its `counter` card and its `armour` map, for
example `{ AT_Air: 2, AT_Orbital: 0.5 }`. A cooldown card names its `audio`, its
`factories`, and optionally `requires`, which replaces `factories` as the ownership
gate.

Everything else is a literal because there is no shared frame to lift. The variety of
those cards lives in their `deal` weighting. A factory for them would need an
override for nearly every field. Apply that test to a new family if one appears:
a factory is worth it when the members differ in _data_, not in _logic_. The titan
cards fail it: `gwaio_combat_titans` chains three `flatMapMods` calls.

## `buff` and `dull`

`buff(inventory)` applies the card's effect. `dull(inventory)` runs after every
card's `buff` and removes the units the card forbids. It must not name the units
its own `buff` grants, or it strips them. It cannot undo a mod. Two mod mechanisms
are available. A card may use either or both:

- `inventory.addMods([...])`: unit-spec stat changes. See [`specs.md`](specs.md).
- `inventory.addAIMods([...])`: AI build-order changes. See
  [`ai-pipeline.md`](ai-pipeline.md).

Both go through `gw_inventory.js`. Its `addMods`/`addAIMods` are
`mods().concat(mods)`. That form accepts a **bare descriptor** as readily as an
array. This is why the validators check for a bare descriptor. A card once passed a
single object rather than a one-element array. That card went entirely unvalidated
while production applied it without error.

Ordering matters and is not obvious:

- All `buff()`s run before any `dull()`. `gwoCard.applyDulls` relies on this. It
  also relies on the `""` context of `getTag`/`setTag` resolving to the current
  card.
- `buff()` runs with a units list that `applyCards` has just cleared and refilled
  with only the loadout's own grants. **No other card's units are visible yet**. A
  card that needs to know what else the player holds must therefore test `hasCard`,
  not `hasUnit`.
- `removeUnits` strips _every_ copy of a unit. This is a GWO change to base
  behaviour. A `dull()` that removes a whole group can therefore wipe units that
  other cards granted. The removal also holds for a race player: a removed race
  unit is not fielded as the stand-in of a stock unit still held. A later
  `addUnits` of the same path lifts it ([`races.md`](races.md), "Capability
  cells", "Removed units").
- `applyCards` is asynchronous, and calls its `done` argument when the pass has
  finished. Save the war, or send it to co-op players, only from `done`. Until
  the `dull()`s have run, the loadout's `buffCount` tag is set, and a war saved
  with it loads with none of the loadout's units.

A card's `buff()` and `dull()` also run speculatively, on the host, whenever a
co-op AI player judges the card. See "How AI players judge a card" for what that
asks of them.

## Referee-time cards

The three `gwaio_upgrade_subcommander_*` cards and the Replicate pool's
Replicated Sub Commanders carry an empty `buff`/`dull`. They are markers.
`shared/referee_subcommander_tech.js` reads the live card list while the battle
config is being built. Nothing is written at acquisition time.

That is deliberate, and the reason is `gwc_minion.js`. Its `buff` pushes
`params.minion` into `inventory.minions()`. `params.minion` is the card's **own
persistent params object**. Anything written onto a minion is therefore saved with
the war. A tech bonus applied there would survive the discard of the card that
granted it, and would compound across battles. Both referees therefore copy before
they apply:

| Path                                    | Copy                                                      |
| --------------------------------------- | --------------------------------------------------------- |
| Host, `gw_play/referee_config_setup.js` | `_.cloneDeep(liveAlly)` per ally                          |
| Viewer, `gw_play/per_player_tech.js`    | `params.resolvePersonality(minion)`, a new one per minion |

The mutators write in place and return their argument. The copy is therefore the
callers' responsibility. Both copies have a regression test. The test asserts that
the saved minion is byte-identical after two battles. See
[`testing.md`](testing.md).

## Deal weighting

`deal(system, context, inventory, rng)` returns `{ chance, params }`. `chance` is a
weight, not a percentage. A higher weight means the dealer is more likely to offer
the card. `chance` is a number, or a numeric string such as `"50"` that counts as
its number. Any other type, or a value that is not a finite number above 0 (0, a
negative, `NaN`, or `Infinity`), means the card is not dealt. The dealer never
writes to the object `deal()` returns, so `deal()` may return the same object every
call.

`rng` is **optional**. GWO's dealer supplies it as a seeded stream keyed by the
card's own id. `shared/deal.js dealCard`, the dev cheats and any third-party dealer
pass nothing. A card that draws must therefore use `_.sample`/`Math.random` when
`rng` is absent. Use `gwoCard.uniqueValue(rng)` for a `unique` marker rather than a
direct `Math.random()` call. `gw_inventory.hasCard` tests `!card.unique`, and a
seeded zero would permanently stop that card from being dealt again for that seed.

**`chance` must not depend on `rng`.** The dealer calls `deal()` on _every_ card in
the deck for _every_ card of a hand, and keeps one result. Only `params` may
therefore be random. A random `chance` would make the weighting depend on how many
times the dealer speculatively dealt the card. Keying per card id is what makes
those speculative calls free: a draw added or removed inside one card cannot move
any other card's result. See [`galaxy.md`](galaxy.md), "Play-scene streams".

`shared/cards.js` provides the shared shapes so cards do not each invent their own:

| Helper                                            | Use                                                                       |
| ------------------------------------------------- | ------------------------------------------------------------------------- |
| `startCard()`                                     | A loadout card: `chance: 0`, `allowOverflow: true`. Never randomly dealt. |
| `upgradeDeal(available, chance)`                  | Standard upgrade. `chance` defaults to **60**.                            |
| `conditionalDeal(available, chance)`              | Weight if available, 0 if not.                                            |
| `commanderWeight(inventory, chance)`              | Scales with retinue size, capped at `chance * 2`.                         |
| `subcommanderWeight(inventory, chance)`           | 0 until you field one, then full base weight, capped at 90.               |
| `navalWeight(inventory, chance, dryChance)`       | Full weight only when planets flood.                                      |
| `basicTreeWeight(inventory, chance)`              | Three tenths of the weight once you hold an advanced land or air factory. |
| `floodsPlanets(inventory)`                        | The flooding test `navalWeight` uses, for a card that gates on it.        |
| `heldInWar(inventory, cardId)`                    | The player, the host, or any other player in the session holds the card.  |
| `warFloods(inventory)`                            | The battle's planets flood, whoever holds the flooding card.              |
| `playerIsCluster(inventory)`                      | The player picked Cluster. Read the passed inventory, not the host's.     |
| `hasAdvancedFabber(inventory)`                    | The player holds an advanced fabber, bar a Cluster player's Colonel.      |
| `antiTechDeal(inventory, base, excludedId)`       | The `gwaio_anti_*` counter-tech shape.                                    |
| `travelledShort/Moderate/Far(system, context, n)` | Distance-gated availability.                                              |

`upgradeDeal` tests `chance` for `undefined` rather than for falsiness. A caller that
legitimately computes a weight of 0 (as `navalWeight` can) therefore gets the 0 it
asked for, not the 60 default.

`hasAdvancedFabber` reads the held units: `gwoGroup.fabbersAdvanced`, which leaves
the combat fabbers to `gwoGroup.fabbersCombat`. Cluster makes the Colonel a Sub
Commander that builds only what a commander builds (`faction/cluster_setup.js`), so
for a Cluster player it does not count. `hasT2Access` reads the held cards against
`model.gwoCardsGrantingAdvancedTech` instead. Advanced Defense Technology, Titan
Tech, and Planetary Radar Tech deal on either, because a Fabrication Upgrade Tech
lets a basic fabber build advanced structures, the Ragnarok and the Planetary Radar
among them, without granting an advanced fabber.

An upgrade card is the whole contract built from a handful of values.
`gwoCard.upgradeCard(options)` returns it:

```js
return gwoCard.upgradeCard({
  name: "!LOC:Ant Upgrade Tech",
  description: "!LOC:Ant Upgrade Tech adds splash damage to the light tank.",
  icon: "coui://ui/mods/com.pa.quitch.gwaioverhaul/gw_play/img/tech/gwc_vehicle_upgrade.png",
  audio: "/VO/Computer/gw/board_tech_available_ammunition",
  requires: gwoUnit.ant,
  buff: function (inventory) {
    inventory.addMods(
      gwoCard.mods(gwoUnit.antAmmo, "replace", { splash_damage: 63 })
    );
  },
});
```

That card is visible. The dealer deals it through `upgradeDeal` once `requires` is
fielded (`gwoCard.fieldedUnits`: held, or brought by a held unit for a race). `withSlot` describes it. It is buffed with the extra slot before `buff` runs.
The other options are:

- `unless` names a card that withholds it.
- `chance` is a weight or a function of the inventory.
- `available(inventory)` or `deal(...)` replace the test or the whole deal.
- `describe` replaces the description.
- `slot: false` drops the slot for a card the referee applies.

### A card must be worth something to whoever is offered it

A card offered to a player who owns none of the units it affects is invisible waste.
The dealer spends a hand slot and a system's reward on it. The tooltip greys out
every unit it names. Nothing in-game reports the problem. So **a card is dealable
only if the player can own at least one of the units it affects**. There are three
routes:

1. Every affected unit is in the guaranteed set that `gwc_start.js` grants. This is
   why the naval, radar, teleporter and basic-defence cards need no gate at all.
2. `deal()` gates on ownership. It uses `gwoCard.hasUnit(inventory.units(), …)`
   through `conditionalDeal`, `upgradeCard` (which reads `gwoCard.fieldedUnits`, so
   a race unit counts), or an early `missingAllUnits` test that returns
   `chance: 0`.
3. The card's own `buff()` grants them. This is what exempts the `gwc_enable_*`
   unlock cards. Their whole purpose is to be offered to a player who has none of
   the units.
   They deal while `gwoCard.missingObtainableUnit(inventory, group)` is true.
   It skips the units in `inventory.removedUnits()`, which a held card's `dull()`
   removed, so a card that would add nothing is not dealt.
   `gwoCard.missingUnit` is deprecated. It reads only `units()`, so it counts a
   removed unit as missing, and it stays exported only for card mods that still
   call it. To ask whether the player lacks a unit, use
   `!gwoCard.hasAllUnits(inventory.units(), group)`.

Gate on the same units that the card's `card_units.js` entry declares. That entry is
the list the tooltip shows, and where the two differ, one of them is wrong.
`gwaio_cooldown_orbital` is the cautionary case. It halves a cooldown across both
orbital factories, but the Orbital Launcher has no such field. The card therefore
did nothing at all for a player without the advanced factory. Only its
`card_units.js` entry named that factory.

A race player narrows this further. The deal withholds a card whose `card_units.js`
entry names no unit that stands for a unit of the race. It also withholds every
`_upgrade_` card but the commander's, and every card whose entry's `races` list
leaves the race out, such as Killswitch and Planetary Radar
(`cards_deal_helpers.raceCanDeal`). Cards
keep naming vanilla units, and the unit's capability cell and job decide. An entry's `races` list
takes the place of the `_upgrade_` rule for its card
(["Which races a card reaches"](#which-races-a-card-reaches)).

A card whose entry names a race or add-on unit is written for that race:
the `_upgrade_` rule does not apply to it. When the entry names only
such units, the card is dealt only to players whose race fields one, MLA players
included. An entry that also names a stock unit is dealt through either half. The gate reads the race; whether the player holds the unit is the card's
`deal` to test, with `gwoCard.fieldedUnits`. See [`races.md`](races.md),
"Capability cells".

The tooltip shows that same entry translated for the race: the race units each
named vanilla unit stands for, and the race or add-on units it names that the
race fields. It never shows a second, race-written list. See [`races.md`](races.md).
The tooltip names units by group and cell, not by what each mod lands on. A
unit whose only change `specs.mod` skips ([`specs.md`](specs.md), "Ammo-cost
mods") is therefore still listed.

`test/card_deal_unit_gate.test.js` enforces this in both directions. A card must not
be dealable to a player who owns none of its units. A card must be dealable to a
player who owns all of them, and to a player who owns only one of them. The test
lists each unit that does not open its card alone, with the reason. An unlock
card's `buff()` grants every unit its entry names, so it must be dealable to a
player who owns none of them. The test lists each unlock card that waits for
another unit instead, with the units that open it. A new card with no
`card_units.js` entry fails the test unless it is a loadout or is listed in
`gwoCardsWithoutTooltip`.

`commanderWeight` scales because these cards mod `base_commander`, the spec that
every Sub Commander inherits. One card buffs your whole retinue. Retinue size rather
than distance travelled therefore decides its worth. Cluster is exempt: its
subcommanders are not commanders.

`subcommanderWeight` opens at _full_ base weight the moment you field one. It does
not creep from near-nothing the way a bare `minions * n` does. The earlier form kept
offering a card that just became useful at a throwaway weight.

`navalWeight` reserves full weight for the two states that flood every planet fought
on: a naval start, or Tsunami tech. A player who owns ships cannot always use them,
and most generated systems have little water. Elsewhere the dealer therefore offers
the card proportionately less, and does not withhold it outright.

Orbital Bombardment Tech dries every planet, so its `dull` removes `gwoGroup.naval`.
That closes each naval card that gates on a ship or a naval factory. Anti-Ship Ammo
Tech and Torpedo Launcher Upgrade Tech gate on neither, so they test for the card
themselves. So do the five fleet-wide techs: the `dull` leaves the Squall to a player
with Wyrm Upgrade Tech, whose bombers launch it, and the Squall is in
`gwoGroup.navalMobile`. `hasT2Access` does not count the two naval cards on
`model.gwoCardsGrantingAdvancedTech` while it is held. `test/naval_cards.test.js`
sweeps these rules, and checks that Tsunami Tech counts every naval card.

The battle floods or dries its planets when any player in a co-op war holds the
card, and water wins. So Orbital Bombardment Tech and the flooding cards test the
whole war (`heldInWar`), and not the player's own hand. That test runs when a hand is
dealt. Two players can still come to hold both kinds of card: each is offered one in
the same exploration, or a player joins later with the Naval Commander. The holder of
Orbital Bombardment Tech then has no ships on planets with water, until they delete
the card. The `dull` cannot test the war, because the host's cards are first applied
while the war loads, before `model` exists.

`basicTreeWeight` is for the basic air, bot, and vehicle trees. They rescue a player
whose loadout has no good factory. An advanced air, bot, or vehicle factory
(`gwoGroup.landFactoriesAdvanced`) does that better, so from then on a basic tree
mostly takes the place of a better card in the offer. An advanced naval or orbital
factory does not count: many planets have no water, and orbital units alone win few
battles.

### A deal that arrives late, or empty

`chooseCards` is async. By the time it resolves, the exploration that started it may
be over. A recorded deal is a standing obligation to every co-op viewer: a catch-up
hand for an offer never made. A stale deal must therefore not be recorded.
`cards_deal_helpers.explorationStillLive` tests the three ways `gw_game.js` can end
an exploration:

- `winTurn`: the turn state is no longer `explore`.
- `move`: the current star is no longer the one dealt to.
- The star's own state: `hasCard` is false.

A deal can also produce nothing: every card in a small third-party deck may be held,
withheld for the player's race, or refused by its own `deal()`. Stock offers no way
out of `explore` but a win. The acting client therefore ends the turn itself when
`explorationDealtNothing` says so. It never does so on a replayed host action, whose
own `win_choice` follows it.

### Distance thresholds

The `travelled*` wrappers ask one question at three escalating cutoffs: "is this
system distant enough, relative to how many systems the galaxy has, that a player
could plausibly have skipped this tech tree so far?"

The threshold tables are indexed by galaxy-size tier and have **nine** entries: the
base game's five sizes plus the four that Bigger Galactic War adds. The last entry
also covers anything larger. The tables are centred so that each branch fires for a
roughly consistent share of stars at every size (short ~45%, moderate ~30%, far
~18%).

`farForSize` is exported for cards that need a bespoke table, but no card needs one
today. Prefer the wrappers, which keep the tables private. `numberOfSystems` is
passed in rather than imported so that this module imports only pure modules
(`shared/races.js`, `shared/unit_cells.js`, `shared/units.js`,
`shared/unit_groups.js`, and `shared/unlock_hold.js`). Every card transitively depends on
`shared/cards.js`. An import of `shared/gw_common` here would make the whole card
set unloadable under the test harness.

## Loadouts

Loadout cards are the war-start choice. Their ids live in one place,
`shared/loadout_ids.js`. The file splits them three ways: loadouts available from
the start, base-game loadouts unlocked by a war win, and GWO-added loadouts unlocked
the same way.

`loadout_ids.js` holds the ids and nothing else. `loadouts.js`, which builds the
picker's cards from them, requires `shared/gw_common`, and at load it seeds
`model.gwoStartingCards` and `model.gwoNewStartCards` with GWO's loadouts. It
reads `model.makeKnown` and the banks only in `startCards`.

A treasure planet's loadout is drawn from those same unlockable ids. The draw
happens at exploration rather than at war creation, and from the acting player's
own locked pool. See [`coop.md`](coop.md), "Treasure loadouts".

Every loadout's `buff` and `dull` are the same frame.
`gwoCard.loadout(CARD, options)` returns the pair:

```js
var loadout = gwoCard.loadout(CARD, {
  bank: gwoBank, // GW.bank for a base-game loadout, a mod's own bank otherwise
  start: GWCStart, // cards/gwc_start, buffed first
  apply: function (inventory) {
    inventory.addUnits(gwoGroup.airBasic);
  },
  dulls: [gwoUnit.inferno], // or a function of the inventory; optional
});
```

The first buff of each `applyCards` pass runs `start.buff` and then `apply`:
`dull` clears the count the buffs keep, so the next pass starts over. A later
buff of the start card in the same pass only adds the card slot
(`repeatSlot: false` drops that). A loadout that is not the inventory's first
card adds its slot and goes to `bank`. A loadout won at a treasure planet never
gets there, because it is banked without entering the inventory. One does in a
war saved before v6.8.0, after `cheats.testCards` or `cheats.giveCard` deals
one, and when a co-op AI scores a loadout hand, which puts the candidate first
(`gw_play/coop_ai_effects.js`). `always(inventory, params)` runs on every buff
of the start card, for work that must repeat. `params` is the card's saved
params. `dull` is `applyDulls` over `dulls`. `gwoCard.lockedHint(description)` is
the `hint` a locked loadout shows.

Retiring a loadout is one edit to `loadout_ids.js`: dropping the id removes it from
the picker, the treasure pool and the deck at once. A `gwc_` shadow is then deleted,
and stock's copy takes over for a saved war on it. A GWO-authored card has no stock
copy behind it, so the card file and everything its `buff` reaches stay on disk;
otherwise a war started on it loses its starting units on the next `applyCards`.
`gwaio_start_ceo` is the example.

Unlocks and victory badges live in `localStorage` under `gwaio_`-prefixed keys.
Badge indices run from **-1 (Beginner)** so that Casual is 0. See the `loadoutIcon`
switch in `shared/cards.js`, and `gw_war_over/stats.js`. `stats.js` reads tiers from
the difficulty data rather than restating them. A renamed or inserted tier therefore
cannot silently shift everyone's badge history.

## The Replicate pool

A Replicate star ([`galaxy.md`](galaxy.md), "Replicate stars") pays out from a
pool of its own. `shared/replicate_pool.js` lists GWO's pool cards, and a card
mod can add its own ([below](#cards-a-mod-adds-to-the-pool)). No deck holds
GWO's: they are not in `deck_ids.js`, `decks.js` or `deck_mods.js`, so the
war's deck never deals them and the TECHS picker never lists them.
`gw_play/cards.js` loads the pool with `setupGwoDeck`, as it loads the deck, into
a deck of its own, and hands both to `cards_dealer.js`. `chooseCards` deals from
the pool when its request carries `pool: true`, and from the deck otherwise. Two
callers set it, each for a star in `gwaio.replicateStars`: `model.explore`
(`cards_explore.js`), for the host's own offer, and `pendingHandFor`
(`cards_coop_deal.js`), for each co-op viewer's and co-op AI player's.

A Replicate star carries no pre-dealt card, as the treasure planet carries
none. The AI stars' deal (`cards_ai_star_deal.js`) and the viewers' star cards
(`cards_coop_star_cards.js`, `starNeedsViewerCard`) skip it, so the whole offer
comes from the pool.

The offer has the size it has at any star, from `cardsOfferedCount`: 3, plus one
each for a full hand, the Lucky Commander, and the pool's Replicated Offers card.
Replicated Offers adds its card at every star, not only at Replicate stars. Each
of GWO's pool cards deals at the one weight, `replicatePool.CHANCE`. The dealer
never offers one card twice in a hand, so a pool with fewer dealable cards than
the offer deals a short hand. Empty Slots carries `unique`, as Additional Data
Bank does, so it is dealt again at the next Replicate star. Replicated Card
carries `unique` too. Each other GWO pool card is dealt only while it is not
held.

A Replicate star's offer is never rerolled. `cards_deal_helpers.rerollsOffered`
is false there, and every reroll reads it:

- `model.explore` closes the rerolls as the deal starts.
- In `cards.js`, `model.rerollTech` refuses, `restoreExploreSaveRerolls` keeps
  the rerolls closed after a reload, and a viewer's offer opens no reroll.
- `rerolledHandFor` (`cards_coop_reroll.js`) refuses. It deals both a viewer's
  reroll and a co-op AI player's.
- The co-op AI driver's `rerollsOffered(starIndex)` gives the AI no reroll to
  decide on ([`coop.md`](coop.md), "AI players' tech").

Replicated Sub Commanders is dealt only to a player with a Sub Commander, as Sub
Commander Duplication Tech is, at the same weight (`replicatePool.chanceIf`).
`applySubcommanderDuplicationTech` counts one Commander for each Sub Commander
army, plus one for each of the two cards, so both together give three. The
host's battle config gives the army that many commander slots, and the
per-player referee fields that many armies for a viewer's or a co-op AI player's
Sub Commander. The war panel shows the count, as "x2" or "x3".

Replicate Sub Commander adds a Sub Commander that fights as Replicate
(`shared/replicate_ally.js`). Its record is a copy of the player's faction's
Absurd Sub Commander, named Replicate, with `race: "replicate"` and Replicate's
commander. Its `buff` pushes the record into `inventory.minions()`, as
`gwc_minion.js` does, but adds no unit: the player cannot build Replicate's
commander.

- It fights on a spec tag of its own: `.ai_replicate` and the holder's tag
  without its dot, so `.ai_replicate_player` for the host and
  `.ai_replicate_player0` for the first viewer. The tag starts with `.ai`, so
  `referee.js` adds its unit list to the battle's. `referee_game_files.js`
  writes every unit on that tag, then the holder's spec mods, which
  `races.modsFor` carries onto Replicate's units by cell, as it does for a race
  army. `replicateAlly.modsOf` first leaves out each mod on a file in the
  folder of the factory or the Grug that Replicate Technology lends (see
  below): the two units, the factory's build arm, and the Grug's weapons,
  ammo, and build arm. Those files are in MLA's groups, so without that a
  card would change them twice: once by name and once by cell.
  `replicateAlly.childFirst` then puts each spec's mods before its base's.
  The Combat Grug's base is the Grug, and `specs.mod` flattens a spec from
  its base as it stands at the spec's first mod ([`specs.md`](specs.md), "A
  modded spec is flattened").
- It reads Replicate's tree at a path of its own,
  `getSubcommanderPathForViewer` with that tag, written with the holder's AI
  mods. Only Titans carries Replicate, so it runs Titans whatever the war's
  brain.
- The Sub Commander cards apply to it as to any other Sub Commander, on the
  host's path and on the per-player path.
- Its commanders land on the player's planet (`on_player_planet`), because
  Replicate cannot leave its planet.
- The host's referee, the per-player referee, and a co-op AI player's set-up
  each field the Replicate Sub Commanders their player holds. Each player's
  spec plan and the Cluster check leave it out, because it has its own tag and
  tree.
- It is not dealt in a war whose planets flood: when the player, the host, or
  a connected player holds Naval Start or Tsunami. Replicate has no naval
  units. A flooding card taken after it is not refused.

Replicated Card is a copy of one card the player holds, picked at random when
it is dealt. Its record is `{ id: "gwaio_replicate_copy", copy, unique }`, with
the copied card's name and icon (`copyName`, `copyIcon`) read when it is dealt,
so the view loads no other card to show it.

- `shared/replicate_copy.js` decides what stacks: a `multiply` mod by a number
  other than 1, an `add` mod of a number other than 0, a rise in `maxCards` of
  more than the one slot a card makes for itself, and a Sub Commander. Other
  ops, a string `add`, unlocks, and AI mods do not.
- Every apply records what each card's `buff` added in the inventory's
  `gwoCardEffects`. It is not enumerable, so no save or copy carries it. A card
  whose `buff` throws records nothing. `getContext` offers each held card that
  added a stacking part, never the hand's first card, the loadout. It never
  offers Add Card Slot or Empty Slots, or any other hidden card that adds more
  than its own slot. Those cards are hidden so that they cannot be discarded,
  and a copy can be discarded, which would leave the hand over its slots. A
  card is hidden as `gw_play/cards.js` shows it: unless its `visible` is `true`
  or returns true for its params. A card with no `visible` is hidden, and so is
  one whose `visible`, `describe`, `summarize`, `icon`, or `audio` throws for
  its params. A copy of a copy copies the original, and each
  distinct card is offered once, however many copies of it are held.
- `gw_inventory.js` applies a copy as the card it names, with that card's params
  and tag context, in `buff` and in `dull`. It then takes back all but the
  stacking parts: the units, the AI mods, the other mods, the tags, and any fall
  in `maxCards`. A copy outlives its original. `hasCard` skips a copy, as it skips
  any `unique` record, so the copied card still counts as held once.
- A co-op AI player's deal and `chanceOf` load the applied save with
  `coopAiEffects.dealInventory`, which carries what each card added.

Self-Replicating Fabricators and Replicate Technology write build lists, which
`shared/replicate_build_lists.js` holds. A list names units by their unit types,
so each list serves one race, and each card names the races it has a list for
(`races` on its `card_units.js` entry). Each card has MLA's list, and one each
for Legion, Bugs, and Exiles (`RACE_OWN_KIND` and `FABBER_RACES`,
`RACE_STRUCTURES` and `TECH_RACES`). A player of any other race is dealt
neither card. Each card's `buff` reads the race from the inventory
(`races.raceOf`). Every change they make is `stockOnly`, and a `stockOnly`
change is kept only where the army holds the file.

- Self-Replicating Fabricators adds to each fabricator's `buildable_types` an
  expression that matches that unit and no unit of a race or add-on. It covers
  each unit of `gwoGroup.fabbers` that has a build list: the ten plain
  fabricators, the Stitch, the Mend, the Barnacle, the Colonel, and the Grug.
  The Angel has no build list. A Cluster player's Colonel is a Sub Commander,
  which nothing may build, so the card skips it for that player. Rapid
  Deployment's fabricators already build fabricators, so the card is not dealt
  to a player who holds that loadout (`gwaio_start_rapid`).
- A race's list covers every mobile builder the race fields that has a build
  list: its fabricators, its combat fabricators that build (Legion's Guardian
  and Remora, Exiles' Hyena), and the Colonel, which a race army keeps under its
  own unit-type bit. Exiles' list also has MLA's orbital fabricator, which
  Exiles' launcher builds. Bugs' Foragers have no build list. Bugs' landed
  orbital fabricator is left out: it is a form of the orbital fabricator, and no
  factory builds it. Exiles' two vehicle fabricators are left out: they carry
  `NoBuild`, so no build bar offers one, and the Hover Fabricators took their
  place. An entry for a unit the player has not unlocked is dropped. Every
  change is `stockOnly`, so the card's tooltip lists the units the card changes
  and no stand-in ([`races.md`](races.md), "Capability cells"). For an Exiles
  player it leaves out MLA's orbital fabricator, which the card also changes.
- A race's Colonel entry is a `replace`, not an `add`: the Colonel's own kind,
  then its stock build list (`COLONEL_BUILDS`, which a test holds to the
  fixture's copy). The order matters. In game (build 124755), a unit had no
  build list at all when its expression began with a clause that ended on a
  unit type no unit of the army carried. The PA dev team confirmed the cause
  from the engine's code (their issue 2237): at such a type in the first
  clause, outside parentheses, the engine stops and never reads the clauses
  after it. A Legion army holds no `Custom58` unit, so a clause added after the
  stock list, which ends on `Custom58`, left a Legion Colonel able to build
  nothing. With the own kind first, it builds a Colonel. Build 124761 has the
  fix, checked in a battle with Legion. Keep the order until every build that
  players have carries it. The entry is `raceOnly`
  (["Which races a card reaches"](#which-races-a-card-reaches)): every race's
  Colonel is the one stock file, and The Guardians take every player's mods
  ([`coop.md`](coop.md), "Before The Guardians"). Without the flag, a Legion
  player's `replace` also landed on the Guardians' Colonel in a war of another
  race, over that race's entry or over Rapid Deployment's list, which is the
  one other card that replaces this list. No race player holds Rapid
  Deployment, so the two never meet in one hand.
- Replicate Technology unlocks Replicate's factory (`factory_1`) and Grug
  (`r_grug`). The factory gains the unit types that the basic factories carry,
  except `Basic`: `Custom58`, `CmdBuild`, and `FabAdvBuild`. A unit that can
  build a basic factory can therefore build this one too, on a metal spot
  (Replicate's `feature_requirements`), and a loadout or card that changes who
  builds the basic factories changes who builds this one. Rapid Deployment's
  advanced fabricators build it and its basic ones do not, and the orbital
  fabricator builds it with the Orbital Fabrication Bot upgrade or Deep Space
  Commander. `test/replicate_build_lists.test.js` checks the rule for those
  three, for Cluster, and with no loadout. The factory builds Grugs alone. The
  card pushes `Custom48`, a unit-type bit that no other unit carries, onto MLA's
  versions of Replicate's eight structures, and the Grug builds
  `Custom48 & Custom58`. An expression without the marker also matches other
  units: the Unit Cannon, Second Wave's Pounder, and Section 17's Energy Coil.
  The Grug builds only the structures the player holds, because the battle's
  unit list holds only those.
- For a race player the factory gains the race's unit-type bit in place of
  `Custom58`, and the Grug builds `Custom48` and that bit. The race's basic
  factories carry the same three types, so the rule for who builds the factory
  holds: the race's Commander and fabricators do, and its combat fabricators and
  the Colonel, whose build list still names `Custom58`, do not. The marker goes
  onto one unit of the race for each of the eight that the race has one for
  (`RACE_STRUCTURES`), picked by hand. The cells cannot pick them: several race
  units stand for the Single Laser Defense Tower, among them forms that nothing
  builds and add-on units, and Exiles' long artillery, the Lamya, is typed
  `Factory`, so the Holkins stands for the Anti-Ballistics instead. Legion:
  Shredder, Gustav, Spoiler, Radar, Jackal, Sky Bridge, Tola, Clot. Bugs: Light
  AA Turret, Holkins, Boomer Egg, Radar, Needle Turret, Teleporter, Umbrella,
  Urchin. Exiles: Harper Turret, Lamya, Radar, Ambush Turret, Teleporter,
  Umbrella, Wall. Exiles have none for the Land Mine: the Hail lays theirs, and
  the build bar has no place for it, so a player could not order one. A race
  player fields each when they hold the MLA structure it stands for, except the
  Lamya, which the Unit Cannon stands for. While the Ambush Turret is disabled
  ([`races.md`](races.md), "Exiles"), the player has no file for it, and the
  Grug builds one fewer. The tooltip lists the factory, the Grug, and the units
  the card marks, because every change is `stockOnly`.
- `races.js` lends the factory and the Grug to the same races
  (`borrowsReplicate`; [`races.md`](races.md), "Replicate").
  `test/replicate_build_lists.test.js` checks that the two lists of races
  agree. Exiles ships its own radar, teleporter, and Umbrella at Replicate's
  paths, so an Exiles player's marker also lands on those three specs of a
  Replicate Sub Commander. Nothing in that army builds `Custom48`.
- Replicate puts the factory and the Grug on tabs of their own, `grug` and
  `gruglike`. Build Bar Tabs shows one race's tabs at a time, picked by the
  tab's prefix (`L_`, `bug_`, `t_`, or none for MLA), so a race player's bar
  opened on a page that held only the factory.
  `live_game_build_bar/replicate_tabs.js` adds the race's prefix to both tabs
  when the player's Grug builds that race's structures, before the build bar
  reads the tabs. Exiles' own radar, teleporter, and Umbrella sit on
  Replicate's `build` tab or on Exiles' tabs, whichever mod's `shared_build`
  script runs last, so an Exiles player can still page between two races.
  The script's `RACE_PREFIXES` copies Build Bar Tabs' race prefixes, so a new
  race prefix needs adding there too. A Build Bar Tabs page for Replicate
  needs the script rethought instead: a tab that already carries a listed
  prefix is never renamed, so adding Replicate's prefix to the list would
  leave the factory on Replicate's page. A Build Bar Tabs release that opens
  the bar on the page that holds most of the selection
  ([Ferret-Master/build-bar-tabs#1](https://github.com/Ferret-Master/build-bar-tabs/issues/1))
  does not make the script redundant: without it, that page would be the
  race's, and the factory would still sit alone on the MLA page.
- Replicate Technology replaces the two build lists, and Self-Replicating
  Fabricators adds to them. `specs.mod` runs every `replace` before every `add`
  ([`specs.md`](specs.md), "The op ordering"), so a player who holds both cards
  gets a Grug that builds Grugs, in either order of the hand.

The pool has no card that adds metal to a planet, because raising a planet's
`metalDensity` and `metalClusters` does not scale its metal spots. At 1.5 times
both values, the system editor's full preview gave 84% more spots on one planet,
186% more on another, and 47% fewer on a small lava planet.

The other pool cards reach races as any card does. Protocol: Replication's
`card_units.js` entry is `gwoGroup.mobile`, which holds no commander, and the
card mods the same group. The rest change no unit, so they are in
`gwoCardsWithoutTooltip`. A co-op AI player judges a pool card through
`cards_coop_ai_tech.js`, which looks a card up in the deck and then in the pool.

### Cards a mod adds to the pool

A card mod adds a card to the pool by pushing its id onto
`model.gwoReplicateCards` in `gw_play`. `setupReplicateCards` (`shared/deal.js`)
reads the global when `gw_play/cards.js` builds the pool, at the same time as
`setupGwoCards` reads `model.gwoCards`. It puts the mod's ids after GWO's, and
keeps only the first of a repeated id, because `setupGwoDeck` indexes by
position. A module that fails to load, or that returns nothing, costs one card
and is logged by id, as in the deck.

- The card deals at the chance its own `deal` returns. `CHANCE` in
  `shared/replicate_pool.js` is published for it: a card that requires the
  module and returns `{ chance: replicatePool.CHANCE }` deals at the weight of
  each of GWO's pool cards, and follows that weight if GWO changes it. Each mod
  card with a chance lowers the chance of drawing each of GWO's.
- It is offered only at a Replicate star, and that offer is never rerolled.
- Replicated Card can copy it once it is held, when its `buff` adds a part that
  stacks (above).
- `pendingHandFor` deals it to co-op viewers and co-op AI players, as it deals
  GWO's pool cards.
- No deck holds it, so no other star deals it and the TECHS picker does not
  list it, unless the mod also pushes it onto `model.gwoCards`. Both then deal
  it, at the one chance its `deal` returns.
- It needs an entry in `model.gwoCardsToUnits`, or a place in
  `model.gwoCardsWithoutTooltip`, as any card does. The pool's deal applies the
  same race gate (["Which races a card reaches"](#which-races-a-card-reaches)).

## Third-party card mods

Part of this mod is a public API. The sibling
[New-GW-Cards](https://github.com/Quitch/New-GW-Cards) template is the starter kit
for third-party card mods. It documents this surface in its own README and card
templates.

A renamed or dropped part of the API breaks every mod written from that template,
and breaks it **silently**. A card that reads a helper GWO no longer exports just
gets `undefined`. A global GWO stops reading simply has no effect. If you change any
of it, update that repo in step.

`test/modder_api.test.js` pins the whole surface. It includes a check that the
globals below are _adopted_ rather than assigned over. A mod's scene script runs
synchronously at scene load. It therefore always pushes before GWO's own `requireGW`
callbacks run. A bare assignment in place of an `_.isArray(...) ? ... : []` guard
silently discards everything the mod registered.

| Global                         | Scene                     | Read by                                                                                                                                    |
| ------------------------------ | ------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------ |
| `gwoCards`                     | play                      | `shared/deal.js` `setupGwoCards`                                                                                                           |
| `gwoReplicateCards`            | play                      | `shared/deal.js` `setupReplicateCards`                                                                                                     |
| `gwoCardsToUnits`              | play                      | `gw_play/card_tooltips.js`, the deal gate                                                                                                  |
| `gwoCardsWithoutTooltip`       | play                      | `gw_play/card_tooltips.js`                                                                                                                 |
| `gwoCardsGrantingAdvancedTech` | play                      | `shared/cards.js` `hasT2Access`                                                                                                            |
| `gwoSpecs`                     | play                      | `referee_game_files.js`, the per-player referee                                                                                            |
| `gwoNewStartCards`             | start, play, coop loadout | `shared/loadouts.js`, `treasure_loadouts.js`, `cards_coop_ai_tech.js`, `host_loadouts.js`, `loadout_race_badges.js`                        |
| `gwoStartingCards`             | start, play, coop loadout | `shared/loadouts.js`, `treasure_loadouts.js`, `cards_coop_ai_tech.js`, `host_loadouts.js`, `loadout_race_badges.js` (each entry's `races`) |
| `gwoStarCardsWhichBreakAllies` | start                     | `gw_start/war_generation.js`                                                                                                               |
| `gwoLoadoutsAiCannotUse`       | play                      | `cards_coop_ai_tech.js`, when an AI is added                                                                                               |
| `gwoLoadoutBanks`              | start, play, coop loadout | `shared/loadout_banks.js`                                                                                                                  |
| `gwoDecks`                     | start, play               | `shared/deck_mods.js`                                                                                                                      |
| `gwoRaces`, `gwoAddons`        | start, play, coop loadout | `shared/race_mods.js`, `gw_play/races.js`                                                                                                  |
| `gwoLaunchProgress`            | play                      | other mods: GW Server Mods calls `stage()`                                                                                                 |

The public API goes beyond the globals. The helper names that `shared/cards.js`
returns are equally published. So are the **key** names in `shared/units.js` and
`shared/unit_groups.js`, and the signature of
`deal(system, context, inventory, rng)`. The values behind those keys are not
published. Re-point a unit path whenever the base game moves a file. The name
`CHANCE` in `shared/replicate_pool.js` is published too, so that a mod's pool
card can deal at the weight of GWO's; its value is not.

`shared/units.js` also publishes each shipped race's and add-on's `units` table
under a key of its own: `gwoUnit.legion.shank`, `gwoUnit.osmech.aegis`. A table
leaves out the stock files its units share. A card reaches one of those by its
stock key where there is one, else by its path, and changes it as a stock file:
in a race army that change also reaches the race files of the same role under
the race units that the base-game unit that uses it stands for. The
keys inside those tables are generated, and a mod update can change them
([`races.md`](races.md), "Unit tables"). A whole table is not a unit list:
every reader ignores one, and `validate:refs` fails a card, `card_units.js` or
`unit_groups.js` that hands one straight to a list or a call (`[gwoUnit.legion]`,
`f(gwoUnit.legion)`). A race or add-on a third-party mod registers is
not there. A card names such a unit and lists it in `gwoCardsToUnits`, which
ties the card to the races that field it when the race or add-on registers a
`units` table that lists it; without one the path counts as stock. In `deal` it checks
`gwoCard.fieldedUnits(inventory)`, the held paths the race owns plus the race
or add-on units they bring, rather than `inventory.units()`.

Replicated Card reads a card's effect from what its `buff` adds through
`addMods`, `maxCards` and `minions`. A card whose effect is read some other way,
by a scene script or at battle set-up, is never offered as a copy.

**Register in every scene the data is read in.** `model` is a fresh page per scene.
A mod that pushes its loadouts only in `gw_start` is therefore missing from the
treasure pool in `gw_play`. It is also missing from the per-player loadout picker in
co-op.

A co-op viewer can pick a mod's loadout only when the host has the mod too, and
the mod registers the loadout in `gw_play`. The host writes the loadouts its
`gw_play` loaded, and the viewer's picker locks the rest
([`coop.md`](coop.md), "Loadouts the host can apply").

### Which races a card reaches

A card that names MLA units a race builds itself reaches that race too. The
naval cards give and change the MLA ships Bugs' hives build, and Exiles
players are dealt the orbital cards (`gwc_enable_orbital_all`, the
`gwc_*_orbital` stat cards, and `gwaio_cooldown_orbital`). See
[`races.md`](races.md), "Units a race builds itself".

A card mod has two controls over how far a card reaches in a race or add-on
army.

- **`races` on the `gwoCardsToUnits` entry.**
  `{ id: "mym_dox_health", units: [gwoUnit.dox], races: ["mla"] }` offers the
  card only to players of the races listed. The ids are trimmed and compared
  case-blind (`races.normalizeId`). The list takes the place of the `_upgrade_`
  rule for that card, so an `_upgrade_` card that lists a race
  is offered to it. A listed race still needs a unit that stands for one of
  its own (`cardUsable`). `cards_deal_helpers.raceCanDeal` reads the list. It does
  not reach a loadout: a loadout takes `races` on its own `gwoStartingCards` or
  `gwoNewStartCards` entry instead (see [`races.md`](races.md), "Which races a
  loadout reaches").
- **`stockOnly: true` on a mod.** `unit_cells.expandMods` keeps that one change
  on the file it names, and never lands it on a race or add-on unit. It is kept
  only where the army holds the file, so a race army without the Dox drops it
  with no warning. Unlike `exact`, it does not remake the file, so the card's
  other changes to the same unit still travel. It sits outside the passes
  ([`races.md`](races.md), "Capability cells"), so no other card's change can
  stand in for it. `gwoCard.stockOnly(list)` returns copies of the descriptors
  with the flag set:
  `gwoCard.stockOnly(gwoCard.mods(gwoUnit.dox, "multiply", { max_health: 1.5 }))`.
  An army with no race cells (MLA with no add-on) applies the change as usual.
- **`raceOnly: "<race id>"` on a mod.** `races.modsFor` keeps that change for
  an army of the race it names, and drops it for every other army with no
  warning. It is for a change to a stock file that only one race's army should
  take, where another player's mods reach the army: The Guardians take every
  player's ([`coop.md`](coop.md), "Before The Guardians"). `"mla"` names an MLA
  army. Self-Replicating Fabricators sets it on a race's Colonel entry ("The
  Replicate pool"). No helper sets it: the card writes the field.

An MLA player's `_upgrade_` card, other than the commander's
(`_upgrade_subcommander`, `_upgrade_ubercannon`), has every mod it adds marked
`stockOnly` where it is applied (`gw_inventory.js`,
`cards_deal_helpers.upgradeMods`). An upgrade is tuned to the MLA unit it
names, so no add-on unit takes its changes. A card whose entry has `races`, or
names a race or add-on unit, keeps its mods as written, as the deal makes the
same exceptions. A war's load applies the cards before `model.gwoCardsToUnits`
is built, so an apply that finds the card's entry keeps the exception in the
card's tags (`gwoUpgradeExcepted`), and an apply that finds none reads it
there. A race player's cards are never marked, since the deal gives a
race no other `_upgrade_` card. A card whose every mod is `stockOnly` lists no
stand-in in its tooltip ([`races.md`](races.md), "Capability cells").

A third flag is not about reach, but a race army is where it most often acts.
A mod that cuts a weapon's ammo cost carries `ammoCost: true`, and `specs.mod`
skips it on a weapon whose ammo refills over time, as some of Legion's do.
`gwoCard.ammoCost(list)` returns copies of the descriptors with the flag set.
See [`specs.md`](specs.md), "Ammo-cost mods".

A card's AI mods reach a race AI's tree aimed at the race's keys, where the
race's own units can do what they ask ([`ai-pipeline.md`](ai-pipeline.md),
"Race trees"). A descriptor that names a unit its card remakes stays on MLA
with the unit. So a card that pushes a `unit_types` or `buildable_types` change
onto an MLA unit keeps its AI mods for that unit on MLA too, even where the
race's unit already carries the tag. The Tactical Nuke, Planetary Excavation,
Space Excavation, Defense Tech, and Artillery Commander loadouts remake the MLA
units they change, so their changes to those units would not reach a race
player's units. Their entries in `shared/loadout_ids.js` name MLA alone for that
reason.

### Third-party decks

A mod can offer a whole deck in the TECHS picker rather than add cards to every
deck. It pushes a descriptor onto `model.gwoDecks` in `gw_start` (the picker)
and `gw_play` (the deal, a co-op viewer's included, since the host deals it):

```js
model.gwoDecks.push({
  id: "mym-nomad", // unique; persisted into the war save as techCardDeck
  name: "!LOC:Nomad", // picker option and war panel; the UI already labels
  // it "Deck", so don't put Deck in the name
  tooltip: "!LOC:Nomad-only tech.", // optional TECHS tooltip line
  include: ["Basic"], // optional: ids of other REGISTERED decks to compose
  cards: ["mym_card_a", "gwc_minion"], // optional: individual card ids
});
```

- `cards` takes **any** card id without naming a whole deck: the mod's own ids, or
  cherry-picked stock `gwc_*`/`gwaio_*` ids. A module that fails to load, or
  that returns nothing, costs one card at deal time and is logged by id. It does
  not stop the deal.
- `include` takes the id of any **already registered** deck: `Basic`, `Expanded`,
  or another mod's. Registration order is mod `priority` order (ascending). A mod
  that includes another mod's deck therefore declares that mod under
  `dependencies` in its `modinfo.json` and uses a higher `priority` number. GWO
  refuses an id not yet registered. Includes resolve when the deal is built. A
  later re-registration of an included deck is therefore honoured.
- The resolved deck is deduplicated end to end. Overlap between included decks
  (Basic is a subset of Expanded), among `cards`, and between the two collapses to
  one copy. Order is include expansions first, then own cards.
- A deck must resolve to at least one card, and must not claim a built-in id. GWO
  logs and skips a bad descriptor. When two mods claim one id, the later
  registration wins, with a warning.
- `model.gwoCards` pushes reach **every** deck, built-in or third-party. A card mod
  therefore needs no knowledge of which deck mods are installed or of their load
  order.
- Fallback: a war save with no `techCardDeck` (non-GWO, pre-v5.36) deals Expanded
  silently. A save that names an unregistered deck (its mod uninstalled) deals
  Expanded with one console warning, and the picker restores to the full GWO deck.

### Third-party loadout banks

A mod records its loadout unlocks in its own `localStorage` key rather than in
`gwaio_bank`. Removal of the mod then takes its records with it. GWO cannot find
that key by itself, so the mod registers it:

```js
model.gwoLoadoutBanks.push({
  prefix: "mym_start_",
  path: "coui://ui/mods/com.pa.YOURNAME.MODNAME/bank.js",
});
```

The entry carries the bank's **path**, not the loaded module. The reason is that a
mod that `requireGW`d its own bank before it registered would resolve after the
loadout list was already built. `shared/loadout_banks.js` loads each path on its
own and resolves them once. A path that fails to load is logged and costs only its
own bank. Every later reader reads the result: the unlock test in
`shared/loadouts.js`, `startCardUnlocked` in `gw_play/cards.js`, and
`bankStartCard` / `localUnlockedLoadoutIds` in `treasure_loadouts.js`. The module
at `path` need only expose `hasStartCard` and `addStartCard`.

`prefix` routes a won loadout back to the mod that shipped it. Ids that begin
`gwc_start` are tested first and always go to the base game's bank. The base game
reads that bank directly, so a mod cannot capture them. This is also why a mod's
loadout ids must contain `_start_` but must not begin `gwc_start`.

The reverse holds too: GWO treats every card id that contains `_start_` as a
loadout, everywhere (`shared/cards_deal_helpers.js` `isStartLoadoutCardId`). A
star that holds a tech card with such an id offers it alone, with no rerolls
(`gw_play/cards_explore.js`). When a player wins it, `gw_play/cards_win.js` banks
it as a loadout unlock and submits no card, so the player never holds it as
tech. A tech card's id must not contain `_start_`.

## How AI players judge a card

Under per-player tech the host chooses a co-op AI player's cards for it
([`coop.md`](coop.md), "AI players' tech"). The AI judges a card by what the
card observably does to its inventory. It reads the id for one thing only: an
id that contains `_start_` marks a loadout. The AI declines any hand that holds
one, because a loadout is banked and an AI never banks (`shared/coop_ai_cards.js`
`decide`). It never deletes or swaps out the loadout in its first place.
Otherwise a card from any mod is judged like one of GWO's own, and needs nothing
registered to be judged.

### Applying the card

`gw_play/coop_ai_effects.js` finds a card's effect by applying it. It builds a
scratch inventory from the AI's saved one with the card added: a loadout first,
as the war's start card is, and anything else last. It runs the real
`GWInventory.applyCards` over that, so every card's `buff()` and `dull()` run in
their usual order, with loadout unlocks held off (`bank.applyInventoryHeld`).
The inventory with the card is then compared with the inventory without it. A
held card is valued the other way round, for a swap, with the hand's best card
already in: the inventory with the best card and without the held one, against
the inventory with both.

Five rules keep this affordable and safe:

- **One apply runs at a time.** The bank hold and the card modules are shared.
- **Applies run back to back.** `bank.applyInventoryHeld` gives each inventory
  it applies a `gwoFinish`. GWO's `applyCards` then calls the card modules in
  the call when all of them are loaded, not through the loader's 4 ms timer,
  and hands `done` to `gwoFinish`, not to `_.delay`. `gwoFinish` runs `done` in
  a microtask, and yields one task to the UI once 16 ms have passed since its
  last yield. It yields through `gwo_promise.js`'s `soon`, a `MessageChannel`
  message, whose task starts sooner than a zero-delay timer's; every 50 ms one
  yield is a timer, so due timers still run. Stock's three timers per apply
  left an AI catching up on its deals idle half the time. A card not loaded yet goes through the loader as
  before, and `done` never runs inside the `applyCards` call.
- **Each apply has a timeout**, 10 seconds, set in
  `gw_play/cards_coop_ai_tech.js`. An apply that never finishes is abandoned,
  and its hold is released.
- **An apply is cached by what it applies**: the cards and their tags, from
  which `applyCards` rebuilds everything else. A failed apply is dropped from
  the cache.
- **An apply copies only what it keeps.** `bank.copyForApply` copies the saved
  inventory's cards and tags, which the apply writes to, and nothing else,
  because `applyCards` empties the rest before the first `buff()`. lodash 3's
  `cloneDeep` is quadratic in what it copies, and an inventory's mods run to
  thousands. An inventory with no cards is not applied, so it is copied whole.
  The host's applies of a viewer's record copy the same way. The applied
  inventory is read off its observables with one JSON copy
  (`coop_ai_effects.plainSave`), not through `GWInventory.save()`, whose
  `ko.toJS` is quadratic too. The pings read the host's own inventory the same
  way; the team factor reads its units, mods and commander straight off the
  observables, with no copy.

The applied inventory's `removedUnits` lists every unit that a card's
`removeUnits` took away. Those that no card grants back are the inventory's
**stripped** units: the units a card's `dull()` forbids, such as Tourist
Commander's extractors and Jig, or Orbital Bombardment Tech's ships. They ride
on the applied inventory as `strippedUnits`, which is not enumerable, so no
copy, save, or stored record carries them.

### Scoring

`shared/coop_ai_cards.js` turns the difference into a score. It is pure, and
its parts carry the names the debug lines print
([`live-testing.md`](live-testing.md), "AI players"):

- **`unlock`**: the worth of the units the AI holds after the card, less their
  worth before it. A unit is worth its class's weight: 10 for a factory or a
  titan, 6 for a superweapon or a combat unit, 4 for a fabber, 3 for a defence,
  2 for metal or energy, nothing for a commander, and 1 for anything else. An
  advanced unit is worth 1.3 times as much. Each further unit of the same cell
  is worth 0.6 of the one before, a unit the AI's commander cannot reach a
  quarter, and a unit in a domain that no teammate fields 1.5 times as much.
  Each unit's worth is then scaled by its held-tech boost (below). Each domain
  the AI fields adds 8, so opening one is worth it on its own.
- **`mods`**: stat mods on the units the AI fields, and on its commanders. The
  card's mods on one file are a list, and a list's direction is the mean
  direction of its mods. A unit's direction is the sum over the distinct lists
  on the files it owns, so a card that writes the same change into each of a
  unit's weapons changes the unit once. A multiplier's direction is its gain,
  an add's is 0.25 with the add's sign, and any other op counts 0.25. A
  multiplier's or an add's direction is reversed on a cost, cooldown, delay,
  build time, demand, consumption, reload, or per-shot path. A health drain, a
  negative add to `passive_health_regen`, is judged by the share of the unit's
  health it takes over a 1200-second battle (`drainSeconds`), and counts as
  the unit's whole health when that is unknown. A file's drains are added up
  and judged as one list of their own, so a buff on the same file does not
  average them away. Every
  direction is held between −1 and 2. Each fielded unit adds its direction
  times its worth and its boost, 1.2 times on the domain the AI fields most. Each commander, the
  AI's own and each Sub Commander's, adds its direction times 10 and its boost.
  Mods a card removes count against it, on the inventory before the card.
- **`later`**: the same for the units the AI does not field yet, at a quarter of
  their worth. These are every unit a card can grant (`unit_groups.units`,
  commanders aside, or for a race AI the race units they stand for) and every
  held unit its commander cannot reach, less the inventory's stripped units. In each cell, the later units the card touches
  are taken in path order and counted on from the units fielded there, each
  worth 0.6 of the one before. That bounds a card that touches a whole family.
- **`minions`**: 12 for the AI's first Sub Commander, and 0.7 of the one before
  for each after it, each times the boost of its own commander.
- **`aiMods`**: 0.5 for each AI mod added, up to 1.5. For a race AI, only the
  AI mods its race's tree takes count ("A race's units").
- **`slots`**: the slots the card adds, less the one it takes, priced by how
  full the bank is: 0.5 plus 6 times the share of slots in use.
- **`floor`**: for a card whose effect shows only in battle. When its `unlock`,
  `mods`, `later`, `minions`, and `aiMods` parts are all 0, and it takes one
  slot without adding one, a card without units in `model.gwoCardsToUnits`
  scores 4 times its own deal chance out of 100. Its `deal()` runs on a fresh
  inventory loaded from the AI's applied inventory without the card, with no
  `rng`, and a throw is logged and counts as a chance of 0.
- **`extra`**: for a starting loadout only, 30 once when the loadout does what
  no other part sizes. It earns it when it is dealt more cards per offer, found
  by asking `cardsOfferedCount` of the inventory with it and without it, as
  Lucky Commander is. It also earns it when it adds a mod that counts 0.25
  because only the change is known, not its size: Nomad Commander's mobile
  structures, Planetary Excavation Commander's extractors anywhere, Space
  Excavation Commander's Jig anywhere, and Paratrooper Commander's Manhattan in a Unit
  Cannon. Mods on `unit_types` and `buildable_types` do not count, since reach
  sizes them, and nor do those on `spawn_layers`, which place what a changed
  build list builds (Rapid Deployment Commander's). Nor do orders
  (`command_caps`), since an AI gives none, or text and looks (`description`,
  `display_name`, `model`, and `si_name`). A card in a hand never earns it.

The score is the sum, rounded to one decimal place, and the debug line prints
every part.

A new AI's starting loadouts are scored against the base start card alone, by
`scoreLoadout`. It gives every part as above but `unlock`, which counts in full
only what cards cannot give. A card can grant any unit of `lookup.obtainable`
later, so a loadout's head start on those units is all it adds: of what they
are worth, with the same boost and team, the loadout keeps a quarter
(`headStart`). A unit no card grants, such as a third-party loadout's own, keeps
its full worth, and so do the units a loadout's `dull` strips, since losing them
is no head start. The other parts stack with cards, so they stand. A unit
loadout's lean towards the domain its team lacks therefore stays, but counts for
a quarter as much against a loadout of stat mods. With everything unlocked,
Hoarder Commander falls from 414 to 104, level with Swarm Commander, while Terminal
Commander, whose worth is all stat mods, keeps all of it.

The loadout's mods stand as well, so the units a card could grant are reached,
on both sides of the discount, as the loadout leaves the build lists.
Paratrooper Commander's commander builds its Unit Cannon, which builds the land
units, so the discount takes those at their reached worth, and the loadout
scores 61 with its `extra`. Judged by the base start card's mods instead, the
discount would take them at a quarter, and Paratrooper would score 109, above
Hoarder and Swarm, for units that the T1 factory card it is assigned
([`coop.md`](coop.md), "Settling deals") partly reaches anyway. With `extra` at
30, Lucky, Space Excavation, Nomad, and Planetary Excavation score 30 to 44,
from the median of the pool to its mean, and Paratrooper above them.

The **held-tech boost** is what makes an AI build around its tech. It comes from
the inventory before the card, and is worked out once for all the cards of a
hand. For each unit it adds up the direction of every `multiply` or `add` mod
the AI holds on a file the unit owns, and files that carry an identical list
count once. The boost is 1 + 0.5 × tanh(total), so it stays between 0.5 and
1.5. Vehicle Ammunition Tech (damage and splash ×1.25) gives each vehicle a
total of 0.5 and a boost of 1.23, so the next vehicle unlock or vehicle stat
card outscores its bot twin by 23%. With two such cards held the boost is 1.38.
A held debuff counts against the total, as Terminal Commander's commander regen
of −15 does. A commander's boost comes from the files it owns, so a buffed
commander lifts `gwc_minion` too. The Cluster's Angel and Colonel do not inherit
`base_commander`, so a commander card does not lift them, as it does not in the
game. The same boost serves both sides of the card, so a stat card changes no
`unlock`. Nothing discounts a mod the AI already holds.

Two kinds of card are misjudged, and are left so. The three
`gwaio_upgrade_subcommander_*` markers have no effect to see, and keep their
floor, whose chance already rises with Sub Commanders. A `removeUnits` in a
`buff()` also reads as forbidding the units, if nothing grants them back. Only
the base game's legacy `gwc_start_allfactory` does that.

The team is everyone who fights beside the AI: the host, the connected viewers,
and the other AI players. A teammate fields a domain when it can reach a
factory, a combat unit, a fabber, or a titan there. The viewers' and other AIs'
inventories are read from their stored records, so they can lag a GWO update
([`coop.md`](coop.md), "Records at launch").

### Deciding

`decide` turns a scored hand into an action:

1. A hand that holds a loadout is declined whole. A loadout is banked, never
   held, and an AI never banks.
2. The best card is chosen, and a tie goes to the AI's decision stream.
3. While The Guardians are the last boss, a card that the next prune would
   delete is never chosen ([`coop.md`](coop.md), "Before The Guardians"). The
   best of the other cards is chosen in its place. If every card is one, the
   AI rerolls while a reroll remains, and otherwise declines.
4. While a reroll remains and the best card scores under the threshold, the AI
   rerolls. The threshold is 4, plus 6 times the share of slots in use, less 3
   for each reroll already spent. The rerolls spent are counted from the hand's
   length, as a viewer's reroll counts them, so a thin deck's short hand has
   fewer left.
5. A best card worth 0 or less is declined, since nothing is worth a slot.
6. A best card that the bank has room for is taken.
7. With a full bank, each held card that can go is judged with the best card
   already in: by what the bank after the swap would lose without it. The
   weakest is deleted for the best card when the best card beats it by more
   than 3, so the test measures the swap itself. A held card the best card makes
   redundant is worth about the price of its slot, below 0, so it goes first:
   Basic Vehicle Tech for Complete Vehicle Tech, say. Both sides pay the same slot
   price, a full bank's. The loadout in first place never goes. Nor does a card
   whose deletion frees no slot for the best card, such as one that brought its
   own slot, or whose deletion would leave the AI without a basic land factory
   or an extractor that it has now. So an AI keeps the T1 factory card it was
   assigned ([`coop.md`](coop.md), "Settling deals") only until another card
   gives it a land factory.
8. Otherwise the hand is declined, the bank being full.

Before The Guardians, an AI also deletes the held cards that help them more
than they help it ([`coop.md`](coop.md), "Before The Guardians"). A held card's
worth to the AI is scored as in a swap, with no deal chance. Its worth to the
Guardians is `shared/coop_ai_guardians.js`'s `gain`: the scorer run on a
fielded view of the Guardians. That view fields every unit a card could grant,
all of them reached, through the host race's view where it has one, since the
Guardians mirror the host's race. It holds no Sub Commanders, slots, or cards,
so a card's unlock, later, minion, slot, and floor parts come to 0, and its
worth to them is its mods on those units and on the Unicorn, plus its AI mods.
A card that only grants units is worth nothing to them. The view is an
approximation in four ways:

- It leaves out the other players' mods, except to drop the card's copies of
  the humans' mods whose op does not stack ([`coop.md`](coop.md), "Before The
  Guardians"). The Guardians hold the rest too, but they only scale the
  held-tech boost, between 0.5 and 1.5, and that never turns a card that only
  helps or only hurts to the other side.
- That drop does not model op order. `clone` and `replace` run before every
  op that stacks (`gw_play/specs.js` `orderOfOperations`), but `merge`, `tag`,
  and `pull` run in list order beside `push`, `prepend`, and `wipe`. A
  `push` that lands between a human's `pull` and the AI's identical one is
  pulled again by the AI's copy, so deleting that copy would let it stand,
  which the view does not see.
- It aims the AI mods with the host race's co-op tree, the one an AI player's
  view uses, where the Guardians fight on the enemy brain.
- It leaves out the Guardians' own faction tech, which no card changes.

The numbers here are `WEIGHTS` in `shared/coop_ai_cards.js`. They are tuning,
set from the debug lines, so `test/coop_ai_cards.test.js` pins orderings and
policies rather than values. Change a weight there, and this section with it.

### Units

The scorer asks these questions of the AI's units: each unit's cell (its
domain, tier, and class), which units own the file a mod names, whether a
commander owns it, which held units the AI's commander can reach, and which
units it could get at all. `shared/coop_ai_units.js` answers them in two ways,
and every debug line names the one it used:

- **From the specs** (`via=specs`). These are `race_cells.load()`'s specs, read
  once the host opens a session, and each unit's cell comes from
  `unit_cells.buildIndex`. A file's owners are the unit it is, the units whose
  tools or death weapon carry it, and the units that inherit it through
  `base_spec`. Failing all three, they are the units in its directory. Each
  unit brings the units that inherit it. A unit's tools, and its death weapon,
  come from the nearest spec up its chain that declares them, so a commander
  that declares its own tools carries none of `base_commander`'s. The owners
  are worked out once per file. Reach follows the build lists as the
  inventory's `unit_types` and `buildable_types` mods leave them: what the
  commander builds, what that builds, and so on. Those mods are applied to a
  copy of the files they name with the battle's own op engine
  (`gw_play/specs.js`'s `mod`, passed in by `gw_play/cards_coop_ai_tech.js`), and the
  resulting types and build lists are kept for the last 64 mod lists. A commander the lookup does
  not know reaches everything, because an unknown builder is no reason to value
  a unit at a quarter. The units it could get are those of
  `unit_groups.units` that the specs index, commanders aside. A unit's health
  is the `max_health` nearest up its chain, as the specs declare it: the
  inventory's mods do not change it.
- **From the unit groups** (`via=groups`). This is membership in
  `shared/unit_groups.js`, most specific group first. It knows vanilla units
  only, since a race's units are in no group. It has no build lists either, so
  a combat unit or a fabber counts as reached while a factory of its domain is
  held, and anything else always does. It has no `base_spec` chains, so a file
  that `base_commander.json` owns counts as every commander's, any unit under
  `/pa/units/commanders/`. The units it could get are those of
  `unit_groups.units` that have a cell. It knows no unit's health.

The groups stand in when the specs are not in within 8 seconds of the session
opening, or fail to load. The specs replace them when they land.

### A race's units

A race AI's inventory holds vanilla paths ([`races.md`](races.md), "Capability
cells"), and so does an MLA AI's with add-ons active. From the specs, such an
AI is judged on what its army fields, as the referee builds it
(`shared/coop_ai_fielded.js`), and its debug lines read `via=fielded`:

- Its units are the race units its vanilla units stand for
  (`races.fieldedFor`), and its mods land on those units (`races.modsFor`).
  Its stripped units are the race units the stripped units stand for, less
  those it fields.
- Its commander reaches by its own build list. A commander of another race's,
  which a race AI takes once the race's own are all in use, gets the race's
  build list, as the referee retags it.
- The units it could get are the race units that the units of
  `unit_groups.units` stand for, commanders aside.
- Its AI mods are the saved descriptors its race's co-op tree takes
  ([`ai-pipeline.md`](ai-pipeline.md), "Race trees"): one the aim keeps, and a
  `load` whose file keeps an item. Which of its units its cards remake is read
  from its saved mods. The keys are resolved on the view's own cells for the
  AI's co-op brain, and the `/pa/ai_tech/` files are read once per page
  (`referee_game_file_paths.loadAiTechFiles`), before the view is built. Where
  either read fails, or `/pa/ai_tech/` lists nothing, the error is logged and
  the AI mods count as saved. An MLA AI with add-ons counts them as saved.

The cells come from the specs lookup's own unit list, through
`race_cells.indexFor`, as the referee's do, not from the cells
`gw_play/races.js` primes on its own schedule. A decision therefore replays
the same after a reload. Each race's view is built once per lookup.

The view parts from the referee in one place. The referee keeps a mod on a
vanilla file only when a unit it fields owns the file. The view also keeps it
when a unit a card could grant owns the file. Otherwise a held mod would move
onto a unit just as the card that grants the unit is scored, and count again
beside the held-tech boost.

Two results follow, both as in battle. A card that names a vanilla unit
reaches the race units it stands for ([`races.md`](races.md), "Jobs"): an Ant
health card reaches Legion's Shank and Stoke, and scores for both. A card that
grants a vanilla unit scores no `unlock` when the army already fields every
race unit it stands for: for a Legion AI that holds the Ant, the Stryker
scores none, and the Inferno scores for the Maul it brings.

To a race AI, then, a card that names one vanilla unit is a card for the race
units that unit stands for. It scores as a card that names every vanilla unit
standing for them does, since `expandMods` lands a group on each race unit
once. A group card therefore scores about the same for every race. A
single-unit card scores more for a race than for MLA where its unit stands for
several race units, and nothing where it stands for none.

Jobs decide reach, not worth. A unit's worth, and the 0.6 step between the
`later` units of one cell, still go by domain, tier, and class
(`lookup.classOf`), so a Legion AI that fields the Maul and the Shank counts
them as one cell.

An AI whose race has no cells built, or an MLA AI with no add-on active, is
judged on its saved paths. So is every AI while the groups stand in. A race
commander then reaches what `base_commander.json` builds, and owns the files
that it owns, since the referee moves those mods to the race's commander.
Without `base_commander.json` in the specs, such a commander reaches
everything. The team reads its players' saved paths too: a race's units share
their cells with the vanilla units they stand for, so the domains come out the
same.

Under shared tech, a ping judges the host's saved inventory afresh for each
card, so neither the view nor the held-tech boost is reused between cards.

### What this asks of a card

Every card in every hand an AI is offered is applied on the host, and so is
every held card when the AI's bank is full. A card's `buff()` and `dull()`
therefore run far more often than the card is taken, on inventories that are
not the host's. So a card must:

- **Be deterministic.** The same cards and tags must give the same result. The
  effect is cached by exactly those, and after a take the inventory the AI
  keeps is the one the judging apply produced. A random choice belongs in
  `deal()`'s `params`, which travel with the card.
- **Be fast.** Each apply has 10 seconds, and each deal 20. A deal that fails or
  runs out falls back to a quick pick, and an AI whose deals run out twice
  stops choosing until `gw_play` next loads.
- **Touch only the inventory it is passed.** GWO's and the base game's banks,
  and the bank a `gwoCard.loadout` card is given, are held shut during the
  apply, and nothing else is. Anything else a `buff()` writes, such as
  `model.game().inventory()`, `localStorage`, or a mod's own state, is written
  on the host whenever an AI considers the card.
- **Never throw.** The shadowed `gw_inventory.js` catches the throw, logs it,
  and finishes the apply. A card that throws before it changes anything shows
  no effect, and so earns at most its floor.
- **Forbid units in `dull()`.** The units a card's `removeUnits` takes away,
  and that nothing grants back, are the ones an AI treats as forbidden: it
  never counts a stat mod on them as worth something later. All `buff()`s run
  before any `dull()`, so a `dull()` that removes units forbids them for good.
  That covers a race unit a held stock unit would otherwise stand for.

Register a card in `model.gwoCardsToUnits` only for the units it affects. A
card that names units there, yet changes nothing the AI can see, is taken to
affect units the AI does not field, so it gets no floor. A card whose effect
shows only in battle, registered with units, therefore scores as the cost of
its slot alone, and an AI never chooses it.

## Cluster and buildable types

Cluster's Angels and Colonels **are** Sub Commanders. `faction/cluster_setup.js` tags
them `UNITTYPE_NoBuild` to keep them out of every build list.

Card replacements run _after_ that tagging (`gwc_start` is always buffed first). A
card that writes a bare `Mobile & <layer>` clause into a fabber's `buildable_types`
would therefore match a Sub Commander. That would hand Cluster a buildable Sub
Commander, with no error anywhere, in-game or in CI. Cards that touch the build
lists of advanced fabbers therefore carry an explicit `- NoBuild` exclusion. Basic
fabbers need no guard: their clauses require `Basic`, which no Sub Commander carries.

`test/cluster_subcommander_buildable.test.js` sweeps this. It evaluates every card's
emitted `buildable_types` expression with `scripts/lib/build-types.js`.

## Where to look next

- [`ai-pipeline.md`](ai-pipeline.md): what `addAIMods` descriptors do.
- [`specs.md`](specs.md): what `addMods` descriptors do.
- [`coop.md`](coop.md): why card code must read the passed inventory, not
  `model.game().inventory()`.
