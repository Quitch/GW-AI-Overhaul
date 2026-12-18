// GWO's cards for a Replicate star, and only a Replicate star: no deck, so
// neither the war's deck nor the TECHS picker holds them. Array order feeds the
// seeded deal, as in deck_ids.js. CHANCE is public API: card mods deal at it.
// See tech-cards.md, "The Replicate pool".
define(function () {
  var CHANCE = 100;

  return {
    cards: [
      "gwaio_replicate_protocol",
      "gwaio_replicate_offers",
      "gwaio_replicate_slots",
      "gwaio_replicate_subcommanders",
      "gwaio_replicate_subcommander",
      "gwaio_replicate_copy",
      "gwaio_replicate_fabbers",
      "gwaio_replicate_tech",
    ],
    CHANCE: CHANCE,
    chanceIf: function (available) {
      return available ? CHANCE : 0;
    },
  };
});
