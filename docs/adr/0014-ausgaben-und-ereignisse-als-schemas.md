# Ausgaben und Ereignisse als Schemas

Folgt auf [ADR 0002](0002-valibot-fuer-den-ipc-vertrag.md) und ersetzt dort den Absatz über Antworten und Ereignisse. Jeder Eintrag des Vertrags (`src/shared/contract/`) beschreibt jetzt beide Richtungen mit einem Schema aus Valibot: die Eingabe der Oberfläche, das Ergebnis einer Anfrage und den Wert eines Ereignisses. `request(channel, { in, out })` und `event(channel, value)` nehmen Schemas, die Typen kommen aus `v.InferOutput`; `type<T>()` gibt es nicht mehr (architecture/66, Abschnitt 4.4 im [Review](../review/foundation-review.md)).

**Warum.** ADR 0002 ließ Ergebnisse und Ereignisse ungeprüft, weil beide Seiten aus demselben Build kommen. Mit einem Backend in Rust gilt das nicht mehr, und ohne Beschreibung zur Laufzeit ließe sich die größere Hälfte des Vertrags weder als Manifest ausgeben noch in Tests prüfen. Später alle Einträge auf einmal umzustellen wäre ein großer Schritt; jetzt kostet es wenig und lässt schon den Fake-Transport prüfen, was der Hauptprozess schickt.

**Was wo geprüft wird.**

- *Eingaben* prüft der Router im Hauptprozess, immer, auch im ausgelieferten Build (ADR 0002, A13). Er gibt dem Handler die geprüfte Ausgabe des Schemas weiter.
- *Ergebnisse und Ereignisse* prüft der Auslieferungsweg nicht: Die Oberfläche vertraut dem Hauptprozess, daran ändert sich nichts, und ein großes Ereignis (Stand des Boards, Vorschau bis 20 MiB) soll im ausgelieferten Build nicht zusätzlich durchlaufen werden. Geprüft wird
  - im Fake-Transport (`tests/support/fake-transport.ts`): Ein Ergebnis, das nicht passt, lehnt die Anfrage ab; ein Ereignis, das nicht passt, wirft bei `emit`. So prüfen die Tests der Oberfläche und `npm run test:web` ihre Testdaten gegen den Vertrag;
  - im Entwicklungs-Build und in Vitest (`import.meta.env.DEV`): Router und `publish` im Hauptprozess (`src/main/page/outgoing.ts`) protokollieren, was nicht passt, und schicken es trotzdem. Ein Fehler im Entwicklungs-Build soll auffallen, aber die App nicht anhalten. Tests der Routen, die den echten Router nutzen, sehen das im Protokoll; Tests mit eigenem Router prüfen nicht.
  - *Nachtrag testing/29 (10. Dezember 2026):* `checkOutgoing` hat eine Art je Build. In Vitest wirft eine Abweichung, damit ein Test scheitert; Routen laufen im Test über `tests/support/route-harness.ts` auf dem echten Router, eigene Router gibt es nicht mehr. Im E2E-Build ist die Prüfung an und protokolliert; `tests/e2e/run.mjs` lässt die Stufe scheitern, sobald der Hauptprozess eine Abweichung meldete. Der Entwicklungs-Build protokolliert weiter, der ausgelieferte prüft nicht.
- Ein *Manifest* in JSON Schema (`tests/support/contract-manifest.ts`, mit `@valibot/to-json-schema` als devDependency) zeigt, dass sich jeder Eintrag beschreiben lässt. Es ist eine Prüfung, kein Codegen. Was JSON Schema nicht kennt, steht als Beschreibung darin: kein Wert, Bytes (`Uint8Array`), eigene Prüfungen mit `v.check`.

**Schema und Typ in `src/shared`.** Die Typen der Ergebnisse (`Session`, `WorkflowSnapshot` …) bleiben, wo sie stehen. Ein Schema dafür entsteht mit `schemaOf<T>()(…)` aus `define.ts`: Der Übersetzer prüft, dass das Schema genau diesen Typ beschreibt, kein Feld mehr und keins weniger, auch kein optionales. Ändert sich der Typ, scheitert `npm run check`, bis das Schema folgt. Ergebnisse beschreiben nur den Aufbau, ohne die Obergrenzen der Eingaben; wo ein Ergebnis eine Eingabe zurückgibt (die Workflow-Konfiguration), gilt deren Schema.

**`v.strictObject` nirgends.** Der Vertrag nutzt `v.object`, in beide Richtungen. Begründung:

- Eingaben: `v.object` entfernt unbekannte Felder; der Router gibt dem Handler nur die Ausgabe des Schemas. Ein Handler sieht also nie mehr, als der Vertrag nennt, wie bei `v.strictObject`. Eine Seite, die ein Objekt mit weiteren Feldern schickt (etwa den ganzen Stand eines Stores), scheitert dafür nicht im ausgelieferten Build.
- Ergebnisse und Ereignisse: TypeScript lässt zu, dass der Hauptprozess ein Objekt mit mehr Feldern schickt, als der Typ nennt. Streng geprüft würde daraus ein Fehler, der nur im Entwicklungs-Build auffällt.
- Ein Backend in Rust (serde) übergeht unbekannte Felder ebenfalls, solange man es nicht anders verlangt.

Die fünf Stellen mit `v.strictObject` (`app.ts`: Fehlerbericht, Stelle des Menüs, Link, Reiter der Seitenleiste – heute die Ribbon-Bereiche in `src/shared/ribbon-areas.ts`, app-rahmen/64; `workflow.ts`: eingeklappte Abschnitte des Backlogs) sind darum `v.object`. Der Test zu app-rahmen/28 prüft jetzt, dass ein weiteres Feld nicht beim Handler ankommt, statt dass die Eingabe abgewiesen wird.

**Nachtrag architecture/95 (10. Dezember 2026): Ableiten statt schreiben.** Der Vertrag ist die einzige Liste seiner Einträge. `createApi`, `MinimapApi`, die Fake-API (`tests/unit/fake-api.ts`) und das Manifest entstehen in einer Schleife über `contract`; der Test des Manifests prüft, dass sich jeder Eintrag umwandeln lässt, ohne feste Zahl. Was vorher daneben von Hand stand, steht jetzt am Eintrag:

- *Schlüssel*: `event(kanal, schema, { key: 'sessionId' })` ordnet je Session zu (`onData(sessionId, …)`); ohne Wert gilt die Anmeldung für jedes Ereignis. Der Schlüssel muss ein Feld mit Text sein, sonst scheitert der Übersetzer.
- *Lesend oder ändernd*: `reads: true` an Anfrage oder Nachricht, ohne Marke ändernd. Die Lint-Regel für Komponenten (`componentApi` in `eslint.config.js`, lädt den Vertrag mit `runnerImport` aus Vite) und ihr Test lesen diese Marke statt einer eigenen Liste.
- *Handler*: `router.area(contract.git, { … })` verlangt je Anfrage und Nachricht genau einen Handler unter dem Namen des Eintrags; ein fehlender ist ein Fehler des Übersetzers.

`schemaOf` gilt an jeder Stelle, die ein Schema an einen Typ aus `src/shared` bindet; `v.GenericSchema<T>` als Annotation nicht mehr, weil ein zusätzliches Feld der Eingabe dort still wegfiele. Eine Abweichung nennt die Felder (`exit.code`). `FailureKind` steht einmal (`FAILURE_KINDS` in `src/shared/failure.ts`), Typ und Schema kommen daraus. `ready()` gehört nicht mehr zu `MinimapApi`: Anfragen warten ohnehin selbst, bis jede Anmeldung gilt.

**Offen.** `v.instance(Uint8Array)` in der Eingabe von `workflow.createTicket` bleibt bis architecture/48. Bytes in Ergebnissen erkennt `bytes` (`values.ts`) am Typ-Kennzeichen statt mit `instanceof`, weil eine Kopie über `contextBridge` oder `structuredClone` aus einem anderen Realm kommen kann.

Entschieden am 9. Dezember 2026.

**Nachtrag (erweiterungen/17, 17. Dezember 2026).** Das Manifest liegt jetzt unter `src/shared/contract/manifest.ts`: Die MCP-Werkzeuge `describe_api` und `list_events` liefern daraus die API v1 und den Ereigniskatalog als Daten. `@valibot/to-json-schema` steht dafür unter `dependencies`.

**Nachtrag (Spec-Review P1-9, 18. Dezember 2026).** Die Werkzeuge laufen auch im ausgelieferten Paket. Der MCP-Prozess ist das Programm der App mit dem Startschalter `--minimap-mcp-server=<art>`, nicht mehr Electron als Node mit eigenem Skript (`ELECTRON_RUN_AS_NODE`), das die Fuse `runAsNode` im Paket verbietet. Die Fuse bleibt aus: Der Schalter startet nur den festen Code der App. Erwogen und verworfen: ein mitgeliefertes Node-Skript mit einem gefundenen Node des Systems (ob es eines gibt, weiß die App nicht, und `describe_api` wie `list_events` sollen ohne Node gehen). `build_extension` dagegen nimmt `node` aus `PATH` (sonst `node-missing`), weil ein Bau Code aus dem Ordner ausführt. Einzelheiten in [erweiterungs-api.md](../erweiterungs-api.md#werkzeuge-für-agenten-über-mcp-erweiterungen17-q35-q36).
