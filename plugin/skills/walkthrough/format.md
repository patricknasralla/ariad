# Walkthrough format

Shared by `/walkthrough` (task walkthroughs) and `/to-pr` (PR walkthroughs). Each skill supplies its own sources, extra verifier check, output path and result message. Everything here applies to both.

## Content

- **Voice**: think of a developer telling the reviewers about the changes in a side room with a whiteboard, not a sales article. You're not selling the code; you're summarizing and explaining it.
- **Inclusion test**: would a reviewer looking at this code ask why it's like this? If not, leave it out.
- **Summary**: what changed and why, in plain terms, for a reader who hasn't seen the work. End with one sentence naming the parts, in stop order.
- **Stops**: a stop is one idea, not one file. Order them vocabulary first (new or changed types and interfaces), then the entry point, then the core flow, then the edges.
- **Stop narrative**: one or a few short paragraphs explaining the thinking behind the stop's logic: the problem, the choice, and its "because", in the order a reviewer needs them. The narrative ties the stop's decisions into one line of reasoning; each decision entry then records one choice, anchored to the code. The narrative only explains choices its decision entries record, and gives no reason they don't.
- **Decisions stand alone.** Write each in full, rather than linking back to the spec or the grill, since those have different readers.
- **Departures** from the spec or task are included, each carrying a `Departure:` field that says what the spec or task asked for and how the code differs.
- **Anchoring**: every decision and weak spot anchors to code, through its logic, its structure, or its external interface and callers. Cut any that can't. See Anchors for how deep.
- **Tests** belong to decisions: each decision lists the tests that cover it.
- **Cross-cutting decisions** that span several stops go in the summary, with multiple anchors.
- **Skip list**: mechanical or uninteresting files the reader can ignore.
- **Manual tests**: how to spin the work up and what to check by hand, on page 0 after the cross-cutting decisions. Give the setup in prose, then optionally one or more fenced command blocks, then a numbered list of checks, each saying what to do and what to expect. Unlike the narratives, this section may contain lists and fenced blocks.
  - **Inclusion**: only checks that automated tests can't cover, such as UI, editor or extension-host behaviour, or visual output. A check that could be scripted points to a missing test, which belongs in the weak spots instead.
  - **Sources**: take spin-up commands only from `AGENTS.md` and `CLAUDE.md` (both if present), the README or the conversation, and never invent one. If no grounded way to run the work exists, write `None.`
- **Diagrams**: the summary has one overview Mermaid diagram that doubles as the tour map, with nodes tagged by stop number. Give a stop its own diagram only where a flow or interface change spans several symbols. Diagrams show the delta and interface changes, not the whole system, and stay small.
- **Brevity**: say each thing once, in as few words as carry it. The one intended overlap is between a narrative and its decisions: the narrative carries the reasoning, and each `Why:` is the short version hooked to the code.

## Anchors

Symbol-based and file-scoped, so they survive line shifts:

- `path#Symbol`
- `path#Class.method`
- `path#outer.inner` for a function or constant nested in another
- `path` for a file with no symbols
- `path#Symbol (removed)` for a symbol deleted since the base commit

Put each anchor in backticks, and comma-separate multiple anchors. Mermaid node labels take the form `[<stop>] <anchor>`. The anchor lists are the source of truth; diagrams are the human view. Tooling will validate anchors and Mermaid later, so write them carefully and leave validation to it.

**Depth**: a decision, weak spot or test anchors to the deepest symbol that holds what it describes: a method over its class, a nested function over the function that encloses it, a symbol over its file. Use a shallower anchor only when the thing described genuinely spans that whole symbol, and a bare `path` only when no symbol fits.

**Stop anchor**: each stop has exactly one `Anchor:`, the place to start reading the stop. It doesn't list the decisions' anchors; those stay on the decisions.

## Schema

Schema version: **2.1**. A separate app will parse walkthroughs, so follow this schema exactly. Placeholders are in `<>`. Parts marked `[optional]` may be left out; drop the marker itself.

````md
# Walkthrough <id>: <title>

- Version: 2.1
- Id: `<task ref | PR id>`
- Base: `<short sha>`
- Context: <full | compacted | fresh | overview>

## Summary

<what changed and why: one or a few paragraphs>

```mermaid
flowchart TD
  n1["[1] <path#Symbol>"] --> n2["[2] <path#Symbol>"]
```

### Cross-cutting decisions

#### D0.<n>: <title>

- Anchors: `<anchor>`, `<anchor>`
- Tests: `<anchor>`, `<anchor>` | none
- Why: <reason | no recorded reason>
- Alternatives: <alternatives | none considered>
- Departure: <what the spec/task said, and how this differs>   [optional]

### Manual tests

<how to spin the work up: one paragraph>

```sh   [optional]
<commands>
```

1. <what to do>; expect <what you should see>
2. ...

## Skip

- `<path>`: <why it's safe to skip>

## Stop <N>: <title>

- Anchor: `<anchor>`

<narrative: one or a few paragraphs>

```mermaid   [optional]
...
```

### Decisions

#### D<N>.<n>: <title>

- Anchors: `<anchor>`, `<anchor>`
- Tests: `<anchor>`, `<anchor>` | none
- Why: <reason | no recorded reason>
- Alternatives: <alternatives | none considered>
- Departure: <what the spec/task said, and how this differs>   [optional]

### Weak spots

#### W<N>.<n>: <title>

- Anchors: `<anchor>`
- Detail: <the weakness and why it was left>
````

Schema rules:

- **Version**: `Version` is the schema version this file follows, as `<major>.<minor>`, currently `2.1`. Every change to this file bumps it:
  - **Major** (`2.0` → `3.0`) for a breaking change to the schema's structure: a field, heading or section added, removed, renamed or reshaped. A parser reads only the major versions it knows.
  - **Minor** (`2.0` → `2.1`) for a change that leaves the structure alone, such as voice, tone, wording or content guidance. A parser must read any minor version of a major it knows.
  - A walkthrough without a `Version` bullet is `1.0`, the earlier schema (a stop's `Look for`, `Anchors` and `Tests`, with no narrative and no decision `Tests`).
- **Header**: the skill says what `Id`, title, `Base` and `Context` hold. `overview` is only for PR walkthroughs.
- **IDs**: `D<stop>.<n>` is a decision and `W<stop>.<n>` a weak spot. Stop `0` is the summary (cross-cutting) level. Stops are numbered from 1.
- **Narratives**: the summary text and each stop narrative are plain markdown paragraphs. They contain no headings, bullet lists or fenced blocks.
- **Departures**: the `Departure:` field is the flag. Leave it off any decision that isn't a departure.
- **`Alternatives: none considered`** marks a default rather than a weighed choice.
- **Tests** use the anchor syntax. Write `none` when no test covers the decision.
- **Manual tests**: setup prose, then zero or more fenced command blocks, then a numbered list of checks.
- **Empty sections**: an empty Cross-cutting decisions, Manual tests, Skip, Decisions or Weak spots section keeps its heading, with `None.` beneath it.

## Verify

**Check the format** before every pass by running Ariad's parser on the walkthrough: `node <dir>/check.mjs <walkthrough path>`, where `<dir>` is the directory holding this `format.md`. It prints `ok`, or the first error as `<path>:<line>: <message>`. Fix the error and rerun until it prints `ok`. These runs don't count as passes. If `node` isn't available, skip the check and tell the developer.

A **pass** is one verifier run. The **pass count** is the number of verifier runs since the last code fix; it starts at 0.

For each pass, spawn one sub-agent with a fresh context window, in the foreground. Give it the inputs the skill names, and this brief, with the skill's extra check added as check 4:

> You are a stop/go gate on a walkthrough of code changes. Do not invoke any skill or spawn any agent. Do not change any file. Read untracked files in full, since they don't appear in the diff. Check only for these errors:
>
> 1. **Claims that contradict the code**: a decision, weak spot, test or anchor says A, the code does B.
> 2. **Coverage gaps**: changed symbols that no stop, cross-cutting decision or skip-list entry covers. Raise each as a question of why it was left out.
> 3. **Narrative/decision mismatch**: the summary or a stop narrative gives a reason or choice that its decision entries contradict or don't record. The summary is checked against all decisions, a stop narrative against its own stop's decisions and the cross-cutting ones.
> 4. <the skill's extra check>
>
> Checks 1, 2 and 4 apply to decisions, weak spots, tests, anchors and the skip list. Check narratives only with check 3, against the decision entries, never against the code or the sources directly.
>
> Report only real errors, each with evidence: the walkthrough claim, and the source or code that contradicts it. Return your findings in your reply; write nothing to disk. If you find none, reply with only `approved`.

## Handle the result

For each finding, decide where the error lies.

- **`approved`**: give the skill's result message.
- **The walkthrough is wrong**: regenerate the whole walkthrough with the findings as input, then verify again. Regenerate rather than deleting claims, since deleting claims can break the logical sequence. Resolve a coverage gap by adding the symbol to a stop or the skip list. Resolve a narrative/decision mismatch by fixing the narrative, unless the sources show the decision entry is the one missing something.
- **The sources and the code disagree, or it's unclear which is wrong**: pause. Report the findings to the developer and change nothing, since fixing the walkthrough could launder a bug into a documented decision. Wait for their verdict:
  - *The code is fine*: treat it as a walkthrough error and regenerate.
  - *Fix the code*: fix it, run the checks `AGENTS.md` and `CLAUDE.md` specify, update the sources the skill names, regenerate the walkthrough, and reset the pass count to 0 before verifying again.
- **The third pass fails** (pass count 3): stop verifying and report to the developer. Write each open finding into the walkthrough as a weak spot on the relevant stop, and wherever else the skill says.
