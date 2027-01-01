define(["coui://ui/mods/com.pa.quitch.gwaioverhaul/shared/cards.js"], function (
  gwoCard
) {
  var navalCards = [
    "gwaio_anti_sea",
    "gwaio_cooldown_sea",
    "gwaio_upgrade_advancedfabricationship",
    "gwaio_upgrade_advancednavalfactory",
    "gwaio_upgrade_advancedtorpedolauncher",
    "gwaio_upgrade_barnacle",
    "gwaio_upgrade_barracuda",
    "gwaio_upgrade_fabricationship",
    "gwaio_upgrade_kaiju",
    "gwaio_upgrade_kraken",
    "gwaio_upgrade_leviathan",
    "gwaio_upgrade_narwhal",
    "gwaio_upgrade_navalfactory",
    "gwaio_upgrade_orca",
    "gwaio_upgrade_piranha",
    "gwaio_upgrade_squall",
    "gwaio_upgrade_stingray",
    "gwaio_upgrade_torpedolauncher",
    "gwaio_upgrade_typhoon",
    "gwc_combat_sea",
    "gwc_cost_sea",
    "gwc_damage_sea",
    "gwc_enable_sea_all",
    "gwc_health_sea",
    "gwc_speed_sea",
  ];

  return {
    visible: _.constant(true),
    describe: _.constant(
      "!LOC:Tsunami Tech increases the water and lava level in all systems you fight in."
    ),
    summarize: _.constant("!LOC:Tsunami Tech"),
    icon: _.constant(
      "coui://ui/main/game/galactic_war/gw_play/img/tech/gwc_commander_locked.png"
    ),
    audio: _.constant({ found: "/VO/Computer/gw/board_tech_available_combat" }),
    getContext: gwoCard.getContext,
    deal: function (system, context, inventory) {
      if (
        inventory.hasCard("gwaio_start_naval") ||
        gwoCard.heldInWar(inventory, "gwaio_enable_orbitalbombardment")
      ) {
        return { chance: 0 };
      }
      var navalBonuses = _.filter(inventory.cards(), function (card) {
        return _.includes(navalCards, card.id);
      }).length;
      return { chance: Math.min(30 + navalBonuses * 15, 90) };
    },
    buff: function () {
      // performed in referee_config.js
    },
    dull: function () {},
  };
});
