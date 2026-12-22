// The strategic icons of units that tech changed: a copy of each icon for every
// level, with the level's mark on it. See specs.md, "The tech file".
(function () {
  // shared/unit_tech.js's ICON_SUFFIX and ICON_LEVELS. A module would come too
  // late: the page sends its list of icons as soon as its scripts have run.
  var SUFFIX = "_gwo_tech";
  var LEVELS = 4;
  // The size of the mark's image for one level: the image has a row for each, with
  // the dots in the middle.
  var MARK_WIDTH = 14;
  var MARK_HEIGHT = 4;
  // The width and height of an icon on the page.
  var SIZE = 52;

  try {
    // The level a copy is for, 0 for an icon that is no copy.
    var levelOf = function (name) {
      return _.endsWith(name.slice(0, -1), SUFFIX) ? Number(name.slice(-1)) : 0;
    };

    var iconOf = function (name) {
      return levelOf(name) ? name.slice(0, -SUFFIX.length - 1) : name;
    };

    var stockSource = model.strategicIconSource;
    model.strategicIconSource = function (name) {
      return stockSource.call(this, iconOf(name));
    };

    var stockImage = $("#page img");
    stockImage
      .after(
        loadHtml(
          "coui://ui/mods/com.pa.quitch.gwaioverhaul/icon_atlas/unit_tech.html"
        )
      )
      .next()
      .prepend(stockImage);

    // The top and the middle of what the image shows, found once for the copies
    // that share it. Race mods hide a helper unit, such as one that carries a
    // stun, with a blank icon, which has neither.
    var findTop = _.memoize(function (image) {
      var canvas = document.createElement("canvas");
      canvas.width = SIZE;
      canvas.height = SIZE;
      var context = canvas.getContext("2d");
      context.drawImage(image, 0, 0, SIZE, SIZE);
      var bytes = context.getImageData(0, 0, SIZE, SIZE).data;
      // Not the soft shadow round the icon.
      var isSolid = function (pixel) {
        return bytes[pixel * 4 + 3] > 127;
      };
      var solid = _.filter(_.range(SIZE * SIZE), isSolid);
      if (!solid.length) {
        return undefined;
      }
      var columns = _.map(solid, function (pixel) {
        return pixel % SIZE;
      });
      return {
        middle: (_.min(columns) + _.max(columns) + 1) / 2,
        y: Math.floor(solid[0] / SIZE),
      };
    }, _.property("src"));

    // An image's load event does not bubble, so the page captures it.
    document.getElementById("page").addEventListener(
      "load",
      function (event) {
        var image = event.target;
        var level = levelOf(ko.dataFor(image));
        var top = level && findTop(image);
        var mark = $(image).next();
        mark.toggle(!!top);
        if (top) {
          // A clear row under the mark. A tall icon has no room above it, so the
          // mark overlaps that one.
          mark.css({
            left: Math.round(top.middle - MARK_WIDTH / 2),
            top: Math.max(0, top.y - MARK_HEIGHT - 1),
            backgroundPosition: "0 " + (1 - level) * MARK_HEIGHT + "px",
          });
        }
      },
      true
    );

    // Also run on each change: other mods add icons after this script has run.
    var addTechIcons = function (names) {
      var copies = _(names)
        .reject(levelOf)
        .uniq()
        .map(function (name) {
          return _.times(LEVELS, function (index) {
            return name + SUFFIX + (index + 1);
          });
        })
        .flatten()
        .value();
      var missing = _.difference(copies, names);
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
