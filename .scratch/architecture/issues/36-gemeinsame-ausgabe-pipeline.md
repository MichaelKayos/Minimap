---
stage: verify
---
# 36: Gemeinsame Ausgabe-Pipeline: Bündeln und Marker-Filter

**Früher:** `technik/70`

**What to build:** Das Bündeln der Terminal-Ausgabe (erster Block sofort, danach alle 5 ms, letzter Block vor dem Ende, kein Schnitt mitten im Zeichen) wird eine reine Funktion in `src/shared` und gilt auf allen Systemen. Heute bündelt nur der Windows-Helfer; unter macOS und Linux geht jeder Block von node-pty einzeln an die Oberfläche.

**Type:** task

**Blocked by:** 35

**Status:** ready-for-agent

Bezug: [Review](../../../docs/review/tauri-readiness.md), Abschnitt C2. Plan: [Tauri-Bereitschaft](../specs/tauri-readiness.md).

## Entwurf

- `src/shared/terminal-output.ts`: der Bündler aus `windows-pty-host.ts:100-146` samt `endsInHalf`, mit eingereichtem Zeitgeber.
- Dorthin auch `afterMarker` und `passThrough` aus `adapters/platform/unix.ts:52-98`.
- Der Unix-Adapter nutzt den Bündler mit 5 ms.
- Keine Flusskontrolle: Die Entscheidung dazu steht in `terminal/21`.

## Dateien

- `src/shared/terminal-output.ts` (+ Test)
- der Windows-Host-Adapter und der Unix-Adapter aus 53 und 69
- `src/main/adapters/platform/unix.ts`

## Risiken

- Ändert unter macOS und Linux die Zahl der Ereignisse je Sekunde; sichtbar nur in Messungen.

## Abnahmekriterien

- [x] Tabellengetriebene Tests für den Bündler: erster Block sofort, Bündel nach 5 ms, letzter Block vor dem Ende, zurückgehaltene halbe Zeichen.
- [x] E2E-Fall „drei Sessions je 5 MB“ läuft unter Linux.
- [x] Zeit bis zur ersten Ausgabe und Echo-Verzögerung vorher und nachher stehen unter „Comments“ (Diagnoseaufzeichnung oder `scripts/measure-terminal.mjs`).
- [x] `npm run check` grün.

## Comments

- Umsetzung (8. Dezember 2026): `src/shared/terminal-output.ts` mit `outputBatcher(send, ms, timers?)` (`push`, `end`; der Zeitgeber ist einreichbar, ohne Angabe die globalen, zur Zeit des Aufrufs gelesen, damit `vi.useFakeTimers` greift), `endsInHalf` (intern), `afterMarker`, `passThrough` und dem Typ `OutputFilter` (vorher in `ports/claude-cli.ts`, der Port importiert ihn jetzt aus `shared`). Der Windows-Helfer (`adapters/node-pty/win32/host.ts`) nutzt den Bündler je Terminal statt seiner eigenen Felder `pending`/`timer`; der Unix-Adapter (`adapters/node-pty/unix.ts`) bündelt mit 5 ms und schickt den Rest vor dem Ende. `adapters/platform/unix.ts` importiert die beiden Filter aus `shared`. Verhalten des Bündlers wortgleich zum bisherigen im Helfer (die 20 Fälle in `host.test.ts` laufen unverändert). `npm run check` grün (381 Testdateien).
- Tests: `terminal-output.test.ts` mit Tabellen für den Bündler (9 Fälle: erster Block sofort, Bündel nach 5 ms, fortlaufend alle 5 ms, nach Pause wieder sofort, letzter Block vor dem Ende, zurückgehaltene Hälfte, Hälfte im ersten Stück, wartende Hälfte stellt keinen Timer, Hälfte am Ende) und für den Markenfilter (4 Fälle); ein Fall in `unix.test.ts` für das Bündeln im Unix-Adapter.
- Messung (Linux, Rechner des Agenten, node-pty 1.2.0-beta.19 direkt, ohne Electron und ohne `claude`; Skript außerhalb des Repos, das `outputBatcher` aus `src/shared` lädt): `scripts/measure-terminal.mjs` läuft nur unter Windows mit einem echten `claude` und blieb unberührt.
  | | ungebündelt (bisher Unix) | gebündelt 5 ms (neu) |
  |---|---|---|
  | erste Ausgabe (`sh -c 'printf hallo'`, 30 Starts), Median / p95 | 1,22 / 1,58 ms | 1,23 / 1,52 ms |
  | Echo über `cat`, 20 ms Pause zwischen Tasten, Median / p95 | 0,43 / 0,51 ms | 0,40 / 0,48 ms |
  | Echo über `cat`, 2 ms Pause zwischen Tasten, Median / p95 | 0,41 / 0,48 ms | 2,62 / 3,71 ms |
  | 5 MB Ausgabe: Ereignisse / Dauer | 2 150 / 25 ms | 7 / 30 ms |
  Erste Ausgabe und Echo nach einer Pause sind unverändert. Folgt eine Taste innerhalb von 5 ms auf die letzte Ausgabe, wartet ihr Echo bis zum nächsten Bündel (höchstens 5 ms, gemessen im Median 2,6 ms); so verhält sich der Windows-Helfer schon seit Feinschliff 08.
- Offen: „E2E-Fall ‚drei Sessions je 5 MB‘ läuft unter Linux“ (`tests/e2e/minimap.e2e.mjs`, „bleibt bedienbar, wenn drei Sessions zugleich je 5 MB ausgeben“): E2E läuft beim Koordinator. Die Fälle der normalen Stufe laufen über das echte node-pty unter Linux, also jetzt gebündelt; Prüfungen auf einzelne Stücke der Ausgabe können andere Grenzen sehen.
- Keine Flusskontrolle, kein pause/resume, keine Quittung (terminal/21).

Koordinator, 8. Dezember 2026: Nach dem Zusammenführen mit 65 bis 68 `npm run check` grün und `npm run test:e2e` unter Linux grün (fake 98, real 3, sprache 1, englisch 1); „drei Sessions je 5 MB“ in 4,0 s. Ein erster Lauf davor scheiterte am Board-Fall „liest alte Tickets …“ (Zeitgrenze 45 s, mehrere Fälle davor 10 bis 40 s langsamer). Gegenprobe: dieselbe Stufe auf 8a2a9a6 (65 bis 68) und auf 5f30c54 (69, 70) grün, danach auf dem Stand des Zusammenführens zweimal grün in normaler Zeit (3,9 s statt 46 s). Gewertet als Last der Maschine, nicht als Fehler; falls der Fall wieder hängt, zuerst die Quit-Pipeline (72) prüfen.
