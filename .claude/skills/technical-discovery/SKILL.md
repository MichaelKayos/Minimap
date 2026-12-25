---
name: technical-discovery
description: Finds out how a change can be built in this codebase before tickets are cut - affected layers and contracts, options with trade-offs, feasibility probes for risky assumptions, quality and migration risks, and an ADR for what is hard to undo. Use for a spike, a proof of concept, an architecture change or an unclear implementation ("technisch klären", "Machbarkeit", "Spike", "Architektur entwerfen", "ADR").
---

# Technical discovery

The result is a decision, not code. Code written here is a probe and is thrown away.

## Contract

| | |
|---|---|
| Trigger | Requirements without a sound way to build them, a spike, or a doubt about feasibility |
| Preconditions | Requirements or one precise technical question |
| Required input | Path of the plan, or the question |
| Optional input | Clickdummy, dossier, time box |
| Tools | Code search, `docs/architecture.md`, `docs/howto/`, read-only subagents; `mattpocock-skills:research` when installed |
| Allowed | Edit Entwurf and Entscheidungen of the plan, add an ADR; probes only in the scratch directory or a throwaway worktree. Not: `src/` on the work's branch |
| Output | Chosen option with reasons, affected contracts, risks with a check each, newly used capabilities with their trial run, build order |
| Artifacts | The plan, for a bare question `## Answer` of a `research` ticket; `docs/adr/NNNN-<slug>.md` for a hard-to-undo decision |
| Quality | At least one serious alternative, including "change nothing"; claims about the code cite file:line |
| Stop | The time box ends: report what is known and what is still open |
| On failure | A probe refutes the plan: that is a result; go back to `define-requirements` with it |
| Verification | `review-quality-attributes <plan> plan` in a fresh context; G5 by the user |
| Next | `slice-tickets` |

## 1. Survey

Read `docs/architecture.md` first. Which layers, ports, contracts, stored formats and tests does the change touch, and which recipe in `docs/howto/` fits? Look at open pull requests that change the same files.

Done when: you have the list of touched files and contracts, and any collision is named.

## 2. Options

Two or three, each with fit to the existing pattern, cost, reversibility, effect on quality requirements and what it rules out. Prefer the recipe that exists.

Done when: you can say in one sentence why the others lose.

## 3. Probe the riskiest assumption

Only what reading cannot settle. State the question and the expected observation before you run it. Keep the numbers and the command, delete the code.

**Newly used capabilities.** List in the plan's Entwurf, under `Neu genutzte Fähigkeiten`, every capability of the app the work builds on that nobody has used this way yet (a step type, a trigger, a permission level, a provider feature, a port in a new role). Tests and reading do not show that it carries. Each entry has one of two things:

- a **trial run** in the real app, the smallest one that uses the capability the way the work will (`live-check`, throwaway environment): what was run, the result, `trägt` or `trägt nicht`;
- the reason why none is needed, such as a run that already used it this way, with its evidence.

A capability that fails its trial run becomes a ticket for the gap (`bug` or `task`), and every ticket that needs the capability names it in **Blocked by:**. When tickets are not cut yet, the entry names the gap ticket, and `slice-tickets` sets the blockers from it. A trial run you cannot do yourself (login, cost, the user's sessions) stays `offen` and is named to the user.

Done when: each risky assumption is confirmed, refuted or listed as open with its consequence, and each newly used capability has a result, a reason or is named as `offen`.

## 4. Decide and record

Number the decisions in the plan with the requirements they concern. Write an ADR (style of `docs/adr/`, next free number across open branches) only when the decision is hard to undo, surprising and had a real alternative. Name migration and way back for stored data.

Done when: nobody building this has to take an architecture decision alone.

## 5. Technical debt

Debt this change meets is either in scope (with a reason), or a `needs-triage` ticket. A refactoring keeps behaviour: name the tests that prove it, and write missing ones first.

Done when: no "should be cleaned up later" remains without a ticket.
