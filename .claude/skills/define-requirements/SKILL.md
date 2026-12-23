---
name: define-requirements
description: Elicits and writes testable requirements into a plan - stakeholders, use-case slices, business rules, quality requirements (ISO/IEC 25010), acceptance examples and scope limits, each with a stable ID and a source; also handles changed requirements during implementation. Use when a framed problem has to become requirements, when requirements are vague or missing, or when they change ("Anforderungen erheben", "Use Cases", "Geschäftsregeln", "Anforderung hat sich geändert").
---

# Define requirements

Requirements say what must be true for whom, not how it is built. They live once, under `## Anforderungen` of the plan, with IDs that never change. Tickets refer to them.

## Contract

| | |
|---|---|
| Trigger | G1 and G2 are met, or a requirement changes at any later point |
| Preconditions | The plan has Problem, Ziel and Umfang, or a reason in `## Gates` why not |
| Required input | Path of the plan; for a change also what changed and who asked |
| Optional input | Dossier, journey, existing tickets, ADRs |
| Tools | File reading; the `mattpocock-skills:grilling` skill when installed, otherwise your own questions one at a time |
| Allowed | Edit Anforderungen, Umfang, Entscheidungen, Gates of the plan; `GLOSSARY.md` for a settled term. Not: code, closing tickets |
| Output | Requirements with ID, priority, source; whether a user interface is affected |
| Artifacts | The plan; affected tickets get a note under `## Comments` on a change |
| Quality | Each requirement is necessary, unambiguous, testable, free of solution, and traceable to problem, rule or decision |
| Stop | A stakeholder decision is missing: ask; do not write an assumption as a requirement |
| On failure | Requirements conflict: record the conflict with both sources and put one question to the user |
| Verification | `review-plan <plan> anforderungen` in a fresh context; G3 by the user |
| Next | `map-user-journey` with a user interface, otherwise `technical-discovery` |

## 1. Stakeholders and context

Who uses it, who is affected, who decides, which systems and rules set limits. For Minimap always check: the user's running sessions, foreign agent tools (ADR 0028, 0035), several providers, both languages, keyboard and three operating systems.

Done when: each stakeholder has an interest in one line, or is ruled out with a reason.

## 2. Use cases in slices

Per goal: main flow in a few steps, then the alternatives and failures that matter. Each slice is a path that is useful on its own; the first slice proves the hypothesis.

Done when: empty, wrong, interrupted, concurrent and missing-right cases are each covered or ruled out.

## 3. Write the requirements

`- **A<n>** · muss|soll|kann · <behaviour> · Quelle: <…>`. Business rules are requirements with their exact limits. For quality go through ISO/IEC 25010 (functional suitability, performance, compatibility, interaction capability, reliability, security, maintainability, flexibility, safety) and write only what this work changes, with a number or an observable limit. Add an example (given, when, then) where a sentence can be read in two ways.

Done when: every slice has its requirements and every requirement could fail a check.

## 4. When a requirement changes

Never edit silently. Strike the old one, add the new one with the next ID, and record who, when and why under Entscheidungen. Then run `npm run wertstrom:spur -- <plan>` to find the tickets that name the old ID and give each a note (stays, changes or stops) and the new ID in its `**Anforderungen:**` line. Work in progress stops only for affected tickets. Add a new `## Gates` row with the verdict `offen` for every gate the change reopens (usually G3, with a user interface G4, with a contract G5).

Done when: no open ticket names a struck requirement without a note, and the reopened gates are listed.

## 5. Hand over

Tell the user the count by priority, open conflicts, whether a user interface is affected, and the next skill.

Done when: nothing decided in this session lives only in the conversation.
