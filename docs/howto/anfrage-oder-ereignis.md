# Anfrage oder Ereignis hinzufügen

Beispiele: Anfrage `app.sidebarTabs` und Nachricht `app.setSidebarTab` (Commit c6efd996, user-interface/07, Pfade seitdem verschoben); Nachricht `app.reportStart` (Commit 02507f54, performance/03); Ereignis `git.branch`; Ereignis je Terminal `terminal.data`.

Art wählen (`src/shared/contract/define.ts`, Kommentar oben): `request`, wenn die Oberfläche das Ergebnis zeigt oder darauf wartet; `message`, wenn ein Scheitern für den Nutzer folgenlos ist; `event` vom Hauptprozess an die Oberfläche.

Nichts je Eintrag in `src/preload/`, `src/renderer/src/app/api.ts`, `src/shared/contract/client.ts`, `src/shared/contract/index.ts` (`MinimapApi`), der Fake-API `tests/unit/fake-api.ts` und im Test des Manifests: Alle entstehen in einer Schleife über den Vertrag (architecture/95).

## Anfrage oder Nachricht, Dateien in dieser Reihenfolge

1. `src/shared/contract/app.ts` (bzw. die Datei des Bereichs): Eintrag `request('bereich.name-in-kebab', { in, out })` oder `message(…, { in })`. Der Schlüssel im Vertrag ist camelCase, der Kanal kebab-case: `windowCount: request('app.window-count', …)`, aufgerufen als `api.app.windowCount()`. Eingaben mit Grenzen (`v.maxLength` …), Ergebnisse nur mit Aufbau. Steht der Typ schon in `src/shared`, das Schema mit `schemaOf<Typ>()(…)` binden; weicht es ab, nennt der Übersetzer das Feld.
   Ändert der Eintrag nichts im Backend (er liest, oder er bedient nur das Fenster und seine eigene Fläche), bekommt er `reads: true`. Nur solche Einträge darf eine Komponente rufen; die Lint-Regel und ihr Test lesen diese Marke.
   Ohne `clients` darf nur ein Fenster den Eintrag rufen, und der Handler bekommt eine `WindowConnection`. Soll auch der Erweiterungs-Host oder ein lokaler Client ihn rufen, nennt der Eintrag alle erlaubten Arten: `clients: ['window', 'extension-host']` (architecture/113, ADR 0024). Der Handler bekommt dann nur eine `Connection`; was ein Fenster braucht (Fokus, Dialog, Terminal), geht dort nicht. `terminal.*` und `shell.*` bleiben ohne `clients`. Jede andere Art weist der Router mit `refused` ab; `tests/unit/main/ipc/contract-clients.test.ts` prüft das für den ganzen Vertrag.
2. Logik im Hauptprozess, in der Funktion, etwa `src/main/settings/settings.ts`. Zugang zum System nur über einen Port. Andere Ordner (Route, Zusammenbau) importieren sie über die Einstiegsdatei `src/main/<bereich>/index.ts`; dort eine Zeile `export { … } from './…'` (architecture/108).
3. Route: in `src/main/ipc/routes/app.ts` (bzw. dem Bereich) ein Handler mehr im Objekt von `router.area(app, { … })`, unter dem Namen des Eintrags: `(input, sender) => …`. Fehlt er, scheitert `npm run typecheck`.
4. Gibt es das Teil schon, bekommt die Route es aber nur eingeschränkt (`Pick<…>`, etwa `AppRouteDependencies` in `src/main/ipc/routes/app.ts`): den `Pick` erweitern und den Fake im Routentest ebenso. Braucht die Route ein neues Teil: Feld in `RouteDependencies` in `src/main/ipc/routes/all.ts` und das Teil in `src/main/app/compose.ts` anlegen und übergeben (siehe [Port mit Adapter](port-mit-adapter.md)).
5. Oberfläche: Aufruf `api.bereich.name(…)` im Store, etwa `src/renderer/src/stores/sidebar.ts`. Die Komponente ruft den Store. Welcher Store: der, der die Daten schon hält oder dessen Fläche sie zeigt; ein neuer Store nur für eine neue Fläche. Ein Eintrag mit `reads: true` darf auch direkt aus der Komponente kommen; dann fällt der Store weg.

Gezählt (ohne Tests): 3 (Vertrag, Route, Store oder Komponente) bis 5 (dazu Typ in `src/shared` und Logik). Vor architecture/95: 4 bis 9 (dazu Zähler im Manifest-Test und, für eine Komponente, die Erlaubnisliste in `eslint.config.js`). Ein neues Teil für die Route ist ein neuer Port und zählt dort.

## Ereignis

1. Eintrag `event('bereich.name', schema)` im Vertrag, etwa `branch` in `src/shared/contract/git.ts`. Gilt das Ereignis je Wert (etwa je Terminal), nennt der Eintrag das Feld: `event('terminal.data', schema, { key: 'terminalId' })`. Die Oberfläche meldet sich dann mit `api.terminal.onData(terminalId, listener)` an, und je Wert gilt nur die letzte Anmeldung; `api.terminal.onExit(listener)` ohne Schlüssel bekommt jedes Ereignis.
2. Senden im Hauptprozess: `publish(page, eintrag, wert)` oder `broadcast(eintrag, wert)` aus `src/main/page/publish.ts`; Beispiel `src/main/git/branch-watch.ts`.
3. Hören in der Oberfläche: `api.bereich.onName(listener)` im Store, etwa `src/renderer/src/stores/git-branch.ts`. Anfangswert und Ereignisse zusammen: `followValue` aus `src/shared/contract/follow-value.ts`, Beispiel `src/renderer/src/stores/sidebar.ts`.

Gezählt: 3 Dateien (Vertrag, Sender, Verbraucher), auch je Session. Vor architecture/95 kamen für ein Ereignis je Session `client.ts`, `index.ts` und `tests/unit/fake-api.ts` dazu, für jedes Ereignis der Zähler im Manifest-Test: 7 bzw. 4.

## Ereignis des Katalogs

Ein Ereignis, das Fenster, Erweiterungen und später die CLI abonnieren (erweiterungen/14, ADR 0027), kein Ereignis nur für die eigene Fläche eines Fensters. Name `<bereich>.<was-geschah>` im Perfekt, Nutzlast nur Kennungen, Marken und Picklisten.

1. Eintrag `coreEvent('bereich.was-geschah', 'An English sentence on what happened.', { feld: schema })` in der Datei des Bereichs unter `src/shared/contract/events/` (neuer Bereich: neue Datei, in `coreEvents` in `events/index.ts` eintragen). Der Satz ist englisch (erweiterungen/20, Lint-Test `ereignisse-des-kerns`), wie die Beschreibungen der MCP-Werkzeuge. Text nur als Marke (`v.brand`), keine Zahl, kein Inhalt.
2. Eine Stelle im Kern, dort, wo der Zustand wechselt: Das Teil bekommt `events?: Pick<EventSink, 'publish'> | undefined` aus dem Zusammenbau (`createEvents` in `src/main/app/compose.ts`) und ruft `events?.publish('bereich.was-geschah', nutzlast)`. Nie `publish` oder `broadcast` mit dem Eintrag.
3. Die Stelle in `ORIGINS` in `tests/lint/ereignisse-des-kerns.test.ts` und in der Tabelle in `docs/ereignisse.md`; den Katalog dort neu schreiben (`MINIMAP_EVENTS_DOC=write npx vitest run --project node tests/unit/main/ipc/event-catalog-doc.test.ts`); einen Eintrag in `docs/breaking-changes.md`.
4. Hören: `api.events.on('bereich.was-geschah', (event) => …)` im Store; `event.payload` hat den Typ aus dem Schema.

Tests: die Stelle mit `recordingEvents()` aus `tests/fakes/event-sink.ts` (Beispiel `tests/unit/main/workflow/ticket-events.test.ts`), in der Oberfläche `fakeApi().emitEvent(name, nutzlast)`.

## Neuer Bereich

Zusätzlich: neue Datei in `src/shared/contract/`, eingetragen in `contract` in `src/shared/contract/index.ts`; neue Datei in `src/main/ipc/routes/` mit `router.area(bereich, { … })`, aufgerufen in `routeAll` in `src/main/ipc/routes/all.ts`. Einen Bereich, den `routeAll` nicht aufruft, meldet `tests/unit/main/ipc/routes/coverage.test.ts`.

## Tests

- Route: `tests/unit/main/ipc/routes/`. Routen laufen im Test auf dem echten Router: `routeHarness` aus `tests/support/route-harness.ts`, dann `call(eintrag, eingabe, fenster)` oder `send(…)`; Eingabe und Ergebnis prüft er gegen den Vertrag, ein falsches Ergebnis wirft. Beispiele `tests/unit/main/ipc/routes/clipboard.test.ts` und `tests/unit/main/ipc/routes/workflow.test.ts`.
- Logik: unter `tests/unit/main/` am Ort des Moduls; Store- und Komponententests nehmen die Fake-API (`tests/unit/fake-api.ts`, im Test `fakeApi()` aus `tests/unit/api-module.ts`), nie `vi.mock` für `app/api` (ESLint, testing/29). Antworten mit `fakeApi().answer(eintrag, fn)`: Der Fake-Transport prüft sie gegen den Vertrag (Beispiel `tests/unit/renderer/src/stores/environment.node.test.ts`); `mockResolvedValue` an einer Funktion umgeht die Prüfung. Ereignisse mit `api.emit('git.branch', …)`, eines mit Schlüssel mit `api.emitFor('terminal.data', terminalId, …)`.
- Kanalname: `tests/unit/shared/contract/channels.test.ts` prüft die Form `bereich.eintrag` in kebab-case. Das Manifest (`tests/unit/main/ipc/contract-manifest.test.ts`) prüft, dass sich jeder Eintrag in JSON Schema umwandeln lässt, ohne feste Zahl.
