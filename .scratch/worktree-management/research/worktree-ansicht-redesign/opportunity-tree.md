---
id: worktree-ansicht-redesign-tree
type: opportunity-tree
title: "Opportunity tree: Redesign der Worktree-Ansicht"
status: draft
iteration: ITER-01
outcome: "Im Worktree ist ohne Suchen erkennbar, wo er auf seinem Weg steht, was seit der Abzweigung passiert ist und welcher Schritt ansteht"
tags: []
---

# Opportunity tree: Redesign der Worktree-Ansicht

## Outcome

In der Ansicht eines Worktrees und in seiner Reiterzeile ist ohne Suchen erkennbar, in welchem Zustand er steht, was seit der Abzweigung passiert ist und welcher Schritt als Nächstes ansteht oder warum er gesperrt ist; der Hauptordner hat eine eigene Gestalt. Beobachtbar im Clickdummy-Test: Teilnehmer nennen je Zustand Stand und nächsten Schritt richtig und schnell (EXP-01) [hypothesis] (E-002).

## Tree

- O-01 „Ich sehe nicht, ob ein Worktree fertig, schon zurückgeführt oder noch aktiv ist“ [signal] (E-021, E-022, E-023, E-024, E-025) — frequency: recurring (5 unabhängige Herkünfte in 3 Kanälen: GitHub-Issues, Blog, HN)
  - Candidate: Grundsätzliches Redesign von Ansicht und Reiter, die Ansicht als eigene Seite mit neuer IA (proposed by the item)
    - [EXP-04](experiments/EXP-04.md) Spike Terminal-Slots (A-15)
  - Candidate: (a) Rangfolge neu ordnen: Block „Stand und nächster Schritt“ unter dem Namen mit Faktenwörtern, Prüfinhalte vor dem Raster, Werkzeuge eine Ebene tiefer, innerhalb der bestehenden Ansicht — Vorbild GitHub-Übersicht (E-061), Befund am Bestand (E-102, E-107)
    - [EXP-01](experiments/EXP-01.md) Aufgabentest am Clickdummy je Zustand (A-02, A-13, A-18)
    - [EXP-02](experiments/EXP-02.md) Kontextinterviews und Präferenz (A-01, A-06, A-09, A-22)
  - Candidate: (c) Reiter als Index, Ansicht als Detail, dieselben Felder in derselben Reihenfolge — Vorbild worktrunk (E-058)
    - [EXP-01](experiments/EXP-01.md) Aufgabentest am Clickdummy (A-02)
  - Baseline (comparator): heutige Ansicht — cost: das Urteil verlangt vier Stellen (Zustandswort, Faktenzeile, Listen unter dem Raster, Raster) zu verbinden; „offene Änderungen“ verdeckt „n Commits voraus“; zwei Wörter für denselben Abstand (E-117, E-118, E-107, E-106); Zeitkosten [unknown]
- O-02 „Ich weiß nicht, was als Nächstes zu tun ist oder warum es gesperrt ist“ [observation] (E-002, E-035, E-036) — frequency: occasional (2 Herkünfte, beide intern: PO und interner UX-Review)
  - Candidate: Grundsätzliches Redesign von Ansicht und Reiter (proposed by the item)
  - Candidate: (a) Rangfolge neu ordnen, genau ein hervorgehobener Schritt je Zustand oder sein Sperrwort, aus einer reinen Funktion über vorhandene Daten — Bestand `headerActions`, `heldLabels`, `mergeNext` (E-088, E-108)
    - [EXP-01](experiments/EXP-01.md) Aufgabentest am Clickdummy (A-02, A-13)
    - [EXP-03](experiments/EXP-03.md) Rückfrage und Abstandswort unter hervorgehobenem Schritt (A-20, A-21)
  - Baseline (comparator): heutige Ansicht — cost: hervorgehoben nur „Zusammenführen …“ bei erledigtem Ticket, übrige Schritte hinter Explorer und Terminal, teils ohne Sperrwort (E-102, E-108, E-119); Befunde des UX-Reviews einzeln nachgebessert (E-035)
- O-03 „Der Hauptordner ist mein Ziel und Testort, sieht aber aus wie ein halber Worktree“ [signal] (E-031, E-016, E-032, E-065, E-058) — frequency: recurring (mehrere Herkünfte in Doku, HN und Blogs)
  - Candidate: Grundsätzliches Redesign von Ansicht und Reiter (proposed by the item)
  - Candidate: (b) Hauptordner als eigenes Objekt: Branch, ob er die Basis ist, offene Änderungen, Sessions dort; keine Lebenszyklus-Knöpfe, keine Worktree-Liste — Vorbild GitHub Desktop „Main worktree“, worktrunk `^` (E-065, E-058)
    - [EXP-01](experiments/EXP-01.md) Aufgabentest am Clickdummy, Zustand Hauptordner (A-02)
  - Baseline (comparator): dieselbe Ansicht mit Lücken (E-005, E-112) — cost: [unknown]
- O-04 „Mehrere Worktrees warten gleichzeitig auf mich“ [hypothesis] (E-013, E-039) — frequency: isolated (eine Nutzerherkunft, dazu die geplante Autopilot-Spec)
  - Candidate: Grundsätzliches Redesign von Ansicht und Reiter (proposed by the item)
  - Candidate: (c) Reiterzeile mit Zustandswort und Schritt, Wort „in Prüfung“ aus dem Workflow-Store — Vorbild Conductor-Gruppen (E-050, E-051)
    - [EXP-01](experiments/EXP-01.md) Aufgabentest am Clickdummy, Zustand „Ticket in Prüfung“ (A-18)
  - Candidate: (d) Sessions als kompakte Zeilen mit Statuswort statt Kachelraster in der Ansicht — kein Vorbild (E-045, E-055)
    - [EXP-01](experiments/EXP-01.md) Variante mit Zeilen gegen Variante mit Raster (A-13)
    - [EXP-04](experiments/EXP-04.md) Spike Terminal-Slots (A-15)
  - Baseline (comparator): Reiter mit höchstens zwei Sessions je Worktree und „Zusammengeführt (n)“ (E-104, E-010) — cost: [unknown]

## Comparison

| Candidate | Opportunities served | Against the baseline | Riskiest assumption | Prior art | Effort (size, basis) |
|---|---|---|---|---|---|
| Grundsätzliches Redesign, eigene Seite (proposed by the item) | O-01, O-02, O-03, O-04 | wie (a) bis (d), dazu Lösen vom Raster | A-15 | (E-045, E-055) | xl — Basis Tickets 09 und 16 (E-097, E-099), plus Umbau der Terminal-Slots (E-094) |
| (a) Rangfolge mit Stand-und-Schritt-Block | O-01, O-02 | verbindet die vier Stellen in einem Block, Schritt sichtbar (E-117, E-108) | A-02 | (E-061) | unknown — Teil von l für das Ganze (E-097) |
| (b) Hauptordner eigen | O-03 | eigene Gestalt statt Lücken (E-112) | A-11 | (E-065, E-058) | unknown |
| (c) Reiter = Index, Ansicht = Detail | O-01, O-04 | eine Ordnung statt zwei (E-103, E-104) | A-04 | (E-058) | unknown |
| (d) Sessions als Zeilen | O-04 | weniger Fläche für das Raster (E-102) | A-13 | kein Vorbild (E-045) | unknown, mit Spike (E-094) |

- Leading candidate: (a) zusammen mit (b) und (c) innerhalb der bestehenden Ansicht, ohne eigene Seite; (d) erst nach EXP-01 und EXP-04 [recommendation] (E-093, E-094).

## Graph

```mermaid
graph TD
  OUT["Outcome: Stand, Geschehenes und nächster Schritt ohne Suchen"]
  OUT --> O01["O-01 fertig, zurückgeführt oder aktiv?"]
  OUT --> O02["O-02 nächster Schritt, Sperrgrund"]
  OUT --> O03["O-03 Hauptordner als Ziel"]
  OUT --> O04["O-04 mehrere warten"]
  O01 --> E["Redesign, eigene Seite (proposed by the item)"]
  O01 --> A["(a) Rangfolge mit Stand-und-Schritt-Block"]
  O01 --> C["(c) Reiter = Index"]
  O02 --> A
  O03 --> B["(b) Hauptordner eigen"]
  O04 --> C
  O04 --> D["(d) Sessions als Zeilen"]
  O01 -.-> B0["baseline: heutige Ansicht"]
  A --> X1["EXP-01"]
  A --> X2["EXP-02"]
  A --> X3["EXP-03"]
  D --> X4["EXP-04"]
  E --> X4
```
