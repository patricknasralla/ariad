# CLAUDE.md

Ariad: a VS Code extension for taking guided code reviews from code-skills walkthrough files, and leaving comments for the agent. Spec: `docs/spec.md`. Working files: `.agent-temp/<branch>/`.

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

## Ask first

- Adding a dependency, changing a schema, changing a public API.

## Workflow

This project uses the code-skills plugin. The developer runs the skills; don't start them yourself.

- Plan: `/grill` → `/to-spec` → `/to-tasks`
- Build: `/implement <task>` → (`/walkthrough`) → `reviewy` → `/review` → `/respond` → `/finish-up`
- Ship: `/to-pr`
- Leave work uncommitted until `/finish-up`, because `reviewy` only shows changes against `HEAD`.

## Git

- Branch off `main` as `<type>-<description>`, e.g. `feat-add-<feature>`, `fix-<bug-description>`. No `/` in branch names.
- Commit only through `/finish-up` or when the developer asks.
- Commit using the `/caveman-commit` skill.
- Don't push or open a PR unless the developer asks. Running `/to-pr` counts as asking.
- PR review is between developers. Agents only help if a developer asks.
