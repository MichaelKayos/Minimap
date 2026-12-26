---
stage: verify
---

# 36: Vom Stand eines Pull Requests zur Arbeit daran

**What to build:** Die Übersicht eines Pull Requests zeigt zuerst, was zu tun ist, und führt von dort in die Arbeit.

**Type:** task

**Blocked by:** None

**Status:** ready-for-agent

Plan: [Von der Idee zum Backlog](../specs/idee-bis-pr.md) · Entscheidungen 34

**Anforderungen:** A4

## Abnahmekriterien

- [x] Reihenfolge der Übersicht: Frage, fehlgeschlagene Prüfungen, Sessions, Tickets mit Fortschritt, gekürzte Beschreibung, Details.
  - Prüfung: standard · Komponententest · studio
- [x] Fehlgeschlagene Prüfungen stehen mit Namen in der Übersicht und unter „Prüfungen“ zuerst. Eine von dort begonnene Session hat einen Vorschlag für die Nachricht, der Geschriebenes nie ersetzt.
  - Prüfung: standard · Komponententest · studio
- [x] Solange eine Session die Antwort auf eine Frage des Autopiloten umsetzt, fragt die Ansicht nicht noch einmal.
  - Prüfung: standard · Komponententest · studio
- [x] Ein Antwortfeld steht nie ohne seine Frage da, weder am Pull Request noch am Entwurf einer Idee.
  - Prüfung: standard · Komponententest · studio

## Comments

- Gebaut in PR #372.
- Eine unabhängige Durchsicht fand acht Punkte; sieben sind mit Test behoben, der achte (ein Git-Aufruf, der nie endet) kann nicht eintreten, weil jeder nach einer Frist abbricht.
- Beleg: „Entwurf grün“ für `c12bd2d00` ([Lauf 51796341475](https://github.com/MichaelKayos/Minimap/actions/runs/51796341475)), mit den betroffenen Unit- und E2E-Tests. Ansichten bei 320 und 390 px im Browser mit Beispieldaten angesehen, nicht am iPhone. `quality:change` lief nicht; Komplexität und CRAP misst erst der volle Lauf.
