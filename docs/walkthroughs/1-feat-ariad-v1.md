# Walkthrough 1: Ariad v1

- Id: `1`
- Base: `0cc0eb0`
- Context: overview

## Summary

Builds Ariad from scratch: a VS Code extension that lists a branch's walkthroughs in the secondary sidebar, parses one strictly and shows it page by page, jumps to code anchors, renders and links Mermaid diagrams, toggles a `Base` ↔ working-tree diff, freezes on branch switch or lost file, and collects review comments through VS Code's comment UI. Task walkthroughs emit a review file for `/respond`; PR walkthroughs copy a markdown review for GitHub and only allow comments inside diff hunks. Core logic is `vscode`-free and unit-tested; the host owns all state and persists it in `workspaceState`; the Preact webview only renders and posts intents.

```mermaid
flowchart TD
  n1["[1] src/core/walkthrough/parse.ts#parseWalkthrough"] --> n3["[3] src/extension/session.ts#Session"]
  n3b["[3] src/core/discovery.ts#rankWalkthroughs"] --> n2["[2] src/extension/extension.ts#activate"]
  n3 --> n2
  n2 <--> n2b["[2] src/shared/messages.ts#HostMessage"]
  n2 --> n4["[4] src/extension/navigate.ts#openAnchor"]
  n5["[5] webview/components/Mermaid.tsx#Mermaid"] --> n2
  n2 --> n6["[6] src/extension/diff-mode.ts#registerDiffMode"]
  n4 --> n6b["[6] src/extension/diff-mode.ts#showDiff"]
  n2 --> n7["[7] src/extension/comments.ts#Comments"]
  n7b["[7] src/core/hunks.ts#hunkRanges"] --> n7
  n2 --> n8["[8] src/extension/review-files.ts#ReviewFiles"]
  n2 --> n8b["[8] src/extension/pr-review.ts#PrReview"]
  n9["[9] package.json"]
```

### Cross-cutting decisions

#### D0.1: The memento is the only state

- Anchors: `src/extension/session.ts#Session`, `src/extension/session.ts#SessionState`, `src/extension/drafts.ts#Drafts`
- Why: the session (`none`, `open` or `frozen`) and the drafts live in `workspaceState` and are read from there on every use, so nothing in memory can drift from what a reload restores. Both `open` and `frozen` carry the last parsed walkthrough as `cached`: if the file vanished while VS Code was closed (e.g. `main` checked out, so the PR walkthrough is gone), there's nothing to parse, and the walkthrough must still reopen frozen.
- Alternatives: `cached` only on `frozen`, as first specified (no model to freeze on after a reload with the file gone)

#### D0.2: Base content is read through `git:` documents

- Anchors: `src/extension/git.ts#Git`, `src/extension/diff-mode.ts#showDiff`, `src/extension/navigate.ts#openAnchor`, `src/extension/collect-review.ts#collectReview`
- Why: the diff editor already reads `toGitUri(file, Base)`, so `stat` and `openTextDocument` on that URI keep one source of truth for diffs, `(removed)` anchors, base-side comments and old-side excerpts. It also gives current text and a `languageId` for old-side files. The git file system provider throws for a path absent at the ref, which every caller treats as "absent at `Base`".
- Alternatives: `repository.show(Base, path)` (fetches the same text a second time)
- Departure: the branch spec read base content with `repository.show`; only `diffWith` (for PR hunks) uses the repository directly.

#### D0.3: Core stays `vscode`-free

- Anchors: `src/core/anchor.ts#findSymbol`, `src/core/anchor.ts#findSymbolFallback`, `src/core/walkthrough/first-anchor.ts#firstAnchor`, `src/core/review/build.ts#buildReview`, `src/core/hunks.ts#hunkRanges`
- Why: `CLAUDE.md` keeps parsing, anchor resolution and the review model in core so Vitest covers them. That pushed symbol-tree matching (over a structural `SymbolNode<T>`), first-anchor selection, review building and hunk parsing into core; the extension only fetches inputs and converts results (e.g. the regex fallback returns an offset the host turns into a position).
- Alternatives: none considered

## Skip

- `docs/spec.md`: the project spec, folded in from the branch spec.
- `CLAUDE.md`: the docstring rule now allows more than one line when needed.
- `package-lock.json`: generated.
- `.gitignore`: build outputs and test downloads.
- `.vscodeignore`: packages only `dist`, `media`, `package.json`, README and LICENSE.
- `biome.json`: Biome defaults.
- `media/ariad.svg`: placeholder container icon.
- `media/diff-on-light.svg`: placeholder toggle icon.
- `media/diff-on-dark.svg`: placeholder toggle icon.
- `media/diff-off-light.svg`: placeholder toggle icon.
- `media/diff-off-dark.svg`: placeholder toggle icon.
- `webview/style.css`: theme-variable styling.
- `src/core/walkthrough/fixtures/2-feat-team-artifacts.md`: a copy of a code-skills PR walkthrough, used as the parser fixture.
- `src/core/review/fixtures/sample-review.ts`: review test fixture.
- `src/core/review/__snapshots__/build.test.ts.snap`: generated JSON snapshot.
- `src/core/review/__snapshots__/render-task.test.ts.snap`: generated snapshot; read it to see the task `.md` layout.
- `src/core/review/__snapshots__/render-pr.test.ts.snap`: generated snapshot; read it to see the clipboard layout.
- `test/extension/memento.ts`: in-memory memento for the extension tests.

## Stop 1: Walkthrough model and parser

- Look for: places where the parser is looser or stricter than `format.md`, and error lines pointing at the wrong line.
- Anchors: `src/core/walkthrough/model.ts#Walkthrough`, `src/core/walkthrough/model.ts#Stop`, `src/core/walkthrough/model.ts#Diagram`, `src/core/walkthrough/model.ts#DiagramNode`, `src/core/walkthrough/parse.ts#parseWalkthrough`, `src/core/walkthrough/lines.ts#WalkthroughLines`, `src/core/walkthrough/lines.ts#WalkthroughParseError`, `src/core/walkthrough/first-anchor.ts#firstAnchor`
- Tests: `src/core/walkthrough/parse.test.ts`, `src/core/walkthrough/first-anchor.test.ts`

### Decisions

#### D1.1: A hand-written cursor, one method per schema element

- Anchors: `src/core/walkthrough/lines.ts#WalkthroughLines`, `src/core/walkthrough/lines.ts#WalkthroughParseError`
- Why: the schema is line-oriented and must be matched exactly, with the failing line reported. `WalkthroughParseError` carries the bare problem and a 1-based line, so the host formats `Ariad: <path>:<line>: <message>`. Blank lines are skipped only between elements, not inside bullet lists, matching "exactly". Rejection tests mutate the fixture and assert the exact error line.
- Alternatives: none considered

#### D1.2: Decision numbers checked by stop prefix only

- Anchors: `src/core/walkthrough/lines.ts#WalkthroughLines`
- Why: `D<N>.` must carry the stop's number, but `<n>` isn't checked for order: `format.md` doesn't require it, and real walkthroughs have reordered entries. Stop numbers stay strictly sequential.
- Alternatives: requiring `1..n` (rejected real walkthroughs)

#### D1.3: Diagram nodes checked after all stops are parsed

- Anchors: `src/core/walkthrough/parse.ts#parseWalkthrough`, `src/core/walkthrough/model.ts#DiagramNode`
- Why: the overview diagram precedes the stops, so the stop count is unknown when it's read. Only `id["[N] <anchor>"]` nodes are allowed; other shapes are refused by a regex over the line with quoted strings blanked out, so no label escapes the `[N]` check.
- Alternatives: none considered

#### D1.4: Anchors stay raw strings in the model

- Anchors: `src/core/walkthrough/model.ts#Walkthrough`
- Why: the ` (removed)` suffix included; they're parsed only on click by `core/anchor.ts`. `headingId` and `id` are kept apart because the heading id and the `- Id:` value can differ.
- Alternatives: none considered

### Weak spots

#### W1.1: Exact-match strictness

- Anchors: `src/core/walkthrough/lines.ts#WalkthroughLines`
- Detail: harmless variation (trailing spaces, `* ` bullets) is rejected, and the error is the only feedback. Intended.

#### W1.2: Only one real walkthrough is a fixture

- Anchors: `src/core/walkthrough/parse.test.ts`
- Detail: task walkthroughs were checked by hand, not in the test suite.

## Stop 2: Host, messages and the webview

- Look for: a stale result overwriting a newer one, a list replacing an open walkthrough, and controls left enabled while frozen.
- Anchors: `src/shared/messages.ts#HostMessage`, `src/shared/messages.ts#WebviewMessage`, `src/shared/messages.ts#Footer`, `src/extension/extension.ts#activate`, `src/extension/view.ts#WalkthroughView`, `webview/App.tsx#App`, `webview/components/WalkthroughPage.tsx#WalkthroughPage`, `webview/components/List.tsx#List`, `webview/components/Summary.tsx#Summary`, `webview/components/Stop.tsx#Stop`, `webview/components/parts.tsx`, `webview/components/Footer.tsx#Footer`, `webview/main.tsx`, `webview/vscode.ts#post`
- Tests: `test/extension/activate.test.ts`

### Decisions

#### D2.1: `refresh` projects the whole state

- Anchors: `src/extension/extension.ts#activate`
- Why: every state change ends in `refresh`, which posts the open walkthrough (or the list), sets `ariad.walkthroughOpen`, re-points the open-file watcher and syncs the comment threads. A counter drops results from slower, older refreshes, and a list result is dropped once a walkthrough is open. External triggers (branch change, focus, watchers) call `sync` (session check, then refresh); webview messages call `refresh` alone, so a page click doesn't stat the file.
- Alternatives: calling each projection from every state-changing site

#### D2.2: The webview asks with `ready`; the host writes the HTML

- Anchors: `src/extension/view.ts#WalkthroughView`, `webview/App.tsx#App`
- Why: a message posted before the webview script loads is lost, so the webview posts `ready` on mount and the host answers with the current state; `post` drops silently while unresolved. There's no Vite HTML entry: the host writes the HTML around `dist/webview/index.js`.
- Alternatives: none considered
- Departure: the branch spec had no `ready` message and listed `webview/index.html`; it also listed an `error` host message, which isn't implemented, since errors are VS Code notifications and the view stays on the list.

#### D2.3: Frozen pages disable everything but Close through a `<fieldset disabled>`

- Anchors: `webview/components/WalkthroughPage.tsx#WalkthroughPage`, `webview/components/Mermaid.tsx#Mermaid`
- Why: a disabled fieldset disables every button inside it with no prop drilling. Header controls outside it are disabled explicitly; Mermaid node listeners check `fieldset:disabled` at click time, since a `frozen` prop would re-render the diagram. The host also ignores `anchor`, `node` and page changes unless `open`, covering a click posted just before the frozen render.
- Alternatives: a `frozen` prop through every component

#### D2.4: The footer textarea is uncontrolled

- Anchors: `webview/components/Footer.tsx#Footer`
- Why: `general` posts on every keystroke and every draft change refreshes the view, so a host value applies only while the textarea isn't focused; a lagging message can't eat keystrokes, while a restore still shows.
- Alternatives: none considered

#### D2.5: Prose renders through snarkdown, unsanitised

- Anchors: `webview/components/parts.tsx`
- Why: sanitisation is out of scope for the prototype. `Anchors:` and `Tests:` entries and skip paths are clickable chips (`<button class="anchor">`); diagram nodes are clickable separately (D5.1); backticks in prose stay plain `<code>`.
- Alternatives: none considered

### Weak spots

#### W2.1: Refresh on every keystroke

- Anchors: `src/extension/extension.ts#activate`
- Detail: typing in the general textarea posts the whole walkthrough model each time. Fine at walkthrough sizes; debounce if it lags.

#### W2.2: Multi-paragraph prose

- Anchors: `webview/components/parts.tsx`
- Detail: snarkdown joins paragraphs with `<br />` rather than `<p>`s.

#### W2.3: No webview DOM tests

- Anchors: `webview/components/WalkthroughPage.tsx#WalkthroughPage`, `webview/components/Footer.tsx#Footer`, `webview/components/Mermaid.tsx#Mermaid`
- Detail: there's no DOM test setup, so frozen rendering, diagram clicks and the footer buttons are untested by automation.

## Stop 3: Discovery, git and the session lifecycle

- Look for: a missed refresh trigger, a freeze that loses the page, and an unfreeze that skips the re-parse.
- Anchors: `src/core/discovery.ts#rankWalkthroughs`, `src/extension/walkthrough-files.ts#discover`, `src/extension/git.ts#createGit`, `src/extension/session.ts#Session.open`, `src/extension/session.ts#Session.restore`, `src/extension/session.ts#Session.sync`, `src/extension/session.ts#Session.reload`, `src/extension/session.ts#Session.uri`
- Tests: `src/core/discovery.test.ts`, `test/extension/session.test.ts`

### Decisions

#### D3.1: The PR walkthrough matches `^\d+-<branch>\.md$` exactly

- Anchors: `src/core/discovery.ts#rankWalkthroughs`
- Why: with the branch regex-escaped, branch `x` can't pick up `3-feat-x.md`. A branch has one PR, so there's no PR-number ordering. Directories are read with `workspace.fs.readDirectory`, since `findFiles` skips the git-ignored `.agent-temp`.
- Alternatives: `endsWith`

#### D3.2: One static watcher on `{docs,.agent-temp}/**`, backed by window focus

- Anchors: `src/extension/extension.ts#activate`
- Why: measured in the extension host, fast `mkdir -p` / `rm -r` report one event on the top folder only, so the glob covers the two folders themselves. Files inside folders made by one `mkdir -p` can go unreported, so window focus refreshes too. The same watcher catches emitted review files (Restore) and a deleted open walkthrough. A second per-file watcher on the open walkthrough handles changes and files opened from outside the workspace.
- Alternatives: `*.md` and `docs/walkthroughs/**` globs (missed folder-level events)

#### D3.3: Branch changes fire only on a real `HEAD.name` change

- Anchors: `src/extension/git.ts#createGit`
- Why: `state.onDidChange` fires on every status change. The wrapper tracks the first repository, including one opened after activation, and uses hand-written minimal `vscode.git` types rather than vendoring `git.d.ts`.
- Alternatives: vendoring the full `git.d.ts`

#### D3.4: `sync` is the one freeze/unfreeze check

- Anchors: `src/extension/session.ts#Session.sync`, `src/extension/session.ts#Session.restore`, `src/extension/session.ts#Session.reload`
- Why: live means the branch equals the open-time branch and the file stats. Not live while `open` → `frozen`; live while `frozen` → re-parse, keeping the page if in range. A change to the open file re-parses at page 0 (a page change); a parse error notifies and closes. On activation an unknown branch counts as matching, because git may not have reported yet; freezing then flashed a false banner.
- Alternatives: none considered

#### D3.5: The stored path is repo-relative, or absolute outside the workspace

- Anchors: `src/extension/session.ts#Session.open`, `src/extension/session.ts#Session.uri`
- Why: Open… accepts any `.md`, and there's no repo-relative form outside the workspace. The same path goes into the review JSON's `walkthrough.path`.
- Alternatives: disabling review for walkthroughs outside the workspace

#### D3.6: Session tests drive `Session.sync` with branch strings

- Anchors: `test/extension/session.test.ts`
- Why: the test workspace is this repo, so a real `git checkout` would disturb the working tree; a temp repo needs its own workspace folder, ruled overkill without CI.
- Alternatives: an activation-level test in a temp repo

### Weak spots

#### W3.1: An unknown branch at activation is trusted

- Anchors: `src/extension/session.ts#Session.restore`, `src/extension/session.ts#Session.open`
- Detail: a detached HEAD at startup reads the same as git not ready, so such a session stays open until the next branch change. Opening before the repo loads stores `branch: undefined`, which freezes once the branch is known.

#### W3.2: Atomic-rename writers keep the page

- Anchors: `src/extension/session.ts#Session.sync`
- Detail: delete-then-create freezes and unfreezes rather than firing a change, so the page is kept instead of returning to 0.

#### W3.3: A change event mid-write closes with an error

- Anchors: `src/extension/session.ts#Session.reload`
- Detail: parsing a partly written file fails and closes the walkthrough. Not seen in practice.

#### W3.4: Watcher race inside VS Code's own terminal

- Anchors: `src/extension/extension.ts#activate`
- Detail: with no focus change, a file inside a folder just made by one `mkdir -p` can need the refresh button.

#### W3.5: Real branch-switch wiring is untested

- Anchors: `test/extension/session.test.ts`
- Detail: the tests cover the session's freeze and unfreeze, not git → `onBranchChange` → `sync`.

## Stop 4: Anchors and navigation

- Look for: the split point for headings with dots or `#`, failure handling order, and superseded opens.
- Anchors: `src/core/anchor.ts#parseAnchor`, `src/core/anchor.ts#findSymbol`, `src/core/anchor.ts#findSymbolFallback`, `src/extension/resolve.ts#resolveSymbol`, `src/extension/navigate.ts#openAnchor`, `src/extension/navigate.ts#selectBaseSide`, `src/extension/navigate.ts#OpenTarget`
- Tests: `src/core/anchor.test.ts`, `test/extension/resolve.test.ts`

### Decisions

#### D4.1: Strip ` (removed)`, then split on the first `#`

- Anchors: `src/core/anchor.ts#parseAnchor`
- Why: `SKILL.md#3. Verify` keeps its dots, and a later `#` stays part of the symbol.
- Alternatives: none considered

#### D4.2: Full name anywhere in the tree, then the dotted path, with heading hashes stripped

- Anchors: `src/core/anchor.ts#findSymbol`
- Why: the markdown provider names headings `## 3. Verify`, so a leading `#… ` is ignored when comparing; without it every markdown anchor fell to the regex, often on the wrong line. A full-name match wins over walking `A.B` from the top level.
- Alternatives: a stricter anchor schema (the anchor already matches the heading text)

#### D4.3: Ask the language server once; an empty result falls back and warns

- Anchors: `src/extension/resolve.ts#resolveSymbol`, `src/extension/navigate.ts#openAnchor`, `src/core/anchor.ts#findSymbolFallback`
- Why: the stable API has no "symbol provider ready" signal; probes showed the first call on a fresh document returning nothing. The fallback is an escaped substring match on the last `.`-segment, no word boundaries (they break symbols like `$x`), and the warning says "position may be approximate; click again".
- Alternatives: retrying once after about 1s
- Departure: the branch spec said to retry once after about 1s.

#### D4.4: Missing file says "file not found"; latest open wins

- Anchors: `src/extension/navigate.ts#openAnchor`
- Why: "file not found" also covers bare paths with no symbol. Opens are async, so a module-level counter is checked before the editor or diff opens and again before a `(removed)` open moves the cursor, so fast paging can't land on an earlier page's anchor. Clicks share the counter with page jumps.
- Alternatives: none considered

#### D4.5: `(removed)` anchors resolve against the base document and focus the base side

- Anchors: `src/extension/navigate.ts#openAnchor`, `src/extension/navigate.ts#selectBaseSide`
- Why: `vscode.diff`'s selection only applies to the working side, so after the diff opens, the editor showing the base URI gets the selection and the built-in `workbench.action.compareEditor.focusSecondarySide` focuses it. A file absent at `Base` is "file not found".
- Alternatives: none considered

#### D4.6: Decision and weak-spot anchors are clickable too

- Anchors: `webview/components/parts.tsx#Anchors`
- Why: they share the `Anchors` component with stop anchors and tests.
- Alternatives: none considered

### Weak spots

#### W4.1: "Not ready" warning on files with no symbols

- Anchors: `src/extension/resolve.ts#resolveSymbol`
- Detail: a file whose provider legitimately returns nothing gets the warning on every symbol click.

#### W4.2: Dotted paths start only at the top level

- Anchors: `src/core/anchor.ts#findSymbol`
- Detail: `A.B` with `A` nested (e.g. in a namespace) falls to the regex, and markdown headings with dots can't be addressed by dotted path.

#### W4.3: Obvious grammar cases are tested

- Anchors: `src/core/anchor.test.ts`
- Detail: the plain `path` and `path#Symbol` cases stay, though a standards review called one obvious; the developer wanted standard-path coverage of this key logic.

#### W4.4: The base-side cursor assumes visible editors

- Anchors: `src/extension/navigate.ts#selectBaseSide`
- Detail: if the diff's editors aren't visible once `vscode.diff` resolves, the cursor stays at the top of the working side, silently.

## Stop 5: Mermaid diagrams

- Look for: labels that don't match their nodes, stale renders after a page change, and lazy chunks that 404.
- Anchors: `webview/components/Mermaid.tsx#Mermaid`, `webview/components/Mermaid.tsx#useThemeKind`, `vite.webview.config.mts`
- Tests: none

### Decisions

#### D5.1: Rendered labels are matched against the parser's nodes

- Anchors: `webview/components/Mermaid.tsx#Mermaid`
- Why: each `g.node`'s trimmed text is looked up in a map from `[N] <anchor>` to node, so the core parser stays the only owner of the label grammar. A node click posts `node`; the host sets the page, then opens the node's anchor instead of the page's first anchor. Relies on Mermaid's default HTML labels, checked against the fixture in headless Chrome.
- Alternatives: re-parsing the rendered text with the label regex

#### D5.2: A render failure closes like a parse error

- Anchors: `webview/components/Mermaid.tsx#Mermaid`, `src/extension/extension.ts#activate`
- Why: `suppressErrorRendering` makes `render` reject cleanly; the webview posts `mermaidError`, and the host shows `Ariad: <path>: diagram failed to render: …` and goes through the same Close (asking first if drafts exist). A `cancelled` flag drops late results from a page you've left.
- Alternatives: none considered

#### D5.3: Theme from the `<body>` kind class

- Anchors: `webview/components/Mermaid.tsx#useThemeKind`
- Why: VS Code exposes the theme kind, not its name; light and high-contrast light map to Mermaid's `default`, all else `dark`, re-rendering on class change. The render keys on `diagram.source`, since the host re-posts the model on every refresh.
- Alternatives: none considered

#### D5.4: Relative webview base, code splitting kept

- Anchors: `vite.webview.config.mts`
- Why: with the default `/` base, Vite's preload helper points chunks at the webview origin root; `base: "./"` resolves against `import.meta.url`. Splitting keeps only the flowchart chunks loading, rather than a ~5 MB `index.js`.
- Alternatives: inlining all dynamic imports

### Weak spots

#### W5.1: Unused diagram chunks ship in the VSIX

- Anchors: `vite.webview.config.mts`
- Detail: `elk`, `cytoscape` and `katex` chunks are packaged though flowcharts don't use them.

## Stop 6: Diff mode

- Look for: absent sides opening without error, the old tab closing, the cursor kept only from the working side, and other extensions' diffs left alone.
- Anchors: `src/extension/diff-mode.ts#registerDiffMode`, `src/extension/diff-mode.ts#DiffMode`, `src/extension/diff-mode.ts#showDiff`, `src/extension/diff-mode.ts#EMPTY_SCHEME`, `src/extension/diff-mode.ts#flip`, `package.json`
- Tests: `test/extension/diff-mode.test.ts`

### Decisions

#### D6.1: Absent sides become an empty `ariad-empty:` document

- Anchors: `src/extension/diff-mode.ts#showDiff`, `src/extension/diff-mode.ts#EMPTY_SCHEME`
- Why: both sides are `stat`ed; an absent one is replaced by an empty document that keeps the file's path, so the language and tab label still match. Covers files new since `Base` and files deleted from the working tree with one path.
- Alternatives: an `untitled:` document (shows dirty); `openTextDocument({ content: "" })` (leaks an untitled document per open)

#### D6.2: Flip closes the old tab and flips back only Ariad's diffs

- Anchors: `src/extension/diff-mode.ts#flip`
- Why: a pinned tab would otherwise stay behind. "Ariad's" means the original side is `ariad-empty:` or equals `gitUri(modified, Base)`, so SCM and merge diffs are left alone. The cursor is kept only when the active editor shows the file being kept, not the base side.
- Alternatives: flipping any diff tab

#### D6.3: Mode lives in the `registerDiffMode` closure; the sidebar button mirrors it

- Anchors: `src/extension/diff-mode.ts#registerDiffMode`, `webview/components/WalkthroughPage.tsx#WalkthroughPage`
- Why: `DiffMode` exposes `on` and `set(on)`; anchor opens read `on`, and `navigate.ts` takes it as a parameter, so it holds no mode state. The title-bar commands and the header's Diff button call the same `set`, and `refresh` sends `diff` so both stay in sync. Not persisted, and not reset on Close.
- Alternatives: none considered
- Departure: the branch spec only had the title-bar toggle; the sidebar button and `diff` message were added in review.

#### D6.4: Branded toggles at `navigation@-10`

- Anchors: `package.json`
- Why: `$(git-compare)` was indistinguishable from git's own icon, so placeholder Ariad SVGs (light and dark, as command icons can't use `currentColor`) replace it. VS Code sorts by order then title; a shared negative order keeps one slot ahead of git's icons in both forms.
- Alternatives: codicons at the default order

### Weak spots

#### W6.1: Another extension at `navigation@-10`

- Anchors: `package.json`
- Detail: the slot then falls to the title tie-break, which differs between the two commands.

#### W6.2: Tests pin this repo's first commit

- Anchors: `test/extension/diff-mode.test.ts`
- Detail: they diff against `87d343c` and rely on files new or present there; renaming them breaks the tests. Chosen over a temp repo.

#### W6.3: Repeated preview options

- Anchors: `src/extension/diff-mode.ts#flip`, `src/extension/navigate.ts#openAnchor`
- Detail: two three-field `showTextDocument` literals; a helper would only wrap one call.

## Stop 7: Comments, drafts and commenting ranges

- Look for: off-by-one between VS Code's 0-based ranges and reviewy's 1-based selections, ranges or threads leaking while closed or frozen, and PR ranges on the right side.
- Anchors: `src/core/review/model.ts#Selection`, `src/core/review/model.ts#Draft`, `src/core/review/model.ts#DraftSet`, `src/core/review/selection.ts#selectionOf`, `src/core/review/selection.ts#spanOf`, `src/extension/drafts.ts#Drafts`, `src/extension/comments.ts#Comments`, `src/extension/comments.ts#registerCommentCommands`, `src/core/hunks.ts#hunkRanges`, `src/core/hunks.ts#newFileRanges`
- Tests: `src/core/review/selection.test.ts`, `src/core/hunks.test.ts`, `test/extension/comments.test.ts`

### Decisions

#### D7.1: Character selections are real

- Anchors: `src/core/review/selection.ts#selectionOf`, `src/extension/comments.ts#Comments.create`
- Why: VS Code's source shows "Add Comment on Current Selection" passes the editor selection with its columns, while the gutter "+" gives a line or whole lines. So `line`, `lines` and `chars` all occur: whole lines (ending at a line end or column 0 of a later line) give `line`/`lines`, anything else `chars`. `lines` threads are rebuilt to the end of the last line by an oversized column the editor clamps, so rebuilding doesn't open every document.
- Alternatives: line selections only

#### D7.2: Threads follow the session and rebuild only on a `Base` or mode change

- Anchors: `src/extension/comments.ts#Comments.sync`, `src/extension/comments.ts#Comments.rebuild`
- Why: `sync` runs on every refresh, including page changes; it remembers the `base` and mode the threads were built for, so they're rebuilt only on open, close, freeze, unfreeze or a reload that changes either. Reassigning `commentingRangeProvider` is the only stable way to make VS Code ask for ranges again. Emit, restore and clear call `rebuild` directly.
- Alternatives: a boolean open/closed flag (left base-side threads on the old ref after a `Base` change)

#### D7.3: The base side is matched by URI equality

- Anchors: `src/extension/comments.ts#Comments.target`, `src/extension/comments.ts#draftUri`
- Why: the `git:` query's `path` rebuilds `gitUri(file, Base)`, which must equal the document URI, as diff mode's flip does, so the query's `ref` format doesn't matter. Both sides must be in the workspace folder, since drafts are rebuilt against it. `draftUri` is the inverse, used for threads and excerpts.
- Alternatives: reading `ref` from the query

#### D7.4: PR ranges come from hunk headers; absence at `Base` is checked separately

- Anchors: `src/core/hunks.ts#hunkRanges`, `src/core/hunks.ts#newFileRanges`, `src/extension/comments.ts#Comments.hunks`, `src/extension/comments.ts#Comments.ranges`
- Why: the `@@ -a,b +c,d @@` counts already include context lines, so each side is `[start, start + count - 1]`, and a zero count has no range. An untracked file's `git diff <Base> -- path` is empty, so the diff can't tell "new" from "unchanged": the provider `stat`s the `git:` URI at `Base` and uses the whole file when it's absent. The new side applies to `file:` documents, the old side to the `git:` base document.
- Alternatives: walking hunk bodies line by line (the header counts are exact)

#### D7.5: Drafts are standalone threads; commands registered apart from the class

- Anchors: `src/extension/comments.ts#registerCommentCommands`, `src/extension/drafts.ts#Drafts`
- Why: `canReply` is false and each thread holds one draft, edited per VS Code's comment sample (cancel restores from the stored draft). Commands are registered separately so tests can build a second `Comments` beside the activated extension's. Draft ids are `max + 1`; `Drafts` takes a required `onChange`, wired to `refresh`, so every change updates the footer.
- Alternatives: a persisted id counter

### Weak spots

#### W7.1: The UI can't add a second thread on a line

- Anchors: `src/extension/comments.ts#Comments.create`
- Detail: VS Code toggles the existing thread instead. The model allows several (restore produces them), but the reviewer can only create them with a selection ending on another line.

#### W7.2: Two uncached git calls per PR range request

- Anchors: `src/extension/comments.ts#Comments.hunks`
- Detail: a `stat` of the `git:` URI (a `git show`) and a `git diff`, on every request. Cache per `(file, base)` if it lags.

#### W7.3: Unsaved edits shift lines relative to hunks

- Anchors: `src/extension/comments.ts#Comments.ranges`
- Detail: the diff is against the file on disk, and ranges update only when VS Code asks again.

#### W7.4: Selection comments outside a hunk rely on VS Code

- Anchors: `src/extension/comments.ts#Comments.create`
- Detail: `create` doesn't re-check hunks; VS Code is relied on to refuse a selection outside the commenting ranges.

#### W7.5: A parse-error close keeps the drafts

- Anchors: `src/extension/session.ts#Session.reparse`
- Detail: no prompt is possible there, and dropping them silently is worse; they reappear on the next walkthrough, since drafts aren't per walkthrough.

#### W7.6: Thread UI flows are untested

- Anchors: `src/extension/comments.ts#Comments.create`
- Detail: there's no API to drive the comment widget, or to answer a modal, from a test.

## Stop 8: Finishing a review

- Look for: id renumbering, excerpt clipping, the order of overwrite check, write and clear, and a copy marking text it didn't copy.
- Anchors: `src/core/review/model.ts#ReviewSet`, `src/core/review/model.ts#parseReviewSet`, `src/core/review/build.ts#buildReview`, `src/core/review/excerpt.ts#excerpt`, `src/core/review/render-sections.ts#renderSections`, `src/core/review/render-task.ts#renderTask`, `src/core/review/render-pr.ts#renderPr`, `src/core/review/merge.ts#merge`, `src/extension/collect-review.ts#collectReview`, `src/extension/review-files.ts#ReviewFiles`, `src/extension/pr-review.ts#PrReview`, `src/extension/drafts.ts#Drafts.markCopied`
- Tests: `src/core/review/build.test.ts`, `src/core/review/excerpt.test.ts`, `src/core/review/render-task.test.ts`, `src/core/review/render-pr.test.ts`, `src/core/review/render-sections.test.ts`, `src/core/review/merge.test.ts`, `test/extension/review-files.test.ts`, `test/extension/pr-review.test.ts`

### Decisions

#### D8.1: The review JSON mirrors reviewy's, with renumbered ids

- Anchors: `src/core/review/model.ts#ReviewSet`, `src/core/review/build.ts#buildReview`, `src/core/review/model.ts#parseReviewSet`
- Why: `/respond` already reads reviewy's shape. `base` holds the walkthrough's `Base` and a `walkthrough` field is added. Ids are renumbered from 1 (draft ids have gaps after deletes) with the general comment last. `parseReviewSet` checks only the version and the comments array: the file is Ariad's own output.
- Alternatives: keeping draft ids; full validation

#### D8.2: Renders share their sections and follow reviewy's layout

- Anchors: `src/core/review/render-sections.ts#renderSections`, `src/core/review/render-task.ts#renderTask`, `src/core/review/render-pr.ts#renderPr`
- Why: General first, then files in code-point order, comments by `(file, start line, id)`, `>` on selected lines, fences lengthened past backticks. The task `.md` adds the `ariad.preamble` and an 8-character base sha. The PR header is `## Review: <title>` with bullets for the Id, `Base` and `Reviewed at`; the shas are full and not backticked so GitHub links them.
- Alternatives: none considered

#### D8.3: Emit writes before clearing; Restore merges before deleting

- Anchors: `src/extension/review-files.ts#ReviewFiles`, `src/core/review/merge.ts#merge`
- Why: emit clears the drafts only after both files are written, so a failure (e.g. a commented file gone) keeps them. Restore appends restored comments after the current max id and joins the general texts as `restored + "\n\n" + current`, then deletes the files, so a failed delete can't lose the review. Restore's enablement reuses the `.agent-temp` watcher and stats the JSON on each refresh.
- Alternatives: a dedicated watcher on the JSON

#### D8.4: One gate per action by mode

- Anchors: `src/extension/extension.ts#activate`
- Why: emit, restore, copy and clear need an open walkthrough with a known branch, and `runReview(mode, …)` drops an action unless the walkthrough's mode matches, so a stale button can't act in the wrong mode. The footer message carries `mode` and one enable flag per button.
- Alternatives: a single `canSecondary` (the spec fixes the footer shape)

#### D8.5: Copy marks only the snapshot it rendered

- Anchors: `src/extension/pr-review.ts#PrReview`, `src/extension/drafts.ts#Drafts.markCopied`, `src/core/review/model.ts#DraftSet`
- Why: `copiedSinceEdit` lives in `DraftSet`, and every draft change clears it. Copy awaits document reads and the clipboard write, so `markCopied` takes the drafts it rendered and does nothing if they've changed since; otherwise text typed mid-copy would count as copied and Clear could delete it. Copy also shows a notification, since a clipboard write is otherwise invisible.
- Alternatives: a separate memento key for the flag

#### D8.6: Excerpts read from current documents

- Anchors: `src/extension/collect-review.ts#collectReview`, `src/core/review/excerpt.ts#excerpt`
- Why: both sides open through `openTextDocument` (working file, or the `git:` document at `Base`), giving current unsaved text and the `languageId`. Excerpts are the selection plus 3 lines of context, clipped at the document ends. Emit and copy share the collection.
- Alternatives: none considered

### Weak spots

#### W8.1: Button and modal flows aren't automated

- Anchors: `test/extension/review-files.test.ts`, `test/extension/pr-review.test.ts`
- Detail: the tests drive `ReviewFiles` and `PrReview` directly; the webview buttons, the overwrite modal and Clear's modal aren't covered.

## Stop 9: Build, packaging and tests

- Look for: the `CLAUDE.md` commands running as written, and the CJS/ESM split.
- Anchors: `package.json`, `vite.webview.config.mts`, `vite.extension.config.mts`, `vitest.config.mts`, `tsconfig.json`, `tsconfig.test.json`, `.vscode-test.mjs`
- Tests: `test/extension/activate.test.ts`

### Decisions

#### D9.1: `.mts` configs and one `tsconfig.json`

- Anchors: `vite.webview.config.mts`, `vite.extension.config.mts`, `vitest.config.mts`, `tsconfig.json`, `tsconfig.test.json`
- Why: `package.json` can't be `"type": "module"` because `dist/extension.js` must be CJS, and Vite warns about ESM `.ts` configs loaded as CJS. One `tsconfig.json` covers `src`, `webview`, `test` and configs so `npx tsc --noEmit` checks everything; `tsconfig.test.json` emits CJS tests to `out/`. Vitest is limited to `src/**/*.test.ts`, away from the mocha tests.
- Alternatives: project references

#### D9.2: `.vscode-test.mjs` builds first

- Anchors: `.vscode-test.mjs`
- Why: `CLAUDE.md` runs `npx vscode-test` directly, so the config builds the extension and compiles the tests itself. This repo is the test workspace.
- Alternatives: an npm `pretest` script

#### D9.3: Engine and type versions

- Anchors: `package.json`
- Why: `engines.vscode` `^1.106.0` is the first stable release with `viewsContainers.secondarySidebar`, which (like `panel`) requires a container icon. `@types/vscode@~1.106.0` matches it and `@types/node@22` matches its Electron Node. `extensionDependencies` names `vscode.git`.
- Alternatives: none considered

### Weak spots

#### W9.1: Packaging warnings

- Anchors: `package.json`
- Detail: `vsce package` warns about the missing `repository` field and LICENSE; left for the developer.

#### W9.2: Tests run on current stable VS Code

- Anchors: `.vscode-test.mjs`
- Detail: not on the `engines` minimum 1.106.

#### W9.3: A diff-mode test flaked once

- Anchors: `test/extension/diff-mode.test.ts`
- Detail: "a removed anchor puts the cursor on the symbol in the base side" failed once and passed on rerun; looks like a timing flake.
