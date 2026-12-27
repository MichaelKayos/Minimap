---
stage: verify
---
# 58: PTY-Konformität gegen die echten Adapter

**Früher:** `technik/115`

**What to build:** Die Konformitätssuite, die in `npm run check` läuft, prüft das Fake-PTY aus `tests/fakes/`, nicht `ptyHandle` und keinen der beiden Adapter. Der Windows-Adapter hat gar keine Prüfung. Die Suite läuft künftig im Check gegen beide Adapter mit einer Schleife statt eines echten PTY und prüft, was sie verspricht.

**Type:** task

**Blocked by:** 57, quality/27

**Status:** resolved

Bezug: [Review](../../../docs/review/foundation-review.md), Abschnitt 4.6. Plan: [Fundament](../specs/fundament.md), Welle 2.

## Entwurf

- Heute: `tests/unit/main/adapters/node-pty/conformance.fake.test.ts:45-77` treibt `tests/fakes/pty.ts`; dessen `kill` gilt nicht einmal je Art und wartet nicht auf `started` (`fakes/pty.ts:81-84`).
- Zwei Treiber, die im Check laufen: `unixPty(log, fakeSpawn)` und `windowsPty` mit einem nachgebauten `utilityProcess`, verdrahtet mit dem echten `ptyHost` und einem geskripteten PTY.
- Drei Fälle prüfen heute nicht, was sie sagen: Der Codepunkt-Fall geht über Codepunkte (`:19-24`) und besteht unter Unix wegen `setEncoding('utf8')` in node-pty. „Ende nach der letzten Ausgabe“ wird als „keine Ausgabe nach dem Ende“ geprüft (`tests/pty/conformance.ts:107-108`), was `handle.ts:65` durch Verwerfen erfüllt; abgeschnittene Ausgabe bleibt unsichtbar. Der Fall „Programm fehlt“ verlangt `kind: 'exited'` (`:102-106`) und schreibt so das Verhalten von node-pty fest.
- Neue Fälle: 1 MB Ausgabe und dann Ende, Byte für Byte verglichen; ein Stück, das auf einem einzelnen hohen Surrogat endet; `force`, wenn `started` falsch ist, sendet nichts; genau ein rohes Kill je Art; `write` vor `started` kommt in Reihenfolge an; `resize(0, 0)` wirft nicht; Abmelden eines Zuhörers vor und nach dem Ende; spätes `onExit`; `shutdown()` mit lebenden Terminals; zwei Terminals vertauschen nie Ausgabe; Argumente mit Leerzeichen und Zeilenumbruch, Arbeitsordner und Umgebung kommen beim Programm an; `start-timeout` und `host-lost` für Adapter mit Helfer.
- `open-failed` mit `started: false` ist für „Programm fehlt“ zulässig.
- Das Fake-PTY aus `tests/fakes/` besteht dieselbe Suite, sonst ist es kein Ersatz.

## Abnahmekriterien

- [x] Die Suite läuft in `npm test` gegen beide Adapter über die Schleifen-Treiber und gegen das Fake-PTY; `npm run test:pty` weiter gegen echtes node-pty unter Unix.
- [x] Die neuen Fälle stehen in `conformance-cases.json` und sind grün.
- [x] Ein absichtlich abgeschnittenes letztes Stück lässt die Suite scheitern (geprüft, danach entfernt).
- [x] Unter Windows nicht ausgeführt: steht unter `## Comments`; `testarchitektur/16` bleibt die Abnahme.
- [x] `npm run check` grün.

## Comments

- 2026-12-08, angelegt aus dem Review `docs/review/foundation-review.md`, Abschnitt 4.6.
- 2026-12-09, umgesetzt (nur Linux):
  - Treiber: `conformance.unix.test.ts` (`unixPty` mit geskriptetem `spawn`) und `conformance.win32.test.ts` (`windowsPty` mit nachgebautem `utilityProcess`, darin der echte `ptyHost`; Nachrichten gehen später und als `structuredClone` wie über IPC) laufen in `npm test`. Das geskriptete Programm steht in `tests/pty/scripted.ts` (verhält sich wie node-pty: Ausgabe und Ende später, `resize` wirft bei Größen unter 1, Signale; `split-utf8` dekodiert wie node-pty mit `StringDecoder`). Die abstrakten Programme und was sie ausgeben in `tests/pty/programs.ts`. `conformance.unix.pty.test.ts` läuft weiter gegen echtes node-pty, jetzt mit einem Port je Fall, einem Arbeitsordner mit Leerzeichen und einem `spawn`, der die rohen Signale mitschreibt.
  - Neue Fälle (15): 1 MB Ausgabe Byte für Byte (`output.whole`), Stück endet auf hohem Surrogat (`cut`), `force` bei `started: false` sendet nichts (`rawKills: none`), höchstens ein rohes Kill je Art, `write` vor `started` in Reihenfolge, `resize(0, 0)`, Abmelden vor und nach dem Ende, spätes `onExit` (nicht während der Anmeldung), werfender Zuhörer, `shutdown()` mit zwei lebenden Terminals (Ende noch im Aufruf), zwei Terminals ohne vertauschte Ausgabe, Argumente/Arbeitsordner/Umgebung (`show-launch`), `start-timeout` und `host-lost` (`needs: helper`, nur der Windows-Treiber). „Ende nach der letzten Ausgabe“ vergleicht jetzt die ganze Ausgabe statt `contains`. Für jedes Terminal prüft die Suite außerdem: kein Ende während `onExit()`, `exited` nur mit `started: true`, `open-failed`/`start-timeout` nur mit `false`.
  - „Programm fehlt“: `failedStart` erlaubt `exited` mit Code ≠ 0 oder `open-failed` mit `started: false`. `beforeOutput: true` ließ sich nicht verlangen: Echtes node-pty schreibt den Fehler von execvp ins Terminal, bevor es endet.
  - Fake-PTY (`tests/fakes/pty.ts`) erfüllt jetzt die Zusagen aus 57: spätes `onExit` im nächsten Mikrotask, werfende Zuhörer isoliert, `onKill` je Art höchstens einmal und `force` erst nach `started: true` (`kills` zählt weiter jeden Aufruf), `shutdown()` beendet lebende PTYs mit `host-lost`, eine Zeichenhälfte am Ende eines Stücks wartet auf das nächste. Neu: Option `onWrite` (für das Echo-Programm). Der Fake-Treiber nutzt jetzt `fakePtyPort` statt eines eigenen Handles. Fake: 28 Fälle, Unix-Schleife: 28, Windows-Schleife: 30, echtes node-pty: 28 (die zwei Helfer-Fälle laufen nur mit Helfer).
  - Abgeschnittenes letztes Stück geprüft: `batch.end()` in `unix.ts` und `terminal.batch.end()` in `win32/host.ts` auskommentiert → „1 MB Ausgabe“ und „zwei Terminals“ scheitern in beiden Schleifen-Treibern und unter `test:pty` (dort auch `show-launch`); danach zurückgesetzt. Ebenso geprüft: ohne „je Art einmal“ und ohne nachgeliefertes `onExit` in `handle.ts` scheitern die passenden Fälle.
  - Abweichungen vom Entwurf: `conformance-cases.json` liegt jetzt unter `fixtures/pty/` (Ort für sprachneutrale Fixtures, testing/22) statt `tests/pty/`; `docs/electron-testing.md` nennt Pfad, Treiber und Fälle. `unopenable` (PTY lässt sich nicht anlegen) ist unter Unix nachgestellt: node-pty wirft dort praktisch nie (fehlende Datei, fehlender Ordner, `cols: 0` enden alle als `exited`), der Treiber lässt `spawn` werfen. `cut` auf echtem node-pty teilt die UTF-8-Bytes mitten im Zeichen; eine einzelne Surrogat-Hälfte als String gibt es dort nicht. Die 30 s Startfrist im Windows-Treiber vergehen über `vi.useFakeTimers({ shouldAdvanceTime: true })`.
  - Nicht ausgeführt: Windows (echtes ConPTY; testing/17 bleibt die Abnahme) und macOS. Der Windows-Adapter lief nur gegen die Schleife unter Linux.
  - `VITEST_MAX_WORKERS=1 npm run check` grün (436 Dateien, 4772 bestanden, 15 übersprungen); `npm run test:pty` grün (28 bestanden, 1 übersprungen); `npm run quality:change -- --base feature/fundament`: „No issues in 12 changed files“, nach dem Rebase auf feature/fundament (5376676) erneut alle drei grün, dort „No issues in 13 changed files“ (ein erster Lauf meldete drei Komplexitätsbefunde in Testdateien, `command`, `run`, `script`; behoben mit Tabellen je Programmart, `byKind` in `programs.ts`).
- 2026-12-09, Review: Alle Kriterien gehalten. `npx vitest run tests/unit/main/adapters/node-pty` grün (8 Dateien, 153 Tests; Fake 28, Unix-Schleife 28, Windows-Schleife 30 Fälle mit echtem `unixPty`/`windowsPty` und `ptyHost`), `npm run test:pty` grün (28 bestanden, 1 übersprungen). Die 15 alten Fälle sind alle in `fixtures/pty/`, 14 unverändert, „Ende nach der letzten Ausgabe“ strenger (`whole` statt `contains`), „Programm fehlt“ erlaubt zusätzlich `open-failed` mit `started: false` (vom Entwurf und Review 4.6 so verlangt; `exited` braucht jetzt zusätzlich `started: true`). Mutationen, je danach zurückgesetzt: `batch.end()` in `unix.ts` weg → 1 MB und zwei Terminals scheitern; „je Art einmal“ in `handle.ts` weg → Kill-Fall scheitert in beiden Schleifen; Zeichenhälfte in `terminal-output.ts` nicht zurückgehalten → Surrogat-Fall scheitert in beiden; doppeltes Ende in `handle.ts` → shutdown-Fall scheitert. Keine Änderungen an `src/`, keine neuen Lint-/fallow-Ausnahmen. `npm run check` am Wellenende 5b1443a (enthält 8270eee) grün. Echtes ConPTY bleibt bei testing/17.
