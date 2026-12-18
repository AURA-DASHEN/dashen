import firebaseRulesPlugin from "@firebase/eslint-plugin-security-rules";

export default [
  {
    ignores: ["dist/**/*", "node_modules/**/*", "release-win/**/*"],
  },
  firebaseRulesPlugin.configs["flat/recommended"],
];
