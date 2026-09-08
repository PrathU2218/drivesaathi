import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,
  {
    rules: {
      // This preview rule (from the React Compiler eslint plugin, bundled
      // via eslint-config-next) flags two patterns this codebase uses
      // deliberately and correctly: (1) SSR-safe hydration of persisted
      // preferences from localStorage/matchMedia after mount — there is no
      // render-time alternative, since `window` doesn't exist on the
      // server; and (2) clearing dependent-select state (e.g. resetting the
      // district list when the state changes) so stale options are never
      // shown. Both are standard, intentional effect usage, not accidental
      // cascading renders.
      "react-hooks/set-state-in-effect": "off",
    },
  },
  // Override default ignores of eslint-config-next.
  globalIgnores([
    // Default ignores of eslint-config-next:
    ".next/**",
    "out/**",
    "build/**",
    "next-env.d.ts",
  ]),
]);

export default eslintConfig;
