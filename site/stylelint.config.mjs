// Semantic CSS linting only; oxfmt owns formatting.
export default {
  extends: ["stylelint-config-standard"],
  rules: {
    "no-descending-specificity": null,
    "custom-property-empty-line-before": null,
    "hue-degree-notation": null,
    // would lowercase font-family names such as Menlo
    "value-keyword-case": null,
  },
  overrides: [
    // Scoped <style> blocks in components, via postcss-html. :global() is not a
    // pseudo-class stylelint knows, and oxfmt owns the blank lines here.
    {
      files: ["**/*.astro"],
      customSyntax: "postcss-html",
      rules: {
        "selector-pseudo-class-no-unknown": [true, { ignorePseudoClasses: ["global"] }],
        "rule-empty-line-before": null,
        "at-rule-empty-line-before": null,
      },
    },
  ],
};
