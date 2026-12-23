---
name: "feature-bauen"
description: "Führt den Workflow „Feature bauen“ aus. Verwenden, wenn der Nutzer den Workflow „Feature bauen“ starten will."
metadata:
  minimap-workflow: "wf-teilablauf"
  minimap-version: "3"
  minimap-fingerprint: "4067f9112eb1feb3"
---

# Feature bauen

Dieser Skill beschreibt den Workflow „Feature bauen“ in der veröffentlichten Fassung `3`. Halte dich an `AGENTS.md`.

## Schritte

Arbeite die Schritte der Reihe nach ab. Jeder Schritt sagt, wie es weitergeht.

### 1. Umsetzen

Dieser Teilablauf umfasst die Schritte 2 bis 3.

Ist er fertig: Weiter mit Schritt 4.

### 2. Code schreiben

Anweisung:

> Schreib den Code.

Weiter mit Schritt 3.

### 3. Test schreiben

Anweisung:

> Schreib den Test.

Damit ist der Teilablauf aus Schritt 1 fertig.

### 4. Doku aktualisieren

Nutze den Skill `doku-aktualisieren` (`.agents/skills/doku-aktualisieren/SKILL.md`).

Weiter mit Schritt 5.

### 5. Release

Nutze den Skill `wf-unbekannt` (`.agents/skills/wf-unbekannt/SKILL.md`).

Danach ist der Ablauf fertig.

## Fertig, wenn

- [ ] Schritt 2: der Nutzer hat das Ergebnis bestätigt
- [ ] Schritt 3: der Nutzer hat das Ergebnis bestätigt
- [ ] Schritt 4: das Ergebnis liegt vor
- [ ] Schritt 5: das Ergebnis liegt vor

## Wenn es scheitert

- Scheitert ein Schritt ohne eigene Regel, halte an und frag den Nutzer, statt weiterzumachen.
