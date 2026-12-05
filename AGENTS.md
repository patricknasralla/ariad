# AGENTS.md

Ariad: guided review of agent-written code. Two halves: a VS Code extension (`src/`, `webview/`) that steps a reviewer through a walkthrough and collects comments for the agent, and the agent skills that write walkthroughs and respond to reviews, shipped as the `ariad` Claude Code plugin in `plugin/`. Spec: `docs/spec.md`. Working files: `.agent-temp/<branch>/`.

## Commands

- Format: `npx biome format --write .`
- Typecheck: `npx tsc --noEmit`
- Lint: `npx biome lint .`
- Test one: `npx vitest run <file>`
- Test all: `npx vitest run`
- Extension tests: `npx vscode-test`
- Package: `npx @vscode/vsce package`

## Principles

These are judgement calls.

- Write the least code and documentation that does the job.
- Explicit over clever.

## Style

- Comment only the non-obvious; don't restate the code.
- Docstring only when it states what the signature can't: input format, return shape, or key/complex behaviour. One line where possible; longer when needed.
- Keep modules small, with one responsibility.
- Locally used helpers can stay in the module.
- Split complex modules into nested submodules.
- `strict` on. No `any`; use `unknown` and narrow.
- Named exports only.
- Core logic (walkthrough parsing, anchor resolution, review model and rendering) never imports `vscode`, so Vitest can test it without the extension host.
- Stable VS Code APIs only: no proposed APIs, and no hard dependency on Microsoft-only extensions. Keep `engines.vscode` at the lowest version that provides the APIs used.

## Testing

- Cover non-obvious behaviour, gotchas, edge cases and side effects, not obvious code.
- Unit tests go in a `__test__/` folder beside the code they test: `src/core/walkthrough/parse.ts` → `src/core/walkthrough/__test__/parse.test.ts`. Test-only fixtures go in `__test__/fixtures/` beside the module they exercise; other tests reference them there. Extension tests stay in `test/extension/`.

## Ask first

- Adding a dependency, changing a schema, changing a public API.

## Workflow

This project uses the Ariad plugin. The developer runs the skills; don't start them yourself.

- Plan: `/grill` → `/to-spec` → `/to-tasks`
- Build: `/implement <task>` (runs `/review` → `/respond auto` → `/walkthrough`) → review in Ariad → `/respond` → `/finish-up`
- Ship: `/to-pr`
- Leave work uncommitted until `/finish-up`.

## Git

- Branch off `main` as `<type>-<description>`, e.g. `feat-add-<feature>`, `fix-<bug-description>`. No `/` in branch names.
- `main` is the default branch for agents and every PR's base. `release` is set as GitHub's default branch only so users install from it; it takes release PRs alone. Never target, push to or open a PR against `release`.
- Commit only through `/finish-up` or when the developer asks.
- Commit using the `/caveman-commit` skill.
- Don't push or open a PR unless the developer asks. Running `/to-pr` counts as asking.
- PR review is between developers. Agents only help if a developer asks.

## Contracts and versions

- `plugin/skills/walkthrough/format.md` owns the walkthrough schema, and `src/core/walkthrough/parse.ts` parses it. Change them together: a schema-major bump in `format.md` without the matching `SCHEMA_MAJOR` fails the version-sync test, `src/core/walkthrough/__test__/schema-version.test.ts`.
- `plugin/skills/walkthrough/check.mjs` is the parser bundled for the skills, and is committed. Rebuild it with `npm run build:check` after changing the parser; `src/cli/__test__/check-walkthrough.test.ts` fails while it's stale.
- The skills release (`plugin/.claude-plugin/plugin.json`) and extension release (`package.json`) share one version, bumped together on release: see Releasing in `CONTRIBUTING.md`. The walkthrough schema (`format.md`) and review file (its JSON `version`) are versioned independently.
