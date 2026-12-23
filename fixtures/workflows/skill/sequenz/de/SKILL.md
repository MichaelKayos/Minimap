---
name: "aenderung-pruefen"
description: "Prüft eine Änderung: Plan, Review und Feinschliff. Verwenden, wenn der Nutzer den Workflow „Änderung prüfen“ starten will."
metadata:
  minimap-workflow: "wf-sequenz"
  minimap-version: "3"
  minimap-fingerprint: "87bb3e34acf9872a"
---

# Änderung prüfen

Dieser Skill beschreibt den Workflow „Änderung prüfen“ in der veröffentlichten Fassung `3`. Halte dich an `AGENTS.md`.

> Prüft eine Änderung: Plan, Review und Feinschliff.

## Eingaben

Frag den Nutzer vor dem ersten Schritt nach diesen Angaben, sofern sie noch fehlen:

- `start.ticket` (Pfad einer Datei, Pflicht)
- `start.tiefe` (Zahl)

## Schritte

Arbeite die Schritte der Reihe nach ab. Jeder Schritt sagt, wie es weitergeht. In Anweisungen steht `{{…}}` für eine Eingabe (`start.…`) oder ein Ergebnis eines früheren Schritts.

### 1. Plan schreiben

Anweisung:

> Lies das Ticket {{start.ticket}} und schreib einen Plan.

Nutze den Skill `tdd` (`.agents/skills/tdd/SKILL.md`).

Lies `docs/architecture.md`.

Ergebnis:

- `plan.plan` (Text)

Weiter mit Schritt 2.

### 2. Review

Rolle: `reviewer`.

Grenzen: nur lesen, nichts ändern; in einem eigenen Git-Worktree arbeiten; höchstens 20000 Tokens.

Anweisung:

> Prüfe den Plan.

Eingaben dieses Schritts:

- `plan` aus `plan.plan`

Weiter mit Schritt 3.

### 3. Anweisung

Rolle: `schreiber`.

Anweisung:

> Glätte den Text.

Danach ist der Ablauf fertig.

## Grenzen

- Dateien ändern
- in einem eigenen Git-Worktree arbeiten
- höchstens 100000 Tokens
- Kosten höchstens 5

## Fertig, wenn

- [ ] Schritt 1: der Nutzer hat das Ergebnis bestätigt
- [ ] Schritt 2: das Ergebnis liegt vor
- [ ] Schritt 3: der Nutzer hat das Ergebnis bestätigt

## Wenn es scheitert

- Scheitert ein Schritt ohne eigene Regel, halte an und frag den Nutzer, statt weiterzumachen.
