// ESLint flat config (ESLint 9) using Next.js' recommended rules.
// `npm run lint` uses it. Production builds skip lint (next.config.ts → eslint.ignoreDuringBuilds) so a style
// warning can never block a deploy; type errors still fail the build.
import { dirname } from "path";
import { fileURLToPath } from "url";
import { FlatCompat } from "@eslint/eslintrc";

const compat = new FlatCompat({ baseDirectory: dirname(fileURLToPath(import.meta.url)) });

const config = [
  { ignores: [".next/**", "node_modules/**", "public/**", "scripts/**", "prisma/**", "next-env.d.ts"] },
  ...compat.extends("next/core-web-vitals", "next/typescript"),
  {
    rules: {
      // a leading underscore marks a value that is deliberately unused (e.g. a field split off with ...rest)
      "@typescript-eslint/no-unused-vars": ["error", { argsIgnorePattern: "^_", varsIgnorePattern: "^_", caughtErrorsIgnorePattern: "^_", ignoreRestSiblings: true }],
    },
  },
];

export default config;
