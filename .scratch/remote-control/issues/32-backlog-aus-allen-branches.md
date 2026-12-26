---
stage: verify
---

# 32: Das Backlog aus den Datensätzen aller Branches

**What to build:** Pull Requests, deren Branch auf diesem Rechner nicht ausgecheckt ist, stehen mit Titel, Stufe, Blockern und Ticketfortschritt im Backlog, allein aus Git.

**Type:** task

**Blocked by:** None

**Status:** ready-for-agent

Plan: [Von der Idee zum Backlog](../specs/idee-bis-pr.md) · Entscheidungen 26, 27, 29

**Anforderungen:** A6

## Abnahmekriterien

- [x] Ein Pull Request, dessen Datensatz nur in einem lokalen oder geholten Branch liegt, steht ohne GitHub in der Liste, mit Titel, Stufe, Blockern und gebauten Tickets.
  - Prüfung: standard · Test mit echtem Git · studio
- [x] Datensätze, die ein Branch nur von main geerbt oder mitgeändert hat, gelten nicht als seine.
  - Prüfung: standard · Test mit echtem Git · studio
- [x] Ist die Arbeit in main angekommen und der Datensatz auch, steht der Pull Request nicht mehr unter den offenen, auch wenn sein Datensatz „open“ sagt.
  - Prüfung: standard · Test mit echtem Git · studio
- [x] Liegt er auch auf GitHub, steht er einmal da, mit Nummer und CI; Favoriten und Notizen bleiben.
  - Prüfung: standard · Unit-Test · studio
- [x] Lesen ändert nichts am Repository: keine Arbeitskopie, kein Branch, kein Index. Eine offene Ansicht am Rechner veraltet dadurch nicht.
  - Prüfung: critical · Test mit echtem Git · studio

## Comments

- Gebaut in PR #372.
- Beleg: „Entwurf grün“ für `7296677a7` ([Lauf 51766594171](https://github.com/MichaelKayos/Minimap/actions/runs/51766594171)), mit den betroffenen Unit- und E2E-Tests. `quality:change` lief nicht; Komplexität und CRAP misst erst der volle Lauf.
