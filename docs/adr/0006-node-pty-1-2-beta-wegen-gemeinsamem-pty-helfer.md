# node-pty 1.2 Beta wegen des gemeinsamen PTY-Helfers

Die App nimmt node-pty `1.2.0-beta.19`, genau festgelegt, statt `1.1.0`. Seit alle Terminals unter Windows in einem Helfer-Prozess laufen (Windows-Terminal, Ticket 08), stürzt node-pty 1.1.0 dort ab, wenn mehrere Terminals zugleich enden, etwa beim Schließen eines Fensters: entweder mit dem Dialog „Assertion failed … `remove_pty_baton(baton->id)`“ (`conpty.cc`, Zeile 106), der den Helfer anhält, bis jemand klickt, oder ohne Meldung. Danach zeigen alle Terminals „Die Terminalverbindung ist abgebrochen.“

Ursache ist node-pty selbst: Die Liste der offenen Terminals ist eine globale Liste ohne Sperre, und jedes Terminal räumt seinen Eintrag beim Ende aus einem eigenen Thread weg. Mit einem Prozess je Terminal kam das nie vor. Nachgestellt ohne die App, in einem Node-Prozess mit node-pty allein: Mit 1.1.0 stürzte er bei 32 zugleich beendeten Terminals in 3 von 3 Läufen nach höchstens 6 Runden ab, bei 4 in einem von zwei Läufen. Mit `1.2.0-beta.19` liefen 3 × 40 Runden ohne Absturz. Behoben ist es in node-pty mit „fix(win): use-after-free from unsynchronized access to ptyhandles“ (microsoft/node-pty#922, 13. Mai 2026); in einer stabilen Fassung steht das noch nicht.

Verworfen: zurück zu einem Helfer je Terminal (verliert, was Ticket 08 brachte) und node-pty selbst mit der Sperre bauen (braucht eine native Toolchain statt der mitgelieferten Binärdateien).

Was das kostet: Eine Beta gilt auch unter macOS. Die Namen der genutzten Schnittstelle (`spawn`, `useConptyDll`, `kill`, Lage von `conpty.dll`) sind gleich geblieben, ihr Verhalten unter Windows nicht ganz (berichtigt in Feinschliff 02): Die Beta startet den Prozess asynchron. `spawn` kehrt zurück, bevor der Prozess steht; ein gescheiterter Start wirft nicht mehr, sondern kommt als `exit` vor der ersten Ausgabe. `pty.pid` ist 0, bis der Prozess steht, und `process.kill(0)` beendet unter Windows den eigenen Prozess. Der Helfer meldet darum ein Ende vor der ersten Ausgabe als „Start gescheitert“ und ruft `process.kill` nur mit einer PID über 0. Vor dem Programm schickt das mitgelieferte ConPTY einen Vorspann (`ESC[1t`, dann `ESC[c ESC[?1004h ESC[?9001h`); die DA1-Abfrage darin beantwortet der Helfer sofort. Die Fassung ist genau festgelegt (auch in `allowScripts`), damit keine weitere Beta unbemerkt kommt. Sobald node-pty 1.2.0 stabil erscheint, wechselt die App dorthin. Das widerspricht dem Nicht-Ziel „kein Wechsel von node-pty“ im [Plan für Windows-Terminal](../../.scratch/terminal/specs/windows-terminal.md); dort war der Wechsel nur ohne Messung ausgeschlossen.

**Offen: der Weg zurück auf eine stabile Fassung.** Sobald node-pty 1.2.0 (oder eine spätere stabile Fassung mit microsoft/node-pty#922) erscheint:

1. In `package.json` und in `allowScripts` genau diese Fassung eintragen, `npm install`, danach `npm ls node-pty` ohne Fehler.
2. `npm run check:full` unter Windows, E2E dreimal hintereinander. `scripts/package/check-win-package.mjs` vergleicht die Fassung im Paket mit `package.json`.
3. Den Nachstell-Lauf von oben wiederholen (32 Terminals zugleich beenden, mehrere Runden) und den Vorspann vor dem Programm prüfen: Der Helfer hält genau `ESC[1t`, `ESC[c ESC[?1004h ESC[?9001h` zurück. Ändert die stabile Fassung den Vorspann, kommt die Wartezeit von 3 s zurück.
4. Auf einem Mac `npm run check` und `npm run test:e2e`.
5. Diese ADR als ersetzt markieren.

Bis dahin prüft niemand von selbst, ob es die stabile Fassung schon gibt.

Entschieden am 4. Dezember 2026.
