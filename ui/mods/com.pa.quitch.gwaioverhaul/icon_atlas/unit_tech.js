// The strategic icons of units that tech changed: a second copy of each icon,
// with a mark on it. See specs.md, "The tech file".
(function () {
  // shared/unit_tech.js's ICON_SUFFIX. A module would come too late: the page
  // sends its list of icons as soon as its scripts have run.
  var SUFFIX = "_gwo_tech";

  try {
    var isTechIcon = function (name) {
      return _.endsWith(name, SUFFIX);
    };

    var stockSource = model.strategicIconSource;
    model.strategicIconSource = function (name) {
      return stockSource.call(
        this,
        isTechIcon(name) ? name.slice(0, -SUFFIX.length) : name
      );
    };

    $("#page img").wrap(
      loadHtml(
        "coui://ui/mods/com.pa.quitch.gwaioverhaul/icon_atlas/unit_tech.html"
      )
    );

    var isBlank = function (image) {
      var canvas = document.createElement("canvas");
      canvas.width = image.naturalWidth;
      canvas.height = image.naturalHeight;
      var context = canvas.getContext("2d");
      context.drawImage(image, 0, 0);
      var bytes = context.getImageData(0, 0, canvas.width, canvas.height).data;
      return _.every(bytes, function (value, index) {
        return value === 0 || index % 4 !== 3;
      });
    };

    // Race mods hide a helper unit, such as one that carries a stun, with a
    // blank icon, so its copy gets no mark. An image's load event does not
    // bubble, so the page captures it.
    document.getElementById("page").addEventListener(
      "load",
      function (event) {
        var image = event.target;
        $(image.parentNode).toggleClass(
          "gwo_tech_icon",
          isTechIcon(ko.dataFor(image)) && !isBlank(image)
        );
      },
      true
    );

    // Also run on each change: other mods add icons after this script has run.
    var addTechIcons = function (names) {
      var techNames = _.map(_.reject(names, isTechIcon), function (name) {
        return name + SUFFIX;
      });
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
