# Port mit Adapter

Ein Port nur an einer echten Grenze zu Fremdem oder Langsamem (Dateisystem, PTY, Claude CLI, Electron, Uhr), nicht auf Vorrat ([ADR 0015](../adr/0015-hauptprozess-als-duenne-schicht.md)).

Beispiele: `GitFiles` (Commit 7390eeaf, technik/110); `FileWatcher` mit chokidar (Commit 3d39e55e, technik/80); Dialog, Shell und Zwischenablage mit Ersatz für E2E (Commit 43b70eee, technik/84). Die Pfade in den alten Commits sind seitdem verschoben; die Dateien unten sind der heutige Stand.

Heute gibt es zwei Wege, einen Adapter einzusetzen. Weg A lässt sich im E2E ersetzen und ist die Richtung des Plans (Politur, Paket 2.4: `compose` importiert keinen Adapter).

## Weg A: als Teil von `AppParts` (wie `gitFiles`)

1. Port: `src/main/ports/git-files.ts`. Nur Typen; Daten rein, Daten raus. Fehler als geschlossene Menge von Gründen, siehe `FileReason` in `src/main/ports/environment-files.ts`. Importiert nur aus `src/shared`.
2. Adapter: `src/main/adapters/node-files/git-files.ts` (Ordner nach Bibliothek). Importiert nur Port und `src/shared`.
3. Zusammenbau: Feld in `AppParts` in `src/main/app/compose.ts`, dort an die Stelle weiterreichen, die ihn braucht.
4. Echte Teile: `src/main/app/host-parts.ts`.
5. E2E-Einstieg: `tests/e2e/build/main.ts` (`tests/e2e/build/main-real.ts` nimmt `hostParts()` und braucht nichts).
6. Nutzer: die Funktion, etwa `src/main/git/branch.ts` und `src/main/git/branch-watch.ts`. Den Port als Parameter oder Feld nehmen, nie per Import des Adapters.
7. Erreicht eine Route den Nutzer: Feld in `RouteDependencies` in `src/main/ipc/routes/all.ts` und Parameter der Route, etwa `src/main/ipc/routes/git.ts`.

## Weg B: Adapter direkt im Zusammenbau importiert

So heute `createAppData`, `claudeCli`, `unixPty`, `windowsPty` in `src/main/app/compose.ts`. Dateien: Port, Adapter, `src/main/app/compose.ts`, Nutzer. E2E kann ihn dann nicht ersetzen.

## Je nach Fall

- Bibliothek nur im Adapter erlauben (wie `chokidar`, `node-pty`): Zeile in `allowedModules` in `eslint.config.js` (Modul → erlaubte Globs), Fall in `tests/lint/grenzen.test.ts`.
- E2E soll den Port ersetzen (wie Dialog und Shell): Ersatz in `tests/fakes/system-host.ts`, Aufrufe in `tests/e2e/support/driver.mjs` und Typ in `tests/e2e/support/host.d.ts`.
- Zweite Umsetzung denkbar (Rust): Konformitätssuite wie `tests/files/conformance.ts`, Fälle als JSON unter `fixtures/`, Ordner nach Port (etwa `fixtures/files/`).

## Tests

- Adapter: `tests/unit/main/adapters/`; Nutzer mit einem Ersatz aus `tests/fakes/` (etwa `tests/fakes/memory-files.ts`) statt `vi.mock`. Der Ersatz besteht dieselbe Konformitätssuite für die Methoden, die er anbietet (`tests/unit/main/adapters/node-files/conformance.fake.test.ts`).
- Kein Zustand auf Modulebene, kein `provide…`/`init…`: `tests/lint/zustand-auf-modulebene.test.ts`.

Dateien ohne Tests: Weg A 6 (Schritte 1 bis 6), mit Route 8, mit Lint-Regel 10. Weg B 4.
