# Third-party notices

The own work of Galactic War Overhaul (GWO) is licensed under the Creative Commons Attribution 4.0 International licence (CC BY 4.0) in [`LICENSE`](LICENSE). The content listed below comes from other sources, and CC BY 4.0 does not cover it. Each source's section gives the terms that apply. Where a file holds content from more than one source, each part keeps its own source's terms. The MIT and Exiles licence texts are reproduced in full at the end.

In the paths below, `<gwo>` is `ui/mods/com.pa.quitch.gwaioverhaul`, `*` stands for any part of a file name, and `**` for any folders. The test files are in the repository, not in the release ZIP.

Names and file paths that GWO uses only to refer to the units of the base game and other mods are not listed. The unit tables in `<gwo>/race/`, `<gwo>/addon/`, and `<gwo>/shared/units.js` are examples.

`<gwo>/translations/en-US.json` repeats the text of GWO's other files, and the other files in that folder translate the text that the base game has no translation for. Text from a file listed here keeps that file's terms there too.

## Planetary Annihilation

These files are derived from Planetary Annihilation, created by Uber Entertainment and owned by Planetary Annihilation Inc. since 2018. The base-game content in them remains under its owner's terms, and CC BY 4.0 covers only GWO's changes to it.

AI data:

- Every file in `pa/ai_queller/`. These are the unit maps of the base game's copy of Queller AI, and nearly all of their entries are in the base game's own unit map.
- Every file in `pa/ai_penchant/`, apart from two that are GWO's own: `fabber_builds/fabber_factory_builds_gwo.json` and `factory_builds/factory_orbital_builds_additional.json`. The files listed under Legion Expansion, Bug Faction, and Exiles come mainly from those mods, and can also hold base-game content.
- `gwaio_enable_planetaryradar.json`, `gwaio_start_ceo.json`, and `gwaio_start_rapid.json` in `pa/ai_tech/fabber_builds/`. Two other files there, `gwaio_start_paratrooper.json` and `nem_start_deepspace.json`, are based on Quitch's own entries in Queller AI, so they are not listed.

Files that replace the base game's file at the same path:

- `ui/main/game/galactic_war/cards/gwc_*.js`
- `ui/main/game/galactic_war/shared/js/gw_faction_0.js`
- `ui/main/game/galactic_war/shared/js/gw_faction_1.js`
- `ui/main/game/galactic_war/shared/js/gw_faction_2.js`
- `ui/main/game/galactic_war/shared/js/gw_faction_3.js`
- `ui/main/game/galactic_war/shared/js/gw_factions.js`
- `ui/main/game/galactic_war/shared/js/gw_inventory.js`
- `ui/main/game/galactic_war/shared/js/systems/titans-normal.js`

Files that copy or are built around base-game code. The base game's files are in its `ui/main/`. Files that only adapt a few lines of it are not listed.

| GWO file                                   | Base-game source                                                   |
| ------------------------------------------ | ------------------------------------------------------------------ |
| `<gwo>/faction/personalities.js`           | `game/new_game/js/ai.js`                                           |
| `<gwo>/gw_play/cards.js`                   | `CardViewModel` in `game/galactic_war/shared/template/gwt_card.js` |
| `<gwo>/gw_play/cards_coop_deal.js`         | `game/galactic_war/gw_play/gw_play.js`                             |
| `<gwo>/gw_play/cards_dealer.js`            | `game/galactic_war/gw_start/gw_dealer.js`                          |
| `<gwo>/gw_play/cards_inventory.html`       | `game/galactic_war/gw_play/gw_play.html`                           |
| `<gwo>/gw_play/cards_system.html`          | `game/galactic_war/gw_play/gw_play.html`                           |
| `<gwo>/gw_play/cards_system_reroll.html`   | `game/galactic_war/gw_play/gw_play.html`                           |
| `<gwo>/gw_play/launch_progress.html`       | `game/connect_to_game/connect_to_game.html`                        |
| `<gwo>/gw_play/per_player_tech.js`         | `game/galactic_war/gw_play/gw_per_player_tech_referee.js`          |
| `<gwo>/gw_play/per_player_tech_referee.js` | `game/galactic_war/gw_play/gw_per_player_tech_referee.js`          |
| `<gwo>/gw_play/planets.html`               | `game/galactic_war/gw_play/gw_play.html`                           |
| `<gwo>/gw_play/referee.js`                 | `game/galactic_war/gw_play/gw_referee.js`                          |
| `<gwo>/gw_play/spec_cache.js`              | `game/galactic_war/shared/js/gw_specs.js`                          |
| `<gwo>/gw_play/specs.js`                   | `game/galactic_war/shared/js/gw_specs.js`                          |
| `<gwo>/gw_play/systems.js`                 | `game/galactic_war/gw_play/gw_play.js`                             |
| `<gwo>/gw_play/victory_wait.html`          | `game/connect_to_game/connect_to_game.html`                        |
| `<gwo>/gw_start/ai_modal.html`             | `game/galactic_war/gw_start/gw_start.html`                         |
| `<gwo>/gw_start/commander_modal.html`      | `game/galactic_war/gw_start/gw_start.html`                         |
| `<gwo>/gw_start/coop_ai_loadouts_row.html` | `game/galactic_war/gw_start/gw_start.html`                         |
| `<gwo>/gw_start/coop_race_row.html`        | `game/galactic_war/gw_start/gw_start.html`                         |
| `<gwo>/gw_start/difficulty_options.html`   | `game/galactic_war/gw_start/gw_start.html`                         |
| `<gwo>/gw_start/galaxy_build.js`           | `game/galactic_war/shared/js/gw_galaxy.js`                         |
| `<gwo>/gw_start/gwo_breeder.js`            | `game/galactic_war/gw_start/gw_breeder.js`                         |
| `<gwo>/gw_start/gwo_flat_systems.js`       | `shared/js/star_system_templates.js`                               |
| `<gwo>/gw_start/gwo_system_templates.js`   | `game/galactic_war/shared/js/systems/template-loader.js`           |
| `<gwo>/gw_start/gwo_teams.js`              | `game/galactic_war/gw_start/gw_teams.js`                           |
| `<gwo>/gw_start/war_generation.js`         | `game/galactic_war/gw_start/gw_start.js`                           |
| `<gwo>/live_game/menu.js`                  | `game/galactic_war/gw_play/live_game_patch.js`                     |
| `<gwo>/shared/bank.js`                     | `game/galactic_war/shared/js/gw_bank.js`                           |
| `<gwo>/shared/deal.js`                     | `game/galactic_war/gw_start/gw_dealer.js`                          |
| `<gwo>/shared/planets.js`                  | `shared/js/star_system_templates.js`                               |

Text:

- In `<gwo>/gw_start/lore.js`, the descriptions in `aiSystems` are the lore of the original pre-release Galactic War, with grammar corrections.
- In the same file, the descriptions of The Progenitors, Galactic War, and The Commanders in `neutralSystems` are from the base game's `ui/main/game/galactic_war/gw_start/gw_start.js`. The Union's came from Disso: see "Contributed work". The others are GWO's own.
- In `ui/main/game/galactic_war/cards/`, the names and descriptions of `gwaio_protocol_*.js` and `gwaio_speed_titans.js` are from the base game's `ui/main/game/galactic_war/shared/js/gw_extra_loc_strings.js`.

Images:

- `<gwo>/gw_play/img/tech/*_upgrade.png` are the base game's tech card icons with an upgrade mark added.
- `<gwo>/gw_play/img/inner_ring.png` is the inner ring of `ui/main/game/galactic_war/shared/img/owner.png`.
- `<gwo>/shared/img/*.png` are difficulty badges made from the base game's level badges. Tristan made some of them: see "Contributed work".
- `pa/units/land/bot_support_commander/bot_support_commander_ceo_icon_buildbar.png` is the base game's Colonel icon, unchanged.

Test files: `test/fixtures/race_specs.json` and `test/fixtures/unit_types.json` hold unit data from the base game, cut down to the fields that the tests read. Every file in `test/fixtures/ai_bugfixes/` is AI data from the base game with the fixes of Quitch's AI Bugfixes and Enhancements applied.

## Images with no recorded source

The source of `<gwo>/gw_play/img/guardians.png` and `<gwo>/gw_play/img/tech/gwaio_protocol.png` is not recorded. They may be base-game art. CC BY 4.0 does not cover them.

## Legion Expansion

These files of [Galactic War Overhaul](https://github.com/Quitch/GW-AI-Overhaul) are derivatives of [Legion Expansion](https://github.com/Legion-Expansion/Legion-Expansion/) by nicb1, Crembels, KillerKiwiJuice, Anonemous2, mgmetal13, zx0, Luther, Alpha2546, PRoeleert, wondible, mikeyh, Quitch, Stuart98, dom314, CptConundrum, Elodea, AndreasG, Clopse, Graushwein, N30N, Qzipco, WPMarshall, xankar, used under the [Creative Commons Attribution-NonCommercial-ShareAlike 4.0 International License](https://creativecommons.org/licenses/by-nc-sa/4.0/). They are licensed under the same licence by Quitch, which does not allow commercial use.

- `pa/ai_penchant/**/legion_*.json` are Legion Expansion's build lists. Each entry that a Penchant AI personality changes is replaced by the changed entry, and an entry that Penchant AI does not use is removed.
- `pa/ai_penchant/**/penchants/legion/*.json` each hold one Penchant AI personality's build entries. They are Legion Expansion's entries with that personality's changes, or Penchant AI's entries with their units changed to Legion Expansion's.
- Test files: `test/fixtures/race_specs.json` and `test/fixtures/unit_types.json` hold Legion Expansion's unit data, cut down to the fields that the tests read.

## Bug Faction

[Bug Faction](https://github.com/Ferret-Master/Bug-Faction) by Ferret-Master. Copyright (c) 2021 Ferret-Master. Licensed under the MIT License, which these files keep.

- `pa/ai_penchant/**/bugs/*.json`, changed in the same ways as the Legion Expansion files above. Those in a `penchants` folder hold one personality's build entries, and the others are Bug Faction's build lists.
- Test files: `test/fixtures/race_specs.json` and `test/fixtures/unit_types.json` hold Bug Faction's unit data, cut down to the fields that the tests read.

## Exiles

[Exiles](https://github.com/NikolaMX/Exiles-Faction) by Nikola "NikolaMX" Michaylov. The build lists come from Exiles 0.8.5.4, which was first published under the MIT License, Copyright (c) 2025 NikolaMX. On 2026-11-30 Exiles replaced that licence with the Exiles Custom Mod Licence, Copyright (c) 2026 Nikola "NikolaMX" Michaylov, which does not allow commercial use without the copyright holder's prior written permission. GWO gives both notices, and follows the Exiles Custom Mod Licence for these files.

- `pa/ai_penchant/**/exiles/*.json`, changed in the same ways as the Legion Expansion files above. Those in a `penchants` folder hold one personality's build entries, and the others are Exiles' build lists.
- Test files: `test/fixtures/race_specs.json` and `test/fixtures/unit_types.json` hold Exiles' unit data, cut down to the fields that the tests read.

## Section of Foreign Intelligence for Galactic War

[Section of Foreign Intelligence](https://github.com/JustinLove/section_of_foreign_intelligence) by wondible (Justin Love). Licensed under the [Apache License 2.0](ui/mods/com.pa.quitch.gwaioverhaul/gw_play/section_of_foreign_intelligence/LICENSE.txt). Quitch changed these files:

- Every file in `<gwo>/gw_play/section_of_foreign_intelligence/`, apart from the licence itself.
- `<gwo>/shared/star_threat.js`, which holds its threat measure.

## Unique Commander Loadouts for Galactic War

These loadouts are changed versions of the ones in Unique Commander Loadouts for Galactic War by nemuneko (Steam ID ItsukaKotori\_), the original author. They may be shared and changed as long as nemuneko is named and [`readme-nemuneko.txt`](readme-nemuneko.txt) is included.

- `ui/main/game/galactic_war/cards/nem_*.js`

## Contributed work

GWO has no licence on record for the work below. Its authors keep their rights in it.

- `ui/main/game/galactic_war/cards/tgw_*.js` are changed versions of loadouts from trialq's discontinued Galactic War Loadouts mod.
- `ui/main/game/galactic_war/shared/img/icon_faction_4.png`, the Cluster faction logo, is by WPMarshall.
- `<gwo>/faction/cluster_planets.js`, the Cluster home system, is by WPMarshall, with changes by Quitch.
- The description of The Union in `<gwo>/gw_start/lore.js` came from Disso.
- The casual, iron, and diamond badges in `<gwo>/shared/img/` are by Tristan.
- `images/icon.png`, the mod's icon, is by tatapstar. It is in the repository, not in the release ZIP.

## Other mods in the test files

`test/fixtures/race_specs.json` and `test/fixtures/unit_types.json` also hold unit data from these mods, cut down to the fields that the tests read:

- [Faction Compatibility Mod](https://github.com/Ferret-Master/Commander-Merger) by Ferretmaster, used under the [Creative Commons Attribution-NonCommercial-ShareAlike 4.0 International License](https://creativecommons.org/licenses/by-nc-sa/4.0/). This data is licensed under the same licence.
- Replicate by Bot, Taiga, and Bill. Copyright (c) 2024 BotWhan. Licensed under the MIT License.
- Second Wave Expansion by Anonemous2, billthebluebot, Taiga, Quitch, Quildtide, Ferretmaster, Tatarstan, and DrWondertainment. The mod publishes no licence, and its authors keep their rights in this data.
- Section 17 - Endgame Units by Team DAEDALUS, Quildtide, Taiga, Anonemous2, Bot, and Quitch. The mod publishes no licence, and its authors keep their rights in this data.
- [Osmech](https://github.com/ATLASLORD/Thorosmen) by Mr.Loló and ARES LORD. The mod publishes no licence, and its authors keep their rights in this data.

## Licence texts

### Bug Faction: MIT License

```text
MIT License

Copyright (c) 2021 Ferret-Master

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
```

### Exiles 0.8.5.4: MIT License

```text
MIT License

Copyright (c) 2025 NikolaMX

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
```

### Exiles: Exiles Custom Mod Licence

```text
# Exiles Custom Mod Licence

Copyright (c) 2026 Nikola "NikolaMX" Michaylov

## 1. Grant of Permission

Permission is hereby granted, free of charge, to any person obtaining a copy of this software and its associated documentation files (the "Software"), to use, install, copy, modify, and redistribute the Software for personal and non-commercial purposes, subject to the conditions of this licence.

This permission is granted automatically upon obtaining the Software. No individual approval or additional agreement is required.

## 2. Commercial Use

Commercial use of the Software or its associated assets is prohibited without prior written permission from the copyright holder.

This includes, but is not limited to:

- Selling or monetising the Software or its components.
- Incorporating the Software or its assets into commercial products or projects.
- Distributing the Software as part of a paid offering.
- Using the Software or its assets for commercial advertising or promotional activities.

Separate commercial licences may be granted at the copyright holder's discretion.

## 3. Asset Ownership and Reuse

All original creative assets included with the Software, including but not limited to models, meshes, textures, artwork, audio, animations, icons, and other visual or audio materials, remain the intellectual property of their respective copyright holders.

Permission to use the Software does not grant permission to extract, reuse, redistribute, or incorporate its original assets into other projects, modifications, or derivative works without prior written permission from the relevant copyright holder.

This restriction does not apply to third-party materials governed by their own licences.

## 4. Attribution

The original copyright notice and this licence must be included in all copies or substantial portions of the Software.

Modified versions must appropriately credit the original author and clearly identify the modifications made.

## 5. Redistribution and Derivative Works

Redistribution of the Software and modified versions is permitted for non-commercial purposes, provided that:

- This licence accompanies the redistributed Software.
- Original copyright notices are retained.
- Recipients are made aware of the applicable licensing conditions.
- No additional permissions are granted beyond those provided by this licence.
- Third-party materials remain subject to their respective licences.

Redistribution does not grant recipients the right to independently relicense the original Software or its assets.

## 6. Termination and Withdrawal of Permission

The copyright holder reserves the right to withdraw or restrict the permissions granted under this licence, in whole or in part, at their discretion.

Such withdrawal may be communicated through public notice or direct notification to affected recipients.

Following effective withdrawal of permission, affected recipients must cease the uses covered by that withdrawal within 30 days of notification, including further use, reproduction, modification, and redistribution, to the extent required by applicable law.

Permission may also be terminated immediately in the event of a breach of the conditions of this licence.

The copyright holder retains the right to grant individual permissions or alternative licences at their discretion.

Nothing in this section overrides mandatory provisions of applicable law or rights that cannot legally be withdrawn.

## 7. Reservation of Rights

All rights not expressly granted under this licence are reserved by the respective copyright holders.

Nothing in this licence transfers ownership of the Software or its associated assets.

## 8. Disclaimer of Warranty

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY, FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT.

IN NO EVENT SHALL THE AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM, OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE SOFTWARE.
```

### Replicate: MIT License

```text
MIT License

Copyright (c) 2024 BotWhan

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
```
