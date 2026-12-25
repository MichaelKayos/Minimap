---
name: target-architecture
description: Establishes a project's target architecture with the user, draws it on several levels (surroundings, processes, layers, cross-cutting topics) and keeps the section "Zielarchitektur" in the project's architecture document current over time. Interviews the user where no target exists or sources contradict each other. Use when asked for the target architecture ("Zielarchitektur", "Soll-Architektur", "ARCHITECTURE.md aktualisieren"), when a decision changes a layer, process, port or cross-cutting rule, or when the section has fallen behind the code. Weak spots of today's code are `architecture-maps`.
---

# Target architecture

The **target** is what the user has decided the system should become. It lives in one place, the section **Zielarchitektur** of the architecture document; the drawing is made from it. Two kinds of statement stay apart:

- **Decided:** what should be. Only the user changes it, and each entry names its source: an ADR, or an answer with its date.
- **Observed:** how far the code is (`steht`, `im Bau`, `geplant`). You change it from evidence in the code at a named commit.

The document, the drawing and the chat are in the project's language (German in Minimap).

## 1. Find the document and the mode

The document is the first that exists of `docs/architecture.md`, `ARCHITECTURE.md`, `docs/ARCHITECTURE.md`; with none, create `ARCHITECTURE.md` in the root. File names match without case, so an existing file is extended and never doubled.

Run from the project root:

```bash
node <skill>/drift.mjs [<document>]
```

It names the document and its state: the commit the section was last checked against, what changed since then in decisions, boundaries and folders, and links in the section that lead nowhere.

| State | Mode |
| --- | --- |
| no section, and no source describes a target | **Establish**: step 2 with the full interview |
| no section, but ADRs, specs or plans describe parts of a target | **Consolidate**: step 2, interview only for gaps and contradictions |
| section exists, the user brings a wish or a decision | **Evolve**: step 3 |
| section exists, the code or the ADRs moved on | **Refresh**: step 4 |

Done when: you have told the user the document, the mode and the reason in one sentence.

## 2. Establish or consolidate

Read what the project says about itself: product description, glossary, every ADR title and the ADRs that touch structure, architecture specs and plans, open grilling tickets, the import rules its tools enforce. Later decisions replace earlier ones; note each replacement. Read the code only as far as the levels need.

Sort every statement into **decided** (with source), **contradicted** (both sources) and **missing**. Then interview the user along [interview.md](interview.md) for what is contradicted or missing. Start the interview from a draft whenever sources allow one: correcting a drawing is easier than answering in the abstract.

When the user is not there to answer, finish the draft and put each unanswered point under "Offen" with your recommendation. An open point is never drawn as decided.

Done when: every element of the section has a source or stands under "Offen".

## 3. Evolve

1. Say what the wish changes on which level, and what it breaks: rules, ADRs, tickets, running plans.
2. Offer two or three ways with a recommendation, measured by the drivers in the section. "Leave it as it is" is one of them when it is viable.
3. After the user has chosen, change the section and add a line to "Verlauf" with the reason. Write an ADR when the choice is hard to reverse, surprising without its context and had real alternatives. An ADR it replaces gets a note that points to the new one.
4. Name the gap between the new target and the code in "Weg dorthin", with its ticket or "kein Ticket".

Improve the target too, not only extend it: when a rule has been broken repeatedly for good reasons, or an element has no reader any more, propose to change or drop it.

Done when: section, ADRs and "Weg dorthin" say the same, and the user has confirmed the change.

## 4. Refresh

Go through every line `drift.mjs` prints: a new ADR changes something decided, a new folder or port belongs to an element or shows a missing one, a changed import rule must match the layers. Check each state in the code; a ticket's checkbox is no evidence. Code that contradicts the target goes to the user as a question: change the code or change the target?

Done when: each printed line is handled, and the marker carries the checked commit.

## 5. Write and draw

Write the section after [section-format.md](section-format.md), as part of the document. Everything else in the document describes the present code: correct a sentence there only when it contradicts what you have just verified.

Then draw the page with the shapes and checks of the skill [architecture-maps](../architecture-maps/SKILL.md) (steps 3 and 4): one picture per level, the same names as in the section, the state on each box as a word, planned parts dashed. Update the existing artifact when the user has one for this target; its link belongs in your answer, since only the user can open it.

Done when: `drift.mjs` reports no dead link, both screenshots have been looked at, and picture and section show the same elements.

## 6. Hand over

Answer with the link, what changed in the target, and the open decisions with your recommendation, most consequential first. Offer the next open decision as the next question. Commit only when asked; a pull request goes through the project's own skill for it (`start-pr` in Minimap).
