# Anfrage oder Ereignis hinzufügen

Beispiele: Anfrage `app.sidebarTabs` und Nachricht `app.setSidebarTab` (Commit c6efd996, user-interface/07, Pfade seitdem verschoben); Nachricht `app.reportStart` (Commit 02507f54, performance/03); Ereignis `sessions.changed`; Ereignis je Terminal `terminal.data`.

Art wählen (`src/shared/contract/define.ts`, Kommentar oben): `request`, wenn die Oberfläche das Ergebnis zeigt oder darauf wartet; `message`, wenn ein Scheitern für den Nutzer folgenlos ist; `event` vom Hauptprozess an die Oberfläche.

Nichts je Eintrag in `src/preload/`, `src/renderer/src/app/api.ts`, `src/shared/contract/client.ts`, `src/shared/contract/index.ts` (`MinimapApi`), der Fake-API `tests/unit/fake-api.ts` und im Test des Manifests: Alle entstehen in einer Schleife über den Vertrag (architecture/95).

## Anfrage oder Nachricht, Dateien in dieser Reihenfolge

1. `src/shared/contract/app.ts` (bzw. die Datei des Bereichs): Eintrag `request('bereich.name-in-kebab', { in, out })` oder `message(…, { in })`. Der Schlüssel im Vertrag ist camelCase, der Kanal kebab-case: `windowCount: request('app.window-count', …)`, aufgerufen als `api.app.windowCount()`. Eingaben mit Grenzen (`v.maxLength` …), Ergebnisse nur mit Aufbau. Steht der Typ schon in `src/shared`, das Schema mit `schemaOf<Typ>()(…)` binden; weicht es ab, nennt der Übersetzer das Feld.
   Ändert der Eintrag nichts im Backend (er liest, oder er bedient nur das Fenster und seine eigene Fläche), bekommt er `reads: true`. Nur solche Einträge darf eine Komponente rufen; die Lint-Regel und ihr Test lesen diese Marke.
   Gibt es die Sache schon als Operation der Agenten-API, zeigt der Eintrag auf den Katalog statt sie zu wiederholen: `show: operationRequest(viewShow)` (`src/shared/contract/operation-request.ts`, Beispiel `src/shared/contract/view.ts`), und die Route ist `show: askGate(operations, view.show)` (`src/main/ipc/routes/agent-operations.ts`). Sie geht durch das Tor zum selben Handler wie CLI und MCP, mit dem Fenster als Aufrufer (`owner`); Schritt 2 entfällt. Einen Strom des Katalogs abonniert das Fenster ohne eigenen Eintrag: erst `api.operationStreams.onElement(kennung, listener)`, dann `subscribe`, nach jedem Element `taken`, am Ende `unsubscribe`.
   Ohne `clients` darf nur ein Fenster den Eintrag rufen, und der Handler bekommt eine `WindowConnection`. Soll auch der Erweiterungs-Host oder ein lokaler Client ihn rufen, nennt der Eintrag alle erlaubten Arten: `clients: ['window', 'extension-host']` (architecture/113, ADR 0024). Der Handler bekommt dann nur eine `Connection`; was ein Fenster braucht (Fokus, Dialog, Terminal), geht dort nicht. `terminal.*` und `shell.*` bleiben ohne `clients`. Jede andere Art weist der Router mit `refused` ab; `tests/unit/main/ipc/contract-clients.test.ts` prüft das für den ganzen Vertrag.
2. Logik im Hauptprozess, in der Funktion, etwa `src/main/settings/settings.ts`. Zugang zum System nur über einen Port. Andere Ordner (Route, Zusammenbau) importieren sie über die Einstiegsdatei `src/main/<bereich>/index.ts`; dort eine Zeile `export { … } from './…'` (architecture/108).
3. Route: in `src/main/ipc/routes/app.ts` (bzw. dem Bereich) ein Handler mehr im Objekt von `router.area(app, { … })`, unter dem Namen des Eintrags: `(input, sender) => …`. Fehlt er, scheitert `npm run typecheck`.
4. Gibt es das Teil schon, bekommt die Route es aber nur eingeschränkt (`Pick<…>`, etwa `AppRouteDependencies` in `src/main/ipc/routes/app.ts`): den `Pick` erweitern und den Fake im Routentest ebenso. Braucht die Route ein neues Teil: Feld in `RouteDependencies` in `src/main/ipc/routes/route-dependencies.ts` und das Teil in seiner Phase unter `src/main/app/phases/` anlegen und übergeben (siehe [Port mit Adapter](port-mit-adapter.md)).
5. Oberfläche: Aufruf `api.bereich.name(…)` im Store, etwa `src/renderer/src/stores/sidebar.ts`. Die Komponente ruft den Store. Welcher Store: der, der die Daten schon hält oder dessen Fläche sie zeigt; ein neuer Store nur für eine neue Fläche. Ein Eintrag mit `reads: true` darf auch direkt aus der Komponente kommen; dann fällt der Store weg.

Gezählt (ohne Tests): 3 (Vertrag, Route, Store oder Komponente) bis 5 (dazu Typ in `src/shared` und Logik). Vor architecture/95: 4 bis 9 (dazu Zähler im Manifest-Test und, für eine Komponente, die Erlaubnisliste in `eslint.config.js`). Ein neues Teil für die Route ist ein neuer Port und zählt dort.

## Ereignis

Erst prüfen, ob es eine Tatsache ist („etwas ist passiert“), die mehr als die eigene Fläche angeht: Dann ist es ein [Ereignis des Katalogs](#ereignis-des-katalogs), kein Kanal. Regeln und die drei Klassen: [docs/ereignisse.md, Kanäle neben dem Katalog](../ereignisse.md#kanäle-neben-dem-katalog).

1. Eintrag `event('bereich.name', schema, { role })` im Vertrag, etwa `branch` in `src/shared/contract/git.ts`. `role` ist die Klasse: `state` (der Stand für eine Ansicht, nie nur „lies neu“), `stream` (Strom) oder `command` (Frage, Befehl, Antwort); ohne sie scheitert das Übersetzen. Gilt das Ereignis je Wert (etwa je Terminal), nennt der Eintrag das Feld: `event('terminal.data', schema, { key: 'terminalId', role: 'stream' })`. Die Oberfläche meldet sich dann mit `api.terminal.onData(terminalId, listener)` an, und je Wert gilt nur die letzte Anmeldung; `api.terminal.onExit(listener)` ohne Schlüssel bekommt jedes Ereignis.
2. Senden im Hauptprozess: `publish(page, eintrag, wert)` oder `broadcast(eintrag, wert)` aus `src/main/page/publish.ts`; Beispiel `src/main/git/next-look.ts`.
3. Hören in der Oberfläche: `api.bereich.onName(listener)` im Store, etwa `src/renderer/src/stores/git-branch.ts`. Anfangswert und Ereignisse zusammen: `followValue` aus `src/shared/contract/follow-value.ts`, Beispiel `src/renderer/src/stores/sidebar.ts`.

Gezählt: 3 Dateien (Vertrag, Sender, Verbraucher), auch je Session. Vor architecture/95 kamen für ein Ereignis je Session `client.ts`, `index.ts` und `tests/unit/fake-api.ts` dazu, für jedes Ereignis der Zähler im Manifest-Test: 7 bzw. 4.

## Ereignis des Katalogs

Ein Ereignis, das Fenster, Erweiterungen und später die CLI abonnieren (erweiterungen/14, ADR 0027), kein Ereignis nur für die eigene Fläche eines Fensters. Es gibt drei Arten, mit denselben fünf Schritten: Definition, Herkunft, Test, Doku, `docs/breaking-changes.md`. Welche Art:

- **des Kerns:** der Kern selbst stellt den Wechsel fest (Sessions, Tickets, Umgebungen, Terminals, Dateien, Erweiterung an/aus). Name `<bereich>.<was-geschah>`.
- **einer Kern-Erweiterung** (architecture/123, [ADR 0033](../adr/0033-ereignisse-gehoeren-ihrer-erweiterung.md)): eine Erweiterung aus `corePlugins` (`src/shared/plugins/index.ts`) stellt ihn fest. Name `<id>.<was-geschah>`, `<id>` ist ihre `id`.
- **einer Nutzer-Erweiterung** (erweiterungen/16, Q32): eine Erweiterung unter `userData/extensions/` oder `.minimap/extensions/`. Name `ext.<id>.<was-geschah>`.

Für alle drei: Name im Perfekt in kebab-case, ein Ereignis ist nur zum Lesen (kein Abonnent verhindert oder ändert etwas). Nutzlast nur Kennungen, Marken und Picklisten, kein Inhalt und keine Zahl.

Dazu der Name für Menschen, mit Feldern und festen Werten, in `src/shared/i18n/de/event-names.ts` und `src/shared/i18n/en/event-names.ts` (workflows/75); `tests/unit/renderer/src/workflows/event-names.node.test.ts` scheitert ohne ihn. Eigene Ereignisse `ext.<id>.*` stehen mit ihrem technischen Namen zur Wahl.

### Ereignis des Kerns

1. **Definition:** Eintrag `coreEvent('bereich.was-geschah', 'An English sentence on what happened.', { feld: schema }, { feld: 'beispiel' })` (`src/shared/contract/events/define.ts`); das vierte Argument ist eine Nutzlast als Beispiel (architecture/126) mit erfundenen Kennungen (`'/projects/demo'` als Umgebung), Marken als Text. Sie steht in `list_events` und im Katalog der Doku, der Lint-Test des Katalogs prüft sie gegen das Schema. Der Eintrag steht in der Datei des Bereichs unter `src/shared/contract/events/` (`session.ts`, `ticket.ts`, `environment.ts`, `terminal.ts`, `files.ts`, `extension-switch.ts`). Jede Liste steht in `inGroup('<gruppe>', […])`, der Gruppe im Eventkatalog (`EVENT_GROUPS`, agenten-zugriff/79); ohne sie scheitert der Typ. Ein neuer Bereich ist eine neue Datei, eingetragen in `kernelEvents` in `src/shared/contract/events/index.ts`. Der Satz ist englisch (erweiterungen/20): nur druckbares ASCII, ein Punkt am Ende. Text nur als Marke (`v.brand`); fertige Felder in `define.ts`, etwa `environment`.
2. **Herkunft:** genau eine Stelle im Kern, dort, wo der Zustand wechselt. Das Teil bekommt `events: Pick<EventSink, 'publish'>` (`src/main/ports/event-sink.ts`) aus dem Zusammenbau (`createEvents` in `src/main/app/phases/providers.ts`, Quellen je Umgebung in `src/main/app/event-sources.ts`) und ruft `events.publish('bereich.was-geschah', nutzlast)`. Nie `publish` oder `broadcast` aus `src/main/page/publish.ts` mit dem Eintrag. Ausnahme `session.*`: Diese Ereignisse gehen nur über `SessionEventSource` in `src/main/sessions/session-events.ts` (`cliChanged` für die Abfrage von `claude agents`, `watchNative` für native Sessions), nie direkt aus einem Teil, auch nicht für eine neue Art von Session ([ADR 0027](../adr/0027-ereignisse-als-typisierter-strom-mit-journal.md), Nachtrag vom 18. Dezember 2026); ein neues `session.*` bekommt dort seinen Ausgang. Dazu eine Zeile in `ORIGINS` in `tests/support/event-origins.ts` (geprüft von `tests/lint/ereignisse-des-kerns.test.ts`): `'bereich.was-geschah': ['core', 'src/main/<ordner>/<datei>.ts']`; der Test prüft, dass `.publish('bereich.was-geschah'` nur in dieser Datei steht und der Satz englisch ist.
3. **Test** neben der Stelle unter `tests/unit/main/<ordner>/`, mit dem Ersatz aus `tests/fakes/event-sink.ts`:

   ```ts
   import { expectEvent, expectNoEvent, recordingEvents } from '@tests/fakes/event-sink'

   const events = recordingEvents()
   const source = createTicketEventSource({ events, configOf, log })
   // … Zustand wechseln lassen …
   expectEvent(events, 'ticket.moved', { from: 'ready', to: 'build' })
   expectNoEvent(events, 'ticket.changed')
   expect(events.names()).toEqual(['ticket.moved'])
   ```

   `recordingEvents()` prüft jede Nutzlast gegen den Katalog: Eine falsche wirft und lässt `expectEvent`/`expectNoEvent` scheitern, auch wenn die Stelle den Fehler fängt. `expectEvent(sink, name, teil?)` sucht nach Name und einem Teil der Nutzlast (Teilvergleich; Marken als Text, `{ to: 'build' }`) und gibt die passenden Ereignisse typisiert zurück; `expectNoEvent` ist das Gegenteil. Namen und Nutzlast sind typisiert wie `events.on`. Reihenfolge und Anzahl prüft `events.names()`, ein fehlendes Feld `toEqual` auf `payload` des Rückgabewerts. Beispiele: `tests/unit/main/workflow/ticket-events.test.ts`, `tests/unit/main/environment/environment-watch.test.ts`, `tests/unit/main/ipc/plugins/extension-switch-events.test.ts`. In der Oberfläche `fakeApi().emitEvent(name, nutzlast)`.
4. **Doku:** eine Zeile in der Tabelle „Woher jedes Ereignis kommt“ in `docs/ereignisse.md` (Ereignis, Erweiterung `core`, Stelle mit Funktion, Wann). Dann den Katalog dort und das Typenpaket neu schreiben:

   ```sh
   MINIMAP_EVENTS_DOC=write npx vitest run --project node tests/unit/main/ipc/event-catalog-doc.test.ts
   MINIMAP_API_TYPES=write npx vitest run --project lint tests/lint/typenpaket.test.ts
   ```

5. **`docs/breaking-changes.md`:** ein Absatz unter „Erweiterungs-API“, nach dem letzten Absatz mit Stand: fett ein Titel, dahinter Ticket und Datum in Klammern, dann was neu ist, etwa „**Ereignis beim Archivieren** (workflow/12, Stand 20. Dezember 2026): Neu ist `ticket.archived` (`environment`, `ticket`): …“. Ein geänderter Name oder eine geänderte Nutzlast bricht Abonnenten und Leser des Journals: Dann steht der Bruch auch unter „Liste der Brüche“, mit dem Weg, wie alte Zeilen gelesen werden.

Hören: `api.events.on('bereich.was-geschah', (event) => …)` im Store; `event.payload` hat den Typ aus dem Schema.

### Ereignis einer Kern-Erweiterung

1. **Definition** in ihrer Einheit, nicht unter `src/shared/contract/events/`: Eintrag `coreEvent('<id>.was-geschah', 'An English sentence on what happened.', { feld: schema }, { feld: 'beispiel' })` (mit Beispiel wie beim Kern; mit `defineEvents` unter `example`, ohne leitet es eines aus den Feldern ab) in `events` ihrer Daten (`src/shared/plugins/<id>/index.ts`, `definePlugin`). Der erste Teil des Namens ist ihre `id`; sonst scheitert `definePlugin` beim Übersetzen. Dieselben Regeln für Satz und Nutzlast wie beim Kern. `tests/lint/ereignisse-der-erweiterungen.test.ts` prüft jeden Eintrag von `corePlugins`.
2. **Herkunft:** eine Stelle in ihrem Haupt-Teil (`src/main/ipc/plugins/<id>/`): `scope.publish('<id>.was-geschah', nutzlast)` mit dem `scope` aus `provides(parts, used, scope)`. Zurück kommt `{ id }` oder ein Grund (`not-own`, `unknown-event`, `invalid-payload`, `not-running`); abgeschaltet meldet sie nichts. Nie `EventSink.publish`: Der nimmt nur Ereignisse des Kerns. Dazu die Zeile in `ORIGINS` in `tests/support/event-origins.ts` (geprüft von `tests/lint/ereignisse-des-kerns.test.ts`) mit ihrer `id`: `'<id>.was-geschah': ['<id>', 'src/main/ipc/plugins/<id>/<datei>.ts']`.
3. **Test** des Haupt-Teils mit demselben Ersatz: `recordingEvents()` als `events` beim Start, dann `expectEvent`.

   ```ts
   const events = recordingEvents()
   routeHarness<Page>((router) => {
     switchMainPlugins([<id>Main], router, parts, log, { settings, events })
   })
   // … Zustand wechseln lassen …
   expectEvent(events, '<id>.was-geschah', { feld: wert })
   ```

   `mainPluginStarter(liste, router, parts, log, { events })` aus `src/main/ipc/plugins/define.ts` nimmt den Ersatz ebenso. Beispiel mit der Probe `tests/support/event-probe.ts` (Ereignis `probe.done`): `tests/unit/main/ipc/plugins/recording-events.fake.test.ts`, „Haupt-Teil einer Kern-Erweiterung mit dem Ersatz“. Die Probe braucht `vi.mock('@src/shared/plugins', async () => (await import('@tests/support/event-probe')).withEventProbe())`; weil sie nicht in den Typen des Katalogs steht, braucht `expectEvent` dort `'probe.done' as never`. Eine echte Kern-Erweiterung steht schon in `corePlugins` und braucht weder `vi.mock` noch `as never`.
4. **Doku:** die Zeile in der Tabelle „Woher jedes Ereignis kommt“ in `docs/ereignisse.md` mit ihrer `id` in der Spalte „Erweiterung“; Katalog und Typenpaket neu schreiben, mit denselben zwei Befehlen wie beim Kern.
5. **`docs/breaking-changes.md`:** ein Absatz unter „Erweiterungs-API“ wie beim Kern, mit der `id` der Erweiterung im Titel.

### Eigenes Ereignis einer Nutzer-Erweiterung

Es steht nicht im Katalog des Kerns: Der Kern kennt es erst zur Laufzeit aus ihrem Manifest (Referenz: [erweiterungs-api.md](../erweiterungs-api.md#eigene-ereignisse-erweiterungen16-q32)).

1. **Definition** in ihrem Manifest `extension.json` unter `events`, je Ereignis ohne `ext.<id>.` davor: `"events": { "gezaehlt": { "title": "counted", "payload": { "ticket": { "type": "id" }, "art": { "type": "choice", "options": ["offen", "alle"] } } } }`. `title` ist ein Schlüssel ihrer `messages`; ein Feld ist `{ "type": "id" }` oder `{ "type": "choice", "options": [...] }`, höchstens 20 Felder (Schema: `events` in `src/shared/extension-api/manifest.ts`).
2. **Herkunft:** ihr Bündel sendet `api.events.publish('ext.<id>.gezaehlt', { ticket, art })`; zurück kommt `{ id }` oder ein Grund aus `PublishReason`. Keine Zeile in `ORIGINS`: Den Kern betritt jedes solche Ereignis an einer Stelle, `src/main/ipc/plugins/extension-events.ts` (prüft Absender, Manifest und Nutzlast) und von dort `publishOwn` am Sink; diese Stelle hält `tests/lint/ereignisse-des-kerns.test.ts` fest.
3. **Test:** Das Bündel prüft ihr Autor. Im Kern derselbe Ersatz als Sink der Prüfung, mit dem Manifest aus `readManifest`:

   ```ts
   const sink = recordingEvents('b')
   const catalog = createExtensionEvents({ running: () => [manifest], runningFor: async () => manifest, sink })
   await catalog.publish(host, { extension: 'zaehler', name: 'ext.zaehler.gezaehlt', payload })
   expectEvent(sink, 'ext.zaehler.gezaehlt', { art: 'offen' })
   ```

   Der Ersatz prüft dabei die Hülle eigener Ereignisse (`extEventSchema` in `src/shared/contract/events/extension.ts`). Beispiel: `tests/unit/main/ipc/plugins/extension-events.test.ts`; über die API der Erweiterung `tests/unit/shared/extension-api/own-events.test.ts`.
4. **Doku:** keine Zeile in `docs/ereignisse.md` und kein neu geschriebener Katalog; das Manifest ist die Doku, ihr Autor beschreibt das Ereignis bei der Erweiterung.
5. **`docs/breaking-changes.md`:** nur, wenn sich in Minimap etwas für alle eigenen Ereignisse ändert (Form von `events` im Manifest, Hülle, `PublishReason`): ein Absatz unter „Erweiterungs-API“ mit dem Weg für bestehende Erweiterungen. Ändert eine Erweiterung den Namen oder die Nutzlast ihres eigenen Ereignisses, bricht das die Erweiterungen, die es mit `uses` abonnieren; das steht bei ihr, nicht hier.

## Neuer Bereich

Zusätzlich: neue Datei in `src/shared/contract/`, eingetragen in `contract` in `src/shared/contract/index.ts`; neue Datei in `src/main/ipc/routes/` mit `router.area(bereich, { … })`, aufgerufen in `routeAll` in `src/main/ipc/routes/all.ts`. Einen Bereich, den `routeAll` nicht aufruft, meldet `tests/unit/main/ipc/routes/coverage.test.ts`.

## Tests

- Route: `tests/unit/main/ipc/routes/`. Routen laufen im Test auf dem echten Router: `routeHarness` aus `tests/support/route-harness.ts`, dann `call(eintrag, eingabe, fenster)` oder `send(…)`; Eingabe und Ergebnis prüft er gegen den Vertrag, ein falsches Ergebnis wirft. Beispiele `tests/unit/main/ipc/routes/clipboard.test.ts` und `tests/unit/main/ipc/routes/workflow.test.ts`.
- Logik: unter `tests/unit/main/` am Ort des Moduls; Store- und Komponententests nehmen die Fake-API (`tests/unit/fake-api.ts`, im Test `fakeApi()` aus `tests/unit/api-module.ts`), nie `vi.mock` für `app/api` (ESLint, testing/29). Antworten mit `fakeApi().answer(eintrag, fn)`: Der Fake-Transport prüft sie gegen den Vertrag (Beispiel `tests/unit/renderer/src/stores/environment.node.test.ts`); `mockResolvedValue` an einer Funktion umgeht die Prüfung. Ereignisse mit `api.emit('sessions.changed', …)`, eines mit Schlüssel mit `api.emitFor('terminal.data', terminalId, …)`.
- Kanalname: `tests/unit/shared/contract/channels.test.ts` prüft die Form `bereich.eintrag` in kebab-case. Das Manifest (`tests/unit/main/ipc/contract-manifest.test.ts`) prüft, dass sich jeder Eintrag in JSON Schema umwandeln lässt, ohne feste Zahl.
