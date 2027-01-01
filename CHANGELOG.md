# CHANGELOG

## Unreleased

### Added

- In battle, pointing at a unit shows what tech has changed on it, whether it is yours, an ally's, or an enemy's
- In battle, small dots on top of a unit's strategic icon show how many cards or AI buffs have changed the unit, up to four

### API

- `shared/units.js` names the base game's capture tools
- A card's change to a stock build arm no longer reaches the capture tools of race and add-on units
- Each mod in an applied inventory names the card that added it, in `card`
- New card helpers `gwoCard.heldInWar(inventory, cardId)` and `gwoCard.warFloods(inventory)`, which test the hand of every player in a co-op war
- New card helper `gwoCard.basicTreeWeight(inventory, chance)` and unit group `gwoGroup.landFactoriesAdvanced`, for a card that matters less once the player has an advanced land or air factory

### Changed

- A Replicate star's Threat Level is more accurate
- Bugs armies build the Scourge Toxin Launcher without AI Bugfixes and Enhancements, now that Bug Faction fixes its missile
- In new wars Replicate stars have minions
- Section 17's Dox Materializer comes with the Bot Factory again
- Space Excavation Commander's Orbital Launchers take up less space, so AI allies are less likely to be late building their first one
- The Galactic War Server Mods, AI Bugfixes and Enhancements, Queller AI, and Mod Changelogs mods are now required, and Community Mods installs them with GWO
- Exiles armies can always build the Ambush Turret and the Strategic Missile Launcher, now that AI Bugfixes and Enhancements, which fixes them, is required
- Singularity and MysticalFists' Galactic War cheat mods are now listed under Incompatible Mods when enabled
- Orbital Bombardment Tech removes your naval units, and naval tech is no longer offered while you hold it
- Naval upgrades are offered more often in wars where your tech floods planets
- Tsunami Tech is offered more often with each naval upgrade you hold
- In co-op, Orbital Bombardment Tech is no longer offered when another player's tech floods planets, and Tsunami Tech is no longer offered when another player holds Orbital Bombardment Tech
- Basic Air, Bot, and Vehicle Tech and Complete Basic Factory Tech are offered less often once you have an advanced air, bot, or vehicle factory
- Commander Ammunition Tech, Intelligence Fabrication Tech, Improved Intelligence Tech, and the Radar, ARKYD, Hermes, and Kessler Upgrade Techs are offered less often
- Bounty Tech is offered less often near the start of a war
- Eradication Tech is no longer offered while you hold Sudden Death Tech, which overrides it
- Wall Upgrade Tech increases the health of walls by 200%, up from 50%, and is offered less often
- Orbital Launcher Upgrade Tech no longer unlocks the Orbital Factory and the Jig

### Bugfix

- CEO Commander's Colonels get the player's Uber Cannon tech again
- Penchant AIs send land units to another planet only once a planet that needs them has a teleporter
- Penchant AI Commanders wait until their base is safe before they start an Advanced Metal Extractor, so they less often leave one part-built to explode
- MLA units changed by an outdated mod can be built again, and AIs use them again
- Penchant AIs' Avengers attack enemy orbital units while the AI also has a Helios
- In Simplified Chinese, the AI personality Rush is now 快攻, so it no longer has the same name as Raider
- Penchant AIs no longer use the Nyx or the Exiles Cape, both unarmed radar jammers, as fighters or scouts. They go along with land attacks as escorts, so they can wait longer at the base

## v7.14.0 - 2026-12-18

It is now recommended that the AI Bugfixes and Enhancements mod be used where you are playing with Bugs or Exiles

### Added

- The AI settings can give Legion, Bugs, and Exiles the Penchant AI brain, and a war that chose Penchant before brains were set per race uses it for them too
- With the Queller AI mod 5.28.0 or later enabled, the AI settings can give Bugs and Exiles the Queller AI brain
- Every war starts with the Geothermal Plant, except with Space Excavation Commander and Tourist Commander
- Geothermal Plant Upgrade Tech lets the Geothermal Plant be built on metal deposits instead of energy spots
- With the Replicate AI mod enabled, wars larger than Small have optional Replicate stars, held at boss strength, that offer eight new cards found nowhere else

### API

- AI mods that `replace` a condition's field reach it when its value is `false`, `0`, or an empty string, and AI mods that `append` or `prepend` reach it when it is `0` or an empty string
- AI mods that `append` or `prepend` do nothing without a value or with a number that is not finite; otherwise they extend a list with the value, a string only with a string, and a number only with a finite number, and leave any other field as it is
- AI mods can `widen` a unit type in the unit type expressions of every build condition and placement rule, so they also count the units of a second type
- Cards can make units faster or slower with `gwoCard.navigationScale`, which changes braking, acceleration, and turning acceleration by the square of the speed change so units keep their handling
- Card mods that `multiply` a unit's braking or acceleration leave it unchanged when it is 0 or less
- A card's unit type change kept on the stock unit no longer stops other cards' changes to that unit from reaching race and add-on units
- Card mods that `prepend` a string to a string, such as a unit's `buildable_types`, put it in front of the string instead of turning the field into a list
- Card mods can add cards to the Replicate stars' offer with `model.gwoReplicateCards`, and deal them at the weight of GWO's own Replicate cards with `CHANCE` from `shared/replicate_pool.js`

### Changed

- Penchant AIs stop sending land raid and land attack platoons after targets on the seabed just because one of their units can hit them
- Penchant Commanders build one when they need metal and have no advanced fabber on their planet
- With Planetary Annihilation's new lobby colours, Sub Commander and enemy army colours stay distinct from the colours of co-op players 7 to 12
- Add-on units no longer take unit upgrades

### Bugfix

- TITANS AIs attack with Hornets and Wyrms
- Queller AIs no longer wait for extra metal income before teching up when alone on a planet
- AIs with Phoenix Upgrade Tech use the Phoenix as a gunship
- AIs correctly count defences when using Single Laser Defense Tower Upgrade Tech
- TITANS and Penchant Sub Commanders keep to their own Unit Cannon limit with Paratrooper Commander, and build Levelers from a Unit Cannon only when they can afford them
- TITANS and Penchant AIs build anti-nuke missiles beside a full Nuclear Missile Launcher
- TITANS and Penchant AIs correctly count targets for their artillery
- With Paratrooper Commander, the AIs that use your tech no longer put Levelers behind their other advanced tanks and bots in the Unit Cannon
- Penchant AIs correctly form their air, scout, and orbital platoons
- With Nomad Commander, the AIs that use your tech correctly count their structures
- With Nomad Commander, TITANS and Penchant AIs that use your tech send their mobile defences and artillery with their land attacks
- The Ward shoots down the Bugs nuke and the Exiles missiles
- TITANS AIs' Helios and Legion's Tyr attack the surface even when the enemy has no orbital units
- Penchant AIs no longer count a Unit Cannon, Hydra research structure, or Legion Starcannon as artillery when they limit their artillery, tactical missile launchers, and Lilu Nests
- TITANS and Penchant AIs, and with Rapid Deployment Commander the AIs that use your tech, no longer count orbital fabbers among the fabbers they need to rush an Orbital Launcher
- MLA Queller and Penchant AIs build Geothermal Plants on energy spots
- AIs no longer keep their armies at home for the rest of a battle against Exiles when AI Bugfixes and Enhancements is not enabled: the Ambush Turret cannot be built without it
- Legion Queller AIs no longer also build their air factories by MLA's orders
- Battles no longer freeze when a Bugs or Exiles AI loads its nuke and AI Bugfixes and Enhancements is not enabled: the Scourge Toxin Launcher and the Strategic Missile Launcher cannot be built without it
- Tech and AI tech that make units faster raise their braking, acceleration, and turning acceleration enough to keep their handling, so faster air and orbital units no longer cause braking distance warnings in the server log
- With Planetary Annihilation 124753, co-op players picking their own loadout can pick GWO's loadouts, start with the war's faction and their own race, and are told why a loadout is refused
- The war information panel shows the races a war allows on their own rows, correctly capitalised
- Legion and Bugs commanders, and some Legion and Exiles units, no longer take a tech's change more than once, for players and AIs alike: Commander Armor Tech gave Legion commanders eight times their health, not twice
- Ammo tech and the Terminal, Swarm, and Buff Commander loadouts change the explosion of a commander that dies in the air once, not twice
- Bosses and The Guardians show their race's icon in the battle player list instead of MLA's

## v7.13.0 - 2026-11-29

### Added

- The AI settings choose which races the enemy and co-op AI players may field

## v7.12.0 - 2026-11-28

### API

- Card mods can no longer use the `eval` op
- Cards apply in hand order on every load

### Changed

- Mine Upgrade Tech's mines take 10 seconds to re-arm
- Lobotomy AIs build basic air defences when enemy aircraft reach their planet

### Bugfix

- A loadout whose card mod is missing gives the standard start instead of no units
- Bot Factory Upgrade Tech makes the AIs that use your tech favour all six of its advanced bots, not only two
- Penchant AIs with an advanced bot penchant build Support Commanders
- Penchant AIs with the Assault penchant no longer build Nano Swarm, artillery bots, tactical missile bots, or advanced combat fabber bots
- Penchant AIs with the Infernodier, Sniper, or Tactical penchant send their tactical missile bots with their artillery
- Penchant AIs with the Heavy, Infernodier, Platoon, Sniper, or Tactical penchant no longer count a mobile anti-nuke toward an attack platoon's size, and Tactical AIs send Booms when they reinforce another planet
- Bluehawk Upgrade Tech's extra ground missile launcher now gets your other tech for the Bluehawk's weapon
- With Paratrooper Commander, Bot and Vehicle Factory Upgrade Tech let the AIs that use your tech build all of their units from basic factories
- Penchant AIs build air defences and fighters as TITANS AIs do
- Penchant AIs build naval defences against a threat only when an enemy naval threat is on the planet
- Penchant AIs send at most one Ward with each land platoon
- Penchant AIs take Locusts when they reinforce another planet, and no longer count Titans toward a reinforcement
- TITANS AIs take Locusts when they reinforce another planet
- Penchant AIs no longer count Booms toward a land attack platoon's size
- In co-op with separate tech, the loadout picker locks a loadout from a card mod the host does not have
- TITANS AIs build anti-air bots for another planet only when an enemy has aircraft
- With Rapid Deployment, the AIs that use your tech build anti-air bots and vehicles for another planet only when an enemy has aircraft
- TITANS and Penchant enemy and co-op AIs build air defences and fighters only against enemy aircraft
- With Rapid Deployment, the AIs that use your tech build fighters only against enemy aircraft
- With Rapid Deployment, the AIs that use your tech build basic fighters and land scouts as they do without it

## v7.11.4 - 2026-11-26

### Bugfix

- Naval Commander's Advanced Naval Fabricator can build the advanced structures every advanced fabricator starts with
- Penchant AIs' Helios attack the surface even when the enemy has no orbital units
- AI land attack platoons no longer accept anti-nuke launchers, which cannot move

## v7.11.3 - 2026-11-24

### Bugfix

- Lob Upgrade Tech with Artillery Ammunition Tech no longer makes the Lob fire without end and ignore Stop and Hold Fire
- Cards and AI tech that cut ammunition cost no longer speed up weapons that reload over time, such as some of Legion's
- In co-op with separate tech, a tech card that a GWO update changes now works the new way in every player's next battle, not only after that player gets another card
- Artillery Ammunition Tech is no longer offered when your only artillery structure is a Lob with Lob Upgrade Tech, which the card does not improve

## v7.11.2 - 2026-11-22

### Bugfix

- Works around a base game bug that could lose a new war's star systems, which made every battle in that war fail with "Failed to load Galactic War config"
- Works around the same base game bug when a co-op player receives the host's war, which could lose the star systems of that player's copy

## v7.11.1 - 2026-11-16

### Bugfix

- Paratrooper Commander starts with the Skitter, which the Unit Cannon builds since PA build 124720
- The galaxy map no longer skips frames while the mouse moves over it

## v7.11.0 - 2026-11-15

### Changed

- In co-op with separate tech, AI players catch up on missed deals faster
- After a win, the tech on enemy stars is dealt again faster, and in co-op each player's tech on those stars too

### Bugfix

- Paratrooper Commander starts with the Inferno, Drifter, and Nyx, which the Unit Cannon builds since PA build 124720, and the Unit Cannon builds the Boom once it is unlocked instead of starting with a Boom nothing can build

## v7.10.0 - 2026-11-03

### Changed

- An enemy faction's AI commanders can take that faction's own player colours, and its main commander usually takes the faction colour
- Each faction's Sub Commanders and AI commanders take colours from that faction's own range

### Bugfix

- Sub Commanders and AI commanders no longer take colours too dark to see the black symbols on their strategic icons
- Sub Commanders and AI commanders no longer take a colour that looks like one another army in the battle can have

## v7.9.1 - 2026-10-28

### Changed

- In co-op with separate tech, once The Guardians are the last boss, AI players no longer take tech in a deal that they would then delete for helping The Guardians, and choose other tech instead

## v7.9.0 - 2026-10-27

### Changed

- In co-op with separate tech, once The Guardians are the last boss, AI players delete weak tech that would help The Guardians
- In co-op with separate tech, AI players choose their tech cards faster, so an AI player added to a war already under way catches up sooner

## v7.8.1 - 2026-10-21

### Bugfix

- In co-op with separate tech, a war saved before v6.8.0 no longer unlocks a card mod's loadout for a player who did not win it
- In co-op with separate tech, joining a war saved before v6.8.0 no longer unlocks the host's loadouts when a card mod's card reapplies the tech cards
- In co-op, the host's Sub Commanders use the AI builds from tech cards in mods that only the host has installed
- In co-op, a loadout the host wins at a treasure planet is unlocked even when it is taken while another player's tech is being dealt

## v7.8.0 - 2026-10-19

### Added

- Loadout cards show which races can use them

### API

- A mod can name the races that can use one of its loadouts with `races` on the loadout's entry, such as `model.gwoStartingCards.push({ id: "mym_start_engineer", races: ["legion"] })`. A loadout entry without `races` is unchanged

### Bugfix

- In co-op without Separate races, a player joining a war can no longer choose a loadout that isn't supported by the host's race
- In co-op with separate tech, AI players keep choosing tech cards after a battle
- In co-op with separate tech, a player who deletes a tech card while a tech offer is open still gets the full number of cards when they reroll it
- When the war cannot be saved, for example because the disk is full, the galaxy map recovers after 30 seconds
- In co-op, when the host's battle preparation fails, Fight works again only once the host's mods have been put back

## v7.7.0 - 2026-10-17

### API

- New card helper `gwoCard.missingObtainableUnit(inventory, units)`: like `missingUnit`, but it does not count units the player's loadout removed, so an unlock card stops being offered once it would add nothing
- `gwoCard.missingUnit` is deprecated: use `missingObtainableUnit` to ask whether a card can still add a unit, or `!gwoCard.hasAllUnits(inventory.units(), units)` to ask whether the player lacks one. It still works
- A card mod that removes a race or add-on unit removes it even while the player holds a unit that stands for it
- A card mod's `deal()` may return the same object every time: a card whose `deal()` did so stopped being offered until the game restarted once a deal passed it over, such as while the player held it or it was already in the offer
- A `deal()` `chance` given as a numeric string, such as `"50"`, counts as that number, where before it could leave a card of the offer undealt. A negative chance no longer skews every other card's odds, and an `Infinity` chance no longer leaves a card of the offer undealt: the card with it is not dealt instead

### Changed

- The galaxy map is much smoother in the largest galaxies:
  - It opens faster, by two seconds or more with 234 stars
  - Taking a star or its tech card no longer freezes it for up to a second or more, most of all in co-op
  - Late in a war, it pauses less after each move, battle, and tech card
  - It no longer stalls while the mouse moves over it
- Galactic War battles launch sooner, by about 10 seconds with faction mods active
- The war setup screen writes your chosen settings, mods, and game language to the game's logs when it opens, so a bug before Go To War is logged too

### Bugfix

- Unlock tech cards, such as Advanced Defense Technology, are no longer offered when they would unlock nothing because your loadout gave up the units they lack, as Tactical Nuke, Space Excavation, and Tourist do
- Deleting a tech card while exploring no longer changes how many cards a reroll deals or how many rerolls you have, and reloading the galaxy map afterwards no longer gives you an extra card and an extra reroll
- In co-op in the largest galaxies, another player's tech card choice is no longer lost when the host explores straight after a win or a player joining, which left the war waiting on that player's pick so the host could not explore or fight
- Bug reports name a lore system, such as The Progenitors, without a stray `!LOC:` in front
- Commander tech now also strengthens a stock commander that a faction-mod army keeps, such as the Guardians' Unicorn in a Legion war, which previously got none of those buffs
- In co-op with per-player tech, a battle no longer launches with a player's Sub Commanders running another player's AI when someone joins or drops while the battle is being set up; the launch stops instead, and the host can press Fight again
- After a war fails to generate, the next war is named for its own settings, so a Large war is no longer named "Small" after a Small galaxy proved too small
- A war whose galaxy proves too small while you change its system sources or race now shows why it was not created and puts your seed back, rather than stopping with no message
- Go To War no longer stays greyed out for good when the new war cannot be saved: after 30 seconds, the setup screen unlocks and shows an error, and your previous war stays the one you continue
- Go To War no longer stays greyed out for good when a system source under Systems never finishes loading: after waiting 20 seconds for that source, the war is made without it, or shows why it could not be created, and a war retried because its galaxy proved too small does not wait for that source again
- Go To War no longer stays greyed out for good when the list of system sources under Systems never finishes loading: after 20 seconds, the war shows why it could not be created
- The war setup screen is locked while a war generates, so a difficulty, faction, or other setting changed after Go To War no longer gives a war built from a mix of the old and new settings, such as a Gold war with Uber-strength enemies
- In co-op, a broken loadout mod that fails to record a loadout won at a treasure planet no longer leaves the other players out of step with the host
- With Separate races, the war information panel names the AI of each race your co-op AI players field, not only your own race's
- A co-op AI player in a Cluster war always fields MLA, as the players do, even with Separate races on
- AIs with the Tactical penchant build an Anti-Nuke Launcher when they face nukes
- Penchant AIs' land attack groups hold radar and anti-nuke tanks in the same slots as other AIs' land attack groups
- AIs with the Platoon penchant form their largest amphibious attack groups
- Cluster AI commanders no longer move faster than other factions' with the same tech
- A loadout alone on the last row of the war setup screen is no longer wider than the loadouts above it
- In co-op with per-player tech, a player who joins while a battle is being set up no longer leaves a co-op AI player fighting with that player's tech or Sub Commanders; the launch stops instead, and the host can press Fight again
- In co-op, a player who uses a different game language from the host sees GWO's own battle launch steps in their own language, not the host's
- On the galaxy map, the Saving indicator no longer stays on screen for good after you take a tech card or win a battle when the game cannot write the war, such as when the disk is full: it clears after 30 seconds, and the next save tries again
- Sub Commanders no longer fight in a player's army colour, or one too close to tell apart, as a Cluster war's third Sub Commander and every one after its fourth did, and as any faction's did once there were more Sub Commanders than colours. Cluster also has as many Sub Commander colours as the other factions
- The war setup screen selects the loadout of your last war again after you favourite a loadout or install or remove a loadout mod, rather than the one now in its old place

## v7.6.0 - 2026-10-03

### Changed

- Co-op AI players no longer ping an enemy star when an unexplored neutral star nearby is the better choice
- The Report a Galactic War Bug button fills in the bug report with your war's details, tech cards, co-op settings, mods, and game language
- The game writes your war's details, tech cards, co-op settings, mods, and game language to its logs

## v7.5.0 - 2026-10-01

### Added

- The host of a co-op war can add AI players to open slots; they fight beside the human players, can be kicked from their slot, and with per-player tech each choose their own loadout and tech cards
- The AI settings choose which AI brain the co-op AI players use, per race
- Co-op AI players ping the star they want to go to next
- The war setup screen, the galaxy map's menu, and the menu in Galactic War battles have a Report a Galactic War Bug button, which opens a new bug report on GitHub in your web browser

### API

- Card mods can target race and add-on units; a card that names only such units is dealt only to players whose race fields them - see the `New-GW-Cards` template
- Card mods can put a group of units inside a list of units when adding, removing, or changing units
- Card mods can keep one change on the stock unit alone, so it does not also reach race and add-on units, and can limit a card to some races - see the `New-GW-Cards` template
- The basic and advanced fabricator groups that card mods name no longer include the Barnacle, Stitch, Mend, and Angel, which have combat fabricator groups of their own - see the `New-GW-Cards` template
- Card mods can no longer call `gwoCard.isEnglish`
- Fixed: a card mod `multiply` or `tag` of a value a unit lacks no longer adds empty entries
- Fixed: a card mod `clone` of a path a unit lacks warns and copies nothing, no longer adding empty entries
- Card mods can name a unit's vision, radar, or jammer item by its layer and channel (`[layer=…,channel=…]` in a path), so race and add-on units, which order these items differently, get the same change; `gwoCard.observerPath(layer, channel, field)` builds that path - see the `New-GW-Cards` template

### Changed

- Deleting a tech card now asks you to press Delete Tech a second time to confirm
- Co-op battles start sooner for the host
- Tooltips stay open while the pointer is over them, close with Escape, and have more line spacing
- Warning and progress text is easier to read against the background
- Buttons, switches, dropdowns, and planet icons are easier to click, and "?" tooltips to hover
- Tech cards and loadouts for one kind of combat unit no longer give or change every race or add-on unit of that kind
- Tech cards and loadouts for the Advanced Radar now give or change only race and add-on radars, and those for the Radar Jamming Station only their jammers
- Non-MLA players get their race's defences and superweapons by kind, as MLA players do
- The Galactic War Overhaul panel's Incompatible Mods list now includes every client mod from Community Mods that changes unit files without a server mod
- About one galaxy in fifty, most often a small one, no longer has far more gates between its stars than usual, with up to nine on one star, so each seed that made such a galaxy now makes a different war
- Non-MLA commanders are named as MLA commanders are when you pick a commander, such as Maxim rather than Maxim Commander
- Non-MLA players can no longer pick the Tactical Nuke, Planetary Excavation, Space Excavation, Defense Tech, or Artillery Commander loadouts, whose changes reach only MLA units
- The AI Settings choices, such as DIRE and LOVES AIR, the GW-BEGINNER difficulty, the galaxy map's warning that a war's add-on mods are no longer enabled, and the messages shown when a war cannot be created are now translated

### Bugfix

- Synchronous co-op players are given greens, like the faction's own colour, rather than oranges, and no Legonis Machina or Revenants co-op player is given a colour a Sub Commander can also have
- Titan Tech and Planetary Radar Tech are no longer offered for units that cannot build them
- Tech that changes no units no longer shows "Which Units?" when you select them in your Tech Bank
- Tech and loadouts that change commander weapons, such as Commander Ammunition Tech and Commander Combat Tech, now also change the main gun of MLA commanders, as do the enemy factions' commander bonuses
- Commander weapon tech no longer applies twice to Legion commanders' anti-air and torpedo weapons
- Everyone can build their basic fabrication tower without the Planetary Radar
- Another mod's Planetary Radar tech card no longer changes the basic fabrication towers too
- Every army's units on your screen now match the ones the game runs, including tech that changes weapon lists or armour damage, such as the Stryker and Pelican upgrades and the anti tech, and the enemy's own tech
- Bigger Explosions is now listed under Incompatible Mods when enabled
- With Bugs installed, Legion and Exiles AIs, the Guardians, and some MLA Sub Commanders and co-op AI players no longer keep their radar satellites and orbital fighters on the planet where they were built
- Non-MLA AIs no longer also follow MLA's factory and fabber build orders, which had Legion building Marauders as air scouts and Bugs ordering its research unlocks to build air units they cannot make
- Bugs players now field the MLA ships their naval hives build, and Exiles players the MLA orbital units their orbital launcher builds and the Zeus, Ares, and Helios titans those orbital fabbers build, so their Sub Commanders can use them; Exiles players are now dealt the orbital tech cards
- With add-ons installed, the Sub Commanders of an MLA player who joins a co-op war with per-player tech now build metal extractors, energy plants, and factories
- Exiles AIs and Sub Commanders now have the skirmish orders to build MLA teleporters and metal extractors with MLA orbital fabbers, and Exiles players who have the orbital fabber and the teleporter can build them too
- A co-op viewer who selected the star the host then moved to now follows the host's next move, rather than being pulled back to that star
- A co-op viewer whose tech reroll gets no answer, for example because the host reloaded, gets their offer back after 2 minutes rather than waiting until they reload
- In co-op with per-player tech, a viewer who rerolls their tech while the host takes theirs now gets new star cards, not last turn's
- In co-op with per-player tech, a viewer no longer has their offer come back if they pick a tech card while another viewer rerolls, sets up the General Commander, or joins; a returned offer could stop the host exploring or fighting until they reloaded
- MLA Sub Commanders whose AI differs from the enemy's now build all the units their AI orders, such as Queller's orbital fabricators, Avengers, and Astraeus, and so do the Sub Commanders of MLA co-op players and co-op AI players with per-player tech
- Protocol: Blindness, Precision, Wrath, and other tech that changes a value some units lack no longer add empty entries to those units
- Another mod's tech card missing its AI build file no longer stops every battle while you hold it
- The Radar Jamming Station and Nyx upgrades now double the jamming and radar radius of add-on and race units, not their vision, and Protocol: Blindness now removes only the vision of race and add-on units, leaving their radar and jamming
- Protocol: Wrath and Precision now change only vision, on every layer, and no longer change the radar of the Manhattan, the Ward, and race and add-on units
- A malformed unit file from another mod no longer leaves Fight stuck
- An AI folder the game cannot list, or an AI build file from another mod that cannot be processed, now fails the battle launch with an error instead of leaving Fight stuck
- An error dealing AI stars' tech cards after a battle win no longer stops the war saving or ending
- A race or add-on unit whose file fails to load while its mod is still loading is now read again later, rather than being missed by tech cards until you reload
- Joining a co-op war with per-player tech is no longer stopped by a war the loadout screen cannot read, or by an error in its race picker
- A Shared Systems for Galactic War error while creating a war no longer silently hangs Go To War
- A war that cannot be created because of a bug no longer leaves Go To War stuck with no message; the message asking you to report it with the war seed now appears
- A unit file from another mod that holds only `null` no longer stops every battle from launching for a non-MLA player, or for an MLA player with an add-on such as Second Wave
- The war information panel's commander list now changes as soon as a co-op session starts or ends, rather than when a player next joins or leaves
- A Lucky Commander unlocked with v5.76.0 is now moved to Galactic War Overhaul's own loadouts whichever war you open next, so it no longer causes a 404 error if Galactic War Overhaul is uninstalled
- Naval Commander is now offered Advanced Defense Technology, as is anyone with an advanced fabber
- Titan Tech and Planetary Radar Tech are now offered to a player with a Fabrication Upgrade Tech, whose basic fabricators can build the Ragnarok and the Planetary Radar
- Artillery Fabrication Tech is now offered to a player whose only artillery is mobile
- Boom Upgrade Tech's "Which Units?" now lists the Boom as well as the Lob
- With Shared Systems for Galactic War, a system source that fails to load, such as a remote server that is down, no longer leaves Go To War stuck: the war is made from the other selected sources, and when none of them can be loaded, a message says so and Go To War is available again
- An Exiles player's tech card tooltips now name the Hippo, Battle Fabricator, and Vulture, rather than showing Unknown Unit, Hover Fabricator, and Eagle-Owl
- The war information panel's Missing Map Packs heading is red, as the map packs listed under it and the Incompatible Mods and Missing Races headings are
- The Seed Value tooltip now says that the galaxy size and the number of players must also match for a seed to rebuild the same galaxy; in Spanish, Polish, and Chinese it no longer says to leave the field blank for a new galaxy, which gave the same galaxy every time
- Anti tech held with the Galata upgrade no longer compounds on the Galata
- Planetary Radar Upgrade Tech held with Planetary Radar Tech no longer gives the Deep Space Radar over 30 times the sight it should for the host of a co-op war or at a Guardians star
- At a Guardians star, the Firefly, Kaiju, Single Laser Defense Tower, Skitter, and Stinger upgrades no longer give your units and the Guardians' the same army's copy of the new weapon
- With Second Wave or Section 17 installed, MLA AIs and Sub Commanders now build the units those mods add to their build orders
- Loadouts and tech that change what your Sub Commanders and allies build now also change it for Non-MLA AIs where their own units can build it

## v7.4.1 - 2026-09-24

### Bugfix

- The war information panel's co-op Tech and Slots rows now show the current settings rather than those at load
- The AI settings window shows a removed race's stored Ally AI, not its Enemy AI, in the Ally column
- A co-op viewer's victory badge is now recorded against the viewer's own loadout under per-player tech, not the host's
- When a war cannot be created, the setup screen now says why and what to do
- Go To War waits for the installed races to load
- A Legion, Bugs, or Exiles player's first tech deal can no longer offer cards for units their race does not have
- A war saved before v5.52.2 now repairs every enemy Cluster faction's Sub Commanders when it loads, not only the first
- A viewer's Queller Sub Commanders now follow the viewer's own Sub Commander Tactics card rather than the host's
- A tech card, loadout, or loadout bank from another mod that fails to load no longer stops Explore, Go To War, or joining a co-op war
- A tech card from another mod that fails while it is applied no longer stops co-op star cards from being dealt, or stops loadouts being unlocked
- A viewer who is still choosing a tech card, or is away, when the host takes one now gets new star cards once they choose or return, even if the war is reloaded in between, rather than keeping last turn's
- A viewer who picks the General Commander loadout now always gets their Sub Commanders
- The intelligence panel places an allied Cluster faction's tooltip the way it places every other Cluster tooltip
- With Easy Systems, systems no longer hang on the landing screen
- A tech card from another mod that fails to show its name or description no longer stops the next turn's cards from being dealt, or breaks card displays and the war information panel; one that fails to load no longer leaves the previous card on display
- An error while a battle's biome mods are prepared no longer leaves the Fight button stuck

## v7.4.0 - 2026-09-22

### Changed

- The Assault Commander, Storage Commander, and CEO Commander loadouts have been removed from Galactic War; a war already started with one of them continues

## v7.3.2 - 2026-09-17

### Bugfix

- An enemy Cluster AI no longer receives the build orders of the player's loadout (Rapid Deployment and other loadouts that add AI build files) when it shares an AI with the Sub Commanders
- A war created without TITANS no longer uses the Queller AI because it was the choice saved from a TITANS session
- In co-op with per-player tech, a viewer's Sub Commanders no longer build from the host's loadout build orders (Rapid Deployment and other loadouts that add AI build files)
- Rapid Deployment Sub Commanders no longer order fabricators and factories to build things the loadout forbids
- A race's commander portraits and names now load when the war setup screen opens on the race used for the last war
- Defeating the last boss in battle now wins the war while other enemy systems remain, and a defeated boss's systems pass to the faction contesting them
- A system taken over by a contesting faction now falls when that faction's boss is defeated

## v7.3.1 - 2026-09-17

### Bugfix

- A Legion or Bugs player could not Fight while Second Wave was disabled; an add-on's AI files now count only while its mod is enabled
- A unit map that fails to read is read again on the next Fight, and the error names the file
- A co-op battle whose viewer's unit maps or specs could not be read no longer hangs on the load screen; the launch aborts with the error logged and Fight re-enabled

## v7.3.0 - 2026-09-11

### Added

- Second Wave, Section 17, and Osmech units now reach Galactic War: an MLA player and AI field them alongside the vanilla units of the same kind, and a Legion or Bugs player's tooltips name the ones those races get. A Bugs AI fields Second Wave's Bugs units too. A war warns on resume when an add-on it began with has been disabled

## v7.2.0 - 2026-09-09

### Added

- Translations for missing strings for German, Spanish, French, Italian, Japanese, Korean, Dutch, Polish, Russian, Simplified Chinese, and Traditional Chinese using the Mod Translations mod. To fix a translation, join the [Galactic War Overhaul project on Playglot](https://playglot.pro/projects/galactic-war-overhaul)

### Changed

- Improved Intelligence Tech no longer applies to teleporters

### Bugfix

- Remove Sub Commanders from Tourist Commander description
- The war setup screen restores the loadout you last used
- Easy Systems now generates the smaller template set without Shared Systems for Galactic War
- A missing or unreadable AI file fails the battle launch with an error instead of leaving Fight stuck
- The faction tooltip on the war setup screen now shows in your language when TITANS is active, instead of English
- Lore text on the galaxy map now shows in your language; the Bugs system description was English in every non-English locale

## v7.1.0 - 2026-09-07

### Changed

- Co-op battles launch faster: a viewer's unit specs and the AI build trees are read once per launch instead of once per player - about 10 seconds less on the host with one viewer
- The AI Cluster faction can now be any race. A non-MLA Cluster fields its race's commanders and regular minions like any other faction
- Unique Races now counts your race as already in play, so enemy factions avoid it until every other race has been used
- These changes mean seeds now draw different enemy races. Existing saved wars are unaffected

## v7.0.1 - 2026-09-06

### Bugfix

- Tech card tooltips show a race player's units instead of MLA's
- In co-op with separate loadout & tech, tech card tooltips highlight units the viewer lacks rather than those the host lacks

## v7.0.0 - 2026-09-04

### Added

- Pressing Fight now shows a loading screen that reports each stage of battle preparation. Other mods can report their own stages through `model.gwoLaunchProgress`
- Support for Non-MLA when you are running GW Server Mods
  - Both the player and AI can be any race
  - Enable separate races in co-op war settings to allow multiple races on the player team
  - Disable a race mod to exclude it from a war - GWO does not have a UI for this
  - Enable Unique Races to avoid duplicates where possible given the number of races and galaxy size.
  - AI can be set per-race for both allies and enemies - not all AIs support all races
  - Resuming a war whose race mods are gone stops you fighting it
- With GW Server Mods active, Shared Systems maps which require server components (i.e. models) will now be included in the war
- Support for mods to add new decks to the Techs picker in the war setup - see the `New-GW-Cards` template

### Changed

- A viewer's loadout screen shows their commander in the host's faction colour
- Removed Easier Start - it's always on now
- AI defaults to TITANS again
- Difficulty is applied when a battle starts rather than when a war is created, so a war in progress picks up balance changes to its difficulty tier. A Custom difficulty war keeps the settings it was created with
- AI technology bonuses are built when a battle starts from the bonuses the war recorded, so a war in progress picks up balance changes to AI tech
- AI personalities are built when a battle starts from the commander the war recorded, so a war in progress picks up balance changes to AI personalities

### Bugfix

- Picking Beginner or Casual no longer leaves the Custom difficulty's landing evaluation radius blank
- A Custom difficulty war now floors AI economy at its own economy settings instead of at 1.0
- Enemy AIs no longer inherit the base game's Normal difficulty economy thresholds, fabber ratios and unit mix in place of their own personality's
- A Random enemy commander no longer keeps the Armor personality's unit mix underneath the personality it drew
- A war saved by a version before v5.52.2 is repaired again when resumed
- Clicking Go To War the moment the war setup screen opens no longer risks generating the galaxy without your Shared Systems for Galactic War selections
- Sub Commanders were dealt Penchant personalities when the Opponent AI was Penchant; they now follow the Ally AI
- Joining a per player tech war with a loadout added by another card mod now works
- A battle whose preparation fails no longer leaves Fight stuck launching forever; the error is logged and Fight can be pressed again
- Co-op players returning from the final battle after the host now see the victory screen: the host waits for everyone to reconnect, with a Cancel to end the war without them - only happens if the boss is the last enemy star

## v6.14.0 - 2026-08-27

### Changed

- Space Excavation Commander is now offered Sub Commanders

### Bugfix

- Rapid Deployment Commander now silences the AI's stock factory builds under every AI brain
- Enemy Quellers handle Single Laser Defense Tower Upgrade Tech correctly
- The AI will properly go orbital for resources with Space Excavation Commander
- Planetary Excavation Commander no longer leaves the Queller AI unable to expand its metal income
- Planetary Excavation Commander now correctly tells the AI it can place an extractor anywhere
- Smart Subcommanders works with Queller again
- Queller builder references that depended on a custom unit map are now loaded

## v6.13.0 - 2026-08-26

### Changed

- Tech cards build their spec mods and card frames through shared `gwoCard` helpers (`flatMapMods`, `loadout`, `upgradeCard`, ...); card behaviour unchanged. New helpers are documented for card modders

### Bugfix

- A system from a Shared Systems source whose planets use a biome from another mod no longer leaves every player stuck loading when its battle starts. Biome mods that ship only JSON (such as _multiple Biomes for System Designers_ and _Simple Biomes_) are now given to the Galactic War server and sent to every player, so those maps play as designed; a system whose biome needs a mod the server cannot be given is left out of the galaxy, and a war already carrying one has the planet switched to an earth biome at launch. Wars saved before this change get the same treatment when their battles start

## v6.12.0 - 2026-08-24

### Added

- Battles now display their win-condition modifiers

### Changed

- Eradication mode will show Commander in its list as a reminder

### Bugfix

- Don't show Eradication mode in the panel if Sudden Death is active as the latter overrides the former

## v6.11.0 - 2026-08-23

### Added

- Co-op players are given colours drawn from their faction's own palette, Cluster included, rather than the generic lobby colours (PA 124670)

## v6.10.3 - 2026-08-16

### Bugfix

- A faulty card from a third-party card mod no longer hangs the game. Whether it fails while being offered, while its loadout is dealt, or while its AI tech is applied at battle launch, the card is now skipped and the war carries on
- A card a mod registers but does not ship no longer leaves Go To War, or every tech offer for the rest of the war, waiting forever
- A card mod that records loadout unlocks but cannot write them back is now refused up front, rather than failing once you had already beaten the treasure planet
- Joining a co-op host who is running a card mod you do not have no longer stops campaign updates reaching you
- A system source from another mod that fails to load no longer hangs Go To War
- Cluster now gets its own unit map in a war saved before v5.44.0. Those saves record the faction in an older format, which sent the unit map to the standard AI path while Cluster's build orders were read from its own

## v6.10.2 - 2026-08-15

### Changed

- Victory is now immediate once the last boss is defeated, rather than waiting for the final system to be explored. The Guardians are the exception: their system is still explored first while a commander loadout remains to be won
- Lore defaults to OFF

### Bugfix

- Eliminating a faction now updates the inner ring on the galaxy map for systems its commanders occupied
- Super Weapon Fabrication Tech is no longer offered to players who own none of the super weapons it discounts
- Orbital Cooldown Tech is no longer offered to players without an orbital factory. The Orbital Launcher has no cooldown for it to halve

## v6.10.1 - 2026-08-11

### Bugfix

- Correct regressions in modded card support introduced by v6.10.0
  - Note that the `New-GW-Cards` template has been updated for changes in how support is exposed
  - Guardrails have been introduced to prevent further breakage

## v6.10.0 - 2026-08-10

### Changed

- The Nomad Commander can now move its Radar Jamming Station and Lob. Its description also notes that metal extractors and the Catalyst stay put, since they are tied to map features
- The Defense Tech Commander’s land mines are 50% cheaper along with every other defense. Their spacing is unchanged

### Bugfix

Changes to card descriptions are made to English only. Translated copies will use the v6.9.0 text.

- Orbital Combat Tech now speeds up your orbital units. Its health and damage bonuses were unaffected
- Pelican Upgrade Tech now lets every transported unit shoot, rather than only basic amphibious bots
- Protocol: Agility costs mobile combat units the 20% health it advertises, rather than 36%
- Artillery Fabrication Tech now discounts mobile artillery — the Grenadier, Gil-E, Sheller and Leviathan — as its description has always claimed
- Anti-Ship and Anti-Hover Ammo Tech now explain that the Kaiju counts as a hover unit
- The Paratrooper Commander description properly scopes its starting factories
- The Combat Commander’s description now has the right speed bonus
- The Combat Commander now fires twice as fast, as its description has always claimed
- AI allies of an Artillery Commander can now build the Commander accessible units with their Commander
- Commander Fabrication Tech now reaches Cluster’s Workers and Security
- Tech that changes the damage of all your weapons no longer misses some of them
  - Protocol: Blindness extends the range of those weapons alongside the rest
  - Bot Ammunition Tech and Bot Combat Tech no longer miss the Gil-E’s interception beam
- Protocol: Blindness gives your Commander the health and weapon range it promises
- Orbital Combat Tech and Orbital Ammunition Tech increase splash damage alongside direct damage
- Orbital Cooldown Tech lists only the Orbital Factory as affected as the Orbital Launcher has no cooldown
- Super Weapon Fabrication Tech discounts nuclear missiles rather than the silos that fire them
- Allied AIs no longer try to have a basic fabricator build a Zeus after a Fabrication Upgrade Tech
- The CEO Commander can build Colonels as Cluster
- Artillery Ammunition Tech says it cuts ammunition cost rather than energy usage
- Economy Fabrication Tech says it discounts storage as well as production
- Complete Energy Tech and Improved Intelligence Tech now say they cut teleporter energy costs
- Complete Air Tech says advanced air factories come from air fabricators
- Complete Air, Bot, Naval and Vehicle Tech now say they unlock advanced structures
- Advanced Defense Technology no longer lists three of the five defences it grants
- The Tourist Commander now says it has no Mining Platforms either
- The Tactical Nuke Commander now says it gives up most advanced defenses
- Planetary Radar Upgrade Tech calls itself by its own name
- Single Laser Defense Tower Upgrade Tech renders its fabrication effect and keeps the turret’s selection sound
- Advanced Vehicle Factory Upgrade Tech discounts the units the factory builds, not the factory itself
- The Tourist Commander tells English readers that its Sub Commanders only defend themselves and hand over their income. Every other language has always been told
- Protocol: Precision and Protocol: Wrath correctly hand the buff and nerf to all affected units
- The Orbital Commander no longer allows the Orbital Fabricator to build all ground structures, nor the Commander to build Planetary Radar
- Boom Upgrade Tech is offered once you hold the Boom, and grants the Lob as its description has always promised
- The Rapid Deployment Commander’s Unit Cannon launches fabricators only
- The Bionic Augmentation Commander Of Neutralizing correctly provides only one Data Bank

## v6.9.0 - 2026-08-07

### Added

- Co-op viewers can select a star and press Ping to point the host and the other viewers at it

## v6.8.0 - 2026-08-06

### Added

- The Seed Value field is now shown when creating a war, and a war's seed is displayed in its Galactic War Overhaul panel

### Changed

- The same seed now rebuilds the same galaxy, enemies, tech cards, Sub Commanders for the General Commander loadout, and the same AI landing behaviour. A war reproduces only when it is played the same way: visiting the same stars, in the same order, winning at the same speed, and taking the same cards, given the same faction, difficulty, game options, and mods. Planet names still vary.
- Seeds entered from v6.7.0 or earlier now generate different planets: biome, radius, height, water and temperature all shift. Existing saved wars are unaffected.
- Available Tech and loadouts in a system are now per-player in co-op with separate tech
- Guardian loadout unlocks are picked at time of exploration rather than war generation

### Bugfix

- Hosts and viewers don't get each others tech when a viewer joins a war
- A co-op player joining a war part way through could be offered a loadout they already owned
- The Lucky Commander no longer applies its bonus to a war where it is unlocked
- Loadouts and upgrade techs that gives a unit another unit's weapon, or that makes something spawn a unit on death, now applies the rest of your bonuses to it

## v6.7.0 - 2026-08-04

### Added

- System Scaling, Large Planets, and Easy Systems now work with Shared Systems for Galactic War

### Bugfix

- Tourist Commander no longer disables the Guardians
- Failing to generate a war no longer discards the entered seed. Each retry derives from it instead, so the seed shown in the war panel is always the one that built the war and can be re-entered to rebuild it
- An upgraded Phoenix won't pursue air units
- A host's allied AI commanders' eco is set properly at Platinum and higher

## v6.6.0 - 2026-08-03

### Changed

- Wyrm Upgrade Tech now has the Wyrm engage at the range of the drones it gains, circling its target instead of making a bombing run
- Improved Fabricator Build Arms no longer affects the Anti-Nuke Launcher
- Orbital Combat Tech applies only to mobile orbital units, no longer granting health to the Orbital Launcher, Orbital Factory, and Jig
- Protocol: Precision and Protocol: Wrath apply only to mobile combat units, no longer changing the sight and weapon range of defensive structures

### Bugfix

- Deep Space Excavation Commander no longer offered Complete Orbital Tech
- Radar Jamming Station Upgrade Tech affects the Radar Jammer rather than Advanced Radar
- Titan Ammunition Tech increases titan direct damage as well as splash damage
- Bot, Naval and Defense Ammunition Techs, and their Combat Tech counterparts, increase the damage of the anti-drop missiles carried by the Bluehawk, Catapult, Stingray, and Umbrella
- Protocol: Blindness, Precision and Wrath change the range of those anti-drop turrets alongside the weapons they sit beside, and the Defense Tech Commander speeds up the Catapult's and Umbrella's
- Commander Upgrade Tech lets Fabrication Vehicles and Angels reclaim Commanders
- Improved Fabricator Build Arms speeds up the Unit Cannon's build arm
- Tech card tooltips list the units each card actually affects
  - Air Ammunition Tech no longer lists Fabrication Aircraft, Advanced Fabrication Aircraft, and the Pelican
  - Titan Engine and Ammunition Techs no longer list the Ragnarok
  - Commander Upgrade Tech lists the fabricators it grants Commander reclaim to
  - Boom Upgrade Tech lists the Lob it modifies rather than the unchanged Boom
  - Bot, Naval and Vehicle Ammunition Techs list the Grenadier, Typhoon, Manhattan, Sheller, and Stryker
  - Advanced Defense Technology lists the Anti-Nuclear Missile Launcher it also unlocks
  - Advanced factory upgrade techs list the units they make cheaper
  - Bumblebee, Grenadier and Sheller Upgrade Techs list the mine they deploy, and Wyrm Upgrade Tech the drones
  - Protocol: Precision and Protocol: Wrath list the titans and armed scouts they also affect
  - Protocol: Kill-switch lists every unit, not just those without a death weapon

## v6.5.1 - 2026-07-31

### Bugfix

- Prevent edge case where the player's faction would not be removed from the available enemy faction pool
- Save Game is translated once more
- Cluster can no longer build Angels using advanced air fabricators granted by the Rapid Deployment Commander
- Rapid Deployment Commander no longer overwrites the build list of Cluster's Colonel Sub Commanders

## v6.5.0 - 2026-07-30

### Added

- You can tag loadouts as favourites to move them to the top of the loadout list (see top right of each loadout)

### Changed

- Rebalance card deal chances
  - Naval and anti-naval unit techs are more likely when you are using a naval loadout or own Tsunami Tech
  - Ammunition, armor, cooldown, engine, and fabrication techs for mobile units no longer changes its deal chance with distance travelled
  - Orbital, artillery, defense, and structure techs arrive at half chance to begin with and reach their full chance only once you have travelled far enough
  - Air, bot, and vehicle Fabrication Techs are dealt a little less often
  - Efficiency Tech and Improved Fabricator Build Arms were two of the most common cards in the deck and are now dealt far less often
  - Commander upgrade techs are dealt more often the more Sub Commanders you have, instead of scaling with distance travelled
  - Land Anywhere and Tsunami Techs no longer grow without limit, which could see them crowd out the rest of the deck late in a war
  - Sub Commander upgrade techs are dealt at a useful chance as soon as you have a single subcommander, rather than being rare until you have several
  - Energy, intelligence, economy, and storage techs are dealt less often
  - Remove the special casing of small galaxies from orbital and defence techs that meant they almost never got dealt at small and medium sizes
  - Sudden Death Tech chance is now tied to galaxy size and distance travelled, not number of subcommanders
  - Super Weapon Fabrication Tech chance increases over distance
  - Anti-X Tech is less likely to appear
  - Economy and Intelligence Fabrication Techs no longer became rarer the deeper you travel
  - Storage Compression Tech no longer became rarer the deeper you travel
- Updated Protocol Kill-switch for addition of Helios death weapon
- Updated Pelican Upgrade Tech to allow any unit to fire while being transported
- Commander selection has moved from its own column into a Commander button above Game Options
- Loadout column tries to avoid dead space
- A system's allied commander is coloured after every player's Sub Commanders, not just the host's
- The Avoid Eco Waste AI personality modifier is now called Prevent Waste so that it can be translated
- Additional Data Bank offered much less often when you have several slots open

### Bugfix

- Prevent creation of galaxies with isolated stars
- Improved Fabricator Build Arms treated every galaxy above Uber size the same, so their deal chances ignored distance on the largest galaxies (Bigger Galactic War)
- Removes the Uber Cannon from Improved Commander Build Arm
- Commander Upgrade Tech could not be taken when your Data Banks were full, despite granting a Data Bank of its own
- Commander Combat Tech boosts the damage of the Commander's anti-air
- Orbital Fabrication Tech became rarer the deeper you travelled, when bigger systems are exactly where orbital pays off
- Orbital Ammunition and Fabrication Techs no longer buff the Anchor and Kessler, which are structures covered by the defense techs
- Realigned some distance measures for deals to better align to the intended galaxy percentages and expanded support to include Bigger Galactic War sizes
- Mend, Barnacle, and Naval Fabber were receiving twice the intended buff for cards applied to all units of their type
- Terminal Commander quartered mobile unit costs, left structure costs untouched, and incorrectly discounted the Angel and Colonel when playing as Cluster
- Helios was not being changed when modifications were applied to all units and all mobile units
- Game Options modal was narrower than intended, because its width was being overridden by the base game's
- Loadout icons remain in a consistent position regardless of text quantity
- Bionic Augmentation Commander Of Neutralizing was receiving 9x health rather than 3x
- Co-op hosts had battle setup applied twice, over-applying Sub Commander Fabber and Tactics Tech and the enemy AI's understanding of when to tech up
- Custom difficulty broke the AI economy handicap in every battle, and left the intelligence panel reporting a nonsense threat level
- Paratrooper Commander's Unit Cannon priority never reached the Queller AI, because of a mistyped condition
- Anti-X Tech deal chances in co-op with per-player tech were weighted by the host's anti-tech rather than your own
- Exploring in co-op while players were still choosing loadouts left the star stuck with no cards offered and no battle available
- Loading a save taken mid-exploration miscounted rerolls already spent when your hand was full or you had Lucky Commander, granting a free full-size reroll, and let a UI refresh restore spent rerolls
- Game mode chances were slightly over-weighted, and a mode set to 0% still appeared on around one star in a hundred
- The AI received text rather than true/false for whether it goes for the kill, prioritises scouting metal spots, and reacts to Commander danger
- In-game menu kept the base game's Surrender and Continue War buttons, so they still misbehaved with more than two teams and for a defeated co-op player
- Custom AI personality modifier choices were not remembered, reverting to the last preset's the next time you opened the war setup screen
- Queller still looked selectable in the AI dropdowns when playing without TITANS
- A war generation failure could leave Go To War stuck busy instead of retrying with a new seed
- Vehicle Ammunition and Combat Techs did nothing for the Manhattan, whose damage all comes from its death explosion
- Rapid Deployment Commander's orbital fabricators could always build advanced orbital, ignoring the check for whether you had unlocked it
- Assault Commander lost the land mine granted by Bumblebee, Grenadier, and Sheller Upgrade Tech
- Barnacle Upgrade Tech's "Which Units?" tooltip named and highlighted the Mend
- Artillery personality built Long Range Artillery against any nearby enemy structure, rather than excluding metal extractors as intended
- Ten AI personalities built roughly twice as many Frigates as intended in naval games, from a retired build file that was not gated to the personality it belongs to
- Intelligence panel labelled surface area k² instead of km²
- Allied commanders, and any AI given the vanilla penchant, were assigned an empty personality tag
- Opponent AI and Ally AI labels stayed in English in other languages
- Winning a Custom difficulty war recorded a meaningless loadout badge, which could overwrite a real one
- A co-op player whose stored id no longer matched their connection had their tech ignored, rather than being matched by name
- A corrupted victory or loadout unlock record broke the loadout list, or the whole war setup screen, instead of being ignored
- A malformed co-op player record stopped tech being offered at all, rather than just being skipped
- A treasure planet holding a loadout you had unlocked since the war began offered it again as a bonus card alongside a short hand of tech; it now deals a full hand you can reroll, matching how co-op treats a player who already owns the loadout
- GWO panel showed every co-op player the host's colour, rather than the colour they are given in battle
- In co-op with per-player tech cards, every player's Sub Commanders fought in the faction's own colour, so they could not be told apart from each other or from the host
- Intelligence panel showed a Legonis Machina opponent in its first Sub Commander's colour instead of the one it uses in battle
- A co-op host whose turn ended or moved on while a star's cards were still being chosen recorded the deal anyway, so every other player was later offered a hand of tech for an exploration that never finished
- When system scaling was disabled the largest systems were not selected as often as the other types
- Faction Scaling is now always translated to Italian
- Seven AI Settings labels and six of its dropdown options asked the game for a translation under a spelling it does not ship, so they stayed in English; five of them already had a GWO translation that could never be found, and up to 20 languages now show them translated
- The Scaling For and Player Slots rows of the war information panel stayed in English in up to six languages, for the same reason

## v6.4.0 - 2026-07-24

### Changed

- Rebalanced card deal chances:
  - Overhauled the distance modifier system to more accurately align to galaxy sizes
  - Scaled distance modifiers up to Marathon size (Bigger Galactic War)
  - Additional Data Bank chance starts low and grows as your hand fills
  - Tsunami Tech chance increases the more naval tech you have
  - Storage Compression Tech less likely to appear
  - Capped the chance of subcommander enhancement techs appearing

### Bugfix

- Viewers get the proper delay before a reroll displays new cards

## v6.3.0 - 2026-07-23

### Added

- Protection against cards creating empty navigation blocks making the engine think a static unit was mobile
- Future proofing against base game changes

### Changed

- Improve time to process unit and AI mods when entering battle
- Reduce CPU usage and improve responsiveness of galaxy map at higher resolutions and at larger star counts
- Improved safeguards in the code around the type of data certain checks should be receiving

### Bugfix

- Fix Protocol cards with speed bonuses causing buildings to drift and sometimes move
- Viewers no longer trigger saves
- Planetary Radar starting with global underwater vision
- Fix base game bug where Orbital Speed and Combat Techs were adding navigation data to orbital structures
- Fix Explore and Load/Save not always being displayed correctly after loading a save
- Viewers no longer trip cheat detection as they cannot use cheats

## v6.2.3 - 2026-07-21

### Bugfix

- Fix Penchant AI, Cluster, and Guardians, doing nothing - sorry!

## v6.2.2 - 2026-07-20

### Bugfix

- Smarter Subcommanders doing nothing for viewers when Queller was the allied AI
- Guardians failing to process AI mods of the "load" type
- Prevent creation of invalid duplicate unit maps
- Cluster enemy behaviour would change to reflect tech it didn't have if the player had subcommanders
- Add missing unit limit to Penchant AI
- Removed race condition that could cause the Guardians to only receive a sub-section of the tech they should when per-player tech was active

## v6.2.1 - 2026-07-17

### Bugfix

- Correct an error in the base game's move validation
- Align fight button detection with the latest game logic
- Minor improvements to code performance
- Fix a base game bug where the game could crash if you selected an isolated star
- Distribution of planets will now always be the same for a given seed when system scaling is disabled
- Properly notify UI of unit removal from inventory
- Stopped Legonis Machina boss overriding certain difficulty settings
- Queller not always loading the right personality when playing as Legonis Machina
- Remove pointless Commander modifiers from Cluster systems
- Possible issue with a player's start card not receiving all the information it should in a co-op game
- Fix numerous flaws in various mod functions which could cause issues if fed malformed data
- Queller won't be assigned personalities that don't affect it
- Correct missing icons/tooltips/build-bar data for units the player doesn't personally own but that show up in-game via an AI faction.
- Fix Guardians not receiving the host player's mods
- Fix Guardians not working when enemy and ally AI used the same brain

### Known Issues

- Enemy Cluster Worker and Security commanders will use the Angel and Colonel icons

## v6.2.0 - 2026-07-13

### Changed

- Changed AI eco scaling to accommodate the more rapid minion growth introduced by co-op

### Bugfix

- Only apply game mode and planet modifying cards from connected players
- Guardians base their playstyle on the cards of all players not just the host
- Dev mode properly detected when activated prior to loading a save
- Enemies have negative eco when commander numbers increased too quickly
- Host loadout showing as Human
- Viewer loadout showing as Human when per-player tech was disabled

## v6.1.0 - 2026-07-11

### Added

- If you don't change the war name then GWO will set a new default name on war launch

### Changed

- Subcommanders try to maximise contrast in colour between them

### Bugfix

- Fix "Difficulty:" not being translated in the default lobby title
- Cluster Security with Random personality uses the proper colour
- Removed duplicate commander colours from the base game factions

## v6.0.0 - 2026-07-11

At this point support for all features in co-op has been implemented

### Added

- Support for per-player subcommander AI profiles
- Ability for Guardians to apply AI mods from all players
- Scuffed translations for Terminal and Lucky Commander

### Changed

- All war options have been moved into a new Game Options panel to reduce clutter
- Reverted default Ally AI to Penchant

### Bugfix

- Guardians no longer load tech cards from players who are not connected to the war
- GWO Panel no longer loads subcommanders from players who are not connected to the war
- Viewers no longer see loadout names flicker when selecting cards
- Warp Commander uses its scuffed translation when locked

### Known Issues

- Viewers cannot freely delete cards
- When the Host deletes a card their subcommanders will disappear from the GWO panel until they are dealt a new card

## v5.93.0 - 2026-07-09

### Changed

- Default Ally AI changed to Queller
- Multiple players can now be dealt the same card

### Bugfix

- Available Tech properly synced between all players
- When multiple players have a full tech bank they will all be offered a new card slot
- Viewers can now select the General Commander again

## v5.92.1 - 2026-07-08

### Bugfix

- Fix UI failure on war over screen

## v5.92.0 - 2026-07-08

### Added

- Option to force use of larger planets and systems from the pool

### Changed

- AI Settings headers use translated text
- If more players connect than the war is scaled for you will not earn a loadout badge at the end of the war
- Only the host is eligible to earn a loadout badge when per-player tech is in use - I will look to change this later

### Bugfix

- Change default lobby title so that "Difficulty" is translated
- Hide Easy Systems option when Shared Systems for Galactic War is active

## v5.91.0 - 2026-07-07

### Changed

- GWO sets a default lobby name to distinguish it from vanilla campaigns
- Players' now display their loadout in the character field on the GWO panel

## v5.90.1 - 2026-07-07

### Bugfix

- Viewers will get their own tech in battle and not that of the second player - but like, for real this time

## v5.90.0 - 2026-07-06

### Changed

- Scale up boss commander numbers by the number of configured players
- Chance of being dealt a subcommander now considers all player inventories
- GWO panel only loads for GWO wars

### Bugfix

- Don't deal Sub Commander Fabber Tech when Queller is the allied AI
- Cluster use the same colour for all systems
- Guardians use the tech of all players
- Planet and game settings tech is used no matter which player holds it
- Viewers will get their own tech in battle and not that of the second player - with thanks to ImmortalLegends (TheClump) and bobmanzoidzo
- Viewers apply mods to files not used in the vanilla game
- GWO specific tech mod operations now work for viewers
- GWO panel properly loads for viewers

### Known Issues

- Some users have reported instances of the sim freezing while the UI continues to respond. The host should go to Settings - Server and set Local Server Multi-Threading to OFF prior to hosting.
- Only the host will be able to use techs which modify subcommanders
- Viewers' subcommanders will use base AI
- General Commander temporarily removed from selection for viewers
- Viewers cannot freely delete cards
- Available Tech will show different cards to different players when per-player tech is in use

## v5.89.0 - 2026-07-05

### Added

- Support for per-player tech

### Changed

- Added subheadings to custom AI settings to make it easier to find them

### Bugfix

- Show "Host Choosing Tech" for viewers when playing with shared tech and the host is exploring a system
- AI settings shows the correct setting for the Beginner and Casual reinforcement system
- Protocol Blindness no longer removes radar from any unit
- Galactic War replaced with Galactic War Overhaul on the new main menu

### Known Issues

- Cluster have two different system colours
- Only the host will be able to use techs which modify things outside of units e.g. smarter subcommanders and flood tech
- Some allied AIs may not use the selected ally AI brain
- Guardians will only mirror the host's tech
- General Commander temporarily removed from selection for viewers
- Viewers cannot freely delete cards

## v5.88.0 - 2026-06-28

### Changed

- Disable per-player tech owing to on-going issues pending the next game patch
- GWO panel displays your co-op settings when you call for reinforcements
- Support multiple human players on the GWO panel

### Bugfix

- Systems display faction colours
- Allies properly identified on the intelligence panel

### Known Issues

- Non-host players cannot reroll tech - pending support in PA for moddable operators
- Per-player tech is not supported - pending next PA patch which should resolve this

## v5.87.1 - 2026-06-26

### Bugfix

- Non-host players can now select tech cards when per-player tech is enabled
  - Big thanks to Diruslupus for their contributions

### Known Issues

- Non-host players cannot reroll tech
- Enemy systems do not use the faction colour
- The loadout and subcommanders on the GWO panel will always be those of the host player
- Only one player is displayed on the GWO panel
- Only the host will be able to use techs which modify things outside of units e.g. smarter subcommanders and flood tech
- Guardians will only mirror the host's tech

## v5.87.0 - 2026-06-25

### Changed

- Beginner and Casual add additional commanders over time
- Enemy numbers scaled by player count

## v5.86.1 - 2026-06-25

### Bugfix

- Exploring after winning a battle properly displays cards

## v5.86.0 - 2026-06-25

### Added

- First pass Galactic War co-op support
  - Syncs pre-dealt planet techs so every player sees the same thing
  - Supports all co-op settings
  - Scales systems according to number of initially configured players

### Known Issues

- Only one player will show on the GWO panel
- Only the host will be able to use techs which modify things outside of units e.g. smarter subcommanders and flood tech
- Doesn't scale difficulty with player numbers

## v5.85.0 - 2026-06-24

### Added

- Galactic War mod key to mod info

## v5.84.3 - 2026-03-05

### Bugfix

- Fixed land anywhere system modifier not being applied

## v5.84.2 - 2026-02-17

### Bugfix

- Correct displayed version

## v5.84.1 - 2026-02-16

### Changed

- Titan Tech now accessible even if you only advance on the Orbital tech track

### Bugfix

- Fix dealing of empty slots

## v5.84.0 - 2026-01-17

### Changed

- Equal chance of complete air/bot/vehicle tech regardless of what basic units you have

## v5.83.0 - 2025-12-11

### Changed

- Basic factory upgrade techs no longer unlock the advanced fabricators
- All damage buffs now also apply this buff to splash damage
- Revert to base game spec generation

### Bugfix

- Eradication Tech no longer tries to produce a unit tooltip
- Air Factory Upgrade Tech correctly updates the AI builds for the Angel and Wyrm
- Fix broken translations for the upgrade descriptions of the Mend, Barnacle, and Stitch
- Process card buffs according to order of operations and make sure that new or replacement values are added before modifiers

## v5.82.6 - 2025-12-04

### Changed

- Lower chance of complete air/bot/vehicle tech if you don't already have a unit in that tech branch

### Bugfix

- Some cards not being being dealt under particular circumstances

## v5.82.5 - 2025-09-28

### Bugfix

- Hoarder Commander not having T2 eco
- Protocol: Disposability reduces build costs (Jackson11500)

## v5.82.4 - 2025-08-19

### Bugfix

- Some cards not being dealt despite being valid

## v5.82.3 - 2025-08-07

### Bugfix

- Protocol Precision causing structures to appear away from where they were built

## v5.82.2 - 2025-08-05

### Bugfix

- Spawned units not matching regular units - fix in base game requires fixing so we're reintroducing the fix in GWO

## v5.82.1 - 2025-08-02

### Bugfix

- Nomad orbital structures stay in orbit
- Support Barge and combat fabbers no longer auto repair when upgraded as a workaround for an engine limitation

## v5.82.0 - 2025-08-01

### Changed

- Use different wording for upgrade cards not using a card slot so as to take advantage of existing translated strings
- Fabber, Factory, and Luddite lean into their personality more

### Bugfix

- Correct unit tags in Nomad loadout so the AI understands the structures can hover
- Physics and pathfinding information in Nomad structures is more comprehensive

## v5.81.0 - 2025-07-28

### Added

- Support for Eradication Mode
- Eradication Tech
- Support for the enemy and subcommanders using different AI brains
- New "Protocol" tech cards which provide benefits to all combat units
- Static Tech setting at war creation which prevents Available Tech at a system from ever changing

### Changed

- Increased granularity of percentage based options for custom settings
- Increased chance of complete basic tech when the player has no basic factories
- Halved the chance of receiving Storage Compression Tech
- Card descriptions use existing translations where possible
- Titan Engine and Combat Techs have smaller movement bonuses

### Bugfix

- Game modifiers not being translated in the intelligence panel
- Remove obsolete AI behaviour for Air Factory Upgrade Tech
- Chance of complete tech was too high when you had some but not all advanced factories
- Corrected some misalignments between the base AI and that shipping in the mod
- TITANS and Penchant AIs recognise that they doesn't need mobile AA if no one has air tech

## v5.80.2 - 2025-07-06

### Changed

- Kessler Upgrade Tech aligned to Mine Upgrade Tech

### Bugfix

- Nyx Upgrade Tech buffs the jammer range

## v5.80.1 - 2025-07-05

### Bugfix

- Fix Bluehawk Upgrade Tech not applying to the anti-orbital portion of the weapon

## v5.80.0 - 2025-07-04

### Added

- New tech cards
  - Nyx Upgrade Tech
  - Ward Upgrade Tech
  - Kessler Upgrade Tech
- Support for Bluehawk weapon split

### Changed

- Removed AI's meta penchant for new wars

### Bugfix

- Penchant AI support for the Radar Jammer Station

## v5.79.1 - 2025-06-28

### Bugfix

- Nyx benefits from intelligence card bonuses
- Nyx, Kessler, and Ward (Carapace) missing their names on tooltips
- Fix release date and build

## v5.79.0 - 2025-06-28

### Added

- Support for the Nyx, Kessler, and Ward (Carapace) in existing cards

### Changed

- Updated incompatible mod list

### Bugfix

- Prevent errors caused by attempting invalid merges during unit spec modification

## v5.78.0 - 2025-03-12

### Added

- Complete Basic Factory Tech card

### Fixed

- TITANS and Penchant AI not sending Booms through teleporters

## v5.77.1 - 2025-03-10

### Fixed

- Stinger Upgrade Tech not applying

## v5.77.0 - 2025-03-09

### Changed

- Galactic War renamed to Galactic War Overhaul on the main menu and loadout screen
- Easier Start enabled by default
- Reduced the maximum number of fabbers at Uber difficulty

### Fixed

- Repeating Lucky Commander bugfix checks
- Clicking option names in setup changing the Hardcore setting

## v5.76.2 - 2025-02-06

### Fixed

- Tactical penchant not building Catapults in response to threat

## v5.76.1 - 2025-01-25

### Fixed

- Guardian planet not being pre-dealt tech if you had unlocked all loadouts
- Cheats not defeating bosses
- Lucky Commander causing a 404 error if Galactic War Overhaul was uninstalled

## v5.76.0 - 2024-12-31

### Added

- Lucky Commander loadout

### Changed

- Legonis Machina and Synchronous lean more heavily into their preferred unit types

### Fixed

- Space Excavation Commander is no longer able to build the Icarus

## v5.75.3 - 2024-11-01

### Fixed

- Guardian approach when player is focused on naval tech and AI is Queller
- Dox Upgrade Tech not working alongside Bot Ammunition Tech
- Spawned units not getting tech bonuses
- Kestrel Upgrade Tech not working alongside Air Ammunition Tech

## v5.75.2 - 2024-09-13

### Fixed

- The Guardians not correctly adjusting personality for your tech when you use Queller AI

## v5.75.1 - 2024-09-07

### Fixed

- Translation of the easy systems option on the GWO info panel
- Being able to acquire subcommander upgrades when your Data Banks are full

## v5.75.0 - 2024-09-03

### Changed

- Decreased effectiveness of subcommanders when playing with Queller AI

### Fixed

- Prevent AI building more than one Planetary Radar per planet
- Deck name on GWO panel aligns to selection and is translated
- Properly display deck name if loading a non-GWO save
- Translate the usage of cheats on the GWO panel

## v5.74.0 - 2024-09-02

### Changed

- Increased the threat rating of the Guardians
- Don't deal Orbital Bombardment or Tsunami Tech if the player has the other one

### Fixed

- General Commander not starting with subcommanders
- Queller AI uses its platoon behaviour in FFAs in new wars

## v5.73.0 - 2024-08-31

### Changed

- Naval Commander increases the amount of water and lava on planets

### Fixed

- AI not handling upgraded Artemis units correctly
- Sudden Death and Land Anywhere status not matching intelligence panel

## v5.72.0 - 2024-08-17

### Added

- New op multiplyOrAdd which behaves like the old multiply op
- New tech cards
  - Anti-Tank Ammo Tech
  - Anti-Bot Ammo Tech
  - Anti-Hover Ammo Tech
  - Anti-Ship Ammo Tech
  - Anti-Air Ammo Tech
  - Anti-Orbital Ammo Tech
  - Anti-Structure Ammo Tech
  - Tsunami Tech
  - Anti-Commander Ammo Tech

### Fixed

- Showing Which Units? tooltips for cards without a tooltip

## v5.71.0 - 2024-08-11

### Added

- New tech cards
  - Orbital Bombardment Tech

### Fixed

- The parts of a tech card description which have a translation are now always translated
- Upgrade tech cards being unacquirable if all Data Banks were full

## v5.70.0 - 2024-08-10

### Added

- New tech cards
  - Bounty Tech
  - Sudden Death Tech
  - Land Anywhere Tech

### Changed

- Removed Queller files as the version in PA is current
- Tourist Commander no longer gets allies in systems
- Tourist Commander is no longer offered subcommanders
- Intelligence Fabrication Tech no longer applies to the Stingray
- Decreased chance of allied commanders on Diamond
- The more subcommanders you have the more likely you are to be offered Sub Commander Tech
- Reduced the number of boss commanders on Uber
- Updated incompatible mods list
- Upgrade techs for individual units no longer use a Data Bank

### Fixed

- Outdated AI additions in tech cards
- Hoarder Commander not being offered Advanced Defense Technology
- Broken translations on loadout screen (some are a bit scuffed)

## v5.69.0 - 2024-08-08

### Changed

- General Commander starts with two free data banks
- Hoarder Commander starts with four free data banks
- Beginner difficulty is now the same as Casual but with a guaranteed ally in every system

### Fixed

- Roboticist using too much air
- Queller not using CEO Commander ability
- Queller's Commander not using Paratrooper ability
- Avoid Tourist Commander subcommanders running build checks that can never complete
- Queller shipping with Legion checks

## v5.68.1 - 2024-08-06

### Fixed

- Laser Defence Tower Upgrade Tech applies the full range buff

## v5.68.0 - 2024-07-31

### Changed

- Orbital Cooldown Tech likelihood tied to distance and galaxy size
- Improved quality and consistency of TITANS AI anti-air approach to Galactic War

### Fixed

- Penchant AI not checking for air threats before building AA in the Unit Cannon
- TITANS AI not utilising the Galactic War approach to anti-air

## v5.67.0 - 2024-07-30

### Added

- New tech cards
  - Titan Armour Tech
  - Titan Ammunition Tech
  - Titan Engine Tech
  - Titan Combat Tech
  - Vehicle Cooldown Tech
  - Bot Cooldown Tech
  - Air Cooldown Tech
  - Naval Cooldown Tech
  - Orbital Cooldown Tech
- New AI Tech
  - Faster factory cooldown

### Changed

- Reduced performance load of intelligence panel
- Threat score not displayed when no threat present
- Revenants apply their tech to anti-nuke launchers

### Fixed

- Structure Engine Tech not having an associated unit list for its tooltip
- Advanced Naval Factory Upgrade Tech being offered too often

## v5.66.2 - 2024-07-28

### Fixed

- Legonis Machina AIs not receiving cost discounts and armour buffs for their tanks

## v5.66.1 - 2024-07-27

### Fixed

- Some possible code issues

## v5.66.0 - 2024-07-26

### Changed

- Guardians adapt their unit type selection to more closely match the tech you brought

### Fixed

- Commander being highlighted in card tooltips

## v5.65.1 - 2024-07-02

### Fixed

- Super Weapon Fabrication Tech not reliably working with Tactical Nuke Commander

## v5.65.0 - 2024-05-09

### Changed

- Multiplication of a non-existent value now leads to 0 rather than the multiplication number

### Fixed

- Sub Commander Duplication Tech adding additional x2 indicators to the subcommander's name

## v5.64.4 - 2024-05-05

### Fixed

- The Guardians are labelled as Guardian faction in the intelligence panel

## v5.64.3 - 2024-05-04

### Changed

- Wars are won by defeating all bosses not all enemies

### Fixed

- Dedicated Cluster AI not being loaded when Cluster didn't own the system

## v5.64.2 - 2024-04-26

### Fixed

- The Guardians sometimes idling the whole battle

## v5.64.1 - 2024-04-23

### Added

- Current mod version to Galactic War Info panel

### Fixed

- Planetary Radar icon being hidden by the Radar Jamming Station

## v5.64.0 - 2024-04-22

### Added

- Support for Radar Jamming Station
- Radar Jamming Station upgrade tech
- Penchant AI support for Kaijus using teleporters

### Changed

- Kaiju Upgrade Tech replaces the side guns due to the original tech now being in the base game
- Removed the Vanguard from Intelligence Fabrication Tech
- Removed fixes and changes now integrated into the base game

### Fixed

- Torpedo upgrades not working correctly due to changes in PA 120679
- Which Units? tooltip for Intelligence Fabrication Tech
- Unit Cannon Upgrade Tech not doubling capacity after PA increased the unit's base capacity

## v5.63.0 - 2024-03-21

### Added

- Tooltips for:
  - game modifiers
  - available tech
  - AI tech
  - AI factions

## v5.62.0 - 2024-03-15

### Changed

- CEO Commander gets cheaper Colonels
- Atlas Upgrade Tech health buff increased
- Locust Upgrade Tech now adds splash damage rather than vision
- Lob Upgrade Tech doubles the fire rate and removes the recharge cost
- Omega Upgrade Tech now also doubles the rate of fire
- Artemis Upgrade Tech changed to allow planetary targeting
- Avenger Upgrade Tech changed to add a railgun

## v5.61.0 - 2024-03-13

### Changed

- Limit Penchant AI minelaying to specific penchants

## v5.60.0 - 2024-03-12

### Added

- Support Show AI Personality Names mod in place of the built-in war option

## v5.59.0 - 2024-03-06

### Changed

- Luddite techs later
- Swarm will use more advanced fabbers

## v5.58.0 - 2024-03-05

### Added

- War setup allows you to have AI personalities displayed in place of names during battles

### Changed

- Removed the following personalities:
  - Relentless
  - Gold
  - Platinum
- Added the following personalities:
  - Factory
  - Fabber
  - Random
- Swarm now uses a high ratio of T1 to T2

## v5.57.2 - 2024-02-01

### Fixed

- Some personalities using too many bots and tanks

## v5.57.1 - 2024-01-31

### Fixed

- Penchant AI not having amphibious platoons

## v5.57.0 - 2024-01-28

### Changed

- Penchant is now the default AI selection
- Penchant prefers completing existing minefields over starting new ones
- Penchant Artillery and Fortress will build the Lob

### Fixed

- Locked name of Terminal Commander loadout
- AI Tech assignment errors

## v5.56.1 - 2024-01-19

### Changed

- Updated incompatible mod alerts

## v5.56.0 - 2023-12-18

### Added

- Incompatible mods currently in use are listed on the Galactic War Overhaul panel

### Changed

- Commander Upgrade Tech allows you to reclaim friendly Commanders

## v5.55.2 - 2023-11-03

### Fixed

- Added amphibious tag to Cluster Security

## v5.55.1 - 2023-10-31

### Fixed

- Cluster AI receiving its bot factory buffs twice

## v5.55.0 - 2023-09-02

### Added

- Platoon penchant to Penchant AI in new wars

## v5.54.0 - 2023-08-23

### Added

- Warp Commander loadout
- Terminal Commander loadout

### Changed

- Astraeus Upgrade Tech now also increases carry capacity
- Update Queller AI to v5.25.0
- The "add" and "multiply" ops can now create attributes that didn't exist before

## v5.53.0 - 2023-08-15

### Added

- Structure Engine Tech that can be found by the Nomad Commander
- Naval Commander loadout

### Changed

- Queller AI unit maps match those of the TITANS AI
- Removed warning from Bot Commander description
- Updated all cards for the MLA faction Custom58 tag
- Artillery Commander's Commander can no longer build Holkins
- TITANS and Penchant AIs will build land titans again
- TITANS and Penchant AIs only build titans when threat is high enough

### Fixed

- Incorrect variable type when creating empty values for push and pull mod operations
- Systems not always changing the inner ring to your colour when you conquer them
- Cluster sub-commanders causing the incorrect tech cards to be dealt

## v5.52.3 - 2023-07-07

### Fixed

- Apply the Cluster Security and Worker fix retrospectively to older wars

## v5.52.2 - 2023-06-24

### Fixed

- Planetary Radar missing from build bar after unlock
- Cluster Security and Workers not building anything (fixed in new wars only)

## v5.52.1 - 2023-06-18

### Fixed

- AI not building Stingers
- Penchant AI not building landmines

## v5.52.0 - 2023-06-13

### Changed

- First Seeker Osiris uses standard economic checks
- Changed how many fabbers bosses start with
- Removed AI Bugfixes and Enhancements as it's now included with the game

## v5.51.0 - 2023-04-10

### Changed

- Long Which Units? tooltips use a new divider for clarity
- Tooltips highlight units the player doesn't own

## v5.50.4 - 2023-04-08

### Fixed

- Teleporters not being provided as part of all loadouts

## v5.50.3 - 2023-04-08

### Fixed

- Dealing of duplicate cards

## v5.50.2 - 2023-04-07

### Fixed

- Defense Tech Commander not applying range, turn, and rate of fire buffs
- Improved and Complete Intelligence Tech causing radars to default to an off state
- Corrected tooltip for Improved and Complete Intelligence Tech

## v5.50.1 - 2023-04-07

### Fixed

- Chance of receiving complete air tech

## v5.50.0 - 2023-03-01

### Changed

- Cluster Security has increased health
- Foundation planets feature more water

## v5.49.1 - 2023-02-23

### Fixed

- Issues with cheat detection not displaying its status correctly

## v5.49.0 - 2023-02-22

### Changed

- Use of cheats will prevent awarding of loadout badges

## v5.48.2 - 2023-02-21

### Changed

- Implemented new mechanism to avoid dealing duplicate cards and integrated into test deals to ensure it operates correctly

## v5.48.1 - 2022-11-29

### Fixed

- Some cards being offered with incorrect frequency

## v5.48.0 - 2022-11-26

### Changed

- Intelligence Fabrication Tech applies to mobile scouts, radar, and mine vision
- Nomad Commander treats the Laser Defense Tower and Umbrella as a small structures

### Fixed

- AI spawn preference not being set correctly when more than six commanders were present for a single army
- Improved Intelligence Tech and Complete Energy Tech not being applied to Teleporters despite the tooltip saying they were

## v5.47.1 - 2022-09-20

### Changed

- Removed Queller AI files from the mod, the copy that ships with PA is now used

### Fixed

- New wars failing to start if Bronze, Silver, or Gold difficulty was chosen

## v5.47.0 - 2022-09-19

### Changed

- Updated AI, code, and cards for changes in PA 116242
- Removed mandatory AI personality tags from UI
- TITANS and Penchant AI only build AA in Unit Cannon if air units exist within the system

## v5.46.0 - 2022-08-16

### Changed

- Planetary Radar no longer triggers alerts
- AI Tech additions to the threat level better handle multiple commanders
- Tech mirroring has a larger threat bonus
- Adjusted how allies are factored into the threat value

### Fixed

- GWO Panel not displaying army information for vanilla GW saves
- Large threats using scientific notation

## v5.45.4 - 2022-08-12

### Fixed

- Cleaner implementation of the previous fix

## v5.45.3 - 2022-08-12

### Fixed

- Tech modifications to the AI's behaviour not being loaded

## v5.45.2 - 2022-08-11

### Fixed

- Base game error where modifiers from Tech cards were not applied to spawned units (such as Dox from a Lob)
- Base game error where spawned units were not treated as the same type for the purpose of selection as built copies of the unit

## v5.45.1 - 2022-08-07

### Fixed

- Modifiers from Tech cards not being applied

## v5.45.0 - 2022-08-06

### Changed

- Updated Penchant AI to v2.4.0

### Fixed

- Cluster trying to build things it couldn't if it wasn't the primary faction in the system

## v5.44.0 - 2022-08-01

### Changed

- Available Technology renamed to Available Tech to be consistent with Galactic War terminology
- Allies are identified by ALLY appearing next to the faction name

### Fixed

- Revenant Omegas not receiving buffs to all their ammos
- Revenant Unit Cannons not receiving the build speed buff
- Foundation air factories not receiving the build speed buff
- Cluster not receiving build speed buffs on all factories

## v5.43.0 - 2022-07-31

### Changed

- Armies with multiple commanders are more likely to spawn on multiple worlds if possible
- Upgrade Techs
  - Advanced Fabrication Aircraft
  - Advanced Fabrication Bot
  - Stryker

### Fixed

- War failing to start if the number of factions needed to be reduced to fit the number of available stars
- Minions of the primary faction AI spawning as copies of the primary AI instead of themselves
- Hummingbird Upgrade Tech not adding the appropriate unit type tag

## v5.42.0 - 2022-07-23

### Changed

- Tourist Commander no longer has access to the Jig
- Revert Spinner upgrade to a rate-of-fire buff
- AI Bugfixes and Enhancements updated to v2.11.0

### Fixed

- Queller AI faction personalities not always being correctly set

## v5.41.1 - 2022-07-20

### Fixed

- Minions being incorrectly inherited when a system is taken over

## v5.41.0 - 2022-07-20

### Added

- Bugs lore to the opening systems
- When a faction is defeated any systems they owned with other factions present will be taken over by one of those factions

### Changed

- Improved distinctiveness of Cluster colours

### Fixed

- Efficiency Tech tooltip listing storage structures twice
- Systems from a faction whose boss you have defeated offering you tech you already have
- AI colours not being removed on defeat from systems with an ally or additional factions present
- Super Weapon Fabrication Tech being offered before you have access to advanced tech

## v5.40.0 - 2022-07-17

### Changed

- Orbital Launcher Upgrade Tech grants access to the Jig

### Fixed

- Factory upgrade techs' tooltip's unit list
- Vehicle Factory Upgrade Tech unlocking the wrong units

## v5.39.8 - 2022-07-17

### Fixed

- Enemies failing to spawn if the player had more commanders than the faction had unique colours

## v5.39.7 - 2022-07-16

### Fixed

- Allies appearing if you're playing as Space Excavation Commander
- Basic Factory upgrades not unlocking structures for the advanced fabricator

## v5.39.6 - 2022-07-15

### Fixed

- Cluster Boss having too many minions

## v5.39.5 - 2022-07-15

### Fixed

- Cards which grant access to advanced units correctly show all the advanced units that are unlocked
- Advanced Defense Technology being offered when the player doesn't have access to T2
- Catalyst Upgrade Technology not allowing for all routes to access the Catalyst

## v5.39.4 - 2022-07-14

### Fixed

- Paratrooper Commander being unable to build the Manhattan in the Unit Cannon

## v5.39.3 - 2022-07-12

### Changed

- Update Queller AI to v5.23.1

### Fixed

- Disabled units being present in the player's inventory if multiple cards added them

## v5.39.2 - 2022-07-07

### Fixed

- Queller AI attempting to build Colonels as Cluster

## v5.39.1 - 2022-07-06

### Changed

- Updated Penchant AI to v2.1.1

### Fixed

- Cluster systems having more than one Worker army
- Cluster AIs attempting to build Angels and Colonels

## v5.39.0 - 2022-07-04

### Changed

- Reduced bounty values to one decimal place at all levels so the UI will never lie about your eco bonus
- Bolding of inner rings indicating an ally or FFA

### Fixed

- Duplicate inner ring bitmaps being created
- Mouse hover sometimes on the wrong system after a planet with an ally or FFA is displayed
- Tech not being deletable if GWO was applied to a non-GWO save
- Expanded tech not being dealt if GWO was applied to a non-GWO save
- Tech deals breaking if GWO was applied to a non-GWO save

## v5.38.0 - 2022-07-03

### Added

- The inner ring of a system indicates whether any other factions are present

### Changed

- Threat Level is now numerical
- Removed individual army threat assessments
- Factor system ally into threat assessment
- AI Tech is approximated into the system threat rating
- Multiple commanders being in an army is factored into the system threat rating

### Fixed

- Table rows and data not aligning

## v5.37.1 - 2022-07-02

### Fixed

- Deals sometimes containing duplicate cards

## v5.37.0 - 2022-07-01

### Added

- Systems will sometimes feature an allied commander

### Fixed

- Personality tags not being correctly restored if the last war used Custom difficulty
- The Guardians' commander colour

## v5.36.2 - 2022-06-24

### Fixed

- AI not building fabbers from bot and vehicle factories if the player had the Bot or Vehicle Factory Upgrade Tech

## v5.36.1 - 2022-06-23

### Fixed

- Potential for card deals to break

## v5.36.0 - 2022-06-22

### Added

- Setting to choose between the basic tech deck and the expanded GWO deck
- New and improved interface for customising AI difficulty settings
- System complexity now decoupled from difficulty and selectable as the war option Simple Systems
- Your previous war settings are remembered

### Changed

- Diamond and Uber have less additional commanders
- Beginner never receives AI tech
- Beginner grows its eco slower
- Casual through Platinum start gaining AI tech slightly later
- Cluster is disabled if TITANS is not enabled
- Commander Upgrade Tech improved
- General Commander starts with the Skitter

## v5.35.0 - 2022-06-15

### Added

- Loadout badges for completing a war in hardcore mode

### Changed

- Queller AI updated to v5.23.0
- Updated Queller AI personality for Revenants
- Removed orbital delay from all Queller AIs

## v5.34.0 - 2022-06-11

### Changed

- Enemy Queller AIs use different behaviours for each faction
- Queller AI uses some of its FFA behaviour for FFAs
- Queller AI updated to v5.22.0

### Fixed

- Don't deal Sub Commander Fabber Tech if the AI is Queller

## v5.33.0 - 2022-06-10

### Changed

- Spinner Upgrade Tech changes targeting instead of rate of fire

### Fixed

- Skitter weapon not receiving correct stats or buffs
- Firefly weapon not receiving correct stats or buffs

## v5.32.0 - 2022-06-09

### Changed

- Queller AI updated to v5.21.0

## v5.31.0 - 2022-06-05

### Changed

- Intelligence Fabrication Tech now applies to Teleporters
- Queller no longer modifies its teching time in accordance with the econ rate modifier
- Meta penchant reflects changes to meta
- Updated faction tooltip to reflect Cluster being unable to build Angels and Colonels
- Queller AI updated to v5.20.0

### Fixed

- Base game error where Intelligence Fabrication Tech didn't reduce its chance of being dealt in larger galaxies
- Intelligence Fabrication Tech tooltip displaying the wrong units (thanks to Lula Mae for the report)

## v5.30.0 - 2022-06-01

### Changed

- Beginner loadout victory icon

### Fixed

- Paratrooper loadout missing units from Unit Cannon after player gained tech (with thanks to Zarc for the report)
- AI missing some units that Paratrooper makes available in the Unit Cannon

## v5.29.1 - 2022-05-07

### Fixed

- CEO Commander not being able to build Colonels

## v5.29.0 - 2022-05-02

### Added

- Beginner difficulty below Casual

### Changed

- Sub Commander Tactics Tech improves non-Queller subcommander eco wastage handling
- Reduced the number of fabbers each difficulty may use when TITANS or Penchant AI is in use
- Platinum gains slightly less eco as you get deeper into the galaxy
- Queller updated to version 5.20-beta
- Queller Sub Commanders use the Q-Silver brain instead of Q-Gold
- Sub Commander Tactics Tech upgrades Queller Sub Commanders from Q-Silver to Q-Gold

### Fixed

- Jig still being counted as a storage unit for the purpose of tooltips
- Queller AI being selectable if you weren't running TITANS

## v5.28.0 - 2022-04-16

### Added

- The system intelligence panel displays a card you are guaranteed to get offered if you conquer the system
- Zoom level fix on war commencement from Bigger Galactic War

### Changed

- Increased chance of bounty mode for Bronze difficulty and higher
- Increased chance of land anywhere for all difficulties
- Buffed the following cards:
  - Barracuda Upgrade Tech
  - Catalyst Upgrade Tech
  - Firefly Upgrade Tech
  - Halley Upgrade Tech
  - Helios Upgrade Tech
  - Kraken Upgrade Tech
  - Nuclear Missile Launcher Upgrade Tech
  - Skitter Upgrade Tech
  - Spark Upgrade Tech
  - Unit Cannon Upgrade Tech
- Changed the following cards:
  - Jig Upgrade Tech
  - Narwhal Upgrade Tech
  - Omega Upgrade Tech
  - Squall Upgrade Tech
- Modified the implementation of Bluehawk Upgrade Tech to allow for independent targeting
- Nerfed Atlas Upgrade Tech
- All loadouts start with the ARKYD
- Upgrades which require another unit now add that unit to your inventory
- Allow Nomad loadout units to be pushed
- AIs won't build land titans due to pathing issues
- Commanders assigned colour by faction in order of spawn to improve visual clarity
- Defense Fabrication Tech doesn't reduce the cost of the anti-nuke missiles

### Fixed

- Errors in tech card tooltips
- Workers always receive at least one extra commander if a system should have minions
- Removed references to an unused Helios weapon
- Hotfix for old versions being unnecessarily applied on the start of a new war
- Rapid Deployment Commander not changing the behaviour of the Advanced Naval Fabricator
- Stinger Upgrade Tech
- Slammer torpedo is buffed by bot buffs not structure buffs
- Defense Tech Commander not reducing cost of Umbrellas
- Omega Upgrade Tech being tied to ownership of irrelevant units
- Improved Energy Weapons never being dealt

## v5.27.0 - 2021-12-23

### Changed

- Galactic War setup is much more responsive as the galaxy is now only generated once you click "Go To War" and not every time you change a setting
- Buffed Catalyst Upgrade Tech
- Removed Tougher Commanders option from setup as this is now integrated into the AI buffs system

### Fixed

- Selection icon not being removed from the system the player started at
- Structure Armor Tech not including the Halley in its tooltip
- Orbital Engine Tech tooltip including structures
- Bot Combat Tech health and speed bonuses not being applied to the Gil-E
- Complete Bot Tech tooltip not listing the Stinger or Gil-E
- Complete Orbital Tech tooltip not listing the ARKYD
- Stinger Upgrade tooltip
- Tooltips for Vehicle Factory and Advanced Vehicle Factory being reversed

## v5.26.1 - 2021-12-08

### Fixed

- Foundation AI buffs treating naval factories as mobile units

## v5.26.0 - 2021-12-05

### Added

- Icons for upgrade cards to differentiate them from other cards

## v5.25.0 - 2021-11-21

### Added

- New tech cards:
  - Sub Commander Duplication Tech
  - Sub Commander Fabber Tech
  - Sub Commander Tactics Tech

### Fixed

- Inventory tooltips clashing with system tooltips when four techs were displayed

## v5.24.2 - 2021-11-19

### Fixed

- Selecting a loadout added by GWO prevents you from starting a new war

## v5.24.1 - 2021-11-15

### Fixed

- Explore causing a lock-up on wars from before v4.13.0
- Further clean-up of errors being generated by old saves

## v5.24.0 - 2021-11-14

### Change

- Sub Commanders now have the full penchant effect applied to them

### Fixed

- More graceful handling of really old save games

## v5.23.0 - 2021-11-13

### Change

- Sub Commanders will have a personality penchant when the Penchant AI is in use

### Fixed

- A system's primary faction Penchant AI sometimes behaving according to a different penchant than intelligence shows

## v5.22.1 - 2021-10-01

### Fixed

- Commanders will always open with their favourite factory type due to flaws uncovered in the percent_open implementation

## v5.22.0 - 2021-09-18

### Change

- Paratrooper Commander halves the cost of its starting factories
- Paratrooper Commander adds unlocked units to the Unit Cannon
- Paratrooper Commander Sub Commanders give higher priority to Unit Cannons

### Fixed

- Paratrooper Commander Sub Commanders not building Unit Cannons with their commanders

## v5.21.1 - 2021-08-27

### Fixed

- Scans failing to complete due to Quitch being a pillock

## v5.21.0 - 2021-08-27

### Change

- Improved compatibility of cards which modify buildable_types
- Paratrooper Commander starts with all units buildable by the Unit Cannon unlocked and upgradable

### Fixed

- Dox upgrades correctly offered to Paratrooper and Artillery Commanders

## v5.20.1 - 2021-08-25

### Fixed

- Spelling

## v5.20.0 - 2021-08-25

### Change

- Inferno Upgrade Tech has been changed due to passive self-healing being broken
- Vanguard Upgrade Tech is now an improved version of the Inferno Upgrade Tech
- CEO Commander has been completely overhauled to better differentiate it from the Storage Commander

## v5.19.0 - 2021-08-19

### Change

- Space Excavation Commander's Jigs no longer extend their arms, so as to avoid visual clutter at the ground layer
- Defense Tech Commander no longer starts with the bot factory
- Defense Tech Commander modifiers are now applied to Catapults, Umbrellas, and Anchors for the purpose of consistency

### Fixed

- Buff Commander applying speed bonuses to the Lob
- Swarm Commander applying speed bonuses to the Lob

## v5.18.1 - 2021-08-15

### Change

- Updated file shadows

### Fixed

- Reduction to the maximum amount of allowed water/lava on a planet to avoid edge-case lava planets
- Angel shooting orbital after being upgraded
- Newly introduced incompatibility with Shared Systems for Galactic War

## v5.18.0 - 2021-08-09

### Change

- Air Commander is unlocked by default
- Bot Commander is unlocked by default
- Orbital Commander is unlocked by default

### Fixed

- Game hanging when scanning a treasure planet and all loadouts are already unlocked
- Angel Upgrade not working

## v5.17.1 - 2021-08-08

### Fixed

- Slammer Upgrade Tech not being applied
- Swarm Commander correctly recognised by bot techs

## v5.17.0 - 2021-08-06

### Change

- Factions at Casual difficulty never have more than one commander in a system
- Iron through Gold introduce additional commanders later
- Platinum increases its commander numbers slightly slower
- The primary system faction (excluding bosses) does not gain both an eco-boost and an additional commander at the same time
- Slightly higher chance of an FFA
- Higher chance of land anywhere being enabled
- Reduced the number of boss commanders for Iron through Diamond
- Penchant AI uses the Stitch to build mines
- Penchant Heavy no longer builds Stitches
- All Penchants build Skitters again so as to have mine vision

## v5.16.0 - 2021-08-02

### Change

- Sub Commanders with basic factory upgrades will build advanced fabbers when they can afford them

## v5.15.0 - 2021-07-30

### Change

- Galaxy setup won't make planets larger than 800 radius

### Fixed

- Rapid Deployment Sub Commanders not building Hermes on single planet systems
- Rapid Deployment Sub Commanders not building their initial Orbital Fabber
- Rapid Deployment Sub Commanders never teching to advanced tech
- Rapid Deployment Sub Commanders taking too long to go orbital

## v5.14.3 - 2021-07-29

### Change

- Better description for the Storage Commander

### Fixed

- Sub Commanders building too many factories when using Rapid Deployment Commander loadout
- Basic factory upgrades being dealt to Rapid Deployment Commander

## v5.14.2 - 2021-07-25

### Fixed

- Rapid Deployment Commander not being able to build Kestrels
- Rapid Deployment Commander building some orbital units on the ground

## v5.14.1 - 2021-07-25

### Change

- Squall Upgrade Tech uses an air picture

### Fixed

- Rapid Deployment Commander no longer has immediate access to T2 orbital
- Rapid Deployment Commander not being able to build subs

## v5.14.0 - 2021-07-19

### Change

- The Guardians won't tell you their Penchant personality
- AI has added logic for handling the Phoenix upgrade
- Tailor Queller's handling of the Leveler upgrade

### Fixed

- Phoenixes not damaging structures following upgrade
- Closed a couple of gaps in the AI's air logic

## v5.13.2 - 2021-07-15

### Fixed

- Rapid Deployment Sub Commanders not building Stingers
- Sub Commanders not utilising player tech fully if the Penchant AI was in use

## v5.13.1 - 2021-07-15

### Fixed

- AI tooltip not marked for translation.

## v5.13.0 - 2021-07-15

### Added

- New AI called Penchant
  - Uses the Titans AI as a base
  - Each enemy has a favoured style of play which is reflected in their unit choices
  - This information is added to the enemy's personality in the intelligence panel
  - Sub Commanders are unaffected

### Change

- Increased the amount of freedom procedural maps have in using water and lava
- Increased the range of metal density and clusters used by procedural generation
- AI selection moved to a drop-down
- Removed code now present in the base game

### Fixed

- Rerolls being offered for loadouts
- Assault Commander loadout missing the Stinger
- Titans AI not building the Stinger from the Unit Cannon
- Setup column being too tall for the screen causing the entire page to scroll instead of just the column (burntcustard)
- Queller Sub Commanders not scouting on small planets when only vehicles were available
- Titans AI not building torpedo launchers
- AI uses Stitches again
- Upgraded Umbrellas shooting the ground on small planets

## v5.12.0 - 2021-07-04

### Change

- AI Tech
  - Damage increased includes Commander Ammunition Tech
  - Health increased includes Commander Armor Tech
  - Speed increased includes Commander Engine Tech
  - Builds faster includes Improved Commander Build Arms
  - Enhanced combat units includes Commander Combat Tech
  - Enhanced commanders no longer dealt
  - Revenant tech bonuses applied to Catalysts
- Legonis Machina and Synchronous put more emphasis on their preferred unit type
- Uber, Platinum, and Gold personalities now adhere to the build preferences of the faction

### Fixed

- AI commander torpedo and AA ammo not being included in commander damage buffs
- AI Tech speed increases not being applied to air units
- Cluster boss commander not receiving combat tech damage bonuses

## v5.11.0 - 2021-07-03

### Change

- Buffed the following upgrade techs:
  - Omega

### Fixed

- Orbital Fabrication Bot upgrade not dealt if you're using the Orbital Commander loadout

## v5.10.3 - 2021-07-02

### Fixed

- Galactic Map code not working

## v5.10.2 - 2021-07-02

### Change

- Remove cards fixed by 115863

### Fixed

- Change to code to hopefully resolve any remaining issues with the navigation buttons on the galaxy map
- Complete Orbital Tech being offered to Orbital, Hoarder, and Space Excavation Commanders

## v5.10.1 - 2021-06-29

### Fixed

- Corrected name and description of Pelter Upgrade Tech

## v5.10.0 - 2021-06-28

### Change

- AI Tech "Combat tech" now listed as "Combat units enhanced"
- Stinger now included by default in all tech and loadouts providing basic bot units

### Fixed

- Buff Commander and Swarm Commander not modifying the Stinger's damage
- Removed Stinger files and modifications now included in the base game

## v5.9.0 - 2021-06-27

### Added

- Combat tech is now an AI Tech, increasing health, speed, and damage

### Change

- All difficulty levels below Uber have AI Tech appear earlier in the galaxy
- Removed mine vision from AI's Commander Combat Tech
- Rebalanced AI Tech:
  - Legonis Machina only buffs tank units and factories, not bots
  - Synchronous buffs bot units and factories, not structures
  - Cluster buffs structures, not basic units

### Fixed

- Rerolls being offered for new loadouts
- AI speed tech being applied to structures
- ARKYD and Advanced Radar Satellite being swapped in tooltips
- Tougher Commanders not being applied to the Cluster boss

## v5.8.0 - 2021-06-23

### Change

- Updated Queller AI to v5.15.0

## v5.7.1 - 2021-06-22

### Fixed

- Nomad Commander no longer prevents nuke launchers and anti-nuke launchers from building missiles

## v5.7.0 - 2021-06-22

### Change

- AI builds Kaiju when alone and the player has the Kaiju upgrade
- AI won't build Colonels or Mends from the basic Bot Factory when using the Bot Factory upgrade
- AI won't use basic fabbers to build advanced economy even when it has upgrades that allow it to

### Fixed

- Errors and inconsistencies in base game tech cards
  - Advanced Defense Technology
    - Correctly adds the Advanced Torpedo Launcher to the player's unit list
- Hoarder Commander not being offered upgrades for techs it started with access to
- Hoarder Commander being offered tech cards for things it already had
- Minor clash in AI modifications between the Vehicle Factory upgrade and the Leveler upgrade
- Queller AI support for Single Laser Defense Tower upgrade
- Planetary Radar Upgrade Tech being offered before you have the Planetary Radar
- Radar upgrade correctly recognises that Defense Tech Commander no longer starts with Radar
- Queller Guardians won't build T1 units from T2 factories when encountering T1 factory upgrade tech
- Typo in Catapult upgrade description
- Queller enemies from wars prior to v5.6.0 doing nothing after spawning

## v5.6.0 - 2021-06-20

### Added

- Sub Commanders and The Guardians now support every tech and loadout the AI engine is able to

### Change

- Chance of being dealt Bot Anti-Air Tech is higher if you don't have other forms of mobile anti-air
- Updated AI Bugfixes and Enhancements to v2.7.0
- Defense Tech Commander no longer gives Radar to the commander
- Titans AI only builds anti-air when the enemy has air
- Titans AI will build the Hermes Space Probe on single planet systems
- Vehicle Factory Upgrade Tech uses a picture of vehicle factory

### Fixed

- Sub Commanders incorrectly being dealt if you used the Space Excavation Commander
- Orbital Fabrication Bot Upgrade Tech being dealt if you used the Space Excavation Commander
- Queller AI handling of Cluster Security
- Assault Commander allowing you to regain the units it removes
- Queller Sub Commanders for wars started prior to v5.3.0

## v5.5.3 - 2021-06-08

### Fixed

- Bug in tooltips preventing you moving to systems with a particular configuration

## v5.5.2 - 2021-06-08

### Fixed

- Issues with UI elements not correctly updating or displaying at all

## v5.5.1 - 2021-06-07

### Fixed

- Tooltips for planets with a water height but no water depth
- Leviathan Upgrade Tech not applying its changes

## v5.5.0 - 2021-06-04

### Change

- Bosses more closely aligned to the faction personality

## v5.4.1 - 2021-06-03

### Fixed

- Firefly Upgrade Tech not applying one of its effects
- Solar Array Upgrade Tech tied to a valid sound effect
- Solar Array Upgrade Tech causing the game to hang when entering battle against The Guardians

## v5.4.0 - 2021-06-02

### Change

- Inquisitor Nemicus focuses on naval and air forces
- Foundation's home system has been redesigned to increase the water presence
- The Cluster's home system's third planet is now a starting planet
- Increased the number of spawns in the Cluster home system

### Fixed

- Jig Upgrade Tech still being disabled
- Some bosses using suboptimal eco handling settings

## v5.3.2 - 2021-06-01

### Fixed

- General Commander data bank reduction not being applied

## v5.3.1 - 2021-06-01

### Fixed

- Queller AI not doing anything after spawning
- Removed unused files from Queller AI to reduce mod size

## v5.3.0 - 2021-05-30

### Added

- New "wipe" op that cards can be used to remove text from a string

### Change

- Buffed the following upgrade techs:
  - Commander
  - Energy Storage
  - Firefly
  - Metal Storage
  - Skitter
  - Spinner
  - Stryker
- When Queller AI is enabled Sub Commanders use the Q-Gold brain rather than Q-Uber
- Overhauled the threat ratings in the intelligence panel to smooth their progression
- Updated AI Bugfixes and Enhancements to v2.6.0
- Updated Queller AI to v5.14.0

### Fixed

- Pelican Upgrade Tech compatible with the Nomad Commander
- Possible fix for issues where JUMP and FIGHT would not appear

## v5.2.5 - 2021-05-29

### Change

- Orca Upgrade Tech only applies to the destroyer's surface weapon
- Kraken Upgrade Tech only applies to the advanced submarine's surface weapon

### Fixed

- Advanced Energy Plant Upgrade Tech description
- Ares Upgrade Tech not utilising its full range
- Jig Upgrade Tech not doing what it said it did
- Hoarder Commander wiping out its own inventory when returning to the galaxy map

## v5.2.4 - 2021-05-28

### Fixed

- Corrected tooltip for Firefly upgrade

## v5.2.3 - 2021-05-28

### Fixed

- Corrected tooltips for and about Planetary Radar

### Known Issues

- Queller AI from older version saves will no longer work

## v5.2.2 - 2021-05-25

### Fixed

- Removed attack command from Nomad Commander units that don't have an offensive weapon

## v5.2.1 - 2021-05-24

### Fixed

- Advanced Fabrication Bot Upgrade Tech having too high a chance of being drawn

## v5.2.0 - 2021-05-24

### Added

- Player army information to GWO panel

### Changed

- Reduced starting eco levels for Casual through Gold
- Improved how the GWO panel displays war options

### Fixed

- Rapid Commander not including the Colonel in its modifications
- Some Titans AI personalities sometimes not building a factory in low eco situations on specific map configurations
- Nomad Commander physics issues - this may have been a cause of crashes
- Nomad Commander unit transporting not functioning for all the units it was supposed to
- Mine Upgrade being offered before you had access to mines
- Rapid Commander orbital factories and fabber not having access to the correct set of units

## v5.1.0 - 2021-05-22

### Added

- New tech cards:
  - Planetary Radar
  - Planetary Radar Upgrade
- Titans AI support for:
  - Planetary Radar
  - Stinger
- Ability to reroll the tech offered to you

### Changed

- Backpacker Commander starts with more units
- Buffed the following unit upgrades:
  - Advanced Torpedo Launcher
  - Kraken
  - Orbital Fabrication Bot
  - Orca
  - Phoenix
  - Solar Array
  - Stinger
  - Teleporter
- Nerfed the following unit upgrades:
  - Bumblebee
- Disabled building of the Stitch by the AI due to failure to treat it as a combat unit in Galactic War

## v5.0.0 - 2021-05-19

### Added

- New loadouts:
  - Backpacker Commander
  - Hoarder Commander
- Integrated the following AI enhancements with thanks to PA Inc for their guidance:
  - [AI Bugfixes and Enhancements](https://forums.planetaryannihilation.com/threads/server-ai-bugfixes-and-enhancements.73444/) v2.5.0
  - [Queller AI](https://forums.planetaryannihilation.com/threads/server-queller-ai.65795/) v5.13.0

### Changed

- System Scaling option isn't shown at setup if Shared Systems for Galactic War is in use
- Reduced the number of Workers per Cluster system
- Improved granularity of system threat level at all difficulties
- The following loadouts use multipliers rather than fixed values to account for balance changes to the game:
  - Planetary Excavation Commander
  - Space Excavation Commander
- Space Excavation Commander can no longer build the Solar Array
- Added percentage information to many loadout descriptions where it was previously missing

### Fixed

- Complete Orbital Tech being offered when you were using the Space Excavation loadout

## v4.23.0 - 2021-05-14

### Changed

- Buffed the following unit upgrades:
  - Inferno
- Gold difficulty AI is slightly less effective at using its resources
- All difficulties below Uber introduce additional commanders later than previously
- Silver through Diamond introduce AI buffs later than previously

### Fixed

- Reduced aliasing on Diamond rank icon

## v4.22.1 - 2021-05-12

### Changed

- Updated Diamond rank icon

### Fixed

- Disabled some debugging that had been left active
- Galata upgrade not causing damage to its targets

## v4.22.0 - 2021-05-11

### Added

- Restored Tougher Commander option for new wars especially for Dreadnought and his big puppy dog eyes.
- Loadouts change their icon to show the highest difficulty war you've won with them. This is not retrospective. Thanks to Tristan for providing icons to fill in the gaps in the PA ladder system.

### Changed

- Commander AI buff has had Improved Commander Build Arms added to it
- AI buff for commanders renamed to distinguish it from Tougher Commanders
- Tougher Commanders now only applies the Commander Armor Tech

### Fixed

- Tougher Commanders not being applied in older saves
- Tougher Commanders only being applied to the primary AI faction in a system
- Galata and Flak upgrade cards not correctly displaying affected units in their tooltip

## v4.21.1 - 2021-05-10

### Fixed

- Skitter upgrade not correctly applying all its buffs
- Skitter upgrade preventing battles from starting if you also had T1 air

## v4.21.0 - 2021-05-10

### Added

- 38 unit upgrade cards, every unit now has an associated upgrade for a total of 109
- Your system lore preference is now saved between wars

### Changed

- Simplified upgrade tech checks to improve future compatibility
- Buffed the following unit upgrades:
  - Advanced Radar
  - Angel
  - Ant
  - Astraeus
  - Firefly
  - Laser Defense Tower
  - Leviathan
  - Manhattan
  - Phoenix
  - Radar
  - Skitter
  - Slammer
  - Stingray
  - SXX-1304 Laser Platform
- Nerfed the following unit upgrades:
  - Grenadier
- Removed Tougher Commanders option from war setup
- Tougher Commanders added as an AI buff
- Foundation invest more heavily into their navy where possible
- Tougher Commanders gives enemy commanders mine vision
- Luddites no longer tech late but instead maintain a high ratio of T1 to T2 factories
- Rush is no longer bot focused
- Economist builds less defences
- Increased naval usage by Uber, Platinum, and Gold
- AI buffs appear one system earlier at Silver and above
- AI buffs appear one system later at Bronze and below
- Sub-commanders produce less fabbers

### Fixed

- Fabrication Bot, Stitch, and Mend being misidentified in the What Units? tooltip
- Chance of receiving some naval techs being too high
- Cluster Worker Rush using the wrong number of fabbers

## v4.20.2 - 2021-05-04

### Fixed

- Lore overrides system descriptions when using Shared Systems for Galactic War

## v4.20.1 - 2021-05-02

### Fixed

- Additional difficulty options not being translated

## v4.20.0 - 2021-05-01

### Added

- Ability to disable system scaling and have all system sizes used at all distances

## v4.19.1 - 2021-05-01

### Fixed

- Grammatical errors in the lore

## v4.19.0 - 2021-05-01

### Added

- Lore from the original pre-release Galactic War
- Option to disable lore during Galactic War setup

## v4.18.7 - 2021-04-20

### Fixed

- Fix a timing bug that could cause difficulty values to be incorrectly set

## v4.18.6 - 2021-01-30

### Fixed

- Continue War does not return you to the galactic map if more than one enemy faction remains alive. Without the game breaking side-effects. For reals this time.

## v4.18.5 - 2021-01-30

### Fixed

- Rolled back the alternate Continue War fix as that also works locally but not via Community Mods

## v4.18.4 - 2021-01-30

### Fixed

- Continue War does not return you to the galactic map if more than one enemy faction remains alive
  - The previous fix which worked in local testing fails when loaded via Community Mods for reasons I don't understand, so a slightly clunkier fix has been implemented
- Galactic War Overhaul panel showing the wrong difficulty if you are using Shared Systems for Galactic War
- Vehicle Ammunition Tech chance being set too high

## v4.18.3 - 2021-01-30

### Fixed

- Rolled back previous fix due to working locally but not via Community Mods

## v4.18.2 - 2021-01-30

### Fixed

- Continue War does not return you to the galactic map if more than one enemy faction remains alive

## v4.18.1 - 2021-01-28

### Fixed

- Error preventing battles launching

## v4.18.0 - 2021-01-28

### Added

- Upgrade tech cards for T1 factories
- The Guardians are marked by their own icon on the map

### Changed

- Reduced chance of receiving an upgrade tech card

### Fixed

- Planet alignment with text in intelligence panel
- Guardian tech modifier not always showing on the intelligence panel

## v4.17.1 - 2021-01-16

### Fixed

- Support translation of new tooltips
- Original personalities behaving incorrectly
- Moon tooltips showing water and temperature information

## v4.17.0 - 2021-01-15

### Added

- Tooltips to planets on the intelligence panel with data about metal, radius, etc.
- Starting planet icons on intelligence panel
- Thruster icons for smashable planets on intelligence panel

## v4.16.0 - 2021-01-13

### Changed

- Revisions to faction personalities

### Fixed

- Inventory cards not displaying when clicked

## v4.15.0 - 2021-01-12

### Changed

- Reduced file shadowing
- Minor performance optimisations
- Enemy Commanders displayed by faction in the intelligence panel
- Only display active AI tech and game modifiers
- Updated AI tech and game modifier names
- Removed titles from AI Commander names
- List Guardian unique tech bonus in intelligence panel

### Fixed

- Tooltips showing on a new loadout card if you refreshed the UI
- Tutorial breakage

## v4.14.0 - 2021-01-10

### Changed

- Always offer Additional Data Bank as a fourth card when the inventory is full
- Each subcommander in your tech banks reduces the chance of finding another
- Nomad Commander loadout can no longer move metal extractors

### Fixed

- Deep Space Radar and Umbrella using wrong navigation settings under Nomad Commander loadout
- Nomad Commander buildings blocking the location they were built at even after moving elsewhere
- Structures overlapping when executing an attack move

## v4.13.2 - 2021-01-10

### Fixed

- Custom difficulty recognised by the Galactic War Overhaul information panel
- Nomad Commander's orbital structures can now move
- Nomad Commander's structures now hover
- Single Laser Defense Tower Upgrade will work correctly with the Nomad Commander loadout

## v4.13.1 - 2021-01-07

### Fixed

- Gil-E Upgrade Tech causing Gil-E to deal no damage

## v4.13.0 - 2021-01-05

### Added

- Information panel detailing the current war's settings

### Changed

- Vertical padding added to intelligence data

### Fixed

- Align table data to colon where wrapping has occurred

## v4.12.1 - 2021-01-04

### Changed

- The player's name is displayed on the player list in place of "Player"

### Fixed

- Omega Upgrade Tech card never being dealt
- Squall Upgrade Tech card never being dealt
- Typhoon Upgrade Tech card never being dealt
- Advanced Laser Defense Tower Upgrade Tech card never being dealt

## v4.12.0 - 2021-01-01

### Changed

- Spacing on intelligence tables
- Single Laser Defense Tower Upgrade Tech card has a new effect

### Fixed

- Broken tooltips on three of the new tech cards
- CSS classes

## v4.11.0 - 2020-12-24

### Added

- 65 new tech cards to discover in your wars

### Changed

- Mod now named Galactic War Overhaul

### Fixed

- Errors and inconsistencies in base game tech cards
  - Combat Commander Tech
    - Card has the same chance of appearing in a medium size galaxy as any other size
  - Orbital Combat Tech
    - Card has the same chance of appearing in a medium size galaxy as any other size
  - Economy Fabrication Tech
    - Inconsistent chance of appearing across different galaxy sizes
  - Intelligence Fabrication Tech
    - Card has the same chance of appearing in an epic or larger size galaxy as smaller sizes
  - Orbital Fabrication Tech
    - Card has the same chance of appearing in an epic or larger size galaxy as smaller sizes
  - Storage Compression Tech
    - Card has the same chance of appearing in a medium size galaxy as any other size
  - Efficiency Tech
    - Card has the same chance of appearing in a medium size galaxy as any other size
  - Bot Combat Tech
    - Correctly offered when player using the Bot Commander loadout
  - Bot Ammunition Tech
    - Correctly offered when player using the Bot Commander loadout
  - Bot Engine Tech
    - Correctly offered when player using the Bot Commander loadout
  - Bot Fabrication Tech
    - Correctly offered when player using the Bot Commander loadout
  - Bot Armor Tech
    - Correctly offered when player using the Bot Commander loadout
  - Vehicle Combat Tech
    - Correctly offered when player using the Vehicle Commander loadout
  - Vehicle Ammunition Tech
    - Correctly offered when player using the Vehicle Commander loadout
  - Vehicle Engine Tech
    - Correctly offered when player using the Vehicle Commander loadout
  - Vehicle Fabrication Tech
    - Correctly offered when player using the Vehicle Commander loadout
  - Vehicle Armor Tech
    - Correctly offered when player using the Vehicle Commander loadout
- Bot Anti-Air Tech breaking acquire buttons on new tech display or failing to be added to your inventory successfully

## v4.10.3 - 2020-11-30

### Changed

- Tourist Commander description clarifies the behaviour of Sub Commanders

### Fixed

- Storage Commander appearing as locked and unlocked after being unlocked

## v4.10.2 - 2020-11-20

### Fixed

- No longer modifies the tutorial

## 4.10.1 - 2020-11-06

### Fixed

- Spelling

## v4.10.0 - 2020-11-02

### Added

- Nomad Commander loadout
- Updated loadouts from trialq's discontinued Galactic War Loadouts mod
  - Swarm Commander loadout
  - Buff Commander loadout

### Changed

- Some Synchronous personalities now use more basic fabbers

### Fixed

- Custom loadouts showing a Which Units? tooltip

## v4.9.2 - 2020-11-01

### Changed

- Removed use of lodash aliases to future-proof for move to v4

### Fixed

- Cluster Worker Sub Commanders will build again

## v4.9.1 - 2020-09-16

### Removed

- Support for Classic due to Cluster's dependency on TITANS' units

### Fixed

- Workers not building
  - This bug will remain in wars started with v4.8.0 and v4.9.0

## v4.9.0 - 2020-09-08

### Added

- TITANS now uses the classic systems in addition to its own, making for an additional nine systems

## v4.8.0 - 2020-09-07

### Added

- New home system for Cluster courtesy of WPMarshall

### Changed

- Workers can now see as far as an Angel
- Boss systems now named for their faction only
- Boss planets use the old system names

### Fixed

- Safeguard to protect against loadouts showing a Which Units? tooltip

## v4.7.3 - 2020-09-02

### Fixed

- Some loadouts not showing on the new war screen

## v4.7.2 - 2020-08-25

### Fixed

- Hide tooltip from subcommander cards in your inventory

## v4.7.1 - 2020-08-24

### Fixed

- Stinger missing from bot card tooltips

## v4.7.0 - 2020-08-21

### Changed

- Reduced the number of commanders in the boss, guardian, and worker armies at Casual difficulty
- Reduced the chance of a FFA occurring at all difficulty levels

## v4.6.1 - 2020-08-19

### Fixed

- Large tooltips for tech cards format themselves to try and fit within the available space
- Air Ammunition Tech tooltip not listing all units
- Structure Armor Tech tooltip not listing all units
- Structure Combat Tech tooltip not listing all units
- Fixed some of my fixes:
  - Structure Armor Tech
    - Fixed
      - Anchor
  - Structure Combat Tech
    - Fixed
      - Anchor
      - Halley
      - Unit Cannon
- Additional issues in the base game cards:
  - Air Ammunition Tech
    - Fixed
      - Hummingbird ammo
  - Air Combat Tech
    - Fixed
      - Hummingbird ammo
  - Structure Armor Tech
    - Added
      - Halley

## v4.6.0 - 2020-08-19

### Added

- Faction tooltip explaining the style used by the enemy and Sub Commanders
- Complete Energy Tech card
- Tooltips on cards listing which units they affect

### Changed

- Made the FFA Chance tooltip more accurate
- Added the Stinger (Bot AA) to the following cards:
  - Bot Ammunition Tech
  - Bot Armor Tech
  - Bot Combat Tech
  - Bot Engine Tech
  - Bot Fabrication Tech

### Fixed

- All known issues and inconsistencies with the base game tech cards:
  - Air Ammunition Tech
    - Added
      - Strafer
  - Air Combat Tech
    - Added
      - Strafer ammo
  - Bot Engine Tech
    - Fixed
      - Colonel
      - Locusts
      - Spark
  - Complete Energy Tech
    - Added
      - Artemis
      - Helios
      - Icarus
      - Spark
      - Wyrm
      - Zeus
    - Removed
      - Catapult
      - Hornet
      - Stingray
      - Teleporter
      - Umbrella
  - Defense Ammunition Tech
    - Added
      - Advanced Torpedo Launcher
      - Anchor
      - Torpedo Launcher
  - Defense Fabrication Tech
    - Added
      - Anchor
  - Improved Energy Weapons
    - Added
      - Artemis
      - Helios
      - Icarus
      - Spark
      - Wyrm
      - Zeus
    - Removed
      - Catapult
      - Hornet
      - Stingray
      - Umbrella
  - Improved Fabricator Build Arms
    - Added
      - Colonel
      - Unit Cannon
    - Fixed
      - Angel
  - Intelligence Fabrication Tech
    - Added
      - Firefly
      - Hermes
      - Piranha
      - Skitter
      - Stingray
      - Vanguard
  - Naval Ammunition Tech
    - Added
      - Narwhal torpedo (classic only)
      - Squall torpedo
  - Naval Combat Tech
    - Added
      - Narwhal torpedo (classic only)
      - Squall torpedo
  - Orbital Armor Tech
    - Removed
      - Anchor
      - Jig
      - Orbital Factory
  - Orbital Combat Tech
    - Removed
      - Anchor
      - Jig
      - Orbital Factory
  - Orbital Fabrication Tech
    - Removed
      - Anchor
      - Jig
  - Structure Armor Tech
    - Added
      - Anchor
      - Unit Cannon
  - Structure Combat Tech
    - Added
      - Advanced Torpedo Launcher ammo
      - Anchor
      - Anchor ammo
      - Halley
      - Torpedo Launcher ammo
      - Unit Cannon

## v4.5.1 - 2020-08-16

- Fixed Security Turtle advanced fabber ratio

## v4.5.0 - 2020-08-15

- Turtle commanders use more fabbers
- Turtle sub commanders can use more fabbers than other sub commanders
- Uber has less commanders early on but more commanders later on
- Added buttons for changing custom difficulty field values
- Implemented minimum, maximum, and step values for custom difficulty fields
- Fixed bounty mode always using the default reward value
- Increased the size of bounty awarded above casual difficulty
- Smoothed curve across difficulties as to when they begin to receive tech buffs
- Added tooltip to galaxy size selection
- Corrected Worker being one commander short if they were the system owner
- Fixed a base game issue where multiple galaxy generations would cause an increasing number of AIs to be assigned incorrect values

## v4.4.1 - 2020-08-14

- Corrected commander count for older wars sometimes being wrong on intelligence reports

## v4.4.0 - 2020-08-13

- Allow the player to delete tech from their inventory at any time

## v4.3.0 - 2020-08-12

- Deal General Commander's minions as cards to your inventory
- Added Bot Anti-Air Tech card
- Fixed armies not always landing with multiple commanders even though intelligence said they have them
- Enabled the following tech cards:
  - Intelligence Fabrication Tech
  - Improved Intelligence Tech
  - Improved Energy Weapons

## v4.2.2 - 2020-08-07

- Fixed Cluster Worker not generating the right AI threat
- Defeating a boss in a new war will no longer sometimes defeat the treasure planet

## v4.2.1 - 2020-08-06

- Tidied up some Cluster boss descriptions

## v4.2.0 - 2020-08-05

- Planetary Intelligence now shows the number of commanders in a shared army configuration
- Threat levels now factor in the size of armies with multiple commanders
- Tried to ensure armies always have the correct number of commanders even after multiple galaxy generations
- Added a small variance to each enemy's eco
- Added a new faction called Cluster which you can fight as or against
- Added Bang Battle 3T V1 as temporary Cluster boss system with thanks to =VoW=BlackAngelLOL
- Fixed new loadouts being dealt as treasure more often than base game loadouts
- Fixed newly discovered loadouts requiring you to have an open slot in your inventory before they'd unlock
- Prevented inventory overlapping the intelligence panel
- Fixed Tougher Commanders not buffing boss commander weapons
- Corrected Kohr system name

## v4.1.0 - 2020-08-02

- Space Excavation Commander and Tactical Nuke Commander correctly file unit removal under dulls not buffs
- Added the unused base game Storage Commander loadout
- Casual through Gold scale up their commander numbers slower than before
- Fixed the General Commander failing to add cards to their inventory and being unable to start fights in new wars - thanks to EVmaker for the report
- Fixed the dealing of unlocked loadouts from the base game as treasure - thanks to EVmaker for the report

## v4.0.2 - 2020-08-1

- Prevent Rapid Deployment Commander breaking the treasure planet guardians

## v4.0.1 - 2020-08-1

- Removed the test commander loadout. That one is not for you :)

## v4.0.0 - 2020-08-01

- Fixed Bounties, Team Death, and Big Spawns sometimes being enabled even if you disabled them
- Added support for new loadouts and instructions for modders on how to make loadout mods compatible
- Added new loadouts for you to unlock in your wars
- Galactic War Unique Loadouts is not compatible with GWAIO in its current form and should be disabled. Its loadouts have been ported into this mod in accordance with its license requirements. Thanks to Nemuneko for their work.
- Changed mod priority to allow other mods to add loadouts through GWAIO
- Changed locked loadout hints
- As you go deeper into the galaxy you will now uncover larger systems
- Casual difficulty uses simpler systems

## v3.7.0 - 2020-07-26

- Faction Tech is no longer optional and is now integrated into the difficulty curve
- Shuffle Landing Zones is no longer optional
- Bosses no longer unlock loadouts
- Every war now features a treasure planet, with guardians who defend a loadout you are guaranteed not to have
- Removed Mirror Mode as an option - this is now used by treasure planets
- Fixed v1.2.0 - v2.0.4 wars losing connection to the server when starting a FFA battle

## v3.6.0 - 2020-07-20

- Added Faction Scaling (defaults to true) which adjusts the number of enemy factions in accordance with the galaxy size
- Expanded what is considered an orbital unit for the purposes of Revenants buffs when Faction Tech is active
- Corrected the Omega not having its anti-orbital weapon buffed for the Revenants
- Fixed Synchronous not receiving its nuke damage bonus with Faction Tech
- Added optional mode Mirror Mode which grants the AI the same tech buffs as the player

## v3.5.2 - 2020-07-19

- Fixed the fix for the Sub Commander card

## v3.5.1 - 2020-07-19

- Fixed Sub Commanders not being dealt if you didn't meet their requirements at the start of the war
- Fixed a typo in the Bounty Value tooltip

## v3.5.0 - 2020-07-18

- Ammunition Tech has been expanded to include reduced firing costs (or time in the case of the Ragnarok)

## v3.4.0 - 2020-07-18

- Legonis Machina receive buffs to the Unit Cannon with Faction Tech
- Added the faction tech buff type Build which improves fabber and factory speed and efficiency
- Fixed an error from v3.3.3 which prevented damage and speed buffs being applied in full - a new war is required for this fix

## v3.3.4 - 2020-07-16

- Corrected error with faction tech buffs being incorrectly applied for TITANS units when multiple factions were present in a system
- Fixed bosses in wars started between v1.0 and v2.2.0 not spawning multiple commanders

## v3.3.3 - 2020-07-16

- Cleaned up the code underpinning the mod
- Fixed save button for custom difficulty sometimes needing to be pressed twice
- Faction Tech now disabled by default

## v3.3.2 - 2020-07-14

- Fixed the new war UI not loading

## v3.3.1 - 2020-07-14

- Corrected an error in Planetary Intelligence that could delay the display of the jump button
- Cleaned up code for inserting HTML into gw_start

## v3.3.0 - 2020-07-13

- Added new option "Faction Tech" which applies random tech card bonuses to the AI

## v3.2.1 - 2020-07-12

- Corrected minions and additional factions being assigned the Tutorial Commander if Tougher Commanders was enabled

## v3.2.0 - 2020-07-11

Due to a bad merge the changes of v3.1.1 were not actually applied.

- Fixed AI not using starting location evaluation function
- Added starting location evaluation function to GW-Custom
- Replaced shadowing of gw_play.js with injection of code into the gw_play scene - thanks to wondible for his ever-invaluable aid
- Removed TITANS ownership requirement from Tougher Commanders as it no longer requires use of the TITANS Tutorial Commander
- Reduced health of Tougher Commanders from 1,000,000 to 25,000 to match Commander Armor Tech
- Removed build and storage bonuses from Tougher Commanders
- Tougher Commanders now applies Commander Combat Tech to all enemy commanders on a boss world

## v3.1.1 - 2020-07-10

- Reduced health of Tougher Commanders from 1,000,000 to 50,000
- Removed build and storage bonuses from Tougher Commanders

## v3.1.0 - 2020-07-09

- Added support for the new AI starting location evaluation function

## v3.0.0 - 2020-07-09

- Thanks to PA Inc for updating the server scripts to support all game modes in Galactic War
- Implemented support for:
  - bounty mode (bounties)
  - land anywhere (big spawns)
  - sudden death mode (team death)
- Replaced my shuffle solution with the new native spawn shuffling solution
  - Wars pre-v3 will not shuffle spawns
- Made landing zone shuffling optional
- Fixed gas giants being included in the planetary intelligence surface area count
- Updated difficulty tooltip recommendations
- Show the system's name in place of the primary AI's name
- Systems installed via Shared Systems for Galactic War will now show their description on the galaxy map
- Added new option "Tougher Commanders" for those who want the enemy to be harder to kill (TITANS only)
- Fixed bosses not spawning multiple commanders

## v2.3.3 - 2020-07-04

- Add support for Default personality tag to GW-CUSTOM
- Improved difficulty tooltips

## v2.3.2 - 2020-06-26

- Fix subcommander personalities not being translated

## v2.3.1 - 2020-06-26

- Add default personality tag to all AIs as a future-proofing measure

## v2.3.0 - 2020-06-25

- Updated difficulty descriptions
- Less fabbers used by both enemies and allies
- Reduced starting eco of Iron and Bronze
- Iron scales up its commander numbers slower
- Set Casual as the default difficulty
- Ensured mod properly setup to work with translations

## v2.2.0 - 2020-05-30

- Attempted to make Turtle slightly more viable
- Turtle has a higher focus on non-factory structures
- Swarm starts with more fabbers
- Ensure that even when alone at least a small amount of T1 is built

## v2.1.1 - 2020-05-22

- Replaced my ridiculously over-engineered randomised spawn solution with something much saner
- Randomisation is now done by army rather than by team

## v2.1.0 - 2020-05-20

- Removed personalities: Legate, Acolyte, Servant, Seeker
- Added personalities: Defender, Swarm, and Economist
- All bosses now use the Pumpkin Commander to make them clearly identifiable via their icon
- Allied and enemy commanders will sometimes change which available spawn they use on multi-planet systems
- The number of commanders in a boss army is now controlled by difficulty
- If an additional faction is present in a multi-planet system and has multiple commanders they may spawn on multiple worlds
- Team spawn assignments are randomised each time you start a battle
- Custom difficulty responds to setting changes slightly faster

## v2.0.4 - 2020-02-13

- Improved the granularity with which system threat is displayed at the upper bounds

## v2.0.3 - 2020-02-06

- Corrected grammatical errors

## v2.0.2 - 2020-01-25

- Update the mod's description
- Avoid multiple Invictus commanders within the Legonis Machina

## v2.0.1 - 2019-11-04

- Added some more lore to ensure full system coverage when Easier Start is selected
- You will no longer be offered a subcommander if you don't have a factory they can open with (air/bot/vehicle)

## v2.0 - 2019-11-03

- Clarified difficulty tooltip for custom difficulty
- Switched to a more recognisable ranking system for difficulty levels and smoothed the difficulty curve:
  - Bronze has become Iron
  - Copper has become Bronze
  - Gold grows its additional Commander count slower and starts later
  - Platinum has the additional Commander growth rate that Gold had previously
  - Platinum grows its eco slightly slower
  - Added Diamond difficulty which is identical to the old Platinum difficulty but with a higher starting eco
- Re-enabled custom difficulty as I have fixed the underlying bug
- Wait for player input to complete in a custom field before applying corrections

## v1.5.2 - 2019-11-01

- Disabled custom difficulty until I can resolve the underlying bug

## v1.5.1 - 2019-11-01

- Fixed enemies having no eco if the difficulty level wasn't changed
  - This has the side-effect of disabling enforcement of proper input into custom fields until I can fix the root cause

## v1.5.0 - 2019-10-31

- Added Copper difficulty as a stepping stone between Bronze and Silver
- Added Easier Start option which adds more neutral systems with free tech

## v1.4.1 - 2019-10-24

- Added support for the tutorial personality tag in custom difficulty mode
- Fixed some spelling errors

## v1.4.0 - 2019-10-21

- Added a custom difficulty to allow you to configure all the difficulty settings
- Updated some personality names to prevent word wrapping with new fonts
- Galaxy size no longer has any effect on the chance of an FFA occurring
- Fixed the enemy system owner sometimes spawning with multiple Commanders
- Fixed a bug in the base game causing the General Commander's Sub Commanders to sometimes have an eco modifier applied

## v1.3.0 - 2019-10-11

- Tried to improve the clarity of the difficulty tooltip for players for whom English is a second language
- The additional faction in an FFA has fewer Commanders
- Higher chance of an FFA at Casual, Bronze, Silver and Gold difficulties
- Lower chance of an FFA at Uber difficulty
- FFAs will sometimes be 4-way instead of 3-way
- Decreased the starting eco of Casual and Bronze

## v1.2.1 - 2019-10-07

- Fixed battles failing to launch if you were playing a war started with v1.1.0 or earlier and the battle was an FFA

## v1.2.0 - 2019-10-06

- Removed Bronze, Silver and Hard personalities
- Each faction has three Commanders which have adopted the playstyle of one of the other factions
- Removed boss eco bonus
- Fixed a bug which was causing some enemy Commanders to have incredibly high eco bonuses
- Bosses scale their eco bonus to match the size of the galaxy rather than their position within it
- Each boss now has three Commanders in its army instead of two
- An invading FFA enemy may bring multiple Commanders within its single army
- Chance of FFA lower at lower difficulties and higher at Uber

## v1.1.0 - 2019-10-05

- Rush spends less time at T1
- Rush is more aggressive
- Synchronous turtles prefer vehicles over bots
- Corrected number of fabbers turtles try to build when alone
- Implemented support for the new personality tags which allow configuration of different opening factories
- Platinum and Uber Commander personalities behave slightly more distinctly from other personalities across all factions
- Reduced maximum number of fabbers per army at all levels above Casual
- Adjusted Technologist fabber builds to compensate for their factory builds

## v1.0.2 - 2019-09-24

- Further correction of personality word wrapping

## v1.0.1 - 2019-09-23

- Update personality names to avoid wrapping and make them more interesting

## v1.0 - 2019-09-23

- Bronze increases its eco slightly faster over distance
- Sub Commanders will once again spawn wherever they want
- All difficulties are slower to increase the number of armies
- Minor increases to the starting eco of Gold and Platinum
- Remove delay for Bronze building from factories
- Platinum and Uber always start with at least two armies
- Reduced the eco bonus bosses receive
- All bosses use shared armies and attempt to spawn on multiple planets
- Foundation now has multiple starting planets in its boss system
- Bosses hide their personality
- Bosses scale their armies according to the size of the galaxy
- Corrected lowest threat rating being too low on the scale to ever register
- Improved accuracy of threat ratings
- Silver less effective at using higher levels of eco
- Bronze expands slower
- Added tooltip to explain the difficulty options

## v0.14.2 - 2019-09-12

- Fixed some personality names causing wrapping on the intel panel
- Renamed some personalities

## v0.14.1 - 2019-09-11

- Aggressive AIs are more aggressive
- Fixed surface area not always updating when system selection was changed

## v0.14 - 2019-09-09

- Turtle personality makes more initial fabbers at each tech level
- Integrated wondible's Section of Foreign Intelligence for galactic war
- Increased granularity of threat assessments
- Removed all enemy system descriptions to make more space for useful information
- Clearly identify additional factions in a system
- Added an overall system threat rating
- Each enemy shows their personality on the galaxy map
- Adjusted the number of fabbers each boss builds initially

## v0.13.1 - 2019-08-30

- Fixed enemies not always teching at the correct time

## v0.13 - 2019-08-27

- Sub Commanders display their personality when you find their card
- Prefixed difficulties to further differentiate them from skirmish difficulty and galaxy size
- Reduced the number of Commanders in the initial Platinum systems
- Platinum starts with a slightly higher eco

## v0.12.1 - 2019-08-17

- Fix for fights failing to start in some circumstances

## v0.12 - 2019-08-17

- Enemies account for their eco modifier when teching to T2
- Bosses and their minions now enjoy an eco-boost over surrounding systems
- Metrarch the Machinist and First Seeker Osiris try to start on a different planet to you
- The minions of Metrarch the Machinist and First Seeker Osiris try to start on the same planet as you
- Acolyte Agatho will provide greater ground cover for Inquisitor Nemicus's air
- Seeker Ankou and Seeker Barastyr now display distinct behaviour from one another
- Metrarch the Machinist and Servant Aust have personalities reflective of their new spawning behaviours
- Bronze and Silver start with a slightly lower eco
- Gold eco ramps up slightly faster
- Sub Commanders will always try to spawn on the same planet as the player
- Increased the chance of an FFA occurring at Silver and above
- Imperator Invictus is now truly legion, spawning multiple copies of itself across multiple worlds to form a single shared army
- First Seeker Osiris has a greater focus on orbital

## v0.11 - 2019-04-15

- Replaced vanilla Commander number scaling formula so that larger galaxies grow to use larger Commander counts
- Casual grows Commander count slightly slower

## v0.10.1 - 2019-04-05

- Fixed Platinum having one too many minions in each system

## v0.10 - 2019-04-03

- You will sometimes find another faction is contesting a system leading to a FFA occurring
- Added Section of Foreign Intelligence for galactic war as a dependency mod
- Improved distinctiveness of boss minion colours
- Bosses given smarter personalities

## v0.9 - 2019-04-01

- Fix minor error in a Synchronous personality
- Assigned each Commander a unique colour
- See which Sub Commanders perform well for you and drop the bad ones
- Identify which enemy Commander is the biggest threat
- Synchronous is now green to ensure enough distinct shades for all Commanders
- Ensure systems display faction colour and not Commander colour
- Many thanks to wondible for all his work on the JavaScript for this release
- Tweaked newest profiles to better match core intent and make them more distinctive across factions

## v0.8 - 2019-03-29

- Fixed Casual through Gold incorrectly loading vanilla difficulty levels
- Reduced file shadowing (JustinLove)
- Enemy Commanders now utilise individual styles
- Updated difficulty guidance based on more personality controls being assigned to individual Commanders
- Updates to Commander personalities
- Difficulty settings now fully applied to bosses
- Added four new Commanders to each faction
- Reduced the effectiveness of all Sub Commanders
- Foundation leans more heavily into naval tech when they can
- A slight increase in boss difficulty through better economy handling and faster teching
- Revenants favour land over air
- Bronze and Silver micro better
- Silver spends excess resources better
- Corrected Synchronous only ever building three T1 factories until teching
- Foundation slightly more likely to use some ground units

## v0.7 - 2019-03-15

- Mod now removes the vanilla difficulty levels to ensure it is taking full effect
- Uber updated for the increased eco modifier ceiling
- Updated shadowed files

## v0.6 - 2019-01-14

- A huge overhaul of difficulty levels
  - All difficulties now use minions as a difficulty ramp tool
  - Platinum and below introduce minions earlier in the galaxy
  - Casual has a higher base economy
  - Casual uses the same system template as all other difficulty levels
  - Bronze has a higher base economy but gains economy over distance slower than before
  - Gold moves to T2 slightly later
  - Platinum now always has at least two minions in a system
  - Platinum handles its economy better
  - Uber is now set up as an ultimate challenge difficulty without any attempt to be fair

## v0.5 - 2019-01-13

- Fixed issue with turtling subcommander personalities only building a single factory
- Skewed personalities closer to Absurd skirmish difficulty settings except where specifically Queller personality aligned
- Updated Queller subcommander personalities with latest Queller personality settings
- Updated difficulty levels to use the latest Queller economic personality settings

## v0.4 - 2018-04-17

- Remove Q prefix from difficulties in a vain attempt to clarify that this is **not** using the Queller AI brain

## v0.3.1 - 2018-03-03

- Corrected what appears to be an error in the base game where one of the Foundation bosses was using Legonis Machina personality settings

## v0.3 - 2017-05-17

- Reduced the base level of eco that Gold through Uber start with
- Increased the base level of eco that Bronze and Silver start with
- Casual's expansion is no longer crippled
- Bronze expands a little faster
- Casual builds faster from its factories
- Bronze builds a little slower from its factories

## v0.2 - 2017-03-24

- Legate Kapowaz, Acolyte Osiris, Servant Beniesk and Seeker Banditks have undergone a personality change as the previous personality did not perform as intended
- Properly tagged mod to show support for PA classic and Titans
- Forum link goes to the right thread

## v0.1 - 2017-03-16

- Assign a general personality to each faction
- Reduce the number of minions per faction to 13
- Assign a unique commander model to each minion
- Name minion after commander to allow identification
- Assign a unique personality to each subcommander
- Append five new difficulty levels to Galactic War
