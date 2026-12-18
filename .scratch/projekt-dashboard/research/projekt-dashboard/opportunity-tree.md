---
id: projekt-dashboard-tree
type: opportunity-tree
title: "Opportunity tree: Projekt-Dashboard als Startseite"
status: draft
iteration: ITER-01
outcome: Beim Öffnen eines Ordners oder der App weiß der Nutzer in Sekunden, wo er gebraucht wird und was sich seit seinem letzten Blick geändert hat, und kommt mit einem Schritt dorthin.
tags: []
---

# Opportunity tree: Projekt-Dashboard als Startseite

## Outcome

Beim Öffnen eines Ordners oder der App weiß der Nutzer in Sekunden, wo er gebraucht wird und was sich seit seinem letzten Blick geändert hat, und kommt mit einem Schritt dorthin. Beobachtet über die Zeit bis zur ersten gezielten Aktion und die Trefferquote auf drei Rückkehrfragen im Aufgabentest (F-062) [hypothesis]

## Tree

- O-01 Tickets, die in der Prüfspalte auf mich warten, finde ich nur über jedes Board einzeln [observation] (E-149, E-117) — frequency: unknown (Beobachtung im Code, keine Nutzerstimme)
  - Candidate: Dashboard als erste Ansicht im Ordner mit Block „Zur Prüfung“ (proposed by the item, vom Nutzer entschieden, E-206)
    - [EXP-01](experiments/EXP-01.md) prototype-test (A-01, A-02)
    - [EXP-02](experiments/EXP-02.md) prototype-test (A-03, A-06)
    - [EXP-07](experiments/EXP-07.md) spike (A-11)
  - Candidate: schmale Rückkehrleiste über dem Raster mit verlinkten Zählern nach dem Muster der Inbox, darunter „Zur Prüfung“ [inference] (E-150, E-185)
    - [EXP-01](experiments/EXP-01.md) prototype-test (A-01, A-02)
  - Candidate: Zahl „Zur Prüfung“ an „Features“ in der Seitenleiste neben der vorhandenen braucht-dich-Zahl [inference] (E-003, E-117)
  - Baseline (comparator): je Feature ins Board — cost: 1 + n Schritte bei n Features (E-149)
- O-02 Nach einer Pause will ich wissen, was die Agenten fertiggestellt oder geändert haben, bevor ich prüfe [signal] (E-020, E-022, E-023, E-024) — frequency: recurring (vier Ursprünge in Blogs und einem Technologie-Radar; Übertrag auf Nutzer mit Übersicht ungeprüft, E-207)
  - Candidate: Dashboard als erste Ansicht mit Block „Seit deinem Besuch“ (Sessions, Worktrees, Ticketspalten, nach ADR auch Commits und Dateien) (proposed by the item)
    - [EXP-01](experiments/EXP-01.md) prototype-test (A-01, A-02)
    - [EXP-05](experiments/EXP-05.md) spike (A-09)
    - [EXP-06](experiments/EXP-06.md) spike (A-04, A-10)
  - Candidate: Rückkehrleiste über dem Raster, nur nach Abwesenheit sichtbar [inference] (E-150, E-061)
    - [EXP-05](experiments/EXP-05.md) spike (A-09)
  - Candidate: Gesehen-Zustand an Sessions und Kacheln (ungesehen seit dem letzten Blick, „alle gesehen“, zuletzt geändert) im Raster — Nachfrage (E-212, E-213, E-214)
    - [EXP-01](experiments/EXP-01.md) prototype-test (A-15)
    - [EXP-05](experiments/EXP-05.md) spike (A-09)
  - Candidate: KI-Zusammenfassung wie Slack Recaps oder Linear Pulse — prior art (E-055, E-056); verworfen wegen F-054 (Transkripte, Q129)
  - Baseline (comparator): Raster, Statusleiste, Worktrees-Reiter und Boards einzeln durchgehen; „was ist seit gestern passiert“ ist nicht beantwortbar — cost: [unknown] in Zeit, belegt nur als fehlende Antwort (E-151, E-154)
- O-03 Ich übersehe, dass eine Session auf mich wartet [signal] (E-010, E-011, E-012, E-017) — frequency: recurring (sechs Ursprünge in drei Kanälen, alle ohne gemeinsame Übersicht)
  - Candidate: Dashboard-Block „braucht dich“ mit Sprung in die Session (proposed by the item)
    - [EXP-02](experiments/EXP-02.md) prototype-test (A-03, A-06)
  - Candidate: vorhandenes Raster mit Statuszählern und Sortierung, Seitenleisten-Zahl, Cmd/Ctrl+Shift+A [observation] (E-148, E-149)
    - [EXP-03](experiments/EXP-03.md) data-analysis (A-05)
  - Candidate: Claude Code agent view außerhalb Minimaps — prior art (E-018, E-029)
  - Baseline (comparator): Raster als erste Ansicht wie heute — cost: wartende Sessions in 0 Schritten sichtbar, solange der Ordner offen und vorn ist (E-148); Kosten in anderen Ordnern [unknown]
- O-04 Ich betreibe Agenten in mehreren Ordnern und will sehen, wo etwas auf mich wartet [signal] (E-010, E-012, E-019, E-022) — frequency: occasional (vier Stimmen, ein Gegenbeleg E-014; außerhalb des Betriebskontexts von PRODUCT.md, E-209)
  - Candidate: Startseite mit je Ordner braucht dich, läuft und „Zur Prüfung“ (proposed by the item)
    - [EXP-03](experiments/EXP-03.md) data-analysis (A-05)
    - [EXP-04](experiments/EXP-04.md) spike (A-07)
  - Candidate: Startseite wie heute (braucht dich je Ordner) plus Dock-Badge [observation] (E-002, E-102)
  - Baseline (comparator): heutige Startseite mit „N Ordner brauchen dich“ — cost: [unknown]; Tickets fehlen (E-002)

## Comparison

| Candidate | Opportunities served | Against the baseline | Riskiest assumption | Prior art | Effort (size, basis) |
|---|---|---|---|---|---|
| Dashboard als erste Ansicht (Item, Nutzerentscheidung) | O-01, O-02, O-03 | O-01: 1 + n Schritte auf 1 (E-149); O-02: macht „seit gestern“ beantwortbar (E-151) | A-02 (Wert), A-03 und A-11 (erste Ansicht) | GitHub Dashboard, Warp Home (E-047, E-073) | Seite s bis m, erste Ansicht unknown bis EXP-07 (E-139, E-140) |
| Rückkehrleiste über dem Raster | O-01, O-02 | O-01: 1 + n auf 1; O-02 wie oben | A-02 | Inbox-Rückkehrübersicht, VS Code „Acknowledged“ (E-150, E-034) | s, Basis agent-inbox/05 (E-139) |
| Zahl „Zur Prüfung“ in der Seitenleiste | O-01 | O-01: 1 + n auf 1 + Board-Filter | A-02 | — | xs bis s [unknown] |
| Startseite mit Zahlen je Ordner (Item) | O-04 | Tickets je Ordner sichtbar | A-05, A-07 | Vercel, Claude Code agent view (E-054, E-029) | unknown bis EXP-04 |
| Gesehen-Zustand an Sessions im Raster | O-02 | macht „was habe ich noch nicht gesehen“ sichtbar, ohne neue Ansicht (E-213, E-221) | A-15, A-09 | VS Code „Acknowledged“, Amp-Punkte (E-034, E-038) | unknown |
| KI-Zusammenfassung | O-02 | — | verworfen (F-054) | Slack, Linear Pulse (E-055, E-056) | — |

- Leading candidate: Nach der Regel führt die Rückkehrleiste über dem Raster: Sie senkt dieselben belegten Kosten von O-01 wie das Dashboard und trägt weniger ungeprüfte Annahmen hoher Bedeutung (nur A-02, nicht A-03, A-06, A-11). Der Gesehen-Zustand im Raster führt nicht, weil die Kosten von O-02 in Minimap [unknown] sind und er O-01 nicht bedient. Das Dashboard als erste Ansicht ist die Entscheidung des Nutzers (E-206); es führt, wenn EXP-02 und EXP-07 bestehen, weil es dann dieselben Annahmen trägt und O-03 zusätzlich bedient.

## Graph

```mermaid
graph TD
  OUT["Outcome: in Sekunden wissen, wo gebraucht und was neu"]
  OUT --> O01["O-01 Tickets zur Prüfung finden"]
  OUT --> O02["O-02 Was ist seit meinem Besuch passiert"]
  OUT --> O03["O-03 Wartende Session nicht übersehen"]
  OUT --> O04["O-04 Mehrere Ordner im Blick"]
  O01 --> S01["Dashboard als erste Ansicht (Item)"]
  O01 --> S02["Rückkehrleiste über dem Raster"]
  O01 -.-> B01["Baseline: 1 + n Boards"]
  O02 --> S01
  O02 --> S02
  O02 --> S03["Gesehen-Zustand im Raster"]
  S03 --> X05
  O03 --> S01
  O03 -.-> B03["Baseline: Raster wie heute"]
  O04 --> S04["Startseite mit Zahlen je Ordner (Item)"]
  S01 --> X01["EXP-01, EXP-02, EXP-07"]
  S02 --> X05["EXP-05"]
  S04 --> X03["EXP-03, EXP-04"]
```
