"use strict";

// The race and add-on server mods GWO ships descriptors for: every race's,
// then every add-on's, each in registry order, with a mod's companions just
// before it. harvest-unit-types.js sorts them with mod-roots.js's
// byMountOrder, so a mod's priority, not its place here, decides whose copy of
// a shared spec the harvest reads. This order settles only mods at one
// priority.

const { MOD_ROOT, loadCouiModule } = require("./amd-loader.js");

// Mods a descriptor's own mod needs but does not list.
// commander-merge supplies the Bugs commander's base spec (race/bugs.js).
const COMPANIONS = {
  "com.pa.ferretmaster.bugs": ["com.pa.ferretmaster.commander-merge"],
};

function shippedServerMods() {
  const descriptors = loadCouiModule(
    MOD_ROOT + "/shared/races_shipped.js"
  ).concat(loadCouiModule(MOD_ROOT + "/shared/addons_shipped.js"));
  return descriptors
    .flatMap((descriptor) => descriptor.serverMods)
    .flatMap((id) => (COMPANIONS[id] || []).concat(id));
}

module.exports = { COMPANIONS, shippedServerMods };
