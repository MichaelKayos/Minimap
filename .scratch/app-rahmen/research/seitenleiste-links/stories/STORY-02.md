---
id: STORY-02
type: story-proposal
title: Wege durch die Seitenleiste lokal zählen, alt gegen neu
status: proposal
priority: should
size: unknown
opportunities:
  - O-02
evidence:
  - E-209
  - E-215
  - E-206
  - E-151
iteration: ITER-01
requires_po_review: true
relation: splits
depends_on:
  - STORY-01
tags: []
---

> Proposal — requires product-owner review. Not an approved requirement.

# STORY-02: Wege durch die Seitenleiste lokal zählen, alt gegen neu

## User story

Als Produktverantwortlicher möchte ich die minimale Zahl von Klicks und Tasten je Referenzaufgabe für die heutige Leiste und die Varianten im Klick-Dummy zählen lassen, damit ich die Wirkung ohne Telemetrie messen und mit den Nutzertests vergleichen kann. [recommendation] (E-209, E-206)

## Context

Dient O-02. Instrumentierung nach scoping §1: Für die Erfolgsgröße „Schritte je Referenzaufgabe“ gibt es keine Schwelle; sie ist eine offene Entscheidung des Produktverantwortlichen vor jedem Bau, und dieses Skript misst die heutige Basis (F-115, F-130). Minimap sendet keine Nutzungsdaten (F-139); die Form für Messungen auf Verlangen gibt es unter `tests/e2e/messen/` (F-140) [fact] (E-206, E-209). Liefert Rangfolge (1) für EXP-07 [hypothesis] (A-24, tested by EXP-07).

## Acceptance criteria

1. Given die acht Referenzaufgaben aus EXP-03, when das Skript auf Verlangen läuft, then gibt es je Aufgabe und Leiste die minimale Zahl von Klicks und Tasten als JSON aus, wie die vorhandenen Messungen unter `tests/e2e/messen/`.
2. Given die gebaute App am heutigen Stand, when das Skript dieselben Aufgaben misst, then liegt die Basis der heutigen Leiste vor, bevor ein Umbau beginnt.
3. Given ein normaler Lauf von `npm run check`, when er die Tests ausführt, then läuft das Messskript nicht mit.

## Non-functional criteria

- Given das Messskript, when es läuft, then verlässt keine Messung den Rechner; from F-139 (E-206, E-207).

## Priority

should — ohne Zählung bleibt EXP-07 ohne Rangfolge (1); die Nutzertests laufen trotzdem.

## Size

unknown — vergleichbar sind die Messungen unter `tests/e2e/messen/` (E-209), deren Commit-Größe nicht gezählt wurde.

## Dependencies

- STORY-01 (Klick-Dummy mit denselben Aufgaben)

## Evidence

- (E-209) vorhandene Messungen auf Verlangen
- (E-215) Strukturkennzahlen und Leitplanken
- (E-206) keine Telemetrie
- (E-151) heutige Wege der Seitenleiste

## Linked opportunities

- O-02 „Ich muss mir merken, welcher Ort in welchem Reiter steht“ in [opportunity-tree.md](../opportunity-tree.md)

## Relation

Relation to chat:2026-12-13-seitenleiste-links: splits — die Messung der heutigen Basis ist ein eigener Teil neben dem Klick-Dummy (STORY-01).
