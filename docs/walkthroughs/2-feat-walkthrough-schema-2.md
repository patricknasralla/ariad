# Walkthrough 2: Walkthrough schema 2

- Version: 2.0
- Id: `2`
- Base: `950c0a4`
- Context: overview

## Summary

code-skills 0.5.0 moved walkthroughs to schema 2.0, and Ariad refused every 2.0 file because it only knew 1.0. This PR makes Ariad read 2.x only. A stop now has one `Anchor` and a prose narrative, every decision carries `Tests`, and page 0 gains a Manual tests section with a Copy button on each code block. Older files are refused with a message telling the reader to regenerate them.

It also helps on the second pass of a review. In the per-task loop, the developer reviews in Ariad, emits, and `/respond` patches the walkthrough in place. Until now, the reviewer couldn't see what `/respond` had changed. Ariad now snapshots every section of the walkthrough when the review leaves (Emit or To Clipboard). After the file changes, sections that differ from the snapshot show "Changed" and sections absent from it show "New".

The parts, in stop order: parsing schema 2.0, section snapshots and their storage in the host, and the webview.

```mermaid
flowchart TD
  v["[1] src/core/walkthrough/parse.ts#parseVersion"] --> n["[1] src/core/walkthrough/lines.ts#WalkthroughLines.narrative"]
  n --> s["[2] src/core/walkthrough/sections.ts#sections"]
  s --> b["[2] src/extension/baselines.ts#Baselines"]
  b --> m["[3] webview/components/parts.tsx#Marker"]
```

### Cross-cutting decisions

None.

### Manual tests

Package the extension with the command from `CLAUDE.md`, then install the `.vsix` through the Extensions view's "Install from VSIX…" and reload. This walkthrough is itself a 2.0 file, so it serves as the test input.

```sh
npx @vscode/vsce package
```

1. Open `docs/walkthroughs/1-feat-ariad-v1.md` through Open…; expect `Ariad: docs/walkthroughs/1-feat-ariad-v1.md:3: schema 1.0 is no longer supported; regenerate with /walkthrough`, and the list stays.
2. Open this walkthrough; expect page 0 to show the summary, the diagram, Cross-cutting decisions, then Manual tests with a Copy button on the `sh` block, then Skip. No "Changed" or "New" markers show.
3. Click Copy on the `sh` block and paste somewhere; expect exactly `npx @vscode/vsce package`, without the fence lines or the word "Copy".
4. Page to a stop; expect the title, a clickable `Anchor`, the narrative paragraphs, any diagram, then Decisions with `Tests` and Weak spots. Entering the page opens the stop's `Anchor`.
5. Add a comment and click To Clipboard. Then edit one decision's `Why` in this file, add a new weak spot to a stop, and save; expect the view to return to page 0, the edited decision to show "Changed" and the new weak spot "New" on their pages, with the same badge style.
6. Close and reopen the walkthrough, or reload the window; expect the markers to still show. Click To Clipboard again; expect them to clear. Revert your edits to this file.

## Skip

- `docs/spec.md`: project spec updated for schema 2.x, Manual tests and changed-section flags.
- `src/core/walkthrough/first-anchor.test.ts`: one test renamed to "uses stop N's Anchor on page N".
- `src/core/walkthrough/fixtures/2-feat-team-artifacts.md`: converted to 2.0 in place, keeping its name and four stops; the content is illustrative.
- `webview/components/WalkthroughPage.tsx`: passes the new `changes` prop through to `Summary` and `Stop`.

## Stop 1: Parsing schema 2.0

- Anchor: `src/core/walkthrough/parse.ts#parseVersion`

The parser stays strict: anything off-schema is refused with its line. The new risk was an old file failing with a confusing "expected `- Id:`" error. So the version is read first, straight after the heading, and only the one supported major is accepted, with a message saying what to do otherwise. A file with no `Version` bullet counts as 1.0.

The summary and stop narratives share one rule, plain paragraphs only, so one reader serves both. It refuses headings, other fences and list lines, and names what it expected. The overview diagram stays required, as the schema says. Manual tests is the opposite case, free markdown up to `## Skip`, so it has its own small reader. A decision's `Tests` is either `none` or an anchor list. Entering a stop page now opens its single `Anchor`.

### Decisions

#### D1.1: Version read before any other header field

- Anchors: `src/core/walkthrough/parse.ts#parseVersion`, `src/core/walkthrough/parse.ts#SCHEMA_MAJOR`, `src/core/walkthrough/model.ts#Walkthrough`
- Tests: `src/core/walkthrough/parse.test.ts`
- Why: a 1.0 file is refused with "regenerate" rather than "expected `- Id:`". A missing bullet is treated as `1.0` and goes through the same branch as other old majors, so the "regenerate" message has one site. The supported major is one constant, `SCHEMA_MAJOR`, used by both refusals. Only the line after the heading is checked, so a pre-2.0 file with a `- Version:` line further down is still treated as 1.0. Malformed values (`2`, `v2.0`, `2.0.1`) are ordinary parse errors on that line. `Walkthrough.version` is kept although nothing reads it yet, because the spec's model lists it.
- Alternatives: scan the first `n` lines for `- Version:`, rejected because the check is already confined to one line. Dropping `version` until something reads it was also raised, and rejected.

#### D1.2: One narrative reader for summary and stops

- Anchors: `src/core/walkthrough/lines.ts#WalkthroughLines.narrative`, `src/core/walkthrough/lines.ts#WalkthroughLines.stop`, `src/core/walkthrough/parse.ts#parseWalkthrough`
- Tests: `src/core/walkthrough/parse.test.ts`
- Why: the summary ends at ```` ```mermaid ````, and a stop narrative at ```` ```mermaid ```` or `### Decisions`. Both refuse headings, any other fence and list lines, and fail at the narrative's start on EOF. A heading in the summary almost always means the diagram is missing, so the message reads "Summary can't contain a heading; expected ```mermaid". The overview diagram stays required even for a small change, because the schema marks only the stop diagram `[optional]`. Making it optional is a code-skills schema change first.
- Alternatives: none considered

#### D1.3: Manual tests read separately from narratives

- Anchors: `src/core/walkthrough/lines.ts#WalkthroughLines.manualTests`
- Tests: `src/core/walkthrough/parse.test.ts`
- Why: `None.` gives `undefined`. Otherwise the body is the raw lines up to the exact line `## Skip`, trimmed, with no structural checks. Reaching EOF or finding an empty body is an error. The only part shared with `narrative` is collect, join and trim. `orNone` returns arrays and fails on zero entries, which doesn't fit a string body.
- Alternatives: a shared "lines until end" helper, or routing `None.` through `orNone`. Rejected, because a helper would save about three lines and add a parameterised abstraction.

#### D1.4: Decision `Tests` is `none` or anchors

- Anchors: `src/core/walkthrough/lines.ts#WalkthroughLines.optionalAnchors`, `src/core/walkthrough/lines.ts#WalkthroughLines.decisions`
- Tests: `src/core/walkthrough/parse.test.ts`
- Why: exactly `- Tests: none` gives `[]`, and anything else goes through `anchors("Tests")`, so `None` or free text fails as non-backticked anchors.
- Alternatives: none considered

#### D1.5: `firstAnchor` keeps its name

- Anchors: `src/core/walkthrough/first-anchor.ts#firstAnchor`
- Tests: `src/core/walkthrough/first-anchor.test.ts`
- Why: on a stop it returns `stop.anchor`, the stop's only anchor, which is still the first anchor opened on that page. The branch spec names the module `first-anchor.ts`.
- Alternatives: rename to `pageAnchor`, rejected as churn for no clarity gain.

### Weak spots

#### W1.2: Model type changes not anchored (open verifier finding)

- Anchors: `src/core/walkthrough/model.ts#Stop`, `src/core/walkthrough/model.ts#Decision`
- Detail: `Stop` replaced `lookFor`, `anchors` and `tests` with `anchor` and `narrative`, and `Decision` gained `tests`. No decision anchors either type. Left open after the third verifier pass.

#### W1.1: A `## Skip` line inside a Manual tests fence ends the section early

- Anchors: `src/core/walkthrough/lines.ts#WalkthroughLines.manualTests`
- Detail: the rest of the file then fails to parse. Left because tracking fences would add parser state for an unlikely case.

## Stop 2: Section snapshots and baselines

- Anchor: `src/core/walkthrough/sections.ts#sections`

Change markers need a stable key and a comparable text for each section. Decisions and weak spots already carry `D<N>.<n>` and `W<N>.<n>` ids, so those are the keys. The text is the model slice serialised with `JSON.stringify`, so no file text needs storing. This lives in `src/core`, so it is tested without the extension host.

In the host, `Baselines` keeps one snapshot per walkthrough path in `workspaceState`, and owns the rule that no snapshot means no markers. Emit and To Clipboard take the snapshot only once they have done their work, from the walkthrough the session already parsed. After any review action the host re-posts the page, so the markers clear straight away. Code-block copies go through the host too.

```mermaid
flowchart LR
  e["[2] src/extension/review-files.ts#ReviewFiles.emit"] --> set["[2] src/extension/baselines.ts#Baselines.set"]
  c["[2] src/extension/pr-review.ts#PrReview.copy"] --> set
  r["[2] src/extension/extension.ts#activate.refresh"] --> ch["[2] src/extension/baselines.ts#Baselines.changes"]
```

### Decisions

#### D2.1: Sections keyed by parsed ids, text by `JSON.stringify`

- Anchors: `src/core/walkthrough/sections.ts#sections`, `src/core/walkthrough/sections.ts#changes`, `src/core/walkthrough/sections.ts#stopKey`, `src/core/walkthrough/sections.ts#Sections`, `src/core/walkthrough/sections.ts#ChangeKind`, `src/core/walkthrough/sections.ts#Changes`, `webview/components/Summary.tsx#Summary`
- Tests: `src/core/walkthrough/sections.test.ts`
- Why: decision and weak spot ids already are `D<N>.<n>` and `W<N>.<n>`. The summary, Manual tests, skip list and each stop's title, `Anchor`, narrative and diagram are the other sections; the header isn't one. `changes` treats a key missing from the baseline as "new" and any other difference as "changed". `stopKey` builds `stop-<N>` for both `sections` and the webview, and one `Changes` type (`Record<string, ChangeKind>`) is shared by the host, the messages and the webview. The fixed keys `summary`, `manual-tests` and `skip` stay as literals in `Summary.tsx`, matching the spec's table; constants for three one-use literals didn't seem worth it.
- Alternatives: none considered

#### D2.2: `Baselines.changes` returns `{}` without a baseline

- Anchors: `src/extension/baselines.ts#Baselines.changes`, `src/extension/extension.ts#activate.refresh`, `src/shared/messages.ts#HostMessage`
- Tests: `test/extension/review-files.test.ts`
- Why: without it, a missing baseline would flag every section "new". Keeping the rule in `Baselines` keeps `changes` pure, and the host's `walkthrough` post computes its `changes` in one call.
- Alternatives: none considered
- Departure: the spec asks for an extension test showing that a later file change produces `changes`. The test checks this through `Session.reload` and `Baselines.changes` rather than the webview post, because tests can't observe what the view receives. The post itself, in `activate.refresh`, is untested; it is a one-liner.

#### D2.3: Snapshot only after a successful Emit or copy

- Anchors: `src/extension/review-files.ts#ReviewFiles.emit`, `src/extension/pr-review.ts#PrReview.copy`
- Tests: `test/extension/review-files.test.ts`, `test/extension/pr-review.test.ts`
- Why: `emit` takes the snapshot after writing both review files, and `copy` after writing to the clipboard. Early returns (no drafts, overwrite cancelled) and thrown errors skip it, so a failed or cancelled action keeps the old baseline. Both use the session's cached parse rather than re-reading the file.
- Alternatives: none considered

#### D2.4: Refresh after every review action

- Anchors: `src/extension/extension.ts#activate.runReview`
- Tests: none
- Why: clearing or marking the drafts already triggers a refresh, but relying on that would tie marker clearing to the order of draft-change events. An explicit `.finally(() => void refresh())` is simpler to reason about. It also runs after Restore, Clear and failures, which is harmless.
- Alternatives: none considered

#### D2.5: Code blocks copied through the host

- Anchors: `src/extension/extension.ts#activate.onWebviewMessage`, `src/shared/messages.ts#WebviewMessage`
- Tests: none
- Why: the webview posts `copyCode`, and the host writes it with `vscode.env.clipboard.writeText`, as PR copy does, because webviews can't reliably write to the clipboard themselves.
- Alternatives: none considered

### Weak spots

#### W2.1: Stop narrative gives reasons its decisions don't record (open verifier finding)

- Anchors: `src/core/walkthrough/sections.ts#sections`, `src/extension/baselines.ts#Baselines`
- Detail: the narrative says serialising with `JSON.stringify` means "no file text needs storing", and that `Baselines` keeps snapshots in `workspaceState`. Neither D2.1 nor D2.2 records those reasons or the choice of `workspaceState`. Left open after the third verifier pass.

## Stop 3: The webview

- Anchor: `webview/components/parts.tsx#Marker`

Every section shares one `Marker` and one badge style, placed in the heading of its section. Page 0's `h1` is the walkthrough header, which isn't a section, so the summary's marker stands alone above the summary text. On a stop, the title, `Anchor`, narrative and diagram are wrapped together so the marker belongs to the whole block.

Copy buttons are added to the rendered Manual tests after render and copy only the code. Snarkdown stays as the markdown renderer. None of this is covered by automated tests, and the visuals haven't been checked in a running VS Code.

### Decisions

#### D3.1: One `Marker`, placed in each section's heading

- Anchors: `webview/components/parts.tsx#Marker`, `webview/components/parts.tsx#Decision`, `webview/components/parts.tsx#WeakSpot`, `webview/components/Summary.tsx#Summary`, `webview/components/Stop.tsx#Stop`, `webview/style.css`
- Tests: none
- Why: one `.marker` style reads "Changed" or "New". Decisions and weak spots put it in their `h3`, and Manual tests and Skip in their `h2`. On a stop it sits in the `h1`, with the title, `Anchor`, narrative and diagram wrapped in one `<section>`. On page 0 the summary's marker is a standalone badge above the summary text, because the `h1` there is the header, which isn't a section. `Decision` also renders the new `Tests` field.
- Alternatives: none considered

#### D3.2: Copy buttons added to the rendered Manual tests

- Anchors: `webview/components/Summary.tsx#ManualTests`
- Tests: none
- Why: a `useEffect` keyed on the markdown adds a `button.copy` to each rendered `pre`. It copies the inner `code`'s `textContent`, which leaves out the button's label and the fence lines. This relies on Preact leaving `dangerouslySetInnerHTML` alone while `__html` is unchanged. When the markdown changes, the effect re-runs on the fresh DOM.
- Alternatives: none considered

### Weak spots

#### W3.1: Snarkdown's rendering of Manual tests

- Anchors: `webview/components/Summary.tsx#ManualTests`
- Detail: fences render as `<pre><code>` blocks and numbered lists as `<ol>`, both fine. Paragraphs become `<br />` rather than `<p>`, as in the summary. The global `ul { list-style: none }` would hide the bullets of an unordered list in Manual tests. Left because the format only asks for a numbered list.

#### W3.2: Marker and copy-button styling not checked visually

- Anchors: `webview/style.css`
- Detail: only typechecked, linted and built, not looked at in a running VS Code.

#### W3.3: No automated webview tests

- Anchors: `webview/components/Summary.tsx#Summary`, `webview/components/Stop.tsx#Stop`
- Detail: markers, the `Tests` field and copy buttons are untested, because the project has no webview test setup.
