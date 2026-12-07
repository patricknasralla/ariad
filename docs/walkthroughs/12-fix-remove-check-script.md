# Walkthrough 12: Remove check script

- Version: 2.1
- Id: `12`
- Base: `b55468a`
- Context: overview

## Summary

Anthropic's plugin directory rejected the `ariad` plugin. It accepts scripts and other executable files only from Verified organisations, and the plugin shipped one: `check.mjs`, the extension's walkthrough parser bundled so that `/walkthrough` and `/to-pr` could parse-check a walkthrough before each verifier pass. This PR removes that script so the plugin can be published, along with the step that ran it and the build pipeline that produced it.

The cost is that a walkthrough's format errors are no longer caught by the agent. They surface when the developer opens the walkthrough in Ariad, which refuses it with the offending line. The parser is strict about layout, so this will happen more often than it should until the parser is loosened, which is left for later work.

The version stays at 1.0.0 here. Versions change only at release, so the fix ships to users as a 1.0.1 patch.

The parts, in stop order: the plugin side, where the script, its skill step and its README claim go, then the repo side, where the build pipeline that produced the script goes.

```mermaid
flowchart TD
  n1["[1] plugin/skills/walkthrough/format.md"] --> n2["[2] src/cli/check-walkthrough.ts (removed)"]
```

### Cross-cutting decisions

#### D0.1: No version bump in this PR

- Anchors: `plugin/.claude-plugin/plugin.json#version`, `package.json#version`
- Tests: none
- Why: the project bumps versions only when the maintainer cuts a release, never on a merge to `main`. The published 1.0.0 plugin still ships the script, and Claude Code updates an installed plugin only when its version changes, so the script-free plugin reaches the directory and users through a 1.0.1 patch release.
- Alternatives: none considered

### Manual tests

None.

## Skip

- `docs/spec.md`: the project spec, updated to match this PR and reviewed at the approval gate.
- `package-lock.json`: brings the lockfile's own version in line with the 1.0.0 release and picks up a dev-dependency bump; unrelated to the script.

## Stop 1: The plugin ships no scripts

- Anchor: `plugin/skills/walkthrough/format.md`

The directory's rule is simple: apart from Markdown, text, JSON, YAML and a few image types, a plugin from an unverified organisation can't ship files. `check.mjs` was a Node script, so it had to go. Both `/walkthrough` and `/to-pr` reached it only through the "Check the format" step in the Verify section of `format.md`, so deleting that one paragraph removes the step from both skills. The verifier loop itself is unchanged.

The directory also compares the plugin README's "What it runs" section with what the plugin contains, so the bullet describing the script is removed too. A claim about a file that no longer exists would be flagged.

The trade-off is that format errors now reach a person instead of the agent. The extension still refuses a malformed walkthrough with its line and message, so nothing breaks silently, but the developer has to send the error back to the agent. The project hasn't confirmed whether the directory accepts `plugin/LICENSE`, which has no extension.

### Decisions

#### D1.1: Remove the parse check rather than keep a variant that ships it

- Anchors: `plugin/skills/walkthrough/check.mjs (removed)`, `plugin/skills/walkthrough/format.md`
- Tests: none
- Why: the plugin directory rejects scripts from organisations that aren't Verified, and the plugin needs to be published now.
- Alternatives: applying for Verified status, which is slow and not in the project's control; keeping the script in a separate self-hosted plugin variant, rejected because two variants of the same plugin would drift.

#### D1.2: Drop the script from the plugin README

- Anchors: `plugin/README.md`
- Tests: none
- Why: the directory compares the README's account of what the plugin runs with its contents, so a stale claim about the script would be flagged.
- Alternatives: none considered

### Weak spots

#### W1.1: Format errors surface only in Ariad

- Anchors: `src/core/walkthrough/parse.ts#parseWalkthrough`
- Detail: without the script, the agent can't catch format errors, so they first appear when the developer opens the walkthrough in Ariad. The parser refuses many layout-level departures, such as a blank line between fields or a list in a narrative, so this will be common. Loosening the parser was left for follow-up work.

#### W1.2: `plugin/LICENSE` may also be rejected

- Anchors: `plugin/LICENSE`
- Detail: the file has no extension, and the directory accepts only listed file types. It's unconfirmed whether it counts as text; if validation rejects it, it needs renaming.

## Stop 2: The build pipeline goes with it

- Anchor: `src/cli/check-walkthrough.ts (removed)`

The script was built from a small CLI wrapper around the parser, using its own Vite config and a `build:check` npm script, and a test failed whenever the committed bundle drifted from a fresh build. With the bundle gone, all of that is dead code, so it's removed rather than left for later. The contract line in `AGENTS.md` that told agents to rebuild the bundle goes too.

### Decisions

#### D2.1: Remove the script's build pipeline in the same PR

- Anchors: `src/cli/check-walkthrough.ts (removed)`, `src/cli/__test__/check-walkthrough.test.ts (removed)`, `vite.check.config.mts (removed)`, `package.json#scripts`, `AGENTS.md`
- Tests: none
- Why: everything here existed only to produce and check the bundle, and the staleness test would fail without it.
- Alternatives: deleting only the bundle and its test now and the rest later, rejected because it leaves dead code and an `AGENTS.md` rule for a file that no longer exists.

### Weak spots

None.
