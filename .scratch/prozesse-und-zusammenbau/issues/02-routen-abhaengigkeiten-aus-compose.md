---
stage: verify
---

# 02: Abhängigkeiten der Routen aus `compose.ts` herausziehen

**What to build:** `handleRequests` mit dem Objekt `RouteDependencies` wandert aus `src/main/app/compose.ts` in eine eigene Datei unter `src/main/app/`, sodass `compose.ts` wieder Luft unter der Grenze von 400 Codezeilen hat.

**Type:** task

**Status:** needs-triage

## Befund

- `src/main/app/compose.ts` hat 398 Codezeilen (ESLint `max-lines`, Grenze 400). Jede neue Funktion stößt an die Grenze; `src/main/app/autopilot-parts.ts:5`, `src/main/app/unattended-start-parts.ts:3` und `src/main/app/worktree-parts.ts:5` existieren nur, „damit `compose.ts` nicht wächst“; aus PR #49 kommen `extension-host-parts.ts:4`, `scheme-parts.ts:3-4` und `event-sources.ts:5` mit demselben Grund dazu.
- `src/main/app/compose.ts:316-392`: `handleRequests` baut ein Objekt mit rund 65 Feldern (dazu `...hostProcess.routes` und `...studio`), ruft `routeAll` und danach `hostProcess.start()`. Das ist fast nur Weiterreichen und rund ein Siebtel der Datei.

## Abnahmekriterien

- [x] Die Abhängigkeiten der Routen entstehen in einer eigenen Datei unter `src/main/app/`; `compose.ts` ruft sie mit einer Zeile auf.
  - Prüfung: standard · `compose.ts` hat mindestens 60 Codezeilen weniger als vorher · manual
  - Beleg: befehl · `compose.ts` 32 statt 399 Codezeilen, Routen in `request-routes.ts` · 2ab513aa3
- [x] Die Reihenfolge des Starts bleibt gleich: Routen erst nach „bereit“, vor Menü und erstem Fenster.
  - Prüfung: standard · `tests/unit/main/app/compose.test.ts` und `compose-routen.test.ts` unverändert grün · manual
  - Beleg: test · `compose.test.ts` und `compose-routen.test.ts` gegen `main` unverändert; CI-Lauf 51629476979 („CI grün“) · 2ab513aa3
- [x] Keine neue Ausnahme in `eslint-suppressions.json`, kein neuer Befund in `npm run quality:change`.
  - Prüfung: standard · beide Läufe ohne neuen Befund · manual
  - Beleg: befehl · `git diff origin/main -- eslint-suppressions.json` leer; `npm run quality:change` vor den letzten Merges ohne neuen sicheren Befund, fallow auf diesem Stand: CI-Lauf 51629476979 („CI grün“) · 2ab513aa3
- [x] `docs/architecture.md` (Zeile zu `src/main/app/`) nennt die neue Datei.
  - Prüfung: standard · Text stimmt mit dem Code überein · manual
  - Beleg: manuell · `docs/architecture.md` nennt `request-routes.ts` und die Phasen, mit dem Code abgeglichen · 2ab513aa3

## Comments

- 2026-12-18: PR #49 ist gemergt (94b02eb4a), Ticket kann beginnen. Befund auf den gemergten Stand nachgeführt: `compose.ts` hat 398 Codezeilen, `handleRequests` startet jetzt auch den Erweiterungs-Host.
- 2026-12-24: Gebaut in Pull Request 344, zusammen mit 03: Die Phasen dort und die Routen hier trennen dieselben Zeilen, ein eigener Zwischenstand hätte `compose.ts` zweimal umgebaut.
  - `routeRequests` in `src/main/app/request-routes.ts` baut `RouteDependencies` aus den Phasen, meldet die Routen an und startet den Erweiterungs-Host.
  - `compose.ts` hat 32 statt 399 Codezeilen, `request-routes.ts` 128. Neue Teile kommen in ihre Phase, nicht in `compose.ts`.
- 2026-12-24: In die Prüfspalte. Stand 2ab513aa3, CI-Lauf https://github.com/MichaelKayos/Minimap/actions/runs/51629476979 grün; auch die Plattform-Tests unter macOS und Windows. Auf Wunsch des Nutzers über die CI geprüft: `check:push` und die E2E liefen lokal nicht.
