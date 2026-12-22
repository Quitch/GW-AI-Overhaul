// The strategic icons of units that tech changed: a second copy of each icon,
// with a mark on it. See specs.md, "The tech file".
(function () {
  // shared/unit_tech.js's ICON_SUFFIX. A module would come too late: the page
  // sends its list of icons as soon as its scripts have run.
  var SUFFIX = "_gwo_tech";
  // The width and height of an icon on the page.
  var SIZE = 52;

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

    var stockImage = $("#page img");
    stockImage
      .after(
        loadHtml(
          "coui://ui/mods/com.pa.quitch.gwaioverhaul/icon_atlas/unit_tech.html"
        )
      )
      .next()
      .prepend(stockImage);

    // The middle of the top edge of what the image shows. Race mods hide a
    // helper unit, such as one that carries a stun, with a blank icon, which has
    // no edge.
    var findTopEdge = function (image) {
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
      var first = _.find(_.range(SIZE * SIZE), isSolid);
      if (_.isUndefined(first)) {
        return undefined;
      }
      var y = Math.floor(first / SIZE);
      var last = _.findLast(_.range(first, (y + 1) * SIZE), isSolid);
      return { x: Math.floor((first + last) / 2) - y * SIZE, y: y };
    };

    // An image's load event does not bubble, so the page captures it.
    document.getElementById("page").addEventListener(
      "load",
      function (event) {
        var image = event.target;
        var edge = isTechIcon(ko.dataFor(image)) && findTopEdge(image);
        var mark = $(image).next();
        mark.toggle(!!edge);
        if (edge) {
          // The mark is 9 by 6, with a clear row under it. A tall icon has no
          // room above it, so the mark overlaps that one.
          mark.css({ left: edge.x - 4, top: Math.max(0, edge.y - 7) });
        }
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
