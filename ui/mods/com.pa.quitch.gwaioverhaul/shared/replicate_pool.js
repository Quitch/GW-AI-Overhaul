// The cards a Replicate star deals, and only a Replicate star: no deck, so
// neither the war's deck nor the TECHS picker holds them. Array order feeds the
// seeded deal, as in deck_ids.js. See tech-cards.md, "The Replicate pool".
define(function () {
  return {
    cards: [
      "gwaio_replicate_protocol",
      "gwaio_replicate_offers",
      "gwaio_replicate_slots",
    ],
    CHANCE: 100,
  };
});
