# Effect für Minimap? Bewertung

Stand: 10. Dezember 2026, Branch `feature/fundament` (nach technik/167, technik/173). Nur gelesen, nichts geändert.

## Kurzempfehlung

Effect als Bibliothek **nicht einführen**. Die Probleme, die Effect löst (Fehler im Typ, Abhängigkeiten, Ressourcen-Abbau, Abbruch, Wiederholung), hat Minimap bereits mit kleinen, eigenen Mitteln gelöst, und zwar so, wie es die eigenen Leitlinien verlangen: Ergebnisse statt Ausnahmen (`Refused<R>`, `{ ok, failure }`), Zusammenbau von Hand (`compose`), eine Besitzliste (`own`/`dispose`), reine Zustandsmaschinen mit Zeit als Ereignis. Effect würde jede Datei im Hauptprozess (ca. 18.200 Zeilen) und Teile von `src/shared` in ein anderes Programmiermodell ziehen, mit Valibot konkurrieren (ADR 0002/0014), dem Ziel „Backend tauschbar, Entscheidungen als reine Funktionen mit sprachneutralen Fixtures“ (ADR 0015) entgegenlaufen und die Messlatte „weniger Handgriffe je Änderung“ verschlechtern; der Plan schließt einen DI-Container ausdrücklich aus. Lohnend sind höchstens zwei, drei **Ideen ohne Abhängigkeit**: ein gemeinsames Besitz-Primitiv („Scope“) für Hauptprozess und Fensterbereiche, Vues eigenes `effectScope`/`onScopeDispose` für Paket 3.8 und eine Ratsche, die die alten `*Result`-Formen nur noch fallen lässt.

## Effect in Kürze (Primärquellen)

- Kerntyp `Effect<A, E, R>`: Erfolg `A`, erwarteter Fehler `E` im Typ, Anforderungen `R` (Services). Dazu Context/Layer (Abhängigkeiten), Scope/`acquireRelease` (Abbau rückwärts, auch bei Abbruch), Fibers mit Interruption, Schedule (Retry/Repeat), Stream, Schema, Observability, Platform. Übersicht: [effect.website/docs](https://effect.website/docs/getting-started/introduction/).
- Scope: Finalizer laufen „in reverse order of how they were added“; Erwerb in `acquireRelease` ist nicht unterbrechbar; Schließen eines Scopes unterbricht laufende Aufgaben darin nicht von selbst ([Scope](https://effect.website/docs/resource-management/scope/), Seite für v3).
- Version: Effect 4.0 stabil seit 30. September 2026, 4.1 am 20. Oktober 2026; Fehlerbehebungen für 4.x bis mindestens September 2029 ([InfoQ](https://infoq.com/news/2026/11/effect-4-0-release)). v3 im Feature-Freeze ([v4-Beta-Post](https://effect.website/blog/releases/effect/40-beta)).
- Größe: minimales Programm mit Effect, Stream und Schema laut Team 7,1 kB statt 35,6 kB in 3.x (InfoQ); im Beta-Post „about 20 kB in v4“ für ein typisches Programm. Zahlen des Projekts selbst, nicht unabhängig nachgemessen (InfoQ; [stork.ai](https://www.stork.ai/blog/effect-40-is-powerfuland-riskier-than-it-looks)). `Micro` als kleine Variante ab 5 kB gz, ohne Layer, Ref, Queue ([Micro](https://effect.website/docs/micro/new-users/)).
- Stabilität: Module unter `effect/unstable/*` (17 laut Beta-Post, im Migrationsleitfaden u. a. `process`, `rpc`, `http`, `jsonschema`, `schema`, `workers`) dürfen in Minor-Versionen brechen; mehrere Module gingen in 4.0 ohne Stabilitätsmarke hinaus und wurden in 4.0.1/4.0.2 nachgezogen (InfoQ). v3→v4 benennt Kern-APIs um, etwa `Context.Tag` → `Context.Service`, `FiberRef` → `Context.Reference`, `Runtime<R>` entfällt ([MIGRATION.md](https://raw.githubusercontent.com/Effect-TS/effect-smol/main/MIGRATION.md)).

Folge für Agenten: Viel Beispielcode im Netz und in Trainingsdaten ist v3. Ein Agent schreibt leicht v3-APIs in ein v4-Projekt; das ist für dieses Repo, das stark mit Agenten arbeitet, ein echter Kostenpunkt.

## Bewertung je Konzept

| Konzept | heute in Minimap | Nutzen durch Effect | Kosten | Empfehlung |
|---|---|---|---|---|
| Fehlerkanal `E` im Typ | Ergebnisse statt Ausnahmen: `Refused<R>` mit geschlossener Menge `FileReason` (`src/main/ports/environment-files.ts:64`, `:78`, `:139`), Aktionen `{ ok: false, failure }` mit `FailureKind` (`src/shared/failure.ts:5-35`); Ausnahme nur für „darf nicht vorkommen“ (`Failed`, `failure.ts:53`) bis `ipcError`/`remoteFailure` (`failure.ts:89`, `:99`). Muster beschrieben in `docs/architecture.md:91-101`. Schwäche: 22 `*Result`-Typen in vier Formen (Review 2, Abschnitt 7), Umbau „bei Berührung“. | Fehler laufen automatisch durch Kompositionen, ohne `if ('reason' in r) return r`; `catchTag` je Art. | Jede Funktion, die ein Ergebnis weiterreicht, wird Effect-Code (Generatoren oder `pipe`); Grenze zu IPC, Vue und Pinia braucht `runPromise` an jeder Stelle; `Failed`-Weg über `contextBridge` bleibt trotzdem nötig (Klasse geht verloren, `failure.ts:63-68`). | **Idee schon übernommen.** Kein Wechsel; die alten Formen per Ratsche abbauen (Vorschlag A). |
| Services, Context, Layer | Zusammenbau von Hand: `AppParts` (`src/main/app/compose.ts:64`), echte Teile in `src/main/app/host-parts.ts:30-50`, E2E ersetzt die Plattform, Unit-Test alle Teile. Kein Setter auf Modulebene (ADR 0015). Abhängigkeiten im Typ als Parameter, oft schmal: `Pick<EnvironmentFiles, 'readText' \| 'writeText'>` (`src/main/adapters/node-files/update.ts:83`). | Anforderungen im Typ `R`, Prüfung „alles bereitgestellt“ durch den Übersetzer, Memoisierung von Layern. | Genau der DI-Container, den der Plan ausschließt (`.scratch/technik/specs/politur.md:710`). Mehr Handgriffe je neuem Port (Tag + Layer + provide) gegen das Ziel „Neuer Port mit Adapter: 5“ (`politur.md`, Messlatte). Was Effect bietet, liefert TypeScript hier schon: Fehlt ein Teil in `AppParts`, scheitert die Typprüfung. | **Nicht.** |
| Scope, `acquireRelease`, Finalizer | Eine Besitzliste: `createLifecycle().own()` gibt rückwärts frei, `own` nach dem Abbau gibt sofort frei, `quitSteps()` mit `shutdown` (`src/main/app/lifecycle.ts:43-72`); `disposeAll` fängt je Eintrag und protokolliert (`src/main/lifecycle/dispose-all.ts:8-19`); Fensterbereich mit eigenem `own`/`disown` und denselben Regeln (`src/main/page/window-scope.ts:13-45`), `WindowPart` für „einmal je Fenster“ (`:48-62`). | Garantierter Abbau auch bei Abbruch; Kind-Scopes; Exit-Wert im Finalizer. | Für den Ist-Zustand gering; der Gewinn bräuchte das ganze Effect-Modell. | **Idee ohne Bibliothek:** `own`/`dispose` einmal implementieren, Fensterbereich als Kind-Scope (Vorschlag B). In der Oberfläche Vues `effectScope`/`onScopeDispose` nutzen, das bereits verwendet wird (`src/renderer/src/composables/use-window-key.ts:38`, `use-overlay.ts:30`) (Vorschlag C). |
| Fibers, Interruption, strukturierte Nebenläufigkeit | `follow`/`poll` (`src/shared/util/follow.ts:58-146`, `:191-244`): ein Lesen zur Zeit, veraltet-Marke, `generation` gegen alte Ergebnisse, `close()`. Terminal-Lebenszyklus als reine Zustandsmaschine, Zeitgeber als Wirkung, Ablauf als Ereignis, Fälle als JSON (`src/shared/terminal/terminal-lifecycle.ts:1-13`, `fixtures/terminal-lifecycle/cases.json`). `AbortController` nur an zwei Stellen (`src/main/explorer/file-search.ts:40`, `src/main/sessions/new-session.ts:79`). | Abbruch, der automatisch durch alle Ebenen läuft; `race`, `timeout`, Fork/Join mit Aufräumen. | Die Zustandsmaschine ist bewusst ohne Laufzeit gebaut, damit eine zweite Implementierung (Rust, ADR 0001/0015) dieselben Fixtures besteht. Effect-Fibers würden die Entscheidung wieder an eine TS-Laufzeit binden. Kein Befund im Review, dass fehlender Abbruch heute Fehler macht. | **Nicht.** Die reine Zustandsmaschine ist für das Ziel des Projekts besser als Fibers. |
| Schedule, Retry, Timeout | Vier Schleifen mit verschiedener Bedeutung: Umbenennen unter Windows bei `EBUSY` asynchron, mit neuer Prüfung von `expect` vor jedem Versuch (`src/main/adapters/node-files/write.ts:123-138`), dasselbe synchron mit `Atomics.wait`, damit die Reihenfolge bleibt (`src/main/adapters/app-data/json-file.ts:58-74`), optimistisches Neulesen (`update.ts:83-95`), Nummernvergabe (`src/main/workflow/write-ticket.ts:233`). Fristen: `bounded` beim Beenden (`src/main/app/quit-flow.ts:74-84`), `Promise.race` beim Abfluss der Terminals (`src/main/app/quit-drain.ts:37`). Rückfall-Abstände in `pollDelay` (`follow.ts:159-162`). | Ein deklarativer Ausdruck je Regel (`Schedule.spaced`, `exponential`, `recurs`). | Die Schleifen sind je 5–15 Zeilen und tragen Bedingungen, die ein Schedule nicht ausdrückt (Prüfung vor jedem Versuch, synchrones Warten). Ein Combinator würde kaum Zeilen sparen. | **Nicht.** |
| Schema | Valibot im Vertrag in beide Richtungen (ADR 0002, ADR 0014), `schemaOf<T>()` prüft Schema gegen Typ (`src/shared/contract/define.ts:89`); gespeicherte Dateien mit Valibot und Vorgabewerten (technik/173, `architecture.md:95`); Manifest als JSON Schema; Marken mit `v.brand` geplant (2.11, `politur.md:448`). | Encode/Decode in beide Richtungen, Fehlerbäume. | Zweite Schema-Bibliothek oder Umbau des ganzen Vertrags; Effect Schema ist größer als die wenigen Valibot-Funktionen, die gebündelt werden (Grund von ADR 0002); Rust-Backend braucht ohnehin JSON Schema/serde. | **Nicht.** |
| Stream | Terminal-Ausgabe über PTY-Port und `terminal-output.ts`; Leistungsvertrag als Zählung geplant (5.6, `politur.md:668`). | Gegendruck, Pipelines. | Gegendruck ist eine offene Produktfrage (`terminal/21`), erst messen (5.1); dafür braucht es keine Bibliothek. | **Nicht.** |
| Observability (Spans, Tracing) | Ein Protokoll je Prozess mit Operationsnamen (`log.error('Start der App', …)`), Startbericht. | Spans über Fiber-Grenzen. | Kein Bedarf benannt; lokale Absturzberichte (4.3) sind ein anderes Thema. | **Nicht.** |
| Platform (FS, Prozess, Terminal) | Eigene Ports mit geschlossenen Gründen, Konformitätssuiten, Fixtures (`architecture.md:106`). | Fertige Adapter. | Die Ports sagen, *was* Minimap braucht (sichere Pfade, kein Folgen von Verweisen, Versionen per SHA-256); fremde Adapter passen nicht. `effect/unstable/process` ist instabil. | **Nicht.** |
| Testbarkeit (TestClock, Layer-Ersatz) | Zeit als Parameter in Entscheidungen (ADR 0015), Ersatzteile in `tests/fakes/`, Fake-Transport gegen den Vertrag. | Virtuelle Uhr, Ersatz-Layer. | Gleichwertig vorhanden. | **Nicht.** |

### Querschnittskosten einer Einführung

- **Größe:** Kein Ausschlussgrund. Effect 4 liegt laut Projekt bei 7–20 kB; der Einstieg der Oberfläche hat heute 1,74 MB (`politur.md`, 3.12). Im Hauptprozess spielt die Größe keine Rolle.
- **Umbau:** Ohne flächigen Umbau kein Gewinn. Effect zahlt sich aus, wenn Fehler und Abhängigkeiten durch viele Ebenen laufen; mit einer Insel bleibt nur eine zweite Art, async Code zu schreiben (340 `async` im Hauptprozess).
- **Lernkurve, Agenten:** Generatoren (`Effect.gen`, `yield*`), `pipe`, drei Typparameter, Laufzeit an den Rändern; v3/v4-Umbenennungen. Der Plan misst „Probe ohne Vorwissen“ (Rezept-Proben mit Unteragenten, technik/160); Effect würde diese Proben teurer machen.
- **Debugging:** Fehler entstehen in einer Fiber-Laufzeit; Stacktraces zeigen die Laufzeit, Effect ergänzt eigene Spans. Bei einfachen `async`-Funktionen sieht man heute den Aufrufer direkt.
- **Vue, Pinia:** Vue hat eigene Reaktivität und einen eigenen Scope (`effectScope`). Effect in Stores hieße `runPromise` an jeder Aktion; kein Gewinn gegenüber `async`.
- **Werkzeuge:** Neue Zone/`allowedModules` in `eslint.config.js` und `.fallowrc.jsonc`; fallow meldet bei Effect-Code nichts Besonderes, aber die Komplexitäts- und CRAP-Werte von Generator-Code sind schwerer zu lesen.
- **Rust-Option (ADR 0001/0015):** Entscheidungen in `src/shared` sind reine Funktionen mit JSON-Fixtures, damit ein anderes Backend sie nachbauen kann. Effect-Code ist an die TS-Laufzeit gebunden. Das Ergebnis-Muster (`reason` aus geschlossener Menge) entspricht dagegen schon Rusts `Result<T, E>` mit Enum.

## Vorschläge für den Ausblick (Wellen 3–5)

Alle ohne neue Abhängigkeit. Nur A und B sind kleine eigene Pakete; C ist eine Präzisierung von 3.8.

### A. Ratsche für alte Ergebnisformen (passt zu 3.11 oder als S-Paket in Welle 3)

**Was:** Ein Lint-Test zählt die exportierten `*Result`-Typen, die nicht dem Muster aus `docs/architecture.md:93` folgen (Wert oder `{ reason }` bzw. `{ ok: false, failure }`), und hält die Zahl als Deckel fest; sie darf nur fallen. Dazu `remoteFailure` (`src/shared/failure.ts:99-119`) mit einem Valibot-Schema (`v.picklist` aus `failureKinds`) statt Handprüfung, wie technik/173 es für gespeicherte Dateien eingeführt hat. Effect-Idee dahinter: ein einziger Fehlerkanal.

**Abnahme:**
- [ ] Der Test nennt die heutige Zahl (22 laut Review, nachgezählt) und scheitert bei einer neuen Abweichung (Probe).
- [ ] `remoteFailure` ohne Typprüfung von Hand; vorhandene Tests unverändert grün.

### B. Ein Besitz-Primitiv für den Hauptprozess (Welle 3, Bereich `technik`, Größe S)

**Was:** `createLifecycle().own` (`src/main/app/lifecycle.ts:56-59`) und `WindowScope.own` (`src/main/page/window-scope.ts:27-31`) haben dieselben Regeln (rückwärts freigeben, nach dem Ende sofort freigeben, Fehler je Eintrag protokollieren über `disposeAll`). Ein `createScope(log, operation)` in `src/main/lifecycle/` trägt sie einmal; der Fensterbereich wird ein Kind-Scope des App-Scopes (heute steht `own(scopes)` in `compose.ts:187-188` von Hand). `quitSteps` bleibt eine Sicht auf den App-Scope. Effect-Idee: Scope mit Finalizern rückwärts und Kind-Scopes, ohne Fibers.

**Abnahme:**
- [ ] Eine Implementierung von `own`/`dispose`; `WindowScope` und `Lifecycle` nutzen sie; die vorhandenen Tests beider laufen unverändert.
- [ ] Ein Fall: `own` nach dem Ende gibt sofort frei, in beiden Nutzern (eine gemeinsame Suite).
- [ ] Kein neuer Befund in `npm run quality:change`; Zeilen in `lifecycle.ts` + `window-scope.ts` + `dispose-all.ts` nicht mehr als heute (234).

Nur machen, wenn 3.8 oder ein anderes Paket diese Dateien ohnehin berührt; sonst ist der Nutzen zu klein für ein eigenes Paket.

### C. 3.8 „Besitz in der Oberfläche“ auf Vues Scope bauen (Präzisierung von 3.8)

**Was:** `useDomEvent`, `useInterval` und die Liste der folgenden Stores melden sich über `onScopeDispose` ab, wie heute schon `use-window-key.ts:38` und `use-overlay.ts:30`; Stores, die außerhalb einer Komponente folgen, laufen in einem `effectScope`, den `App` bzw. `EnvironmentView` beim Abbau stoppen. Keine eigene Besitzklasse in der Oberfläche, keine Bibliothek. Effect-Idee: Lebensdauer als Scope, Abbau beim Schließen; Vue bringt sie mit.

**Abnahme (ergänzt die von 3.8):**
- [ ] Jede Anmeldung an ein Ereignis des Hauptprozesses in der Oberfläche liegt in einem Vue-Scope; ein Test stoppt den Scope und prüft, dass kein Zuhörer übrig ist.
- [ ] Kein `addEventListener`/`setInterval` in Stores und Composables außerhalb der Helfer (Lint).

### Ausdrücklich nicht vorgeschlagen

- Retry-/Schedule-Helfer: die vier Schleifen unterscheiden sich in der Bedeutung (siehe Tabelle); ein Helfer spart kaum Zeilen.
- Ein `withTimeout`-Helfer: zwei Stellen beim Beenden mit verschiedener Protokollierung; kein Befund.
- `AbortSignal` durch alle Ports: kein beobachteter Fehler durch fehlenden Abbruch; `follow` löst veraltete Ergebnisse über `generation`. Erst bei einem Befund, etwa aus 5.1.

## Wann die Frage neu zu stellen wäre

- Wenn der Hauptprozess deutlich mehr verschachtelte, abbrechbare Abläufe bekommt (etwa viele parallele CLI-Aufrufe mit Fristen und Wiederholungen) und dafür Fehler im Review auftauchen.
- Wenn die Rust-Option (ADR 0001) endgültig verworfen ist; dann fällt ein Gegenargument weg, die übrigen (DI-Container ausgeschlossen, Lernkurve, Valibot) bleiben.

## Quellen

- Effect-Doku (v3-Seiten, Verweis auf v4): https://effect.website/docs/getting-started/introduction/
- Scope: https://effect.website/docs/resource-management/scope/
- Micro: https://effect.website/docs/micro/new-users/
- Effect v4 Beta: https://effect.website/blog/releases/effect/40-beta
- Effect v4 RC: https://effect.website/blog/releases/effect/40-rc
- Migration v3→v4: https://raw.githubusercontent.com/Effect-TS/effect-smol/main/MIGRATION.md
- InfoQ zu Effect 4.0: https://infoq.com/news/2026/11/effect-4-0-release
- Kritik zu Benchmarks: https://www.stork.ai/blog/effect-40-is-powerfuland-riskier-than-it-looks
- Repo: `CLAUDE.md`, `docs/architecture.md`, `docs/adr/0001…`, `0002…`, `0014…`, `0015…`, `.scratch/technik/specs/politur.md`, `docs/review/foundation-review-2.md` (Abschnitt 7)
