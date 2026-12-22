define(["coui://ui/mods/com.pa.quitch.gwaioverhaul/shared/units.js"], function (
  gwoUnit
) {
  var orderOfOperations = function (mods) {
    var operationsContainer = {};
    operationsContainer.otherOperations = [];
    // clone leads because it is the only op that creates a spec id, so every
    // other op has to be able to name the result. See specs.md.
    var orderedOperations = [
      "clone",
      "replace",
      "multiplyOrCreate",
      "multiply",
      "add",
    ];

    _.forEach(mods, function (mod) {
      var operationName = mod.op;
      var isOrderedOperation = _.includes(orderedOperations, operationName);

      if (!operationsContainer[operationName] && isOrderedOperation) {
        operationsContainer[operationName] = [];
      }

      if (isOrderedOperation) {
        operationsContainer[operationName].push(mod);
      } else {
        operationsContainer.otherOperations.push(mod);
      }
    });

    var orderedMods = [];
    _.forEach(orderedOperations, function (operation) {
      if (operationsContainer[operation]) {
        orderedMods = orderedMods.concat(operationsContainer[operation]);
      }
    });
    orderedMods = orderedMods.concat(operationsContainer.otherOperations);

    return orderedMods;
  };

  // Spec arrays are complete lists, so a derived array replaces the base's
  // outright. _.merge would splice them index-by-index. See specs.md.
  function replaceArrays(destVal, srcVal) {
    if (_.isArray(srcVal)) {
      return _.cloneDeep(srcVal);
    }
    // Undefined falls through to _.merge's default, so objects still merge
    // key-by-key, which is what `events` and `audio` want.
  }

  var flattenBaseSpecs = function (spec, specs, tag) {
    var visited = {};

    function resolve(spec) {
      if (!Object.prototype.hasOwnProperty.call(spec, "base_spec")) {
        return _.cloneDeep(spec);
      }

      var baseKey = spec.base_spec + tag;
      var base = specs[baseKey];
      if (!base) {
        baseKey = spec.base_spec;
        base = specs[baseKey];
        if (!base) {
          console.warn(
            'flattenBaseSpecs: base_spec "' +
              spec.base_spec +
              '" not found in specs (checked "' +
              spec.base_spec +
              tag +
              '" and "' +
              spec.base_spec +
              '") - dropping base_spec reference and returning spec as-is.'
          );
          return _.cloneDeep(_.omit(spec, "base_spec"));
        }
      }

      if (visited[baseKey]) {
        console.warn(
          'flattenBaseSpecs: circular base_spec reference detected at "' +
            baseKey +
            '" - stopping inheritance here.'
        );
        return _.cloneDeep(_.omit(spec, "base_spec"));
      }
      visited[baseKey] = true;

      var specCopy = _.omit(spec, "base_spec");
      var flattenedSpec = resolve(base);

      // No cloneDeep needed: _.merge does not mutate its arguments, and
      // replaceArrays clones every array it returns.
      return _.merge({}, flattenedSpec, specCopy, replaceArrays);
    }

    return resolve(spec);
  };

  function isNullish(value) {
    return value === undefined || value === null;
  }

  // "+" appends, a numeric string indexes. See specs.md, "Path segments".
  function isIndexLike(segment) {
    return (
      segment === "+" || (segment !== "" && !Number.isNaN(Number(segment)))
    );
  }

  function isSelector(segment) {
    return _.startsWith(segment, "[");
  }

  // "[layer=<layer>,channel=<channel>]", or undefined for any other form.
  function parseSelector(segment) {
    if (!_.endsWith(segment, "]")) {
      return undefined;
    }
    var pairs = _.map(segment.slice(1, -1).split(","), function (pair) {
      return pair.split("=");
    });
    var isValid =
      pairs.length === 2 &&
      _.every(pairs, function (pair, index) {
        return (
          pair.length === 2 &&
          pair[0] === ["layer", "channel"][index] &&
          pair[1] !== ""
        );
      });
    return isValid ? { layer: pairs[0][1], channel: pairs[1][1] } : undefined;
  }

  // A mod that writes into navigation and a later one that removes the value
  // leave it empty, which marks a structure as mobile. See specs.md.
  function pruneEmptyNavigation(spec) {
    if (!_.isPlainObject(spec) || !_.isPlainObject(spec.navigation)) {
      return;
    }
    // JSON serialisation drops undefined values, so only a surviving one counts.
    var hasSerialisableValue = _.some(spec.navigation, function (value) {
      return value !== undefined;
    });
    if (!hasSerialisableValue) {
      delete spec.navigation;
    }
  }

  return {
    // recorder is optional: it is told of each base_spec flattened and each
    // value written. See specs.md, "The tech file".
    mod: function (specs, mods, specTag, recorder) {
      var taggedIdOf = function (specId) {
        return _.find([specId, specId + specTag], function (id) {
          return Object.prototype.hasOwnProperty.call(specs, id);
        });
      };

      var load = function (specId) {
        var taggedId = taggedIdOf(specId);
        if (_.isUndefined(taggedId)) {
          return;
        }
        var result = specs[taggedId];
        if (
          result &&
          Object.prototype.hasOwnProperty.call(result, "base_spec")
        ) {
          if (recorder) {
            recorder.flatten(taggedId);
          }
          specs[taggedId] = result = flattenBaseSpecs(result, specs, specTag);
        }
        return result;
      };

      var ops = {
        multiply: function (attribute, value) {
          if (attribute === undefined) {
            return attribute;
          }
          if (!_.isNumber(attribute)) {
            console.warn(
              "multiply: attribute is not a number. Leaving unchanged: " +
                JSON.stringify(attribute)
            );
            return attribute;
          }
          return attribute * value;
        },
        add: function (attribute, value) {
          if (
            !_.isNumber(attribute) &&
            !_.isString(attribute) &&
            !isNullish(attribute)
          ) {
            console.warn(
              "add: attribute is not a number, string, or nullish. Leaving unchanged: " +
                JSON.stringify(attribute)
            );
            return attribute;
          } else if (isNullish(attribute)) {
            return value;
          }
          return attribute + value;
        },
        replace: function (attribute, value) {
          return value;
        },
        merge: function (attribute, value) {
          if (!_.isPlainObject(attribute)) {
            console.warn(
              "merge: attribute is not an object. Leaving unchanged: " +
                JSON.stringify(attribute)
            );
            return attribute;
          }
          return _.assign({}, attribute, value);
        },
        push: function (attribute, value) {
          if (!_.isArray(attribute)) {
            attribute = isNullish(attribute) ? [] : [attribute];
          }
          if (_.isArray(value)) {
            attribute = attribute.concat(value);
          } else {
            attribute.push(value);
          }
          return attribute;
        },
        clone: function (attribute, value) {
          if (isNullish(attribute)) {
            console.warn(
              "clone: attribute is missing or null. Not creating " +
                JSON.stringify(value + specTag)
            );
            return attribute;
          }
          var loaded = _.isString(attribute) ? load(attribute) : attribute;
          if (loaded) {
            loaded = _.cloneDeep(loaded);
          }
          specs[value + specTag] = loaded !== undefined ? loaded : attribute;
          return attribute;
        },

        tag: function (attribute) {
          if (!_.isString(attribute)) {
            console.warn(
              "tag: attribute is not a string. Leaving unchanged: " +
                JSON.stringify(attribute)
            );
            return attribute;
          }
          var jsonIndex = attribute.lastIndexOf(".json");
          if (jsonIndex === -1) {
            console.warn(
              "tag: attribute does not contain '.json'. Leaving unchanged: " +
                attribute
            );
            return attribute;
          }
          // Rewrites the suffix rather than appending one. The op ordering
          // leaves no `replace` between two cards' `tag`s on a shared path,
          // so the second sees a value the first already tagged. See specs.md.
          var cleanAttribute = attribute.slice(0, jsonIndex + 5);
          return cleanAttribute + specTag;
        },
        pull: function (attribute, value) {
          if (!_.isArray(attribute)) {
            attribute = isNullish(attribute) ? [] : [attribute];
          }
          var args = [attribute, value];
          if (_.isArray(value)) {
            args = [attribute].concat(value);
          }
          return _.pull.apply(null, args);
        },
        // GWO addition: substitutes within a string spec value, which the base ops
        // cannot do - they replace the whole value. Takes [from, to]; a bare value
        // means "delete every occurrence".
        wipe: function (attribute, value) {
          if (!_.isString(attribute)) {
            attribute = isNullish(attribute) ? "" : attribute.toString();
          }
          if (!_.isArray(value)) {
            value = [value, ""];
          }
          return attribute.split(value[0]).join(value[1]);
        },
        // GWO addition, the counterpart to push. A string value goes in front of
        // a string target, so a buildable_types expression stays a string.
        prepend: function (attribute, value) {
          if (_.isString(attribute) && _.isString(value)) {
            return value + attribute;
          }
          if (!_.isArray(attribute)) {
            attribute = isNullish(attribute) ? [] : [attribute];
          }
          if (_.isArray(value)) {
            return value.concat(attribute);
          }
          attribute.unshift(value);
          return attribute;
        },
        multiplyOrCreate: function (attribute, value) {
          if (!_.isNumber(attribute) && !isNullish(attribute)) {
            console.warn(
              "multiplyOrCreate: attribute is not a number or nullish. Leaving unchanged: " +
                JSON.stringify(attribute)
            );
            return attribute;
          }
          return _.isNumber(attribute) ? attribute * value : value;
        },
      };

      // A brake of -1 stops a unit at once. Scaling a value that is not
      // positive cannot make it faster, so it is left. See specs.md, "Scaling
      // movement".
      var instantPaths = {
        "navigation.brake": true,
        "navigation.acceleration": true,
      };
      var keepsInstant = function (mod, attribute) {
        return (
          mod.op === "multiply" &&
          instantPaths[mod.path] === true &&
          _.isNumber(attribute) &&
          attribute <= 0
        );
      };
      var applyOp = function (mod, attribute) {
        if (keepsInstant(mod, attribute)) {
          return attribute;
        }
        return ops[mod.op](attribute, _.cloneDeep(mod.value));
      };

      // clone writes to `specs`. Every other op only returns a value, so a
      // pathless mod for it is a no-op. See specs.md.
      var opsWithoutPath = {
        clone: true,
      };

      // These return a missing target unchanged, so a container made on the
      // way to one would be left behind empty. See specs.md.
      var opsThatDoNotCreate = {
        multiply: true,
        tag: true,
        clone: true,
      };

      // The mods a path's first selector stands for: one per matching item,
      // its index in place of the selector. Only reads, so no match writes
      // nothing. Undefined when the path has no selector. See specs.md.
      var resolveSelector = function (mod, spec) {
        var segments = (mod.path || "").split(".");
        var at = _.findIndex(segments, isSelector);
        if (at === -1) {
          return undefined;
        }
        var selector = parseSelector(segments[at]);
        if (!selector) {
          console.error("Invalid selector in mod " + JSON.stringify(mod));
          return [];
        }
        var items = spec;
        _.forEach(segments.slice(0, at), function (segment) {
          items =
            _.isObject(items) &&
            Object.prototype.hasOwnProperty.call(items, segment)
              ? items[segment]
              : undefined;
          if (_.isString(items)) {
            items = load(items);
          }
          return items !== undefined;
        });
        if (!_.isArray(items)) {
          return [];
        }
        return _.reduce(
          items,
          function (resolved, item, index) {
            if (
              _.isObject(item) &&
              item.layer === selector.layer &&
              item.channel === selector.channel
            ) {
              var path = segments.slice();
              path[at] = String(index);
              resolved.push(_.assign({}, mod, { path: path.join(".") }));
            }
            return resolved;
          },
          []
        );
      };

      var applyMod = function (mod) {
        var spec = load(mod.file);
        if (!spec) {
          return console.warn(
            "Warning: File not found in mod " + JSON.stringify(mod)
          );
        }
        if (!Object.prototype.hasOwnProperty.call(ops, mod.op)) {
          return console.error(
            "Invalid operation in mod " + JSON.stringify(mod)
          );
        }

        var resolved = resolveSelector(mod, spec);
        if (resolved) {
          _.forEach(resolved, applyMod);
          return;
        }

        // Captured before the path walk reassigns `spec` to a nested container.
        // pruneEmptyNavigation needs the file's top-level spec.
        var rootSpec = spec;
        // The file the walk is in, and the path walked inside it.
        var walked = { file: mod.file, path: [] };

        var originalPath = (mod.path || "").split(".");
        var path = originalPath.slice().reverse();

        var reportError = function (error, step) {
          // The whole spec is left out: one line, and the mod names its file.
          console.error(
            error +
              " at " +
              originalPath.slice(0, -path.length).join(".") +
              ", found " +
              JSON.stringify(spec[step]) +
              ", mod " +
              JSON.stringify(mod)
          );
        };

        // Not cloned: opDefaults is fresh per applyMod call, and only the leaf
        // reads it, so two spec locations can never alias one object.
        var opDefaults = {
          push: [],
          pull: [],
          merge: {}, // merge's own check treats {} as a valid empty base
        };

        // A missing intermediate segment needs a traversable container: an
        // array when the next segment indexes into it, otherwise a plain object.
        var traversableFor = function (nextSegment) {
          return isIndexLike(nextSegment) ? [] : {};
        };

        var cookArrayStep = function (step, op) {
          if (step === "+") {
            spec.push({});
            return spec.length - 1;
          }
          step = Number(step);
          // An index into an array with no element there yet.
          if (
            !op &&
            !Number.isNaN(step) &&
            !Object.prototype.hasOwnProperty.call(spec, step)
          ) {
            spec[step] = traversableFor(path[path.length - 1]);
          }
          return step;
        };

        var cookObjectStep = function (step, op) {
          if (
            !path.length ||
            Object.prototype.hasOwnProperty.call(spec, step)
          ) {
            return step;
          }
          // Intermediate segments (op undefined) always need a container. The
          // leaf must instead see a real "missing" signal, so multiplyOrCreate
          // and friends can tell absent from present.
          if (!op) {
            spec[step] = traversableFor(path[path.length - 1]);
          } else if (Object.prototype.hasOwnProperty.call(opDefaults, op)) {
            spec[step] = opDefaults[op];
          } else {
            spec[step] = undefined;
          }
          return step;
        };

        var cookStep = function (step, op) {
          return _.isArray(spec)
            ? cookArrayStep(step, op)
            : cookObjectStep(step, op);
        };

        // Whether cookStep would have to make `step`.
        var isMissing = function (step) {
          if (!_.isArray(spec)) {
            return !Object.prototype.hasOwnProperty.call(spec, step);
          }
          var index = Number(step);
          return (
            step === "+" ||
            (!Number.isNaN(index) &&
              !Object.prototype.hasOwnProperty.call(spec, index))
          );
        };

        // The op still sees undefined, so tag warns.
        var stopsAt = function (step) {
          if (!opsThatDoNotCreate[mod.op] || !isMissing(step)) {
            return false;
          }
          ops[mod.op](undefined, mod.value);
          return true;
        };

        var stepInto = function (level) {
          if (_.isString(spec[level])) {
            var newSpec = load(spec[level]);
            if (!newSpec) {
              reportError("Undefined mod spec encountered,", level);
              return false;
            }
            walked = { file: spec[level], path: [] };
            spec = newSpec;
          } else if (_.isObject(spec[level])) {
            walked.path.push(level);
            spec = spec[level];
          } else {
            reportError("Invalid attribute encountered,", level);
            return false;
          }
          return true;
        };

        var writeLeaf = function (leaf) {
          var before = recorder && _.cloneDeep(spec[leaf]);
          // A card's descriptor is shared by every spec set built from the
          // inventory, so no op may store its value. See specs.md.
          spec[leaf] = applyOp(mod, spec[leaf]);
          if (recorder) {
            recorder.write(
              mod,
              taggedIdOf(walked.file),
              walked.path.concat(leaf).join("."),
              before,
              spec[leaf]
            );
          }
        };

        while (path.length > 1) {
          if (stopsAt(path[path.length - 1])) {
            return;
          }
          if (!stepInto(cookStep(path.pop()))) {
            return;
          }
        }

        if (path.length && path[0]) {
          if (stopsAt(path[0])) {
            return;
          }
          writeLeaf(cookStep(path[0], mod.op));
        } else if (opsWithoutPath[mod.op]) {
          ops[mod.op](spec, mod.value);
        } else {
          console.error(
            "Invalid mod: op '" +
              mod.op +
              "' requires a path, but none was given: " +
              JSON.stringify(mod)
          );
        }

        if (originalPath[0] === "navigation") {
          pruneEmptyNavigation(rootSpec);
        }
      };

      // Time ammo has no cost, so a cut only shortens the refill, and a
      // carpet_fire volley that never empties ignores orders. See specs.md.
      var cutsTimeAmmo = function (mod) {
        var spec = mod.ammoCost && load(mod.file);
        return !!spec && spec.ammo_source === "time";
      };

      var orderedMods = orderOfOperations(mods);
      _.forEach(orderedMods, function (mod) {
        try {
          if (!cutsTimeAmmo(mod)) {
            applyMod(mod);
          }
        } catch (e) {
          console.error(
            "specs.mod: applyMod threw, skipping mod " +
              JSON.stringify(mod) +
              ": " +
              ((e && e.stack) || e)
          );
        }
      });
    },
    // Files a card lends to a unit that does not already reference them. Without
    // an entry here the tagged copy never exists, so the card's `tag` op would
    // point at a missing spec. See specs.md.
    additionalSpecs: [
      gwoUnit.artemisWeapon,
      gwoUnit.boomWeapon,
      gwoUnit.bumblebeeWeapon,
      gwoUnit.colonelWeapon,
      gwoUnit.fireflyAmmo,
      gwoUnit.fireflyWeapon,
      gwoUnit.flakWeapon,
      gwoUnit.gilEBeam,
      gwoUnit.holkinsWeapon,
      gwoUnit.mendBuildArm,
      gwoUnit.orcaTorpedo,
      gwoUnit.orcaTorpedoAmmo,
      gwoUnit.skitterAmmo,
      gwoUnit.skitterWeapon,
      gwoUnit.stitchBuildArm,
      gwoUnit.stormWeapon,
      gwoUnit.sxxWeapon,
      gwoUnit.typhoonWeapon,
      gwoUnit.umbrellaBeam,
    ],
  };
});
