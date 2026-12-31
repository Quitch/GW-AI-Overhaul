// The repair for a mod's copy of a stock MLA unit that lacks the MLA unit type.
// See specs.md, "Stock units without the MLA type".
define(["coui://ui/mods/com.pa.quitch.gwaioverhaul/shared/units.js"], function (
  gwoUnit
) {
  var MLA_TYPE = "UNITTYPE_Custom58";
  var FACTION_TYPE = /^UNITTYPE_Custom\d+$/;

  // Files units.js names that have unit types, but not the MLA one.
  var NOT_MLA = [gwoUnit.baseOrbital, gwoUnit.nukeLauncherAmmo];

  // MLA units units.js does not name.
  var UNNAMED = [
    "/pa/units/land/bot_spider_adv/bot_spider_adv.json",
    "/pa/units/orbital/orbital_carrier/orbital_carrier.json",
    "/pa/units/sea/sea_mine/sea_mine.json",
  ];

  // The race and add-on tables in units.js are objects, so only the stock
  // files are strings.
  var files = _.difference(_.filter(gwoUnit, _.isString), NOT_MLA).concat(
    UNNAMED
  );
  var isMlaFile = _.zipObject(
    _.map(files, function (file) {
      return [file, true];
    })
  );

  // Changes `spec` in place. A spec that inherits its types, or that another
  // faction claims, is left alone.
  var restoreType = function (path, spec) {
    var types = _.get(spec, "unit_types");
    if (
      isMlaFile[path] !== true ||
      !_.isArray(types) ||
      _.some(types, function (type) {
        return FACTION_TYPE.test(type);
      })
    ) {
      return;
    }
    types.push(MLA_TYPE);
    console.warn(
      "Galactic War Overhaul (GWO): a mod's " +
        path +
        " lacks " +
        MLA_TYPE +
        ", so GWO added it"
    );
  };

  return {
    files: files,
    restoreType: restoreType,
  };
});
