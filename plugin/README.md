# Ariad skills

Agent skills for guided review of agent-written code. The agent plans with you, implements one task at a time, records the decisions it makes and turns them into a walkthrough: a guided tour of the change, with the reasoning behind each decision. You review it beside the code and comment, and the agent responds as a colleague would on a pull request.

The skills write the walkthroughs; the **Ariad** VS Code extension shows them and collects your comments. Install it from the [VS Code Marketplace](https://marketplace.visualstudio.com/items?itemName=patrick-nasralla.ariad) or [Open VSX](https://open-vsx.org/extension/patrick-nasralla/ariad). Full documentation is in the [Ariad repository](https://github.com/patricknasralla/ariad).

## Install

```txt
/plugin install ariad --marketplace patricknasralla/ariad
```

On Claude Code older than 2.1.275, run `/plugin marketplace add patricknasralla/ariad` and then `/plugin install ariad@ariad`.

## Skills

| Skill          | What it does                                                                                                            |
| -------------- | ----------------------------------------------------------------------------------------------------------------------- |
| `/set-up`      | Generates `AGENTS.md` and a `CLAUDE.md` that imports it for a new repo, then makes the initial commit                   |
| `/discuss`     | Talks a topic through with you as a peer, without building anything                                                     |
| `/grill`       | Interviews you one question at a time until you share an understanding of the plan                                      |
| `/to-spec`     | Creates a branch and writes the branch spec                                                                             |
| `/to-tasks`    | Breaks the branch spec into vertical-slice tasks                                                                        |
| `/implement`   | Builds one task with a decision log, then runs `/review`, `/respond auto` and `/walkthrough`, leaving the work uncommitted |
| `/review`      | Two independent review agents, Standards and Spec, over the uncommitted work                                            |
| `/respond`     | Implements, questions or pushes back on each review comment                                                             |
| `/walkthrough` | Writes a verified walkthrough of the change from the decision log                                                       |
| `/finish-up`   | Brings the plan in line with what was decided, then commits the task                                                    |
| `/to-pr`       | Updates the project spec, writes the PR walkthrough, opens the PR and works its review loop                             |

```txt
Plan:      /discuss → /grill → /to-spec → /to-tasks
Per task:  /implement <task> → review in Ariad → /respond → /finish-up
Ship:      /to-pr
```

Only `/review`, `/respond` and `/walkthrough` can be started by the agent (`/implement` runs them); you start every other skill yourself.

## What it runs

- **Files**: working files go in `.agent-temp/` in your repo, git-ignored. `/to-pr` also writes `docs/spec.md` and `docs/walkthroughs/`, and fixes `README.md`, `AGENTS.md` and `CLAUDE.md` where the branch made them untrue. `/set-up` writes `AGENTS.md`, `CLAUDE.md` and, if you want no AI attribution, `.claude/settings.json`. The skills also edit your code when implementing or responding to review.
- **git**: reads status, diffs and history. `/set-up`, `/finish-up` and `/to-pr` commit. `/to-pr` merges `origin/main` and pushes; `/finish-up` pushes only if your `AGENTS.md` or `CLAUDE.md` says to.
- **Node**: `node skills/walkthrough/check.mjs <path>` parse-checks each walkthrough. It is the Ariad extension's walkthrough parser bundled into one file; its readable source is `src/core/walkthrough/` in the repository, built with `npm run build:check`. It reads only the file it is given and has no network access. Without `node`, the check is skipped.
- **`gh`** (`/to-pr` only): opens the pull request, edits its body, marks it ready, reads review comments and branch protection, and replies to review threads.
- **Network**: apart from `git` pushes and `gh`, the skills send nothing anywhere themselves. `/discuss` may search the web, and sub-agents that skills send to look facts up may use your agent's web tools.
- **Sub-agents**: `/review` and the walkthrough verifier run in fresh-context sub-agents.

## Licence

MIT. See [LICENSE](LICENSE).
