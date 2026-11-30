# Walkthrough 2: Team artifacts

- Id: `2`
- Base: `48a8ec9`
- Context: overview

## Summary

Splits the skills' artifacts into two tiers. Dev-local, git-ignored files live per branch in `.agent-temp/<branch>/` (spec, tasks, logs, walkthroughs), with review output in `.agent-temp/review/`. Team docs, `docs/spec.md` and `docs/walkthroughs/<PR-id>-<branch>.md`, are written only by the new `/to-pr`, which folds the branch spec in, writes a verified PR walkthrough, opens the PR and works its review loop. The walkthrough format and verifier loop move into a shared `format.md`. `/to-spec` now creates the branch, every per-task skill reads the branch folder, `/finish-up` becomes task-only, and `/set-up` drops direct-commit mode.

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
- Why: every skill that reads the branch folder must warn and ask on `main`, a missing branch folder or a missing branch spec. The rule is two sentences, and a shared file would make every skill reach into another skill's directory; `format.md` is the only cross-skill reference kept.
- Alternatives: a shared `skills/_shared/context.md`.

## Skip

- `.claude-plugin/plugin.json`: adds `./skills/to-pr`, bumps to `0.4.0`.
- `docs/spec.md`: project spec rewritten for the new model; covered by PR review directly.
- `spec.md (removed)`: moved into `docs/spec.md`.
- `README.md`: flow, skill table and layout updated to match.

## Stop 1: Shared walkthrough format

- Look for: anything task-specific left in `format.md`, or shared rules still duplicated in a skill.
- Anchors: `skills/walkthrough/format.md`, `skills/walkthrough/SKILL.md#2. Write the walkthrough`, `skills/walkthrough/SKILL.md#3. Verify`, `skills/walkthrough/SKILL.md#Content (removed)`, `skills/walkthrough/SKILL.md#Anchors (removed)`, `skills/walkthrough/SKILL.md#Schema (removed)`, `skills/walkthrough/SKILL.md#4. Handle the result (removed)`
- Tests: none

### Decisions

#### D1.1: Shared checks in `format.md`, one extra check per skill

- Anchors: `skills/walkthrough/format.md#Verify`, `skills/walkthrough/SKILL.md#3. Verify`, `skills/to-pr/SKILL.md#Verify`
- Why: claims-vs-code and coverage apply to both walkthroughs; the third check differs: log/walkthrough inconsistency for a task, significant omission for a PR.
- Alternatives: none considered

#### D1.2: Verifier loop parameterised by the sources each skill updates

- Anchors: `skills/walkthrough/format.md#Handle the result`, `skills/walkthrough/SKILL.md#3. Verify`, `skills/to-pr/SKILL.md#Verify`
- Why: a task fix updates the decision log, and failed-pass findings also go there; a PR walkthrough has no log, since logs aren't team docs. A code fix also runs the `CLAUDE.md` checks, because `/to-pr` pushes that code.
- Alternatives: none considered

#### D1.3: Pass cap of 3, counted since the last code fix

- Anchors: `skills/walkthrough/format.md#Verify`, `skills/walkthrough/format.md#Handle the result`
- Why: defines when verification gives up and hands open findings to the developer as weak spots; resetting on a code fix means a fix gets a full set of passes. Previously 2.
- Alternatives: none considered

### Weak spots

None.

## Stop 2: Per-task skills on the branch folder

- Look for: lingering `docs/` writes outside `/to-pr`, the Spec review falling back to `docs/spec.md` with no branch spec, or deletions in `/finish-up` beyond the review files.
- Anchors: `skills/to-spec/SKILL.md#1. Explore`, `skills/to-spec/SKILL.md#3. Create the branch`, `skills/to-spec/SKILL.md#4. Write the spec`, `skills/to-spec/SKILL.md#3. Write the spec (removed)`, `skills/to-tasks/SKILL.md#3. Draft vertical slices`, `skills/to-tasks/SKILL.md#5. Write the tasks`, `skills/implement/SKILL.md#Before you start`, `skills/review/SKILL.md#2. Prepare .agent-temp/review/`, `skills/review/SKILL.md#2. Prepare .agent-temp/ (removed)`, `skills/review/SKILL.md#3. Find the sources`, `skills/review/SKILL.md#4. Spawn both sub-agents in parallel`, `skills/respond/SKILL.md#Read the comments`, `skills/respond/SKILL.md#Update the decision log`, `skills/finish-up/SKILL.md`
- Tests: none

### Decisions

#### D2.1: `/to-spec` creates the branch after closing gaps, before writing

- Anchors: `skills/to-spec/SKILL.md#3. Create the branch`
- Why: the branch name depends on the settled scope, and the spec's path depends on the branch.
- Alternatives: none considered

#### D2.2: `/implement` no longer follows branching rules

- Anchors: `skills/implement/SKILL.md#Before you start`
- Why: `/to-spec` creates the branch and the branch folder is keyed by it, so `/implement` runs on the current branch; the missing-context check catches `main`.
- Alternatives: keep "follow the branching rules", which would invite a per-task branch and break one branch per spec.

### Weak spots

#### W2.1: Missing-context rule duplicated in 7 skills

- Anchors: `skills/to-tasks/SKILL.md#1. Gather context`, `skills/implement/SKILL.md#Before you start`
- Detail: the wording can drift if the rule changes (see D0.1 for all seven sites). Left because cross-skill files are limited to `format.md`.

## Stop 3: `/to-pr`

- Look for: anything committed before the approval gate, wrong `gh` usage, or the verifier missing uncommitted fixes.
- Anchors: `skills/to-pr/SKILL.md#1. Preconditions`, `skills/to-pr/SKILL.md#2. Merge main`, `skills/to-pr/SKILL.md#3. Open a draft PR`, `skills/to-pr/SKILL.md#4. Fold the branch spec into docs/spec.md`, `skills/to-pr/SKILL.md#5. Write the PR walkthrough`, `skills/to-pr/SKILL.md#6. Approval gate`, `skills/to-pr/SKILL.md#7. Commit, push, mark ready`, `skills/to-pr/SKILL.md#8. Review loop`, `skills/to-pr/SKILL.md#9. Approval`
- Tests: none

### Decisions

#### D3.1: Fetch and merge `origin/main`, then push before opening the draft

- Anchors: `skills/to-pr/SKILL.md#2. Merge main`, `skills/to-pr/SKILL.md#3. Open a draft PR`
- Why: local `main` may be stale and the PR targets the remote; `gh pr create` needs the branch on the remote. The merge commit and this push happen before the approval gate, which guards the docs commit.
- Alternatives: none considered

#### D3.2: PR verifier diffs the working tree against the merge-base

- Anchors: `skills/to-pr/SKILL.md#Sources`, `skills/to-pr/SKILL.md#Verify`, `skills/to-pr/SKILL.md#Distillation`
- Why: code fixed during verification stays uncommitted until the approval gate, so `<merge-base>..HEAD` would hide it. The fold-in docs go in the skip list so the coverage check doesn't flag them.
- Alternatives: `git diff <merge-base>..HEAD`.

#### D3.3: PR body links the walkthrough by blob URL on the branch

- Anchors: `skills/to-pr/SKILL.md#7. Commit, push, mark ready`
- Why: relative links in PR bodies don't resolve to repo files.
- Alternatives: none considered

#### D3.4: Final updates after approval aren't re-verified

- Anchors: `skills/to-pr/SKILL.md#9. Approval`
- Why: only the approval gate re-applies, matching `/finish-up` not re-verifying.
- Alternatives: none considered

#### D3.5: Thread resolution read via GraphQL `reviewThreads`

- Anchors: `skills/to-pr/SKILL.md#Read`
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

- Look for: leftover direct-commit or blocker-merge rules, or the slot comment out of sync with the body.
- Anchors: `skills/set-up/template.md`, `skills/set-up/SKILL.md#3. Ask the questions`
- Tests: none

### Decisions

#### D4.1: `{{branching rules}}` slot removed entirely

- Anchors: `skills/set-up/template.md`
- Why: with the direct-commit option gone only one option is left, so a slot adds nothing; the feature-branch rule is a fixed line under Git.
- Alternatives: keep the slot with a single option.

### Weak spots

None.
