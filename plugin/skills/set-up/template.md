<!--
Template for a project's CLAUDE.md. Replace each {{slot}} using the options below, and remove this comment.

{{docstring rule}}
- Application: One-line docstring only when it states what the signature can't: input format, return shape, or key/complex behaviour.
- Library: Docstring every public item. Elsewhere, one-line docstring only when it states what the signature can't.

{{testing rule}}
- Non-obvious only: Cover non-obvious behaviour, gotchas, edge cases and side effects, not obvious code.
- All behaviour: Cover all new or changed behaviour.
- None yet: No tests yet. Don't add any unless the developer asks.

{{ask first}}
- List the selected items on one line. If none were selected, remove the whole section.

{{commit style}}
- /caveman-commit: Commit using the `/caveman-commit` skill.
- Conventional Commits: Use Conventional Commits, e.g. `feat: add <feature>`.
- Plain: Write commit subjects in the imperative, e.g. `Add <feature>`.

{{attribution rule}}
- None: No AI attribution in commits or PRs.
- Keep: Remove this line.
-->
# CLAUDE.md

{{project description}} Spec: `docs/spec.md`. Working files: `.agent-temp/<branch>/`.

## Commands

{{commands}}

## Principles

These are judgement calls.

- Write the least code and documentation that does the job.
- Explicit over clever.

## Style

- Comment only the non-obvious; don't restate the code.
- {{docstring rule}}
- Keep modules small, with one responsibility.
- Locally used helpers can stay in the module.
- Split complex modules into nested submodules.
{{language rules}}

## Testing

- {{testing rule}}

## Ask first

- {{ask first}}

## Workflow

This project uses the Ariad plugin. The developer runs the skills; don't start them yourself.

- Plan: `/grill` → `/to-spec` → `/to-tasks`
- Build: `/implement <task>` (runs `/review` → `/respond auto` → `/walkthrough`) → review in Ariad → `/respond` → `/finish-up`
- Ship: `/to-pr`
- Leave work uncommitted until `/finish-up`.

## Git

- Branch off `main` as `<type>-<description>`, e.g. `feat-add-<feature>`, `fix-<bug-description>`. No `/` in branch names.
- Commit only through `/finish-up` or when the developer asks.
- {{commit style}}
- {{attribution rule}}
- Don't push or open a PR unless the developer asks. Running `/to-pr` counts as asking.
- PR review is between developers. Agents only help if a developer asks.
