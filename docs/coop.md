# Co-op

Galactic War co-op has one **host** and any number of **viewers**. The host owns
the campaign. Viewers join battles. GWO adds per-player tech cards, per-player
loadouts, and colour allocation that keeps everyone distinguishable.

## Shared tech versus per-player tech

The default is **shared control**: one inventory, the host's, for everybody.
Solo play also uses shared control, so most code paths never see anything else.

With **per-player tech cards** enabled, each viewer gets their own inventory,
their own cards, and their own subcommanders. That changes several assumptions:

- `model.game().inventory()` is **always the host's**. Card code that needs the
  acting player's inventory must use the inventory passed to it. `antiTechDeal`
  and the `gwaio_anti_*` cards get this right deliberately. It is an easy thing
  to break. The same rule is why viewers get their own pre-dealt star cards and
  their own treasure loadouts (both have their own sections below). It is also
  why the card tooltips name and highlight units against the viewer's own
  record.
- Viewers only field their own subcommanders under per-player tech. Without it
  there is one shared inventory and no co-op records to read at all. The viewer
  half of `getOrderedSubcommanders` is therefore gated on per-player tech.
- A second referee runs. See below.

The race is read per inventory, never from the host's. A race is stamped onto
the viewer's starting inventory: by the loadout scene before PA 124753, and by
the host from then on ("Loadouts built on the host"). The per-player referee expands each
viewer's units and mods onto that race's files by capability cell and job. It
retags their commander (and its Sub Commanders') the way the Guardians' Unicorn
is retagged. It routes their subcommanders to that race's tree. **Separate races**
decides which race is stamped. When it is off, every viewer gets the host's
race. When it is on, each viewer gets their own pick. See
[`races.md`](races.md).

**Separate races** is a co-op setting in the war setup's co-op panel. It is off
by default. It can be set only alongside Separate loadout & tech, because the
per-player tech referee is the only thing that reads a race per army. The war
records it as `originSystem.gwaio.races.perPlayerRace`. A viewer who joins
therefore knows whether to offer a picker. A war saved before the setting
existed reads as off.

Which races a client primes cells for follows from the same setting
(`gw_play/races.js`). Normally it is the one race the client plays: its own
record's race under Separate races, the war's race otherwise. A host under
Separate races deals and builds files for every viewer. A viewer may have picked
any race the picker still offers, that is, the recorded races whose server mod
is active. The host therefore primes exactly that offer.

**Unique AI loadouts** is the next row of the same panel, and is also off by
default. When it is on, a co-op AI player draws no loadout that another player
in the war already has, unless every loadout it could take is in use ("AI
players' tech"). The row always shows, but it reads OFF and cannot be set
unless Separate loadout & tech is on, because an AI has a loadout of its own
only under per-player tech. The draft is seeded and committed through the same
two hijacks as Separate races (`gw_start/race_picker.js`). Like stock's own
options in that panel, the choice is not saved between wars, so it lives in
`model.gwoUniqueAiLoadouts` rather than in `gwoDifficultySettings`, which
`gwo_previous_settings` saves. The war records it as
`originSystem.gwaio.uniqueAiLoadouts`. A war saved before the setting existed
has no field, which reads as off.

## The two referees

A co-op host hires the referee **twice** per battle. The base game's
`hireRefereesForLaunch` creates a clean shared referee plus a local one. On top
of that:

1. **The main referee** (`gw_play/referee_config.js`) builds the battle config:
   armies, personalities, planets, modes.
2. **The per-player-tech referee**
   (`gw_play/per_player_tech_referee.js`, installed over stock's `apply` by
   `gw_play/per_player_tech_install.js`) runs afterwards. It generates each
   viewer's unit specs and subcommanders and adds them to that config. It builds a viewer's Sub Commander personalities
   the same way the host's are built: through `shared/ai_personality.js`, from
   each minion's recorded id and penchant.

The local referee's files are mounted on the host alone. Stock deep-clones them
first with lodash 3's `cloneDeep`, whose cost is quadratic in the objects it
copies, and a battle mounts thousands of files. So the host's own pass hands its
files over as JSON text (`gameFilePaths.cookFiles`), which clones in
milliseconds. `mountFiles` would have made that text anyway.

Each hire reads the client list once, in its first step, as `ref.hireClients`.
It numbers the co-op AI players' tags from that list's length, writes a
viewer's Sub Commander tree at `.player<n>` by the viewer's position in it, and
records it as `hireClientKeys` (the `clientKey` of each viewer with a record, in
order). A player who joins during the hire therefore takes neither an AI's tag
nor a tree. Stock reads the list again for the per-player-tech referee, after
both hires. A player who joins, leaves, or moves in between would shift every later viewer
onto another's tree, so under per-player tech the lists must agree: the host's
own hire fails if its
list differs from the shared hire's, and the per-player-tech referee resolves
`false` if the launch's viewers differ from the shared hire's. Either way the
launch stops and Fight can be pressed again. A referee without
`hireClientKeys` (stock's, when GWO's referee modules fail to load) wrote no
such trees and is not checked.

Only the host hires a referee. A viewer runs GWO's readers on the war snapshot
the host broadcasts. The war panel and the intelligence panel derive what they
show (commander counts, eco) from the snapshot's recorded fields on the viewer's
own GWO version. Nothing a viewer derives reaches the battle.

The setup runs more than once, and a failed launch can leave mutated state
behind. **None of it is idempotent**: eco mods and fabber caps multiply, and tags
get pushed. Every setup function therefore works
on `_.cloneDeep` copies of the live war objects.
`test/referee_config_ai_paths.test.js` pins this by running the setup twice. It
asserts `×1.5` fabber caps once, not `×2.25`.

The per-player-tech referee's validation lives in `gw_play/per_player_tech.js`
as `validatePerPlayerTechInputs`, because the shadowed file cannot load under
the Node harness. That function is the executable, unit-tested statement of the
referee's input contract.

It distinguishes two kinds of rejection, which is why the two branches log
differently. `writeFailure` marks a genuine failure that must disable per-player
tech, and it stamps `per_player_tech_ready = false`. "No co-op" and "feature
disabled" are benign no-ops that still resolve successfully. A viewer's unit map or
spec read that fails takes the same path: the launch aborts with
`per_player_tech_ready = false` and the error named in the log, rather than
hanging on the load screen.

### Host-only load files

Stock builds the shared referee with only the host's `galacticWarMod: true` client
mods and their dependencies enabled, and its config is what the server receives.
The remount that applies this drops every other **zip** mod, which is how players
install a card mod. Enabled folder mods in `client_mods/` stay mounted, so a test
from a folder does not show the effect. A card mod with `galacticWarMod: false`
that ships `pa/ai_tech/` files for a `load` would then lose them in the shared
hire: `referee_ai.js` logs `AI file of a load mod not read, skipped:` and builds
the Sub Commanders without them (issue #632).

So `gw_play/referee.js` starts `gameFilePaths.loadAiTechFiles()` when `gw_play`
loads, while every mod is mounted. That read keeps every file under `/pa/ai_tech/`
by path for the page. Each hire's first step after the client list waits for it
(at most 10 s) and seeds the launch's tree cache with the files
(`createTreeCache().seed`), so the shared hire never reads them from disk. The
cache also keeps a failed read, so reading the files again later in the launch
would not help. The AI files are written into the battle config, so viewers still
do not need the mod.

`loadAiTechFiles` rejects as a whole when one file cannot be read or nothing is
listed, and then reads again on the next call. So a single broken file in any mod
leaves the cache unseeded: the hire logs `AI load files not read before the hire:`
and reads each load file itself, as it did before the seed.

### Records at launch

Under per-player tech, each viewer's and each AI player's record stores its
inventory as its cards were last applied: the units, mods, and AI mods that
each card's `buff()` and `dull()` gave then. A card that a GWO update changes
would reach that player only when the player's cards were next applied. The
host's own inventory is applied again on every load, so it never lags.

So each hire applies the records again before it builds anything
(`gw_play/launch_inventories.js`). It applies the record of each viewer in the
hire's client list, and of each co-op AI player that fields its own tech. It
uses `gw_play/coop_ai_effects.js`, so the applies hold loadout unlocks off,
run one at a time, time out after 10 seconds, and are cached by cards and
tags. One cache serves the launch, so a co-op host's second hire reuses the
first hire's applies. The hire keeps the results as `ref.viewerInventories`
and in `ref.coopAis`, and writes no record. Every launch reader takes the other
players' inventories from there: the AI players' specs and trees, the
Guardians' mods and AI mods, the Sub Commander colour order, and the per-player
tech referee's viewer specs.

The AI players' card judging between battles still reads the records as
stored: the viewers' mods and AI mods that The Guardians' view adds
("Before The Guardians"), and the other players' inventories that give the
team's domains ([`tech-cards.md`](tech-cards.md), "How AI players judge a
card"). After a GWO update that changes what a card gives, an AI therefore
judges against that player's old effects until the player next takes or deletes
a card, which applies and stores their record again. A player who only declines
or rerolls keeps the old effects for the rest of the war. This is left as it is
(#687): nothing breaks, and the battle itself uses the applied records. Applying the records for judging would be
fast, but it would make the team's domains asynchronous for every caller that
scores a card, and each would need a rule for an apply that fails. The AI's own
inventory is not affected: `gw_play/coop_ai_effects.js` applies it again for
every judgement.

An apply that fails or times out rejects the hire, as a failed stage does
("Battle launch" in [`architecture.md`](architecture.md)). An apply takes about
1 ms per player on CEF. `gw_play` loads the module of every card in the war's
deck, loadouts included, when the scene starts. So the shared hire's reduced
client mods do not stop a held card from loading. A card that is not in the
deck and cannot load adds nothing, as on the host's own load.

The one exception is a loadout in first place. A viewer can pick a loadout from
a card mod the host does not have, and the host cannot load that card. With
nothing from it, the viewer's army had no units and no commander, so the
viewer's surrender did nothing and the battle could not end (#699). So the
shadowed `gw_inventory.js` gives the standard start, `cards/gwc_start`, in
place of a first card whose id holds `_start_` and whose module fails to load,
and logs `GWO: the standard start replaces <id>`. No card runs until every
card's module has loaded or failed, so the standard start buffs in the
loadout's place. Spec ops past the front of `orderOfOperations` run in the
order the cards added them ([`specs.md`](specs.md)).
Every apply goes through it:
the hire's, and stock's `applyCoopPlayerInventoryRecord`, which stores the
result in the viewer's record when the viewer answers a tech offer or
deletes a card. It is not limited to co-op: any inventory whose loadout's mod
is missing gets the standard start, a solo player's included.

## Player tags

The host is `.player`. Subsequent players are `.player0`, `.player1`, and so on.
Note that the host is _not_ `.player0`. That is why viewer indexing carries an
offset.

These tags scope both unit specs and AI paths. Under per-player tech, each
viewer's subcommander build orders are written to a path scoped by their own
tag. Two viewers can therefore never collide on build orders or `ai_unit_map`.
See [`ai-paths.md`](ai-paths.md) for how the scope token is derived. That
document also covers the sanitisation asymmetry: the subcommander path keeps the
tag's leading dot. A viewer's Sub Commanders get no Cluster tree of their own:
their scoped tree is already their isolation.

The per-player pass skips the host's minions because the main referee already
included them. The check is `playerTag === ".player"`.

## Colour allocation

Human army colours come from the base game. `model.gwCoopPlayerColors` in
`gw_play.js` is the authoritative source. It is a host-first record per
connected client, and each record carries the `color` pair that client's army
will get. The war panel reads it (`gw_play/gwo_panel_view.js`) rather than
computing the answer again. The swatch therefore cannot disagree with what the
referee assigns.

Shared armies are a single army, so every co-op commander flies the host's
colour: the `playerColor` global tag, written once at war creation.
`gw_coop_referee.js` splits unshared armies one per client. It colours army 0
with the host's faction colour. Then it prefers the faction's own
`coopPlayerColors`, and otherwise uses the custom-lobby palette in
`shared/gw_coop_player_colors.js`. That module is why GWO no longer keeps a copy
of the palette. Before PA 124670 the palette was private to
`gw_coop_referee.js`, which exported only `apply()`.

**Every faction therefore needs a `coopPlayerColors` array**, including GWO's
own Cluster in `faction/cluster_faction.js`. The base game treats the array as
optional: a faction without one silently drops to the generic lobby palette.

Every other army colour is GWO's own, in `gw_play/army_colours.js`. Each
faction has two lists and one fallback colour:

- **`allies`**, the player side: Sub Commanders, a star's ally, and co-op AI
  players. It holds no player colour, as the faction's players are in the
  battle.
- **`enemies`**, the faction as the enemy: its `allies`, plus each of its own
  player colours that keeps the rules below. An AI faction is never the
  players' faction, so none of its players is ever in the battle.
- **`spent`**, the one colour every army past its list shares.

`scripts/generate-army-colours.js` (`npm run generate:army-colours`) writes
that file. Do not edit it by hand. The rules are in
`scripts/lib/army-colours.js`:

- **Contrast.** A strategic icon draws its symbol in black over the army
  colour. Every list colour therefore has a WCAG contrast ratio of at least
  3:1 against black, the threshold WCAG AA sets for graphical objects.
- **Distance.** Every list colour is at least ΔE00 10 from every army colour
  it can meet. ΔE00 is CIEDE2000, which measures how different two colours
  look. The colours it can meet are every faction's players 1 to 12, every
  faction's lists and spent colour, and The Guardians' white. Players 2 to 6
  count as the lobby dims them, and players 7 to 12 take the lobby's own
  colours (a war seats up to 12). An enemy colour need only keep this from
  other factions' colours.
- **Colour space.** Each player-side colour sits in its faction's region of
  CIELCh. Legonis Machina takes hues 175° to 300°, Foundation 300° to 10°,
  Synchronous 110° to 175°, and Revenants 10° to 110°, each above chroma 20.
  Cluster takes any hue at chroma 20 or below.
- **Own nearest.** A player-side colour's nearest army colour is one of its
  own faction's.

The generator fills all five factions at once. The faction with the fewest
colours picks next. It always takes the colour nearest its faction colour that
keeps every rule, and that makes no other faction's colour nearer to it than
that colour's own. Each faction's last pick, the one furthest from its faction
colour, becomes its `spent` colour. Each list starts with its colour nearest
the faction colour. `test/faction_coop_colours.test.js` checks the committed
file against every rule, so a faction-file change that breaks one fails the
suite. It does not rerun the generator. After changing a faction file or the
rules, run `npm run generate:army-colours`, then
`node scripts/generate-army-colours.js --check` to confirm the file is current.

Player colours are the base game's, and keep only a looser bar: no player may
show a black symbol worse than the lobby's worst colour does, a dark brown,
`[74, 43, 0]` (1.64:1). The test checks against the PA install that it is still
the lobby's worst.

`gw_play/referee_coop.js` provides the ordering for the player side:

- `getOrderedSubcommanders(inventory, game, connectedClients, aiInventories)`
  returns every allied AI commander that draws from the player faction's
  `allies`. The list is **in the order the battle config numbers their
  colours**: the host's subcommanders first, then each connected viewer's,
  then, under per-player tech, each AI player's in slot order. Order in equals
  order out. Callers that care which colour lands where must therefore pass
  clients host-first (see this module's `clientsInPlayerOrder`). Callers that
  only want a count can pass any order.
- A hire passes `aiInventories`, its own AI players
  (`launchAiInventories(ref.coopAis)`), so its colours count the AIs it
  fields. The referee's AI files and the Guardians' mods read the same list.
  The war panel and the intelligence panel run without a hire, and leave it
  out, so the AI players' records are read.
- `alliedColourIndex(position)` returns `position`. The player-side list holds
  no player colour, so no entry is reserved.

A star's `ai.ally` is **deliberately absent** from that list. It is numbered
last, after every subcommander, so that a per-star commander never shifts the
colour of anything the war panel already shows. Its index is
`alliedColourIndex(list.length)`.

Duplicated subcommanders share one colour. That matches how the host's
duplication tech produces a single army with several commander slots.

`gw_play/commander_colour.js` decides which entry lands where, through
`pickAlly` and `pickEnemy`. It is shared rather than per-caller for a reason:
`referee_config_setup.js`, the per-player-tech referee, `gwo_panel_view.js`
and the intel panel must all agree. Otherwise the panel promises a colour the
battle does not deliver. `setupAIArmy` picks by alliance: alliance 1 is the
player side, and every other alliance is an enemy. An enemy's primary AI and
every FFA foe take entry 0, its minions the entries after. Each list keeps its
first colour, then follows `contrastScore`, which is squared RGB distance plus
a luminance term weighted 16×. The commanders most likely to be confused are
therefore the ones pushed furthest apart.

A list can run out, and the battle still goes ahead. `pickAlly` and
`pickEnemy` then give the faction's `spent` colour. They do not use the
caller's colour, the minion's own: every faction's minions carry the faction
colour, which is the host's army colour. The Guardians keep the caller's
colour. So does a faction with no lists, such as one a faction mod adds, so its
Sub Commanders all take the host's colour.

## Resolving viewers

`getConnectedViewerInventories(game, connectedClients)` returns
`{client, inventory}` pairs for connected **viewer-role** clients. It drops,
without a log line, any client whose record or inventory is not resolvable yet.

Two cases are easy to misread:

- If no authenticated user ever loaded a viewer's PA profile, that viewer has an
  empty `uberId`/`displayName`. Records are keyed by that identity, so every
  lookup for the viewer finds nothing, and the function drops it. The viewer's
  own war panel logs the cause once (`gw_play/gwo_panel.js`).
- The function leaves the **host** out by role, not by record. Under per-player
  tech the host has a co-op record too (`gw_start/war_generation.js` writes it,
  and stock's `syncHostCoopInventoryRecord` keeps it current), so
  `game.findCoopPlayerInventoryData` can return it, and a walk over
  `game.coopPlayerInventoryData()` meets it. The host's own loadout is resolved
  locally via `model.gwoLoadout`.

Minion counting deliberately includes players who are not currently in the game.
The minions of a player who leaves and rejoins therefore do not vanish and
reappear.

## Records writes

Every write of `game.coopPlayerInventoryData` hands Knockout a new array, so
every computed that reads it runs again, however little changed. The views
bound to those computeds are what cost: a `foreach` given a new array of new
objects tears down and rebuilds every row. In a 234-star war with a viewer and
three AI players that was about 40 ms per write, and a co-op win makes several
writes (star cards, AI tech, Sub Commander upserts, stock's own syncs).

So the two computeds in front of `foreach` views compare their output
structurally (`equalityComparer = _.isEqual`) and notify only when it changed:
the slot list's `model.gwCampaignSlots` (`gw_play/coop_ai.js`) and the war
panel's `model.gwoPlayer` (`gw_play/gwo_panel.js`). A write that changes
nothing they show now costs about 1 ms. Two rules keep this correct:

- **Rows hold plain values or stable observables.** `_.isEqual` compares a
  function, and so an observable, by reference. The panel's cached
  observables (`model.gwoLoadout`, each AI loadout, each co-op commander's
  colour and race icon) are the same objects every run, and their own
  bindings track their changes. A fresh observable minted per run would make
  every run unequal, and the rows would re-render again.
- **Consumers read fields, never identity.** While rows compare equal, the
  computed keeps its previous array, so a click handler gets last run's row
  object. The slot buttons only read its fields.

Do not rate-limit `coopPlayerInventoryData` itself:
`coop_ai_lobby.js` `removeAi` and `cards_coop_star_cards.js` `refresh` rely
on its subscribers running synchronously.

## AI players

A co-op host can drop an AI player into an open slot, so a war made for more
players than turned up can still be fought. The AI fights beside the humans as
an allied AI army. The logic is `gw_play/coop_ai_roster.js` and
`gw_play/coop_ai_lobby.js`; `gw_play/coop_ai.js` is the scene glue. Under
per-player tech each AI also has a loadout and tech cards of its own, which the
host chooses for it. See "AI players' tech" below.

### A slot is a count

Stock keeps no list of slots. A slot is only `connected < max_clients`: the
client's `gwCampaignHasEmptySlots` greys Fight while one is open, and the
server refuses `launch_gw_battle`. So an AI **takes a slot by shrinking
`max_clients` by one**, and GWO keeps the AI slots itself, as co-op records.

`gw_play/coop_ai.js` wraps `model.savedCoopPlayers` to leave out the AIs that
hold one of the war's own seats, as `max(1, stock − those AIs)`. Every session
open seeds `max_clients` from it, and so does a locked war's slot limit, so an
AI's slot never reopens to a human. An AI the host added into a slot opened
with "+", past the seats the war was made with, is marked `gwaioAi.extraSeat`
and takes none of the war's seats, so the human it sat beside keeps theirs at
the next session. Which kind of seat an add fills is counted, not tracked: the
open slots and the AIs in the war's seats, against the war's seats. An AI in a
"+" seat is left out of that count, so the seat a player left is still the
war's, and an AI that takes it holds it. The wrap is made synchronously at
scene load, because a module callback lands after a new session's saved
settings apply.

`gwCampaignSlots` becomes stock's rows plus one row per AI. An AI row carries
every field a stock row has, so the stock markup binds it unchanged. Its
`canKick` and `canRemove` are false, so stock's own buttons never act on it;
GWO's Kick does. `canAddGwCampaignSlot` counts the AIs against the server's
limit, and is false while a launch is under way. An open lobby's limit counts
every slot, and a lock's already leaves the AIs out. Both are read from the server, not from the war, because stock's
restart after a battle never re-sends the lock.

### An AI is a record

The AI's record is `{playerId, commander, updatedAt, gwaioAi}`, and under
per-player tech it also holds the AI's tech ("AI players' tech"). `gwaioAi`
holds the serial, the name, the personality template, and a Penchant AI's
penchant. It is also the marker: a record is an AI's if and only if `gwaioAi` is
a plain object. The id is `gwo_ai_<serial>`, and the serial comes from
`originSystem.gwaio.coopAiSerial`, which only grows. An AI added after a kick
therefore draws from a stream of its own, though the kicked AI's name and
commander are free to be drawn again. A war without GWO's settings has nowhere
to keep the serial, so it offers no Add AI.

The record has **no `playerName`**. Stock finds a record by `playerId`, then by
exact `playerName`, on the client and the server alike, so no human's lookup
can land on an AI's record. A departed human's record is never touched either,
which is what keeps their rejoin and their fresh-deal rules intact.

Records are in the war's save and in every snapshot, so a viewer sees the rows
too. Under shared tech viewers hold no tech state, so the host publishes a
snapshot as soon as the roster changes. Under per-player tech the snapshot waits
until every viewer is level ("AI players' tech"). With no viewer connected, it
publishes nothing: a viewer who joins asks for a snapshot as its first step.

The name is drawn from the skirmish lobby's own list,
`server-script/ai_names_table.js`, which the client reads as text. It is never a
connected player's name, a record's `playerName`, another AI's, or `Player`,
case ignored. An AI whose name cannot be drawn is named by its serial. The
commander is one of the host's owned MLA commanders that nobody fields yet, or,
for an AI that fields a race, one of that race's own.

An MLA commander is one that builds what MLA's base commander builds, read up
its `base_spec` chain, so `gw_play` reads each owned commander's chain before
the Add AI button turns on. Ownership alone lets other factions' commanders in:
commander-merge lists every supported faction's commanders and gives several of
them the catalog name of a commander everyone owns, and a client that is not
signed in owns everything. A faction's commander builds only that faction's
units, and without that faction's mod it has no model, which crashes every
client when it lands.

### Adding and kicking

The host adds an AI from an empty slot's Add AI button. The lobby first has to
be settled, because `gwCampaignMaxClients` can be stale. Stock's restart
re-apply after a battle sends a `modify_settings` with no callback, and until
the server answers it, the count still reads the fresh server's default.
`gw_play/coop_ai.js` therefore wraps `model.send_message` and counts every
`modify_settings` in flight, and Add AI waits for none. It also waits for the
saved settings to have applied, for no player to be mid-setup, for no battle to
be launching, and for the victory wait to be closed.

After a battle, the humans who fought it come back one at a time, and each
one's slot reads as empty until they do. So a session that came back from a
battle offers Add AI only once `battle_launch_clients` humans are connected
again, or a minute has passed. Without that, an AI could take the slot of a
viewer still reconnecting, and turn them away with "No room".

Stock's "+" and "−" send an absolute count read from `gwCampaignMaxClients`.
While an add, a kick, or any other `modify_settings` is in flight that count is
stale, and a "+" sent then would undo the add. While it is in flight, "+" is
greyed out, and a press of either is dropped with a log line.

The add asks the server for one slot fewer, and writes nothing before it
answers. An answer with any other count abandons it. A human who joined
meanwhile has taken the slot, and the server keeps `max_clients` at the number
connected. The record is written through `enqueueGwCampaignStateApply`, so it
cannot interleave with a viewer's queued record write. Under a lock the same
count is sent again after the write, so the lock's limit leaves the new AI out.
A failure after the server answered gives the slot back, unless the record was
stored: the records' subscribers run inside the write, so one that throws does
so after the AI is in, and the AI keeps its slot.

Kicking is the only way an AI leaves, and it deletes the AI and its record for
good. So its Kick asks first, like Delete Tech
([`accessibility.md`](accessibility.md), 3.3.6). The first press arms that AI's
Kick until the AI leaves the roster; a record write in between, which every
settled deal makes, does not disarm it. The record goes before the slot comes
back, so a lock's limit counts it. A subscriber that throws does so after the
record is gone, so the kick is still saved and published, and the slot still
comes back.

A human whose slot an AI took is refused with "No room" when they come back,
until the host kicks the AI or adds a slot. Stock has no hook that could tell
them why.

`gw_play/coop_ai_lobby.js` reads the rest of the scene from `model` when it is
called, and takes from `coop_ai.js`:

- `game`, and `gwaio()`, the war's `originSystem.gwaio`.
- `createRecord(identity)`, which builds the new AI's record or a promise of it,
  and `save(withStars)`, a promise.
- `warSeats()`, the seats the war was made with (stock's `savedCoopPlayers`),
  and `expectedBack()`, the humans still due back from the last battle, 0 once
  none are.
- The observables `busy`, `armed` (the AI whose Kick was pressed once), and
  `inFlight` (the `modify_settings` requests the server has not answered).
- `perPlayerReady()`: under per-player tech, whether the modules that build an
  AI's tech are in.

Tests also pass `buildTimeoutMs`.

### Sitting out

An AI is added only inside a session, but its record stays in the war's save.
When the war is played without a session, the AI takes no part: the roster is
empty outside an active session. That covers a host who resumes from the main
menu without Call for Reinforcements, and a viewer who left and plays their
local copy. When a session opens again, the wrap keeps the AI's slot, and the AI
fights again. Under per-player tech it first settles the deals the host
recorded meanwhile ("AI players' tech").

### In a battle

The first step of every hire (`gw_play/referee.js`) fixes the battle's roster
as `ref.coopAis`, from `model.gwoCoopAi.launchRoster(ref.hireClients)`, so
their tags follow the human count of the hire's own client list ("The two
referees"). A session whose war
has AI records but whose AI modules did not load fails the hire, rather than
fighting without its AI players. Fight is refused for the same reason, and
while an add or kick is under way.

Each AI is one army. Its slot is `ai: true` with a commander, it has
`alliance_group: 1`, and its commander carries its spec tag already, because
the army joins after `referee_config.js`'s tagging loop. It fights at the war's
difficulty tier, with the players' economy: `setAdvEcoMod` is the enemy's eco
cheat and is not applied. The personality template is `uber` under Queller and
`absurd` otherwise. It takes no `GWAlly` tag: the build files use that to mark
a Sub Commander, and an AI player plays as a player would. Its colour continues
the players' sequence: the AIs take
`resolvePlayerColorPairs(humanArmies + AIs).slice(humanArmies)`, and the stock
resolver builds its pairs in order, so no human's colour moves.

Under shared tech every AI fields the host's units under `.player`. Each AI's
commander joins the `.player` specs, as the star's ally's does. The AIs share
one AI tree on the war's Co-op brain, written with the host's AI mods. Race AIs
read their race's tree, which takes those mods aimed at the race's keys
([`ai-pipeline.md`](ai-pipeline.md), "Race trees"). The tree is identical for
every AI, because they share the brain, race, AI mods and tag.
See [`ai-paths.md`](ai-paths.md), "Co-op AI players". Under per-player tech
each AI fields its own, on a tag and trees of its own ("AI players' tech").

**The per-player tech referee is untouched.** An AI army has an `ai` slot, and
stock's co-op referee and the server's lobby map humans onto non-AI armies only.
So the per-player referee's player count and human armies still match, and it
keeps the main referee's files and armies as they are. That holds under
per-player tech too: the main referee builds everything an AI brings there, and
its Sub Commanders' armies are `ai` armies as well.

## AI players' tech

Under per-player tech an AI player has its own loadout, inventory, and tech
cards, as a viewer does. Nobody sits at its controls, so the host makes every
choice a viewer would make. `gw_play/coop_ai_driver.js` settles the AI's deals.
`gw_play/coop_ai_effects.js` and `shared/coop_ai_cards.js` judge its cards, as
[`tech-cards.md`](tech-cards.md), "How AI players judge a card", describes.
`gw_play/cards_coop_ai_tech.js` is the glue. All of it runs on the host alone,
and only in a session.

### The record

An AI's record is complete from the moment it is written, so stock's inventory
modal and every deal path take it at once. Beside the fields every AI record
has, it holds:

- `loadoutCardId`: the loadout the AI starts with, drawn by score.
- `inventory`: its starting inventory, applied, and stored as the server stores
  a viewer's: plain JSON with the global tags only, since every apply rebuilds
  the card-context tags. It is made plain because `GWInventory.save()` is
  `ko.toJS`, which copies the prototype's methods onto the result. A save
  therefore still looks like a `GWInventory` to anything that tests for
  `getTag`.
- `techCardDealCount: 0`: it has settled no deal yet, so it owes every deal the
  host has recorded.
- `gwaioAi.race`: its race. The same race is stamped on the inventory as the
  `playerRace` global tag, which is where `races.raceOf` reads it.
- `gwaioAi.guardiansPrunedAt`, once The Guardians are the last boss: the
  `techCardDealCount` at which the AI last judged its held cards against them
  ("Before The Guardians").

Under Separate races the AI picks its race from those the war offers, which is
the offer a viewer's picker gets, and prefers one that no player fields yet. The
draw comes from the `race` child of its identity stream. Otherwise, and always
in a Cluster war, it fields the host's race. Its commander is then drawn as
under shared tech, from its own race.

A Separate-races war made with a Co-op switch off in the AI modal records
`gwaio.races.coopAiAllowed`, and the AI's offer is cut to those races
(`coop_ai_roster.allowedOffer`). A viewer's picker keeps the whole offer. When
no allowed race is still active, the AI fields the host's race and the log says
`[GW COOP AI] no race allowed for AI players is active`. A Separate-races war
with no switch off records no list, and the AI keeps the whole offer. A war
without Separate races records none either: every AI fields the host's race
there, so the switches do nothing.

Its loadout is drawn by what each loadout does. The candidates are the starting
loadouts and every locked loadout the host has unlocked, less those the AI's
race may not field and those an AI cannot use. An AI cannot use Warp
Commander, whose mass teleport is an order, and an AI gives none; a mod adds
its own to `model.gwoLoadoutsAiCannotUse` ([`tech-cards.md`](tech-cards.md),
"Third-party card mods"). These are left out before any is built. A loadout
that another mod registers in `gw_play` counts too. Each candidate is built as a viewer's loadout is
(`shared/starting_inventory.js`), with the General Commander's Sub Commanders
drawn as a viewer's are (`cards_start_subcdr.js`'s `appendRecordMinions`), and
applied. Then:

1. **A candidate the AI could never fight with is dropped.** `gwc_minion.js`
   deals a Sub Commander only to an army with a basic land factory, a land or
   air unit that is not a fabricator, and a metal extractor, and
   `shared/ai.js`'s `armyGap` is that rule. It counts a unit that GWO does not
   know as such a unit. A candidate is dropped when it lacks an extractor, since
   no ordinary card grants one, or when it has any other gap and its `dull`
   strips every basic land factory, which would strip one a card granted too.
   Today that drops Tourist Commander alone: its `dull` strips every extractor
   and the Jig. A candidate that lacks only the factory or the unit stays, and is
   given both at its first deal (below). The starting vehicle, air, and bot
   loadouts always pass, so the drop never empties the list.
2. **Each candidate is scored** against the base start card alone, `gwc_start`,
   by `scoreLoadout`: the tech-card scorer, less most of the worth of the units
   a card could grant later ([`tech-cards.md`](tech-cards.md), "Scoring").
3. **Under Unique AI loadouts, the loadouts in use are left out.** Those are the
   first card of the host's inventory and of every co-op record, human or AI,
   connected or not, where that card is still a loadout. If no candidate left
   scores above 0, the draw takes from them all.
4. **One candidate is drawn**, each with a chance in proportion to its score,
   from the AI's `coop_ai_loadout` stream ([`galaxy.md`](galaxy.md),
   "Play-scene streams"). The draw therefore differs by war and by AI, and a
   reload draws the same. A candidate at 0 or less is never drawn.

A candidate that cannot be built is skipped. If none can be drawn, the add fails
and gives the slot back.

That build takes seconds, so the lobby makes it after the server has answered
and before the campaign state queue, which it would otherwise hold. It takes the
serial first, because the loadout's stream is keyed by it. A build not settled
within 60 seconds fails the add and gives the slot back, since the lobby is held
until then, and a result that lands later is dropped. Add AI is offered
under per-player tech only once the AI tech modules have loaded and a unit
lookup is in.

### Settling deals

An AI **owes** a deal while its `techCardDealCount` is below
`game.hostTechCardDealCount()`, which is the test the server makes of a viewer
for catch-up. A pass of the driver starts whenever a session opens, the host
records a deal, the records change, the unit lookup arrives, the deck and
`card_units.js` finish loading, or a star-card refresh ends. No pass runs
before that load, because the factory-card pick below reads
`model.gwoCardsToUnits`. A pass with nothing owed does nothing. It serves the AIs in slot
order, and settles each AI's owed deals one at a time, in the order of the
host's history, yielding between them through `gwo_promise.js`'s `soon`. For
each deal it:

1. **Deals the hand as a viewer's would be dealt.** `cards_coop_deal.js`'s
   `pendingHandForRecord` is a viewer's deal with no message sent. It deals from
   the AI's own inventory, at the star the host's history records for the deal,
   from the AI's own `coop_deal` stream, and puts the AI's pre-dealt card for
   that star last. A deal missing from the host's history is declined.
2. **Judges each card by applying it.**
3. **Rerolls, takes, swaps, or declines.** It declines a hand that holds a
   loadout: a loadout is banked, never held, and an AI never banks. It rerolls
   while its best card is poor and a reroll remains, through
   `cards_coop_reroll.js`'s `rerollHandForRecord`, a viewer's reroll that
   stores, sends, and saves nothing. It counts the rerolls spent from the
   hand's length, as that reroll does, so a thin deck's short hand has fewer
   left. It declines a best card worth nothing or
   less, and takes one the bank has room for. With a full bank it judges each
   held card by what its loss would cost once the best card is in, and deletes
   the cheapest for a best card clearly better. It never deletes the loadout in
   first place, nor a card whose loss would leave the AI without a basic land
   factory or an extractor it has now ([`tech-cards.md`](tech-cards.md),
   "Deciding"). Otherwise it declines. While The Guardians are the last boss,
   it never chooses a card that its next prune would delete ("Before The
   Guardians").
4. **Writes one patch.** The patch is the new `techCardDealCount`, plus the
   applied inventory after a take or a swap. A decline still writes the count,
   so the AI moves on.

A deal that finds the AI without a basic land factory, or with one and no land
or air unit but fabricators, as Rapid Deployment starts, assigns it a factory
card in place of a hand. The driver picks one of `gwc_enable_air_t1`,
`gwc_enable_bots_t1`, and `gwc_enable_vehicles_t1` with equal chance, from those
in the war's deck (`model.gwoCards`) that the AI's race can use (`raceCanDeal`),
less any whose factory the AI's cards strip (`armyGapClosable` over the card's
`model.gwoCardsToUnits` entry). Each gives one basic land factory and the basic
units of its domain: the least the AI needs to fight, so no advantage. The pick comes from the AI's `coop_ai_factory` stream,
keyed by the deal, so a reload picks the same card. The card is dealt as
`cheats.giveCard` deals one (`gwoDeal.dealCard`), added last, and applied, and
the result is written as a take. The gap is there from the AI's first deal, so
in practice this is deal 1, and the bank has room then, because every loadout
leaves a free slot (`starting_inventory.js`). If no card qualifies, the bank is
full, the card cannot be dealt, or the gap is still there after the apply (a
third-party `dull` could strip the factory), the deal goes on to a hand as usual
and the log says why. The same held-card rule then keeps the factory card until
another card gives the AI a land factory.

An AI holds only cards it was dealt, as `validateStartingInventory` requires, so
the factory card waits for its first deal, and that comes with the host's first
Explore. An AI added at war start therefore fights without a land factory in any
battle the host fights before it explores.

Only the settled result is written. The hand, rerolled or not, lives in memory,
and the driver never writes `pendingTechCards` or `gwaioStarCards`. A reload
mid-decision therefore reruns the deal from the start, on the same streams. The
hand comes from the deal's own stream, a reroll from its `reroll.<n>` child, and
a tie from the AI's `coop_ai_decision` stream, keyed by the deal and the
rerolls spent ([`galaxy.md`](galaxy.md), "Play-scene streams"). The inventory
written is always an applied one, so the record's units, mods, AI mods, and Sub
Commanders are what its cards give. The referee builds the AI's battle files
straight from them.

The write runs inside the campaign state queue (`enqueueGwCampaignStateApply`),
where every host record write runs, so it cannot interleave with a viewer's
queued write. It re-reads the record first. It writes nothing if the AI has
gone, if the deal was settled meanwhile, or if the AI's cards differ from those
it decided on. A decision made on changed cards is redone, up to three times
for each deal. The patch goes over the fresh record, so a star-card write made
while the AI decided is kept.

Each step is bounded. A deal not settled within 20 seconds falls back to a
quick pick: the first card of the hand in play that is not a loadout, if the
bank has room and its apply lands. Otherwise the deal is declined, and still
counted. An error falls back the same way, but only a timeout counts against
the AI. The decision a timeout abandons stops at its next step, so it queues no
applies ahead of the next deal's and logs no choice that is never written. An
AI whose deals time out twice declines the rest of its deals without
dealing them, until `gw_play` next loads, because the driver keeps that count
in memory. A write the queue has not run within 60 seconds is no longer waited
for, and a later pass takes the deal up again. The write may still run, but
every write checks the count first, so a deal is settled only once. Each of
these is logged ([`live-testing.md`](live-testing.md), "AI players").

After a pass that wrote anything, the host refreshes an open inventory modal,
owes a save of the war ("One save per win"), and owes the viewers a snapshot
("Publishing to viewers").

The driver reads nothing from the scene itself. `cards_coop_ai_tech.js` hands
it:

- `records()`, the AIs to serve in slot order, empty outside a hosted
  per-player-tech session, and `find(playerId)`, an AI's record as it stands.
- Stock's deal counters and history, `dealCount(record)`, `hostDealCount()`,
  and `entryFor(dealIndex)`, and `starAt(starIndex)`, the galaxy star.
- The viewer's deal and reroll cores: `dealHand`, `rerollHand`, and
  `computeRerollDeal(cardsOffered, cardCount)`.
- What judges a card: `effects` (a `coop_ai_effects.js` instance), `lookup()`,
  the optional `fielded(saved, lookup)`, `teamDomains(playerId, lookup)`,
  `namesUnits(cardId)`, `chanceOf(card, applied, star)`, `isLoadout(cardId)`,
  `rerollsRemain(rerollsUsed, cardsOffered)`, and `rerollsOffered(starIndex)`,
  false at a star whose offer is never rerolled, a Replicate star's
  ([`tech-cards.md`](tech-cards.md), "The Replicate pool").
- `shared/ai.js`'s army rule, `armyGap` and `armyGapClosable`, and the factory
  card's `factoryCards(record, applied)` and `dealCard(cardId, applied, star)`.
- The streams, `decisionRng(record, dealIndex, rerollsUsed)` and
  `factoryRng(record, dealIndex)`.
- `enqueue(label, apply)`, the campaign state queue, and
  `write(record, patch)`, which stores a patched copy and returns it, or
  undefined.
- `canRun()`, false while anything a pass must wait for is in flight;
  `running`, an observable a pass holds true; `afterPass()`, which owes the
  save and publishes; and `holdSave()`, `save_debt.js`'s `hold`, which a pass
  holds until it has set `running` false.
- For the prune ("Before The Guardians"): `guardiansLast()`, whether The
  Guardians are the last boss; `guardianView(lookup)`, which resolves the
  Guardians' view of a card; and `canDelete(card)`, whether the card shows in
  an inventory, which is what lets a player delete it. Without them the
  Guardians are never last, and every card shows.

Tests also pass `defer`, `decisionTimeoutMs`, and `writeTimeoutMs`.

### Before The Guardians

The Guardians fight with every player's tech: `guardianMods`
(`gw_play/referee_game_files.js`) gives them the stat mods of the host, of each
connected viewer, and of each AI, and they take every player's AI mods too. So
an AI's held card can help the Guardians more than it helps the AI. Once The
Guardians are the last boss in the galaxy, every other AI star has been cleared
(`shared/defeat_team.js`), so their battle is the only one left and a deletion
costs the AI nothing later. The AI then deletes those cards, as a player could
with Delete Tech. `shared/coop_ai_guardians.js`'s `last` decides that they are
last: some star holds them, and no star holds a boss that is not them.

The Guardians do not take a `raceOnly` mod of a race other than their own:
`races.modsFor` drops it ([`tech-cards.md`](tech-cards.md), "Which races a card
reaches").

An AI **owes a prune** while The Guardians are last, it owes no deal, and its
`gwaioAi.guardiansPrunedAt` is not its `techCardDealCount`. A pass settles
every owed deal first, then serves each owing AI's prune in slot order. The
pass that a defeated boss starts is the trigger, because the glue's computed
reads every star's AI. The prune:

1. **Judges each held card against the inventory as it stands**, before any
   deletion. It skips the card in first place, any loadout, and any card that
   does not show in an inventory. A card that brought a slot, such as an
   upgrade card, is judged: deleting it also takes its slot. A card that
   brought one slot frees none, so its slot adds nothing to its worth; only
   the slots a card brought beyond its own count. A card's worth to the AI is
   what the inventory loses without it, scored as a swap scores a held card.
   Its worth to the Guardians is the same, on their view of the card
   ([`tech-cards.md`](tech-cards.md), "Deciding"), less what a human gives
   them already (below).
2. **Picks the candidates.** A card is one when its worth to the AI is under
   the reroll threshold at no rerolls spent (`rerollThreshold(fullness, 0)`),
   and its worth to the Guardians is above 0. The two scores are never
   compared, so they need not be on the same scale. A candidate whose deletion
   would leave more cards without a slot than the bank has now, such as a card
   that brought two slots in a full bank, is kept. So is one whose deletion
   would leave the AI without a basic land factory or an extractor that it has
   now.
3. **Deletes greedily**, most worth to the Guardians first, then least worth
   to the AI, then by index. Each deletion is applied with those before it,
   from the saved cards by their first index, and stands only if no more cards
   are left without a slot, no gap opens, and the card is still worth less
   than the threshold to the AI once those before it are gone. Two cards that
   each cover the other, such as two that grant the same factory, are
   therefore not both deleted. The others are kept, and the log says why.
4. **Writes one patch** in the campaign state queue: `gwaioAi` with
   `guardiansPrunedAt` set to the deal count it judged at, and after a deletion
   the applied inventory. `upsertRecord`'s merge is shallow, so the patch
   carries the whole `gwaioAi`. The write refuses as a deal's does: the AI has
   gone, the stamp was written meanwhile, or the deal count or the cards
   changed, which redoes the prune up to three times. A write that only stamps
   still owes the save and the snapshot, so a reload does not prune again.

A new deal after that moves the count past the stamp, so the AI judges its
cards again once that deal is settled. The bounds are a deal's: a prune not
settled within 20 seconds, or one that throws, keeps every card and is still
stamped. The one exception is a timeout once step 3 has accepted a deletion:
the prune then writes the deletions accepted so far, as step 4 does. Only a
timeout counts against the AI, and an AI whose decisions have timed out twice
this session stamps without judging. Each of these is logged
([`live-testing.md`](live-testing.md), "AI players").

**A deal while The Guardians are last.** The host can still explore the
systems the defeated factions held, and each explore deals every AI a new
offer. The AI then marks each card that its next prune would pick for deletion,
by the prune's test (steps 1 and 2) on the bank the decision would leave: its
worth to the AI with no deal chance is under the threshold at no rerolls spent,
its worth to the Guardians is above 0, the AI can delete it, and the deletion
would hold. A card the bank has room for is judged as taken, when the hand is
scored. A card that needs a swap is judged once `decide` has chosen the swap,
on the bank without the held card it deletes. If the prune would pick it there,
it is marked and the hand is decided again. `decide` never chooses a marked
card: the AI takes, or swaps in, the best of the others, rerolls while they are
poor, and rerolls or declines a hand of marked cards alone. A deal's fallback
also passes over a marked card. Without this, the AI would take the card and
its next prune would delete it. That costs a reroll it stopped making, the
second-best card it passed over, or, after a swap, the held card it deleted.

The mark leaves out the greedy pass (step 3), so a card the pass would keep
once other deletions raise its worth is still marked. The Guardians' view is
resolved once per deal, and only while they are last. If it fails, the deal
judges the hand as at any other time, and the log says so.

**A human's copy.** The Guardians take each copy of a mod, with no dedupe, so
deleting the AI's copy of a mod that stacks still takes something from them
even when a human holds the same mod: two Commander Armors double their
commander's health twice. A second copy of a mod whose op does not stack adds
nothing, so deleting it would cost the AI a card and take nothing from the
Guardians. The Guardians' view (`shared/coop_ai_guardians.js` `view`, given
`humanMods()` by `gw_play/cards_coop_ai_tech.js`) therefore leaves out each of
the card's mods that the host or a connected viewer holds identically, by
`JSON.stringify`, with an op that does not stack:

- Spec ops (`gw_play/specs.js`): `replace`, `merge`, `tag`, `pull`, and
  `clone`. `wipe` is left in, since it is not reliably idempotent, as are
  `multiply`, `add`, `push`, `prepend`, and `multiplyOrCreate`, which stack.
- AI-mod ops (`gw_play/referee_ai.js` `aiModOps`): `replace`, `unset`,
  `remove`, `silence`, and `widen`, and `load`, whose file is written once
  however often it is loaded. `append`, `prepend`, `new`, and `squad` push a second
  copy, so they are left in.

Other AIs' copies count in full, since each AI judges its own. A card left
worth nothing to the Guardians only because of the humans' copies is kept, and
the log tags it `human-held`.

The humans' mods are read when the prune runs. If a human later deletes their
copy, or a viewer holding it disconnects before Fight, the AI's kept copy helps
the Guardians again, and it is not judged again until the AI's next deal. This
is the same staleness the prune accepts for a viewer who connects later. A
viewer's mods also come from their stored record, so they can lag a GWO update
("Records at launch").

### Holding the war

`model.gwoCoopAiDeciding` is true on the host while a pass runs, or while any AI
owes a deal it has yet to start. Once the AI tech modules have loaded, it is also
true while any AI owes a prune ("Before The Guardians"). A failed load of those
modules therefore never holds the war on a prune. It holds what a viewer
choosing tech holds.
Fight is blocked, with the tooltip "Waiting for players", and `fight` and
`restartFight` refuse. `model.explore` refuses too, unless it is a replayed host
action or a forced host reroll, and the Explore button greys as it does while a
player sets up: `coop_ai.js` rebinds its disabled look to
`model.gwoExploreBlocked` before `gw_play.js` binds it. The star-card refresh waits as well
("Per-player pre-dealt cards").

### Publishing to viewers

Viewers learn of an AI's tech, as of its arrival and its departure, from a
snapshot. Under per-player tech the server applies a viewer's tech choice to
its own copy of the war before the host has it, and a snapshot replaces that
copy whole. A snapshot sent in between drops the choice there, and the server
then leaves that viewer picking, which blocks the host's Explore and Fight.

So `gw_play/coop_publish.js` holds every snapshot GWO sends as a debt until
every viewer is level: an AI's add or kick (`coop_ai_lobby.js`) or pass
(`cards_coop_ai_tech.js`), a viewer's reroll (`cards_coop_reroll.js`), a
viewer's General Commander setup (`cards_start_subcdr.js`), a viewer's
report of their loadouts (`treasure_loadouts.js`), the star-card refresh
(`cards_coop_star_cards.js`, "Per-player pre-dealt cards"), and the dev cheats
(`cards_cheats.js`). The test is the star-card refresh's own,
`viewersReadyForStarRefresh`, over the connected viewers: nobody is mid-setup,
the host is not exploring, no AI is deciding, and every viewer is loaded and
level with the host's deal count. A viewer with an offer open is not level, so
no choice can be in flight when the snapshot goes out. The module returns one
object, so the scene has one debt, and a later reason replaces one still held.
The module settles a held debt itself, from a computed over those inputs that
it makes when it first holds one, so a held snapshot goes out even if the AI
modules fail to load. With no viewer connected the debt is dropped, since a
viewer who joins asks for a snapshot as its first step.

An action that publishes more than once holds the debt with `hold()` until it
ends, so it sends one snapshot. The AI stars' deal (`cards_ai_star_deal.js`)
holds it from its start to the star-card refresh it ends with, and `model.win`
takes that hold before `winTurn`. The star-card refresh holds it while it runs,
so an AI player's pass that ends after the deal still sends one: its snapshot
waits for the re-deal that starts when the pass ends. A win therefore sends one snapshot
for the AI players' deal and the star cards together. A dev cheat (`cards_cheats.js`)
holds it across the AI stars' deal it starts, then publishes
`gwo_cheat_test_cards` or `gwo_cheat_give_card`. A hold also applies under
shared tech, where the debt otherwise goes out at once.

A reroll is the one exception. The rerolling viewer waits for the host's reply
with its offer hidden, so it cannot choose while the snapshot goes out. The
reroll's snapshot therefore goes out at once when no other viewer has an offer
open or deals to catch up, which with one viewer is always. Only while another
viewer has one is it held, and then the server's copy of the rerolling viewer's
hand, and the other viewers' view of it, wait until everyone has chosen. If the
rerolling viewer's `gw_play` reloads in that window, the server shows it the old
hand, and a pick from it gives a different card or is refused by the host.
The reroll does not wait for `hold()` either, so a reroll during the AI stars'
deal can send a second snapshot for that action.

### One save per win

A win from explore writes the war once. The AI stars' deal re-deals the star
cards, which changes records, and an AI player's pass that the deal's turn
starts changes them again. Each of these used to save the war, and on a large
galaxy each write is a frame of most of a second.

So `gw_play/save_debt.js` holds the host's save as a debt, as
`coop_publish.js` holds a snapshot. `owe(game, withStars)` writes at once when
nothing holds the debt. Otherwise every call joins one write, made a tick
after the last `hold()` is released, which saves the star systems if any call
asked to. The tick lets a hold taken as another ends keep the debt owed: the
star-card refresh that a pass's end starts holds it before the pass lets go.
The module returns one object, so the scene has one debt. A failed write is
logged there, and rejects every call that joined it.

Three things hold it, each beside its hold on the snapshot: the AI stars' deal
(`cards_ai_star_deal.js`), from before `winTurn` to the end of its re-deal;
the star-card refresh, while it runs; and an AI player's pass, while it runs.
`model.win` owes its save and waits for it before it opens the exit gate, so
when a pass is running at the pick, the gate opens once the pass and the
refresh after it have ended. The refresh and the pass owe their saves and
publish at once, because each holds the debt it owes: waiting for the write
there would never end. The snapshot reads the war in memory, not the save, so
it does not wait for the write.

Every other save, a viewer's reroll among them, still writes at once through
`save.js`. The war's first deal and the dev cheats' deals each still save
twice.

### Catching up

A new AI owes every deal the host has recorded, from the first. It settles them
all before the next battle, in history order, each at the star of the host's
deal. At a star it holds no pre-dealt card for, its hand is a full one. An Add
late in a war therefore takes longer.

The same holds after a war played without a session. The host goes on recording
deals while its AIs sit out, and their counts stay where they were. When a
session opens again, each AI settles the deals it missed before the next battle.

A kick deletes the record for good, so an AI added afterwards is a new record
whose deal count starts again at 0. It inherits nothing from the kicked AI, and
catches up on the whole war.

### Star cards and the treasure planet

The star-card refresh deals each AI its own card on every selectable AI star,
as it does each viewer, and the driver puts that card last in the AI's hand at
that star ("Per-player pre-dealt cards"). At the treasure planet an AI is dealt
an ordinary hand rather than a loadout, because it counts as owning every
loadout ("Treasure loadouts"). A Replicate star has no star card, and an AI's
hand there comes from the Replicate pool, as every player's does.

### The inventory view

Under per-player tech an AI's slot row shows stock's Inventory button. It opens
stock's inventory modal on the AI's record, found by its id, once the record
holds what the modal needs, which stock's own
`validateGwCampaignInventoryRecord` decides. Records travel in every snapshot,
so a viewer can open it too. The war panel's line for each AI names its own
loadout and race.

### A per-player AI in a battle

Under per-player tech each AI fields its own inventory and race, and the main
referee builds everything it brings. `launchAis` leaves out an AI record with no
inventory. Each AI has:

- **A tag of its own**: the next player tag after the humans',
  `perPlayerTech.getPlayerTagGivenIndex(humans + slot)`, where `humans` counts
  the clients connected at the hire. With the host and one viewer connected, the
  first AI is `.player1`. The tag is not stored, so it can change from battle to
  battle.
- **Its own specs**: its units plus `model.gwoSpecs`, generated on its tag with
  its own mods. Its units and mods follow its race's capability cells and
  jobs, and its commanders are retagged, exactly as the host's are
  (`referee_game_file_paths.specPlan`).
- **Its own AI tree**: `player_coopai_<serial>/` on its co-op brain, so an MLA
  AI's tree carries its own AI mods ([`ai-paths.md`](ai-paths.md), "Co-op AI
  players").
- **Its Sub Commanders**, built as a viewer's are
  (`perPlayerTech.buildViewerSubcommanderArmies`), on its tag, and reading a Sub
  Commander tree of its own with unit maps written for its tag. Their colours
  come after every human's Sub Commanders and before the star's ally ("Colour
  allocation").

Each AI adds hundreds of files to a battle, which is why the host's own pass
hands its files over as JSON text ("The two referees").

An AI's cards count wherever GWO asks what any player holds, while a session is
active: `anyPlayerHasCard` and `getAllConnectedPlayerCards` in `shared/cards.js`
include them. So an AI's Tsunami Tech floods the battle's planets and its
Bounty Tech turns on bounty mode, as a viewer's do. The Guardians, who turn the
players' technology against them, take each AI's unit mods, AI mods, and cards
along with every other player's. Race Guardians read a race tree, which takes
those AI mods aimed at the race's keys ([`ai-pipeline.md`](ai-pipeline.md),
"Race trees").

## Addressing a host's reply

A host→viewer operator that carries one player's result is addressed with
`target_client_id`. **The server is the enforcement point.** It resolves the id
against its own connected clients. It refuses the send outright when that client
is not connected. It relays only to the clients that matched. It also rebuilds
the envelope as `{type, payload, request_id, timestamp}` on the way through, so
`target_client_id` never reaches the viewer at all.

That is why the handlers do not check who a result is for. `payload.client_id`
is the host's echo of which player it acted on. The handler uses it to find the
record. It is not a claim to validate against local identity. Re-validating it
would be worse than redundant: `client.id` is per-connection, so the check would
start rejecting a player's own results the moment they reconnect. That is the
same reason `gwo_streams.coopPlayerKey` prefers `record.playerId`.

Every reply that concerns one player addresses itself, including the failure
replies (`cards_coop_reroll.js`'s `failReroll`, `cards_start_subcdr.js`'s
`failSetup`). An unaddressed error would put one viewer's refusal on every
viewer's screen. Four host→viewer operators carry **no** target, and all four
are broadcasts by design: the ping, which self-identifies and deduplicates by
`ping_id`, the star-card name sync, the launch progress (`gwo_launch_progress`),
and the war end (`gwo_war_end`).

## Rerolls

A viewer's reroll request is a round trip: viewer → host → viewer. Two operators
in `gw_play/cards_coop_reroll.js` implement it. The size of the remaining hand
encodes the number of rerolls used, since each reroll spends one more of the
offered cards.

That count needs the size the offer was dealt at, not the size the viewer's hand
is worth now. A viewer can delete a card while the offer is open, and a delete
from a full hand, or of the Lucky card, makes the hand worth one card fewer.
`rerolledHandFor` therefore never weighs the inventory. The server strips
`cardsOffered` from the offer ("Per-player pre-dealt cards"), but an offer not
yet rerolled is still as long as it was dealt, so the first reroll takes the
offer's length. That reroll writes `cardsOffered` to the host's own copy of the
record, and every later reroll reads it from there. A thin deck's short hand is
sized by its length as well. That deals the same hands as counting each missing
card as a reroll spent.

The host's own reroll path and the viewer path both keep the new cards hidden
behind the scanning overlay for a cosmetic two-second beat. That delay is
scheduled but not awaited.

A viewer's request that gets no answer within 2 minutes is let go: the overlay
drops and the offer shows again. No host may be connected, or the host may have
reloaded mid-exchange. The request is not sent again; the viewer can reroll
again. The viewer waits only on its newest request, so an answer to an older one
is ignored while a newer one waits. A late answer is applied only while the
offer it replaces is still open: once the viewer has chosen, the server holds no
offer, so it is dropped. The timeout does not close every gap. A host whose
campaign queue holds a request past it can still reroll a hand the viewer has
since chosen from, and that reroll's snapshot reopens the offer on the server.

The host re-reads the viewer's record after the deal and writes the new hand
onto that copy. If the pending hand changed meanwhile, the reroll is refused as
stale. Otherwise a debt a host win set in the window would be lost ("Per-player
pre-dealt cards").

## General Commander setup

Under per-player tech, a viewer who picked the General Commander loadout asks
the host once for its Sub Commanders. The request is the
`gwo_setup_general_commander` operator, and the host replies with
`gwo_setup_general_commander_result`. `gw_play/cards_start_subcdr.js` wires the
two operators, and `viewerRequest` in `gw_play/general_commander_setup.js` decides
when to send.

The request can go only once the viewer is connected and per-player tech has
synced. Either can land after `gw_play` loads, so the caller runs `send()`
again whenever those or the viewer's record change. Once the host has answered,
nothing is sent again, so a refusal cannot become an endless resend.

The host sends no answer when the request is lost. A host with no handler for it
only logs, and a dropped connection takes the request with it. So a request
unanswered after `retryMs` (15 seconds) is tried again, up to `maxRetries` (3)
times per connection. A request sent before the viewer stopped being ready is
treated as lost.

## Whose selection is whose

A viewer's selection follows the host's moves. That is right until the viewer
picks a star of their own to view. `gw_play/coop_selection_follow.js` hijacks
`applyCampaignAction` and restores the viewer's own choice once the replayed
action settles. The scene entry is the thin `gw_play/coop_selection.js`, which
exists only to `_.defer` into it. `systems.js` replaces `model.selection`
outright, so `coop_selection.js` can take the subscription only after every
`gw_play` mod loads.

The choice has to be restored **afterwards** rather than defended.
`applyCampaignAction` writes the destination into `selection.star` itself,
because the base game's `move()` reads its destination from there. Blocking that
write would break the replay.

A viewer counts as having chosen while its selection is neither empty nor the
star the host stands on. Selecting the host's own star is therefore how a viewer
starts following again. A selection that the host later moved onto needs no
restoring. The tracking subscription ignores writes made while
`gwCampaignReplayingAction` is set. Those are exactly the host-driven writes.

## Pings

A viewer selects a star and presses Ping. The host and every other viewer then
get a pulsing marker on that star and the game's own ping cue. They also get a
chat line naming the sender. Two operators carry it, viewer → host → every
viewer: `gwo_ping_star` and `gwo_ping_star_broadcast`
(`gw_play/coop_ping_operators.js`).

A ping changes nothing. That fact shapes the whole subsystem:

- **Both handlers return nothing.** A returned promise joins
  `gwCampaignStateApplyTail`, and a ping has no business in the queue that
  orders authoritative updates. Nothing sets `stale_snapshot`, writes a record,
  or saves.
- **The relay broadcasts with no options object at all.** Omitting both
  `target_client_id` and `target_client_ids` is what makes the server relay it
  to every connected viewer.
- **It needs no inventory record**, so it works for the unauthenticated viewer
  whose empty `uberId` breaks every record-keyed path above. The cooldown and
  the chat label key on `client_name` instead, and on the `id::name` composite
  key after that.

The pinger renders locally on send and drops the returning broadcast by
`ping_id`, rather than waiting for the round trip. That buys instant feedback on
the click. With a host on an older GWO, the ping therefore degrades to "only the
pinger sees it" rather than to a dead button. Such a host logs the unknown
operator type and ignores it.

Rate limiting is on both sides because the relay has none of its own. The
viewer's 3s cooldown is UI feedback, greying the button. The host's cooldown is
the real one. It is deliberately **shorter** at 2.5s, because the viewer's clock
starts at the click and the host's at receipt. The ping cue is throttled
separately again, at 250ms: pings from different clients can legitimately land
together.

### The marker

`gw_play/coop_ping_marker.js` attaches an expanding ring and an exclamation icon
to `system.systemDisplay`, one per star. If the star is pinged again, the marker
restarts rather than stacks. Three things about it are not obvious:

- **`z = 2` is load-bearing.** `systems.js`'s `sortContainer` orders an
  undefined `z` ahead of every number, so an unlabelled container sinks below
  the star icon.
- **There is no `createjs.Tween`**, because `gw_play.html` loads EaselJS alone.
  The pulse therefore uses a `tick` listener that reads the wall clock, like
  `systems.js`'s rotating selection icon. `galaxy_map_perf.js` would otherwise
  render it at the idle 10fps. That is the reason for
  `model.gwoRequestInteractiveFrames`.
- **The `_.delay` cleanup is not a redundant safeguard.** `updateStage` stops
  re-arming its `requestAnimationFrame` while `hidingUI()` is true. Ticks
  therefore stop dead during a battle launch, and a tick-only marker would still
  be frozen on the map on return.

### What can be pinged

`canPing` drives both the button's visibility and the send. A click that lands
as the war moves on therefore cannot pass it. A star is pingable when this
client is a connected viewer, the star index is one the galaxy has, and
`star.explored()` is false. An explored star is already taken, and there is
nothing left there to ask the host for. That observable travels in
`syncViewerStarsFromGame`'s copy list, so a viewer's own copy is maintained
rather than inferred.

Every check but the connected viewer's lives in `starOpenForPing`, which the
host's pings for its AI players share ("AI pings"). The checks of the war alone
are `warOpenForPing`.

It also refuses while the turn state is `explore` or `fight`. Once the host
commits to a destination, where to go next is no longer a question. Testing for
those two rather than for `begin` is deliberate. **The state only returns to
`begin` on the next `move()`**, so a finished exploration rests at `end`. That
is exactly when somewhere to go next is worth pointing at. Gating on `begin`
instead left the button dead from the moment a star was finished until the host
left it.

Two things sit outside the turn state and are tested alongside it. One is
`scanning()`, which is raised a beat before the state moves. The other, under
per-player tech, is whether **anybody** still holds a tech offer.
`gwCampaignPlayerSetupBlocked` answers that for the host and returns false flat
for everyone else. `techChoicePending` therefore applies the same shape test to
the records themselves: the local offer plus every connected client's. Every
client has those records, because records travel in the snapshot.

The button is a sibling of the stock action row inside
`#selected-system-anchor`, not a member of it. That row is gated on
`canShowCampaignActionButtons`, which is false for exactly the viewers Ping is
for. `gw_play/coop_ping.js` injects the button synchronously, before the scene's
single `ko.applyBindings`. It takes its dependency on `model.selection.star`
inside a `_.defer`. `systems.js` replaces `model.selection` wholesale, and a
computed built at load time would subscribe to the observable that the
replacement orphans.

### AI pings

A co-op AI player pings too, in either tech mode, so the players can see where
it wants to go next. It has no client to send from, so the host pings for it.
`gw_play/coop_ai_pings.js` holds the rules, and `gw_play/cards_coop_ai_pings.js`
is the glue.

**When.** An AI considers a ping once in each window. A window is keyed by the
host's turn count, the current star, the host's deal count, and a digest of the
cards every AI would find at every AI star. So a move, a won star, a deal, or a
re-deal of the stars' cards opens a new one, and a judgement made on cards
since replaced is dropped. It is open only while the host could ping at any
star (`canPingAsNow`, below), so the window and the send make the same checks
of the war. It is also open only while the session has an AI in it, the unit
lookup is in, the current star is explored, no player is setting up
(`gwCampaignPlayerSetupBlocked`, which also counts a viewer still loading or
picking a loadout), no AI is settling its deals, the war is not over, and
nothing is re-dealing the stars' cards: neither the deal of the selectable AI
stars' cards, which a won star starts, nor the star-card refresh it ends with. An AI
therefore judges the cards the stars will offer. The AIs settle in slot order,
the first 1.5 seconds after the window opens and each after it 1.2 seconds
later, so their pings do not land together. Judging takes time, so each checks
the window again before it pings. A window that closes before an AI has settled
reopens for it.

**Which star.** The candidates are the unexplored AI stars the host can move
to, other than the current one, and the treasure planet only when it is the
only one. Each star's card is the one the AI would find there: its own
pre-dealt card under per-player tech, and the star's card under shared tech.
The AI judges that card as it would in a hand
([`tech-cards.md`](tech-cards.md), "How AI players judge a card"), against its
own inventory under per-player tech and the host's under shared tech. A star's
threat is the intelligence panel's own measure, `shared/star_threat.js`, which
the panel reads too, so an AI weighs what the players see. A star scores its
card's value as a share of the best card's, less 0.6 of its threat as a share
of the worst threat's. The best score wins, then the nearer star, then the
lower index.

Exploring a neutral star deals a full hand with no battle, so the nearest
unexplored neutral star the host can move to competes with the AI stars. It
joins them as a candidate with a card worth 10 and no threat, but only when
there is at least one AI star to weigh it against. The neutral star is never
pinged.

**Only when it cares.** An AI pings when it **wants** its best star's card,
which is worth 10 or more, about a factory's unlock. It also pings when its
best star leads the runner-up by 0.25 or more, a clear **lead**. A lone
candidate counts as a lead only when its threat is below the median of every
AI star's. Otherwise it stays silent. It is also silent when the neutral star
ranks first. An AI star outranks it only with a card worth 10 or more, so while
a neutral star is in reach an AI pings only a card it wants. It stays silent
too for a star another AI pinged in the same window, and for the star it
pinged last. A new star within 20 seconds of its last ping waits: the AI
tries again once the 20 seconds are up, in the same window. A ping the host
refuses is logged and not tried again in that window.

**Sending.** `pingStarAs(star, sender)` in `coop_ping_operators.js` is the
host's send on another's behalf. `canPingAs` makes the viewer's checks of the
war and the star (`starOpenForPing`), and asks that this client be a connected
host rather than a viewer. `canPingAsNow` is the same without the star. The host's cooldown keys on the AI, as it does on a
viewer. The broadcast is the viewer's own `gwo_ping_star_broadcast`, naming the
AI as its sender, and the host shows the ping locally. So every client gets the
marker and the chat line "`<AI name>`: Ping! `<star>`". `gw_play/coop_ping.js`
exposes the send as `model.gwoPingStarAs` and `model.gwoCanPingStarAs`, and
the window's check as `model.gwoCanPingAsNow`.

Each settle logs one line ([`live-testing.md`](live-testing.md), "AI
players").

**The glue.** `cards_coop_ai_pings.js` hands `coop_ai_pings.js`:

- `ais()`, the AI players in the session in slot order, as `{ id, name }`.
- `windowKey()` and `windowOpen()`, the current window and whether it is open.
- `candidates()`, the stars an AI may ping, as `{ star, hops, threat }`, and
  `allThreats()`, every AI star's threat.
- `neutral()`, the nearest unexplored neutral star the host can move to, as
  `{ star, hops }`, or undefined. A tie goes to the lower index.
- `cardFor(ai, star)`, the card the AI would find there, if any, and
  `valueOf(ai, card, star, memo)`, its worth to the AI or a promise of it.
- `ping(star, sender)`, true when the ping went out.

Tests also pass `delay(fn, ms)` and `now()`.

`valueOf` asks `coop_ai_pings.valueOfCard(judge, holder, card, star, memo)`.
The `judge` is the driver's own judging tools: `effects` (a
`coop_ai_effects.js` instance), `lookup()`, `teamDomains(playerId, lookup)`,
`namesUnits(cardId)`, `chanceOf(card, applied, star)`, `isLoadout(cardId)`,
and the optional `fielded(saved, lookup)`. The `holder` is
`{ playerId, inventory, commander }`, with the saved inventory the card is
judged against. The `star` is the galaxy star itself, which a card's `deal()`
takes, and the `memo` is shared by the cards an AI judges in one window.

## Per-player pre-dealt cards

Under per-player tech each viewer gets their **own** card on every selectable AI
star. The host deals it from that viewer's inventory
(`gw_play/cards_coop_star_cards.js`), and the card joins their hand when they
explore. `star.cardList()` remains the host's own. A viewer never sees it.

Each co-op AI player gets its own card the same way. The refresh walks the AIs
as clients with the role `"ai"` and their record's id
(`model.gwoCoopAi.clients()`), and the driver puts an AI's card last in its hand
at that star ("AI players' tech").

The transport is a top-level `gwaioStarCards` field on the co-op player
inventory record, `{turn, cards: {"<star>": card}, redealOwed}`. `redealOwed` is
present only while a re-deal is owed (see below). Three things rule out the
alternatives:

- Host→viewer operators reach only **connected** clients and are never replayed.
  They therefore cannot carry state a late joiner needs.
- `applyCampaignSnapshot` calls `game.load()`, which rebuilds every star object.
  The next snapshot wipes anything written into `star.ai().cardName` on a
  viewer. That is why the intelligence panel reads the record through
  `gw_play/coop_star_cards_view.js` rather than the field
  `gwo_sync_star_card_name` maintains for the host.
- Records **are** in the game save, and therefore in every snapshot.

Note the asymmetry that makes this work. The server drops anything added inside
`pendingTechCards`, because it rebuilds that object as
`{star, cards, dealIndex, updatedAt}`. Every merge of the _record_ is an
`_.assign` over the existing one, on both the server and the client, so a novel
top-level field survives. `cardsOffered`/`rerollsUsed` are the standing example
of the first half: they only persist on the reroll path, which writes the record
locally.

**Only the host's own per-turn deal replaces a card a viewer already holds.**
Only `dealCardToSelectableAI` calls `refresh({redeal: true})`. Every other
trigger fills gaps. `game.stats().turns()` moves on every `GWGame.move()`, while
the host's cards are re-dealt only after a win. A refresh keyed on the turn
would therefore change what a star advertises to a viewer while the host was
merely travelling to it. The card would then no longer be the one in their hand
on arrival.

**What triggers a gap-filling refresh.** A computed in `gw_play/cards.js` calls
`refresh()` whenever one of its reads changes. The turn deal covers the
ordinary case. The computed covers the cases that do not pass through a turn: a
viewer joining, a rejoining viewer finishing its catch-up deals, and a re-deal
the gate below turned away. `refresh()` itself reads `gwCampaignActive`,
`isCampaignHost`, and `gwCampaignPerPlayerTechCards` before it returns, so those
subscribe the computed. The gate's inputs are read by `runRefresh`, which
starts a tick later, too late to subscribe it, so the computed reads them
itself. `game.turnState()` is among them because the gate refuses every refresh
during exploration, so the end of exploration is what retries. So is
`model.gwoCoopAiDeciding`: the gate also refuses while an AI player settles its
deals, and the end of that catch-up retries in the same way.
`game.stats().turns()` is deliberately not read: it changes on every hop, and a
move must not disturb an offer already advertised. The first hop out of `end`
still refreshes, through `turnState`, but that refresh only fills gaps unless a
re-deal is owed.

A gap-filling refresh does not run while the AI stars' deal is held or running
(`dealing()` in `gw_play/cards_ai_star_deal.js`), as the re-deal that ends it
covers every star. `refresh()` reads that count, so the computed refreshes
again when it falls to zero. A win from explore takes the hold in `model.win`
(`gw_play/cards_win.js`) before stock's `winTurn`, which sets `turnState` to
`end` before the deal starts. Without the hold, a win that made a star
selectable started a gap-fill that wrote it and sent its own snapshot, and the
re-deal sent a second one about three seconds later.

The host deals the AI stars one star per task, so the deal spans several
frames on a large galaxy. The host cannot move until every star is dealt:
`model.gwoAiStarsDealing`, set by `gw_play/cards_ai_star_deal.js`, blocks
`canMove` in `gw_play/systems.js`. A host who moved mid-deal would reach a
star before its new card, and a win there could start a second deal that
interleaves with the first. A win blocks moving from before `winTurn`,
through the same `hold()` that keeps the gap-fill off, as the deal starts only
once `winTurn` settles. The block ends with the stars; the re-deal that follows
does not hold it.

A re-deal the gate below turns away is **owed**, not dropped. So is one made
while no viewer is connected, and one that fails. The next refresh the gate
allows pays it. This matters because the host re-deals after a win, which is
exactly when viewers hold `pendingTechCards`. A dropped re-deal left them with
last turn's cards, which could duplicate cards they had just taken.

The debt is kept **on each viewer's record**, as `gwaioStarCards.redealOwed`.
A re-deal sets it on every co-op record before the gate is consulted: every
viewer's, connected or not, every AI player's, and the host's own, in one
write of the records array (`coopHost.upsertRecords`), not one per record
("Records writes"). The host's
flag is inert: the refresh walks only viewers and AI players, so nothing reads
or clears it. The write that stores a viewer's new cards drops it, so each debt
clears only when that viewer's own re-deal succeeds. A viewer with nothing left to re-deal has the flag dropped on
its own. Otherwise the first gap-filling refresh of the next turn would re-deal
them.

The record is where the debt belongs for three reasons:

- **It survives a gw_play reload.** Records are in the game save, and every
  caller of `refresh({redeal: true})` saves afterwards, or owes a save
  ("One save per win"). Held in memory, the
  debt was lost on a reload between the refused re-deal and the viewer's
  choice, while the viewer's `pendingTechCards` survived.
- **It reaches a viewer who was away.** A viewer disconnected when the host
  re-deals is owed the re-deal like any other, and is paid on their return.
- **It is per viewer.** A single war-wide flag would not work: after one viewer
  failed, it would owe the re-deal again to viewers already re-dealt. Their
  record write triggers the next refresh, so each such viewer would get a new
  card on every refresh for as long as the other viewer kept failing.

A refresh that changes a record owes a save of the war ("One save per win"),
and publishes a snapshot through `coop_publish.js` ("Publishing to viewers"). The refresh checks the
gate only before it starts, and on a large galaxy it runs for a second or two,
so the host can explore, or a viewer get an offer, before it ends. The held
snapshot waits for them. With no viewer connected, as when the host plays with
AI players only, no snapshot goes out. A viewer who joins later asks for one,
and the save already holds the records.

A failed save does not create a re-deal debt, because the re-deal already
happened in memory. `refresh` starts `runRefresh` on a later tick for the same reason the
records matter: owing a re-deal writes records, and `cards.js` refreshes on
every record write. Run synchronously, that refresh would start before
`refreshInFlight` is set, run alongside this one, and re-deal the same viewer
twice.

The refresh depends on two ordering rules:

- **Re-read the record immediately before writing it.**
  `upsertCoopPlayerInventoryData` replaces the whole record, and `chooseCards`
  is async, so a catch-up deal can land `pendingTechCards` in the window.
  Writing over a clone captured before the deal erases it. That viewer then
  waits forever on an offer the host thinks it sent. A viewer whose
  `inventory.cards` changed in the window, by a tech choice, is not dealt any
  further stars and not written at all: their deal was against the old cards.
  The write that changed them triggers another refresh, which deals them
  again, re-dealing them if a re-deal is still owed. The test compares the
  cards, not the inventory, because stock stores `inventory.save()` with
  GWInventory's methods on it and `coopHost.upsertRecord` drops them.
- **A refresh must not run while anyone is still catching up.**
  `gwCampaignPlayerSetupBlocked` is not sufficient on its own. It reads
  `client.loading_status`, which arrives on `gw_campaign_control` broadcasts.
  Those broadcasts are deliberately never queued and can lag the record update.
  `viewersReadyForStarRefresh` therefore also requires every connected viewer to
  be level with `game.hostTechCardDealCount()`, the server's own catch-up
  predicate. That closes the loop: the snapshot a refresh publishes makes the
  server sweep every client for catch-up, and the gate guarantees that sweep
  finds nothing. Without it, a viewer rejoining ten deals behind would drive ten
  full re-deals of every selectable star. An AI player must be level too, which
  it is once the host has settled its deals. It has no connection to load, so
  the loading tests skip it, and the gate refuses outright while any AI is
  settling its deals. The refresh in turn holds a `busy` flag while it runs,
  and the driver starts no pass until it drops, so the two take turns.

Hand sizing: the pre-dealt card is passed as `systemCards`, and the draw count
is reduced by one. The stored hand is therefore still `cardsOffered` long.
`computeRerollDeal` derives the spent rerolls from that length, so lengthening
it would hand the viewer a free reroll. A reroll drops the pre-dealt card. That
matches how `model.rerollTech` empties the star's card list for the host.

## Treasure loadouts

The treasure planet's loadout is **not** pre-dealt at war creation. It is
derived at exploration from the acting player's own locked pool. The same code
serves the host and every viewer, and each is judged by their own unlock record
(`gw_play/treasure_loadouts.js`). A player who owns every loadout gets an
ordinary tech deal there instead.

A co-op AI player counts as owning every loadout: `recordHasUnlockedLoadout` is
true for any record that carries `gwaioAi`. It banks nothing, so a loadout would
be wasted on it. It is therefore dealt an ordinary hand at the treasure planet,
and it never holds a won war open for the loadout the Guardians still owe
(`anyPlayerCanUnlockLoadout`, which `gw_play/victory.js` reads).

Deriving rather than storing is what lets a catch-up deal replay a star for a
viewer who was absent when it was explored. Keyed on `(player, star)` alone, the
offer reproduces exactly. It also means a host who unlocked everything no longer
denies the planet to everyone else.

**Winning one unlocks the commander and grants nothing in this war.** The card
is banked and never enters the inventory. `model.win` banks it and passes `-1`
to `winTurn`, which still clears the star and ends the turn. Left in the
inventory, the card would read as tech held. `cardsOfferedCount` tests `hasCard`
for the Lucky Commander, so it would keep granting a fourth card on every
explore. The base game instead adds the card and a free slot to cover it
(`gwc_start_*.buff`'s "Don't clog up a slot" branch). GWO does not.

The server already banks a viewer's loadout choice without touching the
inventory, but only for ids that pass `isBaseLoadoutCardId`. It pushes every mod
loadout into the viewer's war inventory instead. GWO therefore intercepts
**every** loadout id on a viewer, the base ones included. It banks the card
locally and submits `-1`.

## The per-player loadout scene

`gw_coop_per_player_loadout` is its own scene. It is where a viewer picks their
war loadout and, under Separate races, their race. Before PA 124753 it has to
build that loadout's starting inventory itself rather than inherit the host's.
From 124753 the host builds it ("Loadouts built on the host"). GWO loads
five scripts in it: `shared/loadout_race_badges.js`,
`shared/race_picker_view.js`,
`gw_coop_per_player_loadout/race_picker.js`,
`gw_coop_per_player_loadout/gwo_loadouts.js`, and `shared/tooltips.js`.

Four things about it are not obvious from the scene it sits in:

- **The view model knows nothing about the war.** It has no player faction, but
  Cluster start cards read `global.playerFaction`. It has no race, and no war
  settings. `host_war.js` therefore loads the campaign game through
  `GW.manifest.loadGame(model.activeGameId())` once and caches the promise for
  both scene scripts. It resolves
  `{ faction, colour, race, races, perPlayerRace, loadouts }` always and never
  rejects,
  because a loadout preview outside a war still has to render. A war it cannot
  read, such as an id stock's `loadGame` has not stored, is one with no races.
  Both scripts wait on the same jQuery promise, and jQuery 2.1.4 runs no later
  callback on a promise once one has thrown. So the race picker's callback
  catches its own throw, or Join would wait for good.

  `colour` is the war's `global.playerColor`. It paints the commander preview
  the way the war setup's Commander picker does: the same
  `race_picker_options.commanderTint` rotates the art's hue to the faction's.
  `races` is the war's recorded offer intersected with the host's active server
  mods. See [`races.md`](races.md), "Assignment and persistence", for why the
  intersection uses the host's set and not this client's, and why no answer
  removes nothing.

- **The deck it deals from is the loadout list, not the tech deck.** The scene
  deals exactly one card, the loadout. It therefore loads `loadouts.allCards`,
  the same list the picker offers, rather than calling `setupGwoCards`. That
  deck holds GWO's own loadout ids and third-party _tech_ ids, but never a
  third-party _loadout_ id. A card mod pushes such an id onto
  `model.gwoStartingCards` or `model.gwoNewStartCards` instead.

  Building the deck from `setupGwoCards` made another mod's loadout selectable
  and then undealable. The base scene's only failure handler is a
  `console.error`, so Join appeared to do nothing. `gw_start/setup.js` loads the
  host's start cards from `allCards` for the same reason.

- **The picker's markup is injected synchronously.** `ko.applyBindings` runs as
  soon as the scene scripts return, so anything added after that is never bound.
  GWO inserts the race control and the commander display at scene-script time.
  They stay hidden until `host_war.load()` says the war has races to offer. For
  the same reason the commander name and portrait lookup is a scene script
  rather than a module. The markup binds to it before any `requireGW` could
  resolve.
- **`validateStartingInventory` refuses rather than proceeds.** It asserts that
  the chosen card produced exactly one card, in first position, with `maxCards`
  a number that leaves room beyond it. Anything else rejects the deferred,
  because a loadout that quietly banked tech would hand the viewer cards nobody
  dealt them. The check and the build it guards live in
  `shared/starting_inventory.js`, because the host builds a co-op AI player's
  starting inventory the same way ("AI players' tech").

Banking is the other half, and "Whose unlocks are whose" below covers it. A
viewer banks its own war loadout from this scene. That is why the hold placed on
the host's inventory does not reach it.

### Loadouts the host can apply

A viewer's picker lists the loadouts that the viewer's own card mods add, and
the host applies every viewer's cards again at each hire ("Records at launch").
A loadout from a mod that the host does not have cannot load on the host
(#699). The host is the authority, so the picker offers only what the host can
apply.

When `gw_play` loads on any client but a viewer, `gw_play/cards.js` calls
`shared/host_loadouts.js`. It loads GWO's loadouts and every loadout a mod
registered in that scene (`model.gwoStartingCards`, `model.gwoNewStartCards`),
and writes those that load on the host's inventory as the global tag
`gwaioHostLoadouts`. A viewer's copy of the war carries the host's inventory,
so `host_war.js` reads the list as `loadouts`. `shared/loadouts.js` then marks
each unlocked loadout that the host does not offer as `gwoHostLocked`. Like a
race-locked loadout it is dimmed and inert, `ready` refuses it, and
`selectableIndex` moves a selection off it. `host_lock_reason.html` adds the
line "The host does not have this mod." to it.

GWO's own loadouts are on every host, so they are always offered. A copy of
the war that carries no list offers GWO's own alone. The tag is written again
on every host load, so it follows the host's mods. A loadout that a mod
registers only in `gw_start` is not on the list, so viewers see it locked even
when the host has the mod.

### Loadouts built on the host

From PA 124753 the host builds a viewer's starting inventory, and the loadout
scene sends only the pick. The viewer's `set_player_loadout` reaches the host as
`gw_campaign_player_loadout_requested`, and stock's
`model.answerCoopPlayerLoadoutRequest` answers it with
`model.buildCoopPlayerStartingInventory`. That build deals with stock's dealer
and tags only the commander. A loadout only GWO's deck holds could not be dealt,
and the viewer got no faction and no race (#861).

`gw_play/coop_loadout_install.js` replaces both on the host. The build,
`gw_play/coop_loadout_request.js`, is the one the loadout scene uses before
124753 (`shared/starting_inventory.js`), with GWO's dealer, the host's
`playerFaction`, and a race. Its deck is `shared/host_loadouts.js`'s
candidates, loaded at the first request, so a loadout that a mod registers in
`gw_play` after GWO's scripts run is in it. A call with stock's four arguments
stamps the host's race.

The race comes from the viewer. Just before `set_player_loadout`,
`gwo_loadouts.js` sends the viewer operator `gwo_loadout_race` with the race
picked. The two take different routes on the host. The operator goes through the
campaign state queue (`enqueueGwCampaignStateApply`), and stock answers the
request the moment it arrives. GWO's answer therefore queues a step of its own,
which reads the report after the operator has stored it. The step does not hold
the queue while the inventory builds. The replacement and the operator's handler
are installed at scene-script time, before any message can arrive.

The race is chosen as an AI player's is. In a Cluster war or without Separate
races it is the host's. Otherwise it is the viewer's report, which must be a
race the war offers: a recorded race whose server mod the host has active. A
report off that offer, or no report, is refused. The host answers with
`{ error }`, and the viewer can pick again.

The server holds a viewer's next request until the host answers, and has no
timeout of its own. So every request is answered: one that fails, or that has
no answer 30 seconds after GWO's answer takes it up, is answered with an error.
The answer takes a request up when it arrives, or when the module loads if the
request came first. The 30 seconds cover the wait in the queue, the race check,
and the build.

The viewer receives a refusal as the failure of `set_player_loadout`, wrapped in
a sentence of the server's. Stock only logs it, so Join appeared to do nothing.
`gwo_loadouts.js` shows it above Join instead (`loadout_error.html`), as
`gw_start` shows a war-generation error. `shared/coop_loadout_error.js` tells a
race refusal from any other by the text the host put in it.

Before PA 124753 the host has no `answerCoopPlayerLoadoutRequest`, so the
install does nothing. The loadout scene has `model.buildStartingInventory`, so
it sends no race either, and the viewer builds as before.

## Whose unlocks are whose

`GWGame.load()` calls `game.inventory().applyCards()` on **every** client. On a
viewer under per-player tech, that inventory is the host's. Each loadout card's
`buff()` ends in `bank.addStartCard`, so simply loading the campaign collected
the host's loadouts into the viewer's own bank. The bank is what `gw_start`
reads next war.

The guard is in the shadowed `gw_inventory.js`, and **the timing is the whole
difficulty**. That first apply runs before the campaign half of `model` exists.
`isCampaignViewer`, `gwCampaignPerPlayerTechCards` and `model.game()` are all
`undefined` at that point, so no model-based test can answer. Installing a hold
from a scene script is too late even though `loadMods` is already complete.

Two signals _are_ available at that point: `sessionStorage.gw_campaign_role`,
and the game passed to `GWGamePatches.patch`. `GWGame.load` calls `patch`
immediately before `applyCards`, after setting `perPlayerTechCards`.
`gw_inventory.js` therefore hijacks `patch` to raise a flag that the next
`applyCards` consumes and suspends on. A card whose `buff` or `dull` calls
`applyCards` makes that apply re-run itself, and the re-run keeps the hold: only
the pass that ends without a re-run releases it. The same hijack installs GWO's
`defeatTeam` ([`architecture.md`](architecture.md), "Returning from a battle").

Hijacking rather than shadowing `gw_game.js` keeps a 459-line save-format file
out of the tree. `gw_game_patches` is reachable because, like `gw_bank`, it
declares no dependencies. `shared/gw_common` and `shared/gw_game` would both
close a cycle back onto `gw_inventory`.

`gw_inventory.js` only ever flags the host's inventory, so a viewer still banks
its own claims. Those are `bankOwnLoadout` for a treasure loadout, and the
loadout scene for its war loadout. Winning a war unlocks through `gw_war_over`,
a different scene, and is unaffected.

The mirror of this is the host collecting a _viewer's_ loadouts. It comes from
the host applying each viewer's inventory, and each co-op AI player's, to size
their deals. Banking is suspended at each of those call sites
(`cards_coop_deal.js`, `cards_coop_reroll.js`, `cards_coop_star_cards.js`).
The host's General Commander setup (`cards_start_subcdr.js`) applies a viewer's
inventory without the hold. That inventory is the General Commander loadout,
first, and its Sub Commander cards, and a loadout in first place never banks.

The host also applies an AI's inventory to judge its cards, in
`gw_play/coop_ai_effects.js`, through `bank.applyInventoryHeld`. That holds
banking the same way, and can release the hold when an apply hangs. The hold
matters there. Judging a loadout puts it first, which pushes the AI's own
loadout into second place, and a loadout in any place but the first banks
itself in its `buff`. An AI never takes a loadout, so it never banks one.

Every hold is the same one, `bank.suspendUnlocks`. It swaps a no-op in for the
base game's `addStartCard`, and GWO's own bank turns cards away. A card mod's
loadout banks into the mod's own bank, which the hold cannot swap out: on a
viewer's first apply, `gwoLoadoutBanks` has not resolved a single bank. So
`gwoCard.loadout` reads the hold count (`shared/unlock_hold.js`) and banks
nothing while it is held. A third-party loadout with a `buff` of its own still
banks.

A player's own treasure loadout goes past the hold. Nothing banks a won loadout
later, because it never enters the inventory, so `bankStartCard` calls the
bank's `addOwnStartCard` and `addOwnStockStartCard`, which skip the hold. A card
mod's own bank is not held, and takes the loadout as before.

The release has one gap. An apply that is slow rather than hung runs the rest
of its cards after the timeout, with banking back on, so a judged loadout's
second place would bank into the host's own bank. The timeout keeps this out of
reach rather than closing it: holding on until a late apply finished would
leave unlocks held for the rest of the scene whenever one truly hangs. An apply in play takes a small fraction of the 10-second
timeout.

**The star is identified by index, not by `ai.treasurePlanet`.** Beating the
Guardians runs `winTurn`'s boss branch, which calls `defeatTeam(ai.team)`.
`gw_start/ai_population.js` deletes `ai.team` for the treasure planet, so
`defeatTeam(undefined)` matches the star itself and clears its `ai()`. By the
time the star is explored, nothing on it still says "treasure planet".
Exploration is the whole point, since a star is fought first and its cards
offered afterwards.

`gw_start/ai_population.js` therefore picks the star by index, and
`gw_start/war_record.js` records it as `originSystem.gwaio.treasureStar`.
`isTreasureStar` is the only test any caller should use. Wars generated before
that field existed recover it from `findTreasureStar`. That function looks for a
live `ai.treasurePlanet`, and otherwise for the pre-dealt loadout the old war
left on the star.

The pool is `loadout_ids.lockedBase + unlockable`, plus whatever a third-party
mod registered in `model.gwoNewStartCards`. `model` is a fresh page in
`gw_play`, so that last part holds only what the mod's own `gw_play` loader
pushed. `shared/loadouts.js`, which seeds GWO's `unlockable` ids into the same
global, runs in `gw_start`. A mod that registers only in `gw_start` is therefore
absent from the pool, and its loadouts can never be awarded. See
[`tech-cards.md`](tech-cards.md), "Third-party card mods".

**A viewer's unlocks arrive by a GWO route, not the base game's.** Both
`normalizeStartCardIds` and the server's `normalizeUnlockedStartCardIds` filter
to ids that begin `gwc_start`. `record.unlockedStartCardIds` can therefore never
hold a `gwaio_start_*`, `nem_start_*` or `tgw_start_*` id. Those are 15 of the
18 cards in the pool. `model.recordHasUnlockedStartCard` returns false for all
of them. Viewers therefore report their own list over the
`gwo_report_unlocked_loadouts` operator, and the host stores it as
`gwaioUnlockedStartCardIds`. `recordHasUnlockedLoadout` reads both fields plus
`loadoutCardId`.

## War end

`gw_play/victory.js` ends a won war the moment the host lands in `gw_play`. It
tells the viewers to do the same over the `gwo_war_end` operator. After the
final battle that operator would never arrive, because of three stock rules:

- Returning from a battle in co-op restarts the campaign server process. The
  host is back in `gw_play` a couple of seconds after shutdown. A viewer must
  rediscover the new server, connect, and sync a snapshot first, and may pass
  through the loadout scene on the way.
- A host operator goes only to connected clients. It is dropped for a client
  that does not yet have its initial snapshot, and it is never replayed.
- Once the host is on `gw_war_over` there are no campaign handlers, so the host
  can never send the viewer a fresh `turnState: "end"` either. The viewer lands
  in a won war with the turn on `"begin"` and never sees the victory screen.

So in a co-op war the host holds the end behind `gw_play/victory_wait_state.js`.
That file shows the "Waiting for players" modal (`victory_wait.html`, injected
by `victory_wait.js`) until every player from the battle is back. Then it runs
the victory flow unchanged. Three details govern how it decides:

- **Who to wait for.** At launch the host writes the number of connected clients
  into `gw_campaign_settings` as `battle_launch_clients`. The server carries it
  into the restart-prepare payload, and the host keeps it in
  `model.gwCampaignRestartContext()` under `settings`. Stock later restores
  `max_clients` from it, but over an async `modify_settings` round trip, so
  `gwCampaignMaxClients()` can still read 1 when the victory code first runs.
  The expected count is the larger of the two.
- **What "returned" means.** A viewer reports `loading: false` only from
  `markGwCampaignAuthoritativeStateReady`, after its snapshot is applied. A
  connected client with `loading` false and no `requires_loadout` or
  `picking_loadout` / `picking_tech_cards` status is therefore past the point at
  which operators are delivered. The test is the per-client half of
  `viewersReadyForStarRefresh` in `cards_coop_star_cards.js`.
- **Cancel.** The host may end the war without waiting. Players still away then
  land in a won war with no victory screen. That is what happened every time
  before the wait existed.

`gw_play/systems.js` builds the state in the same `requireGW` as `victory.js`,
so the two cannot race. Solo wars skip it entirely: `gwCampaignEnabled()` is
known synchronously from the URL at scene construction.

## Where to look next

- [`ai-paths.md`](ai-paths.md): per-viewer path scoping.
- [`tech-cards.md`](tech-cards.md): why `deal()` must read the passed inventory,
  and how a co-op AI player judges a card.
- [`shadowing.md`](shadowing.md): how the per-player-tech referee replaces
  stock's `apply` without shadowing its file.
