# Contributing

Issues and pull requests are welcome.

- **Build and test**: see [Building from source](README.md#building-from-source) in the README.
- **Agents**: project rules for coding agents are in [AGENTS.md](AGENTS.md).
- **Pull requests**: if an agent made the implementation decisions, include a walkthrough in `docs/walkthroughs/` so reviewers can see why the code is as it is. `/ariad:to-pr` produces one; its format is [plugin/skills/walkthrough/format.md](plugin/skills/walkthrough/format.md). Otherwise, a decent PR description is enough.

Using Ariad and its skills is encouraged, not required.

## Branches

- **`main`** is the integration branch. Branch off it and open pull requests against it.
- **`release`** is the default branch and is what users install: the plugin marketplace in this repo and Anthropic's plugin directory both serve it. It takes no pull requests: at each release the maintainer fast-forwards it to `main`, so it always matches a commit on `main`. Because it's the default, GitHub proposes it as a PR's base; change that to `main`.

## Releasing

### Versions

The extension (`package.json`) and the plugin (`plugin/.claude-plugin/plugin.json`) always have the same version, and both are bumped on every release, even if only one changed. With `version` set in `plugin.json`, Claude Code only updates the plugin when that number changes.

- **Patch** (1.0.0 → 1.0.1): a small, non-breaking change.
- **Minor** (1.0.x → 1.1.0): a breaking change, or a walkthrough-schema change.
- **Major** (1.x → 2.0.0): a significant rewrite or change of approach.

This isn't strict semver, where a breaking change is a major bump: nothing imports Ariad as a library, so major is kept for rewrites.

The walkthrough schema (`plugin/skills/walkthrough/format.md`) and the review file's JSON `version` are versioned independently. There's no pre-release channel.

### Cutting a release

Releases are cut and published by the maintainer.

1. Bump both versions and add a `CHANGELOG.md` entry, in the last pull request of the release or in a pull request of their own. No other pull request bumps a version.
2. Merge it to `main`.
3. Fast-forward `release` and tag the release:

   ```sh
   git checkout main && git pull
   git push origin main:release
   git tag v<version> && git push origin v<version>
   ```

4. Publish the extension and resubmit the plugin.
