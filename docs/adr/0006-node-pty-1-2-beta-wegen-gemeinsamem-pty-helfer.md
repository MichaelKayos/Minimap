# node-pty 1.2 Beta wegen des gemeinsamen PTY-Helfers

Die App nimmt node-pty `1.2.0-beta.19`, genau festgelegt, statt `1.1.0`. Seit alle Terminals unter Windows in einem Helfer-Prozess laufen (Windows-Terminal, Ticket 08), stürzt node-pty 1.1.0 dort ab, wenn mehrere Terminals zugleich enden, etwa beim Schließen eines Fensters: entweder mit dem Dialog „Assertion failed … `remove_pty_baton(baton->id)`“ (`conpty.cc`, Zeile 106), der den Helfer anhält, bis jemand klickt, oder ohne Meldung. Danach zeigen alle Terminals „Die Terminalverbindung ist abgebrochen.“

Ursache ist node-pty selbst: Die Liste der offenen Terminals ist eine globale Liste ohne Sperre, und jedes Terminal räumt seinen Eintrag beim Ende aus einem eigenen Thread weg. Mit einem Prozess je Terminal kam das nie vor. Nachgestellt ohne die App, in einem Node-Prozess mit node-pty allein: Mit 1.1.0 stürzte er bei 32 zugleich beendeten Terminals in 3 von 3 Läufen nach höchstens 6 Runden ab, bei 4 in einem von zwei Läufen. Mit `1.2.0-beta.19` liefen 3 × 40 Runden ohne Absturz. Behoben ist es in node-pty mit „fix(win): use-after-free from unsynchronized access to ptyhandles“ (microsoft/node-pty#922, 13. Mai 2026); in einer stabilen Fassung steht das noch nicht.

Verworfen: zurück zu einem Helfer je Terminal (verliert, was Ticket 08 brachte) und node-pty selbst mit der Sperre bauen (braucht eine native Toolchain statt der mitgelieferten Binärdateien).

Was das kostet: Eine Beta gilt auch unter macOS. Die genutzte Schnittstelle (`spawn`, `useConptyDll`, `kill`, Lage von `conpty.dll`) ist gleich geblieben. Die Fassung ist genau festgelegt (auch in `allowScripts`), damit keine weitere Beta unbemerkt kommt. Sobald node-pty 1.2.0 stabil erscheint, wechselt die App dorthin. Das widerspricht dem Nicht-Ziel „kein Wechsel von node-pty“ im [Plan für Windows-Terminal](../../.scratch/windows-terminal/spec.md); dort war der Wechsel nur ohne Messung ausgeschlossen.

Entschieden am 4. Dezember 2026.
