# 115: PTY-Konformität gegen die echten Adapter

**What to build:** Die Konformitätssuite, die in `npm run check` läuft, prüft das Fake-PTY aus `tests/fakes/`, nicht `ptyHandle` und keinen der beiden Adapter. Der Windows-Adapter hat gar keine Prüfung. Die Suite läuft künftig im Check gegen beide Adapter mit einer Schleife statt eines echten PTY und prüft, was sie verspricht.

**Type:** task

**Blocked by:** 114, codebase-quality/64

**Status:** ready-for-agent

Bezug: [Review](../../../docs/review/foundation-review.md), Abschnitt 4.6. Plan: [Fundament](../specs/fundament.md), Welle 2.

## Entwurf

- Heute: `tests/unit/main/adapters/node-pty/conformance.fake.test.ts:45-77` treibt `tests/fakes/pty.ts`; dessen `kill` gilt nicht einmal je Art und wartet nicht auf `started` (`fakes/pty.ts:81-84`).
- Zwei Treiber, die im Check laufen: `unixPty(log, fakeSpawn)` und `windowsPty` mit einem nachgebauten `utilityProcess`, verdrahtet mit dem echten `ptyHost` und einem geskripteten PTY.
- Drei Fälle prüfen heute nicht, was sie sagen: Der Codepunkt-Fall geht über Codepunkte (`:19-24`) und besteht unter Unix wegen `setEncoding('utf8')` in node-pty. „Ende nach der letzten Ausgabe“ wird als „keine Ausgabe nach dem Ende“ geprüft (`tests/pty/conformance.ts:107-108`), was `handle.ts:65` durch Verwerfen erfüllt; abgeschnittene Ausgabe bleibt unsichtbar. Der Fall „Programm fehlt“ verlangt `kind: 'exited'` (`:102-106`) und schreibt so das Verhalten von node-pty fest.
- Neue Fälle: 1 MB Ausgabe und dann Ende, Byte für Byte verglichen; ein Stück, das auf einem einzelnen hohen Surrogat endet; `force`, wenn `started` falsch ist, sendet nichts; genau ein rohes Kill je Art; `write` vor `started` kommt in Reihenfolge an; `resize(0, 0)` wirft nicht; Abmelden eines Zuhörers vor und nach dem Ende; spätes `onExit`; `shutdown()` mit lebenden Terminals; zwei Terminals vertauschen nie Ausgabe; Argumente mit Leerzeichen und Zeilenumbruch, Arbeitsordner und Umgebung kommen beim Programm an; `start-timeout` und `host-lost` für Adapter mit Helfer.
- `open-failed` mit `started: false` ist für „Programm fehlt“ zulässig.
- Das Fake-PTY aus `tests/fakes/` besteht dieselbe Suite, sonst ist es kein Ersatz.

## Abnahmekriterien

- [ ] Die Suite läuft in `npm test` gegen beide Adapter über die Schleifen-Treiber und gegen das Fake-PTY; `npm run test:pty` weiter gegen echtes node-pty unter Unix.
- [ ] Die neuen Fälle stehen in `conformance-cases.json` und sind grün.
- [ ] Ein absichtlich abgeschnittenes letztes Stück lässt die Suite scheitern (geprüft, danach entfernt).
- [ ] Unter Windows nicht ausgeführt: steht unter `## Comments`; `91` bleibt die Abnahme.
- [ ] `npm run check` grün.

## Comments

- 2026-12-08, angelegt aus dem Review `docs/review/foundation-review.md`, Abschnitt 4.6.
