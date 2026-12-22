// The strategic icons of units that tech changed: a second copy of each icon,
// with a mark on it. See specs.md, "The tech file".
(function () {
  // shared/unit_tech.js's ICON_SUFFIX. A module would come too late: the page
  // sends its list of icons as soon as its scripts have run.
  var SUFFIX = "_gwo_tech";

  try {
    model.gwoIsTechIcon = function (name) {
      return _.endsWith(name, SUFFIX);
    };

    var stockSource = model.strategicIconSource;
    model.strategicIconSource = function (name) {
      return stockSource.call(
        this,
        model.gwoIsTechIcon(name) ? name.slice(0, -SUFFIX.length) : name
      );
    };

    $("#page img").wrap(
      loadHtml(
        "coui://ui/mods/com.pa.quitch.gwaioverhaul/icon_atlas/unit_tech.html"
      )
    );

    // Also run on each change: other mods add icons after this script has run.
    var addTechIcons = function (names) {
      var techNames = _.map(
        _.reject(names, model.gwoIsTechIcon),
        function (name) {
          return name + SUFFIX;
        }
      );
      var missing = _.difference(_.uniq(techNames), names);
      if (missing.length) {
        names.push.apply(names, missing);
        model.strategicIcons.valueHasMutated();
      }
    };
    model.strategicIcons.subscribe(addTechIcons);
    addTechIcons(model.strategicIcons());
  } catch (e) {
    console.error(
      "Galactic War Overhaul (GWO): " + (e.stack || e.message || e)
    );
  }
})();
