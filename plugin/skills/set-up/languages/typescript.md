# TypeScript

## Rules

- `strict` on. No `any`; use `unknown` and narrow.
- Named exports only.

## Tools

Offer these combinations:

- pnpm, ESLint, Vitest (default)
- pnpm, Biome, Vitest
- npm, ESLint, Jest

## Commands

`<run>` is `pnpm exec` for pnpm and `npx` for npm.

- Format: `<run> prettier --write .`, or `<run> biome format --write .` with Biome
- Typecheck: `<run> tsc --noEmit`
- Lint: `<run> eslint .`, or `<run> biome lint .` with Biome
- Test one: `<run> vitest run <file>`, or `<run> jest <file>` with Jest
- Test all: `<run> vitest run`, or `<run> jest` with Jest
