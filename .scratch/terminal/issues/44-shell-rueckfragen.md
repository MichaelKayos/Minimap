---
stage: verify
---

# 44: Shell: Rückfragen beim Beenden, Neuladen und Schließen des Fensters

**What to build:** Die Dialoge beim Beenden der App und beim Neuladen nennen offene Shells eigens („2 Terminals werden geschlossen“), weil diese anders als Sessions nicht weiterlaufen; ein Fenster, das sonst ohne Rückfrage schließt, fragt bei offenen Shells.

**Type:** task

**Blocked by:** 42, 48, 49

**Status:** ready-for-agent

Plan: [Shell](../specs/shell.md), Entscheidungen 3, 9, 18.

## Entwurf

- Beenden: `src/main/quit/`, `src/main/app/quit-flow.ts`, Texte in `src/shared/i18n/*/dialogs.ts` (`quit.stillRunning`, `stillRunningDetail`).
- Neuladen: Text „Die Sessions laufen weiter. „Neu laden“ zeigt sie wieder.“ in `dialogs.ts`.
- Umgebung wechseln: `openEnvironment` in `src/main/environment/open-environment.ts` schließt das Ausgangsfenster (`registry.closePage`), außer mit `keepOrigin` (Umschalter der Titelzeile). Nur der erste Fall fragt.

## Abnahmekriterien

- [x] Beenden mit Shells, in denen ein Programm läuft (Ticket 49): Der Dialog nennt ihre Zahl und dass sie geschlossen werden, auch wenn keine Session mehr arbeitet. Sonst bleibt der Dialog wie heute.
- [x] Neuladen fragt nicht nach Shells; sie überstehen es (Ticket 48).
- [x] Schließen des Fensters und ein Wechsel der Umgebung, der das Fenster schließt, fragen bei Shells, in denen ein Programm läuft; der Umschalter der Titelzeile fragt nicht, die Shells bleiben.
- [x] Ablehnen lässt Fenster und Shells unverändert.
- [x] Tests für die Texte mit 0, 1 und 2 Shells; Texte auf Deutsch und Englisch.
- [x] `npm run check` und `npm run quality:change` grün.

## Comments

- 2026-12-09, angelegt aus dem Grilling zur Shell.
- 2026-12-10, Triage: Gebaut auf `f82c67d2` (42, 25, 45–47, 48, 49, 56 integriert; 56 hieß damals 50). Neuladen fragt heute gar nicht (Menü `reload` ohne Rückfrage, `askToLeave` antwortet für eine ladende Seite sofort); das Kriterium wird nur durch Tests gesichert, der Text „Die Sessions laufen weiter. …“ gehört zum Absturz-Dialog und bleibt. Die Programme werden erst beim Fragen gelesen, je Shell höchstens 1,5 s; was bis dahin nicht feststeht, zählt als laufend (Ticket 49). Titel nennen nur die Zahl, keine Namen der Programme (Entscheidung 20: es steht im Titel, ohne weiteren Satz). Ohne laufende Session bekommt die Rückfrage beim Beenden nur „Beenden“ und „Abbrechen“, ohne den Erklärsatz über Sessions; mit Sessions bleibt der Dialog wie heute, der Titel bekommt „2 Terminals werden geschlossen.“ angehängt. Sobald Shells genannt werden, liegt der Fokus auf „Abbrechen“ (wie bei „Session beenden“): Enter schließt keine laufenden Programme. Ohne Shells bleibt der Dialog Zeichen für Zeichen wie heute. Die Rückfrage beim Schließen des Fensters kommt nach der Frage nach ungespeicherten Änderungen, nutzt dieselbe Oberfläche wie die beim Beenden (Texte aus dem Hauptprozess) und holt das Fenster nach vorn; ohne bereite Oberfläche fragt das System. Ein Wechsel der Umgebung schließt das Fenster über denselben Weg (`registry.closePage` → `close`), fragt also dieselbe Frage; lehnt man ab, bleiben beide Fenster offen.
- 2026-12-10, Integration mit terminal/43 in `feature/terminal-shell`: Die Knöpfe nennen wie „Terminal schließen“ der Kachel (43) ihr Ziel: „Fenster schließen“ / „Close window“ und „Minimap beenden“ / „Quit Minimap“ statt „Schließen“ und „Beenden“. Der E2E-Fall heißt jetzt `27-shell-rueckfragen.e2e.mjs` (26 trägt terminal/43).
- 2026-12-10, Entscheidung des Nutzers, Politur der Shell: Ein Wechsel der Umgebung, der das Fenster schließt, fragt jetzt zuerst und öffnet dann („Erst fragen, dann öffnen“, Plan Entscheidung 18). `openEnvironment` fragt nach dem Prüfen des Ordners und vor `show` (`mayCloseShells` aus dem Zusammenbau); „Abbrechen“ lässt alles, wie es war, ohne zweites Fenster. Danach schließt `registry.closePage(…, { shellsAsked: true })` das alte Fenster ohne zweite Frage nach den Shells. Nur die Frage nach den Shells ist nach vorn gerückt: Die Frage nach ungespeicherten Änderungen (`askToLeave`) kommt weiter beim Schließen, also nach dem Öffnen; lehnt man sie ab, bleiben beide Fenster offen. Keine Frage, wenn das eigene Fenster die Umgebung schon zeigt; ein zweiter Klick, solange die Frage aussteht, tut nichts. Der Umschalter der Titelzeile fragt weiter nie. Der frühere Satz „lehnt man ab, bleiben beide Fenster offen“ (Triage oben) gilt damit nur noch für die Frage nach ungespeicherten Änderungen. Unit-Tests in `open-environment.test.ts` und `windows.test.ts`, E2E `27-shell-rueckfragen` (Abbrechen öffnet nichts; „Fenster schließen“ öffnet und fragt nicht zweimal).
- 2026-12-10, Übergabe in die Prüfspalte (`feature/terminal-shell`, nach dem Merge mit `origin/feature/new-areas-codebase-quality-session-templates` bis 31e2ce0b): `npm run check` grün (574 Testdateien, 6616 Tests bestanden, 29 übersprungen; Lint 0 Fehler; Budget und fallow ohne Befund, Deckel 34 von 39). `npm run quality:change -- --base origin/feature/new-areas-codebase-quality-session-templates` ohne neuen sperrenden Befund (drei geerbte Befunde wurden schlechter, nur Warnung: `tests/pty/programs.ts` `printed`, `SessionPicker.vue` `<template>`, `SessionTree.vue` `startsOf`). E2E fake: 165 Fälle bestanden, 0 übersprungen (`npm run build:e2e`, `node tests/e2e/run.mjs --stage=fake`; im ersten vollen Lauf scheiterte einmal `06-rueckfragen` „erklärt jede Berechtigung …“ beim Warten auf das neue Fenster, allein 4 von 4 grün, im zweiten vollen Lauf grün). Manuelle Prüfungen: `terminal/57`; Bau des Addons im CI: `terminal/58`.
  Alle Kriterien erfüllt.
- 2026-12-10, nach dem Merge bis f800dc9a (Prozessbaum bei `force`/`shutdown` je `tree`, terminal/54 eingearbeitet): `npm run check` grün (585 Testdateien, 6724 Tests bestanden, 29 übersprungen; Deckel 33 von 37 und 27 von 27), `quality:change` ohne neuen sperrenden Befund, E2E fake 167 bestanden, 0 übersprungen; `test:pty` im Docker (Linux): Konformität 51 von 51.
