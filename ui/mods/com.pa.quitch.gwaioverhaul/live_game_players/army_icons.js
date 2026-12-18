(function () {
  try {
    var icons = ko.observable({});

    var iconOf = function (army) {
      return army ? icons()[army.id] : undefined;
    };

    ko.bindingHandlers.gwoArmyOutline = {
      update: function (element, valueAccessor) {
        var icon = iconOf(ko.unwrap(valueAccessor()));
        var replaced = ko.utils.domData.get(element, "gwoReplacedSrc");
        if (icon) {
          if (_.isUndefined(replaced)) {
            ko.utils.domData.set(
              element,
              "gwoReplacedSrc",
              element.getAttribute("src")
            );
          }
          element.setAttribute("src", icon.outline);
        } else if (!_.isUndefined(replaced)) {
          if (replaced === null) {
            element.removeAttribute("src");
          } else {
            element.setAttribute("src", replaced);
          }
          ko.utils.domData.set(element, "gwoReplacedSrc", undefined);
        }
      },
    };

    // Important, to beat the race mods' !important mask classes.
    ko.bindingHandlers.gwoArmyFill = {
      update: function (element, valueAccessor) {
        var icon = iconOf(ko.unwrap(valueAccessor()));
        if (icon) {
          element.style.setProperty(
            "-webkit-mask-image",
            'url("' + icon.fill + '")',
            "important"
          );
        } else {
          element.style.removeProperty("-webkit-mask-image");
        }
      },
    };

    handlers.gwo_army_icons = function (payload) {
      icons(payload || {});
    };

    var appendBinding = function (elements, binding) {
      elements.attr("data-bind", function (index, existing) {
        return existing ? existing + ", " + binding : binding;
      });
    };

    // The race mods replace these elements and their bindings as their own
    // scripts load, so GWO's go on last, just before the panel binds.
    var stockApplyBindings = ko.applyBindings;
    var appended = false;
    ko.applyBindings = function () {
      if (!appended) {
        appended = true;
        appendBinding(
          $(".div_player_icon .outline img"),
          "gwoArmyOutline: $data"
        );
        appendBinding(
          $(".div_player_icon .player_masked"),
          "gwoArmyFill: $data"
        );
      }
      return stockApplyBindings.apply(this, arguments);
    };

    var stockSetup = model.setup;
    model.setup = function () {
      stockSetup.apply(this, arguments);
      api.Panel.query(api.Panel.parentId, "panel.invoke", [
        "gwoArmyIcons",
      ]).then(function (payload) {
        if (payload) {
          icons(payload);
        }
      });
    };
  } catch (e) {
    console.error(
      "Galactic War Overhaul (GWO): " + (e.stack || e.message || e)
    );
  }
})();
