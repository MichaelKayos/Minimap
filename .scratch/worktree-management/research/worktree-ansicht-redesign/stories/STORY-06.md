---
id: STORY-06
type: story-proposal
title: "Gesperrte Schritte, Reiterzeilen und Rückweg zugänglich machen"
status: proposal
priority: should
size: unknown
opportunities:
  - O-02
evidence:
  - E-119
  - E-125
  - E-102
  - E-103
iteration: ITER-01
requires_po_review: true
relation: splits
depends_on: []
tags: []
---

> Proposal — requires product-owner review. Not an approved requirement.

# STORY-06: Gesperrte Schritte, Reiterzeilen und Rückweg zugänglich machen

## User story

Als Entwickler, der mit Tastatur oder Screenreader arbeitet, möchte ich gesperrte Schritte mit ihrem Wort erreichen und Reiter und Rückweg als solche erkennen, damit ich den Stand ohne Maus verstehe. [inference] (E-125)

## Context

Gesperrte Knöpfe teils ohne Wort und nicht fokussierbar (F-032); Reiterzeilen ohne Rolle, Rückweg keine benannte Navigation, Live-Region für einen wechselnden Schritt (F-045). [observation] (E-119, E-102, E-103)

## Acceptance criteria

1. Given ein gesperrter Schritt, when ich mit Tab dorthin gehe, then erhält er den Fokus und sein Name nennt das Sperrwort.
2. Given die Reiterliste, when ein Screenreader sie liest, then haben die Zeilen eine passende Rolle.
3. Given der Rückweg über der Ansicht, when ein Screenreader die Landmarken listet, then erscheint er als benannte Navigation.

## Non-functional criteria

- Given WCAG 2.2 AA, when die Ansicht geprüft wird, then sind 4.1.2 und 4.1.3 erfüllt; from F-045 (E-125).

## Priority

should

## Size

unknown

## Dependencies

- None.

## Evidence

- (E-119) Button States
- (E-125) WCAG 4.1.3 Status Messages
- (E-102) Kopf der Ansicht
- (E-103) Eintrag im Reiter

## Linked opportunities

- O-02 in [opportunity-tree.md](../opportunity-tree.md)

## Relation

Relation to pasted-2026-12-14: splits — Teil des Redesigns.
