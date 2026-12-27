---
name: "paket-pruefen"
description: "Führt den Workflow „Paket prüfen“ aus. Verwenden, wenn der Nutzer den Workflow „Paket prüfen“ starten will."
metadata:
  minimap-workflow: "wf-parallel"
  minimap-version: "3"
  minimap-fingerprint: "034a40ffee2fbc3d"
---

# Paket prüfen

Dieser Skill beschreibt den Workflow „Paket prüfen“ in der veröffentlichten Fassung `3`. Halte dich an `AGENTS.md`.

## Schritte

Arbeite die Schritte der Reihe nach ab. Jeder Schritt sagt, wie es weitergeht.

### 1. Parallele Schritte

Die Schritte 2 und 3 sind unabhängig und dürfen parallel laufen, mit Subagenten, wenn dein Agent welche hat.

### 2. Lint

Anweisung:

> Führe den Lint aus.

Weiter mit Schritt 4, sobald alle parallelen Schritte davor fertig sind.

### 3. Tests

Anweisung:

> Arbeite die Testgruppen ab.

Teilaufgaben, in dieser Reihenfolge:

- 3.1 `unit`
- 3.2 `e2e` (nach 3.1)
- 3.3 `lint-regeln`

Teilaufgaben ohne offene Abhängigkeit dürfen parallel laufen. Höchstens 2 gleichzeitig.

Weiter mit Schritt 4, sobald alle parallelen Schritte davor fertig sind.

### 4. Bericht

Erst nach Schritt 2 und 3.

Anweisung:

> Fasse zusammen.

Danach ist der Ablauf fertig.

## Fertig, wenn

- [ ] Schritt 2: der Nutzer hat das Ergebnis bestätigt
- [ ] Schritt 3: der Nutzer hat das Ergebnis bestätigt
- [ ] Schritt 4: der Nutzer hat das Ergebnis bestätigt

## Wenn es scheitert

- Scheitert ein Schritt ohne eigene Regel, halte an und frag den Nutzer, statt weiterzumachen.
