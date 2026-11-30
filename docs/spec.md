# Ariad

## Overview

Ariad is a VS Code extension for walkthrough-guided code review. AI agents write code faster than humans can meaningfully review it. The code-skills workflow records the decisions an agent makes while implementing and turns them into a walkthrough: a guided tour of the change with a summary, cross-cutting decisions, and ordered stops, each with its reasoning and code anchors. Ariad shows these walkthroughs page by page beside the code, jumps to anchors, shows diffs against the walkthrough's base, and collects review comments through VS Code's native comment UI.

Two readers:

- **The author** reviews their own task walkthroughs (from `/walkthrough`) and emits comments as a review file for the local agent's `/respond` skill (**task mode**).
- **A teammate** reviews the PR walkthrough (from `/to-pr`) and copies comments to the clipboard to paste into GitHub (**PR mode**).

The skills know nothing about Ariad. The only contracts are the walkthrough schema (owned by code-skills) and the review file's path and format (owned by Ariad).

Ariad is a prototype to test whether walkthrough-guided review works.

**Non-goals (for now)**: posting reviews to GitHub; diffing against historical code (always `Base` against the working tree); per-walkthrough drafts or drafts kept across Close; tracking comment positions as code changes; comment replies; up-front anchor validation; HTML sanitisation or CSP hardening; multi-root workspaces or multiple repositories; Open VSX and VS Code forks.

## Architecture

- **`src/core/`** never imports `vscode`, so Vitest tests it without the extension host: walkthrough parsing and section snapshots, anchor grammar and symbol matching, discovery ranking, diff hunk ranges, and the review model, build, merge and renderers.
- **`src/extension/`** is the extension host. It owns all state, wires git, the session, the webview view, navigation, diff mode, comments and review output.
- **`webview/`** is a Preact app in the secondary sidebar. It only renders host state and posts intents; `src/shared/messages.ts` holds the message types.
- **Session state** (`none`, `open` or `frozen`, with the path, the branch at open time, the page and the last parsed walkthrough), **drafts** and **section baselines** persist in `workspaceState`, so a reload reopens the same page with its comments and change markers.
- **Git** goes only through the built-in `vscode.git` API: the branch from `repository.state`, base documents through `toGitUri` (read as `git:` documents), patches through `repository.diffWith`. No shelling out.
- **Build**: Vite builds the webview (Preact, with Mermaid's lazy chunks under a relative base) and the CJS extension host. Extension tests run through `@vscode/test-cli` against this repo as the workspace.

## Features

### Walkthrough list

The Ariad view lists the current branch's walkthroughs: the PR walkthrough `docs/walkthroughs/<PR-id>-<branch>.md` first, then task walkthroughs in `.agent-temp/<branch>/walkthroughs/` by name, plus Open… (any `.md`) and refresh. It updates on branch change, file changes under `docs/` and `.agent-temp/`, and window focus. An open walkthrough, and its page, reopens across reloads.

### Reading a walkthrough

Ariad reads schema 2.x walkthroughs only (any minor). An older or unversioned file is refused with `schema <v> is no longer supported; regenerate with /walkthrough`, and a newer major with `schema <v> is newer than this Ariad; update Ariad`. Otherwise the parser follows code-skills `skills/walkthrough/format.md` exactly and refuses any departure with a loud `Ariad: <path>:<line>: <problem>` error, staying on the list.

Page 0 is the summary: its paragraphs, the overview diagram, cross-cutting decisions, Manual tests (markdown, with a Copy button on each code block) and the skip list. Pages 1…N are the stops: each has one `Anchor`, a narrative, an optional diagram, decisions and weak spots. Every decision carries `Tests` (anchors or none). Entering page 0 opens the first cross-cutting decision's first anchor; entering a stop opens its `Anchor`.

**Anchors** (`path`, `path#Symbol`, `path#A.B`, optionally ` (removed)`) are clickable in `Anchors:` and `Tests:` fields, skip paths and Mermaid nodes. They open in a preview tab in the active group, with the cursor on the symbol: resolved through the document symbol provider, then a regex fallback. A missing symbol warns and opens the top of the file; a missing file warns and opens nothing. `(removed)` anchors open the diff with the cursor on the base side. Only the most recent open shows its editor.

**Diagrams** render with Mermaid, themed by VS Code's light or dark kind. Each node is labelled `[N] <anchor>`; clicking it goes to page N and opens that anchor. A render failure is treated like a parse error.

### Diff mode

An editor title-bar toggle, mirrored by a Diff button in the walkthrough header, flips the active tab between the plain file and a `Base` ↔ working-tree diff, and makes every anchor open use the diff. A side absent at `Base` or in the working tree shows as an empty document. Only Ariad's own diffs flip back.

### Freeze and regenerate

If the branch no longer matches the one the walkthrough was opened on, or its file vanishes, the walkthrough freezes: a warning banner, the cached page visible, nothing interactive but Close, and comment threads hidden. It unfreezes when both match again. A change to the open file re-parses it and returns to page 0.

### Changed-section flags

A successful Emit or To Clipboard snapshots every section of the walkthrough (summary, each decision and weak spot, Manual tests, skip, and each stop's title, anchor, narrative and diagram) as a baseline for that walkthrough path. When the file later changes, typically because `/respond` patched it, sections that differ from the baseline show a **Changed** marker and sections absent from it show **New**, on their own page only. Removed sections show nothing, and a renumbered stop flags its sections falsely. The baseline lasts until the next Emit or To Clipboard; Close, reload, freeze and Restore leave it alone.

### Comments and review

While a walkthrough is open and not frozen, the reviewer comments through VS Code's comment UI: one standalone, editable draft per thread, plus a general comment in the sidebar footer. Drafts persist silently. Close with drafts asks before dropping them.

- **Task mode** (`Context` isn't `overview`): any line of any repo file, or of its base side in a diff. **Emit** writes `.agent-temp/<branch>/reviews/<task-id>.json` and `.md` (asking before overwriting), then clears the drafts. **Restore** is enabled while those files exist; it merges them back into the drafts and deletes them. `/respond` reads the `.md`.
- **PR mode** (`Context: overview`): only lines inside the diff hunks of `Base` against the working tree, context lines included, on either side; a file absent at `Base` counts as one hunk. **To Clipboard** copies a markdown review for GitHub and keeps the drafts. **Clear** is enabled only after a copy with no draft change since, and asks before deleting the drafts.

## Constraints and conventions

- **Walkthrough schema**: owned by code-skills `skills/walkthrough/format.md`, 2.x only. The parser must match it exactly; change both together.
- **Review file (JSON schema version 1)**: Ariad's own contract with `/respond`.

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
- **Drift**: Ariad assumes the code doesn't change between commenting and emitting or copying, nor between emitting and `/respond`.

## Decisions

- **Strict parser, no tolerance**: anything off-schema is refused with its line, so walkthrough-format drift surfaces immediately. See [the v1 walkthrough](walkthroughs/1-feat-ariad-v1.md).
- **The host owns all state, persisted in `workspaceState`**, including the last parsed walkthrough, so a frozen page still renders after its file is gone. See [the v1 walkthrough](walkthroughs/1-feat-ariad-v1.md).
- **Base content is read through `git:` documents** (the same URI the diff editor shows), not `repository.show`. See [the v1 walkthrough](walkthroughs/1-feat-ariad-v1.md).
- **Symbol lookup asks the language server once**, then falls back to a regex with a "may be approximate; click again" warning; the stable API has no readiness signal. See [the v1 walkthrough](walkthroughs/1-feat-ariad-v1.md).
- **PR-mode ranges come from hunk headers**, with absence at `Base` checked separately, because an untracked file's diff is empty. See [the v1 walkthrough](walkthroughs/1-feat-ariad-v1.md).
- **Schema 1.x dropped, not supported alongside 2.x**: old walkthroughs are refused with a message to regenerate, so the parser stays strict and single-shaped. See [the schema 2 walkthrough](walkthroughs/2-feat-walkthrough-schema-2.md).
- **Change markers compare section snapshots, not diffs**: each section is serialised from the parsed model and compared by key, so markers survive reformatting and need no stored file text; a full regeneration flags most sections, which is accepted. See [the schema 2 walkthrough](walkthroughs/2-feat-walkthrough-schema-2.md).
