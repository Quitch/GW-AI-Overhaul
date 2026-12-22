// The interface draws a unit's icon from the image named for it, and there is
// none for the marked copy that icon_atlas/unit_tech.js makes. See specs.md,
// "The tech file".
(function () {
  try {
    // shared/unit_tech.js's ICON_SUFFIX.
    var SUFFIX = /_gwo_tech\d$/;

    var stockUnitSpecs = handlers.unit_specs;
    handlers.unit_specs = function (payload) {
      _.forEach(payload, function (spec) {
        if (spec && _.isString(spec.sicon_override)) {
          spec.sicon_override = spec.sicon_override.replace(SUFFIX, "");
        }
      });
      return stockUnitSpecs.apply(this, arguments);
    };
  } catch (e) {
    console.error(
      "Galactic War Overhaul (GWO): " + (e.stack || e.message || e)
    );
  }
})();
