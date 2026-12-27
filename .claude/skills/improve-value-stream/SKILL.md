---
name: improve-value-stream
description: Improves how work flows - reads metrics, retros, gate logs and incidents across several pieces of work, finds the one constraint that costs most, and proposes a small, checkable change to a workflow, skill, script or document; also consolidates knowledge. Use regularly (for example monthly), after several retros, or when the same friction returns ("Ablauf über mehrere PRs verbessern", "Engpass finden", "Skills verbessern", "Wissen konsolidieren").
---

# Improve the value stream

`pr-retro` looks at one pull request. This skill looks across several and changes one thing at a time.

## Contract

| | |
|---|---|
| Trigger | A regular date, three new retros, or a gate that fails repeatedly |
| Preconditions | At least one finished piece of work |
| Required input | Period or list of plans |
| Optional input | A suspected bottleneck |
| Tools | `npm run metriken`, `npm run wertstrom:spur`, retros in `docs/retros/`, run reports exported from Minimap |
| Allowed | Create tickets; change documents and skills after the user agreed. Not: loosen a gate or right on your own, rate people |
| Output | Constraint with evidence, one to three experiments with expected effect |
| Artifacts | Tickets with `needs-triage`; changed skills, workflow drafts, `docs/wertstrom/` |
| Quality | Each experiment names the number or observation that would show it works, and its date |
| Stop | The data is too thin: say which signal to collect first |
| On failure | Metrics contradict the retros: report both; do not average |
| Verification | A changed skill is tried on one real or recorded case in a fresh context |
| Next | `intake-work` for each accepted experiment |

## 1. See the flow

Lead and cycle time, waiting against working, rework (returned tickets, gates repeated), escaped defects, cost. Definitions and sources: `docs/wertstrom/metriken.md`. Metrics without a source stay "nicht messbar".

Done when: you can name where work waits longest and where it comes back most often.

## 2. Find the constraint

One place, with at least two independent signals. Then ask for the cause: missing decision, unclear input, slow check, wrong profile, tool gap.

Done when: the cause explains both signals.

## 3. Propose the smallest change

First remove or merge a step, then clarify an input, then automate, last add something. A new check replaces an old one or states what it costs.

Done when: each proposal names file, expected effect, how it is measured and how it is undone.

## 4. Consolidate knowledge

Rules that live in several places move to one with links; outdated statements go; a term used twice differently goes to `GLOSSARY.md`. Look at the last experiment too: did it work? If not, undo it.

Done when: the last experiment has a verdict and nothing new is written twice.
