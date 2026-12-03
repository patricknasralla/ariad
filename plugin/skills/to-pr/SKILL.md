---
name: to-pr
description: Ship the current branch. Fold the branch spec into docs/spec.md, distil the task walkthroughs into a verified PR walkthrough, open the PR, then work its review loop until approval.
disable-model-invocation: true
---

Turn the finished branch into team knowledge and a PR:

1. Fold the branch spec into the project spec, `docs/spec.md`.
2. Distil the task walkthroughs into one verified PR walkthrough, `docs/walkthroughs/<PR-id>-<branch>.md`.
3. Open the PR and work its review loop, replying to comments and pushing fixes, until it is approved.

This skill is the only one that writes `docs/spec.md` and `docs/walkthroughs/`. Running it counts as the developer asking you to push and open a PR.

All steps run in this one context, through PR review. If the session closes, the developer resumes it through the harness.

Read `../walkthrough/format.md`, relative to this skill's base directory, before step 5. It holds the walkthrough content rules, anchors, schema and verifier loop.

`<branch>` is `git branch --show-current`. The default branch is the one named in `AGENTS.md` and `CLAUDE.md` (both if present), falling back to `main`; it is called `main` below.

## 1. Preconditions

Check each of these. For each failure, warn the developer and ask how to proceed. They may override any of them.

- **Branch context**: the branch is `main`, `.agent-temp/<branch>/` doesn't exist, or it has no `spec.md`.
- **Tasks**: a task in `.agent-temp/<branch>/tasks/` isn't `done`.
- **Walkthroughs**: a task has no walkthrough at `.agent-temp/<branch>/walkthroughs/<task-id>.md`. On override, that task's log at `.agent-temp/<branch>/logs/<task-id>.md` stands in for it in step 5. A task whose log records a deliberate `no_walkthrough` skip isn't a failure: don't warn, and use its log the same way.
- **Working tree**: it's dirty.
- **Review comments**: any file exists in `.agent-temp/<branch>/reviews/`, so an Ariad review is unresolved.
- **`gh`**: it's missing, or `gh auth status` fails.

## 2. Merge `main`

Fetch, then merge `origin/main` into the branch. Merge, don't rebase. If it conflicts, resolve the conflicts, run the checks `AGENTS.md` and `CLAUDE.md` specify, then show the developer the resolution and wait for their approval before committing the merge.

## 3. Open a draft PR

1. Push the branch: `git push -u origin <branch>`.
2. `gh pr create --draft --base main --title <title> --body <placeholder>`:
   - **Title**: the branch name in plain English, without its type: `feat-team-artifacts` becomes "Team artifacts".
   - **Body**: a placeholder saying the spec and walkthrough are pending.
3. The PR number is `<PR-id>`.

## 4. Fold the branch spec into `docs/spec.md`

Read the branch spec and `docs/spec.md`. If `docs/spec.md` doesn't exist, create it with the skeleton below, filling the Overview and Architecture from the repo and the branch spec.

```md
# <Project name>

## Overview          <!-- purpose, users, scope, non-goals -->
## Architecture      <!-- main parts and how they fit -->
## Features          <!-- ### one subsection per product area, not per PR -->
## Constraints and conventions
## Decisions         <!-- short entries, each linking docs/walkthroughs/<PR-id>-<branch>.md -->
```

The skeleton is fixed: drop the HTML comments, but don't add, rename or reorder top-level sections.

- **Inclusion test**: a line belongs in `docs/spec.md` only if a teammate starting new work would need it, and couldn't easily get it from the code.
  - **In**: what the system does and for whom, user-visible behaviour, public contracts (APIs, CLI, file formats, config), cross-cutting constraints, and lasting decisions with their _why_.
  - **Out**: task breakdowns, step-by-step implementation, internal names, edge-case lists, test plans, and anything the PR walkthrough already covers.
- **Size**: a typical feature adds a few lines or one short subsection.
- **Placement**: fold into the existing sections. Add a `### ` subsection under Features only for a new product area. No per-PR or changelog sections.
- **Decisions**: each new entry is short and links `docs/walkthroughs/<PR-id>-<branch>.md`.
- **Rewrite in place**: edit or delete content this branch made obsolete or contradicted. Don't mark it as superseded; the PR walkthrough holds the history.

Then update `README.md`, `AGENTS.md` and `CLAUDE.md` wherever this branch made them untrue. Only change what this branch made untrue.

## 5. Write the PR walkthrough

Write `docs/walkthroughs/<PR-id>-<branch>.md`, creating directories as needed. Follow `format.md`. The header holds:

- `Version`: the schema version in `format.md`
- `Id`: the PR number
- title: the PR title
- `Base`: the merge-base with `main`, `git rev-parse --short $(git merge-base HEAD origin/main)`
- `Context`: always `overview`

### Sources

- **The task walkthroughs are the source of truth for reasons**, in their decision entries. A task's log stands in only where the developer overrode a missing walkthrough, or where the log records a `no_walkthrough` skip.
- **The branch diff is for grounding and anchoring only**: `git diff <merge-base>`, plus untracked files (`git ls-files --others --exclude-standard`). It runs against the working tree so that code fixes made while verifying are included.
- Task files aren't committed, so the walkthrough never refers to task numbers.

### Distillation

- **Stops** are planned across the whole branch and grouped by area of the code, not by task. Expect fewer stops than the task walkthroughs have combined.
- **Summary**: what the PR changes and why, at product level.
- **Narratives** are written fresh for each PR stop, not stitched together from task narratives: a PR stop spans tasks, so its narrative explains the area's final logic. The reader is a teammate who wasn't there, so give the context a task narrative could assume.
- **Task walkthroughs at version 1.0** (no `Version` bullet) have no narratives and keep tests on the stop. Their decisions are still a source; move their tests onto the decisions they cover.
- **Final code wins.** Drop superseded decisions, or mention one briefly under `Alternatives` if it's relevant.
- **Keep a decision only if** at least one of these holds:
  - it shaped the PR's structure, contracts or data flow
  - a reviewer would reasonably ask "why this way?"
  - it's costly to reverse
  - it's a rejected alternative someone would plausibly suggest again
- **Drop** local choices obvious from the code, naming, small refactors, ordering artefacts between tasks, and departures the final code made irrelevant.
- **Merge** repeated decisions into one entry.
- **Weak spots**: keep every weak spot still unresolved in the final code. Drop those a later task fixed.
- **Manual tests**: merge the task walkthroughs' Manual tests into one PR-level set for a teammate. Drop checks that later tasks made irrelevant, merge duplicates, and keep setup commands grounded as `format.md` requires. Task walkthroughs at version 1.0 have no Manual tests.
- **Skip list**: include `docs/spec.md` and any `README.md`, `AGENTS.md` or `CLAUDE.md` changes made in step 4, since the approval gate covers them.

### Verify

Run the verifier loop in `format.md`.

- **Inputs**: the path to the PR walkthrough, the diff commands above, and the paths to the task walkthroughs. Give it a task's log only for a task with no walkthrough; otherwise it gets no logs.
- **Check 4**: **Significant omission**: a task-walkthrough decision that passes the distillation test above (paste the test into the brief), or a weak spot still unresolved in the final code, that is missing from the PR walkthrough. Dropping anything else is correct and not a finding.
- **Sources to update** on a code fix: none, since the task walkthroughs are a record of the tasks. Record the fix in the PR walkthrough.
- **Result message**: go on to step 6.

## 6. Approval gate

Show the developer:

- the `docs/spec.md` diff
- the `README.md`, `AGENTS.md` and `CLAUDE.md` diff, if any
- the PR walkthrough
- any code fixed during verification

Apply their edits and wait for their approval. **Nothing is committed before then.**

## 7. Commit, push, mark ready

1. Commit the docs and any verification fixes, following the commit rules in `AGENTS.md` and `CLAUDE.md`, staging files by name.
2. Push.
3. `gh pr edit <PR-id> --body <body>`: a short summary of the PR, plus a link to the walkthrough on the branch (`<repo URL>/blob/<branch>/docs/walkthroughs/<PR-id>-<branch>.md`, with the URL from `gh repo view --json url`).
4. `gh pr ready <PR-id>`.

Tell the developer the PR is ready for review, and to say "ready" when there's review to work on.

## 8. Review loop

**Trigger**: the developer says "ready". Don't poll.

### Read

Read the review state and comments via `gh`:

- `gh pr view <PR-id> --json reviews,comments,reviewDecision,mergeable`
- inline comments: `gh api repos/{owner}/{repo}/pulls/<PR-id>/comments`
- thread resolution, to skip threads the reviewer has resolved: the `reviewThreads` field through `gh api graphql`

### Main moved

If `mergeable` is `CONFLICTING`, merge `main` first, as in step 2. Then re-check the fold-in against the latest `docs/spec.md`, and suggest spec changes to the developer. Once they approve or modify them, carry on with the round.

### Decide on each comment

For each new comment, either change the code or push back with evidence from the code or spec. Ask the developer when a comment needs their decision. Don't run `/review` agents; CI may cover that.

### One round = one commit

1. Run the checks `AGENTS.md` and `CLAUDE.md` specify. Never push a failing build.
2. Commit the round's changes in one commit, and push.
3. Reply in each thread (`gh api repos/{owner}/{repo}/pulls/<PR-id>/comments/<comment-id>/replies -f body=...`): cite the commit sha ("Fixed in `abc1234`"), or explain the push-back. Answer top-level PR comments with `gh pr comment`.

**Never resolve threads.** The reviewer does that.

### Re-review

When the round includes significant logic, an architectural decision, or anything that would change the walkthrough, suggest re-review to the developer. On their confirmation, re-request the existing reviewers with `gh pr edit <PR-id> --add-reviewer <logins>`, and post a summary of the round with `gh pr comment`.

Then wait for the developer's next "ready". Repeat until the PR is approved.

## 9. Approval

- **Approved** means whatever branch protection on `main` requires. Read it with `gh api repos/{owner}/{repo}/branches/main/protection`. A 404 means no protection, so one approval is enough.
- **Comments on an approving review** get addressed as a normal round first.
- **Final updates**: if the rounds shifted anything, update `docs/spec.md` and the PR walkthrough to match the final code. These aren't re-verified. The approval gate in step 6 applies again only if something changed.
- Push the final commit. **The developer merges**; never merge the PR yourself.

End by telling the developer the PR is approved and ready for them to merge.
