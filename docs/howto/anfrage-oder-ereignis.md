# Anfrage oder Ereignis hinzufügen

Beispiele: Anfrage `app.sidebarTabs` und Nachricht `app.setSidebarTab` (Commit c6efd996, technik/144, Pfade seitdem verschoben); Nachricht `app.reportStart` (Commit 02507f54, technik/151); Ereignis `git.branch`.

Art wählen (`src/shared/contract/define.ts`, Kommentar oben): `request`, wenn die Oberfläche das Ergebnis zeigt oder darauf wartet; `message`, wenn ein Scheitern für den Nutzer folgenlos ist; `event` vom Hauptprozess an die Oberfläche.

## Anfrage oder Nachricht, Dateien in dieser Reihenfolge

1. `src/shared/contract/app.ts` (bzw. die Datei des Bereichs): Eintrag `request('bereich.name-in-kebab', { in, out })` oder `message(…, { in })`. Der Schlüssel im Vertrag ist camelCase, der Kanal kebab-case: `windowCount: request('app.window-count', …)`, aufgerufen als `api.app.windowCount()`. Eingaben mit Grenzen (`v.maxLength` …), Ergebnisse nur mit Aufbau. Steht der Typ schon in `src/shared`, das Schema mit `schemaOf<Typ>()(…)` binden.
2. Logik im Hauptprozess, in der Funktion, etwa `src/main/sidebar/sidebar-tabs.ts`. Zugang zum System nur über einen Port.
3. Route: `src/main/ipc/routes/app.ts` (bzw. der Bereich): `router.handle(eintrag, (input, sender) => …)` für eine Anfrage, `router.on(…)` für eine Nachricht.
4. Gibt es das Teil schon, bekommt die Route es aber nur eingeschränkt (`Pick<…>`, etwa `AppRouteDependencies` in `src/main/ipc/routes/app.ts`): den `Pick` erweitern und den Fake im Routentest ebenso. Braucht die Route ein neues Teil: Feld in `RouteDependencies` in `src/main/ipc/routes/all.ts` und das Teil in `src/main/app/compose.ts` anlegen und übergeben.
5. Oberfläche: Aufruf `api.bereich.name(…)` im Store, etwa `src/renderer/src/stores/sidebar.ts`. Die Komponente ruft den Store. Welcher Store: der, der die Daten schon hält oder dessen Fläche sie zeigt; ein neuer Store nur für eine neue Fläche.
   Nur lesend und nur für die eigene Fläche darf eine Komponente `api.*` direkt rufen: dann den Eintrag in `componentApiAllowed` in `eslint.config.js` ergänzen (`tests/lint/komponenten-ohne-schreiben.test.ts` liest die Liste von dort).
6. Zahl der Einträge in `tests/unit/main/ipc/contract-manifest.test.ts` um 1 erhöhen (Titel des Falls und zweimal `toHaveLength`).

Nichts zu tun in `src/preload/` und `src/renderer/src/app/api.ts`: `createApi` leitet alles aus dem Vertrag ab.

## Ereignis

1. Eintrag `event('bereich.name', schema)` im Vertrag, etwa `branch` in `src/shared/contract/git.ts`.
2. Senden im Hauptprozess: `publish(page, eintrag, wert)` oder `broadcast(eintrag, wert)` aus `src/main/page/publish.ts`; Beispiel `src/main/git/branch-watch.ts`.
3. Hören in der Oberfläche: `api.bereich.onName(listener)` im Store, etwa `src/renderer/src/stores/git-branch.ts`. Anfangswert und Ereignisse zusammen: `followValue` aus `src/shared/contract/follow-value.ts`, Beispiel `src/renderer/src/stores/sidebar.ts`.
4. Zahl in `tests/unit/main/ipc/contract-manifest.test.ts` erhöhen.

## Neuer Bereich

Zusätzlich: neue Datei in `src/shared/contract/`, eingetragen in `contract` in `src/shared/contract/index.ts`; neue Datei in `src/main/ipc/routes/`, aufgerufen in `routeAll` in `src/main/ipc/routes/all.ts`.

## Tests

- Route: `tests/unit/main/ipc/routes/`; `tests/unit/main/ipc/routes/coverage.test.ts` meldet einen Eintrag ohne Handler von selbst. Routen laufen im Test auf dem echten Router: `routeHarness` aus `tests/support/route-harness.ts`, dann `call(eintrag, eingabe, fenster)` oder `send(…)`; Eingabe und Ergebnis prüft er gegen den Vertrag, ein falsches Ergebnis wirft. Beispiele `tests/unit/main/ipc/routes/clipboard.test.ts` und `tests/unit/main/ipc/routes/workflow.test.ts`.
- Logik: unter `tests/unit/main/` am Ort des Moduls; Store- und Komponententests nehmen die Fake-API (`tests/unit/fake-api.ts`, im Test `fakeApi()` aus `tests/unit/api-module.ts`), nie `vi.mock` für `app/api` (ESLint, technik/171). Antworten mit `fakeApi().answer(eintrag, fn)`: Der Fake-Transport prüft sie gegen den Vertrag (Beispiel `tests/unit/renderer/src/stores/environment.test.ts`); `mockResolvedValue` an einer Funktion umgeht die Prüfung. Ereignisse mit `api.emit('git.branch', …)`.
- Kanalname: `tests/unit/shared/contract/channels.test.ts` prüft die Form `bereich.eintrag` in kebab-case.

Dateien ohne Tests: 4 (Vertrag, Route, Store, Zähler) bis 9 (dazu Typ in `src/shared`, Logik, `src/main/ipc/routes/all.ts`, `src/main/app/compose.ts`, Komponente). Ruft die Komponente selbst statt des Stores: Store fällt weg, die Erlaubnisliste `componentApiAllowed` kommt dazu, also ebenfalls bis 9.
