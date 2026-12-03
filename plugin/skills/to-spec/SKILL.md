---
name: to-spec
description: Turn the current grill conversation into a branch spec at .agent-temp/<branch>/spec.md on a new branch, first closing any gaps that would leave gray areas.
disable-model-invocation: true
---

Turn the decisions from the current conversation and your understanding of the codebase into a **branch spec** for this work, on a new branch.

The branch spec is dev-local and detailed. The team-facing project spec, `docs/spec.md`, is written only by `/to-pr`: **never write `docs/spec.md`**. In a new project it doesn't exist yet, and `/to-pr` creates it.

## Process

### 1. Explore

Explore the repo to understand its current state, if you haven't already. If `docs/spec.md` exists, read it to ground this work in the project.

### 2. Close the gaps

Before writing, walk each section of the format below and check that the conversation settled everything it needs. Anything that would force you to guess or leave a gray area is a gap.

Look up any missing facts yourself, dispatching a sub-agent with a fresh context window where that helps. For each missing decision, ask the developer **one question at a time**, without suggesting an answer unless they ask for your opinion, and rebuild your remaining questions after each answer.

Never fill a gap with your own decision. Anything in the spec the developer didn't decide is a defect.

### 3. Create the branch

Pick a branch name yourself, `<type>-<description>`, with no `/`. The type is free choice, such as `feat`, `fix` or `chore`. Follow any naming rules in `AGENTS.md` and `CLAUDE.md` (both if present).

If you're not on `main`, or the working tree is dirty, warn the developer and ask how to proceed. Otherwise create the branch off `main` and switch to it. `<branch>` is the new branch's name.

### 4. Write the spec

Write `.agent-temp/<branch>/spec.md` using the format below, creating directories as needed. If `.agent-temp/` doesn't exist, create it with a `.gitignore` containing `*`.

The spec covers this work. Where `docs/spec.md` exists, writing it as a delta against that is fine where it's easier, but not required.

Then point the developer to the **Flow** section as the quickest way to check you agree.

Project style and testing decisions belong in `AGENTS.md` and `CLAUDE.md`, not the spec.

<spec-format>

# <Project name>

## Overview

### Problem Statement

The problem that the user is facing, from the user's perspective.

### Description

A high-level description of the project and how it solves the problem.

## Flow

An overview of the UX of the application: what the user inputs and when, what the system then does, and how the logic flows through the system. This is the best way to gauge that the agent and the developer are in agreement, so make it concrete.

## Implementation

The architectural decisions made during the grill, explaining what was decided and why. Include a file or class diagram if it helps.

This must be thorough enough for an agent with no context to understand and implement the spec. File paths and code snippets are fine: agents refer to this spec as they implement, and update it when things change.

## Out of Scope

A description of the things that are out of scope for this spec.

## Further Notes

Any further notes about the project.

</spec-format>
