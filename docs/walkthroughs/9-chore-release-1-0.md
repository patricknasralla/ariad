# Walkthrough 9: Release 1.0

- Version: 2.1
- Id: `9`
- Base: `58d0277`
- Context: overview

## Summary

Ariad is ready for its first public release, but the repo had no way to publish it. The extension was on neither the VS Code Marketplace nor Open VSX, so VS Code forks such as Cursor, Windsurf and VSCodium had no route to it at all. The plugin was reachable only through this repo's own marketplace, which served `main`, so every merged change went straight to users. There was no versioning policy and no changelog.

This PR prepares the repo for 1.0.0 but doesn't publish anything. The extension and the plugin both move to 1.0.0 and will keep the same number from now on. The Marketplace listing gets real categories and keywords, and a CHANGELOG ships in the `.vsix`. For Anthropic's plugin directory, `plugin/` gets its own README and an icon. The docs set up a two-branch model: work merges to `main`, and users install from `release`, which becomes GitHub's default branch. Creating `release`, the GitHub settings, the accounts and the publishing itself are manual steps for the maintainer after merge.

The parts, in stop order: version and listing metadata, the branch and versioning rules, the plugin's directory listing, then the root README's install routes.

```mermaid
flowchart TD
  n1["[1] package.json#version"] --> n2["[2] AGENTS.md"]
  n2 --> n3["[3] plugin/README.md"]
  n1 --> n4["[4] README.md"]
```

### Cross-cutting decisions

None.

### Manual tests

Package the extension (the Package command in `AGENTS.md`) and validate the plugin from the repo root, then install the package in a temporary VS Code profile.

```sh
npx @vscode/vsce package
claude plugin validate --strict ./plugin
code --profile-temp
```

1. Run `npx @vscode/vsce package`; expect `ariad-1.0.0.vsix`, and `unzip -l ariad-1.0.0.vsix` lists `extension/changelog.md`.
2. Run `claude plugin validate --strict ./plugin`; expect `✔ Validation passed` with no directory warnings.
3. In the `code --profile-temp` window, install `ariad-1.0.0.vsix` from the Extensions view (`…` → Install from VSIX), then open its details page; expect version 1.0.0, the AI, Chat and Visualization categories, and a Changelog tab showing the 1.0.0 entry.
4. In the same window, open a walkthrough from the Ariad view; expect it to behave as before.
5. Read `plugin/README.md` rendered on GitHub; expect it to read as a standalone listing page, with an install line, the skill table and a "What it runs" section.

## Skip

- `docs/spec.md`: the project spec, updated to match this PR and reviewed at the approval gate.

## Stop 1: Version and listing metadata

- Anchor: `package.json#version`

From now on the extension and the plugin are released together under one number. This matters more for the plugin than it looks. Claude Code only updates a plugin when the `version` in its `plugin.json` changes, so a plugin-only fix shipped without a bump would never reach users. Bumping both every time removes that trap.

The rest is what the listings need. The categories become AI, Chat and Visualization in place of Other, there is a short list of relevant keywords, and `plugin.json` points to the repository. `.vscodeignore` is an allowlist, so it now lets `CHANGELOG.md` into the `.vsix`, where the Marketplace shows it as the Changelog tab.

### Decisions

#### D1.1: Extension and plugin share one version

- Anchors: `package.json#version`, `plugin/.claude-plugin/plugin.json#version`
- Tests: none
- Why: with `version` set in `plugin.json`, Claude Code updates the plugin only when that number changes, so bumping both every release is what makes plugin updates reach users.
- Alternatives: independent versions (the old rule); dropping `version` from `plugin.json` so the commit SHA is used, which would turn every push into an update

#### D1.2: Listing metadata: categories, a short keyword list, and the plugin's repository

- Anchors: `package.json#categories`, `package.json#keywords`, `plugin/.claude-plugin/plugin.json#repository`
- Tests: none
- Why: AI, Chat and Visualization were chosen in place of Other. The 10 keywords are the terms someone looking for agent-review tooling would search; the list stays short so each one is relevant. `plugin.json` gains `repository` only.
- Alternatives: adding "mermaid", "llm" or "copilot" (rejected: Mermaid is incidental, and "copilot" would mislead); a `homepage` in `plugin.json` too (declined)

#### D1.3: CHANGELOG shipped in the `.vsix`, dated when prepared

- Anchors: `.vscodeignore`, `CHANGELOG.md`
- Tests: none
- Why: the Marketplace shows `CHANGELOG.md` as the listing's Changelog tab, and `.vscodeignore` is an allowlist. The 1.0.0 entry is dated 2026-12-05 because the real release date wasn't known; update it on release day if publishing slips.
- Alternatives: a placeholder date (rejected: it would ship in the `.vsix` if forgotten)

#### D1.4: The shared-version rule is restated where its readers are

- Anchors: `CHANGELOG.md`, `AGENTS.md`
- Tests: none
- Why: `CONTRIBUTING.md` owns the policy, but two other readers can't rely on it. The CHANGELOG's intro line appears on the Marketplace Changelog tab, where readers can't see `CONTRIBUTING.md`. `AGENTS.md` keeps "bumped together on release" beside its pointer, because agents read `AGENTS.md` and that clause is the rule they act on.
- Alternatives: drop the CHANGELOG line, and leave a bare pointer to CONTRIBUTING in `AGENTS.md` (both rejected in review, see Why)

### Weak spots

#### W1.1: The listing can only be checked after publishing

- Anchors: `package.json`
- Detail: the rendered README images and the Changelog tab can only be confirmed on the live Marketplace and Open VSX pages after `vsce publish`. `vsce package` is the closest check before then.

## Stop 2: Branch and versioning rules

- Anchor: `AGENTS.md`

Users should never receive a change just because it merged. So `release` becomes GitHub's default branch, and that is what the self-hosted marketplace clones and what the directory's webhook tracks. All work still lands on `main`. A release is a deliberate PR into `release`, followed by a back-merge to `main`. Releasing stays manual and maintainer-only for now.

This creates a trap for the skills. `/to-pr` takes its merge and PR base from "the default branch" named in `AGENTS.md`. If `AGENTS.md` called `release` the default branch, `/to-pr` would open PRs against it. The rule therefore names `main` as the agents' default branch, and `release` as GitHub's default only so users install from it.

`CONTRIBUTING.md` gets the branch model and the versioning policy, which every contributor needs, but not the release steps, because only the maintainer releases. The policy says outright that it isn't strict semver. Biome now skips `docs/` entirely, and its linter skips the title-less icon SVGs in `media/`.

### Decisions

#### D2.1: `main` is the agents' default branch; `release` is only GitHub's default

- Anchors: `AGENTS.md`
- Tests: none
- Why: `/to-pr` reads "the default branch … named in `AGENTS.md`" as the branch to merge from, open PRs against and check protection on. Calling `release` "the default branch" would have made `/to-pr` merge `origin/release` and open PRs against it.
- Alternatives: change `/to-pr`'s lookup (rejected: a skill change outside this release)

#### D2.5: Users install from `release`, GitHub's default branch

- Anchors: `AGENTS.md`, `CONTRIBUTING.md`
- Tests: none
- Why: the self-hosted marketplace clones the default branch, and the directory's push webhook tracks `release`, so users only ever get released code rather than every merge to `main`. A release is a PR into `release`, then a back-merge to `main` so the version bump isn't lost.
- Alternatives: track `main` and accept unreleased changes reaching users; pin a ref in the README install line; a `develop` integration branch with `main` as the release branch (rejected: every skill hardcodes `main` as the base)

#### D2.6: Releases are manual and maintainer-only

- Anchors: `CONTRIBUTING.md`
- Tests: none
- Why: the first release is done by hand so the process is known before it is automated, and only the maintainer publishes. So there is no CI publishing, no npm release script, and no pre-release channel.
- Alternatives: a tag-triggered GitHub Action (deferred until the manual process is known)

#### D2.2: CONTRIBUTING holds the branch model and versioning policy, not the release steps

- Anchors: `CONTRIBUTING.md`
- Tests: none
- Why: "PRs target `main`, not the default branch `release`" applies to every contributor, since GitHub will propose `release` as a PR's base. Contributors also need the policy, to know why PRs don't bump versions. The maintainer is the only person who publishes, so the account setup and release steps have no purpose there; the section says releases are cut by the maintainer.
- Alternatives: the full account setup and release steps in CONTRIBUTING (removed in review)

#### D2.3: The versioning scheme isn't strict semver, and says so

- Anchors: `CONTRIBUTING.md`
- Tests: none
- Why: a minor bump takes breaking or walkthrough-schema changes, and a major is kept for rewrites, because nothing imports Ariad as a library. Readers would otherwise assume semver and bump the wrong digit.
- Alternatives: follow strict semver (rejected: the scheme was decided in planning)

#### D2.4: Biome skips `docs/` entirely, and its linter skips `media/`

- Anchors: `biome.json`
- Tests: none
- Why: `docs/` is hand-written prose and committed walkthroughs, so neither lint nor format should touch it. The formatter had been rewriting two committed PR walkthroughs, and the logo SVGs in `docs/assets/` have no `<title>`. The icon SVGs in `media/` also lack a `<title>`, which `noSvgWithoutTitle` flags, so only the linter skips `media/` and the formatter still covers it.
- Alternatives: skip `docs/` in the linter only (the first fix, which left the formatter rewriting old walkthroughs); format `docs/` once and commit the result

### Weak spots

None.

## Stop 3: The plugin's directory listing

- Anchor: `plugin/README.md`

Anthropic's directory scans only the plugin folder. It requires a README there of at least 40 words, and it compares the README's account of what the plugin runs against the code. So `plugin/README.md` stands alone. It covers what the skills are, how to install them, the skill table and flow, and a "What it runs" section. Each claim in that section was checked against the skills and `check.mjs`, because an inaccurate claim is worse than none.

The directory also takes a plugin's icon only at the first submission, so the icon is added now rather than later.

### Decisions

#### D3.1: "What it runs" checked against the skills

- Anchors: `plugin/README.md`
- Tests: none
- Why: the directory's security scan compares the README with the code. `/finish-up` pushes only if the project rules say so. `/discuss` may search the web, and skills dispatch sub-agents to look facts up, so the README says "sub-agents" rather than naming skills that never mention the web. `check.mjs` imports only `node:fs`, and its path is given relative to the plugin, because that is how it resolves in an install.
- Alternatives: naming `/grill` and `/to-spec` as web users (rejected: their skills never mention the web)

#### D3.2: Skill table and flow repeated from the root README

- Anchors: `plugin/README.md`
- Tests: none
- Why: the directory scans only `plugin/`, so its listing page has to stand alone.
- Alternatives: link to the root README instead (rejected, see Why)

#### D3.3: One-step install line with a two-step fallback

- Anchors: `plugin/README.md`
- Tests: none
- Why: `claude plugin validate --strict` advised adding `/plugin install ariad --marketplace patricknasralla/ariad`, saying it works on Claude Code 2.1.275 or later. The root README keeps the two-step form, which works on every version.
- Alternatives: one form everywhere, without the version cutoff (rejected, see Why)

#### D3.4: Plugin icon rendered from `media/ariad.svg`

- Anchors: `plugin/.claude-plugin/icon.png`
- Tests: none
- Why: the directory needs a square PNG of 512–2048 px and takes it only at the first submission, and the only existing square PNG was 256×256. The icon is 1024×1024, rendered with headless Chrome on a transparent background. The validator finds it at this path without an `icon` field in `plugin.json`.
- Alternatives: none considered

### Weak spots

None.

## Stop 4: Root README install routes

- Anchor: `README.md`

Forks such as Cursor, Windsurf and VSCodium install from Open VSX, so the Install section now points them there, next to the Marketplace and GitHub Releases routes. The "untested in forks" note stays. The README also carries the author's own edits that go with the release.

### Decisions

#### D4.1: Open VSX route for forks

- Anchors: `README.md`
- Tests: none
- Why: forks such as Cursor, Windsurf and VSCodium install from Open VSX, not the Microsoft Marketplace. The "untested in forks such as VSCodium" note became "untested in forks", now that the line above names them.
- Alternatives: none considered

#### D4.2: Author's README edits kept as made

- Anchors: `README.md`
- Tests: none
- Why: these are the author's own edits for the release. The demo-video TODO moves up, the visible "Demo video coming soon" line is removed, and the `[link tbd]` line moves to the top of "Why this was built". The link will be added once the article is published.
- Alternatives: none considered

### Weak spots

#### W4.1: Open VSX links 404 until the first publish

- Anchors: `README.md`, `plugin/README.md`
- Detail: the Open VSX URL in both READMEs points to a page that doesn't exist until the first `ovsx publish`.
