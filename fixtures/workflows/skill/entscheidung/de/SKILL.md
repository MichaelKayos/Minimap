---
name: "fehler-einordnen"
description: "Führt den Workflow „Fehler einordnen“ aus. Verwenden, wenn der Nutzer den Workflow „Fehler einordnen“ starten will."
metadata:
  minimap-workflow: "wf-entscheidung"
  minimap-version: "3"
  minimap-fingerprint: "01e60e0067bffa52"
---

# Fehler einordnen

Dieser Skill beschreibt den Workflow „Fehler einordnen“ in der veröffentlichten Fassung `3`. Halte dich an `AGENTS.md`.

## Eingaben

Frag den Nutzer vor dem ersten Schritt nach diesen Angaben, sofern sie noch fehlen:

- `start.schwere` (Zahl, Pflicht)
- `start.art` (Text)

## Schritte

Arbeite die Schritte der Reihe nach ab. Jeder Schritt sagt, wie es weitergeht.

### 1. Entscheidung

Entscheide:

- Wenn `start.schwere` kleiner als `3` ist: Weiter mit Schritt 2.
- Wenn `start.art` gleich `"regression"` ist: Weiter mit Schritt 3.
- Sonst: Weiter mit Schritt 4.

### 2. Direkt beheben

Anweisung:

> Behebe den Fehler direkt.

Danach ist der Ablauf fertig.

### 3. Ticket schreiben

Anweisung:

> Schreib ein Ticket.

Danach ist der Ablauf fertig.

### 4. Nachfragen

Anweisung:

> Frag nach Details.

Danach ist der Ablauf fertig.

## Fertig, wenn

- [ ] Schritt 2, falls ausgeführt: der Nutzer hat das Ergebnis bestätigt
- [ ] Schritt 3, falls ausgeführt: der Nutzer hat das Ergebnis bestätigt
- [ ] Schritt 4, falls ausgeführt: der Nutzer hat das Ergebnis bestätigt

## Wenn es scheitert

- Scheitert ein Schritt ohne eigene Regel, halte an und frag den Nutzer, statt weiterzumachen.
