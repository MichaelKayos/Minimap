# 68: „Knopf Schließen“ scheitert nachts unter macOS

**What to build:** Die Journey `jobs/16-minimap-einstellen/knopf-schliessen-beendet.e2e.mjs` scheitert in der nächtlichen E2E unter macOS mit „Der absichtlich abgestürzte Hauptprozess wurde nicht beendet.“

**Type:** bug

**Status:** ready-for-agent

## Was passiert

Die Journey `jobs/16-minimap-einstellen/knopf-schliessen-beendet.e2e.mjs` scheitert in der nächtlichen E2E unter macOS mit „Der absichtlich abgestürzte Hauptprozess wurde nicht beendet.“

Lauf 50000350955 vom 17. Dezember 2026, macOS, Teil 3/3: „Minimap einstellen › Knopf Schließen › mit „in den Tray“ verbirgt Schließen, mit „beenden“ beendet das letzte Fenster die App“ (21,4 s). 66 Fälle bestanden, einer gescheitert.

## Was passieren sollte

Die Journey besteht auf allen drei Systemen, ohne das System abzufragen (`e2e/no-platform-checks`).

## Abnahmekriterien

- [x] Die Ursache ist benannt (Journey, Treiber oder App) und unter `## Comments` beschrieben.
  - Prüfung: review · Diagnose-Artefakt des Laufs gelesen · manual
- [ ] Ein Test stellt den Fehler nach und besteht nach dem Fix.
  - Prüfung: standard · rot vor, grün nach dem Fix · manual
- [ ] Die nächtliche E2E unter macOS ist für diese Journey grün; in einem Flake-Lauf scheitert sie nicht.
  - Prüfung: standard · Nachtlauf und Flake-Lauf grün · manual

## Comments

- 2026-12-18: aus dem [Review der Testsuite](../../../docs/review/testsuite-review-2026-12-18.md). Die Datei hat noch keinen Eintrag in `tests/e2e/timings.json`, ist also neu.

- 2026-12-18, Ursache (Welle 1, PR #108): Journey, nicht App. Unter macOS beendet das Schließen des letzten Fensters die App nicht (`quitsWhenAllClosed = !hidesOnClose && platform !== 'darwin'` in `src/main/app/window-lifecycle.ts`, gewollt nach ADR 0025: die App bleibt im Dock). Die Journey erwartete das Ende der App. Neu: `restartAfterLastWindowClosed()` in `tests/e2e/support/system.mjs` (wartet unter macOS auf 0 Fenster, startet dann neu); Journey „… mit „beenden“ schließt das letzte Fenster wie ohne Tray“, `job.md` angepasst. Die Journey selbst ist der Test, der vorher nachts unter macOS rot war.
  - Offen: Kriterien 2 und 3 belegt erst ein macOS-Lauf (Nacht oder Label `alle-systeme`). Produktfrage für den Nutzer: Soll „beenden“ unter macOS die App wirklich beenden statt im Dock zu bleiben?
- 2026-12-18, abgehakt: Kriterien 1 von 3. CI grün: Lauf 50280265155 auf 28b79e4b6 (Linux-Prüfungen und Linux-E2E im Entwurf). Die übrigen bleiben offen (siehe oben).
- 2026-12-18, Nutzer: Unter macOS bleibt die App nach dem letzten Fenster im Dock, auch mit „beenden“ (ADR 0025 gilt, die angepasste Journey stimmt). Kriterien 2 und 3 belegt die volle E2E, sobald PR #108 bereit ist.
- 2026-12-18, Nutzer: Kein Lauf mit `alle-systeme` für PR #108; Kriterien 2 und 3 belegt der Nachtlauf unter macOS nach dem Merge.
