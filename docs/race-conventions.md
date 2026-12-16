# Race conventions

This page lists what adding a race to GWO has needed so far, and the rules the
race code relies on. [`races.md`](races.md) explains the design. This page is
the checklist and the list of things that must stay true. Update it whenever a
race needs something new.

## Adding a race

1. **Descriptor.** Add `ui/mods/…/race/<id>.js` and list it in
   `shared/races_shipped.js`. Its fields are `id`, `name`, `serverMods` (every
   identifier that counts as the mod active, matched exactly), `unitTypeBit`
   (`Custom<N>`), `commanderTypes`, `engineKeys` (see "Conventions the code
   relies on" below), `commanders`, `commanderArtHue`, `colourFaction`, `playerIcon`, `ai`, `units`, and `unitNames`. `stockUnits` is optional: the stock units the race
   builds with an MLA builder it fields, although a race unit shares their cell
   (Exiles' teleporter and basic metal extractor; [`races.md`](races.md),
   "Units a race builds itself"). `disabledUnits` is optional too: units no
   army may build unless a server mod that fixes them is active (Exiles'
   Ambush Turret, and the Bugs and Exiles nuke launchers;
   [`races.md`](races.md), "Disabled units"). So is `aiOnly: true`, for a
   race that only GWO's own AI armies field: no picker, enemy pool, or brain
   table row offers it ([`races.md`](races.md), "AI-only races").
2. **Unit table.** `units` keys every spec the race ships by a name of the
   race's own (`shank`, `crusher`). It keys parts by owner plus role
   (`shankAmmo`, `crusherWeapon`, `fabBuildArm`), research factories as
   `<x>Research`, and unlock tokens as `<x>Unlock`. It holds only the files the
   race's own mod ships; a base-game file its units reuse is left out and stays
   stock. The table is for cards written for that race alone, and it marks its
   non-stock files as the race's: the deal gate, the referees and the vanilla
   index all read it ([`races.md`](races.md), "Capability cells"). Add the race
   to `scripts/lib/race-table-inputs.js` (its mods, bit and name prefixes),
   then run `npm run harvest:race-specs` and `npm run generate:race-tables`.
   Do not hand-write it. Publish it to cards under the race's own key in
   `shared/units.js` (`gwoUnit.legion`), and pin that key in
   `test/modder_api.test.js`. [`races.md`](races.md), "Unit tables", has the
   rules. A race-only card is tied to the race by its `card_units.js` entry
   naming the race's units; nothing else marks it.

   `unitNames` has one consumer: the card tooltips name a race unit from it,
   and they use `gw_play/unit_names.js` when it has no name. So every race
   unit in a cell that a vanilla unit fills needs a name, or the tooltip says
   "Unknown Unit".

3. **AI layout** under `ai.titans` carries `unitMaps` (the mod's own map file)
   and `sources`. `sources` is `{ dir, match }` prefixes under the five build
   directories: a file prefix for Legion's flat `legion_*`, or a sub-directory
   for Bugs' `bugs/`. A race need not ship a complete AI. Its `sources` files
   are layered over the brain's base files, which fill the gaps. `sources`
   serves double duty. It selects the race's own layer, _and_ it is what every
   other race's tree subtracts. So it must cover everything the mod ships under
   race-specific names.

   Add `ai.queller` only when the Queller mod ships the race (`unitMaps`
   relative to the tier, `exclude` the MLA side). Add `ai.penchant` only when
   Penchant AI ships the race: `sources` under `/pa/ai_penchant/` for the
   files GWO copies from it, and `unitMaps` naming the race mod's live map by
   its absolute path. Add `live` for a file the race mod ships at a path GWO's
   Penchant tree also has, when the race's copy must win, and `liveExclude`
   for a name fragment of an add-on's files in the race mod's own folders
   ([`races.md`](races.md), "Race trees"). Add the brain to
   `BRAINS` in `shared/races.js` if a brain gains a race. The AI modal's
   per-race cells (`shared/brain_table.js`) offer it from there
   automatically.

4. **Fixture.** Add any companion mod that supplies base specs to
   `COMPANIONS` in `scripts/lib/server-mods.js`. The race's own `serverMods`
   are read from its descriptor. Then run `npm run harvest:unit-types`, so
   `test/fixtures/unit_types.json` carries the race's units and
   `buildable_types`. Commit `test/fixtures/race_specs.json` from step 2 with
   it.
5. **Tests** in `test/race_<id>.test.js` cover four things. They check the
   descriptor shape. They check that the cells the starter set and the `gwc_`
   cards open all hold a race unit. They check any race-specific grant rule
   (Bugs' research). They check that the withheld-card list is exactly the
   MLA-only set plus whatever the race lacks. `test/unit_jobs.test.js` covers
   every registered race without a change: it fails when a race unit of a
   mobile combat, defence, or superweapon cell has no vanilla unit a card can
   grant standing for it, and when a unit of one of those cells carries a bit
   the job rule does not know.
6. **Docs**: add a section in `races.md`, a CHANGELOG line, and anything new
   here.
7. **Live**: play a war as the race and a war against it. Check the primed
   cells, the player's unit list, one group card landing once, the AI founding
   a base, and the deals.

## Adding an add-on

An add-on adds units to races that exist (Second Wave, Section 17, Osmech).
[`races.md`](races.md), "Add-ons", explains what the code does with one.

1. **Descriptor.** Add `ui/mods/…/addon/<id>.js` and list it in
   `shared/addons_shipped.js`. Its fields are `id`, `name`, `serverMods`,
   `layers`, `units`, `unitNames`. No bit, no commanders, no `ai`.
2. **Unit table.** Add the add-on to `scripts/lib/race-table-inputs.js` with
   `strategy: "addon"`, then harvest and generate as for a race. The table
   holds the zip's `unit_list.json` minus the base game's `pa` and `pa_ex1`
   lists (which drops the rebalancing shadows of vanilla units), keys
   camel-cased from `display_name`, parts by owner plus role from
   `tools[].spec_id` / `ammo_id` / `death_weapon`, and every name as a
   `!LOC:` key. For MLA the table _is_ the membership rule, so every unit the
   mod adds must be in it. Publish it under the add-on's own key in
   `shared/units.js` (`gwoUnit.secondWave`), and pin that key in
   `test/modder_api.test.js`.
3. **Layers.** `layers[raceId].titans` carries `unitMaps` and `sources` for
   each race the mod ships AI data for, `mla` included. `sources` must cover
   everything the add-on ships under `/pa/ai/`, because it is what every
   other tree subtracts. A flat file is matched by its full name
   (`{ dir: "/pa/ai/factory_builds/", match: "dolfin.json" }`); check that no
   base file starts with it. A map two layers share is listed under both.
4. **Fixture.** Run `npm run harvest:unit-types` with the zip in
   `download/`. The script reads the add-on's `serverMods` from its
   descriptor. Commit `test/fixtures/race_specs.json` from step 2 with it.
5. **Tests** in `test/addon_<id>.test.js` check the descriptor shape, that
   every harvested unit is in the table, that the mod ships every path and
   every layer entry (read from its zip through `modFiles`, and skipped
   without it), and the cells: a held vanilla unit brings the add-on units
   of its cell, an orphan arrives through a builder, an exclusive arrives
   only through its gantry.
6. **Validator.** Run `npm run validate:race-trees` with the zip in
   `download/`. Its MLA pass and descriptor check cover the new layer.
7. **Docs**: a subsection in `races.md`, a CHANGELOG line, and any upstream
   issue below.

## Conventions the code relies on

- **Add-on membership for MLA is the unit table, not a bit.** An add-on's
  MLA units carry `Custom58` like vanilla's. `races.addonUnitPaths` is what
  tells them apart, on both sides of the index: they are the add-on index,
  and they are kept out of the vanilla index. An add-on's Legion or Bugs
  units carry that race's bit and are the race's by the ordinary rule.
- **An exclusive bit belongs to nobody.** A unit under a `Custom` bit no
  registered race owns (Section 17's `Custom17`) has no cell grant and takes
  no mod aimed at a vanilla file, and arrives only through a builder's
  `buildable_types`. A card that names one directly is dealt to the races
  that can build it. A
  third-party race registering `Custom17` would claim those units by the bit
  rule instead.

- **Race membership is the unit-type bit alone.** A unit is the race's when
  its effective `unit_types` carry `UNITTYPE_<bit>`. Vanilla is `Custom58` or
  no `Custom*` at all. A commander's `buildable_types` is the race's `CmdBuild`
  expression, and its `ai_metal_extractor_names` names the race's extractors.
  `races.commanderRetagMods` produces exactly that shape for a vanilla
  commander that a race army keeps, from the descriptor's `commanderTypes`.
  Copy `commanderTypes.metalExtractorNames` from the race mod's commander
  specs. Nothing checks it against the mod.
- **`engineKeys` names the race's own unit for each stock key the engine
  reads by name** (`races.md`, "Race trees"). Pick each from the race mod's
  units by type: a factory key wants the race's basic factory of that kind.
  `null` keeps the stock unit where the race has none (Bugs have no bot
  factory). `test/race_*.test.js` pins the table. `test/races.test.js`
  checks that every unit it, `stockUnits`, and `disabledUnits` name is in the harvested unit
  list (`test/fixtures/unit_types.json`), so a renamed unit fails; nothing
  checks that each is the right unit.
- **Cells and jobs decide what a race player fields.** Nothing per race is
  hand-mapped. `test/unit_groups_cells.test.js` validates the classifier's
  domain and class precedence (`shared/unit_cells.js`) against
  `shared/unit_groups.js`. A race's bits on a mobile combat unit (Legion
  `Shield`, Bugs `TacticalDefense`, Exiles `Sub`) are jobs
  ([`races.md`](races.md), "Jobs"). A bit that is neither a domain, tier,
  class, or job bit nor stripped fails `test/unit_jobs.test.js`, and needs a
  decision: a job in `unit_cells`' `JOBS` table, or the test's ignore list.
  A defence or superweapon structure's bits are checked the same way against
  `STRUCTURE_JOBS` and the test's list of bits that are no structure's job.
- **A part belongs to the unit whose directory holds it** when several units
  share it (the Dox's ammo also arms an advanced vehicle).
- **`unit_list.json` is authoritative.** A race's units are the list's. A
  spec that its AI unit map names but its list lacks is a bug in the mod's AI
  data. This repo never adds a workaround for it.
- **A race unit in a cell vanilla never fills is granted only when something
  granted can build it** (`buildable_types`, evaluated by
  `shared/build_types.js`). That is how Bugs' research unlock tokens travel
  with its research factories. Legion's spawned helpers are reached through
  their parents and never granted.
- **Identity mods never travel by cell.** A mod on `unit_types`,
  `buildable_types`, `base_spec`, `tools`, `command_caps`, `si_name`, `model`,
  `display_name`, `description`, `transportable`, `transporter` or `attachable`
  stays on the unit it names. So does any descriptor with `exact: true` (the
  Cluster commander conversions in `faction/cluster_setup.js`). And once a list
  remakes a unit that way, every other mod on that unit in the list (its new
  cost, health, storage) stays with it too. This rule was found the hard way.
  The Guardians of a Cluster war carry the Angel-to-commander mods, and by cell
  they turned Exiles' Heron into a broken commander. A descriptor with
  `stockOnly: true`, which a card mod sets on one change, stays on its unit
  too, but it remakes nothing: the other mods on that unit still travel.
- **Cards never change.** GWO's own cards name vanilla units. The race's units
  follow at launch. A card that cannot work by cell names MLA alone,
  `races: ["mla"]`, with a comment that says why: on its `card_units.js`
  entry, or for a loadout on its `shared/loadout_ids.js` entry. Every
  `_upgrade_` card is MLA-only except the commander's, unless its
  `card_units.js` entry names race or add-on units: such a card is written for
  that race and dealt to whoever fields one. An entry's `races` list overrides
  both rules for its card.
- **The race tag travels with every inventory** (`global:playerRace`), the
  host's and each co-op viewer's. Every referee function takes the race per
  army. Never read a race from `model.game().inventory()` when the thing being
  built belongs to a viewer. That inventory is the host's.
- **Commanders.** The player and the AI draw from the descriptor's list. So
  does a co-op viewer under Separate races. The boss keeps its Pumpkin, and the
  Guardians keep their Unicorn. A viewer that kept a stock commander keeps it.
  All of these are retagged. Commander cells receive mods but are never
  granted. Every commander in the list is a spec the race's own mods ship.
  `test/race_tables.test.js` checks the list against the harvest.
- **Commander art hue.** `commanderArtHue` is the hue that the preview art
  ships in (MLA 210 blue, Legion 0 red). The war setup's Commander picker and
  the co-op loadout scene both rotate from there to the faction colour.
- **Loadout card colour.** `colourFaction` is the GW faction (0-3) whose
  colour the race's `playerIcon` takes on loadout cards. A race no faction
  colour suits gives `raceColour: [r, g, b]` instead. See
  [`races.md`](races.md), "Loadout card race icons".
- **Player icon** is a 16px fill/outline pair at `coui://ui/mods/<mod>/img/…`.
  Legion and Bugs ship theirs only in their client mods, which the game mounts
  itself. Exiles ships its pair in both its client and its server mod, and GW
  Server Mods' root mount reaches the server copy.
- **Brains.** Titans runs every race, with the mod's own `/pa/ai/` files
  layered over the base game's. Queller runs MLA and Legion, and Bugs and
  Exiles while its server mod is active. Penchant runs MLA, Legion, Bugs, and
  Exiles. A brain that does not know a race in play is not offered, and
  `races.brainFor` uses Titans instead.
- **The enemy pool is every installed race that is not AI-only, plus MLA.**
  Every offer site filters through `races.isAiOnly`. To keep a race out of a
  war, disable its mod. Cluster is drawn for like any faction. `gwoAI.isCluster`
  gates its MLA-only mechanics.
- **GW Server Mods** is the only source of which server mods are active, and
  it is the only thing that mounts them. `gw_start` mounts at the root without
  the content remount (that remount freezes the UI). `gw_play` primes the
  race's cells after that mount. It never publishes an index read before that
  mount.

## Known mod-side issues

Each issue gets a bug report in Simplified Technical English (ASD-STE100) for
the mod's author. The report is kept outside the repo (the user's Desktop).

- Bugs' `unit_list.json` lists `/pa/units/air/bug_siren/bug_siren.json`,
  which the zip does not ship (`Failed to load unit spec … .ai0`). Report this
  upstream. The list stays authoritative.
- Exiles' `/pa/units/base/flare/flare.json` tool `flare_sd_Weapon` does not
  parse server-side (`CostStampSpec::parse failed`).
- All three race mods keep their AI files under `/pa/ai/`, so every MLA
  Titans AI merges their build entries at equal priorities. Exiles also ships
  `platoon_templates.json` and `platoon_land_builds.json` at the vanilla
  paths. A vanilla-path file is indistinguishable from a base file in the
  merged listing. So it also enters every Titans race tree's base layer with
  the merged content.

  The land builds differ from `pa_ex1`'s only in the condition strings that
  follow the template change. So the conflict is the template file. It shadows
  GWO's own `platoon_templates.json` while the mod is active (GWO loses its
  Suicide squad on the two Transfer templates, and `Mobile` on the anti-nuke
  row of the land attack templates). This is accepted for this
  pass. The anti-nuke row is reported upstream as
  [Exiles-Faction#22](https://github.com/NikolaMX/Exiles-Faction/issues/22).
  If it ever matters, an AI mod applied at launch would make GWO's edit
  survive whichever file is underneath.

- Legion's GW theming stays off because stock leaves
  `model.player().commanders` as `[null]` in a GW battle.
- Section 17's fabber builds name the builder aliases `AnyMLABasicFabber`
  and `MLACommander`, which only Second Wave's `unit_maps/second_wave_aux.json`
  defines. Without Second Wave active, its Dox Materializer, Energy Coil and
  Solar Cell builds never fire. GWO documents this and never patches it
  (`test/addon_section17.test.js` pins the dependency).
- Section 17's Solar Cell (0.8.2) lacks `UNITTYPE_Custom58`, so no MLA
  commander (`CmdBuild & Custom58`) or fabber can build it. A player whose
  cells grant it never sees it on a build bar. With Second Wave active, every
  MLA AI army's Solar Cell builds are refused for the whole battle
  (`FabberManager: … which it is not able to do`). An army with few other
  builders can stall on them (#573). The fix is merged upstream
  (DAEDALUS-Modding/Section-17#2) but not released. GWO documents this and
  never patches it (`test/addon_section17.test.js` pins it; #242 removes the
  pin).
- Section 17's and Osmech's `unit_list.json` are stale vanilla snapshots
  missing `tank_jammer`, `orbital_mine` and `tank_anti_nuke`. GW Server Mods'
  client union and Community Mods' server merge repair the list, so nothing
  is lost in a battle.
- Second Wave's Bugs build files (0.16.1 and later) name `BugCommander`,
  `AnyBugFabberBasic` and `AnyBugFabberAdvanced`, which its own maps never
  define: the Bugs race's `unit_maps/bugs.json` supplies them in every Bugs
  tree (`test/addon_second_wave.test.js` pins the dependency).
- Second Wave's GigaSilo Storage Device
  (`/pa/units/l_addon/l_adv_storage/l_adv_storage.json`) names its death
  weapon as `/pa/units/land/l_adv_storage/l_adv_storage_death_weapon.json`,
  which no mod ships. The zip has that file under
  `/pa/units/l_addon/l_adv_storage/`, where nothing in the mod names it. So
  the table has no key for the part. Report this upstream.
- Osmech has no AI data. A player fields its units by cell; an AI army never
  builds them.
- Commander-Merger 1.9 gives every faction's nukes to the Anti-Nuke Launcher
  and the Iron Dome, but not to the Ward, so a Ward lets the Bugs nuke and the
  Exiles missiles through. The fix is in Commander-Merger PR #18, which is not
  released. This is the one fault GWO patches, at the owner's request, until
  the fix is released ([`specs.md`](specs.md), "Carried upstream fixes").
