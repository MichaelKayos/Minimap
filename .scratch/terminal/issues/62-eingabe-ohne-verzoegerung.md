# 62: Eingabe ohne Verzögerung

**What to build:** Das Echo eines Tastendrucks wartet nicht mehr auf den Takt des Bündlers: Kleine Ausgabe nach einer Pause geht sofort ans Fenster, viel Ausgabe wird weiter gebündelt. Die Verzögerung unter Last ist gemessen und ihre Ursache benannt.

**Type:** task

**Blocked by:** 53

**Status:** ready-for-agent

## Hintergrund

Meldung vom 2026-12-11: Unter Windows fühlt sich die Eingabe im Terminal träge an. Eine Diagnose (ohne Codeänderung, Windows 11, PowerShell 5.1) maß von der Taste bis zum gemalten Zeichen im Leerlauf rund 36 ms in einer Shell und 27 ms in einer Session (Median). Anteile:

- Oberfläche (Warten aufs nächste Bild, Malen): 13 bis 17 ms, nicht zu ändern.
- Die Shell selbst: 5 bis 17 ms.
- **Bündler im Helfer: 9 bis 12 ms je Tastendruck in PowerShell.** `outputBatcher` (`src/shared/terminal/terminal-output.ts`, Takt `OUTPUT_BATCH_MS` = 5 ms) schickt das erste Stück nach einer Pause sofort und stellt einen Zeitgeber; was kommt, solange er läuft, wartet. Unter Windows feuert `setTimeout(5)` erst nach rund 15,6 ms. PSReadLine schickt das Echo als rund 7 Stücke in 5 ms; das erste ist nur `ESC[?25l`, das Zeichen steht im dritten und wartet so rund 15 ms. Versuch im Helfer: Kleine Stücke gehen sofort, auch bei laufendem Zeitgeber: Echo im Leerlauf 16 → 3 bis 8 ms.
- **Unter Last** (eine zweite Shell gibt 2 bis 4 MB/s aus, mit Flusskontrolle) lag das Echo einer Session bei 34 bis 66 ms im Median, p95 92 bis 205 ms, fast alles zwischen Eingang im Hauptprozess und Senden des Echos (Helfer, ConPTY, Programm). Ursache unbekannt: Flusskontrolle im Helfer, Hänger des Hauptprozesses (0,3 bis 1 s, einmal je Reihe) oder volle CPU.

Der Bündler gilt für den Windows-Helfer und für macOS/Linux (`unixPty`) gleich.

## Abnahmekriterien

- [ ] Unit-Tests von `outputBatcher` (zuerst rot): Bis zu 7 kleine Stücke kurz nach einer Pause gehen ohne Warten auf den Zeitgeber; viele kleine Stücke ohne Pause werden nach einer begrenzten Zahl sofortiger Sendungen wieder gebündelt; große Ausgabe wird gebündelt wie bisher; ein kleines Stück überholt nie wartende Ausgabe; die Fälle mit Zeichenhälften gelten weiter.
- [ ] Der Leistungsvertrag aus terminal/53 (`terminal-output.performance.test.ts`) hält die neuen Zahlen fest; die Sendungen für „1 MB in Zeilen zu 100 Byte, alle 1 ms“ steigen höchstens um eine kleine feste Zahl. Datierte Notiz in terminal/53.
- [ ] Verzögerung unter Last: mit Zeitmarken im Helfer gemessen, im Wechsel von Leerlauf- und Lastblöcken in einem Lauf, getrennt nach Hauptprozess, Ereignisschleife des Helfers, ConPTY samt Programm und Flusskontrolle. Ursache mit Zahlen hier im Ticket; liegt sie in unserem Code, ist sie behoben.
- [ ] Von der Taste bis zum gemalten Zeichen vorher und nachher gemessen (Median und p95, Leerlauf und Last, Shell und Session, abwechselnde Blöcke beider Fassungen), Zahlen hier im Ticket. Das Messwerkzeug liegt außerhalb der Standard-Stufen der E2E.
- [ ] `npm run check`, `npm run quality:change` und die E2E mit nachgebauter Plattform bestehen.

## Comments

- 2026-12-11, angelegt nach der Diagnose der trägen Eingabe unter Windows (Messdaten und Skripte der Diagnose lagen im Scratchpad der Sitzung).
