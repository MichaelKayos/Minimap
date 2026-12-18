---
stage: verify
---
# 57: PTY-Port: offene Zusagen festlegen; Startmarke als Daten

**Früher:** `technik/114`

**What to build:** Der PTY-Port lässt mehrere Dinge offen, die Unix und Windows heute verschieden beantworten, und der Filter für die Startmarke reist als Funktion in einem Port-Typ. Dieses Ticket legt die Zusagen fest und macht die Marke zu Daten.

**Type:** task

**Status:** resolved

Bezug: [Review](../../../docs/review/foundation-review.md), Abschnitt 4.6. Plan: [Fundament](../specs/fundament.md), Welle 2.

## Entwurf

- Ein Fehlerweg: `spawn` darf heute sofort werfen (`ports/pty.ts:45-49`) und kennt `open-failed`. Nur noch `open-failed` mit `started: false`.
- Später Abonnent: `onExit` nach dem Ende bekommt heute nichts (`handle.ts:97`). Festlegen: Das Ende wird nachgeliefert.
- `shutdown()` mit lebenden Terminals: unter Windows `host-lost` (`win32/pty.ts:140,234-238`), unter Unix nichts (`unix.ts:73`). Festlegen: Jedes endet genau einmal.
- Gleiche Bedeutung auf beiden Systemen für `beforeOutput` (Unix: irgendein Byte, `handle.ts:66`; Windows: Ausgabe des Programms ohne Prolog, `host.ts:94-104`), `killed` (unter Windows auch nach einem Pipe-Fehler wahr, `host.ts:125-128`) und `started` (unter Windows „spawn kam zurück“, `host.ts:136,159-162`).
- Ein Zuhörer, der wirft, hält die anderen nicht auf (`handle.ts:40-42`).
- Startmarke: `TerminalCommand.outputFilter` (`ports/claude-cli.ts:22`) ist eine Funktion, gebaut in `platform/unix.ts:142,150` und in `win32.ts:123` nachgebaut. Stattdessen `startMarker: string | null`; den Filter baut der Aufrufer aus `src/shared/terminal-output.ts`. `held` bekommt eine Obergrenze, und das Start-Terminal denselben Zeitgeber zum Freigeben wie das Anhängen (`start-terminal.ts:92-99`).
- Kleinkram: 5 ms steht zweimal (`unix.ts:26`, `win32/process.ts:34`); der ungebündelte Zweig nur für Tests (`host.ts:62,105-106`) entfällt.

## Abnahmekriterien

- [x] Die Zusagen stehen als Kommentar am Port und je mit einem Test.
- [x] `ports/claude-cli.ts` enthält keine Funktion mehr im Typ des Terminal-Befehls.
- [x] Test: `held` wächst nicht über die Grenze; das Start-Terminal gibt nach der Zeit frei.
- [x] `npm run check` grün.

## Comments

- 2026-12-08, angelegt aus dem Review `docs/review/foundation-review.md`, Abschnitt 4.6.
- 2026-12-09, umgesetzt (Linux):
  - Zusagen als Kommentar in `src/main/ports/pty.ts`; Tests je Zusage: `spawn` wirft nie (`unix.test.ts`, `win32/pty.test.ts`: Helfer startet nicht, Senden scheitert, `open-failed` vom Helfer → `started: false`); spätes `onExit` wird im nächsten Mikrotask nachgeliefert (beide, plus Abmelden davor); `shutdown()` beendet jedes lebende Terminal genau einmal mit `host-lost`, noch während des Aufrufs (beide; unter Unix geht vorher SIGHUP an den Prozess); `killed` nur, wenn die App `kill`/`force` verlangt hat (`win32/host.test.ts`, ein Fehler an der Leitung setzt es nicht mehr); ein werfender Zuhörer hält die anderen nicht auf (`unix.test.ts`, gilt über `ptyHandle` für beide).
  - Abweichung vom Entwurf: `beforeOutput` und `started` sind nicht im Code angeglichen, sondern so beschrieben, dass beide Systeme sie schon gleich erfüllen. `started: true` heißt „der Adapter hat den Prozess angelegt“; auch unter Unix kann das Programm danach noch scheitern (fehlende Datei kommt von node-pty als `exited`), also dieselbe Bedeutung wie „spawn kam zurück“ unter Windows. `beforeOutput` zählt Ausgabe des Programms; unter Unix gibt es keinen Vorspann, jedes Byte ist vom Programm. Nur `killed` brauchte eine Änderung (`host.ts`: `killed` getrennt von `closed`).
  - Startmarke: `TerminalCommand.startMarker: string | null`; den Filter baut `startFilter` (`src/shared/terminal-output.ts`). `held` hält höchstens `HELD_LIMIT` (64 KiB), das Ende, ohne halbes Zeichen. Zeitgeber zum Freigeben (`SHOW_ALL_AFTER_MS`, 10 s) liegt jetzt mit dem Filter in `terminalOutput` (`src/main/terminal-pty.ts`) und gilt für Anhängen und Start-Terminal; Test in `start-terminal.test.ts`.
  - Kleinkram: `OUTPUT_BATCH_MS` einmal in `terminal-output.ts`; `batchMs` im Helfer ist Pflicht, der ungebündelte Zweig ist weg.
  - Für 58: Das Fake-PTY (`tests/fakes/pty.ts`) erfüllt die neuen Zusagen noch nicht (spätes `onExit`, werfende Zuhörer); der Konformitätsfall „Programm fehlt“ verlangt weiter `exited` und ist nicht angepasst.
  - Nicht geprüft: Windows und macOS (nur Linux; die Windows-Wege laufen gegen den nachgebauten `utilityProcess`). `npm run test:pty` grün (15 bestanden, 1 übersprungen).
  - `npm run check` grün; `npm run quality:change -- --base feature/fundament`: „No introduced issues in 23 changed files“ (2 geerbte Funde ausgeschlossen).
