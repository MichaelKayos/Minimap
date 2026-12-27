---
name: map-user-journey
description: Maps the journey a user takes through a change, places it in the app's information architecture and orders the slices as a story map, before any screen is drawn. Use before a clickdummy, when a flow crosses several views, or when navigation and naming are unclear ("User Journey", "Nutzerfluss", "Story Map", "wo gehört das hin", "Informationsarchitektur").
---

# Map the user journey

The journey is the brief for `ui-clickdummy`: it settles which steps exist, where they live and what they are called, so that the clickdummy only has to answer how they look and feel.

## Contract

| | |
|---|---|
| Trigger | Requirements with a user interface and no settled flow |
| Preconditions | Numbered requirements in the plan |
| Required input | Path of the plan |
| Optional input | Feedback, screenshots, an earlier prototype |
| Tools | File reading; `live-check` to walk today's flow in the app |
| Allowed | Edit the plan's section Entwurf and files under `.scratch/<area>/research/<plan>/`. Not: `src/`, `docs/user-flows.md` before the change ships |
| Output | Today's and the new journey, place in the navigation, story map with the first slice |
| Artifacts | Section Entwurf of the plan, or a linked file when it gets longer than a page |
| Quality | Every step names the user's intent and the requirement it serves; words come from `GLOSSARY.md` |
| Stop | Two placements stay equally good: bring both to the user with one recommendation |
| On failure | The app cannot be started: use `docs/user-flows.md` and the code, and mark the current flow "nicht live geprüft" |
| Verification | Walk each must-requirement through the journey; none is without a step |
| Next | `ui-clickdummy` |

## 1. Today's journey

Trigger, steps, places, waiting, dead ends, from `docs/user-flows.md` and the running app. Mark where the problem of the plan occurs.

Done when: the problem has a place in the flow.

## 2. The new journey

As few steps as possible. Per step: intent, view, what the app shows, requirement ID. Include start from nothing, interruption and return, failure and undo.

Done when: every must-requirement with a user interface appears.

## 3. Place it

Where it belongs in ribbon, sidebar, main area, dialog, menu and shortcuts; what it replaces. `PRODUCT.md` principles decide: what needs you comes first, calm, nothing doubled.

Done when: each new element has one place and one name in German and English.

## 4. Story map

Backbone of steps, slices underneath; slice one runs end to end and tests the hypothesis.

Done when: Entwurf links journey and map, and you have named the questions the clickdummy must answer.
