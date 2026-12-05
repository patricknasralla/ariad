<h1>
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="https://github.com/patricknasralla/ariad/raw/HEAD/docs/assets/ariad-logo-dark.png">
    <img src="docs/assets/ariad-logo-light.png" alt="Ariad" width="320">
  </picture>
</h1>

Ariad is a VS Code extension and a set of agent skills that help a developer take part in and review the decisions an agent makes as it writes code. Named after Ariadne, who famously provided Theseus with thread so that he could find his way back out of the labyrinth. Ariad records the decisions an agent makes as it implements. It then turns that log into a code walkthrough - a guided tour of the change. This can be stepped through in VS Code, beside the code itself. The author can then comment as they work through the walkthrough and the agent responds to the comments as a colleague would on a pull request.

The extension shows walkthroughs and collects your comments; the skills, shipped as the `ariad` Claude Code plugin, write the walkthroughs and respond to your review.

<!-- TODO: demo video. -->

## Why this was built

Read my full argument and thinking around this topic here: [link tbd]

As agents now write code faster than people can meaningfully review it, we need to decide what practices are important and which aren't. I believe that the two most important things worth keeping are: **ownership** and **understanding**.

Ownership, because, in the end, someone has to be responsible. Understanding, because ownership without understanding is just blame.

This means we should strive to maintain that the author of the code both owns and understands it. Understanding comes more easily when instead of just reading the finished article, you also get a breakdown of _why_ things are the way they are.

Ariad keeps review tight and in the author's hands. The agent works in small tasks, explains each change in the order it makes sense, and reviews its own work before you see it, so your first look is at reviewed code with its reasoning beside it. This gives the author the ability to push back on decisions as well as the code, and returns some much needed agency to the process.

## How it works

```txt
New repo:  /ariad:set-up
Plan:      /ariad:discuss → /ariad:grill → /ariad:to-spec → /ariad:to-tasks
Per task:  /ariad:implement <task>
             (runs /review → /respond auto → /walkthrough)
           → review in Ariad, Emit → /ariad:respond → /ariad:finish-up
Ship:      /ariad:to-pr  (writes the PR walkthrough, opens the PR)
           → teammate reviews in Ariad, To Clipboard → paste into GitHub
```

**The author loop** is the per-task step. `/ariad:implement` builds a task, reviews it with two agents, fixes or pushes back, and writes a task walkthrough to `.agent-temp/<branch>/walkthroughs/`. These are private and git-ignored. You review it in Ariad and click **Emit**, which writes your comments where `/ariad:respond` reads them. The agent implements, questions or pushes back on each, and patches the walkthrough; Ariad marks the sections that changed. `/ariad:finish-up` commits.

**The reviewer loop** is the PR step. `/ariad:to-pr` distils the task walkthroughs into one PR walkthrough in `docs/walkthroughs/`, committed with the code. A teammate steps through it in Ariad, comments on the diff, and copies the review to the clipboard to paste into GitHub.

One branch holds one branch spec, its tasks and one PR. Clear the agent's context between tasks.

| Skill                | What it does                                                                                                                                                                         | Writes                                                               |
| -------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | -------------------------------------------------------------------- |
| `/ariad:set-up`      | Asks a few quick questions about a new repo, generates its `AGENTS.md` and a `CLAUDE.md` that imports it, then makes the initial commit                                              | `AGENTS.md`, `CLAUDE.md`, `.claude/settings.json`, commit            |
| `/ariad:discuss`     | Talks a topic through with you, giving opinions and alternatives, without building anything                                                                                          | Nothing                                                              |
| `/ariad:grill`       | Interviews you one question at a time until you share an understanding of the plan                                                                                                   | Nothing                                                              |
| `/ariad:to-spec`     | Closes any remaining gaps, creates a `<type>-<description>` branch off `main`, then writes the branch spec                                                                           | Branch, `.agent-temp/<branch>/spec.md`                               |
| `/ariad:to-tasks`    | Breaks the branch spec into vertical slices with blockers                                                                                                                            | `.agent-temp/<branch>/tasks/NN-slug.md`                              |
| `/ariad:implement`   | Builds one task, recording its decisions as it goes, then runs `/review`, `/respond auto` and `/walkthrough`, leaving the work uncommitted. Accepts `no_review` and `no_walkthrough` | Code, `.agent-temp/<branch>/logs/<task-id>.md`                       |
| `/ariad:walkthrough` | Turns the decision log into an author-led walkthrough of the change, checked by a fresh-context verifier                                                                             | `.agent-temp/<branch>/walkthroughs/<task-id>.md`                     |
| `/ariad:review`      | Runs two independent review agents, Standards and Spec, over the uncommitted work                                                                                                    | `.agent-temp/review/`                                                |
| `/ariad:respond`     | Implements, questions or pushes back on each review comment. `auto` handles only the agent reviews and never asks                                                                    | Code, decision log, walkthrough                                      |
| `/ariad:finish-up`   | Brings the branch spec, tasks and other walkthroughs in line with what was decided, then commits the task                                                                            | Branch files, commit                                                 |
| `/ariad:to-pr`       | Folds the branch spec into the project spec, writes a verified PR walkthrough, opens the PR and works its review loop until approval                                                 | `docs/spec.md`, `docs/walkthroughs/<PR-id>-<branch>.md`, commits, PR |

## Install

### Extension

Install **Ariad** from the [VS Code Marketplace](https://marketplace.visualstudio.com/items?itemName=patrick-nasralla.ariad). In forks such as Cursor, Windsurf and VSCodium, install it from [Open VSX](https://open-vsx.org/extension/patrick-nasralla/ariad). Or download the `.vsix` from [GitHub Releases](https://github.com/patricknasralla/ariad/releases) and run:

```bash
code --install-extension ariad-<version>.vsix
```

The Ariad view opens in the secondary sidebar.

Please note: Ariad is untested in forks, but should work correctly.

### Skills

In Claude Code:

```txt
/plugin marketplace add patricknasralla/ariad
/plugin install ariad@ariad
```

Commands are prefixed with the plugin name, e.g. `/ariad:implement`.

On another harness, copy `plugin/skills/` into the directory where it loads skills. The skills refer to each other without the `ariad:` prefix.

### Requirements

- VS Code 1.106 or later.
- git.
- `gh`, authenticated, for `/ariad:to-pr`.

### Setup

For a new repo, run `/ariad:set-up`. It writes `AGENTS.md` with the project's style, testing and git rules, and a `CLAUDE.md` that imports it.

An existing repo needs nothing extra: the skills read its `AGENTS.md` and `CLAUDE.md`, both if present.

## Using it

### Quickstart

Try it on a repo you already know, with a small change:

1. Create a branch off `main`.
2. Describe the change to the agent and agree a plan in chat.
3. Run `/ariad:implement`. It warns that there's no branch spec: tell it to go ahead with the plan in chat, and give the task a name. It builds the change, reviews it and writes a walkthrough.
4. Open the walkthrough from the Ariad view. Step through its pages; each opens its code, and anchors and diagram nodes are clickable. Toggle **Diff** to see the change against its base.
5. Find a decision you disagree with and comment on its code, then click **Emit**.
6. Run `/ariad:respond`. The agent answers your comment and updates the walkthrough: the section shows a **Changed** marker, and the old choice now sits under its decision's Alternatives.
7. Run `/ariad:finish-up` to commit.

### The full flow

For real work, plan first. Start with `/ariad:discuss` and talk the change through until you've described what you want. Then `/ariad:grill` formally covers any aspects you missed, `/ariad:to-spec` writes the branch spec on a new branch, and `/ariad:to-tasks` splits it into tasks. Reviewing the plan is optional and is the cheapest place to catch a mistake: edit the files in `.agent-temp/<branch>/` directly, or ask for changes in chat.

Then, per task: `/ariad:implement <task>`, review in Ariad, `/ariad:respond`, `/ariad:finish-up`, clearing context before the next task. When every task is done, `/ariad:to-pr` updates `docs/spec.md`, writes the PR walkthrough and opens the PR.

### Reviewing a PR

A teammate checks out the PR branch and opens its walkthrough from the Ariad view. The differences from the author loop:

- Comments are limited to lines in the diff against the walkthrough's base.
- **To Clipboard** copies a markdown review to paste into GitHub, instead of **Emit**. **Clear** drops the drafts after a copy.
- The PR author's agent handles the GitHub review through `/ariad:to-pr`.

## Repository layout

```txt
src/                  # the extension
 ├─ core/             # walkthrough parsing, anchors, review model; no vscode imports
 ├─ extension/        # extension host: state, git, navigation, comments
 └─ shared/           # message types shared with the webview
webview/              # Preact app for the Ariad view
test/                 # extension-host tests
media/                # icons
plugin/               # the `ariad` Claude Code plugin
 └─ skills/           # one directory per skill; walkthrough/format.md owns the walkthrough schema
.claude-plugin/       # marketplace serving ./plugin
docs/
 ├─ spec.md           # living project spec
 └─ walkthroughs/     # one PR walkthrough per PR: the record of why the code is as it is
.agent-temp/          # local, git-ignored: branch specs, tasks, logs, task walkthroughs, reviews
```

## Building from source

### Extension

Requires Node.js.

```bash
npm ci
npm run build
npx vitest run
npx vscode-test
npx @vscode/vsce package
code --install-extension ariad-<version>.vsix
```

### Skills

Load the plugin from your checkout for one session:

```bash
claude --plugin-dir ./plugin
```

Or install it from the local marketplace:

```bash
claude plugin marketplace add ./
claude plugin install ariad@ariad
```

## Contributing

Issues and pull requests are welcome. See [CONTRIBUTING.md](CONTRIBUTING.md).

## Licence

MIT. See [LICENSE](LICENSE). The skills in `plugin/` carry their own [licence](plugin/LICENSE).

`/discuss`, `/grill`, `/to-spec` and `/to-tasks` are adapted from [Matt Pocock's skills](https://github.com/mattpocock/skills). Everything else, the extension and the skills from `/implement` onwards, is original.
