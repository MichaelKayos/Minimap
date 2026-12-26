---
stage: verify
---

# 37: Ein Projekt, dieselben Wörter, ein Weg zurück

**What to build:** Projektwahl, Überschriften und „Zurück“ verhalten sich auf allen Reitern gleich.

**Type:** task

**Blocked by:** None

**Status:** ready-for-agent

Plan: [Von der Idee zum Backlog](../specs/idee-bis-pr.md) · Entscheidungen 35, 36

**Anforderungen:** A4

## Abnahmekriterien

- [x] Das gewählte Projekt gilt für Sessions und Backlog und ist in „Neue Session“ vorgewählt.
  - Prüfung: standard · Komponententest · studio
- [x] „Zurück“ führt aus jedem Reiter erst zum Chat.
  - Prüfung: standard · Komponententest · studio
- [x] Filter und Abgleich stehen im Backlog in einer Zeile; ein Projekt steht darunter nur, wenn sein Abgleich hakt.
  - Prüfung: standard · Komponententest und Bilder bei 320 und 390 px · studio
- [x] Antwortet der Rechner nicht und gibt es keinen früheren Stand, steht „Nicht geladen“ da.
  - Prüfung: standard · Komponententest · studio

## Comments

- Gebaut in PR #372.
- Eine unabhängige Durchsicht fand acht Punkte; sieben sind mit Test behoben, der achte (ein Git-Aufruf, der nie endet) kann nicht eintreten, weil jeder nach einer Frist abbricht.
- Beleg: „Entwurf grün“ für `c12bd2d00` ([Lauf 51796341475](https://github.com/MichaelKayos/Minimap/actions/runs/51796341475)), mit den betroffenen Unit- und E2E-Tests. Ansichten bei 320 und 390 px im Browser mit Beispieldaten angesehen, nicht am iPhone. `quality:change` lief nicht; Komplexität und CRAP misst erst der volle Lauf.
