---
stage: verify
---

# 61: Vitest-Timeouts ausdrücklich, IO-Timeouts unter Windows

**Früher:** `technik/229`

**What to build:** `vitest.config.ts` setzt `testTimeout` und `hookTimeout` ausdrücklich. Wo IO-Suites unter Windows länger brauchen, gilt ein eigener Wert. Für die Unit-Tests, die unter Windows ablaufen (`claims`, `sqlite/conformance`, `delivery-crash`, `ipc/routes/studio`, `app/session-migration`, `setup/setup` „Startvorlagen“), ist die Ursache gesucht: Was dauert, und warum? Behoben wird die Ursache, nicht nur der Grenzwert. Spec: `.scratch/infrastructure/specs/ci-tempo.md` (Entscheidungen 6 und 8).

**Type:** task

**Status:** ready-for-agent

## Abnahmekriterien

- [x] `vitest.config.ts` nennt `testTimeout` und `hookTimeout` mit Begründung im Kommentar.
- [x] Für jede der sechs Dateien steht unter `## Comments` die gefundene Ursache und die Änderung (oder warum der Grenzwert reicht).
- [x] `npm run check` läuft grün.

## Comments

### Ursachen und Änderungen (15.12.2026)

**Befund aus den Logs.** Fünf rote Windows-Jobs „Typprüfung und Unit-Tests“ (14. und 15.12.). Vier davon liefen auf Ständen ohne c66ba3ee3 (`MINIMAP_SERIAL_IO`, `node-io`): Die IO-Suites liefen parallel zu den übrigen Workern, mit Coverage. Der einzige Lauf mit seriellem `node-io` (Job 152325094513) scheiterte nur an `setup/setup`, das nicht in `ioSuites` stand; die IO-Suites brauchten dort 0,5 bis 6,3 s je Datei. „Trotz serieller Ausführung“ (Spec, Befund) belegen die Logs nicht.

**Messung.** Lokal kostet unter Windows jeder Dateizugriff 2 bis 5 ms (`writeFile` mit `flush` 4,8 ms, `lstat` 3 ms, `link` 2,3 ms). Ein Auftrag samt Anspruch und Liste im Inbox-Koordinator macht weit über 100 Aufrufe der Ports (drei Runden: 280 `gitFiles.kind`, 43 `files.kind`, 40 `host.bind`), rund 470 ms. Das CPU-Profil ist zu rund 80 % Leerlauf: Die Tests warten auf IO. Unter paralleler Last (viele Worker, Coverage, langsamer Runner) wächst das um ein Vielfaches.

**Je Datei:**

- `agent-inbox/claims` (Job 151487568293, ohne `node-io`): ein Test über 5 s, ein `beforeEach` über 10 s (Inbox auflösen, Auftrag veröffentlichen, anbieten). Ursache: Konkurrenz um Datei-IO bei vielen Zugriffen je Operation. Seit c66ba3ee3 seriell; im seriellen Lauf 14 Tests in 6,3 s. Änderung: eigene Fristen für `node-io` (15 s, Hook 20 s). Beobachtung ohne Umbau hier: Der Koordinator löst den Stamm der Inbox je Operation neu auf (`locateGit` über alle Elternordner, `host.bind`).
- `adapters/sqlite/conformance` (Job 151597729044, ohne `node-io`): vier Tests über 5 s, lokal je unter 0,6 s. Synchrones `node:sqlite` im Testprozess, jeder Commit mit WAL und `fsync`, unter paralleler Last. Seriell 16 Tests in 1,4 s. Der Grenzwert reicht, keine Änderung an der Datei.
- `agent-inbox/delivery-crash` (Job 151613763879, ohne `node-io`): Die Frist des Tests (12 s) lag unter der Summe seiner inneren Fristen (Kill-Timer 8 s, `vi.waitFor` 10 s, im delegierten Fall zweimal). Unter Last kam eine nackte Zeitüberschreitung statt der Meldung, welcher Schritt hing. Änderung: Kill-Timer als `killAfter`, Frist des Tests `killAfter + 2 × wait.timeout + 5 s`. Ein Prozess je Abbruch bleibt gewollt (16b0599bd bündelt das TypeScript schon einmal je Datei).
- `ipc/routes/studio` (Job 151613763879): keine Frist des Tests, sondern `vi.waitFor` mit der Vorgabe 1 s lief nach 4,1 s Gesamtzeit ab. Nach `touch` liest die Route den Ordner mit echten Dateizugriffen neu. Änderung: Jedes `vi.waitFor` der Datei wartet bis 4 s (`settled`), unter der Frist des Tests.
- `app/session-migration` (Job 152093788913, ohne `node-io`): zwei Tests über 5 s, lokal 0,3 bis 0,6 s. Sicherung, Prüfung und Kopie der SQLite-Datei unter paralleler Last. Seriell 22 Tests in 1,9 s. Der Grenzwert reicht, keine Änderung an der Datei.
- `setup/setup` „Startvorlagen“ (Job 152325094513, mit `node-io`): lief im parallelen Projekt `node`, 5,0 s; lokal 1,1 s, die übrigen Fälle 0,2 bis 0,5 s. Er legt alle Startvorlagen an, jede exklusiv mit `fsync`, dazu Planung und Prüfung. Änderung: `setup/setup` steht in `ioSuites`.
- Im selben Lauf wie `session-migration` scheiterte `agent-inbox/publication` (5,5 s): gleiche Ursache wie `claims`, seit c66ba3ee3 in `ioSuites`.

**Konfiguration.** `vitest.config.ts` setzt `testTimeout` 5 s und `hookTimeout` 10 s ausdrücklich (gleich den Vorgaben von Vitest, mit Begründung), `node-io` 15 s und 20 s. Geprüft: Die Fristen der Wurzel gelten in den eingebetteten Projekten, und die eigene Frist von `node-io` setzt sich durch (Probe mit 50 ms: `thread-writer` lief in die Frist). `docs/electron-testing.md` nennt die Fristen.

**Lokal unter Last.** Ein paralleler Lauf `npx vitest run --project node` auf diesem Rechner, während andere Sessions `check` und E2E fuhren (CPU 100 %), scheiterte mit 10 Zeitüberschreitungen (`claims`, `interoperability`, `sdk-listing`, `turns`, `workflow`). Seriell (`MINIMAP_SERIAL_IO=1 npx vitest run --project node-io`) liefen alle acht IO-Suites grün (117 Tests, 95 s).

**Prüfung.** `npm run check` grün mit `MINIMAP_SERIAL_IO=1 MINIMAP_TEST_WORKERS=6` (wie die Windows-CI; der Rechner war durch andere Sessions ausgelastet, 1358 Testdateien bestanden). Ein erster Lauf mit 8 Workern scheiterte unter Last an drei `dom`-Dateien, die diese Änderung nicht berührt (`App.test.ts` Tastenkürzel-Übersicht, `MainPages.test.ts` „Wird geladen …“, `EndedList.test.ts` Reihenfolge); einzeln liefen sie grün. `npm run quality:change -- --base d9661abc2` ohne Befund (das lokale `main` stand auf einem älteren Stand).

Nachtrag 2026-12-16 (rote Plattform-Jobs auf main bei `7daef669`):

- `tests/unit/main/explorer/watch.test.ts` (dateien/30), Windows: „Test timed out in 5000ms“. Jeder Fall wartet bis zu viermal `settle` (je 5 s), hatte als Ganzes aber nur die Vorgabe von 5 s. Die Suite bekommt 15 s wie die IO-Suites und läuft unter Windows mit ihnen seriell (`ioSuites` in `vitest.config.ts`).
- `tests/unit/renderer/src/App.test.ts` (hotkeys-anzeigen/03), macOS: `openKeyOverview()` gab `false`. Lokal unter Last nachgestellt: Der Store zeigte die offene Suche des vorigen Falls. Die asynchrone Suche des alten Mounts lädt erst nach dessen Ende fertig, ihr Setup setzt die aktive Pinia zurück, und `useDialogsStore()` ohne Argument greift auf den alten Store. Die Fälle holen den Store jetzt über `pinia` ihres eigenen Mounts. Danach war der volle Lauf des `dom`-Projekts grün (659 Dateien).
- Offen: 176 Testdateien unter `tests/unit/renderer` rufen Stores ohne `pinia` auf. Gefährdet sind die, deren Mount asynchrone Komponenten nachlädt.
