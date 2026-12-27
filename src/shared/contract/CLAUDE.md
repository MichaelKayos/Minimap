# Vertrag zwischen Oberfläche und Hauptprozess: Regeln und Fallen

Schritt für Schritt: [docs/howto/anfrage-oder-ereignis.md](../../../docs/howto/anfrage-oder-ereignis.md) (Anfrage, Nachricht, Ereignis, neuer Bereich, Tests). Gründe: [ADR 0002](../../../docs/adr/0002-valibot-fuer-den-ipc-vertrag.md), [ADR 0014](../../../docs/adr/0014-ausgaben-und-ereignisse-als-schemas.md), [ADR 0015](../../../docs/adr/0015-hauptprozess-als-duenne-schicht.md). Lage im Ganzen: [docs/architecture.md](../../../docs/architecture.md).

## Anfrage, Nachricht oder Ereignis

Die Regel steht im Kopf von `src/shared/contract/define.ts`; nicht abweichen, nicht hier wiederholen. Kurz zur Wahl: Zeigt die Oberfläche das Ergebnis oder wartet darauf, ist es eine Anfrage. Falle: `explorer.showMenu` war einmal Anfrage und zweimal Nachricht; seit dem Aufräumen gilt eine Art je Fall. Quelle: Commit `f19a88f2`, `.scratch/architecture/issues/68-vertrag-aufraeumen.md`.

## Regeln für Änderungen

- `src/shared/contract/` importiert nur aus `src/shared`. Kein Node, kein Electron (siehe Tabelle in `docs/architecture.md`).
- Jede Eingabe hat Grenzen (`v.maxLength`, `v.maxItems` …), jedes Ergebnis und Ereignis einen Aufbau. Eingaben prüft der Router immer, auch im ausgelieferten Build (ADR 0002). Steht der Typ in `src/shared`, bindet `schemaOf<T>()` das Schema daran, nie `v.GenericSchema<T>` (das ließe ein Feld still fallen).
- `v.object`, nie `v.strictObject`: Der Router gibt dem Handler nur die Felder des Schemas; ein Feld zu viel darf nicht scheitern. Quelle: ADR 0014, Ticket `.scratch/architecture/issues/66-ausgaben-und-ereignisse-als-schemas.md` (eine Stelle blieb zunächst `strictObject`, das Review holte sie zurück).
- Kanalname `bereich.eintrag`, beide in kebab-case und einmalig; `tests/unit/shared/contract/channels.test.ts` prüft das.
- Nichts je Eintrag außerhalb des Vertrags: `createApi` (`client.ts`), `MinimapApi` (`index.ts`), die Fake-API und das Manifest entstehen in einer Schleife über `contract` (architecture/95). Keine Liste von Einträgen an zweiter Stelle; wer alle braucht, nimmt `contractEntries` aus `index.ts`.
- Route je Bereich mit `router.area(bereich, { name: handler })`: Ein Eintrag ohne Handler scheitert beim Übersetzen (Probe in architecture/95).
- Wer einen Eintrag rufen darf, steht an ihm: `clients` (Vorgabe nur `window`, architecture/113, ADR 0024). Eine Freigabe für `extension-host` oder `local` braucht einen Grund aus API v1 (erweiterungen/09); `terminal.*` und `shell.*` nie (Q5, eine Ausnahme bräuchte einen eigenen ADR).
- Ändert ein Eintrag nichts im Backend (liest, oder bedient nur das Fenster und seine Fläche), bekommt er `reads: true`. Nur diese darf eine Komponente rufen; `eslint.config.js` (`componentApi`) und `tests/lint/komponenten-ohne-schreiben.test.ts` lesen die Marke. Ohne Marke gilt er als ändernd.
- Ereignisse des Katalogs (erweiterungen/14, ADR 0027) stehen in `events/` und entstehen mit `coreEvent`, nicht mit `event`; Regeln und Stelle im Kern prüft `tests/lint/ereignisse-des-kerns.test.ts`. Rezept: Abschnitt „Ereignis des Katalogs“ in `docs/howto/anfrage-oder-ereignis.md`.
- Jeder Kanal `event()` hat eine Klasse `role` (`state`, `stream`, `command`, architecture/135); ein Signal „lies neu“ ist keine, sondern ein Ereignis des Katalogs. Regeln: `docs/ereignisse.md`, Abschnitt „Kanäle neben dem Katalog“; Prüfung `tests/lint/kanalklassen.test.ts`.
- Ereignis je Wert: `event(kanal, schema, { key: 'terminalId' })` (Terminals, terminal/77), `{ key: 'connection' }` (`terminal.opened`) oder `{ key: 'sessionId' }`; der Client ordnet nach dem Feld zu (`by-key.ts`), je Wert gilt die letzte Anmeldung.
- Was der Transport zusagt (sofortiges Anmelden, geordnete Leitung, Fehlerform): Kommentar an `Transport`, Quelle `.scratch/architecture/issues/59-transport-zusagen-fehlerform-konformitaet.md`.
- Rahmen für Verbindungen ohne Fenster (`hello`/`welcome`/`req`/`res`/`err`/`msg`/`evt`) stehen in `frames.ts`, die Clientseite in `frame-transport.ts` (architecture/114, ADR 0024). Eine Änderung an einem Rahmen erhöht `PROTOCOL`; ein neuer Grund zum Schließen kommt in `CLOSE_REASONS`. Über einen MessagePort gehen Rahmen in der Hülle `{ frame }` und der Grund als letzte Nachricht `{ close }` (`message-port.ts`, architecture/115); beide Seiten nutzen `portStream`, keine eigene Hülle daneben.

## Bekannte Fallen

- **Ein falsches Ergebnis oder Ereignis fällt im ausgelieferten Build nicht auf.** Geprüft wird es im Fake-Transport, in Vitest (`checkOutgoing` in `src/main/page/outgoing.ts` wirft), im Entwicklungs-Build (Protokoll, die Nachricht geht trotzdem hinaus) und im E2E-Build (Protokoll; `tests/e2e/run.mjs` lässt die Stufe scheitern). Route im Test über `tests/support/route-harness.ts`, Ereignis mit `api.emit(…)` in einem Test der Oberfläche. Quelle: ADR 0014, Ticket 125 (Commit `57c4cb33`), testing/29.
- **Fehler als Daten, nicht als Text.** Ein Dateifehler geht als `{ reason, entry }` über den Vertrag (`fileProblemFields` in `values.ts`), nie als Text wie `"locked: <pfad>"` und nie als Meldung des Systems; die Oberfläche übersetzt ihn mit `fileProblemText` (`src/shared/file-problem.ts`). Ein neuer Eintrag mit Fehlerfall liefert einen Grund, keinen Satz. Muster in `docs/architecture.md`, Abschnitt „Fehler und Ergebnisse“. Quelle: `.scratch/reliability/issues/09-fehler-von-anfragen.md`, Review `docs/review/foundation-review-2.md` 3.5.
