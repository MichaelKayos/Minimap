# 70: Gemeinsame Ausgabe-Pipeline: Bündeln und Marker-Filter

**What to build:** Das Bündeln der Terminal-Ausgabe (erster Block sofort, danach alle 5 ms, letzter Block vor dem Ende, kein Schnitt mitten im Zeichen) wird eine reine Funktion in `src/shared` und gilt auf allen Systemen. Heute bündelt nur der Windows-Helfer; unter macOS und Linux geht jeder Block von node-pty einzeln an die Oberfläche.

**Type:** task

**Blocked by:** 69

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

- [ ] Tabellengetriebene Tests für den Bündler: erster Block sofort, Bündel nach 5 ms, letzter Block vor dem Ende, zurückgehaltene halbe Zeichen.
- [ ] E2E-Fall „drei Sessions je 5 MB“ läuft unter Linux.
- [ ] Zeit bis zur ersten Ausgabe und Echo-Verzögerung vorher und nachher stehen unter „Comments“ (Diagnoseaufzeichnung oder `scripts/measure-terminal.mjs`).
- [ ] `npm run check` grün.

## Comments
