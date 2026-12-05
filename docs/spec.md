# Ariad

## Overview

Ariad is a system for guided review of agent-written code. AI agents write code faster than humans can meaningfully review it, so Ariad keeps the developer who owns the code in the loop: the agent records the decisions it makes while implementing and turns them into a walkthrough, a guided tour of the change with a summary, cross-cutting decisions, and ordered stops, each with its reasoning and code anchors. It has two halves in one repo:

- **The VS Code extension** shows walkthroughs page by page beside the code, jumps to anchors, shows diffs against the walkthrough's base, and collects review comments through VS Code's native comment UI.
- **The agent skills**, shipped as the `ariad` Claude Code plugin in `plugin/`, cover planning (interview, spec, tasks), implementing one task at a time with automatic machine review, a decision log and walkthrough, responding to review comments, committing, and shipping a branch as a PR with team-level docs.

Users:

- **The author**, a developer working with a single agent who wants to understand, and be responsible for, every line before anyone else reviews it. They review their own task walkthroughs (from `/walkthrough`) and emit comments as a review file for the agent's `/respond` skill (**task mode**, the author loop).
- **A teammate** reviews the PR walkthrough (from `/to-pr`) and copies comments to the clipboard to paste into GitHub (**PR mode**, the reviewer loop).

The two halves meet at two contracts: the walkthrough schema (owned by `plugin/skills/walkthrough/format.md`) and the review file's path and format (owned by the extension). Ariad is open source and MIT licensed. The extension is published to the VS Code Marketplace and Open VSX, and the plugin to Anthropic's plugin directory and this repo's own marketplace. Reviewers open walkthroughs they didn't write (a stranger's PR, or an agent that read a prompt-injected issue), so walkthrough content is untrusted input.

**Non-goals (for now)**: posting reviews to GitHub from the extension; diffing against historical code (always `Base` against the working tree); per-walkthrough drafts or drafts kept across Close; tracking comment positions as code changes; comment replies; up-front anchor validation; host-side validation of webview messages; multi-root workspaces or multiple repositories; testing in VS Code forks; issue trackers, glossaries or ADRs; TDD; polling for PR events; merging PRs (the developer merges); CI, including automated publishing; a pre-release channel.

## Architecture

### Extension

- **`src/core/`** never imports `vscode`, so Vitest tests it without the extension host: walkthrough parsing and section snapshots, anchor grammar and symbol matching, discovery ranking, diff hunk ranges, and the review model, build, merge and renderers.
- **`src/extension/`** is the extension host. It owns all state, wires git, the session, the webview view, navigation, diff mode, comments and review output.
- **`webview/`** is a Preact app in the secondary sidebar. It only renders host state and posts intents; `src/shared/messages.ts` holds the message types. Rendering is safe by default: prose goes through markdown-it (`src/core/markdown.ts`) with no raw HTML, links or images; a CSP allows script, styles, images and fonts only from the extension bundle, so nothing loads from the network; Mermaid runs in `strict` mode. Icons are codicons (`@vscode/codicons`), bundled with the webview.
- **Session state** (`none`, `open` or `frozen`, with the path, the branch at open time, the page and the last parsed walkthrough), **drafts** and **section baselines** persist in `workspaceState`, so a reload reopens the same page with its comments and change markers.
- **Git** goes only through the built-in `vscode.git` API: the branch from `repository.state`, base documents through `toGitUri` (read as `git:` documents), patches through `repository.diffWith`. No shelling out.
- **Build**: Vite builds the webview (Preact, with Mermaid's lazy chunks under a relative base) and the CJS extension host. Extension tests run through `@vscode/test-cli` against this repo as the workspace. `.vscodeignore` is an allowlist, so the `.vsix` holds only `dist/`, `media/`, `package.json`, `README.md`, `CHANGELOG.md` and `LICENSE`.

### Skills

- **Plugin**: `plugin/.claude-plugin/plugin.json` names the plugin `ariad` and lists the skills, one directory per skill under `plugin/skills/`, each with a `SKILL.md`. The root `.claude-plugin/marketplace.json` is a marketplace, also `ariad`, serving `./plugin`, so users install `ariad@ariad` and commands carry the prefix (`/ariad:grill`). The marketplace serves the repo's default branch, `release`. `plugin/README.md` and `plugin/.claude-plugin/icon.png` exist for Anthropic's directory, which scans only `plugin/` and tracks `release` through a push webhook. On other harnesses, `plugin/skills/` is copied to wherever skills load; skills refer to each other without the prefix. Every skill has `disable-model-invocation: true` except `/walkthrough`, `/review` and `/respond`, which `/implement` invokes. Installing a single skill on its own is not supported: `/to-pr` and `/respond` read `../walkthrough/format.md`.
- **Flow**: one branch holds one branch spec, N tasks and one PR.

  ```txt
  New repo:  /set-up
  Plan:      /discuss → /grill → /to-spec → /to-tasks
  Per task:  /implement <task> [no_review] [no_walkthrough]
               (runs /review → /respond auto → /walkthrough)
             → review in Ariad → /respond → /finish-up
  Ship:      /to-pr  (stays in its context through PR review)
  ```

  Each task runs in its own context and is committed by `/finish-up`.
- **Files**, in two tiers:
  - **Dev-local**, git-ignored (`.agent-temp/`, with its own `.gitignore` of `*`): `<branch>/` holds `spec.md`, `tasks/<NN>-<slug>.md`, `logs/<task-id>.md`, `walkthroughs/<task-id>.md` and `reviews/<task-id>.{md,json}` (written only by the extension); `review/` holds `standards.md` and `spec.md`. `<branch>` is `git branch --show-current`. Apart from the review files, which `/respond auto` and `/finish-up` delete, no skill cleans these up.
  - **Team**, committed (`docs/`): `spec.md`, the concise living project spec, and `walkthroughs/<PR-id>-<branch>.md`, one per PR. Only `/to-pr` writes these.
- **Project rules**: style, testing and branching rules live in the project's `AGENTS.md` and `CLAUDE.md`, never in the spec. Every skill that reads, cites or follows them reads both if present, so the rules work on any harness. Without either, `/implement` writes no tests and the Standards review has only the smell baseline.

## Features

### Walkthrough list

The Ariad view lists the current branch's walkthroughs: the PR walkthrough `docs/walkthroughs/<PR-id>-<branch>.md` first, then task walkthroughs in `.agent-temp/<branch>/walkthroughs/` by name. The header shows the branch name with refresh and Open… (any `.md`) icon buttons; with no walkthroughs, a muted line offers the same Open…. It updates on branch change, file creation, change or deletion under `docs/` and `.agent-temp/`, and window focus. An open walkthrough, and its page, reopens across reloads.

A task row shows a badge when its review file (`.agent-temp/<branch>/reviews/<task-id>.json`) exists: **Emitted** if the walkthrough still matches the baseline taken at that Emit, **Updated** if it has changed since (typically `/respond` patched it). No review file, no badge. A missing baseline or an unparsable walkthrough shows **Emitted**; a change that only removes sections leaves it **Emitted**. PR rows never show a badge.

### Reading a walkthrough

The extension reads schema 2.x walkthroughs only (any minor). An older or unversioned file is refused with `schema <v> is no longer supported; regenerate with /walkthrough`, and a newer major with `schema <v> is newer than this Ariad; update Ariad`. Otherwise the parser follows `plugin/skills/walkthrough/format.md` exactly and refuses any departure with a loud `Ariad: <path>:<line>: <problem>` error, staying on the list.

Prose renders as markdown (bold, emphasis, code, lists, fenced blocks). Raw HTML, links, images, autolinks and reference definitions show as literal text.

Page 0 is the summary: its paragraphs, the overview diagram, cross-cutting decisions, Manual tests (markdown, with a Copy button on each code block) and the skip list. Pages 1…N are the stops: each has one `Anchor`, a narrative, an optional diagram, decisions and weak spots. Every decision carries `Tests` (anchors or none). Entering page 0 opens the first cross-cutting decision's first anchor; entering a stop opens its `Anchor`.

**Navigation**: the header has back, summary, a position label and forward; every page ends with back and summary (on stops) and a `next stop` button, disabled on the last stop. The position label opens a quick-pick of all pages, each marked **New** if the page's own block (`summary` or `stop-<N>`) is new, else **Changed** if any section on it changed, since the last Emit or To Clipboard. Every page change scrolls to the top and opens the page's first anchor. Frozen disables all of it.

**Anchors** (`path`, `path#Symbol`, `path#A.B`, optionally ` (removed)`) are clickable pills (the stop anchor, decision and weak-spot anchors, tests, skip paths) and Mermaid nodes. They open in a preview tab in the active group, with the cursor on the symbol: resolved through the document symbol provider, then a regex fallback. A missing symbol warns and opens the top of the file; a missing file warns and opens nothing. `(removed)` anchors open the diff with the cursor on the base side. Only the most recent open shows its editor.

**Diagrams** render with Mermaid in `strict` mode, themed by VS Code's light or dark kind. Links are stripped from the rendered SVG, so `click X href` does nothing. Each node is labelled `[N] <anchor>`; clicking it goes to page N and opens that anchor. A render failure is treated like a parse error.

### Diff mode

An editor title-bar toggle, mirrored by a Diff button in the walkthrough header, flips the active tab between the plain file and a `Base` ↔ working-tree diff, and makes every anchor open use the diff. A side absent at `Base` or in the working tree shows as an empty document. Only Ariad's own diffs flip back.

### Freeze and regenerate

If the branch no longer matches the one the walkthrough was opened on, or its file vanishes, the walkthrough freezes: a warning banner, the cached page visible, nothing interactive but Close, and comment threads hidden. It unfreezes when both match again. A change to the open file re-parses it and returns to page 0.

### Changed-section flags

A successful Emit or To Clipboard snapshots every section of the walkthrough (summary, each decision and weak spot, Manual tests, skip, and each stop's title, anchor, narrative and diagram) as a baseline for that walkthrough path. When the file later changes, typically because `/respond` patched it, sections that differ from the baseline show a **Changed** marker and sections absent from it show **New**, on their own page only. Removed sections show nothing, and a renumbered stop flags its sections falsely. The baseline lasts until the next Emit or To Clipboard; Close, reload, freeze and Restore leave it alone.

### Comments and review

While a walkthrough is open and not frozen, the reviewer comments through VS Code's comment UI: one standalone, editable draft per thread, plus a general comment in the sidebar footer. Drafts persist silently. Close with drafts asks before dropping them.

- **Task mode** (`Context` isn't `overview`): any line of any repo file, or of its base side in a diff. **Emit** writes `.agent-temp/<branch>/reviews/<task-id>.json` and `.md` (asking before overwriting), clears the drafts and returns to the list. If nothing is written (no drafts, overwrite cancelled, an error), the walkthrough stays open. **Restore** is enabled while those files exist; it merges them back into the drafts and deletes them. `/respond` reads the `.md`.
- **PR mode** (`Context: overview`): only lines inside the diff hunks of `Base` against the working tree, context lines included, on either side; a file absent at `Base` counts as one hunk. **To Clipboard** copies a markdown review for GitHub and keeps the drafts. **Clear** is enabled only after a copy with no draft change since, and asks before deleting the drafts.

### `/set-up`

For new repos: generates a tailored `AGENTS.md` with the rules and a `CLAUDE.md` containing only `@AGENTS.md`, so Claude Code and harnesses that read `AGENTS.md` natively see the same rules, then commits them as the initial commit.

- If the repo already has commits, an `AGENTS.md`, a `CLAUDE.md` or a `.claude/settings.json`, it stops and discusses it, changing nothing until agreed.
- It suggests answers to its questions, since speed is the goal, looks up facts itself, and asks at most two rounds.
- `plugin/skills/set-up/template.md` holds the rules for every language. Rust, TypeScript and Python have their own rules and commands in `languages/`; for any other language the agent drafts them and the developer confirms them in the preview. Detected tools take priority over the language file's defaults.
- The generated `AGENTS.md` has a Plan/Build/Ship Workflow section naming the Ariad plugin, so sessions outside the skills don't commit work before `/finish-up`. Its Git rules say not to push or open a PR unless asked; running `/to-pr` counts as asking.
- Feature branches are the only mode: `<type>-<description>` off `main`, with no `/`.
- If the developer wants no AI attribution, it also writes the `attribution` setting to `.claude/settings.json`.
- The developer previews the full files before anything is written. It doesn't scaffold, install tools or push.

### `/grill`

Interviews the developer one question at a time, rebuilding its questions after each answer. It opens by summarising the conversation so far (leanings from `/discuss`, decisions from an earlier grill, and decisions since reopened) for the developer to confirm, so it can follow a discussion. Questions are worded neutrally, with a recommendation only when one option clearly wins; gaps that follow from facts and settled decisions are stated as assumptions rather than asked. When an answer reopens a settled decision, it stops and suggests `/discuss`, then `/grill` again. It looks up facts itself, and waits for a confirmed shared understanding before anything is acted on. It creates no glossary or ADRs.

### `/to-spec`

Turns the grill into a branch spec, first closing any gaps by asking further questions as `/grill` does. It never fills a gap with its own decision. It names and creates a `<type>-<description>` branch off `main` (warning and asking if not on `main` or the tree is dirty), then writes `.agent-temp/<branch>/spec.md`. It reads `docs/spec.md` for grounding but never writes it.

The spec format is Overview (Problem Statement, Description), Flow (the UX and how logic moves through the system; the quickest check that agent and developer agree), Implementation (the architectural decisions and why, thorough enough for a fresh agent; file paths and snippets are fine), Out of Scope and Further Notes.

### `/to-tasks`

Breaks the branch spec into tracer-bullet vertical slices in `.agent-temp/<branch>/tasks/<NN>-<slug>.md`, numbering from `01` per branch. Each task declares its blockers (which only need to be `done`, since all tasks share the branch), starts as `todo`, and must fit in one context window including its `/review`, `/respond`, `/walkthrough` and `/finish-up`. Wide refactors are sequenced as expand-contract instead. The developer approves the breakdown before it's written.

Planning files are git-ignored, so there's no `/finish-up` after planning. Plan review needs no tool: the developer reads and edits `.agent-temp/<branch>/` directly, or asks for changes in chat.

### `/implement`

Builds one task, following the project rules for tests and checks, and warns if its blockers aren't `done`. It reads the branch spec, `docs/spec.md`, `AGENTS.md` and `CLAUDE.md`; the branch spec wins, and `docs/spec.md` gives project-wide constraints. It edits neither spec, doesn't reopen the plan, and doesn't commit.

After the final test run it invokes `/review` (passing the task), `/respond auto` and `/walkthrough`. `no_review` skips the first two; `no_walkthrough` skips the walkthrough and logs the skip, and the developer then reviews the plain diff with feedback in chat. Its closing message gives the walkthrough path and doesn't list agent findings.

It always writes a decision log at `.agent-temp/<branch>/logs/<task-id>.md`, where `<task-id>` is `<NN>-<slug>` or a name the developer gives for task-less work. The log records decisions (what, where, why, alternatives), departures and weak spots, as the agent works. It is mutable and reflects the current code. An entry goes in only if a reviewer would ask why the code is like this. An existing log means a rerun.

Small departures from the spec are logged; a departure that would change the architecture or affect other tasks stops for discussion.

### Walkthrough format

`plugin/skills/walkthrough/format.md` holds the format shared by task and PR walkthroughs:

- A strict, versioned schema (currently 2.1): a header (`Version`, `Id`, `Base`, `Context`), a summary with an overview Mermaid diagram, cross-cutting decisions and Manual tests, a skip list, then stops, each with a narrative, decisions (`D<stop>.<n>`) and weak spots (`W<stop>.<n>`). Anchors are symbol-based (`path#Symbol`).
- **Manual tests** say how to spin the work up and what to check by hand. They hold only checks automated tests can't cover, and take spin-up commands only from `AGENTS.md`, `CLAUDE.md`, the README or the conversation, else `None.`
- A stop is one idea, ordered vocabulary, entry point, core flow, edges. Reasons are never inferred from code (`no recorded reason` instead).
- Before every verifier pass, the agent runs the extension's own parser on the walkthrough (`node plugin/skills/walkthrough/check.mjs <path>`, which prints `ok` or `<path>:<line>: <message>`) and fixes each error until it passes. Without `node` it skips the check and says so.
- A fresh-context verifier checks claims against the code and coverage of changed symbols, plus one check specific to each skill. A walkthrough error means full regeneration. A source/code mismatch pauses for the developer, since fixing the walkthrough could launder a bug. After 3 failed passes since the last code fix, open findings become weak spots.

**`/walkthrough`** is run by `/implement`, or by hand to rebuild from scratch before `/finish-up`. It builds a task walkthrough of the uncommitted change from the decision log (then the conversation, then the diff) to `.agent-temp/<branch>/walkthroughs/<task-id>.md`, and refuses without a log. Its header records whether the `/implement` context is `full`, `compacted` or `fresh`. Its extra verifier check is log/walkthrough inconsistency, and weak spots come only from the log.

### `/review`

Run by `/implement` before the developer's review, or by hand, over the working tree against `HEAD`. It takes the task from its argument when given. Two fresh-context sub-agents, which may not spawn more:

- **Standards** (`.agent-temp/review/standards.md`): `AGENTS.md`, `CLAUDE.md` and other documented standards, plus a fixed Fowler smell baseline.
- **Spec** (`.agent-temp/review/spec.md`): the branch spec, `docs/spec.md` and the current task. The branch spec wins; `docs/spec.md` is checked only for project-wide constraints. With no branch spec it writes "No spec available".

Neither reads `.agent-temp/<branch>/reviews/`, the branch's logs or walkthroughs, so the reviews stay independent. Old review files are deleted first.

### `/respond`

For each review comment it implements, asks or pushes back, as on a real PR. Agent comments are checked against the code first. Outcomes a reviewer would ask about go in the decision log; a logged push-back on an agent comment names that review in `Alternatives`. It doesn't commit. Two modes, set by argument:

- **`auto`** (run by `/implement`): reads only the agent reviews and never asks. A comment it would ask about becomes a push-back, with the open question logged as a weak spot. One round, a counts-only message, then it deletes the agent review files.
- **Manual** (no argument): reads the extension's `reviews/<task-id>.md` plus any agent reviews, and stops if none exist; it doesn't take comments from chat. The developer's comments outrank the agents'. After the round it patches the task walkthrough in place, keeping IDs stable, and runs the verifier loop. It suggests another Ariad pass after substantial changes.

### `/finish-up`

Runs at the end of a task. It brings the branch spec, the current and later tasks, and stale stops in other branch walkthroughs (not re-verified) in line with what was decided, leaving the current walkthrough to manual `/respond`. It runs no verifier. It then sets the task to `done` and commits. A large downstream change stops for discussion first. It never touches `docs/`, `README.md`, `AGENTS.md` or `CLAUDE.md`.

After a successful commit it deletes only the agent review files and the extension's `reviews/<task-id>.{md,json}`, keeping logs and walkthroughs.

### `/to-pr`

Ships the branch, in one context that stays open through PR review:

1. **Preconditions** (warn and ask; the developer may override): every task `done` with a walkthrough (a logged `no_walkthrough` skip passes, and its log stands in), clean tree, no files in `.agent-temp/<branch>/reviews/`, `gh` authenticated.
2. Merges `origin/main` (never rebases), pushes, and opens a draft PR titled from the branch name.
3. **Folds the branch spec into `docs/spec.md`**, creating it with a fixed five-section skeleton (Overview, Architecture, Features, Constraints and conventions, Decisions) if missing. A line goes in only if a teammate starting new work would need it and couldn't easily get it from the code. Content is rewritten in place, never marked superseded. It also fixes `README.md`, `AGENTS.md` and `CLAUDE.md` where the branch made them untrue.
4. **Writes `docs/walkthroughs/<PR-id>-<branch>.md`**, distilled from the task walkthroughs: stops grouped by code area, not task; final code wins; a decision stays only if it shaped structure or contracts, a reviewer would ask why, it's costly to reverse, or it's an alternative someone would suggest again. Unresolved weak spots stay, and the tasks' Manual tests merge into one PR-level set. Its header `Context` is `overview` and `Base` is the merge-base. Its extra verifier check is significant omission.
5. **Approval gate**: the developer sees the spec and doc diffs and the walkthrough; nothing is committed before they approve. Then it commits, pushes, sets the PR body to a summary plus walkthrough link, and marks the PR ready.
6. **Review loop**, triggered when the developer says "ready": for each comment it changes the code or pushes back; each round is one commit, pushed only with passing checks, and every thread gets a reply citing the sha. It never resolves threads, suggests re-review for significant rounds, and merges `main` again if it moved. Approval follows branch protection on `main` (one approval without it); final doc updates follow, and the developer merges.

### `/discuss`

Puts the agent into a peer discussion for the rest of the session: opinions, alternatives and questions, without offering to build anything. It writes no files, makes no changes and invokes no other skills, but may read the codebase and search the web. It ends only when the developer explicitly ends it, typically to run `/grill`.

## Constraints and conventions

- **Walkthrough schema**: owned by `plugin/skills/walkthrough/format.md`, 2.x only. The parser (`src/core/walkthrough/parse.ts`) must match it exactly, so change both together: a Vitest version-sync test fails when `format.md`'s schema major differs from the parser's exported `SCHEMA_MAJOR`.
- **Bundled parser**: `plugin/skills/walkthrough/check.mjs` is the parser built for the skills by `npm run build:check`, and is committed because plugin installs don't build. A Vitest test fails while it differs from a fresh build.
- **Versions**: the extension (`package.json`) and the plugin (`plugin/.claude-plugin/plugin.json`) share one version, bumped together on every release. A patch is a small change, a minor is a breaking or walkthrough-schema change, and a major is a rewrite. The walkthrough schema (`format.md`) and the review file (its JSON `version`) are versioned independently. Policy: `CONTRIBUTING.md`.
- **Branches**: `main` is the integration branch and every PR's base. `release` is GitHub's default branch and what users install; it takes only release PRs from the maintainer and is merged back into `main` after each release. Both carry the same branch protection. `AGENTS.md` names `main` as the agents' default branch, because `/to-pr` takes its base from there; agents never target `release`.
- **Review file (JSON schema version 1)**: the extension's own contract with `/respond`.

  ```json
  {
    "version": 1,
    "walkthrough": { "id": "<Id>", "path": "<repo-relative walkthrough path, or absolute outside the workspace>" },
    "base": { "commit": "<Base sha from the header>" },
    "next_id": 4,
    "comments": [
      {
        "id": 1,
        "anchor": { "file": "src/foo.ts", "side": "new", "selection": { "kind": "lines", "start": 4, "end": 5 } },
        "language": "typescript",
        "excerpt": { "start": 1, "lines": ["…"] },
        "body": "…"
      }
    ]
  }
  ```

  `side` is `old` (the `Base` version) or `new` (the working tree). `selection` uses reviewy's kinds: `line`, `lines`, or `chars` (1-based, inclusive). `anchor: null` is the general comment. Excerpts are the selected lines plus 3 lines of context, read when emitting or copying. The task `.md` uses reviewy's layout under the `ariad.preamble` setting; the PR clipboard markdown has the same sections under a `## Review: <title>` header with the walkthrough Id, `Base` and the reviewed HEAD sha, and no preamble.
- **Settings**: `ariad.preamble`, the agent instructions at the top of the task `.md`.
- **VS Code APIs**: stable only, no proposed APIs, and no hard dependency on Microsoft-only extensions. `engines.vscode` is `^1.106.0`, the first stable release with `viewsContainers.secondarySidebar`. Depends on the built-in `vscode.git`.
- **Workspace**: a single folder with one git repository.
- **Drift**: the extension assumes the code doesn't change between commenting and emitting or copying, nor between emitting and `/respond`.
- **A task isn't committed until `/finish-up`.**
- **The developer runs the skills.** Only `/implement` starts others (`/review`, `/respond auto`, `/walkthrough`). Only `/to-pr` pushes, unless the project rules say otherwise.
- **Missing context**: every skill that reads the branch folder warns and asks, never guessing, when on `main`, when `.agent-temp/<branch>/` is missing, or when it has no `spec.md`.
- **Every skill that writes to `.agent-temp/` creates it** with a `.gitignore` of `*` if missing.
- **Agent output stays out of `.agent-temp/<branch>/reviews/`**, which only the extension writes.
- **Review sub-agents never see the author's reasoning** (logs, walkthroughs) or the developer's comments.

## Decisions

- **Strict parser, no tolerance**: anything off-schema is refused with its line, so walkthrough-format drift surfaces immediately. See [the v1 walkthrough](walkthroughs/1-feat-ariad-v1.md).
- **The host owns all state, persisted in `workspaceState`**, including the last parsed walkthrough, so a frozen page still renders after its file is gone. See [the v1 walkthrough](walkthroughs/1-feat-ariad-v1.md).
- **Base content is read through `git:` documents** (the same URI the diff editor shows), not `repository.show`. See [the v1 walkthrough](walkthroughs/1-feat-ariad-v1.md).
- **Symbol lookup asks the language server once**, then falls back to a regex with a "may be approximate; click again" warning; the stable API has no readiness signal. See [the v1 walkthrough](walkthroughs/1-feat-ariad-v1.md).
- **PR-mode ranges come from hunk headers**, with absence at `Base` checked separately, because an untracked file's diff is empty. See [the v1 walkthrough](walkthroughs/1-feat-ariad-v1.md).
- **Schema 1.x dropped, not supported alongside 2.x**: old walkthroughs are refused with a message to regenerate, so the parser stays strict and single-shaped. See [the schema 2 walkthrough](walkthroughs/2-feat-walkthrough-schema-2.md).
- **Change markers compare section snapshots, not diffs**: each section is serialised from the parsed model and compared by key, so markers survive reformatting and need no stored file text; a full regeneration flags most sections, which is accepted. See [the schema 2 walkthrough](walkthroughs/2-feat-walkthrough-schema-2.md).
- **One repo for both halves**: the skills moved in from a separate repo, so a contract change is one PR, and the version-sync test ties the schema to the parser. See [the merge-skills walkthrough](walkthroughs/3-feat-merge-skills.md).
- **Skills parse-check walkthroughs with the extension's parser**, not by self-review against `format.md`, so format errors are fixed before the verifier sees them. See [the parse-check walkthrough](walkthroughs/4-feat-walkthrough-parse-check.md).
- **`AGENTS.md` holds the rules, `CLAUDE.md` imports it**, so Claude Code and harnesses that read `AGENTS.md` natively share one set of rules. See [the merge-skills walkthrough](walkthroughs/3-feat-merge-skills.md).
- **Walkthroughs never put a link in the panel.** Markdown links, images and Mermaid `click … href` are disabled or stripped rather than filtered by scheme, which also rules out phishing links and tracking pixels. Strict Mermaid alone still renders `href` links, hence the unwrap. See [the safe-rendering walkthrough](walkthroughs/5-fix-safe-webview-rendering.md).
- **List badges are gated on the review file**: baselines are never cleaned up, so without that gate **Updated** would linger after `/finish-up` deletes the review files. See [the webview UX walkthrough](walkthroughs/7-feat-webview-ux-pass.md).
- **Emit returns to the list**: after a successful Emit the drafts are cleared and the next step happens in the agent, so staying on the walkthrough was a dead end. See [the webview UX walkthrough](walkthroughs/7-feat-webview-ux-pass.md).
- **No TDD; tests per the project rules.** Testing is a project style decision, not a workflow step.
- **Machine review before manual review.** `/implement` runs review, auto-respond and the walkthrough itself, so the developer's first look is at code the agents have already reviewed and fixed, guided by a walkthrough of the result.
- **`/respond auto` never asks.** Questions become push-backs logged as weak spots, so they reach the developer through the walkthrough rather than stalling `/implement`.
- **Decision log always written.** Walkthroughs and `/respond` depend on it, and reasons recorded while working are more reliable than ones reconstructed from code.
- **Walkthrough verification pauses on source/code mismatch.** Silently fixing the walkthrough could document a bug as a decision.
- **Two-tier artifacts.** Planning detail matters to the developer and agent doing the work, not to the team, so it stays git-ignored per branch; the team gets a concise project spec and one walkthrough per PR.
- **`/to-pr` stays in one context through review** and works only when the developer says "ready", rather than polling.
- **Extension and plugin share one version.** With `version` set in `plugin.json`, Claude Code updates the plugin only when that number changes, so both are bumped on every release, even if only one side changed. See [the 1.0 release walkthrough](walkthroughs/9-chore-release-1-0.md).
- **Users install from `release`, not `main`.** Making `release` the default branch means the self-hosted marketplace and the directory's webhook only ever see released code, rather than every merge to `main`. See [the 1.0 release walkthrough](walkthroughs/9-chore-release-1-0.md).
- **Releases are manual and maintainer-only**: no CI publishing until the process is known by hand, and the steps aren't in `CONTRIBUTING.md` because contributors don't release. See [the 1.0 release walkthrough](walkthroughs/9-chore-release-1-0.md).
