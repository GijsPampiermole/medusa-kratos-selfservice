import next from "eslint-config-next"

// ESLint 9 flat config. `next lint` was removed in Next 16; linting now runs
// through the ESLint CLI (`eslint .`). eslint-config-next's default export is
// the flat-config array (core-web-vitals + TypeScript rules).
export default [
  {
    ignores: [
      ".next/**",
      "dist/**",
      "node_modules/**",
      "design-system/build/**",
      "cypress/**",
      // Static design-reference mockups (PNGs + standalone JSX/HTML), not part
      // of the app build and not imported anywhere.
      "claude-design/**",
      "rollup.config.js",
    ],
  },
  ...next,
  {
    rules: {
      // New in Next 16's react-hooks plugin (v6). It flags a long-standing,
      // working pattern in the sign-in forms (seeding local state from the
      // Kratos flow nodes inside an effect). Kept as a warning so the upgrade
      // PR stays focused; modernising these effects is a separate task.
      "react-hooks/set-state-in-effect": "warn",
    },
  },
]
