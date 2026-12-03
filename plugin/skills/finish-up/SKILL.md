---
name: finish-up
description: Close out the current task. Bring the branch spec, tasks, other walkthroughs and any stale assumptions back in line with what was decided, commit the work, then clear the review files.
disable-model-invocation: true
---

Close out this task: bring the branch spec, tasks and other walkthroughs back in line with what was decided, commit the work, then clear the review files.

This runs at the end of a task context (`/implement <task>`), and commits the task's code. Planning files are git-ignored, so there is no `/finish-up` after planning.

**Never touch `docs/`, `README.md`, `AGENTS.md` or `CLAUDE.md`.** Bringing those in line is `/to-pr`'s job.

## 1. Check it's finished

`<branch>` is `git branch --show-current`. If the branch is `main`, `.agent-temp/<branch>/` doesn't exist, or it has no `spec.md`, warn the developer and ask how to proceed. Don't guess or fall back silently.

If any review comment in this context is still unresolved, or a question to the developer is still open, raise it before going further.

## 2. Find what changed

Compare the uncommitted changes, using `git diff HEAD` and any untracked files, plus what was decided in this conversation, against the branch spec at `.agent-temp/<branch>/spec.md` and the tasks in `.agent-temp/<branch>/tasks/`.

## 3. Check for large downstream changes

If a change would cause a large architectural change downstream, such as invalidating later tasks or the branch spec's design, **stop**. Tell the developer what changed and what it affects, then discuss the options. Don't update anything or commit until you've agreed a way forward.

## 4. Update the branch spec and tasks

- **The branch spec**: update anything that is no longer true, including stale file paths, code snippets and decisions. Describe what is true now, with no changelog of what it used to say.
- **The current task**: set its status to `done`, and tick the acceptance criteria that were met. If any weren't met, tell the developer rather than ticking them.
- **Later tasks**: update any task in the branch whose description, blockers or assumptions this work has changed.

Only change what this work made untrue.

## 5. Update other walkthroughs

`<task-id>` is the current task's `<NN>-<slug>`, or the name the developer gave `/implement`.

Leave the current walkthrough, `.agent-temp/<branch>/walkthroughs/<task-id>.md`, alone: `/respond` already patched and verified it.

**Stale stops in other walkthroughs**: any other walkthrough in `.agent-temp/<branch>/walkthroughs/` that anchors a symbol changed in the current diff is a candidate. Rewrite its affected stops to reflect the current code, using the current task's log at `.agent-temp/<branch>/logs/<task-id>.md` and this conversation as the reasoning source. Keep their schema.

**This skill runs no verifier**: the rewritten stops aren't re-verified.

## 6. Commit

Commit the work, following the rules in `AGENTS.md` and `CLAUDE.md` (both if present). Only ask if they leave something unclear. Stage files explicitly so nothing unrelated goes in, and don't push unless those rules say to.

## 7. Clear the review files

Once the commit has succeeded, delete these files, so that a later `/respond` can't act on comments whose line references are out of date:

- `.agent-temp/review/standards.md` and `.agent-temp/review/spec.md`, if present
- `.agent-temp/<branch>/reviews/<task-id>.md` and `.agent-temp/<branch>/reviews/<task-id>.json`, Ariad's review files

Delete nothing else. Keep the rest of the branch folder, including its logs, which `/to-pr` can fall back on. If the commit failed, delete nothing.

End with a short summary of the files you updated and the commit.
