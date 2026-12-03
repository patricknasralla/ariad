---
name: to-tasks
description: Break the spec or current conversation into tracer-bullet tasks, each declaring its blockers, written to .agent-temp/<branch>/tasks/.
disable-model-invocation: true
---

Break a plan, spec, or conversation into a set of **tasks**: tracer-bullet vertical slices, each declaring the tasks that **block** it.

## Process

### 1. Gather context

`<branch>` is `git branch --show-current`. If the branch is `main`, `.agent-temp/<branch>/` doesn't exist, or it has no `spec.md`, warn the developer and ask how to proceed. Don't guess or fall back silently.

Work from whatever is already in the conversation, plus the branch spec at `.agent-temp/<branch>/spec.md`, and `docs/spec.md` for context if it exists. If the developer passes a path as an argument, read it.

### 2. Explore the codebase (optional)

If you have not already explored the codebase, do so to understand the current state of the code.

Look for opportunities to prefactor the code to make the implementation easier. "Make the change easy, then make the easy change."

### 3. Draft vertical slices

Break the work into **tracer bullet** tasks.

<vertical-slice-rules>

- Each slice cuts a narrow but COMPLETE path through every layer (schema, API, UI, and tests where `AGENTS.md` and `CLAUDE.md` (both if present) call for them): vertical, NOT a horizontal slice of one layer
- A completed slice is demoable or verifiable on its own
- Each slice fits in a single fresh context window, including its `/review`, `/respond` and `/finish-up` that run in that same window
- Any prefactoring is done first

</vertical-slice-rules>

Give each task its **blockers**: the other tasks that must complete before it can start. A task with no blockers can start immediately. All tasks share the branch, so a blocker only has to be `done`, not merged.

**Wide refactors are the exception to vertical slicing.** A **wide refactor** is one mechanical change (rename a column, retype a shared symbol) whose **blast radius** fans across the whole codebase, so a single edit breaks thousands of call sites at once and no vertical slice can land green. Don't force it into a tracer bullet; sequence it as **expand-contract**. First expand: add the new form beside the old so nothing breaks. Then migrate the call sites over in batches sized by blast radius (per package, per directory), each batch its own task blocked by the expand, keeping CI green batch to batch because the old form still exists. Finally contract: delete the old form once no caller remains, in a task blocked by every migrate batch. When even the batches can't stay green alone, keep the sequence but let them share an integration branch that all block a final integrate-and-verify task; green is promised only there.

### 4. Quiz the developer

Present the proposed breakdown as a numbered list. For each task, show:

- **Title**: short descriptive name
- **Blocked by**: which other tasks (if any) must complete first
- **What it delivers**: the end-to-end behaviour this task makes work

Ask the developer:

- Does the granularity feel right? (too coarse / too fine)
- Are the blockers correct: does each task only depend on tasks that genuinely gate it?
- Should any tasks be merged or split further?

Iterate until the developer approves the breakdown.

### 5. Write the tasks

Write one file per approved task to `.agent-temp/<branch>/tasks/<NN>-<slug>.md`, in dependency order (blockers first), creating directories as needed. If `.agent-temp/` doesn't exist, create it with a `.gitignore` containing `*`. Never combine tasks into one file.

Numbering is per branch: start from `01`, or carry on from the highest existing number if the branch already has tasks. Do not renumber or rewrite existing tasks.

These files are git-ignored, so there is nothing to commit and no `/finish-up` after planning. To review the plan, the developer reads the files in `.agent-temp/<branch>/` directly and gives feedback in chat.

<task-template>

# <NN>: <Task title>

**What to build:** the end-to-end behaviour this task makes work, from the user's perspective, not a layer-by-layer implementation list.

**Blocked by:** the numbers and titles of the tasks that gate this one, or "None (can start immediately)".

**Status:** todo

- [ ] Acceptance criterion 1
- [ ] Acceptance criterion 2

</task-template>
