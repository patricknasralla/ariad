# Walkthrough 2: Team artifacts

- Version: 2.0
- Id: `2`
- Base: `48a8ec9`
- Context: overview

## Summary

Splits the skills' artifacts into two tiers. Dev-local, git-ignored files live per branch in `.agent-temp/<branch>/` (spec, tasks, logs, walkthroughs), with review output in `.agent-temp/review/`. Team docs, `docs/spec.md` and `docs/walkthroughs/<PR-id>-<branch>.md`, are written only by the new `/to-pr`, which folds the branch spec in, writes a verified PR walkthrough, opens the PR and works its review loop.

The walkthrough format and verifier loop move into a shared `format.md`. `/to-spec` now creates the branch, every per-task skill reads the branch folder, `/finish-up` becomes task-only, and `/set-up` drops direct-commit mode.

```mermaid
flowchart TD
  n1["[1] skills/walkthrough/format.md"] --> n3["[3] skills/to-pr/SKILL.md"]
  n2a["[2] skills/to-spec/SKILL.md#3. Create the branch"] --> n2b["[2] skills/implement/SKILL.md#Before you start"]
  n2b --> n2c["[2] skills/finish-up/SKILL.md"]
  n2c --> n3
  n1 --> n2d["[2] skills/walkthrough/SKILL.md"]
  n4["[4] skills/set-up/template.md"] -. workflow .-> n2a
```

### Cross-cutting decisions

#### D0.1: Missing-context rule written inline in each skill

- Anchors: `skills/to-tasks/SKILL.md#1. Gather context`, `skills/implement/SKILL.md#Before you start`, `skills/walkthrough/SKILL.md#1. Preconditions`, `skills/review/SKILL.md#1. Pin the changes`, `skills/respond/SKILL.md#Read the comments`, `skills/finish-up/SKILL.md#1. Check it's finished`, `skills/to-pr/SKILL.md#1. Preconditions`
- Tests: none
- Why: every skill that reads the branch folder must warn and ask on `main`, a missing branch folder or a missing branch spec. The rule is two sentences, and a shared file would make every skill reach into another skill's directory; `format.md` is the only cross-skill reference kept.
- Alternatives: a shared `skills/_shared/context.md`.

### Manual tests

Install the plugin from this checkout, then run the skills on a scratch repo.

```sh
claude plugin install ./
```

1. Run `/to-spec` on `main`; expect a new branch and `.agent-temp/<branch>/spec.md`.
2. Run `/to-pr`; expect a draft PR with `docs/walkthroughs/<PR-id>-<branch>.md`.

## Skip

- `.claude-plugin/plugin.json`: adds `./skills/to-pr`, bumps to `0.4.0`.
- `docs/spec.md`: project spec rewritten for the new model; covered by PR review directly.
- `spec.md (removed)`: moved into `docs/spec.md`.
- `README.md`: flow, skill table and layout updated to match.

## Stop 1: Shared walkthrough format

- Anchor: `skills/walkthrough/format.md`

The walkthrough format and the verifier loop were written into `/walkthrough` alone. `/to-pr` needs both, so they move into a shared `format.md` that each skill reads, with one extra check per skill.

The pass cap goes up to 3 and counts from the last code fix.

### Decisions

#### D1.1: Shared checks in `format.md`, one extra check per skill

- Anchors: `skills/walkthrough/format.md#Verify`, `skills/walkthrough/SKILL.md#3. Verify`, `skills/to-pr/SKILL.md#Verify`
- Tests: none
- Why: claims-vs-code and coverage apply to both walkthroughs; the third check differs: log/walkthrough inconsistency for a task, significant omission for a PR.
- Alternatives: none considered

#### D1.2: Verifier loop parameterised by the sources each skill updates

- Anchors: `skills/walkthrough/format.md#Handle the result`, `skills/walkthrough/SKILL.md#3. Verify`, `skills/to-pr/SKILL.md#Verify`
- Tests: none
- Why: a task fix updates the decision log, and failed-pass findings also go there; a PR walkthrough has no log, since logs aren't team docs. A code fix also runs the `CLAUDE.md` checks, because `/to-pr` pushes that code.
- Alternatives: none considered

#### D1.3: Pass cap of 3, counted since the last code fix

- Anchors: `skills/walkthrough/format.md#Verify`, `skills/walkthrough/format.md#Handle the result`
- Tests: `skills/walkthrough/format.md#Verify`
- Why: defines when verification gives up and hands open findings to the developer as weak spots; resetting on a code fix means a fix gets a full set of passes. Previously 2.
- Alternatives: none considered

### Weak spots

None.

## Stop 2: Per-task skills on the branch folder

- Anchor: `skills/to-spec/SKILL.md#1. Explore`

Every per-task skill now reads the branch folder. `/to-spec` creates the branch, because the spec's path depends on it, and `/implement` stops branching.

### Decisions

#### D2.1: `/to-spec` creates the branch after closing gaps, before writing

- Anchors: `skills/to-spec/SKILL.md#3. Create the branch`
- Tests: none
- Why: the branch name depends on the settled scope, and the spec's path depends on the branch.
- Alternatives: none considered

#### D2.2: `/implement` no longer follows branching rules

- Anchors: `skills/implement/SKILL.md#Before you start`
- Tests: none
- Why: `/to-spec` creates the branch and the branch folder is keyed by it, so `/implement` runs on the current branch; the missing-context check catches `main`.
- Alternatives: keep "follow the branching rules", which would invite a per-task branch and break one branch per spec.

### Weak spots

#### W2.1: Missing-context rule duplicated in 7 skills

- Anchors: `skills/to-tasks/SKILL.md#1. Gather context`, `skills/implement/SKILL.md#Before you start`
- Detail: the wording can drift if the rule changes (see D0.1 for all seven sites). Left because cross-skill files are limited to `format.md`.

## Stop 3: `/to-pr`

- Anchor: `skills/to-pr/SKILL.md#1. Preconditions`

`/to-pr` is the only skill that writes team docs. It merges `main`, opens a draft, folds the spec in and verifies the PR walkthrough before an approval gate.

```mermaid
flowchart LR
  m["[3] skills/to-pr/SKILL.md#2. Merge main"] --> d["[3] skills/to-pr/SKILL.md#3. Open a draft PR"]
```

### Decisions

#### D3.1: Fetch and merge `origin/main`, then push before opening the draft

- Anchors: `skills/to-pr/SKILL.md#2. Merge main`, `skills/to-pr/SKILL.md#3. Open a draft PR`
- Tests: none
- Why: local `main` may be stale and the PR targets the remote; `gh pr create` needs the branch on the remote. The merge commit and this push happen before the approval gate, which guards the docs commit.
- Alternatives: none considered

#### D3.2: PR verifier diffs the working tree against the merge-base

- Anchors: `skills/to-pr/SKILL.md#Sources`, `skills/to-pr/SKILL.md#Verify`, `skills/to-pr/SKILL.md#Distillation`
- Tests: none
- Why: code fixed during verification stays uncommitted until the approval gate, so `<merge-base>..HEAD` would hide it. The fold-in docs go in the skip list so the coverage check doesn't flag them.
- Alternatives: `git diff <merge-base>..HEAD`.

#### D3.3: PR body links the walkthrough by blob URL on the branch

- Anchors: `skills/to-pr/SKILL.md#7. Commit, push, mark ready`
- Tests: none
- Why: relative links in PR bodies don't resolve to repo files.
- Alternatives: none considered

#### D3.4: Final updates after approval aren't re-verified

- Anchors: `skills/to-pr/SKILL.md#9. Approval`
- Tests: none
- Why: only the approval gate re-applies, matching `/finish-up` not re-verifying.
- Alternatives: none considered

#### D3.5: Thread resolution read via GraphQL `reviewThreads`

- Anchors: `skills/to-pr/SKILL.md#Read`
- Tests: none
- Why: REST review comments have no resolved flag, and resolved threads need skipping. Left as a pointer, not a full query.
- Alternatives: none considered

### Weak spots

#### W3.1: Walkthrough link breaks if the branch is deleted

- Anchors: `skills/to-pr/SKILL.md#7. Commit, push, mark ready`
- Detail: the blob URL points at the branch, so it dies when the branch is deleted after merge. Left because relative links don't work in PR bodies.

#### W3.2: Review-loop `gh` commands untested

- Anchors: `skills/to-pr/SKILL.md#8. Review loop`
- Detail: the thread-reply endpoint and the GraphQL field come from the GitHub API docs and haven't been exercised yet; this PR is their first run.

## Stop 4: `/set-up` template

- Anchor: `skills/set-up/template.md`

With direct-commit mode gone, the branching slot in the template has one option left, so it goes.

### Decisions

#### D4.1: `{{branching rules}}` slot removed entirely

- Anchors: `skills/set-up/template.md`
- Tests: none
- Why: with the direct-commit option gone only one option is left, so a slot adds nothing; the feature-branch rule is a fixed line under Git.
- Alternatives: keep the slot with a single option.

### Weak spots

None.
