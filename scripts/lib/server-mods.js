"use strict";

// The race and add-on server mods GWO ships descriptors for: every race's,
// then every add-on's, each in registry order, with a mod's companions just
// before it. See testing.md for how harvest-unit-types.js orders them.

const { MOD_ROOT, loadCouiModule } = require("./amd-loader.js");

// Mods a descriptor's own mod needs but does not list.
// commander-merge supplies the Bugs commander's base spec (race/bugs.js), and
// Replicate every unit but Replicate AI's two (race/replicate.js).
const COMPANIONS = {
  "com.pa.ferretmaster.bugs": ["com.pa.ferretmaster.commander-merge"],
  "com.pa.quitch.replicate-ai": ["pa.mla.unit.replicate"],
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
