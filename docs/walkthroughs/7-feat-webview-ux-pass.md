# Walkthrough 7: Webview UX pass

- Version: 2.1
- Id: `7`
- Base: `877d355`
- Context: overview

## Summary

After a few days of real use, the Ariad webview was hard to read and clunky to move through. The header's back and forward buttons were the only way between pages, so a reader at the bottom of a stop had to scroll back up, and reaching a distant stop took one click per page. After Emit, the view stayed on a walkthrough whose drafts had just been cleared, a dead end. The list gave no hint which walkthroughs had been reviewed or updated since. The content used sidebar styling: small uppercase headers, tight spacing, decisions that ran together, and anchors that read as plain links behind "Anchor:" labels. This is the last pass before Ariad is published.

This PR adds a bottom nav on every page and a jump menu of all pages, marked New or Changed since the last review. A successful Emit returns to the list, where task rows show Emitted or Updated badges that follow `/respond`'s edits by themselves. The walkthrough is restyled to read like a document: type and spacing scales, bordered cards for decisions and weak spots, anchors as pills with codicons, bordered code blocks, readable Mermaid diagrams and a comment box that grows as you type.

The parts, in stop order: list badges, Emit returning to the list, the jump menu, the navigation controls, the document styling, the anchor pills, then the diagrams.

```mermaid
flowchart TD
  n1["[1] src/extension/review-files.ts#ReviewFiles.badge"] --> n2["[2] src/extension/extension.ts#activate.onWebviewMessage"]
  n3["[3] src/extension/jump-menu.ts#pickPage"] --> n4["[4] webview/components/WalkthroughPage.tsx#WalkthroughPage"]
  n4 --> n5["[5] webview/style.css"]
  n5 --> n6["[6] webview/components/parts/AnchorPill.tsx#AnchorPill"]
  n5 --> n7["[7] webview/components/Mermaid.tsx#Mermaid"]
```

### Cross-cutting decisions

#### D0.1: Icons from `@vscode/codicons`

- Anchors: `package.json`, `webview/main.tsx`, `webview/components/Icon.tsx#Icon`
- Tests: none
- Why: the dependency was approved in the plan. The CSS is imported in `webview/main.tsx`, so Vite bundles it into `index.css` and emits the font as `index.ttf`, which the existing CSP and `localResourceRoots` already allow. The install also added an `allowScripts` entry for `@vscode/vsce-sign` after an npm warning, kept deliberately.
- Alternatives: none considered

### Manual tests

Build the extension and install the `.vsix` (README, "Building from source"), or run it in an Extension Development Host. Use a branch with a `.agent-temp/<branch>/spec.md` and a task walkthrough of several stops that has a Manual tests code block, a decision with no tests, and ideally a `(removed)` anchor.

```bash
npm run build
npx @vscode/vsce package
code --install-extension ariad-<version>.vsix
```

1. Open the Ariad view on a branch with no walkthroughs; expect the muted line "No walkthroughs on this branch." with an inline `Open…` link that opens the file picker. On a branch with walkthroughs, expect the branch name (truncated, full name on hover) then refresh and go-to-file icon buttons, with no full-width `Open…` button, and section headers in small, muted, sentence-case text.
2. Open a task walkthrough; expect the header `‹ ↩ Summary · 0/N ⌄ › Diff ✕` drawn with codicons, with `‹` and `↩` disabled, and `next stop ›` at the bottom right of the summary.
3. Click `next stop`; expect stop 1 at the top of the page with its anchor opened, and Back, Summary and `next stop` grouped at the bottom right, all the same height, Back and Summary on a faint button background. On the last stop, expect `next stop` greyed but still there.
4. Click the position label; expect a quick-pick of "Summary" then "Stop N: <title>" with no backticks or emphasis markers, the current page active and described "current". Choose a stop; expect the view to go there and open its anchor.
5. Read the summary and a stop in a dark theme; expect a title around 1.6× body size, a bold narrative, and section headings in sentence case with a light line above.
6. Look at a decision; expect a card with a light border and subtly tinted background, clear of the scrollbar. The `D` title is larger than the body and bold, the field labels body size, bold and muted, with clear gaps between title, pill rows and fields.
7. Under a decision, expect anchor pills (a `code` icon, the symbol, then a dimmed basename; or a `file` icon and basename), then test pills with a `beaker` icon on their own row. A decision with no tests shows a faded "no tests" pill that does nothing when clicked. Hover a pill for its full anchor; click it to open the anchor. A `(removed)` anchor shows `diff-removed`, faded and struck through. The skip list shows pills followed by reasons, with no "Anchor:" or "Tests:" labels on the page.
8. Look at the Manual tests code block; expect a light outline and a `copy` icon button at the top right that text doesn't run under. Click it; expect the code on the clipboard.
9. Look at a diagram; expect it on a background darker than the panel, with no glow around nodes and flat node borders in the arrows' colour. Narrow the view; expect the text to keep its size and the diagram to scroll sideways.
10. Type several lines into the general comment box; expect it to start taller, grow with the text, stop at about 40% of the view height, then scroll.
11. Add a comment and click Emit; expect the list, with the row showing **Emitted**. Emit with no drafts, or cancel the overwrite prompt; expect the view to stay on the walkthrough.
12. With the list showing, edit the emitted walkthrough's file on disk (e.g. a decision's Why); expect the row to flip to **Updated** without clicking refresh. Reopen it; expect the jump menu to show Changed on that page.
13. Switch branch while a walkthrough is open; expect the header controls (except close), the bottom nav and the position label disabled.
14. Repeat 5–9 in a light theme and a high-contrast theme; expect visible cards, pills, dividers and code-block outlines in each.

## Skip

- `package-lock.json`: lockfile update for `@vscode/codicons`.
- `docs/spec.md`: the project spec updated for navigation, the jump menu, Emit returning to the list, list badges and the list refreshing on content changes.

## Stop 1: Badges on task rows

- Anchor: `src/extension/review-files.ts#ReviewFiles.badge`

A task row's badge answers one question: has this walkthrough been reviewed, and has the agent changed it since? Ariad already snapshots a walkthrough's sections as a baseline at each Emit, for the in-walkthrough Changed markers, so comparing the current file with that baseline tells Emitted from Updated. Baselines are never cleaned up, though, so on their own they'd keep a row Updated long after `/finish-up` deleted the review. The review file's existence is therefore the gate: no review file, no badge.

The rule is in core so Vitest covers it. `ReviewFiles` already owns the review file paths and the baselines, so it does the orchestration: it checks for the file first and only then parses the walkthrough, so a list refresh doesn't parse every task. Rows reach the webview as `ListRow`s. For the badge to follow `/respond`'s edits without a manual refresh, the workspace watcher now refreshes the list on content changes too, not only on creation and deletion.

### Decisions

#### D1.1: Badge rule in core, gated by the caller on the review file

- Anchors: `src/core/review/badge.ts#badge`
- Tests: `src/core/review/__test__/badge.test.ts`
- Why: Vitest can cover the rule without the extension host. A missing baseline or an unparsable walkthrough counts as `emitted`; any entry in `changes` means `updated`. The caller handles the no-file case, because baselines outlive the review files.
- Alternatives: a `reviewExists` flag on `badge`, dropped because the only caller checks for the file first.

#### D1.2: `ReviewFiles.badge` checks the file first and parses quietly

- Anchors: `src/extension/review-files.ts#ReviewFiles.badge`, `src/extension/review-files.ts#ReviewFiles.quietSections`
- Tests: `test/extension/review-files.test.ts`
- Why: the walkthrough is parsed only when its review `.json` exists, so a refresh doesn't parse every task. Parsing is quiet: the list shows no error popups, and a broken walkthrough reports its error when opened. It lives on `ReviewFiles` because that class owns the review files and baselines that gate the badge.
- Alternatives: a separate `badges.ts` taking `ReviewFiles` and `Baselines`, which is more wiring for no gain; moving it next to discovery, rejected because the gate is the review files.

#### D1.3: Path-based `hasReview`, shared with Restore

- Anchors: `src/extension/review-files.ts#ReviewFiles.hasReview`, `src/extension/review-files.ts#TaskRef`
- Tests: `test/extension/review-files.test.ts`
- Why: the list must ask about a review file without a parsed walkthrough. `TaskRef` (`path` and `branch`) is all the review file paths need, so `canRestore` became `hasReview` and `files`, `dir` and `taskId` take a `TaskRef` too.
- Alternatives: none considered

#### D1.4: The list message carries `ListRow`s

- Anchors: `src/shared/messages.ts#ListRow`, `src/extension/extension.ts#activate.refresh`, `webview/components/List.tsx#Section`
- Tests: none
- Why: each task row needs its badge. `prs` stays `string[]`, and `List` maps PR paths to rows with no badge so one `Section` renders both, which is why the type has a neutral name.
- Alternatives: a parallel record keyed by path.

#### D1.5: Workspace watcher refreshes on content changes

- Anchors: `src/extension/extension.ts#activate.watcher`
- Tests: none
- Why: badges must update when `/respond` edits a walkthrough. Content changes don't need `sync`, and the open file has its own watcher. The handler also fires while an agent writes logs under `.agent-temp/`, but that only re-posts the same model: Mermaid is keyed on `source` and the footer textarea is uncontrolled, so nothing visibly re-renders.
- Alternatives: refreshing only while the list shows; not needed.

### Weak spots

#### W1.1: Removed sections don't make a row Updated

- Anchors: `src/core/review/badge.ts#badge`
- Detail: `changes` ignores sections missing from the current walkthrough, so a `/respond` that only deletes a decision leaves the row **Emitted**. The in-walkthrough markers behave the same way; accepted.

## Stop 2: Emit returns to the list

- Anchor: `src/extension/extension.ts#activate.onWebviewMessage`

After Emit, the drafts are cleared and the next step, running `/respond`, happens in the agent. Staying on the walkthrough was a dead end, so a successful Emit closes it and shows the list, where the row now reads Emitted. To know whether it was successful, the caller needs `emit` to say whether it wrote anything: no drafts or a cancelled overwrite must leave the walkthrough open, as must an error.

### Decisions

#### D2.1: `ReviewFiles.emit` returns whether it wrote the files

- Anchors: `src/extension/review-files.ts#ReviewFiles.emit`
- Tests: `test/extension/review-files.test.ts`
- Why: the caller has to tell a real Emit from an empty one or a cancelled overwrite, to know whether to leave the walkthrough. Both of those return `false` and keep the drafts.
- Alternatives: none considered

#### D2.2: Close the session directly inside `runReview`

- Anchors: `src/extension/extension.ts#activate.onWebviewMessage`, `src/extension/extension.ts#activate.runReview`
- Tests: none
- Why: on `true` the `emit` case calls `session.close()`, and `runReview` still catches errors and refreshes, which renders the list. It doesn't go through `close()`: the drafts are already cleared, so there's nothing to prompt about, and `close()`'s own refresh would double up.
- Alternatives: a separate emit handler outside `runReview`, which would duplicate the error handling.

### Weak spots

None.

## Stop 3: Jump menu

- Anchor: `src/extension/jump-menu.ts#pickPage`

Clicking the position label posts `jump`, and the host shows a quick-pick of every page. Each item needs one marker for the whole page and a title without markdown syntax; both are pure functions in core with Vitest tests. A page choice takes the same path as any other page change, and because the quick-pick is async, the host checks the session is still open on the same walkthrough before moving.

### Decisions

#### D3.1: `pageChange`: own block new wins, else any section on the page

- Anchors: `src/core/walkthrough/sections.ts#pageChange`
- Tests: `src/core/walkthrough/__test__/sections.test.ts`
- Why: a page is New only when its own block (`summary` or `stop-<N>`) is new; otherwise it is Changed if any of its sections changed or is new. Page N covers `stop-<N>` and its decision and weak-spot ids. The summary page covers `summary`, `manual-tests`, `skip` and the cross-cutting decision ids.
- Alternatives: none considered

#### D3.2: `plainInline` keeps links literal

- Anchors: `src/core/markdown.ts#plainInline`
- Tests: `src/core/__test__/markdown.test.ts`
- Why: it joins the inline tokens' text from the shared safe markdown-it instance, where links are disabled because prose may be untrusted. So `[x](url)` stays as written, matching how the webview renders titles.
- Alternatives: stripping links to their text, which would show something the webview doesn't.

#### D3.3: `createQuickPick`, in its own module

- Anchors: `src/extension/jump-menu.ts#pickPage`, `src/extension/jump-menu.ts#MARKERS`
- Tests: none
- Why: `createQuickPick` lets the current page be the active item, which `showQuickPick` can't. Each description is `current`, then `New` or `Changed`, joined with ` · `. A module of its own keeps `extension.ts` lean.
- Alternatives: none considered

#### D3.4: `goTo` shared by every page change; session re-checked after the pick

- Anchors: `src/extension/extension.ts#activate.goTo`, `src/extension/extension.ts#activate.openFirstAnchor`, `src/extension/extension.ts#activate.jump`
- Tests: none
- Why: a menu choice must behave like any other page change: `setPage`, refresh, open the first anchor. The old helper that only opened the anchor became `openFirstAnchor`, and `jump` now names the menu. The walkthrough can freeze, close or be replaced while the quick-pick is up, so `jump` only moves if the session is still open on the same path.
- Alternatives: none considered

### Weak spots

#### W3.1: No automated test of the quick-pick or the webview

- Anchors: `src/extension/jump-menu.ts#pickPage`, `webview/components/PageNav.tsx#PageNav`, `webview/style.css`
- Detail: there's no webview test harness, and the quick-pick needs UI interaction. The core helpers have tests; the controls, styling and diagrams are covered only by the manual tests, including the light and high-contrast theme checks.

## Stop 4: Navigation controls

- Anchor: `webview/components/WalkthroughPage.tsx#WalkthroughPage`

The header becomes `‹ ↩ <position> ⌄ › Diff ✕`, and every page ends with `PageNav`, so a reader who finishes a stop moves on from where they are. `PageNav` sits inside the `fieldset` that freezing disables, so it needs no frozen handling of its own. Its buttons are right-aligned as a group, with `next stop` last, so `next stop` is in the same spot on every page. All icon-only buttons go through `IconButton`, so none can miss its `title` or `aria-label`, and any page change scrolls the content back to the top. The list header swaps its full-width Open… button for icon buttons.

### Decisions

#### D4.1: `IconButton` with explicit props

- Anchors: `webview/components/Icon.tsx#IconButton`
- Tests: none
- Why: it sets `title` and `aria-label` from one string, so no icon-only button lacks either. Explicit props (icon, title, disabled, onClick) read better than spreading button attributes.
- Alternatives: spreading Preact's button attributes; the attribute type name didn't exist in this Preact version.

#### D4.2: `PageNav` inside the fieldset, right-aligned with equal heights

- Anchors: `webview/components/PageNav.tsx#PageNav`, `webview/style.css`
- Tests: none
- Why: inside the `fieldset`, frozen disables it for free. The group is right-aligned with `next stop` last, so it stays in the same spot whether or not Back and Summary come before it; it's disabled, not removed, on the last stop. `align-items: stretch` gives all three buttons one height, and Back and Summary get a faint button background so they read as buttons, done in CSS so `IconButton` stays unchanged.
- Alternatives: none considered

#### D4.3: Back and Summary in both the header and `PageNav`

- Anchors: `webview/components/PageNav.tsx#PageNav`, `webview/components/WalkthroughPage.tsx#WalkthroughPage`
- Tests: none
- Why: both places need them. The header's copies are disabled at page 0 and when frozen; `PageNav`'s don't render on page 0 and rely on the fieldset. So the shared part is just two one-line `IconButton`s.
- Alternatives: a shared `BackAndSummary` component, rejected for that reason.

#### D4.4: Scroll reset on `page`

- Anchors: `webview/components/WalkthroughPage.tsx#WalkthroughPage`
- Tests: none
- Why: every page change, from any control, should start at the top, so one effect on `page` sets the `.content` element's `scrollTop` to 0.
- Alternatives: none considered

#### D4.5: List header icons, badge and empty state

- Anchors: `webview/components/List.tsx#List`, `webview/components/List.tsx#BADGES`
- Tests: none
- Why: the full-width `Open…` button gives way to a `go-to-file` icon button next to refresh. With no walkthroughs, a muted line offers an inline `Open…` link. The badge is right-aligned in the row, and the name truncates with an ellipsis.
- Alternatives: none considered

### Weak spots

None.

## Stop 5: Document styling

- Anchor: `webview/style.css`

All the styling sits on a few `:root` variables. Spacing is a step scale used for every margin and padding, and type sizes are multiples of `--vscode-font-size`, so they follow the editor's font setting. Headings are scoped per view: the walkthrough gets larger, sentence-case headings, the list keeps compact ones. Colours come from the theme, but VS Code's border colours are darker than the panel in dark themes, so visible dividers and outlines are tinted from the foreground instead. High-contrast themes set `contrastBorder`, which goes first in visible borders, while pills and diagrams get an edge only there; the comment box keeps `input-border`, which high-contrast themes set themselves.

Decisions and weak spots are bordered cards with a subtle tint, a larger title, and labels muted by colour rather than size. The narratives are bold and sit in a wrapper that adds space after them. Code blocks get an outline and an icon Copy button, and the comment box sizes itself to its content.

### Decisions

#### D5.1: Spacing and type scales as `:root` variables

- Anchors: `webview/style.css`
- Tests: none
- Why: one place to tune the rhythm. `--space-1`…`--space-5` (2–24px) cover every margin and padding; `--text-sm/lg/xl` are `calc(var(--vscode-font-size) * k)`. Radii differ on purpose: 2px buttons match VS Code's, 4px pills and code blocks, 6px cards.
- Alternatives: one radius everywhere, rejected because native buttons and cards should look different.

#### D5.2: Dividers and outlines from the foreground, `contrastBorder` first

- Anchors: `webview/style.css`
- Tests: none
- Why: `panel-border` and `widget-border` are darker than the panel in dark themes, so lines drawn with them were near-black and invisible. `--rule` (the foreground mixed 25% with transparent) reads light on dark themes and dark on light ones; cards, code blocks and dividers use it behind `contrastBorder`. `--edge` (`contrastBorder`, else transparent) gives pills and diagrams an edge only in high contrast. The comment box keeps `input-border` first, since high-contrast themes set it themselves.
- Alternatives: routing code blocks through `--edge`, rejected because they need a visible border in every theme.

#### D5.3: Cards with a border and a subtle tint

- Anchors: `webview/components/parts/Decision.tsx#Decision`, `webview/components/parts/WeakSpot.tsx#WeakSpot`, `webview/components/parts/Field.tsx#Field`
- Tests: none
- Why: a theme background alone (`textBlockQuote-background`, tried first) barely showed, so the card's padding read as a stray margin. Cards now have a `--rule` border and the foreground mixed 5% as background, with wide gaps between title, pill rows and fields. The title is `--text-lg` and bold; field labels stay body size and bold, muted by `descriptionForeground`, because smaller labels were hard to read.
- Alternatives: no card box, flush with the prose.

#### D5.4: A `.narrative` wrapper: space after, bold text

- Anchors: `webview/components/Stop.tsx#Stop`, `webview/components/Summary.tsx#Summary`
- Tests: none
- Why: the summary prose and stop narrative are wrapped in `<div class="narrative">`, which adds bottom margin (what follows can be a diagram or nothing, so a sibling selector wouldn't work) and makes the narrative bold. The class covers narratives of any length.
- Alternatives: `p:first-child`, rejected because narratives can run to several paragraphs; a `narrative` prop on `Prose`, rejected because a one-line wrapper twice is clearer than a styling flag.

#### D5.5: Copy button built with DOM calls

- Anchors: `webview/components/Summary.tsx#ManualTests`
- Tests: none
- Why: the code blocks come from rendered markdown, so the `copy` icon button is created and appended in an effect, with `title` and `aria-label` "Copy". It doesn't use `innerHTML`, even with a constant string, to keep HTML strings out of the webview. The `pre` gets right padding so text doesn't run under it.
- Alternatives: a Preact `render(<IconButton>)` into each block, which would mean a Preact root per block, mounted and unmounted by hand, for one button.

#### D5.6: Comment box sizes to content, without resizing

- Anchors: `webview/style.css`
- Tests: none
- Why: `field-sizing: content` between a `6em` minimum and `40vh`, then it scrolls. `resize: none`, because a manual drag sets an inline height, after which the box stops growing.
- Alternatives: keeping `resize: vertical`, rejected for that reason.

#### D5.7: `line-height: 1.5` and right padding on the content area

- Anchors: `webview/style.css`
- Tests: none
- Why: the view's tight default made multi-paragraph narratives dense. Flush against the vertical scrollbar, a card's right border disappeared, so `.content` has right padding.
- Alternatives: none considered

#### D5.8: Headings scoped per view

- Anchors: `webview/style.css`
- Tests: none
- Why: the walkthrough's `h1` (`--text-xl`) and `h2` (`--text-lg`, sentence case, foreground colour, a `--rule` line above) are scoped to `.walkthrough`, so the list keeps its own compact section headers (`--text-sm`, sentence case, muted).
- Alternatives: none considered

### Weak spots

None.

## Stop 6: Anchor pills

- Anchor: `webview/components/parts/AnchorPill.tsx#AnchorPill`

Anchors used to be link-styled code behind "Anchor:", "Anchors:" and "Tests:" labels. The labels go: an icon says what kind of anchor it is. `AnchorPill` parses the raw anchor and shows the symbol first, then the file's basename dimmed, or the basename alone for a bare path; the raw anchor goes in `title`, and the label truncates rather than wraps. Under a decision, anchor pills and test pills are separate rows, and a decision with no tests says so with a muted pill that can't be clicked. Removed anchors are faded and struck through but stay clickable, as before. The components that shared `parts.tsx` now have a file each under `parts/`.

### Decisions

#### D6.1: Icon chosen by `pillIcon`, tests first

- Anchors: `webview/components/parts/AnchorPill.tsx#pillIcon`
- Tests: none
- Why: a test is always `beaker`, even when removed; otherwise a removed anchor is `diff-removed`, a symbol `code`, and a bare path `file`. A `path#` anchor has an empty symbol, so it counts as a bare path.
- Alternatives: none considered

#### D6.2: `AnchorPills` rows, and a span for "no tests"

- Anchors: `webview/components/parts/AnchorPill.tsx#AnchorPills`, `webview/components/parts/Decision.tsx#Tests`
- Tests: none
- Why: each row is a wrapping flex line; decisions render one for anchors and one for tests, and the stop anchor uses a one-entry row. "no tests" is a `<span>`, not a button, so it isn't clickable or focusable. Pills use the secondary button colours, test pills a fainter mix of them; removed and "no tests" pills are faded, and a removed pill's label is struck through.
- Alternatives: reusing `AnchorPill` with a disabled flag, rejected because a disabled button still reads as a control.

#### D6.3: One file per component under `parts/`

- Anchors: `webview/components/parts/AnchorPill.tsx`, `webview/components/parts/Decision.tsx`, `webview/components/parts/Prose.tsx`, `webview/components/parts/Marker.tsx`, `webview/components/parts/Empty.tsx`
- Tests: none
- Why: `parts.tsx` had grown large. `Tests` stays private in `Decision.tsx`, its only user. There's no barrel file; importers name each file.
- Alternatives: none considered

#### D6.4: Symbol first, then dimmed basename; raw anchor in `title`

- Anchors: `webview/components/parts/AnchorPill.tsx#AnchorPill`
- Tests: none
- Why: a bare path shows its basename, falling back to the full path when that's empty (a trailing `/`), so a pill never renders blank. The label truncates with an ellipsis, and `title` holds the raw anchor. Pill text uses the editor font.
- Alternatives: none considered

### Weak spots

#### W6.1: Removed anchors stay clickable

- Anchors: `webview/components/parts/AnchorPill.tsx#AnchorPill`
- Detail: click behaviour is unchanged for removed anchors, so what happens on click is up to the host's handling of a removed anchor.

## Stop 7: Diagrams

- Anchor: `webview/components/Mermaid.tsx#Mermaid`

Mermaid 12 draws flowcharts in its `neo` look by default, which adds a light-grey drop shadow (a glow on dark panels) and gradient node borders. Both are turned off through theme variables, and node borders take the arrows' colour. By default Mermaid also scales a wide diagram down to the panel width, which in a sidebar left its text unreadable, so diagrams now render at natural size and scroll sideways. Each sits on a background darker than the panel, to set it apart from the prose.

### Decisions

#### D7.1: Shadow and gradient off via `themeVariables`

- Anchors: `webview/components/Mermaid.tsx#Mermaid`
- Tests: none
- Why: `dropShadow: "none"`, `useGradient: false` and `nodeBorder` set to the theme's own line colour (`lightgrey` for `dark`, `#333333` for `default`). Those values are hard-coded per theme kind because Mermaid computes the line colour internally.
- Alternatives: `look: "classic"`, which changes the whole drawing style; a CSS `filter: none !important`, which fights Mermaid's own scoped styles.

#### D7.2: Natural size, scrolling sideways

- Anchors: `webview/components/Mermaid.tsx#Mermaid`, `webview/style.css`
- Tests: none
- Why: `flowchart: { useMaxWidth: false }` keeps the text at its natural size, and `.diagram`'s `overflow-x: auto` scrolls a wide diagram. The cost is horizontal scrolling for wide diagrams. The `.diagram` panel is the sidebar background mixed 20% with black.
- Alternatives: none considered

### Weak spots

None.
