# 44: Shell: Rückfragen beim Beenden, Neuladen und Schließen des Fensters

**What to build:** Die Dialoge beim Beenden der App und beim Neuladen nennen offene Shells eigens („2 Terminals werden geschlossen“), weil diese anders als Sessions nicht weiterlaufen; ein Fenster, das sonst ohne Rückfrage schließt, fragt bei offenen Shells.

**Type:** task

**Blocked by:** 42, 48, 49

**Status:** needs-triage

Plan: [Shell](../specs/shell.md), Entscheidungen 3, 9, 18.

## Entwurf

- Beenden: `src/main/quit/`, `src/main/app/quit-flow.ts`, Texte in `src/shared/i18n/*/dialogs.ts` (`quit.stillRunning`, `stillRunningDetail`).
- Neuladen: Text „Die Sessions laufen weiter. „Neu laden“ zeigt sie wieder.“ in `dialogs.ts`.
- Umgebung wechseln: `openEnvironment` in `src/main/environment/open-environment.ts` schließt das Ausgangsfenster (`registry.closePage`), außer mit `keepOrigin` (Umschalter der Titelzeile). Nur der erste Fall fragt.

## Abnahmekriterien

- [ ] Beenden mit Shells, in denen ein Programm läuft (Ticket 49): Der Dialog nennt ihre Zahl und dass sie geschlossen werden, auch wenn keine Session mehr arbeitet. Sonst bleibt der Dialog wie heute.
- [ ] Neuladen fragt nicht nach Shells; sie überstehen es (Ticket 48).
- [ ] Schließen des Fensters und ein Wechsel der Umgebung, der das Fenster schließt, fragen bei Shells, in denen ein Programm läuft; der Umschalter der Titelzeile fragt nicht, die Shells bleiben.
- [ ] Ablehnen lässt Fenster und Shells unverändert.
- [ ] Tests für die Texte mit 0, 1 und 2 Shells; Texte auf Deutsch und Englisch.
- [ ] `npm run check` und `npm run quality:change` grün.

## Comments

- 2026-12-09, angelegt aus dem Grilling zur Shell.
