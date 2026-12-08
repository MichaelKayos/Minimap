# 114: PTY-Port: offene Zusagen festlegen; Startmarke als Daten

**What to build:** Der PTY-Port lässt mehrere Dinge offen, die Unix und Windows heute verschieden beantworten, und der Filter für die Startmarke reist als Funktion in einem Port-Typ. Dieses Ticket legt die Zusagen fest und macht die Marke zu Daten.

**Type:** task

**Status:** ready-for-agent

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

- [ ] Die Zusagen stehen als Kommentar am Port und je mit einem Test.
- [ ] `ports/claude-cli.ts` enthält keine Funktion mehr im Typ des Terminal-Befehls.
- [ ] Test: `held` wächst nicht über die Grenze; das Start-Terminal gibt nach der Zeit frei.
- [ ] `npm run check` grün.

## Comments

- 2026-12-08, angelegt aus dem Review `docs/review/foundation-review.md`, Abschnitt 4.6.
