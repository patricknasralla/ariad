# Walkthrough 6: Refactor test folders

- Version: 2.1
- Id: `6`
- Base: `c682a78`
- Context: overview

## Summary

Unit tests used to sit next to the code they test, so a folder like `src/core/review/` mixed source modules, test files, a `fixtures/` folder and a `__snapshots__/` folder. This PR moves every Vitest unit test under `src/` into a `__test__/` folder beside the code it tests. For example, `src/core/walkthrough/parse.test.ts` becomes `src/core/walkthrough/__test__/parse.test.ts`. Test fixtures and Vitest snapshots move with the tests, and `AGENTS.md` gains a rule so new tests follow the same layout. No production code changes.

The move has one trap: Vitest keeps snapshots beside the test file, so moving a test without its snapshots makes the next run quietly write fresh ones. The other edits are relative import paths, which typecheck caught, and repo-relative fixture paths, which the extension tests also use.

The parts, in stop order: the rule, then the moved files.

```mermaid
flowchart TD
  n1["[1] AGENTS.md"] --> n2["[2] src/core/review/__test__/__snapshots__/build.test.ts.snap"]
  n2 --> n3["[2] test/extension/pr-review.test.ts"]
```

### Cross-cutting decisions

None.

### Manual tests

None.

## Skip

- `src/core/__test__/anchor.test.ts`: moved; only its import path changed.
- `src/core/__test__/discovery.test.ts`: moved; only its import path changed.
- `src/core/__test__/hunks.test.ts`: moved; only its import path changed.
- `src/core/__test__/markdown.test.ts`: moved; only its import path changed.
- `src/core/review/__test__/excerpt.test.ts`: moved; only its import path changed.
- `src/core/review/__test__/merge.test.ts`: moved; only its import paths changed.
- `src/core/review/__test__/render-sections.test.ts`: moved; only its import path changed.
- `src/core/review/__test__/selection.test.ts`: moved; only its import path changed.
- `src/core/review/__test__/fixtures/sample-review.ts`: moved; only its import paths changed.
- `src/core/walkthrough/__test__/first-anchor.test.ts`: moved; only its import paths changed.
- `src/core/walkthrough/__test__/parse.test.ts`: moved; only its import path changed.
- `src/core/walkthrough/__test__/sections.test.ts`: moved; only its import paths changed.
- `src/core/walkthrough/__test__/schema-version.test.ts`: moved; its import and its `__dirname` path to `format.md` each go up one more level.
- `src/core/walkthrough/__test__/fixtures/2-feat-team-artifacts.md`: moved unchanged.
- `src/cli/__test__/check-walkthrough.test.ts`: moved; its fixture path now points into `__test__/fixtures/`.
- `test/extension/review-files.test.ts`: fixture path updated, as in D2.3.
- `test/extension/session.test.ts`: fixture path updated, as in D2.3.

## Stop 1: The rule

- Anchor: `AGENTS.md`

The layout is a project rule, so it goes in the Testing section of `AGENTS.md`, not in `docs/spec.md`. The spec says project rules live in `AGENTS.md` and `CLAUDE.md`, never in the spec. The rule covers Vitest unit tests only. The VS Code extension tests already have their own tree, `test/extension/`, compiled by `tsconfig.test.json`, so they stay where they are. `vitest.config.mts` includes `src/**/*.test.ts`, which already matches files in `__test__/`, so no config changes.

Some fixtures serve more than one module: the walkthrough fixture is read by walkthrough, CLI and extension tests. The rule therefore says a fixture lives in the `__test__/fixtures/` folder of the module it exercises, and other tests reference it there. The section's two cited test paths are updated to the new locations.

### Decisions

#### D1.1: The layout rule lives in AGENTS.md

- Anchors: `AGENTS.md`
- Tests: none
- Why: `docs/spec.md` says style, testing and branching rules live in `AGENTS.md` and `CLAUDE.md`, never in the spec, so every harness that reads the rules sees this one.
- Alternatives: a line in `docs/spec.md` (ruled out by the spec itself).

#### D1.2: Only unit tests move; extension tests stay in test/extension/

- Anchors: `AGENTS.md`, `vitest.config.mts`
- Tests: none
- Why: the extension tests are integration tests, already in their own tree with their own tsconfig and runner. The Vitest include glob already matches `__test__/`, so neither config changes.
- Alternatives: none considered.

#### D1.3: A shared fixture lives with the module it exercises

- Anchors: `AGENTS.md`
- Tests: none
- Why: `2-feat-team-artifacts.md` is read by walkthrough, CLI and extension tests. The rule needs to name one home so the fixture isn't copied or moved around.
- Alternatives: none considered. Added after the Standards review pointed out that the rule left this case open.

### Weak spots

None.

## Stop 2: The moved files

- Anchor: `src/core/review/__test__/__snapshots__/build.test.ts.snap`

Each test moved with `git mv`, and its relative imports gained one `../`. Both fixture folders moved into the matching `__test__/fixtures/`, since only tests use them. The step that's easy to miss is the snapshots. Vitest reads and writes `__snapshots__/` beside the test file, so the first run after moving the tests wrote three fresh snapshot files and passed, while the committed ones sat orphaned in the old folder. The committed snapshots were moved into `src/core/review/__test__/__snapshots__/` instead, and a second run writes nothing and passes against them.

The walkthrough fixture is also read by three extension tests through a hard-coded repo-relative path. Those strings are updated in place rather than replaced by a shared constant: the duplication predates this PR, and the extension tests and the unit tests are compiled separately. The past walkthroughs in `docs/walkthroughs/` still name the old paths, since each records a merged PR.

### Decisions

#### D2.1: Fixtures move into __test__/fixtures/

- Anchors: `src/core/review/__test__/fixtures/sample-review.ts#sampleReview`, `src/core/walkthrough/__test__/fixtures/2-feat-team-artifacts.md`
- Tests: `src/core/review/__test__/build.test.ts`, `src/core/walkthrough/__test__/parse.test.ts`
- Why: only tests use them, and leaving them behind would keep test data mixed into source folders, which the move is meant to stop.
- Alternatives: leave the fixtures where they were.

#### D2.2: Committed snapshots move with their tests

- Anchors: `src/core/review/__test__/__snapshots__/build.test.ts.snap`, `src/core/review/__test__/__snapshots__/render-pr.test.ts.snap`, `src/core/review/__test__/__snapshots__/render-task.test.ts.snap`
- Tests: `src/core/review/__test__/build.test.ts`, `src/core/review/__test__/render-pr.test.ts`, `src/core/review/__test__/render-task.test.ts`
- Why: Vitest looks for snapshots beside the test. Without the move, the first run writes new snapshots from the current output and passes, so a regression would go unnoticed and the committed snapshots would be orphaned.
- Alternatives: let Vitest regenerate them (this loses the committed baseline).

#### D2.3: Fixture path strings updated in place, not shared

- Anchors: `test/extension/pr-review.test.ts`, `test/extension/review-files.test.ts`, `test/extension/session.test.ts`, `src/cli/__test__/check-walkthrough.test.ts`
- Tests: `test/extension/pr-review.test.ts`, `test/extension/review-files.test.ts`, `test/extension/session.test.ts`, `src/cli/__test__/check-walkthrough.test.ts`
- Why: the four copies of the path predate this PR, and a shared constant would sit across two separate compiles: `tsconfig.test.json` includes only `test/`, and Vitest covers `src/`.
- Alternatives: a shared constant (raised by the Standards review; rejected, see Why).

### Weak spots

#### W2.1: Past walkthroughs name pre-move paths

- Anchors: `docs/walkthroughs/5-fix-safe-webview-rendering.md`
- Detail: walkthroughs 1 to 5 cite the old test and fixture paths. They were left alone because each records a merged PR and its anchors resolve against that PR's history. One consequence: the first manual test in walkthrough 5 tells the reader to open `src/core/walkthrough/fixtures/2-feat-team-artifacts.md`, which no longer exists.
