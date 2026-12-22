define([
  "coui://ui/mods/com.pa.quitch.gwaioverhaul/shared/ai_inventory.js",
  "coui://ui/mods/com.pa.quitch.gwaioverhaul/faction/cluster_setup.js",
  "coui://ui/mods/com.pa.quitch.gwaioverhaul/shared/ai.js",
  "coui://ui/mods/com.pa.quitch.gwaioverhaul/shared/cards.js",
  "coui://ui/mods/com.pa.quitch.gwaioverhaul/shared/replicate_stars.js",
], function (inventory, gwoCluster, gwoAI, gwoCard, replicateStars) {
  var BUFF = gwoAI.BUFF_TYPES;

  // Path by path, each over every unit: the order the stored mods have always
  // been in.
  var multiply = function (units, multiplier, paths) {
    return _.flatten(
      _.map(_.isArray(paths) ? paths : [paths], function (path) {
        return gwoCard.flatMapMods(units, "multiply", [path], multiplier);
      })
    );
  };

  var speedUp = function (units, multiplier) {
    return _.flatten(
      _.map(gwoCard.navigationScale(multiplier), function (value, path) {
        return multiply(units, value, path);
      })
    );
  };

  var legonisTech = [];
  var foundationTech = [];
  var synchronousTech = [];
  var revenantsTech = [];
  var clusterTech = [];
  var replicateTech = [];
  var factionTechs = [
    legonisTech,
    foundationTech,
    synchronousTech,
    revenantsTech,
    clusterTech,
  ];
  var techTables = factionTechs.concat([replicateTech]);
  var factionCommanders = [
    inventory.commanderUnits, // Legonis Machina
    inventory.commanderUnits, // Foundation
    inventory.commanderUnits, // Synchronous
    inventory.commanderUnits, // Revenants
    inventory.clusterCommanderUnits,
    inventory.replicateCommanderUnits,
  ];
  var setupAITech0FabricationTech = function () {
    var factionUnits = [
      inventory.legonisUnits,
      inventory.foundationUnits,
      inventory.synchronousUnits,
      inventory.revenantsUnitsWithAmmo,
      inventory.clusterUnitsImmobile,
      inventory.replicateUnits,
    ];
    _.forEach(factionUnits, function (units, i) {
      techTables[i][0] = multiply(units, 0.75, "build_metal_cost");
    });
  };

  var setupAITech1AmmunitionTech = function () {
    var factionAmmo = [
      inventory.legonisAmmo,
      inventory.foundationAmmo,
      inventory.synchronousAmmo,
      inventory.revenantsAmmo,
      inventory.clusterAmmo,
      inventory.replicateAmmo,
    ];
    var factionWeapons = [
      inventory.legonisWeapons,
      inventory.foundationWeapons,
      inventory.synchronousWeapons,
      inventory.revenantsWeapons,
      inventory.clusterWeapons,
      inventory.replicateWeapons,
    ];
    var ammoPaths = gwoCard.paths.damage;
    var weaponPaths = gwoCard.paths.energyWeapon;
    _.forEach(factionAmmo, function (ammos, i) {
      techTables[i][1] = multiply(ammos, 1.25, ammoPaths);
    });
    _.forEach(factionWeapons, function (weapons, i) {
      techTables[i][1] = techTables[i][1].concat(
        gwoCard.ammoCost(multiply(weapons, 0.25, weaponPaths))
      );
    });
  };

  var setupAITech2ArmourTech = function () {
    var factionUnits = [
      inventory.legonisUnits,
      inventory.foundationUnits,
      inventory.synchronousUnits,
      inventory.revenantsUnits,
      inventory.clusterUnitsImmobile,
      inventory.replicateUnits,
    ];
    _.forEach(factionUnits, function (units, i) {
      techTables[i][2] = multiply(units, 1.5, "max_health");
    });
    _.forEach(factionCommanders, function (commanders, i) {
      techTables[i][2] = techTables[i][2].concat(
        multiply(commanders, 2, "max_health")
      );
    });
  };

  var setupAITech3EngineTech = function () {
    var factionUnits = [
      inventory.legonisUnitsMobile,
      inventory.foundationUnitsMobileNaval,
      inventory.synchronousUnitsMobile,
      inventory.revenantsUnitsMobile,
      inventory.clusterUnitsMobile,
      inventory.replicateUnitsMobile,
    ];
    _.forEach(factionUnits, function (units, i) {
      techTables[i][3] = speedUp(units, 1.5);
    });
    _.forEach(factionCommanders, function (commanders, i) {
      techTables[i][3] = techTables[i][3].concat(speedUp(commanders, 2));
    });
    foundationTech[3] = foundationTech[3].concat(
      speedUp(inventory.foundationUnitsMobileAir, 1.25)
    );
  };

  var setupAITech4EfficiencyTech = function () {
    var factionBuildArms = [
      inventory.legonisBuildArms,
      inventory.foundationBuildArms,
      inventory.synchronousBuildArms,
      inventory.revenantsBuildArms,
      inventory.clusterBuildArms,
      inventory.replicateBuildArms,
    ];
    _.forEach(factionBuildArms, function (buildArms, i) {
      techTables[i][4] = multiply(
        buildArms,
        0.5,
        "construction_demand.energy"
      ).concat(multiply(buildArms, 1.5, "construction_demand.metal"));
    });
  };

  var setupAITech6CombatTech = function () {
    var factionUnits = [
      inventory.legonisUnitsMobile,
      inventory.foundationUnitsMobileNaval,
      inventory.synchronousUnitsMobile,
      inventory.revenantsUnitsMobile,
      inventory.clusterUnitsMobile,
      inventory.replicateUnitsMobile,
    ];
    _.forEach(factionUnits, function (units, i) {
      techTables[i][6] = speedUp(units, 1.5);
    });
    _.forEach(factionCommanders, function (commanders, i) {
      techTables[i][6] = techTables[i][6].concat(speedUp(commanders, 3));
    });
    foundationTech[6] = foundationTech[6].concat(
      speedUp(inventory.foundationUnitsMobileAir, 1.25)
    );
    _.forEach(techTables, function (faction) {
      faction[BUFF.combat] = faction[BUFF.combat].concat(
        faction[BUFF.damage],
        faction[BUFF.health]
      );
    });
  };

  var setupAITech7CooldownTech = function () {
    var factionUnits = [
      inventory.legonisUnitsImmobile,
      inventory.foundationUnitsImmobile,
      inventory.synchronousUnitsImmobile,
      inventory.revenantsUnitsFactories,
      inventory.clusterUnitsFactories,
      inventory.replicateUnitsFactories,
    ];
    _.forEach(factionUnits, function (units, i) {
      techTables[i][7] = multiply(units, 0.5, "factory_cooldown_time");
    });
  };

  setupAITech0FabricationTech();
  setupAITech1AmmunitionTech();
  setupAITech2ArmourTech();
  setupAITech3EngineTech();
  setupAITech4EfficiencyTech();
  // Tech5 was a tech that was removed, so it is intentionally missing.
  // Tech6 reads faction[1] and faction[2], so it must run after both
  // setupAITech1AmmunitionTech() and setupAITech2ArmourTech().
  setupAITech6CombatTech();
  setupAITech7CooldownTech();

  // A race with a table of its own takes it in place of its faction's. Its
  // mods name every file they change, stock ones included, so none is re-aimed
  // by cell. See galaxy.md, "Replicate stars".
  var raceTechs = {};
  raceTechs[replicateStars.RACE] = _.map(replicateTech, function (mods) {
    return mods && gwoCard.stockOnly(mods);
  });

  // Each mod names its buff, as a card's mod names its card. See specs.md, "The
  // tech file".
  var granted = function (loadout, techs, buffs) {
    _.forEach(buffs, function (buff) {
      loadout = loadout.concat(
        _.map(techs[buff] || [], function (mod) {
          return _.assign({}, mod, { card: "buff " + buff });
        })
      );
    });
    return loadout;
  };

  // The spec mods an AI's recorded buffs grant: a Cluster AI's commander mods
  // first, then the faction's or race's tech per buff index. Built per launch
  // from the live tables, so a rebalance reaches wars in progress. An index
  // with no tech (a v5.11.0 save can carry a 5) grants nothing. See galaxy.md.
  // Tech aimed at the Angel and Colonel belongs to an MLA Cluster, whose Sub
  // Commanders they are. Any other Cluster army fields neither, and without
  // the conversion mods pinning them the multipliers would expand by cell
  // onto the race's fabbers. See race-conventions.md.
  var clusterSubCommanderFiles = inventory.clusterSubCommanders.concat(
    inventory.clusterCommanderAmmo
  );

  var loadoutFor = function (faction, buffs, isCluster, race) {
    if (Object.prototype.hasOwnProperty.call(raceTechs, race)) {
      return granted([], raceTechs[race], buffs);
    }
    var loadout = granted(
      isCluster ? gwoCluster.clusterCommanderMods.slice() : [],
      factionTechs[faction] || [],
      buffs
    );
    if (!isCluster && faction === gwoAI.CLUSTER_FACTION) {
      loadout = _.reject(loadout, function (mod) {
        return _.includes(clusterSubCommanderFiles, mod.file);
      });
    }
    return loadout;
  };

  return {
    factionTechs: factionTechs,
    raceTechs: raceTechs,
    loadoutFor: loadoutFor,
  };
});
