# Walkthrough 3: Merge skills

- Version: 2.0
- Id: `3`
- Base: `f39eb84`
- Context: overview

## Summary

Ariad used to live in two repos: this VS Code extension, and the agent skills that write the walkthroughs it reads. They depend on each other both ways, so every contract change needed two coordinated PRs. This PR brings the 11 skills into this repo as a Claude Code plugin named `ariad`, served from a marketplace at the repo root, and adds a test that fails when the walkthrough schema in the skills and the extension's parser drift apart. The project rules move to a harness-neutral `AGENTS.md`, which the skills now read alongside `CLAUDE.md`, and `/set-up` generates the same pair for new repos. Finally, the repo is made ready to open source: an MIT licence, a README that doubles as the Marketplace listing, a short contributing guide, and both releases at `0.1.0`. The parts, in stop order: the plugin and marketplace, the schema version sync, how the skills find the project rules, this repo's own rules, and the open-source packaging.

```mermaid
flowchart TD
  m["[1] .claude-plugin/marketplace.json"] --> p["[1] plugin/.claude-plugin/plugin.json"]
  p --> f["[2] plugin/skills/walkthrough/format.md"]
  t["[2] src/core/walkthrough/schema-version.test.ts"] --> f
  t --> s["[2] src/core/walkthrough/parse.ts#SCHEMA_MAJOR"]
  p --> u["[3] plugin/skills/set-up/SKILL.md"]
  u -- generates --> a["[4] AGENTS.md"]
  c["[4] CLAUDE.md"] -- "@AGENTS.md" --> a
  k["[5] package.json"] --> r["[5] README.md"]
```

### Cross-cutting decisions

None.

### Manual tests

Load the plugin from the checkout with Claude Code, then package the extension, using the commands in the README and `AGENTS.md`.

```sh
claude --plugin-dir ./plugin
```

```sh
npx @vscode/vsce package
unzip -l ariad-0.1.0.vsix
```

1. In the `claude --plugin-dir ./plugin` session, type `/ariad:`; expect all 11 skills: `discuss`, `finish-up`, `grill`, `implement`, `respond`, `review`, `set-up`, `to-pr`, `to-spec`, `to-tasks`, `walkthrough`.
2. Run `claude plugin marketplace add ./` then `claude plugin install ariad@ariad`; expect the plugin to install as `ariad` version `0.1.0`.
3. Run the package command; expect no warnings about a missing licence or repository, and `ariad-0.1.0.vsix` written.
4. List the `.vsix`; expect `extension/LICENSE.txt` and `extension/readme.md`, and nothing under `plugin/`.
5. Open `package.json`; expect no missing-property warning on the `ariad.walkthrough` view.
6. Open `README.md` in VS Code's markdown preview; expect the flow block and skills table to render cleanly, the essay link to show as `[link tbd]`, the demo video as "coming soon" text with no visible TODO, and the CONTRIBUTING, LICENSE and `plugin/LICENSE` links to open.

## Skip

- `plugin/skills/`: copied from `Visibyl-ai/code-skills@044b14f`. The only edits are "code-skills" → "Ariad" in `set-up` and the rules-file wording covered in Stop 3.
- `plugin/LICENSE`: code-skills' MIT licence, copied unchanged with both copyrights.
- `docs/spec.md`: the code-skills spec folded into the project spec; covered by the approval gate.
- `docs/walkthroughs/2-feat-walkthrough-schema-2.md`: a one-line Biome format pass an earlier commit missed; it renders the same.
- `docs/walkthroughs/3-feat-merge-skills.md`: this walkthrough.

## Stop 1: The `ariad` plugin and marketplace

- Anchor: `.claude-plugin/marketplace.json`

The skills keep their own plugin manifest, moved into `plugin/`. Its skill paths are relative to the plugin root, so they still resolve; only the name, version and the credit line changed. The root marketplace points at `./plugin`, so `claude plugin marketplace add ./` locally, or `patricknasralla/ariad` from GitHub, finds it and users install `ariad@ariad`. The marketplace repeats the plugin's description at its top level, because without it the validator warns.

Biome formats Markdown, and the project's format command rewrote every copied skill. The skills are prose for agents, not code Biome should own, so `plugin/` is excluded from Biome entirely.

### Decisions

#### D1.1: `plugin.json` keeps its fields; credit reworded

- Anchors: `plugin/.claude-plugin/plugin.json`
- Tests: none
- Why: the name becomes `ariad` and the version `0.1.0`, as the branch asks. The description's "Borrows heavily from Matt Pocock's skills" became "Some are adapted from Matt Pocock's skills", at the developer's request: the skills borrow less than when first written, and the old wording implied a fork.
- Alternatives: none considered

#### D1.2: Marketplace description repeated at the top level

- Anchors: `.claude-plugin/marketplace.json`
- Tests: none
- Why: without the top-level copy, `claude plugin validate .` warns that no marketplace description is provided; the developer prefers the duplication to the warning.
- Alternatives: drop the top-level copy (raised by the Standards review as duplication; tried, reverted at the developer's request because of the validator warning).

#### D1.3: Exclude `plugin/` from Biome

- Anchors: `biome.json`
- Tests: none
- Why: `npx biome format --write .` reformatted the copied skills, for example adding a blank line after the frontmatter. Side effect: `plugin/.claude-plugin/plugin.json` keeps 2-space indentation, while the root `marketplace.json` is formatted by Biome with tabs.
- Alternatives: disabling the Markdown formatter globally (rejected: a wider change than needed); no exclusion (raised by the Spec review as unrequested; kept, since without it the format command breaks the copy).

### Weak spots

None.

## Stop 2: Schema version sync

- Anchor: `src/core/walkthrough/schema-version.test.ts`

The skills write the walkthrough schema in `format.md` and the extension's parser reads it, and until now nothing tied the two together. With both in one repo, a Vitest test reads `plugin/skills/walkthrough/format.md` from disk and compares its template's major with the parser's `SCHEMA_MAJOR`, which is now exported. A schema-major bump in the skills without the matching parser change fails the suite. The test sits in its own file because it checks the contract between the halves, not parsing.

The parser's doc comment now points to the bundled `format.md`. Other mentions of code-skills in `src/` describe a historical fixture and stay.

### Decisions

#### D2.1: Match only the template's `- Version:` line

- Anchors: `src/core/walkthrough/schema-version.test.ts`, `src/core/walkthrough/parse.ts#SCHEMA_MAJOR`
- Tests: `src/core/walkthrough/schema-version.test.ts`
- Why: the existing constant is exported so the test can compare against it. The multiline regex `^- Version: (\d+)\.\d+$` matches the schema template line (`- Version: 2.0`) and not the prose `**Version**` bullet that explains it. Checked by temporarily changing the template line to `3.0`: the test fails with `expected 3 to be 2`.
- Alternatives: none considered

#### D2.2: Code-skills references in the parser tests left alone

- Anchors: `src/core/walkthrough/parse.test.ts`
- Tests: none
- Why: `parse.test.ts`'s "accepts the code-skills PR walkthrough" and its `skills/walkthrough/format.md#…` strings describe and quote the historical fixture `src/core/walkthrough/fixtures/2-feat-team-artifacts.md`, which stays as it is.
- Alternatives: none considered

### Weak spots

None.

## Stop 3: Skills read `AGENTS.md` and `CLAUDE.md`

- Anchor: `plugin/skills/implement/SKILL.md`

To work on harnesses other than Claude Code, every skill that read, cited or followed the project's `CLAUDE.md` now names `AGENTS.md` and `CLAUDE.md`, reading both if present. The first mention in each file spells it out, "`AGENTS.md` and `CLAUDE.md` (both if present)", and later mentions shorten it. It's always "and", never "or" or a slash, because those read as "whichever exists". Every line that names `CLAUDE.md` also names `AGENTS.md`, so a grep proves nothing was missed. "Both if present" stays even though a `/set-up` repo's `CLAUDE.md` only imports `AGENTS.md`, because the skills also run on existing repos with a full `CLAUDE.md`, an `AGENTS.md`, or both.

`/set-up` now writes the rules to `AGENTS.md` and drafts a `CLAUDE.md` containing only `@AGENTS.md`, so Claude Code and harnesses that read `AGENTS.md` natively see the same rules. Its "already set up" guard stops on an existing `AGENTS.md` too, and the default-branch substitution targets `AGENTS.md`, the only file holding rules.

### Decisions

#### D3.1: One phrase, "`AGENTS.md` and `CLAUDE.md`", with "(both if present)" on first mention

- Anchors: `plugin/skills/implement/SKILL.md`, `plugin/skills/respond/SKILL.md`, `plugin/skills/review/SKILL.md`, `plugin/skills/to-spec/SKILL.md`, `plugin/skills/to-tasks/SKILL.md`, `plugin/skills/to-pr/SKILL.md`, `plugin/skills/finish-up/SKILL.md`, `plugin/skills/walkthrough/format.md`
- Tests: none
- Why: "and" everywhere means no line reads as "whichever exists". Lists of files a skill edits or skips still use "or" as ordinary list grammar. Every line naming `CLAUDE.md` names `AGENTS.md`, so `grep -rn CLAUDE plugin/ | grep -v AGENTS` is empty. "Both if present" stays because the skills also run on existing repos with either file or both.
- Alternatives: a defined term like "the project rules" after first mention (raised by the Standards review; rejected: less greppable, and skills are read piecemeal); dropping "both if present" (raised by the Standards review; rejected, see Why).

#### D3.2: `/set-up` drafts `CLAUDE.md` as the single line `@AGENTS.md`

- Anchors: `plugin/skills/set-up/SKILL.md`, `plugin/skills/set-up/template.md`
- Tests: none
- Why: Claude Code then reads the same rules as harnesses that read `AGENTS.md` natively. The guard also stops on an existing `AGENTS.md`, and the default-branch substitution targets `AGENTS.md` because `CLAUDE.md` only imports it.
- Alternatives: none considered

### Weak spots

None.

## Stop 4: This repo's `AGENTS.md`

- Anchor: `AGENTS.md`

The repo follows its own pattern: the rules moved from `CLAUDE.md` to `AGENTS.md`, and `CLAUDE.md` is now the single line `@AGENTS.md`. The header describes both halves. Commands, Principles, Style, Testing, Ask first and Git are carried over verbatim, and Workflow is copied from `/set-up`'s template, which drops the superseded `reviewy` workflow and keeps skill names bare.

Two sections are new. `## Contracts and versions` says `format.md` and the parser change together, citing the version-sync test, and that the four versions are independent. It's appended after Git so the template's sections keep their order. `## Finally` is a filter for careless PRs: agents make a fixed line, in which the human author says they read and checked the work, the first line of every PR description. The human deletes it after reading, so a PR still carrying it wasn't read. Its wording is tuned so agents follow it, and it's deliberately not mentioned in `CONTRIBUTING.md`.

### Decisions

#### D4.1: Sections carried over verbatim; Workflow from the `set-up` template

- Anchors: `AGENTS.md`, `CLAUDE.md`
- Tests: none
- Why: the rules are unchanged apart from the workflow, which is now the current Ariad one. Copying the template's Workflow means skill names stay bare (`/implement`, not `/ariad:implement`).
- Alternatives: none considered

#### D4.2: `## Contracts and versions` as its own section, after Git

- Anchors: `AGENTS.md`
- Tests: `src/core/walkthrough/schema-version.test.ts`
- Why: the note is about the repo's cross-half contract, not code style or a list of prompts. Appending it after Git keeps the template's section order; it was first placed after Style, and the Spec review flagged that as breaking the order.
- Alternatives: bullets under Style (rejected: not about code style) or under Ask first (rejected: that's a list of prompts, not facts).

#### D4.3: Agents start PR descriptions with a human-author line

- Anchors: `AGENTS.md`
- Tests: none
- Why: the developer asked for it as a filter for slop PRs. The line sits in a fenced block so it's copied literally (a blockquote risked its `>` being copied). The rule frames it as a check on the human, so an agent doesn't balk at attesting for them. It covers rewrites, since `/to-pr` replaces its placeholder body with `gh pr edit`, but never re-adds a removed line, and it excludes PR comments and review replies.
- Alternatives: the developer's original one-sentence wording (reworded at their invitation, see Why); disclosing in `CONTRIBUTING.md` that PRs still carrying the line get closed (rejected by the developer: it's deliberately an undisclosed careless-contributor test).

### Weak spots

#### W4.1: The PR line is only a prompt-level filter

- Anchors: `AGENTS.md`
- Detail: it reaches only agents that load `AGENTS.md` or `CLAUDE.md` in this repo, a contributor's own skill or system prompt can override it, and it can't catch a contributor who deletes the line without reading. Left: inherent to a prompt-level filter.

## Stop 5: Open-source packaging

- Anchor: `README.md`

The root `LICENSE` is `plugin/LICENSE` with Matt Pocock's copyright line removed. `package.json` moves to `0.1.0` with a description that no longer says code-skills, plus `license` and `repository` fields. `.vscodeignore` is already an allowlist, so the `.vsix` picks up the new `README.md` and `LICENSE` and leaves out `plugin/` and `.claude-plugin/` without an edit. `"private": true` stays, since `vsce` ignores it. The Ariad view gains an `icon` to clear a VS Code warning.

The README is also the Marketplace listing, which doesn't render Mermaid, so its flow is a text block. The essay link and demo video are placeholders until both exist. The quickstart deals with `/implement`'s first-run behaviour: with no branch spec it warns and asks, so the user is told to go ahead with the plan in chat. "The full flow" overlaps "How it works" but adds what the diagram can't. The reviewer loop pastes into GitHub, because `/to-pr` works the PR through `gh`. `CONTRIBUTING.md` asks for a walkthrough when an agent made the implementation decisions, and links the walkthrough format for contributors whose agent isn't running the plugin.

### Decisions

#### D5.1: No `.vscodeignore` change

- Anchors: `.vscodeignore`
- Tests: none
- Why: it's already an allowlist (`**`, then `dist/`, `media/`, `package.json`, `README.md`, `LICENSE`), so the new root `README.md` and `LICENSE` are packaged and `plugin/` and `.claude-plugin/` stay out.
- Alternatives: none considered

#### D5.2: `"private": true` kept

- Anchors: `package.json`
- Tests: none
- Why: `vsce` ignores it, so it doesn't block packaging or publishing; it only guards against `npm publish`.
- Alternatives: remove it (raised by the Standards review; rejected: harmless, and publishing is out of scope).

#### D5.3: Ariad view gets an `icon`

- Anchors: `package.json`
- Tests: none
- Why: the developer asked for it, to clear VS Code's missing-property warning on the `ariad.walkthrough` view. It reuses `media/ariad.svg`.
- Alternatives: none considered

#### D5.4: Placeholders: literal `[link tbd]` and a demo TODO

- Anchors: `README.md`
- Tests: none
- Why: the essay link is the developer's own `[link tbd]`; the demo video is an HTML-comment TODO plus visible "coming soon" text, so it renders cleanly on GitHub and the Marketplace. Both are greppable.
- Alternatives: a dead `#` link (rejected: looks broken on the listing); drop them until they exist (raised by the Standards review; rejected: the spec asks for them and filling them in is a listed follow-up).

#### D5.5: Flow as a `txt` block, `/ariad:` only on typed commands

- Anchors: `README.md`
- Tests: none
- Why: the Marketplace doesn't render Mermaid. The `/review → /respond auto → /walkthrough` line keeps bare names since `/implement` invokes them. The Ship line continues into the reviewer loop so both loops read as one flow. The Plan line starts with `/ariad:discuss`, since the full flow starts by talking the change through before `/ariad:grill` covers what was missed.
- Alternatives: none considered

#### D5.6: Quickstart tells the user to go ahead without a branch spec

- Anchors: `README.md`, `plugin/skills/implement/SKILL.md`
- Tests: none
- Why: `/implement` on a repo with no branch spec warns and asks how to proceed, so without this the first run would look like an error. The branch is created by hand first, as best practice.
- Alternatives: none considered

#### D5.7: "The full flow" kept despite overlapping "How it works"

- Anchors: `README.md`
- Tests: none
- Why: the prose adds what the diagram can't: plan review is optional and the cheapest place to catch a mistake, and context is cleared per task.
- Alternatives: cut it to the plan-review tip (raised by the Standards review; rejected, see Why).

#### D5.8: Reviewer loop names GitHub

- Anchors: `README.md`
- Tests: none
- Why: `/ariad:to-pr` opens and works the PR through `gh`, so the documented flow is GitHub-only anyway.
- Alternatives: "paste into the PR, wherever it's hosted", since teams may self-host (tried, then rejected by the developer, see Why).

#### D5.9: `CONTRIBUTING.md` links the walkthrough format

- Anchors: `CONTRIBUTING.md`
- Tests: none
- Why: contributors whose agent isn't running the plugin can still write a walkthrough to the schema (raised by the Standards review).
- Alternatives: none considered

### Weak spots

#### W5.1: Marketplace and Releases links are dead until publishing

- Anchors: `README.md`
- Detail: `itemName=patrick-nasralla.ariad` is built from `package.json`'s `publisher` and `name`, and `github.com/patricknasralla/ariad/releases` has no release yet. Checking install steps against the live listing is a manual follow-up after merge.
