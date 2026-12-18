---
stage: verify
---

# 14: Offene Punkte nach Ticket 10

**What to build:** Gescheiterte Starts außerhalb der Auswahl bleiben sichtbar; Board und „Session starten“ nutzen die Blocker-Regel des Hauptordners.

**Type:** task

**Blocked by:** 10

**Status:** ready-for-agent

Plan: [spec.md](../spec.md), Q57, Q58.

## Abnahmekriterien

- [x] Ein gescheiterter Start eines nicht ausgewählten Features steht unter „Hängengeblieben“ mit Grund und „Erneut starten“; der Fehlstart-Eintrag wird nicht vergessen; nach erneuter Auswahl kein stiller Neustart (Q57).
- [x] Board-Karten (blockiert, Fortschritt) und der Dialog „Session starten“ zählen einen Blocker nur mit seinem Stand im Hauptordner als erledigt (Q58).
- [x] Unit-Tests für beides.

## Comments

**2026-12-11, gebaut:** Commits `cac66c4e` (Q58), `f151c6ec` (Q57), `c781006e` (Tests). `npm run check` grün (670 Dateien, 8112 Tests, Coverage, Build, Budget, quality 27/27); `quality:change -- --base 3a6a769d` ohne neue Befunde (mit frischer Coverage); Fake-E2E 184 bestanden.
Hinweise: Schließen wird abgelehnt, solange ein Blocker nur im ungemergten Worktree erledigt ist (dreht worktree-management/12 um); ein gescheiterter Start, dessen Ticket außerhalb der Auswahl zusätzlich blockiert ist, bleibt gemerkt, steht aber nicht unter „Hängengeblieben“; der Anteil „geschlossen“ im Fortschrittsbalken zählt weiter den Stand des Tickets selbst im Worktree.
