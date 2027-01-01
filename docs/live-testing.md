# Live testing

No test here starts PA ([testing.md](testing.md), "What tests cannot cover").
This page is how to check a change in a running game: how to launch a client you
can script, what the logs prove, and the calls that reach each part of a war
without playing it by hand.

Everything below was done on the shipping Coherent UI build. Paths under
`%LOCALAPPDATA%` are `%LOCALAPPDATA%\Uber Entertainment\Planetary Annihilation\`.

## A test client

Launch `bin_x64\PA.exe` directly with:

| Flag                       | Why                                                                                       |
| -------------------------- | ----------------------------------------------------------------------------------------- |
| `--coherent_port=<port>`   | Opens the UI debugger on that port. This is how you run JavaScript in a scene.            |
| `--devmode`                | Shows the `gw_play` cheat panel, and lets `live_game` grant vision. One word, no hyphen.  |
| `--localstorageurl=<name>` | Picks the profile folder. Use one that is not your own, so a test cannot damage your war. |
| `--ai-log`                 | Makes the server log what each AI army loads and which orders it was refused.             |
| `--flat-maps`              | Lets war generation make flat planets, and the server fight them.                         |

A bad flag exits before a log file is written. `PA.exe --help` lists them all.

**A profile has its own mod list.** Mod files are shared, but which mods are
enabled is stored per profile. A new profile is therefore a stock game until
you enable this mod on it, and it plays the Galactic War intro video. Only one
client can use a profile at a time.

**Check which GWO is mounted.** The repo is the folder mod
`com.pa.quitch.gwaioverhaul-dev`. The release zip is
`com.pa.quitch.gwaioverhaul`. A profile can have both enabled, and then the
release code can be what runs. Read `api.mods.getMounted("client", true)`
before you trust a result. A test mod whose `dependencies` names the release
identifier enables the release zip as a side effect.

**Use the release zip of AI Bugfixes.** GWO ships no TITANS AI fix of its own
([`shadowing.md`](shadowing.md), "TITANS AI fixes belong to AI Bugfixes"), and a
folder copy of AI Bugfixes or Queller AI does not reach a war. Without the zip,
the Titans brain runs the base game's files, with no error. The dependencies in
`modinfo.json` name the release mods, so to enable GWO in the Community Mods
manager also enables the releases of GW Server Mods and Queller AI beside any
`-dev` folder of them.

**What needs a restart.** PA reads a mod's files from disk on every scene load,
so an edit to an existing file needs only
`api.game.debug.reloadScene(api.Panel.pageId)`. PA lists each mod's files once,
at launch. A new file, a deleted file, and a `modinfo.json` change all need a
client restart. This matters when you `git checkout` between two branches under
a running client: an A/B that only edits files is valid, and one that adds a
file is not.

**Use the Coherent debugger protocol, not a modern browser's DevTools.** Pointing
current Chrome or Edge DevTools at the port has killed the Coherent host
process. `Page.captureScreenshot` is not supported, so check visuals by eye.
Engine `api.*` calls return a promise, and the debugger's evaluate does not
wait: store the result on `window` and read it in a second call. A throw inside
a jQuery `.then` callback is swallowed, so a probe that reads a resolved value
wrongly looks the same as a promise that never settles. Put a `try`/`catch` in
the probe before you conclude that something hangs.

## The logs

- Client: `%LOCALAPPDATA%\log\PA-<timestamp>.txt`. All scene console output,
  tagged `[JS/<scene>]`. Two clients write to the same folder, so pick the file
  by launch time.
- Server: `%LOCALAPPDATA%\server-<timestamp>.txt`. One per battle or co-op
  session.

Lines to ignore: `:1: Uncaught TypeError: undefined is not a function` on every
scene load, and `Failed loading coui://download/community-mods-<scene>.js with
404`. Both are stock.

In a battle, these come from stock or a third-party mod, not from GWO:

- `Error opening struct UnitSpec ... .json.<tag>` and `.json.ai0.ai0`
  `UnitMapSpec` errors, for map units the tagged army does not hold.
- `Control module name did not resolved to a spec` on a Sub Commander: the
  army does not own the race's Catalyst yet.
- `One or both metal extractor names did not resolved to a spec`, about 60 a
  second, from the Sub Commander of a Space Excavation player. It still builds.
  PA build 124761 and later do not log it.
- A missing `bug_siren` spec (Bug Faction lists the unit without shipping it),
  and a flare tool that fails to load (Exiles).
- A doubled army name such as "Osiris Osiris": stock joins the names of a
  multi-slot army.

A server `Offending json` dump is the spec after flattening
([specs.md](specs.md#a-modded-spec-is-flattened)). Diff it against the file in
the mod's zip to see what the mods changed.

Lines that mean something:

- `War created successfully using Galactic War Overhaul v<x>` is not the end of
  war creation. The navigation to `gw_play` is. A registered loadout id with no
  card file logs `Script error for: cards/<id>` and leaves the client on
  `gw_start` for ever.
- `battle preparation failed: <stack>` is a throw inside a referee. Fight is
  re-enabled afterwards ([architecture.md](architecture.md)). The launch panel
  closes with it, so this line, not `model.gwoLaunchProgress`, says what failed.
- `a mod's <path> lacks UNITTYPE_Custom58, so GWO added it`, in the client log
  at launch, names a stock unit that an outdated mod changed
  ([specs.md](specs.md#stock-units-without-the-mla-type)).
- With `--ai-log`, the server log has `Army: <name> - Loading unit map <path>`
  for every map each army loaded. Without the flag the server prints
  `The AI has ancountered an error. Please enable AI logging` instead, which
  is not a failure.
- An order that succeeds is silent. `FactoryManager: Attempted to order a
factory [<spec>] to build [...]` and the `FabberManager` equivalent are
  refusals, and they prove that the named factory or fabber exists.
  `Creating a new base` every second with `No presence on planet` means that
  the AI has nothing it can build.
- The first `recvCmd msg` line in the server log is the referee payload. Parse
  it to see the build lists each `ai_path` received.

AI armies start to act about two minutes into the landing phase, and the server
lands a human who has not chosen a site at the same time. A battle that nobody
plays still produces this evidence.

## Driving a war

**Create one.** In `gw_start`, set the stock observables (`newGameSeed`,
`newGameName`, `newGameSizeIndex`, `newGameCoopPlayers`,
`newGamePerPlayerTechCards`) and the fields of `model.gwoDifficultySettings`,
then call `model.navToNewGame()`. GWO generates the galaxy on that call and
retries a spawn shortage, so wait for the `gw_play` scene and not for a return
value. A generation that gives up sets `model.gwoWarGenerationError()`. The new war becomes the profile's `gw_active_game`. That
`localStorage` value is a JSON string: a bare number makes `gw_play` log
`failed to load game` and exit.

**Move about.** `model.cheats` exists with or without `--devmode`; the flag
only shows the buttons. `noFog(true)` lets you select and move to stars you
cannot reach. `jump(model, starIndex)` takes an index, not a star. Under GWO
the stock Explore button is hidden, so deal with `model.explore()` after
`model.selection.star(model.game().currentStar())`. `model.win(i)` takes card
`i`. `turnState` is on `model.game()`, not on `model`. `model.move()` reloads
the scene, so anything you put on `window` is gone afterwards.

**Give a card.** `model.cheats.giveCardId("<id>"); model.cheats.giveCard();`.
`giveCard` takes no argument. A Sub Commander test needs a factory card first:
`gwc_minion` is only dealt to an inventory that holds a basic land factory and a
land or air unit that is not a fabricator.

**Resolve a battle without playing it.** The `Cheat` button calls
`fight(model, event, true)`, and then `model.win(-1)` or `model.lose()` ends
it. Poll `model.fighting()` between the two. Winning every AI star ends the
war, because a boss is one of them.

**Start a real battle with `model.fight(model, null, false)`.** Never
`model.fight()`. Stock declares `fight(model, event, cheat)`, and that first
parameter hides the global `model` for the whole function. With no argument, a
line after `battleConfig` is set throws inside a jQuery callback, which
swallows it. Both referees finish, `launchingFight` stays true, nothing is
logged, and the battle never starts. The Fight button passes the model, so no
player can reach this.

**Leave a battle** with `model.abandon()` and then `model.navToGalacticWar()`.
`model.exitGame()` closes PA. A surrendered solo battle is a loss, and it moves
`currentStar` back to the previous star. In co-op, wait for `model.gameOver()`
after the surrender and call `model.menuReturnToWar()` instead: every client
comes back into the session through the coordinated restart.
`navToGalacticWar()` takes the host back alone and ends the session.

**Fake a win.** Nothing in `live_game` can win a Galactic War battle, because
the server ignores the control cheats unless the game is a sandbox. Surrender,
wait for the loss to save, then rewrite the save before you return:

```js
requireGW(["shared/gw_common"], function (GW) {
  var id = ko.observable().extend({ local: "gw_active_game" })();
  GW.manifest.loadGame(id).then(function (game) {
    game.lastBattleResult("win");
    GW.manifest.saveGame(game);
  });
});
```

**See the units on the field.** Launch with `--devmode`. When the commander has
landed, run this in the `live_game_devmode.html` panel:

```js
var flags = [true, true, true]; // one per army
model.send_message("change_vision_flags", { vision_flags: flags });
api.Panel.message(api.Panel.parentId, "panel.invoke", [
  "playerVisionFlags",
  flags,
]);
```

Then, in `live_game/live_game.html`,
`api.getWorldView(0).getArmyUnits(armyIndex, planetIndex)` resolves to the unit
ids by spec. The army is an index from 0, not an id. Use the spawn planet. The
call returns nothing before the human has landed. A battle opens about twenty
panels, so match the debugger target on `live_game/live_game.html` and not on
`live_game`.

## The referees without a battle

Hire the real referee from the `gw_play` console and read what it would send:

```js
requireGW(["pages/gw_play/gw_referee"], function (GWReferee) {
  GWReferee.hire(model.game()).then(
    function (referee) {
      window.__referee = referee; // referee.files(), referee.config()
    },
    function (error) {
      window.__referee = "REJECTED " + error;
    }
  );
});
```

Set `model.game().currentStar(n)` first to choose the star, and put it back
afterwards. A wrapper object round the game does not work, because
`shared/ai.js` reads `model.game()` itself. A star with no AI makes the hire
reject. A hire takes 10 to 60 seconds with race mods active, and it unmounts
memory files, so reload the scene between hires.

The co-op chain needs stock's referee between the two, or the per-player
referee rejects with a player and army mismatch:
`GWReferee.hire(game)`, then `gw_coop_referee.apply(referee, options)`, then
`gw_per_player_tech_referee.apply(referee, options)` (GWO's `apply` once
`gw_play/per_player_tech_install.js` has run), with `options` as
`{ active: true, sharedControl: false, perPlayerTechCards: true,
connectedClients: _.cloneDeep(model.gwCampaignConnectedClients()) }`.

To exercise a failure path, stub only the call under test. A blanket stub of a
shared module fails the host's own hire first, because it runs first.

For the army configuration alone, `gw_play/referee_config.js` returns a factory
that writes to `self.config`. Call it with a fake `self` that has `game`,
`files`, `config`, and `biomeServed`.

## Co-op with two clients

Use two profiles on two ports. Finish every mod change, and every restart, on
both profiles before the session starts. All profiles share
`download/community-mods-client.zip`, which holds the scene mod list, so
applying mods on one client rewrites what the other loads at its next scene.

1. Host, in `gw_play`: `model.openToCoop()`, then `model.addGwCampaignSlot()`
   if the war was made for one player. An empty slot blocks Fight, Explore, and
   Move for the host.
2. Viewer, in `start`: `model.navToServerBrowser()`. In `server_browser`, take
   the row whose `region` is `"Local"`, which can take ten seconds to appear,
   then `model.currentSelectedGame(row); model.tryToJoinGame()`. Do not match
   on the name: other people's public games are in the same list.
3. Under per-player tech the viewer lands in `gw_coop_per_player_loadout`:
   `model.activeStartCardIndex(i); model.submitLoadout()`. Pick a stock id. A
   card the viewer's profile lacks rejects the submit, and nothing on screen
   says so.

A profile that never signed in has no `uberId`, and per-player tech then never
resolves the viewer's record. Give it an identity in `start`, before it joins:

```js
ko.observable().extend({ session: "uberId" })("9000000000000001");
ko.observable().extend({ session: "displayName" })("viewer");
```

The identity lasts for the process. Going back through `start` clears
`displayName`. A viewer sees the loadout scene once per identity, so use a new
id to test that scene again. Before PA 124753,
`model.buildStartingInventory(id, commander, galaxy, star)` builds a loadout
without submitting it, which tests many ids in one visit. From 124753 the host's
`model.buildCoopPlayerStartingInventory(id, commander, galaxy, star, race)` does
the same.

Only the host can change the war. `model.cheats.jump` is not sent to viewers,
and a viewer's copy of the war is then out of step. A viewer answers a loadout
offer with `model.win(i)`. `submitCoopTechCardChoice` goes round GWO's
interception of that offer. A viewer leaves through the menu:
`model.leaveCoopSession()` called directly leaves a ghost client on the host.

With GW Server Mods active, `model.fight` returns before `launchingFight` turns
true, because the stock launch waits on the mount.

### AI players

The host adds an AI into an open slot with `model.gwoCoopAi.add()`, and
`model.gwoCoopAi.canAdd()` says whether the lobby lets it. The AI's row appears
once the server has answered, at the end of `model.gwCampaignSlots()` with
`gwoAi: true`, and `model.gwCampaignMaxClients()` drops by one. Kick it by
calling `model.gwoCoopAi.kick(row)` twice with that row. The records are
`model.gwoCoopAi.records()`, which is empty outside a session.

A hire from the console includes the AI players, because its first step reads
`model.gwoCoopAi.launchRoster()`. `referee.config().armies` then ends with one
army per AI, and under shared tech `referee.files()` has the AI tree under the
co-op brain's `player_coopai/`. In a real battle with `--ai-log`, the server
log's `Army: <AI name>` lines show the AI loading its unit map from that tree.
Like every allied army on the player's specs, a Sub Commander included, it also
logs `Control module name did not resolved to a spec` while no player holds
the Catalyst, since only held units get specs. That line is not a fault.

Under per-player tech, `canAdd()` also waits for the AI tech modules and a unit
lookup, and an Add takes seconds. The AI's loadout is drawn before its record
is written, and it then settles every deal it owes. With four deals to catch
up, an Add took 3.6 to 6 seconds in testing. `model.gwoCoopAiDeciding()` stays
true until every AI is level with the host, and `model.gwoCoopAi.driving()`
while a pass runs ([coop.md](coop.md), "AI players' tech").

**Read the `[GW COOP AI]` lines.** They are the host's record of every choice
an AI makes, in the host's client log. A new AI logs one loadout line:

```text
[GW COOP AI] <name> loadout via=specs candidates: <id>=<score> (unlock u mods m later l minions n aiMods a slots s floor f extra e chance p%), ... dropped: <id> (<gap>), ... used: <ids> -> chose <id>
```

`extra` is the flat part a loadout earns for doing what no other part sizes,
such as Lucky Commander's extra card per offer. A hand's cards always show
`extra 0`. `chance` is the candidate's chance of being drawn. `dropped` lists the
candidates the AI could never fight with, each with the gap no card closes
(`extractor` or `landFactory`), and is left out when there are none. `used`
appears only under Unique AI loadouts: it lists the loadouts in use, whose
chance is 0%, and ends `(all in use: full pool)` when that left nothing worth a
slot, so the draw took from every candidate.

Each deal logs one line per hand the AI judged, so a reroll adds a line. A deal
that finds the AI without a basic land factory, or with one and only fabricators
for it to build, logs an assignment instead, in the same words for both:

```text
[GW COOP AI] <name> deal=<n> star=<s> -> assigned <id> (no basic land factory)
```

Otherwise a hand line follows:

```text
[GW COOP AI] <name> deal=<n> star=<s> hand=<k> via=specs offered: <id>=<score> (unlock u mods m later l minions n aiMods a slots s floor f extra e), ... -> <action>
```

`deal` is the host's deal index and `star` the star it was dealt at. `hand`
counts the cards offered. Each card shows its score and then the parts it came
from ([tech-cards.md](tech-cards.md), "How AI players judge a card"). `mods` is
what the card's stat mods are worth on the units the AI fields and on its
commanders, and `later` what they are worth on units it could field later. A
stat card for a domain the AI has not opened scores in `later` alone. While
The Guardians are the last boss, each card's parts end `, guardians <gain>`,
its worth to the Guardians, and a card that the AI's next prune would delete
once taken, or once swapped in, adds `, would prune` ([coop.md](coop.md), "Before The Guardians").
The AI never chooses such a card. The action is one of:

- `took <id>`.
- `reroll (best <b> < threshold <t>)`, or `reroll (would be pruned)` when the
  prune would delete every card of the hand.
- `deleted <held id> took <id>`: a swap, made with a full bank.
- `declined (<reason>)`: `loadout`, `nothing worth a slot`, `bank full`,
  `would be pruned`, or `no cards`.

`via` names the unit lookup, and should read `specs`, or `fielded` for a race
AI, or an MLA AI with add-ons active, judged on what its army fields
([tech-cards.md](tech-cards.md), "A race's units"). `via=groups` means that
the specs were not in within 8 seconds or failed to load, and a line saying so
comes first. A card with a `floor` above 0 is one whose effect the AI could not
see. In an MLA war with every loadout unlocked, expect Terminal Commander about
one draw in three, Hoarder Commander and Swarm Commander about one in seven each,
and Tourist Commander dropped. With only the starting loadouts, each is drawn in
16 to 24% of adds, and the Naval and Orbital ones are then assigned a factory
card at their first deal.

The other lines are rarer, and most of them mean that something went wrong:

- `<name> deal=<n> fell back: <error> -> <outcome>`: the deal timed out or
  failed, and the quick pick decided it.
- `<name> deal=<n> -> declined (timed out 2 times this session)`: the AI has
  stopped choosing until `gw_play` next loads.
- `<name> deal=<n> is not in the host's history -> declined`.
- `<name> deal=<n> star=<s> no basic land factory, <why>: dealing a hand`: the
  AI was not given a factory card, and was dealt a hand instead. `<why>` is `no
factory card to assign` (none is in the deck that its race can use), `no room
for <id>`, `still none with <id>` (a `dull` strips the factory), or `<id> not
dealt: <error>`.
- `<name> deal=<n> not written: <result>`: `gone` (the AI was kicked), `stale`
  (its cards kept changing under the decision), `refused`, `failed`, or
  `stalled` (the campaign queue did not run the write within 60 seconds).
- `<name> prune fell back: <error> -> kept all`: judging the held cards
  before The Guardians timed out or failed, so the AI kept them all and was
  stamped.
- `<name> prune timed out after <ms>ms -> deleted <ids> (greedy pass unfinished)`:
  the prune timed out partway through the greedy pass, so the AI deleted the
  cards it had already accepted, kept the rest, and was stamped. The prune
  line before it shows how each card was judged, and lists those deletions.
- `<name> prune -> kept all (timed out 2 times this session)`.
- `<name> prune not written: <result>`: as for a deal.
- `the Guardians judged on vanilla units: <error>`: the host race's view
  failed, so the Guardians' view fields every obtainable unit as vanilla.
- `<name> deal=<n> judged without the Guardians: <error>`: the Guardians' view
  failed while they are the last boss, so the AI judged that deal's hand as at
  any other time, and may take a card that its next prune deletes.
- `<card id> visible() threw: <error>`: the card counts as hidden, so no AI
  deletes it.
- `<name> loadout <id> not built: <error>`: that candidate was skipped.
- `add failed: Error: AI build timed out after 60000ms`: the new AI's build did
  not settle within 60 seconds, so the add failed and the slot was given back.
- `<card id> deal() threw: <error>`: the card's own `deal()` threw while an AI
  judged its floor, so it scored no chance.
- `unit specs not in after 8 s: judging by unit groups until they are`, or
  `unit specs not read: <error>`: the unit groups stand in.
- `write failed: <error>` or `pass failed: <error>`: a throw inside a write,
  or anywhere in a pass.
- `fight refused: an AI is choosing its tech`: Fight was called while an AI
  was deciding.
- `Galactic War Overhaul (GWO): co-op AI tech not loaded: <modules>`: nothing
  settles an AI's deals, and Add AI is never offered. While any AI owes a deal,
  Fight stays blocked with "Waiting for players".
- `Galactic War Overhaul (GWO): co-op AI players: <markup> not found in
gw_play.html`: stock's markup has changed. A missing slot row or slot class
  leaves the AI rows without their marker or buttons, and a missing Explore
  binding leaves Explore looking live while an AI decides.

Once The Guardians are the last boss, each AI that owes a prune logs one line
when it judges its held cards ([coop.md](coop.md), "Before The Guardians"):

```text
[GW COOP AI] <name> prune deal=<n> via=specs threshold=<t> held: <id>=<worth> (guardians <gain>), ... -> deleted <ids> | kept all [kept <id> (<why>), ...]
```

`worth` is the card's worth to the AI and `gain` its worth to the Guardians.
A card is deleted when `worth` is under `threshold` and `gain` is above 0. A
card under the threshold whose `gain` is 0 or less only because the host or a
connected viewer holds the same mods reads `(guardians <gain>, human-held)`. The
first card, loadouts, and hidden cards are not listed, and `held: none` means
none was left to judge. Cards that brought a slot, such as the
`gwaio_upgrade_*` cards, are listed, and deleting one also takes its slot. A
trailing `kept` lists each candidate kept, with why: `slots` (the deletion
would leave more cards without a slot than the bank has now, such as a card
that brought two slots in a full bank), `extractor`, `landFactory`, or
`worth <w>` (the deletions before it raised its worth to the threshold or
above).

**Make The Guardians the last boss** on the host, from the console, by
defeating every faction:

```js
var teams = _.uniq(
  _.filter(
    _.map(model.game().galaxy().stars(), function (star) {
      return star.ai() && star.ai().team;
    }),
    _.isNumber
  )
);
_.forEach(teams, function (team) {
  model.game().defeatTeam(team);
});
```

The Guardians have no team, so they stay. The prune's pass starts as the last
boss falls.

**Check a per-player AI** in a war with per-player tech:

1. Host: add an AI to an empty slot with `model.gwoCoopAi.add()`, and wait for
   `model.gwoCoopAiDeciding()` to turn false.
2. Find its record in `model.gwoCoopAi.records()`.
   `model.getCoopPlayerTechCardDealCount(record)` should equal
   `model.game().hostTechCardDealCount()`. The log should hold one loadout line
   for it, and at least one deal line for each deal it caught up on.
3. Open its inventory. Take its row from `model.gwCampaignSlots()`, the one with
   `gwoAi: true`, check `inventoryAvailable`, and call
   `model.openGwCampaignInventoryModal(row)`. A viewer opens it the same way.
4. Hire the referee from the console, as above. The AI's army has the
   `spec_tag` `.player<N>`, the next player tag after the humans'. Its Sub
   Commanders' armies come after every AI's army, on the same tag.
   `referee.files()` has its specs under keys that end in that tag, and its AI
   tree under `player_coopai_<serial>/`. Each AI adds some 630 to 750 files in
   all.

**Read the ping lines.** In either tech mode, each AI logs one line per window
([coop.md](coop.md), "AI pings"), a few seconds after the war settles from a
move, a won star, or a deal:

```text
[GW COOP AI] <name> ping window <turns>:<star>:<deals>:<cards> candidates: <star>=<score> (<card id> <value>, threat <t>, hops <h>), ... -> <outcome>
```

The outcome is one of:

- `ping <star> (wants)` or `ping <star> (lead)`: the AI pinged, and why. Host
  and viewers get the marker and the chat line "`<name>`: Ping! `<star>`".
- `no ping (indifferent)`, or `no ping (no star)` when it has nothing to ping.
- `no ping (neutral <star> first)`: the nearest unexplored neutral star ranked
  first. It is listed among the candidates as
  `<star>=<score> (neutral 10, threat 0, hops <h>)`.
- `no ping (<name> pinged <star>)`: another AI pinged that star this window.
- `no ping (pinged <star> already)`.
- `no ping (pinged <star> too recently)`: the AI tries again, in the same
  window, once 20 seconds have passed since its last ping.
- `no ping (refused)`: the host's checks turned it down. The AI does not try
  again in that window. A window opens only while the host's checks of the war
  pass, so a refusal points at the star or at the host's cooldown.

`<name> ping failed: <error>` is a throw while it judged its stars or set up
its next try.

## Proving that a change alters nothing

For a refactor, generate the same war on both sides and compare:

1. `git checkout` the base, create a war with a fixed `newGameSeed`, and keep
   `JSON.stringify(model.game().save())`.
2. `git checkout` the branch, reload the scene, and create the same war.
3. Diff the two. Only the player's own commander differs; stock picks it
   without the seed.

Card gives compare the same way through `model.cheats.giveCard` and
`inventory.mods()`. Do not use `gwc_minion` for this, because its cheat path
draws with `_.sample`.

A repeated deal at one star differs unless you reset what it reads: clear
`star.cardList([])`, set `model.gwoRerollsUsed(0)` and
`game.turnState("begin")`, and restore the inventory from an
`inventory.save()` snapshot. Then call `model.explore(true)`.

With Shared Systems for Galactic War enabled, GWO's own system generation does
not run, so a change to it tests as no change.
