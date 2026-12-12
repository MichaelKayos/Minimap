# E2E-Fall

Nur was Komponenten- und Unit-Tests nicht erreichen: echte Fenster, Preload, IPC, Dateisystem, Terminal, Fokus und Layout. Stufen, Läufer und Fehlersuche: [electron-testing.md](../electron-testing.md).

Beispiele: Fall „Umbenennen“ (`tests/e2e/fake/19-umbenennen.e2e.mjs`, vorhandene Stelle); Fall mit neuem Griff in den Hauptprozess über den Treiber (Commit 43b70eee, technik/84: Dialog und Shell ersetzbar); Fall geändert samt Geschirr (Commit ac078820, technik/159).

## Dateien in dieser Reihenfolge

1. Fall: in die passende Datei unter `tests/e2e/fake/`, oder eine neue Datei `<NN>-<thema>.e2e.mjs` dort (der Läufer findet sie über das Muster in `tests/e2e/playwright.config.mjs`, nichts einzutragen). Jede Datei ruft den Rahmen `nordlicht(({ openProject, startPage }) => { test.describe(…) })` aus `tests/e2e/fake/support/nordlicht.mjs`. Der Fall beginnt mit `await openProject()` oder `await startPage()`; Titel deutsch. Wird eine Datei länger als die Grenze von ESLint (`max-lines`, 450 Codezeilen unter `tests/`), teilt man sie nach Themen in `<NN>b-<thema>.e2e.mjs`, `<NN>c-…` (Playwright sortiert nach Namen, die Reihenfolge bleibt); Fälle, die auf den Stand eines Falls davor bauen, bleiben in einer Datei, gemeinsame Hilfen der Teile kommen nach `tests/e2e/fake/support/<thema>.mjs`.
2. Werkzeuge: `find`, `expect`, `keys`, `Key`, `waitUntil` aus `tests/e2e/support/harness.mjs`; Wege durch die App (Kachel, Zurück, Reiter) aus `tests/e2e/fake/support/shared.mjs`. Neue Wege dorthin, wenn mehr als eine Datei sie braucht.
3. Hauptprozess (Menü, Dialoge des Systems, Fenster, Kontextmenü): nur über `host.*` aus `tests/e2e/support/driver.mjs`. Ein Fall ruft nie `evaluateMain`, `electronApp` oder `cdp` selbst (`no-restricted-imports` für `tests/e2e/**/*.e2e.mjs` in `eslint.config.js`).
4. Fehlt dem Treiber etwas: Funktion in `tests/e2e/support/driver.mjs` und ihr Typ in `tests/e2e/support/host.d.ts` (`npm run typecheck` prüft beide gegeneinander). Soll ein Port ersetzbar sein: in `tests/fakes/system-host.ts`, eingesetzt von `tests/e2e/build/main.ts`.
5. Daten des Beispielprojekts Nordlicht (Dateien, Sessions, Transkripte): `tests/e2e/fixtures/fixtures.mjs` (`seedFixtures`). Ändert ein Fall Dateien, stellt er sie in `afterEach` wieder her (Vorbild `tests/e2e/fake/19-umbenennen.e2e.mjs`): Alle Fälle teilen eine App und ein Profil.

## Regeln

- Warten mit `expect(…)` (wartet selbst bis zu 10 s) oder `waitUntil(…)`.
- Jeder Fall beginnt mit genau einem Fenster; der Rahmen lädt das Fenster der Umgebung danach neu.
- Text, den der Fall sucht, ist der deutsche (`tests/e2e/run.mjs` setzt `MINIMAP_LANGUAGE=de`); Englisch prüft nur die Stufe `tests/e2e/sprache/`.

## Ausführen

- Einzeln: `MINIMAP_E2E_GREP='Titel des Falls' npm run test:e2e -- --stage=fake` (baut die Testbuilds, dann nur die erste Stufe).
- `tests/e2e/run.mjs` verlangt je Stufe eine Mindestzahl bestandener Fälle (`minimumPassed`); ein neuer Fall ändert sie nicht.

Dateien: 1 (Fall in einer vorhandenen Datei) bis 5 (dazu Wege in `tests/e2e/fake/support/shared.mjs`, Treiber und Typ, Daten des Beispielprojekts); mit ersetzbarem Port 7.
