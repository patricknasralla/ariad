---
name: walkthrough
description: Run by /implement, or by the developer on request. Write a verified, author-led walkthrough of the uncommitted work from the decision log, for review in Ariad.
---

Write an author-led walkthrough of the uncommitted work: guide the reader through the change in a deliberate order and explain why the code is the way it is. It is built from the decision log, checked by a fresh-context verifier, and handed to the developer for their review in Ariad.

This skill writes only the walkthrough, plus log entries when verification leaves issues open. It changes code only when the developer says to fix it.

Read `format.md` in this skill's base directory before writing. It holds the content rules, anchors, schema and verifier loop. This file holds only what is specific to task walkthroughs.

## 1. Preconditions

1. **Check the branch context.** `<branch>` is `git branch --show-current`. If the branch is `main`, `.agent-temp/<branch>/` doesn't exist, or it has no `spec.md`, warn the developer and ask how to proceed. Don't guess or fall back silently.
2. **Identify the task** from the conversation. If unclear, ask. `<task-id>` is `<NN>-<slug>` from the task file in `.agent-temp/<branch>/tasks/`, or, for task-less work, the name the developer gave `/implement` (from the conversation, or the log's filename). The task ref is `<NN>`, or that name.
3. **Find the log** at `.agent-temp/<branch>/logs/<task-id>.md`. If it doesn't exist, refuse: tell the developer there is no decision log for this task, so there is nothing reliable to build a walkthrough from.
4. **Pin the changes**, as `/review` does:
   - Tracked changes: `git diff HEAD`
   - Untracked files: `git ls-files --others --exclude-standard`
   - Base commit: `git rev-parse --short HEAD`

   If there are no changes, stop and tell the developer.
5. **Determine the context state** for the header:
   - `full`: the conversation from `/implement` is intact.
   - `compacted`: the conversation was summarised partway through.
   - `fresh`: there's no `/implement` conversation, only the log and the diff. Carry on in this case.

## 2. Write the walkthrough

Write `.agent-temp/<branch>/walkthroughs/<task-id>.md`, creating directories as needed and overwriting any existing walkthrough. If `.agent-temp/` doesn't exist, create it with a `.gitignore` containing `*`.

Follow `format.md`. The header holds:

- `Version`: the schema version in `format.md`
- `Id`: the task ref
- title: the task title. With no task file, the title line is `# Walkthrough <name>`, with no `: <title>`.
- `Base`: the base commit from step 1
- `Context`: `full`, `compacted` or `fresh`

### Sources

- **Source priority**: the decision log first, then the conversation, then the diff.
- **The diff is for grounding and anchoring only.** Every reason, in a decision or a narrative, comes from the log or the conversation. Where neither gives one, the reason is `no recorded reason`, never one reconstructed from the code.
- **Weak spots come only from the log.** Read the diff to place and anchor what the log says, not to hunt for weaknesses: that hunt always finds some, and sets you against the decisions you're writing up.
- **Manual tests**: the checks come from the log, the conversation and the task, like every other claim. Spin-up commands follow the sources rule in `format.md`.

## 3. Verify

Run the verifier loop in `format.md`.

- **Inputs**: the paths to the decision log and the walkthrough, and the commands from the "Pin the changes" step.
- **Check 4**: **Log/walkthrough inconsistency**: a decision or weak spot says something the decision log doesn't, or contradicts it.
- **Sources to update** on a code fix: the decision log.
- **When the third pass fails**: also write each open finding into the log as a weak spot.
- **A source/code mismatch pauses for the developer** even when `/implement` started this skill.
- **Result message**: tell the developer the walkthrough is written at `.agent-temp/<branch>/walkthroughs/<task-id>.md` and the work is ready for review in Ariad.
