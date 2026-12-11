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
- 2026-12-11, umgesetzt (Agent). **Änderung im Bündler** (`outputBatcher`, `src/shared/terminal/terminal-output.ts`, gilt für den Windows-Helfer und `unixPty` gleich): (1) Ist alles Wartende klein (bis `SMALL_OUTPUT_CHARS` = 4096 Zeichen), geht es sofort, auch bei laufendem Takt; höchstens `EAGER_SENDS` = 16-mal je Stoß, danach bündelt der Takt wieder, bis ein Takt ganz ruhig war. (2) Kleine Ausgabe aus reinen Steuerfolgen am Anfang eines Takts wartet auf den ersten Text, längstens bis zum Takt. Grund für (2), gefunden bei der ersten A/B-Messung: Nur die erste Sendung nach einer Taste verarbeitet xterm.js sofort (`WriteBuffer`, `_didUserInput`), jede weitere nach einem `setTimeout`. Mit (1) allein ging `ESC[?25l` von PSReadLine allein voraus, das Zeichen kam in der dritten Sendung, und `xterm.write` → verarbeitet stieg in der Shell von 0,2 auf 6,9 ms im Median (p95 17,8); der Gewinn im Helfer wurde so zur Hälfte wieder aufgezehrt. Mit (2) steht das Zeichen in der ersten Sendung (0,1 ms). Leistungsvertrag (terminal/53): 2098 → 2111 Sendungen für 1 MB in Zeilen zu 100 Byte je 1 ms; neu 400 Sendungen für 100 Tastendrücke wie PowerShell (vorher 100). Notiz in terminal/53.
  - **Messwerkzeug** (nicht in den Standard-Stufen): `tests/e2e/messen/eingabe-latenz.e2e.mjs`, nur mit `node tests/e2e/run.mjs --stage=latenz` (echte Plattform, nachgebautes `claude` gibt mit `MINIMAP_FAKE_CLAUDE_ECHO` jede Taste zurück, Schreibmarke dabei verborgen wie bei Claude Code). Eine Session, eine Shell zum Tippen und eine zweite, verborgene Shell, die rund 2 MB/s ausgibt, solange die Datei `flut-an` besteht (mit der Flusskontrolle der App). Je Runde Leerlauf, dann Last, je 40 Tasten in Session und Shell. `MINIMAP_E2E_OUT` wählt den Bau (für A/B), `scripts/measure/latenz-messpunkte.mjs` setzt in eine Kopie des Baus Zeitmarken in Helfer und Hauptprozess (`MINIMAP_LATENZ_LOG`, nichts davon im Produktcode), `scripts/measure/latenz-auswerten.mjs` rechnet je Abschnitt Median und p95. Die Uhren der Prozesse weichen bis rund 1,5 ms voneinander ab.
  - **Messung** (Windows 11, PowerShell 5.1, Maschine geteilt, CPU bei 100 % durch andere Sitzungen): Bauten mit Messpunkten, abwechselnd vorher/nachher in einem Lauf je Fassung (Reihenfolge vorher, nachher, nachher, vorher), je Zelle 160 Tasten. Von der Taste bis zum gemalten Zeichen, Median / p95 in ms:

    | | vorher | nachher |
    |---|---|---|
    | Shell, Leerlauf | 34,4 / 53,4 | 26,7 / 83,1 |
    | Shell, Last | 39,4 / 66,9 | 25,9 / 71,9 |
    | Session, Leerlauf | 30,0 / 84,9 | 30,9 / 107,0 |
    | Session, Last | 39,1 / 190,3 | 33,9 / 139,6 |

    Bündler in der Shell (Helfer liest → Helfer sendet): vorher 9,8 / 18,8 (Leerlauf) und 5,0 / 12,2 (Last), nachher 0,0 / 0,0. Hauptprozess ein → aus (Shell): 13,1 → 7,9 und 11,7 → 4,4 im Median. Die Session kommt als ein Stück zurück; dort wartete schon vorher nichts im Bündler, ihre Unterschiede sind Streuung der ConPTY und des Programms (siehe unten). Die p95 streuen von Lauf zu Lauf stark (vorher Shell im Leerlauf in einem früheren Lauf 705 ms, durch Aussetzer von PowerShell selbst); sie sind kein Vergleich der Fassungen. Lange Aufgaben im Fenster: 2 vorher, 5 nachher in 640 Tasten je Fassung, ohne Häufung bei den Tasten; die zusätzlichen kleinen Sendungen (4 statt 1 je Taste) kosten nichts Messbares.
  - **Verzögerung unter Last, Ursache:** Sie liegt zwischen `pty.write` und dem Lesen des Echos im Helfer, also in ConPTY und dem Programm, nicht in unserem Code. Session unter Last (vorher / nachher, Median / p95): `pty.write` → Programm liest (ConPTY ein) 5,8 / 53,6 und 6,5 / 52,0; Programm → Helfer liest (ConPTY aus) 3,6 / 46,9 und 2,7 / 19,2. Die Abschnitte in unserem Code bleiben klein, auch unter Last: Hauptprozess → Helfer unter 0,7 / 3,2, `pty.write` 0,1 / 0,3, Bündler 0,0, Helfer → Hauptprozess rund 4 / 8 bis 15, Hauptprozess → Oberfläche 0,1 / 0,2. **Flusskontrolle:** Pause oder Weiter der Flut-Shell lag bei 0 bis 5 von 160 Tasten im Weg (der Flut-Shell gingen in der ganzen Messung nur wenige Pausen aus), bei den langsamen Tasten (über 30 ms bis zurück im Hauptprozess) ebenso selten. **Ereignisschleife des Helfers:** Aussetzer über 40 ms bei 0 bis 6 von 160 Tasten. **Hauptprozess:** Ein Zeitgeber meldete Lücken über 40 ms auch im Leerlauf, aber die Abschnitte im Hauptprozess selbst blieben unter 0,3 ms (p95): Das sind zusammengelegte Zeitgeber, keine Hänger, die eine Taste aufhalten. Die langsamen Tasten gibt es auch im Leerlauf (27 von 160 vorher, 24 nachher in der Session); die Last verschiebt vor allem die Zeit in ConPTY und Programm. Ergebnis: Rechenzeit, um die die Konsolen-Hosts (OpenConsole) und Programme mit der Flut und den anderen Sitzungen auf der Maschine konkurrieren; nichts davon ist in unserem Code zu beheben. Die Zahl aus der Diagnose (34 bis 66 ms im Median zwischen Eingang und Senden im Hauptprozess) trat in diesen Läufen nicht auf (14 bis 19 ms); auch das spricht für die wechselnde Last der Maschine.
  - **Nicht geprüft:** echtes `claude` (nur das nachgebaute mit Echo), macOS und Linux (dort feuert der Takt pünktlich nach 5 ms; der Gewinn ist kleiner, die Regel dieselbe), cmd.exe und andere Shells (sie schicken das Echo meist als ein Stück).
