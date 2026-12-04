import js from "@eslint/js";
import globals from "globals";
import reactHooks from "eslint-plugin-react-hooks";
import tseslint from "typescript-eslint";

export default tseslint.config(
  {
    ignores: [
      ".next/**",
      "dist/**",
      "node_modules/**",
      "qa-artifacts/**",
      "test-results/**",
      "playwright-report/**",
      "_assets_src/**",
      "archive/**",
      "public/draco/**",
      "public/models/**",
      "public/textures/**",
      "public/hdri/**",
      // Vendored third-party bundle (copied verbatim from node_modules/maplibre-gl/dist;
      // see tests/unit/maplibre-security-config.test.ts) — not project source.
      "public/maplibre-gl-worker.mjs",
      "scripts/_*_shots/**",
      "scripts/blender/__pycache__/**",
      "scripts/blender/**/__pycache__/**",
    ],
  },
  js.configs.recommended,
  ...tseslint.configs.recommended,
  {
    files: ["**/*.{js,jsx,mjs,ts,tsx}"],
    languageOptions: {
      ecmaVersion: "latest",
      sourceType: "module",
      globals: {
        ...globals.browser,
        ...globals.node,
      },
      parserOptions: {
        ecmaFeatures: { jsx: true },
      },
    },
    plugins: {
      "react-hooks": reactHooks,
    },
    rules: {
      ...reactHooks.configs.recommended.rules,
      "no-unused-vars": "off",
      "@typescript-eslint/no-unused-vars": [
        "error",
        {
          varsIgnorePattern: "^[A-Z_]",
          argsIgnorePattern: "^_",
        },
      ],
    },
  },
);
