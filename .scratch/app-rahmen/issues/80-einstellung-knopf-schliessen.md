---
stage: verify
---
# 80: Einstellung „Knopf Schließen“

**What to build:** Eine Einstellung „Knopf Schließen: in den Tray / beenden“ auf der Seite Einstellungen, Vorgabe „in den Tray“; mit „beenden“ gilt das Verhalten von vor 79.

**Type:** task

**Blocked by:** 79

**Status:** ready-for-agent

Plan: [ADR 0025](../../../docs/adr/0025-schliessen-legt-das-fenster-in-den-tray.md).

## Abnahmekriterien

- [x] Eintrag in `SETTINGS` (Rezept `docs/howto/gespeicherte-einstellung.md`), ungültig fällt auf „in den Tray“ zurück.
- [x] Die Änderung gilt sofort, ohne Neustart; Texte de und en.
- [x] E2E: mit „beenden“ beendet das letzte Fenster die App wie heute.

## Comments

2026-12-16: Gebaut in Welle 3, Prüfung am Ende (Commit c2b2e2d20, Schreiber sonnet). check:fast gegen origin/main auf diesem Stand grün (12080 bestanden). Einstellung `closeButton` (`tray`|`quit`, Vorgabe `tray`) in „Allgemein“; `closeBehavior.hidesOnClose` = Tray vorhanden und `closeButton === 'tray'`, bei jedem Schließen gelesen. E2E `tests/e2e/fake/73-schliessen-beenden.e2e.mjs` geschrieben, läuft am Ende (wartet über `restartApp({ afterCrash: true })` auf das Prozessende, die Wartemeldung spricht von Absturz).

2026-12-16 (Orchestrator, Abschluss): Prüfungen auf dem integrierten Stand: lokal `quality:change -- --base origin/main` ohne Befund, `check:fast -- origin/main` grün (12147 bestanden); die CI (`checks.yml`) trägt der Orchestrator nach. E2E lokal (Linux): Kern 39 bestanden; Specs des Laufs (72, 73, 05b, 25–28) 26 bestanden. Reviews (Spec, Integration, Standards): kein P0, P1 und P2 behoben. Review-Fixes: keine für dieses Ticket. Von Hand bleibt nichts (E2E 73 grün).

2026-12-16 (Orchestrator, CI): `checks.yml` auf `feature/pr85-bau` (Lauf 49864779830): Schnellprüfung, ESLint, Unit-Tests mit Coverage, Build mit Budget, fallow mit Coverage und Node 26 grün; Plattform Windows grün im zweiten Versuch (erst zwei Fälle in `App.test.ts` wackelig, unverändert, zuvor grün), samt Rauchtest des Pakets; Plattform macOS bekam keinen Runner (nach 15 min ohne Schritt abgebrochen) und ist offen.

2026-12-17 (Orchestrator, nach Merge von main): `checks.yml` auf f036b65d1 (Lauf 49932637159) ganz grün, auch Plattform macOS und Windows; `read-model.test.ts` der Inbox scheiterte einmal, unverändert vom Lauf, im Wiederholungslauf grün. E2E Linux läuft im PR.
