# Changelog

The extension and the `ariad` Claude Code plugin share a version. See [Releasing](CONTRIBUTING.md#releasing).

## 1.0.0 — 2026-12-05

First public release.

**Extension**

- Lists the current branch's task and PR walkthroughs, and steps through them page by page beside the code.
- Clickable symbol anchors and Mermaid diagram nodes, and a diff mode against the walkthrough's base.
- Review comments through VS Code's comment UI. Task mode emits them as a review file for `/respond`; PR mode copies a markdown review for GitHub.
- **Changed** and **New** markers on sections the agent has updated since your last review.

**Skills**

- Plan: `/discuss`, `/grill`, `/to-spec`, `/to-tasks`.
- Build: `/implement` (runs `/review`, `/respond auto` and `/walkthrough`), `/respond`, `/finish-up`.
- Ship: `/to-pr`.
- `/set-up` for new repos.
