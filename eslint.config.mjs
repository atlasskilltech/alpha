import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,
  {
    // Pages read browser-only values (window, localStorage, media queries) after mount.
    rules: { "react-hooks/set-state-in-effect": "warn" },
  },
  {
    // The ported pages use plain <a> links like the original site; src/legacy/Motion.tsx plays the
    // curtain transition on them and then navigates with the Next.js router.
    files: ["src/legacy/**"],
    rules: { "@next/next/no-html-link-for-pages": "off" },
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
