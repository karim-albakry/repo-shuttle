module.exports = {
  env: {
    es6: true,
    node: true,
    jest: true,
  },
  extends: [
    "airbnb-base",
    "plugin:import/errors",
    "plugin:import/warnings",
    "plugin:prettier/recommended",
  ],
  parserOptions: {
    ecmaVersion: 2022,
    sourceType: "module",
  },
  rules: {
    "no-console": "off",
    "import/no-unresolved": "error",
    "import/named": "error",
    "import/default": "error",
    "import/namespace": "error",
    "import/export": "error",
    // Working copies use CRLF when core.autocrlf is true; the index stays LF.
    "prettier/prettier": ["error", { endOfLine: "auto" }],
  },
};
