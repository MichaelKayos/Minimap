---
name: "entwurf-abstimmen"
description: "Führt den Workflow „Entwurf abstimmen“ aus. Verwenden, wenn der Nutzer den Workflow „Entwurf abstimmen“ starten will."
metadata:
  minimap-workflow: "wf-rueckfrage"
  minimap-version: "3"
  minimap-fingerprint: "c7a11fff98558889"
---

# Entwurf abstimmen

Dieser Skill beschreibt den Workflow „Entwurf abstimmen“ in der veröffentlichten Fassung `3`. Halte dich an `AGENTS.md`.

## Schritte

Arbeite die Schritte der Reihe nach ab. Jeder Schritt sagt, wie es weitergeht.

### 1. Entwurf schreiben

Anweisung:

> Schreib einen Entwurf.

Weiter mit Schritt 2.

### 2. Entwurf freigeben

Halte an und frage den Nutzer.

Frag nach diesen Angaben:

- `ask.hinweis` (Text)
- `ask.ok` (Ja oder Nein, Pflicht)

Mögliche Antworten:

- annehmen: Der Schritt ist erledigt.
- ablehnen: Brich den Ablauf ab.
- überarbeiten: Geh zurück zu dem Schritt, den der Nutzer nennt (Schritt 1).

Die Antwort entscheidet in Schritt 3, wie es weitergeht.

Weiter mit Schritt 3.

### 3. Freigegeben?

Entscheide:

- Wenn `ask.ok` gleich `true` ist: Weiter mit Schritt 4.
- Sonst: Geh zurück zu Schritt 1. Grenze setzen: Leg vorher fest, wie oft du zurückgehst. Ist die Grenze erreicht, halte an und frag den Nutzer.

### 4. Veröffentlichen

Anweisung:

> Veröffentliche den Entwurf.

Danach ist der Ablauf fertig.

## Fertig, wenn

- [ ] Schritt 1: der Nutzer hat das Ergebnis bestätigt
- [ ] Schritt 2: das Ergebnis liegt vor
- [ ] Schritt 4: der Nutzer hat das Ergebnis bestätigt

## Wenn es scheitert

- Scheitert ein Schritt ohne eigene Regel, halte an und frag den Nutzer, statt weiterzumachen.
