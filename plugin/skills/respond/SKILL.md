---
name: respond
description: Run by /implement (auto), or by the developer after an Ariad review. Respond to review comments by implementing, questioning or pushing back, as on a real PR.
---

Respond to review comments, in this context, as the author of a real PR would.

## Mode

The argument sets the mode:

- **`auto`**: automatic mode, started only by `/implement` after `/review`. It handles the agent comments without involving the developer.
- **No argument**: manual mode, run by the developer after reviewing in Ariad, whatever files exist.

## Read the comments

`<branch>` is `git branch --show-current`. If the branch is `main`, `.agent-temp/<branch>/` doesn't exist, or it has no `spec.md`, warn the developer and ask how to proceed. Don't guess or fall back silently.

`<task-id>` is the current task's `<NN>-<slug>`, or the name the developer gave `/implement`, from this conversation. In manual mode, if it's unclear, ask.

**Auto mode** reads only the agent reviews:

- `.agent-temp/review/standards.md`: the Standards review.
- `.agent-temp/review/spec.md`: the Spec review.

If neither exists, say so in one line and stop.

**Manual mode** reads:

- `.agent-temp/<branch>/reviews/<task-id>.md`: the developer's comments from Ariad. Its preamble explains its own format; rely on that.
- `.agent-temp/review/standards.md` and `.agent-temp/review/spec.md`, if they exist because the developer ran `/review` by hand.

Use whichever exist. If none exist, stop and tell the developer. Don't take comments from chat instead.

## Decide on each comment

In manual mode, make one of three decisions for each comment:

- **Implement**: the comment is right and the fix is clear. Just do it.
- **Ask**: you can't act without a decision or more information from the developer.
- **Push back**: you think the comment is wrong. Say why, with evidence from the code or spec, and leave the code unchanged until the developer has replied.

In auto mode, never ask: there are only two outcomes, implement or push back. A comment you would have asked about becomes a push-back, with the code unchanged and the open question logged as a weak spot.

Treat the sources differently:

- **The developer's comments outrank the agents'.** Where they conflict, follow the developer and mention the conflict. You can still push back on a developer comment, but don't quietly ignore or reinterpret one.
- **Agent comments are hypotheses.** Check each against the code before acting on it, and push back on those that don't hold up. Where both agents raise the same thing, handle it once.

Earlier edits shift line numbers, so find the code a comment refers to from its quoted lines and context, not its line number alone.

## Update the decision log

If this task has a decision log at `.agent-temp/<branch>/logs/<task-id>.md`, write into it each outcome that passes its inclusion test: would a reviewer looking at this code ask why it's like this? That includes push-backs where the code stays as it is but the reason is one a reviewer would want. Edit existing entries where an outcome changes them, so the log reflects the current code.

- **A logged push-back on an agent comment names its source**: record it as a decision whose `Alternatives` names the review that raised it, e.g. `Alternatives: Result type (raised by Standards review; rejected, see Why)`.
- **In auto mode, a comment you would have asked about** goes in as a weak spot holding the open question.

## Finish the round

Run the checks `AGENTS.md` and `CLAUDE.md` (both if present) specify for the changes you made. **Do not commit**: that happens in `/finish-up`.

### Auto mode

Run one round only, and don't re-run `/review`. Once every comment is handled, delete `.agent-temp/review/standards.md` and `.agent-temp/review/spec.md`: the log holds the outcomes.

End with one short line of counts, e.g. "Auto-respond: 4 fixed, 2 pushed back." Don't list the comments: push-backs reach the developer through the walkthrough. Don't touch any walkthrough, since `/implement` writes it next.

### Manual mode

End with a list covering every comment, by source and number, and what you did. Put the things waiting on the developer last: your questions and push-backs. Keep working through their replies until each comment is resolved.

Then, if `.agent-temp/<branch>/walkthroughs/<task-id>.md` exists, patch it in place to match the code and the updated log:

- Keep decision and weak spot IDs stable, so untouched sections stay byte-identical. Give new entries the next free number in their stop.
- Follow `../walkthrough/format.md`, relative to this skill's base directory.
- Run its verifier loop, with the inputs, check 4, sources to update and third-pass handling that `../walkthrough/SKILL.md` gives in its Verify step. A source/code mismatch pauses for the developer, as there.
- Once it's approved, tell the developer the walkthrough is patched and verified.

Don't delete the Ariad review files; `/finish-up` does that after the commit. Never edit the branch spec, the tasks or other walkthroughs: that's `/finish-up`'s job.

If your changes are substantial, suggest another pass in Ariad.
