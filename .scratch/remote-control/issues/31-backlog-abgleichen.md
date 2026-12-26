---
stage: verify
---

# 31: Das Backlog vom Handy sofort mit GitHub abgleichen

**What to build:** Ein Knopf im Backlog holt den Stand von GitHub sofort, statt auf den Abgleich im Hintergrund zu warten.

**Type:** task

**Blocked by:** None

**Status:** ready-for-agent

Plan: [Von der Idee zum Backlog](../specs/idee-bis-pr.md) · Entscheidung 25

**Anforderungen:** A5

## Abnahmekriterien

- [x] „Abgleichen“ holt den Stand aller offenen Projekte sofort; danach stehen neue Pull Requests und das neue Alter da, oder der Grund, warum es nicht ging.
  - Prüfung: standard · Unit- und Komponententest · studio
- [x] Doppeltes Antippen und ein laufender Abgleich fragen GitHub nicht zweimal.
  - Prüfung: standard · Unit-Test · studio

## Comments

- Gebaut in PR #372.
- Das Kriterium „Ohne Repository auf GitHub fehlt der Knopf“ entfällt: Seit Entscheidung 28 (Ticket 33) steht der Knopf immer da und heißt „Abgleichen“.
- Beleg: „Entwurf grün“ für `7296677a7` ([Lauf 51766594171](https://github.com/MichaelKayos/Minimap/actions/runs/51766594171)), mit den betroffenen Unit- und E2E-Tests. `quality:change` lief nicht; Komplexität und CRAP misst erst der volle Lauf.
