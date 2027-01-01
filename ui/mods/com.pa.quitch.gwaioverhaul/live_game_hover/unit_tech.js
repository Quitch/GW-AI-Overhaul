(function () {
  try {
    model.gwoUnitTech = ko.observable("");

    $("#worldpopup01").prepend(
      loadHtml(
        "coui://ui/mods/com.pa.quitch.gwaioverhaul/live_game_hover/unit_tech.html"
      )
    );

    requireGW(
      ["coui://ui/mods/com.pa.quitch.gwaioverhaul/shared/unit_tech.js"],
      function (unitTech) {
        // By tag. An army's tech holds for the whole battle.
        var files = {};
        var hovered;

        var show = function () {
          var found = unitTech.split(hovered);
          var file = found && files[found.tag];
          model.gwoUnitTech(file ? unitTech.textFor(file[found.unit]) : "");
        };

        var load = function (tag) {
          files[tag] = {};
          $.getJSON("coui:/" + unitTech.fileFor(tag)).then(function (file) {
            files[tag] = file;
            show();
          });
        };

        var stockHover = handlers.hover;
        handlers.hover = function (payload) {
          stockHover.apply(this, arguments);
          // A blip is not yet identified.
          hovered =
            payload && !payload.blip && !payload.is_feature
              ? payload.spec_id
              : undefined;
          var found = unitTech.split(hovered);
          if (found && !files[found.tag]) {
            load(found.tag);
          }
          show();
        };
      }
    );
  } catch (e) {
    console.error(
      "Galactic War Overhaul (GWO): " + (e.stack || e.message || e)
    );
  }
})();
