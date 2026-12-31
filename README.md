# Galactic War Overhaul Readme

This mod works with Planetary Annihilation: TITANS only. It changes the following elements of Galactic War:

- Restore faction personalities:
  - Legonis Machina: tank
  - Foundation: air/naval
  - Synchronous: bot
  - Revenants: orbital
- Customise each enemy/Sub Commander:
  - Unique model
  - Unique personality
  - Unique colour
  - Fight according to their faction's preferred style
- Nine new difficulties suitable for anyone from a new player to a veteran of the game
- Reduced Sub Commander effectiveness
- Adds the possibility of multiple factions in a system and an FFA occurring
- Adds the possibility of an allied Commander joining you in a system
- Adds support for shared army enemies
- Bosses are distinctly more difficult than the surrounding systems
- Added planetary intelligence to allow you to make meaningful decisions on the galactic map
- Randomised spawn assignments so maps remain fresh on replay
- Uses all game modes:
  - Bounty mode
  - Land anywhere
  - Sudden death
  - Eradication
- The AI uses tech card buffs
- Guaranteed loadout to unlock every war, defended by The Guardians who turn your own technology against you
- 16 new loadouts
- Unlocks Galactic War's biggest planetary systems
- Adds the classic Galactic War systems in addition to the TITANS systems
- Adds a new faction
- Fixes all the errors in the tech cards
- Over 150 new tech cards
- Every feature is supported in co-op, including per-player loadouts and per-player tech
- AI players can fill the open slots of a co-op war: they fight beside you, ping the star they want next, and with per-player tech each one has its own loadout and tech
- Three AI brains, chosen per race and separately for your enemies, your allies, and co-op AI players:
  - Titans: the base game AI, which knows every race
  - Queller: a greater challenge at the cost of performance
  - Penchant: increased personality
- Play as, and against, the unit factions other mods add (see Races below)
- Optional Replicate stars with cards found nowhere else, when the Replicate AI mod is enabled (see Races below)

## Installation

You should download and install this mod via the Planetary Annihilation: TITANS in-game [Community Mods](https://steamcommunity.com/sharedfiles/filedetails/?id=1417396826). It installs and enables the mods GWO needs:

- [GW Server Mods](https://github.com/Quitch/GW-Server-Mods), which brings your server mods into Galactic War
- [AI Bugfixes and Enhancements](https://github.com/Quitch/AI-Bugfixes), which fixes the TITANS and Exiles AIs
- [Queller AI](https://github.com/Quitch/Queller-AI), the Queller brain
- [Mod Translations](https://github.com/Quitch/Mod-Translations), which shows GWO in your language
- [Mod Changelogs](https://github.com/Quitch/Mod-Changelogs), which shows what changed in each mod you have enabled

## Discussion

Join the [Planetary Annihilation official Discord](https://discord.gg/pa).

## In Action

[![Dreadnought fights Uber difficulty](https://i3.ytimg.com/vi/0S9D-8toEo4/hqdefault.jpg)](https://www.youtube.com/watch?v=0S9D-8toEo4&list=PLQJ47Ozz5Z8cVOG_LodEWRHtHcFSKBA3e)

## Difficulty

Sub Commanders are not impacted by difficulty. Difficulty is separate from the Game Options below, which can be combined with any difficulty level.

![Beginner badge](./ui/mods/com.pa.quitch.gwaioverhaul/shared/img/-1_beginner.png) **Beginner**: you've completed the tutorial and are new to the game.

![Casual badge](./ui/mods/com.pa.quitch.gwaioverhaul/shared/img/0_casual.png) **Casual**: you've some PA experience under your belt.

![Iron badge](./ui/mods/com.pa.quitch.gwaioverhaul/shared/img/1_iron.png) **Iron**: you've overcome your turtle instincts.

![Bronze badge](./ui/mods/com.pa.quitch.gwaioverhaul/shared/img/2_bronze.png) **Bronze**: you've beaten vanilla Galactic War.

![Silver badge](./ui/mods/com.pa.quitch.gwaioverhaul/shared/img/3_silver.png) **Silver**: you've beaten the skirmish AI.

![Gold badge](./ui/mods/com.pa.quitch.gwaioverhaul/shared/img/4_gold.png) **Gold**: you've beaten the Queller AI.

![Platinum badge](./ui/mods/com.pa.quitch.gwaioverhaul/shared/img/5_platinum.png) **Platinum**: one enemy Commander is no longer a worthy challenge.

![Diamond badge](./ui/mods/com.pa.quitch.gwaioverhaul/shared/img/6_diamond.png) **Diamond**: your loadouts are too powerful.

![Uber badge](./ui/mods/com.pa.quitch.gwaioverhaul/shared/img/7_uber.png) **Uber**: you're a Galactic War master ready for the ultimate challenge.

![Custom badge](./ui/mods/com.pa.quitch.gwaioverhaul/shared/img/8_custom.png) **Custom**: you want to create your own challenge.

## Game Options

Chosen when you create a war, from the Game Options panel, and applied for its duration.

- **Hardcore**: permanent death. No restarts when your Commander is annihilated.
- **Faction Scaling**: the number of enemy factions is adjusted for the galaxy's size.
- **System Scaling**: system size is determined by how far into the galaxy you are.
- **Easy Systems**: use smaller, mostly single planet systems.
- **Large Planets**: encounter large planets and systems much sooner.
- **System Lore**: display the original pre-release Galactic War lore in the Planetary Intelligence panel.
- **Static Tech**: the Available Tech in a system never changes.
- **Unique Races**: no enemy faction fields your race, or another enemy's, while there are races left to hand out.

## Races

A war can be fought as a unit faction from a server mod, and every enemy faction fields one too. Legion Expansion, Bug Faction and Exiles are supported. Choose your race in the war setup. Every installed race is in play for the enemy; to keep one out of a war, switch it off in the Opponent column behind the AI button. The Co-op column's switches do the same for the AI players a co-op host adds under **Separate races**. Your tech cards apply to your race's units, your Sub Commanders follow your race, and each race is fought by the AI brains that know it (see the AI button in the war setup).

With Replicate AI also active, a war larger than Small has one to four Replicate stars, by galaxy size. Each is a moon held by a Replicate swarm at boss strength. A Replicate star never blocks the only route to a boss or the treasure planet, and it fights on when its faction is defeated. Winning there offers three cards from a pool of eight that no other system deals. Replicate is never a player race.

In co-op, **Separate races** lets every player pick their own race and commander when they choose their loadout. It needs Separate loadout & tech, and offers the races the war was created with that the host still runs.

A war remembers the race mods it was created with. Remove one and the war cannot be resumed until it is back.

## Seeds

The **Seed Value** field in the war setup panel controls galaxy generation. Entering the
same seed rebuilds the same galaxy and the same enemies, provided the galaxy size, number
of players, faction, difficulty, game options, the settings behind the AI button, and installed mods match. Planet names
still vary.

A war's seed is shown in its Galactic War Overhaul panel, so a galaxy worth replaying can
be noted down and returned to. Leave the field alone for a fresh galaxy each time.

## Planetary Intelligence

Each system will display the following information:

- **Surface Area**: the total surface size of all planets, excluding gas giants.
- **Threat Level**: based on the total eco score of all enemies, reduced if an ally is present.
- **Available Tech**: the card which will be offered as part of the first draw.
- **AI Tech**: the buffs held by the AI, applied to its Commanders and the units its faction prefers.
- **Game Modifiers**: the modes active in this system.
  - **Bounties**: gain an eco bonus for each army destroyed. Enemies gain these too.
  - **Land Anywhere**: you can land anywhere on any starting planet.
  - **Sudden Death**: the defeat of a single army on a team leads to the defeat of the entire team. This includes Sub Commanders.
  - **Eradicate**: all units of specific types must be eradicated.
- **Factions**: one heading per faction present, listing its Commanders. More than one enemy faction means the system is a FFA and they will fight against you, each other, and the primary faction. An allied faction is marked ALLY.
- **Personality**: the playstyle adopted by the Commander. Some are better than others and it's up to you to figure out which.

### AI Tech

The panel names the effect, not the tech. Each one is the AI's equivalent of a card you can hold yourself:

- **Build faster**: Efficiency Tech
- **Combat units enhanced**: Combat Tech, which also carries Ammunition and Armour Tech
- **Costs decreased**: Fabrication Tech
- **Damage increased**: Ammunition Tech
- **Factory cooldown decreased**: Cooldown Tech
- **Health increased**: Armour Tech
- **Speed increased**: Engine Tech

These buffs are applied to commanders on a per-faction basis:

- **Legonis Machina**: vehicle units and factories
- **Foundation**: air and naval units and factories
- **Synchronous**: bot units and factories
- **Revenants**: orbital units, orbital and superweapon structures
- **Cluster**: all structures
- **Replicate**: everything

## Compatible Loadouts & Tech Cards

To create a GWO compatible loadout or tech card, please see the [New GW Cards repository](https://github.com/Quitch/New-GW-Cards/). A mod can also add a whole deck to the Techs picker in the war setup, composed from GWO's decks, other mods' decks and individual cards.

## Contributing

Changes are welcome. See [CONTRIBUTING.md](./CONTRIBUTING.md) for the conventions and the checks to run before submitting.

## FAQ

See [the wiki](https://github.com/Quitch/GW-AI-Overhaul/wiki/FAQ).

## Translations

GWO's text is translated into German, Spanish, French, Italian, Japanese, Korean, Dutch, Polish, Russian, Simplified Chinese and Traditional Chinese. The game loads only its own translation tables, so seeing them needs the [Mod Translations](https://github.com/Quitch/Mod-Translations) mod, which GWO lists as a dependency; without it GWO's text is English. To fix a translation, join the [Galactic War Overhaul project on Playglot](https://playglot.pro/projects/galactic-war-overhaul); no coding is needed and accepted translations are pulled into the mod.

## Report a Bug

Open a [new issue](https://github.com/Quitch/GW-AI-Overhaul/issues) on the GitHub repository. In the game, the Report a Galactic War Bug button on the war setup screen, in the galaxy map's menu, and in the battle menu opens a new bug report there, with your war's details, tech cards, co-op settings, mods, and game language already filled in.

The game also writes these details to its logs, which every bug report attaches. If you report from GitHub, you need not type them in.

### Known issues

- The planet list shows MLA commander icons regardless of race
- Some loadouts are disabled for races other than MLA due to unit dependencies
- Bugs and Exiles are not dealt the upgrade tech cards for the MLA units they field

## Recommended mods

- Shared Systems for galactic war
- AI Chat
- Show AI Personality Names

## Supported unit mods

- Legion Expansion
- Bugs Faction
- Exiles Faction
- Replicate (with Replicate AI)
- Second Wave Expansion
- Section 17 - Endgame Units
- Osmech

## Incompatible mods

- Aurora Artillery
- Challenge Levels for galactic war
- Enemy ramp for galactic war
- Galactic War Unique Loadouts
- MysticalFists Galactic War Cheats
- Section of Foreign Intelligence for galactic war
- Unit selection and FX mods

## Thanks to

- wondible, for his amazing JavaScript support and for his mod Section of Foreign Intelligence for Galactic War, a modified version of which is included within this mod
- PA Inc, for including official translations for the mod and assistance in integrating AI modifications
- nemuneko, whose Unique Commander Loadouts for Galactic War are included in this mod
- WPMarshall, for the Cluster faction logo and home system
- trialq, whose discontinued Galactic War Loadouts mod has been partially included in this mod
- Tristan, who created the casual, iron, and diamond icons
- tatapstar, for the mod's icon
- Diruslupus, for their invaluable assistance in getting co-op support implemented
- burntcustard, for making the new war setup column scroll
- Joel McGuinness, for fixing the selection of starting card IDs
- Jackson11500, for fixing Protocol: Disposability's build cost reduction

## License

This mod's own work is licensed under [Creative Commons Attribution 4.0 International](./LICENSE). The content it carries from other sources keeps its own terms, and the licences of Legion Expansion and Exiles do not allow commercial use. [Third-party notices](./THIRD-PARTY-NOTICES.md) lists that content with its sources, copyright notices, and licences.
