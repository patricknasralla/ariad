---
name: implement
description: Implement one task from the branch's tasks or an agreed plan, recording a decision log, then run /review, /respond auto and /walkthrough, leaving the work uncommitted for review in Ariad. Accepts no_review and no_walkthrough.
disable-model-invocation: true
---

Implement the work described by the developer in a task, the spec, or the plan agreed in this conversation, then run the machine half of the review loop.

## Arguments

- A task reference, e.g. `/implement 03`. Optional: without one, the work comes from the spec or the plan agreed in this conversation.
- `no_review`: skip `/review` and `/respond auto`.
- `no_walkthrough`: skip `/walkthrough`.

They combine in any order, e.g. `/implement 03 no_review no_walkthrough`.

## Before you start

`<branch>` is `git branch --show-current`. If the branch is `main`, `.agent-temp/<branch>/` doesn't exist, or it has no `spec.md`, warn the developer and ask how to proceed. Don't guess or fall back silently.

If the developer passes a task reference (`/implement 03`), read the matching file in `.agent-temp/<branch>/tasks/` and state its title. If the reference is ambiguous, ask. If any of its blockers aren't `done`, tell the developer before starting.

Read the branch spec at `.agent-temp/<branch>/spec.md`, `docs/spec.md` if it exists, and `AGENTS.md` and `CLAUDE.md` (both if present). They are your source of truth, including for style and testing. Where the branch spec and `docs/spec.md` disagree, the branch spec wins; `docs/spec.md` gives project-wide constraints. Don't edit either spec, and don't reopen the plan: what was settled upstream is the input.

Start the decision log. `<task-id>` is `<NN>-<slug>` from the task file. With no task ref, ask the developer for a name first and use it as `<task-id>`. Create `.agent-temp/<branch>/logs/<task-id>.md`, creating directories as needed. If `.agent-temp/` doesn't exist, create it with a `.gitignore` containing `*`. If that log already exists, this is a rerun: keep working on the existing log.

## While you work

Write tests only as `AGENTS.md` and `CLAUDE.md` specify.

Run typechecking regularly, and whatever other checks `AGENTS.md` and `CLAUDE.md` specify. If the project has tests, run single test files regularly and the full test suite once at the end.

If the work needs something that departs from the spec or task, make small departures and keep going, noting each one in the decision log. If a departure would change the architecture or affect other tasks, stop and discuss it with the developer.

### The decision log

The log is for agents only: `/walkthrough` builds a walkthrough from it, and `/respond` adds to it. Its format is loose. Record, as you work rather than at the end:

- **Decisions**: what was decided, where in the code (symbols), why, and the alternatives considered (or none).
- **Departures**: ordinary decisions whose reason says what the spec or task asked for and how the code differs.
- **Weak spots**: known weaknesses left in the code, and why they were left.

Inclusion test: would a reviewer looking at this code ask why it's like this? If not, leave it out.

Keep the log mutable, like a human's working notes: it reflects the current code. When you change your mind, edit the entry. Fold an abandoned attempt into the current decision ("tried X, failed because Y, so Z").

## When you're done

**Do not commit.** `/finish-up` commits after the developer's review.

After the final full test run, invoke these skills with the Skill tool, in this order:

1. Unless `no_review`: `/review`, passing the task reference as its argument so it doesn't need to ask.
2. Unless `no_review`: `/respond auto`.
3. Unless `no_walkthrough`: `/walkthrough`. With `no_walkthrough`, add a line to the decision log recording that the walkthrough was skipped deliberately (`no_walkthrough`).

Each runs to completion before the next starts. If `/walkthrough` pauses for the developer, wait for their verdict as it says.

End by summarising what you built and any departures from the spec or task, then:

- With a walkthrough: give its path, `.agent-temp/<branch>/walkthroughs/<task-id>.md`, and tell the developer the work is ready for review in Ariad, followed by `/respond`.
- With `no_walkthrough`: tell the developer the work is ready for review of the diff.

Don't summarise the agent review findings: they reach the developer through the walkthrough.
