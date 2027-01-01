# Releasing

Releases are cut by the repo owner. A pull request does not bump the version or
retitle `## Unreleased` in `CHANGELOG.md`.

## Where the version lives

The version is in three places, and none can be derived from another at
runtime:

| File                                                   | Read by                                                |
| ------------------------------------------------------ | ------------------------------------------------------ |
| `modinfo.json`                                         | The game and the Community Mods manager                |
| `ui/mods/com.pa.quitch.gwaioverhaul/shared/version.js` | The war information panel, and new war saves record it |
| `sonar-project.properties` (`sonar.projectVersion`)    | SonarCloud, which labels each analysis with it         |

`test/version.test.js` fails until all three match.

`develop` carries the identifier `com.pa.quitch.gwaioverhaul-dev` and the display
name `Galactic War Overhaul DEV`, so a working copy installs alongside the
released mod rather than over it. `master` carries the release identifier and
display name, and the release zip is built from `master`. Nothing in the code
special-cases the `-dev` identifier.

## Cutting a release

1. Launch PA once, so the Community Mods manager has the current race and add-on
   zips in `download/`. The harvests read those zips and nothing else, and they
   cannot tell that one is out of date.
2. Retitle `## Unreleased` in `CHANGELOG.md` as `## v<version> - <date>`.
3. Run `npm run release`.
4. Review the diff, commit it to `develop`, and push `develop`. Step 5 merges
   `origin/develop`, so an unpushed release commit would not ship.
5. Merge `develop` into `master`. This is the step that ships: the Community
   Mods manager checks `modinfo.json` on `master` once a day, at around 22:30
   UTC, and offers players the new version after the first check that finds it
   changed. A merge just after that time reaches players about a day later.
   Merge in a separate worktree outside `client_mods/`. A checkout in
   `client_mods/` is the DEV mod PA loads, and checking out `master` there
   gives it the release identity:

   ```sh
   git fetch origin
   git worktree add --detach <folder outside client_mods> origin/master
   cd <that folder>
   git merge origin/develop
   git diff origin/develop HEAD
   ```

   If the merge stops with a conflict in `modinfo.json`, `develop` changed a
   line next to `identifier`, `display_name`, or `icon`, such as
   `description`. Until the merge is committed, `git diff origin/develop HEAD`
   compares `develop` with the old `master`. Keep `master`'s versions of those
   three lines and `develop`'s version of every other line, run
   `git add modinfo.json` and `git commit --no-edit`, and diff again.

   The diff must show exactly three changed lines, all in `modinfo.json`:
   `identifier`, `display_name`, and `icon`, whose URL names the branch. The
   merge keeps `master`'s versions of them, because `develop` never changes
   those lines. Anything else in the diff is a merge fault: stop, and do not
   push. When the diff is right, push, and note the merge SHA that step 6
   needs:

   ```sh
   git push origin HEAD:master
   git rev-parse HEAD
   ```

   After step 6, remove the worktree from your main checkout, not from inside
   it: `git worktree remove <folder>`. Delete any untracked file you left in
   it first, such as a notes file, or `remove` refuses.

6. Publish a GitHub release tagged `v<version>` on `master`'s merge commit,
   with that version's `CHANGELOG.md` section, without its heading, as its
   notes. Tick "Create a discussion for this release" in the Announcements
   category:

   ```sh
   gh release create v<version> --target <merge SHA> --title v<version> --notes-file <file> --discussion-category Announcements
   ```

   Without `--target`, `gh release create` tags the default branch, which is
   `develop`. Releases on this repo are immutable, so a tag on the wrong commit
   cannot be moved. The tag is for GitHub's records only; the Community Mods
   manager does not read it.

`npm run release` (`scripts/release.js`) needs the PA install and PA's user data
folder, found as [testing.md](testing.md) describes. It stops at the first step
that fails, and it commits nothing. In order, it:

1. Reads the version from the first `##` heading in `CHANGELOG.md`. It stops if
   that heading is not `## v<version> - <date>`.
2. Re-harvests `test/fixtures/unit_types.json` and
   `test/fixtures/race_specs.json`, then regenerates the race and add-on tables
   and the translation catalog. The catalog comes after the tables, because a
   race file's unit names are catalog keys.
3. Runs `validate:race-trees` and
   `i18n:missing -- --report`. The last one fails if GWO's translations override
   one the game ships and the override is not recorded as deliberate
   ([translations.md](translations.md)), and prints how many keys each language
   still lacks.
4. Stamps the version into all three files. In `modinfo.json` it also sets
   `date` to today and `build` to the install's PA build, from `build.txt` beside
   the media folder.
5. Runs `npm run verify`, then `git status --short`.

It warns when the `CHANGELOG.md` heading's date is not today, and when the PA
build has changed. After a PA patch, collect `KNOWN_TEST_TYPES` in
`validate:schemas` again by hand ([testing.md](testing.md)).

It does not translate the missing keys or merge Playglot work. That is the
workflow in [translations.md](translations.md).

## After publishing

`release.yml` runs `npm run verify` at the tag and checks that the tag matches
`modinfo.json`'s version and that `CHANGELOG.md` has a `## v<version>` heading.
It runs after the release is published, and players have the new version from
the merge to `master` before that, so it is an alarm rather than a gate:
`npm run release` makes the same checks before you merge.

## The player wiki

The [player wiki](https://github.com/Quitch/GW-AI-Overhaul/wiki) holds what the
README leaves out: each card's effect and weight, the tier tables, and what
each option does. Nothing keeps it in step with the code, so a release that
changes cards, tiers, or options needs a wiki edit to match.

- The wiki documents `develop`. A change that has not shipped yet is labelled
  "From the next release". After a release, drop the labels for what it
  shipped, and bump the version on `Home` and `_Footer` in a commit titled
  `Document v<version>`. Compare those commits with the release tags to catch a
  release that was skipped.
- Edit it in a clone of `https://github.com/Quitch/GW-AI-Overhaul.wiki.git`
  (branch `master`), kept outside `client_mods/`. The wiki takes no pull
  requests: push a change only after the pull request it documents has merged.
- It is for players only. Technical pages, such as the card modding API, do not
  belong there; the New-GW-Cards README covers that. Each fact has one home
  page, and other pages link to it.
- Write for players: no file paths, no `gwc_` or `gwaio_` ids, and no code
  terms such as "helper". In card tables say "weight", never "chance". Say
  "data bank", never "slot". Use in-game names exactly as the game shows them,
  in British English with the Oxford comma.
- Card tables have the columns Name, Description, Effect, Requires, and Weight.
  The Loadouts tables have no Requires or Weight column.
- Link an image by its absolute URL,
  `https://raw.githubusercontent.com/wiki/Quitch/GW-AI-Overhaul/images/<file>`.
  The wiki reads a relative path into a subfolder as a page name and a version,
  and shows "Could not find version".
- To lint, copy this repo's `.prettierrc` and `.markdownlint.json` into the
  clone, run this repo's pinned tools there, then delete the copies:

  ```sh
  <repo>/node_modules/.bin/prettier --write "*.md"
  <repo>/node_modules/.bin/markdownlint-cli2 "*.md"
  ```
