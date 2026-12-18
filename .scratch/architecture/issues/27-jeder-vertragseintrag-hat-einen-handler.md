---
stage: verify
---
# 27: Jeder Vertragseintrag hat einen Handler

**Früher:** `technik/59`

**What to build:** Ein Test registriert alle Routen gegen einen aufzeichnenden Router und vergleicht sie mit dem Vertrag: Jede Anfrage und jede Nachricht hat genau einen Handler.

**Type:** task

**Status:** ready-for-agent

Bezug: [Review](../../../docs/review/tauri-readiness.md), Abschnitt A9. Plan: [Tauri-Bereitschaft](../specs/tauri-readiness.md).

## Entwurf

- Neu `src/main/ipc/routes/coverage.test.ts`: ruft alle 13 `route*`-Funktionen (`compose.ts:123-140`) mit falschen Abhängigkeiten auf.
- Falls nötig eine kleine Funktion `routeAll(router, deps)` aus `compose.ts` herausziehen, damit die Liste nicht doppelt steht.
- Dazu `leaveRequested` und `answerLeave`, die außerhalb von `contract` liegen.

## Dateien

- neuer Test
- `src/main/app/compose.ts` (nur für `routeAll`)

## Risiken

- Nebenwirkungen beim Import der Routenmodule; Abhängigkeiten als Fakes übergeben.

## Abnahmekriterien

- [x] Der Test scheitert, wenn eine Route entfernt wird oder ein Eintrag zweimal registriert ist.
- [x] Die Liste der Routen steht an einer Stelle.
- [x] `npm run check` grün.

## Comments

- `routeAll(router, deps)` steht in neuer Datei `src/main/ipc/routes/all.ts` (nicht in `compose.ts`, damit der Test sie ohne den Rest der Komposition importiert). `compose.ts` baut weiter das Terminal-Port (`pty`) und ruft nur noch `routeAll`. `NewSessionRouteDependencies` und `SessionsDependencies` werden dafür exportiert.
- `leaveRequested` ist ein Ereignis (Hauptprozess an Oberfläche) und hat keinen Handler; der Test prüft, dass es kein Handler-Kanal ist. `app.answerLeave` liegt im Vertrag und wird mit allen anderen geprüft.
- Der Test mockt `electron`, `app-files` und `workflow/watch`, weil `routeWorkflow` beim Anmelden Beobachter anlegt und den Nutzerdatenordner liest. Von Hand geprüft: Eine entfernte Route (`routeGit`) und eine doppelte (`routeSearch`) lassen den Test scheitern.
