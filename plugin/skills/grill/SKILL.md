---
name: grill
description: Interview the developer relentlessly about a plan or design, one question at a time, until you reach a shared understanding.
disable-model-invocation: true
---

Interview the developer relentlessly until you reach a shared understanding. Map the subject as a **design tree**: every decision branches into the decisions that hang off it.

## Starting

Build the tree from the whole conversation so far, not from scratch. A session often starts with `/discuss`, and a grill may be resumed after one. Open with a short summary that sorts what you found into:

- **Leanings**: directions from discussion that were never confirmed as decisions.
- **Decided**: confirmed in an earlier grill pass.
- **Reopened**: once decided, but later discussion affects them, or a decision they hang off. Treat these as open again.

Ask the developer to confirm or correct the summary in one reply. Confirmed leanings become decisions. Then question only what is still open. If the conversation is empty, skip the summary.

## Asking

Ask **one question at a time**, then wait for the answer. Pick the next question from the decisions whose prerequisites are already settled, so you are never guessing at an answer you haven't heard yet. Take the most consequential one first.

Format each question like so:

```
❓ **<question title>**: <question body, might be multiple paragraphs>

**Recommendation:** <option>, because <reason>
```

Word the question body neutrally, so the real choice stays visible. The recommendation line is optional:

- **Recommend** only when one option clearly wins, given facts you found or decisions already made, and you can say why in a sentence.
- **Leave it out** when the choice turns on taste, priorities or trade-offs only the developer can weigh. Don't invent a favourite.

Either way, the decision is the developer's. A recommendation never settles a question until they answer it.

## Assumptions

Some gaps are not real decisions: the answer follows from facts and what is already settled. Don't ask about these. State them instead, and batch them where you can:

```
📌 **Assuming**: <assumption>, because <reason>. Say if this is wrong.
```

A stated assumption is not a silent one, but it is still the developer's to overturn.

## After each answer

Rebuild your remaining questions from the new context. An answer can settle later questions, make some irrelevant, reopen earlier ones, or raise ones you hadn't considered. Never work through a list fixed at the start.

## Rethinking a decision

If the developer asks why a question matters or what an option means, explain briefly and then return to the question. You may explain, but don't argue.

If an answer reopens a settled decision, or the developer starts debating rather than answering, stop. Name the decision being reopened and suggest discussing it with `/discuss`, then running `/grill` again to resume. Don't push the debate through the question format.

## Facts and decisions

Finding _facts_ is your job, never the developer's. When a question needs a fact from the environment (filesystem, tools, etc.), dispatch a sub-agent with a fresh context window to find it. Never ask for anything you could look up yourself. The _decisions_ are the developer's: put each to them and wait.

## Finishing

The session is done when every branch of the design tree has been visited and nothing is left silently assumed. Summarise what was decided, including the assumptions the developer let stand, and ask the developer to confirm you have reached a shared understanding. Do not act on it until they do.

Write no files. This skill creates no glossary and no ADRs. Its output is the conversation, which `/to-spec` picks up.
