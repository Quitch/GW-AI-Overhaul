// PA renders its UI with CEF (Chromium 150) and drops CSS it cannot parse
// without a warning. The plugin checks declarations against caniuse for
// .browserslistrc; the lists below hold what Chromium 150 drops that caniuse
// does not track. See docs/constraints.md.

export default {
  extends: ["stylelint-config-standard"],
  plugins: ["stylelint-no-unsupported-browser-features"],
  rules: {
    "plugin/no-unsupported-browser-features": [
      true,
      {
        severity: "error",
        ignorePartialSupport: false,
      },
    ],

    // Relaxed so the shipped CSS, written for Chrome 40, passes unchanged.
    "alpha-value-notation": "number",
    "color-function-alias-notation": null,
    "color-function-notation": "legacy",
    "declaration-block-no-redundant-longhand-properties": [
      true,
      { ignoreShorthands: ["inset", "overflow"] },
    ],
    "property-no-vendor-prefix": [
      true,
      {
        ignoreProperties: [
          "/^-webkit-animation/",
          "-webkit-filter",
          "/^-webkit-mask/",
        ],
      },
    ],

    "at-rule-disallowed-list": [
      "custom-media",
      "custom-selector",
      "document",
      "viewport",
    ],
    "property-disallowed-list": [
      "line-clamp",
      "-webkit-backdrop-filter",
      "-webkit-hyphens",
      "/^-webkit-mask-(border|mode|type)/",
      "-webkit-overflow-scrolling",
      "-webkit-text-decoration-color",
    ],
    "function-disallowed-list": ["constant", "cross-fade", "element"],
    "selector-pseudo-class-disallowed-list": [
      "local-link",
      "matches",
      "target-within",
    ],
    "declaration-property-value-disallowed-list": {
      position: ["-webkit-sticky"],
    },
    // --fix unprefixes -webkit-linear-gradient(0deg, ...) without converting
    // the angle, which turns the gradient.
    "value-no-vendor-prefix": [true, { disableFix: true }],

    "selector-class-pattern": [
      "^([a-z][a-z0-9]*)((_|-)[a-z0-9]+)*$",
      {
        message: (selector) =>
          `Expected class selector "${selector}" to be kebab-case or snake_case`,
      },
    ],
    "selector-id-pattern": [
      "^([a-z][a-z0-9]*)((_|-)[a-z0-9]+)*$",
      {
        message: (selector) =>
          `Expected id selector "${selector}" to be kebab-case or snake_case`,
      },
    ],
  },
};
