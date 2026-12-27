# Port mit Adapter

Ein Port nur an einer echten Grenze zu Fremdem oder Langsamem (Dateisystem, PTY, Claude CLI, Electron, Uhr), nicht auf Vorrat ([ADR 0015](../adr/0015-hauptprozess-als-duenne-schicht.md)).

Beispiele: `GitFiles` (Commit 7390eeaf, architecture/53); `FileWatcher` mit chokidar (Commit 3d39e55e, architecture/46); Dialog, Shell und Zwischenablage mit Ersatz für E2E (Commit 43b70eee, architecture/47). Die Pfade in den alten Commits sind seitdem verschoben; die Dateien unten sind der heutige Stand.

Der Zusammenbau `src/main/app/compose.ts` importiert keinen Adapter (architecture/92): Jeder Adapter kommt als Feld von `AppParts`, die echten wählt `src/main/app/host-parts.ts`. So lässt sich jeder Teil in E2E und Unit-Test ersetzen.

## Dateien (wie `gitFiles`)

1. Port: `src/main/ports/git-files.ts`. Nur Typen; Daten rein, Daten raus. Fehler als geschlossene Menge von Gründen, siehe `FileReason` in `src/main/ports/environment-files.ts`. Importiert nur aus `src/shared`.
2. Adapter: `src/main/adapters/node-files/git-files.ts` (Ordner nach Bibliothek). Importiert nur Port und `src/shared`.
3. Zusammenbau: Feld in `AppParts` in `src/main/app/app-parts.ts` (als Port-Typ, nie als Adapter), in der passenden Phase unter `src/main/app/phases/` an die Stelle weiterreichen, die ihn braucht. Braucht der Adapter das Protokoll oder die App-Daten, ist das Feld eine Funktion (wie `pty(log)`, `profile(file, log, paths)`).
4. Echte Teile: `src/main/app/host-parts.ts`. Hängt der Adapter von der Plattform ab, nimmt er das `platform` von `hostParts(platform)` (wie `cli`, `pty`); dann folgt er auch dem Ersatz im E2E.
5. Nutzer: die Funktion, etwa `src/main/git/branch.ts` und `src/main/git/branch-watch.ts`. Den Port als Parameter oder Feld nehmen, nie per Import des Adapters. Route und Zusammenbau erreichen sie über `src/main/git/index.ts` (architecture/108).

Der E2E-Einstieg `tests/e2e/build/main.ts` nimmt `hostParts(platform)` und braucht für einen neuen Port nichts. Der Unit-Test `tests/unit/main/app/compose.test.ts` gibt jedes Feld selbst (ohne `vi.mock`); dort kommt ein Ersatz dazu.

Erreicht eine Route den Nutzer: Feld in `RouteDependencies` in `src/main/ipc/routes/all.ts` und Parameter der Route, etwa `src/main/ipc/routes/explorer.ts`.

## Je nach Fall

- Bibliothek nur im Adapter erlauben (wie `chokidar`, `node-pty`): Zeile in `allowedModules` in `eslint.config.js` (Modul → erlaubte Globs), Fall in `tests/lint/grenzen.test.ts`.
- Ersatz für Tests und E2E (Fake): `tests/fakes/`, etwa `tests/fakes/memory-files.ts`. Soll E2E den Port ersetzen (wie Dialog und Shell): in `tests/e2e/build/main.ts` das Feld von `hostParts(platform)` überschreiben, Ersatz in `tests/fakes/system-host.ts`, Aufrufe in `tests/e2e/support/driver.mjs` und Typ in `tests/e2e/support/host.d.ts`.
- Zweite Umsetzung denkbar (Rust): Konformitätssuite wie `tests/files/conformance.ts`, Fälle als JSON unter `fixtures/`, Ordner nach Port (etwa `fixtures/files/`).

## Tests

- Adapter: `tests/unit/main/adapters/`; Nutzer mit einem Ersatz aus `tests/fakes/` (etwa `tests/fakes/memory-files.ts`) statt `vi.mock`. Der Ersatz besteht dieselbe Konformitätssuite für die Methoden, die er anbietet (`tests/unit/main/adapters/node-files/conformance.fake.test.ts`).
- Kein Zustand auf Modulebene (`let`, `new Map`, `new Set`), kein `provide…`/`init…` außerhalb der Adapter: ESLint, `tests/lint/kein-zustand-auf-modulebene.test.ts`. Was ein Teil sich merkt, baut eine Fabrikfunktion im Zusammenbau.

Dateien ohne Tests (nachgezählt mit architecture/92): 5 (Schritte 1 bis 5), mit Fake 6, mit Route 7, mit Lint-Regel 8. Vorher: 6 (der E2E-Einstieg wiederholte die Verdrahtung), Weg B ohne Ersatz im E2E 4.
