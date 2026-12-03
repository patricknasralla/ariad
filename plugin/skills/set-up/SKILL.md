---
name: set-up
description: Set up a new repo for the Ariad workflow. Ask a few quick questions, generate a tailored AGENTS.md and a CLAUDE.md that imports it, then commit them as the initial commit.
disable-model-invocation: true
---

Set up a new repo for the Ariad workflow: generate its `AGENTS.md` and `CLAUDE.md`, and make the initial commit.

Be quick. Unlike `/grill`, suggest an answer to every question. Finding facts is still your job, so never ask for anything you can look up.

## 1. Check the repo is new

This skill is for new repos. If the repo already has commits, an `AGENTS.md`, a `CLAUDE.md` or a `.claude/settings.json`, **stop** and discuss it with the developer. Don't merge into, modify or overwrite anything until you've agreed what to do.

## 2. Detect the facts

Look at the repo, without changing anything, for:

- **Language**: from manifests such as `Cargo.toml`, `package.json` with `tsconfig.json`, or `pyproject.toml`.
- **Project type**: library or application, for example from `src/lib.rs` or package metadata.
- **Tools**: from lockfiles, manifests and CI config.
- **Default branch**: if this is already a git repo and its branch isn't `main`, use its name in place of `main` throughout `AGENTS.md`.
- **Project description**: one line, from the README or manifest.
- **Commit skill**: whether you can invoke `/caveman-commit` in this session.

Detected tools and commands take priority over the defaults in the language files.

## 3. Ask the questions

Use `AskUserQuestion`, in at most two rounds. Put the default first and mark it as recommended. Skip any question whose answer you detected.

**Round 1**

1. **Language**: Rust, TypeScript or Python, or any other language through "Other".
2. **Project type**: application or library.
3. **Testing**: non-obvious behaviour only (default), all behaviour, or none yet.

**Round 2**

1. **Tools**: offer the combinations in the language file. Skip this if the language file has none, or if the tools were detected.
2. **Commit style**: `/caveman-commit` (default if you can invoke it, otherwise don't offer it), Conventional Commits (otherwise the default), or plain imperative.
3. **AI attribution** in commits and PRs: none (default), or keep it.
4. **Ask first** (multi-select, recommending all): adding a dependency, changing a schema, changing a public API, editing CI.

## 4. Draft the files

Fill in `template.md` from this skill's directory to make `AGENTS.md`, using the answers and the matching file in `languages/`. For any other language, draft the language rules and commands yourself from that language's idioms, in the same format.

Also draft `CLAUDE.md` containing only the line `@AGENTS.md`, so Claude Code reads the same rules as harnesses that read `AGENTS.md` natively.

- **Project description**: if you didn't detect one, ask for it in one line.
- **Commands**: list only the ones that apply. If the testing answer is "none yet", leave out the test commands.
- **Attribution**: if the answer is "none", also draft `.claude/settings.json`:

  ```json
  {
    "attribution": {
      "commit": "",
      "pr": ""
    }
  }
  ```

Don't scaffold the project or install any tools. This skill only creates these files.

## 5. Preview

Show the developer the full text of each file, and point out anything you drafted yourself rather than took from the language file. This is also where they add any other rules.

Apply their edits and wait for their approval. Don't write anything before they approve.

## 6. Write and commit

1. If this isn't a git repo, run `git init -b main`.
2. Write the files.
3. If the repo has any other files or changes, discuss them with the developer, as they probably belong in this commit too. Wait for them to decide what goes in.
4. Stage the agreed files, by name.
5. Commit them as the initial commit, in the chosen commit style. Add AI attribution only if the developer chose to keep it.

Don't push. End by giving the commit and telling the developer that the next step is `/grill`.
