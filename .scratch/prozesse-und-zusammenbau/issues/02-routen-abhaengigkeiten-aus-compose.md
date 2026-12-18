# 02: Abhängigkeiten der Routen aus `compose.ts` herausziehen

**What to build:** `handleRequests` mit dem Objekt `RouteDependencies` wandert aus `src/main/app/compose.ts` in eine eigene Datei unter `src/main/app/`, sodass `compose.ts` wieder Luft unter der Grenze von 400 Codezeilen hat.

**Type:** task

**Status:** needs-triage

## Befund

- `src/main/app/compose.ts` hat 398 Codezeilen (ESLint `max-lines`, Grenze 400). Jede neue Funktion stößt an die Grenze; `src/main/app/autopilot-parts.ts:5`, `src/main/app/unattended-start-parts.ts:3` und `src/main/app/worktree-parts.ts:5` existieren nur, „damit `compose.ts` nicht wächst“; aus PR #49 kommen `extension-host-parts.ts:4`, `scheme-parts.ts:3-4` und `event-sources.ts:5` mit demselben Grund dazu.
- `src/main/app/compose.ts:316-392`: `handleRequests` baut ein Objekt mit rund 65 Feldern (dazu `...hostProcess.routes` und `...studio`), ruft `routeAll` und danach `hostProcess.start()`. Das ist fast nur Weiterreichen und rund ein Siebtel der Datei.

## Abnahmekriterien

- [ ] Die Abhängigkeiten der Routen entstehen in einer eigenen Datei unter `src/main/app/`; `compose.ts` ruft sie mit einer Zeile auf.
  - Prüfung: standard · `compose.ts` hat mindestens 60 Codezeilen weniger als vorher · manual
- [ ] Die Reihenfolge des Starts bleibt gleich: Routen erst nach „bereit“, vor Menü und erstem Fenster.
  - Prüfung: standard · `tests/unit/main/app/compose.test.ts` und `compose-routen.test.ts` unverändert grün · manual
- [ ] Keine neue Ausnahme in `eslint-suppressions.json`, kein neuer Befund in `npm run quality:change`.
  - Prüfung: standard · beide Läufe ohne neuen Befund · manual
- [ ] `docs/architecture.md` (Zeile zu `src/main/app/`) nennt die neue Datei.
  - Prüfung: standard · Text stimmt mit dem Code überein · manual

## Comments

- 2026-12-18: PR #49 ist gemergt (94b02eb4a), Ticket kann beginnen. Befund auf den gemergten Stand nachgeführt: `compose.ts` hat 398 Codezeilen, `handleRequests` startet jetzt auch den Erweiterungs-Host.
