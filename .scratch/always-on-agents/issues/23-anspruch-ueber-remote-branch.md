---
stage: verify
---

# 23: Anspruch über den Remote-Branch

**What to build:** Ein Ticket, dessen Branch `minimap/<feature>/<nn-slug>` auf dem Remote liegt, ohne lokalen Worktree und nicht gemergt, gilt als *auf anderem Rechner* und wird nicht abgeholt.

**Type:** task

**Blocked by:** 22

**Status:** ready-for-agent

Plan: [specs/rechneruebergreifend.md](../specs/rechneruebergreifend.md), Q94, Q98, Q108, Q114; ADR 0029.

## Abnahmekriterien

- [x] Remote-Branches des Autopilots werden nach dem Holen aus `refs/remotes/` gelesen und Tickets zugeordnet; fremd nur ohne lokalen Worktree und nicht in den ausgecheckten Branch gemergt; „gemergt“ nach der Prüfung aus ADR 0016, auch nach Squash-Merge.
  - Prüfung: review · Unit-Tests der Regel, Integrationstest mit zwei Klonen · manual
- [x] Die Warteschlange führt solche Tickets als *auf anderem Rechner* mit Branch; nie *hängengeblieben*, nie abholbar, kein „Erneut starten“.
  - Prüfung: standard · Unit-Tests · manual
- [x] Der PR-Link kommt, wenn GitHub verbunden ist, aus der vorhandenen GitHub-Anbindung; ohne sie nur der Branch.
  - Prüfung: standard · Unit-Test mit und ohne Anbindung · manual
- [x] Ein Remote-Branch, dessen letzter Commit älter als 7 Tage ist, beansprucht nicht mehr: Das Ticket gilt auf jedem Rechner als *hängengeblieben* (Q114); aufgeräumt wird durch Löschen des Remote-Branches.
  - Prüfung: standard · Unit-Test mit falscher Uhr · manual
- [x] Die Board-Karte des Tickets zeigt das Wort *auf anderem Rechner*.
  - Prüfung: standard · Komponententest · studio

## Comments

2026-12-19: Übergabe an den Autopilot.

2026-12-21: Gebaut in Welle 2 (f91c4f8cc), gemeinsame Prüfung in [PR 296](https://github.com/MichaelKayos/Minimap/pull/296).

Erste Integrationsläufe: [Schnellprüfung](https://github.com/MichaelKayos/Minimap/actions/runs/50772290630/job/156677706049) meldete „Unused type exports: SyncResult“, [Typprüfung](https://github.com/MichaelKayos/Minimap/actions/runs/50773286897/job/156681020074) „cleanup.test.ts(13,3): error TS2532: Object is possibly undefined“. Beides korrigiert. Windows-E2E abgebrochen nach Zeitüberschreitungen. Der Einzeltest mcp-endpunkt-endet-mit-der-app scheitert auch auf der unveränderten Basis d41ea2072 mit „Test timeout of 45000ms exceeded“.

2026-12-21: check:fast unter Windows meldete „remote-claims.test.ts: Test timed out in 5000ms“. Der Test mit zwei echten Klonen hat nun wie sync.test.ts 60 s und bestand in 11,7 s. Weiterer Fehler „extension-trust.test.ts: EPERM: operation not permitted, symlink“ auf d41ea2072 einzeln reproduziert.

2026-12-21: [CI grün für 5c0e1b0f6](https://github.com/MichaelKayos/Minimap/actions/runs/50779960722). Alle drei Linux-E2E-Teile, Unit-Tests, Build, ESLint, Coverage und fallow bestanden. Lokal bestanden quality:change gegen d41ea2072 und beide E2E-Fälle „Tickets ohne Klick starten lassen“. Die letzte inkrementelle Schnellprüfung ist grün. Im breiten Windows-Lauf scheiterte ein Symlink an EPERM (auch auf der Basis). Der Zeitablauf in start-ticket-revision.test.ts („Test timed out in 5000ms“) trat im Einzellauf nicht mehr auf, alle zehn Tests bestanden.
