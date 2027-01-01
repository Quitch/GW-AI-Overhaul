define([
  "shared/gw_factions",
  "coui://ui/mods/com.pa.quitch.gwaioverhaul/shared/cards.js",
  "coui://ui/mods/com.pa.quitch.gwaioverhaul/shared/replicate_pool.js",
  "coui://ui/mods/com.pa.quitch.gwaioverhaul/shared/replicate_ally.js",
], function (GWFactions, gwoCard, replicatePool, replicateAlly) {
  return {
    visible: _.constant(true),
    describe: function (params) {
      var minion = params.minion;
      return [
        "!LOC:Adds a Replicate Sub Commander that will join you in battles. It builds Replicate's units, which receive your tech. It lands on your planet and cannot leave it.",
        "<br>",
        "!LOC:Name:",
        " " + minion.name,
        "<br>",
        "!LOC:Personality:",
        " " + loc(minion.character),
      ];
    },
    summarize: _.constant("!LOC:Replicate Sub Commander"),
    icon: _.constant(
      "coui://ui/main/game/galactic_war/shared/img/red-commander.png"
    ),
    audio: _.constant({
      found: "/VO/Computer/gw/board_tech_available_subcommander",
    }),
    getContext: function (galaxy, inventory) {
      return {
        faction: inventory.getTag("global", "playerFaction"),
      };
    },
    deal: function (system, context, inventory) {
      return {
        params: {
          minion: replicateAlly.recordFor(GWFactions[context.faction].minions),
        },
        chance: replicatePool.chanceIf(!gwoCard.warFloods(inventory)),
      };
    },
    buff: function (inventory, params) {
      inventory.minions.push(params.minion);
    },
    dull: function () {},
  };
});
