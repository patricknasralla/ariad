# Walkthrough 5: Safe webview rendering

- Version: 2.1
- Id: `5`
- Base: `b3c3185`
- Context: overview

## Summary

Ariad is going public, so reviewers will open walkthroughs they didn't write: a stranger's PR, or one from an agent that read a prompt-injected issue. Until now the webview rendered walkthrough prose with snarkdown into `innerHTML`, with scripts enabled and no Content-Security-Policy. snarkdown passes raw HTML through, so `<img src=x onerror=…>` in any prose field ran script that could post any message to the host, send data out, or draw fake UI in a trusted panel.

This PR makes rendering safe by default, in layers. Prose goes through markdown-it, configured never to emit raw HTML, links or images; that syntax shows as literal text. The webview gets a CSP that allows script only from the extension's bundle and blocks every network load. Mermaid is pinned to strict mode, and links are stripped from rendered diagrams, because strict mode still renders `click X href` as a link. Nothing in the panel renders an `<a>` any more.

The parts, in stop order: the safe renderer, wiring it into the webview's prose, the CSP, then Mermaid.

```mermaid
flowchart TD
  n1["[1] src/core/markdown.ts#md"] --> n2["[2] webview/components/parts.tsx#Prose"]
  n3["[3] src/extension/view.ts#WalkthroughView.resolveWebviewView"] --> n2
  n3 --> n4["[4] webview/components/Mermaid.tsx#Mermaid"]
```

### Cross-cutting decisions

#### D0.1: Swap snarkdown for markdown-it

- Anchors: `package.json`
- Tests: none
- Why: markdown-it can be configured to never emit raw HTML, links or images, and takes a `highlight` option for later syntax highlighting. `Prose` was snarkdown's only user, so it goes.
- Alternatives: keep snarkdown and sanitise its output with DOMPurify (an extra dependency, and sanitising after the fact rather than never emitting).

### Manual tests

Package the extension with the command from `AGENTS.md`, install the `.vsix` through the Extensions view's "Install from VSIX…" and reload. Open the webview's devtools with "Developer: Open Webview Developer Tools" from the command palette.

```sh
npx @vscode/vsce package
```

1. Open `src/core/walkthrough/fixtures/2-feat-team-artifacts.md` and each 2.x file in `docs/walkthroughs/`, stepping through the stops; expect prose to read as before, with paragraphs separated by a small gap, every diagram to render, and no CSP violation in the devtools console, including when the first diagram loads Mermaid's lazy chunks.
2. Look over the panel; expect styles to apply as before, including the diagrams' own colours.
3. On page 0 of a walkthrough with fenced blocks in Manual tests (e.g. `docs/walkthroughs/3-feat-merge-skills.md`), click Copy on each block and paste; expect the block's text followed by a newline, without the fence lines or the word "Copy".
4. Click a diagram node whose label matches a stop anchor; expect the editor to open that anchor.
5. In a copy of the fixture, add `<img src=x onerror=alert(1)>` and `[x](https://example.com)` to a narrative, and `click n1 href "https://example.com"` to a diagram, then open it; expect both prose payloads as literal text, no link on the node, and a click on the node still navigating in Ariad.

## Skip

- `package-lock.json`: lockfile for the dependency swap in D0.1.
- `docs/spec.md`: project spec updated for safe rendering; covered by the approval gate.

## Stop 1: The safe renderer

- Anchor: `src/core/markdown.ts#md`

Walkthrough prose may come from untrusted PRs, so the renderer is configured never to produce the elements that make that dangerous. One markdown-it instance turns off raw HTML and linkify, and disables the `image`, `link`, `autolink` and `reference` rules. With those rules off, the syntax falls through as literal text instead of becoming elements. That goes further than markdown-it's default link validation, which only filters schemes: no `<a>` or `<img>` at all means no phishing links and no tracking pixels either. Disabling the `reference` block rule makes `[x]: url` lines show as text rather than vanish.

Two exported functions sit on that instance: `renderMarkdown` for block prose and `renderInline` for single-line fields. They live in `src/core` with no `vscode` or DOM imports, so Vitest pins the security behaviour, running each case against both functions, with a case for every disabled rule so re-enabling one fails the suite.

### Decisions

#### D1.1: One markdown-it instance with HTML, links and images disabled

- Anchors: `src/core/markdown.ts#md`, `src/core/markdown.ts#renderMarkdown`, `src/core/markdown.ts#renderInline`
- Tests: `src/core/markdown.test.ts`
- Why: walkthrough prose may come from untrusted PRs, so raw HTML, links and images are never emitted. `html: false` is markdown-it's default but is set explicitly so the intent survives later edits. One module-level instance gives a future `highlight` option one place to go. Code links are unaffected: anchors render as `AnchorLink` buttons and Mermaid node clicks are wired by matching labels, so neither goes through markdown, and the format never uses markdown links.
- Alternatives: rely on markdown-it's default `validateLink`, which still emits `<a>` and `<img>` for http(s) URLs, so phishing links and tracking pixels remain.

#### D1.2: Every security case runs against both renderers, plus autolink and reference cases

- Anchors: `src/core/markdown.test.ts`
- Tests: `src/core/markdown.test.ts`
- Why: the cases are `<img onerror>`, `<script>`, a `javascript:` link, a quoted-URL attribute breakout, a plain link and a plain image. Autolink and reference-definition cases pin the remaining disabled rules; without them, re-enabling `autolink` or `reference` would pass the suite. The `javascript:`, quoted-URL and `<script>` cases share a code path with others while `link` and `html` are off, but they stay: if `link` is re-enabled they fail for different reasons (scheme filter vs attribute escaping).
- Alternatives: one test per disabled rule (raised by Standards review; rejected, see Why).

### Weak spots

None.

## Stop 2: Rendering prose in the webview

- Anchor: `webview/components/parts.tsx#Prose`

`Prose` already knew whether its field was block or inline, to pick a `div` or a `span`. It now uses the same flag to pick the renderer: block fields (summary, stop narratives, manual tests) get `renderMarkdown`, and inline fields (titles, why, alternatives, departure, weak-spot detail, skip reasons) get `renderInline`, so no `<p>` lands inside a `<span>` or `<h3>`. No inline field in the existing walkthroughs spans more than one line, so losing block constructs there changes nothing.

markdown-it wraps block paragraphs in `<p>` where snarkdown joined them with `<br />`, and the browser's default 1em margin is loose next to the panel's spacing, so one CSS rule tightens it. The Manual tests Copy button needed no change, because it already looks for `pre code`.

### Decisions

#### D2.1: `Prose` picks `renderMarkdown` for block fields and `renderInline` otherwise

- Anchors: `webview/components/parts.tsx#Prose`
- Tests: none
- Why: inline fields render inside `<span>` and `<h3>`, where a `<p>` doesn't belong. Every walkthrough in `docs/walkthroughs/` and the fixture was checked: no inline field is multi-line, so `renderInline` dropping block constructs changes nothing today.
- Alternatives: none considered

#### D2.2: `.prose p { margin: 6px 0 }`

- Anchors: `webview/style.css`
- Tests: none
- Why: markdown-it wraps paragraphs in `<p>` with the browser's 1em margins, which is loose next to the panel's 4–8px rhythm. 6px gives visible paragraph separation without a blank line's worth of gap.
- Alternatives: none considered

#### D2.3: Copy button left as it is

- Anchors: `webview/components/Summary.tsx#ManualTests`
- Tests: none
- Why: markdown-it emits fenced blocks as `<pre><code>`, which the button already finds. The copied text now ends with the fence's trailing newline, which was accepted.
- Alternatives: none considered

### Weak spots

None.

## Stop 3: Content-Security-Policy

- Anchor: `src/extension/view.ts#WalkthroughView.resolveWebviewView`

The webview had scripts enabled and no CSP, so anything that got into the DOM could run inline script or `fetch` out. The HTML now starts with a CSP meta tag: `default-src 'none'`, with scripts, styles, images and fonts allowed only from `webview.cspSource` (the origin VS Code serves `asWebviewUri` resources from), plus `data:` images. That locks script to `dist/webview` and leaves nothing that can reach the network.

Two directives needed a look at what the bundle actually does. Styles allow `'unsafe-inline'` because Mermaid injects a `<style>` into its SVG; scripts don't. There's no nonce: the page has one external module script, and Mermaid's lazy chunks load from `dist/webview/assets`, which `cspSource` already covers. The built bundle has no `eval` or `new Function`, so `'unsafe-eval'` isn't needed.

### Decisions

#### D3.1: CSP from `cspSource`, styles-only `'unsafe-inline'`, no nonce

- Anchors: `src/extension/view.ts#WalkthroughView.resolveWebviewView`
- Tests: none
- Why: `default-src 'none'; script-src ${csp}; style-src ${csp} 'unsafe-inline'; img-src ${csp} data:; font-src ${csp};` with `csp` = `webview.cspSource`, placed above the stylesheet link. `'unsafe-inline'` is for styles only, for the `<style>` Mermaid injects into its SVG. The built `dist/webview/index.js` and every `assets/*.js` chunk were checked: no `eval(` or `new Function`, and the only `http(s)://` strings are in error messages, not fetches. No `connect-src` is needed: `default-src 'none'` blocks `fetch`, and the webview only uses `postMessage`.
- Alternatives: a nonce-based `script-src`, which buys nothing with one external script, and dynamic `import()` chunks can't carry a nonce anyway.

### Weak spots

#### W3.1: CSP not covered by an automated test

- Anchors: `src/extension/view.ts#WalkthroughView.resolveWebviewView`
- Detail: no automated test inspects the webview HTML: the extension tests don't, and Vitest has no DOM environment. The CSP is checked only by hand (Manual tests 1–2).

## Stop 4: Mermaid in strict mode

- Anchor: `webview/components/Mermaid.tsx#Mermaid`

`mermaid.initialize` now sets `securityLevel: "strict"`. It's already the default, but pinning it makes it a deliberate choice. Strict mode binds no click callbacks, so the `bindFunctions` call goes too. Ariad's own node clicks are unaffected, because it wires them itself by matching `g.node` labels against the diagram's nodes.

Strict mode only makes click callbacks inert. Mermaid wraps any node with a link in an SVG `<a>`, at every security level, and strict just sanitises the URL. The parser doesn't constrain diagram source, so a hostile walkthrough could still put a clickable external link in the panel, and CSP doesn't cover navigation. After rendering, each `<a>` is replaced by its children. The node's shape group is built inside the link, so it survives and Ariad's click wiring still finds it. With prose links and diagram links both gone, nothing renders an `<a>`, so the `a` rule leaves the stylesheet.

### Decisions

#### D4.1: Pin `securityLevel: "strict"` and drop `bindFunctions`

- Anchors: `webview/components/Mermaid.tsx#Mermaid`
- Tests: none
- Why: strict is already the default; pinning it makes the choice deliberate. Under strict mode `bindFunctions` has nothing to bind. Node clicks don't depend on it, since Ariad wires them by matching `g.node` text against `diagram.nodes`.
- Alternatives: drop the setting as redundant with the default (raised by Standards review; rejected, see Why).

#### D4.2: Unwrap every `<a>` in the rendered SVG

- Anchors: `webview/components/Mermaid.tsx#Mermaid`
- Tests: none
- Why: mermaid's renderer wraps any node with a link in `svg:a` with `xlink:href` at every security level (`if (node.link)` in its core chunk); strict only runs the URL through `sanitizeUrl`. A hostile walkthrough could therefore put a clickable external link in the panel, and CSP doesn't cover navigation. The shape group is built inside the `<a>`, so unwrapping leaves `g.node` intact for Ariad's click wiring. `querySelectorAll("a")` matches SVG `<a>` too, since type selectors without a namespace match any namespace.
- Alternatives: reject `click` lines in the parser (a walkthrough format change); rely on VS Code's external-link prompt (still a phishing vector).
- Departure: the branch spec said strict mode makes click directives inert and asked only for `securityLevel` and the `bindFunctions` removal; the code also strips links from the rendered SVG.

#### D4.3: Remove the `a { color }` rule

- Anchors: `webview/style.css`
- Tests: none
- Why: with prose links disabled and Mermaid links unwrapped, nothing in `webview/` or `src/extension/` renders an `<a>`, so the rule is dead.
- Alternatives: none considered

### Weak spots

#### W4.1: Link unwrap has no automated test

- Anchors: `webview/components/Mermaid.tsx#Mermaid`
- Detail: a Vitest test of the unwrap would need a DOM dependency (jsdom or happy-dom), which is ask-first, so it's covered only by Manual test 5. Adding a DOM test dependency and extracting the unwrap into a tested helper is left open.
