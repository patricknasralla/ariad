---
name: review
description: Run by /implement, or by the developer on request. Two independent review agents (Standards and Spec) over the uncommitted changes, writing to .agent-temp/review/.
---

Two-axis review of the uncommitted changes, run before the developer's own review:

- **Standards** (`.agent-temp/review/standards.md`): does the code conform to this repo's documented standards?
- **Spec** (`.agent-temp/review/spec.md`): does the code faithfully implement the branch spec and task?

Spawn exactly two sub-agents, each with a fresh context window, so that neither axis pollutes the other. Those two are the maximum at any time: neither may spawn further agents.

This skill only produces review comments. It does not change any code; `/respond` acts on the comments.

## Process

### 1. Pin the changes

`<branch>` is `git branch --show-current`. If the branch is `main`, `.agent-temp/<branch>/` doesn't exist, or it has no `spec.md`, warn the developer and ask how to proceed. Don't guess or fall back silently. If they choose to carry on without a branch spec, the Spec review is "No spec available" (step 4).

The scope is the working tree (staged, unstaged and untracked) compared with `HEAD`.

- Tracked changes: `git diff HEAD`
- Untracked files: `git ls-files --others --exclude-standard`
- Base commit: `git rev-parse --short HEAD`

If there are no changes, stop and tell the developer. Don't spawn anything.

### 2. Prepare `.agent-temp/review/`

If `.agent-temp/` doesn't exist, create it with a `.gitignore` containing `*`. Create `.agent-temp/review/` if needed. Delete any existing `standards.md` and `spec.md` there, so a failed run can't leave stale comments behind.

### 3. Find the sources

- **Standards sources**: `AGENTS.md` and `CLAUDE.md` (both if present), plus every other file that documents how code should be written, such as `CODING_STANDARDS.md` or `CONTRIBUTING.md`.
- **Spec sources**: the branch spec at `.agent-temp/<branch>/spec.md`, `docs/spec.md` if it exists, and the task being implemented in `.agent-temp/<branch>/tasks/`. Take the task from the argument when one is given, as `/implement` does. Otherwise identify it from this conversation, and if you can't tell which task it is, ask.

### 4. Spawn both sub-agents in parallel

Issue both calls together, in the foreground. Every prompt includes the commands from step 1, the output format below, and these rules:

> Review the changes directly. Do not invoke any skill or spawn any agent. Do not change any file except your output file, and overwrite that file if it exists. Do not read anything in `.agent-temp/<branch>/reviews/`, `.agent-temp/<branch>/logs/` or `.agent-temp/<branch>/walkthroughs/`: your review must be independent of the developer's and of the author's reasoning. Judge the code as it stands, not by its author's account of it. Read untracked files in full, since they don't appear in the diff. Verify each finding against the code before reporting it. Keep it under 400 words.

**Standards sub-agent** also gets the standards sources and the smell baseline below, pasted in full, and this brief:

> Write to `.agent-temp/review/standards.md`. Report (a) every place the changes violate a documented standard, citing the file and the rule; and (b) any baseline smell you spot, naming it. Mark each finding `hard` or `judgement`. Documented-standard breaches can be hard, but baseline smells are always judgement calls, and a documented standard overrides the baseline. Skip anything tooling enforces.

**Spec sub-agent** also gets the spec sources and this brief:

> Write to `.agent-temp/review/spec.md`. Report (a) requirements that are missing or partial; (b) behaviour in the changes that wasn't asked for; and (c) requirements that look implemented but where the implementation looks wrong. Quote the spec or task line for each finding. Where the branch spec and `docs/spec.md` disagree, the branch spec wins. Use `docs/spec.md` only for project-wide constraints the branch spec doesn't address.

If there is no branch spec, skip the Spec sub-agent and write `.agent-temp/review/spec.md` yourself, saying only "No spec available", even if `docs/spec.md` exists.

**Output format** (paste into both prompts):

```md
# <Standards or Spec> review

Base commit: `<sha>` (HEAD)

## <path/to/file>

### #1 - line <N> (<hard, judgement, or spec>)

<the finding, its citation, and what you suggest>
```

Line numbers refer to the working-tree file as it is now. Number findings across the whole file. If there are no findings, write the heading followed by "No findings".

### 5. Report

Give a one-line summary: the number of findings per axis and the worst issue _within each axis_. Don't merge or rerank findings across axes. If a sub-agent failed or didn't write its file, say so. Run by `/implement`, end there, since `/implement` carries on. Run by the developer, tell them the comments are ready for `/respond`.

## Smell baseline

A fixed set of Fowler code smells (_Refactoring_, ch.3) that applies even when a repo documents nothing. Each is a labelled heuristic ("possible Feature Envy"), never a hard violation.

- **Mysterious Name**: a function, variable, or type whose name doesn't reveal what it does or holds. → rename it; if no honest name comes, the design's murky.
- **Duplicated Code**: the same logic shape appears in more than one hunk or file in the change. → extract the shared shape, call it from both.
- **Feature Envy**: a method that reaches into another object's data more than its own. → move the method onto the data it envies.
- **Data Clumps**: the same few fields or params keep travelling together. → bundle them into one type, pass that.
- **Primitive Obsession**: a primitive or string standing in for a domain concept that deserves its own type. → give the concept its own small type.
- **Repeated Switches**: the same `switch`/`if`-cascade on the same type recurs across the change. → replace with polymorphism, or one map both sites share.
- **Shotgun Surgery**: one logical change forces scattered edits across many files in the diff. → gather what changes together into one module.
- **Divergent Change**: one file or module is edited for several unrelated reasons. → split so each module changes for one reason.
- **Speculative Generality**: abstraction, parameters, or hooks added for needs the spec doesn't have. → delete it; inline back until a real need shows.
- **Message Chains**: long `a.b().c().d()` navigation the caller shouldn't depend on. → hide the walk behind one method on the first object.
- **Middle Man**: a class or function that mostly just delegates onward. → cut it, call the real target direct.
- **Refused Bequest**: a subclass or implementer that ignores or overrides most of what it inherits. → drop the inheritance, use composition.
