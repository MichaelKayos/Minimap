# 07: Einfügen, Kopieren und Umschalt+Enter

**Früher:** `windows-terminal/04`

**What to build:** Die Tasten im Terminal tun unter Windows, was man von Windows Terminal und VS Code kennt. Heute schickt Strg+V das Steuerzeichen `0x16` statt des Textes, und Umschalt+Enter schickt die Eingabe ab. Erledigt D2 aus dem [Architektur-Plan](../../../docs/review/spec.md) (6.1).

Eine eigene Datei entscheidet je Tastendruck, was passiert, als reine Funktion: Ereignis und Zustand hinein, Aktion heraus. `TerminalPane.vue` hängt sie nur unter Windows über `attachCustomKeyEventHandler` ein.

| Taste | Aktion |
|---|---|
| Strg+V, Strg+Umschalt+V | Text der Zwischenablage über `terminal.paste()`. Das setzt die Klammern für eingeklammertes Einfügen und wandelt Zeilenenden. Liegt nur ein Bild in der Zwischenablage: `ESC v` schicken (Alt+V, so liest Claude Code unter Windows das Bild selbst) |
| Strg+C | ist Text markiert: kopieren, Markierung aufheben. Sonst `^C` wie bisher |
| Strg+Umschalt+C | kopieren |
| Umschalt+Enter | neue Zeile, siehe unten |
| Alt+V | unverändert durchlassen |
| Rechtsklick | ist Text markiert: kopieren und Markierung aufheben. Sonst einfügen |

**Was der Handler nie anfasst:** Strg+Alt und `AltGraph` (AltGr auf deutscher Tastatur: `@ { } [ ] \ | ~`), `key === 'Dead'`, `isComposing`, `keyCode === 229`. Jede Strg-Regel verlangt `!altKey`.

**Zwischenablage:** über den Hauptprozess (`clipboard.readText`, `clipboard.availableFormats`, `clipboard.writeText`), nicht über `navigator.clipboard`: Der Architektur-Plan lehnt alle Rechte-Anfragen der Seite ab (0.6).

**Umschalt+Enter (E-4):** mit echtem `claude attach` in dieser Reihenfolge prüfen und die erste nehmen, die eine neue Zeile ergibt und nichts abschickt:

1. `\n` (Strg+J, laut Doku überall).
2. `ESC` + `\r`.
3. Das win32-input-mode-Ereignis wie in herdr (`src/win32_keys.rs`): `ESC[13;28;13;1;16;1_` und `ESC[13;28;13;0;16;1_`, nur wenn ConPTY vorher `ESC[?9001h` geschickt hat.

**Markieren:** `claude attach` erfasst die Maus. Markieren mit Umschalt+Ziehen geht in xterm.js unter Windows von selbst. Ein Hinweis dazu gehört in die Tastenhilfe oder die Doku der App, wo sie Tasten nennt.

**Blocked by:** None (can start immediately)

**Status:** ready-for-human — Luis: in einer Session mit deutscher Tastatur `@ { } [ ] \ | ~ €` und `´` + Buchstabe tippen und prüfen, dass sie so ankommen.

- [x] Unit-Tests für die Entscheidung je Taste, darunter: Strg+V, Strg+C mit und ohne Markierung, Umschalt+Enter, AltGr+Q bleibt unangetastet, Akzent-Taste bleibt unangetastet
- [x] E2E unter Windows: Text in der Zwischenablage, Strg+V, das nachgebaute `claude` zeigt ihn als Eingefügtes (mit Klammern), nicht als `^V`
- [x] E2E unter Windows: Umschalt+Enter ergibt im nachgebauten `claude` eine neue Zeile
- [x] Mit echtem `claude`: Text einfügen, mehrzeiligen Text einfügen, Bild einfügen (Strg+V und Alt+V), Umschalt+Enter, Strg+C bricht ab, Markieren mit Umschalt+Ziehen und Strg+C kopiert, Rechtsklick fügt ein
- [ ] Deutsche Tastatur: `@ { } [ ] \ | ~ €` und `´` + Buchstabe kommen richtig an
- [x] Welche Folge für Umschalt+Enter gewählt wurde, steht unter „Comments“
- [x] Unter macOS ändert sich nichts: Der Handler wird dort nicht eingehängt, ein Unit-Test hält das fest (nur durch Unit-Tests belegt, nach der Beta nicht neu geprüft)

## Comments

- Warum Strg+V heute nichts einfügt: xterm.js bildet Strg+Buchstabe auf ein Steuerzeichen ab und verwirft das Ereignis (`src/common/input/Keyboard.ts`), darum feuert kein `paste`. Unter macOS trägt Cmd+V `metaKey`, das xterm.js nicht anfasst.
- xterm.js 6.0.0 kennt weder Kitty-Tastatur noch win32-input-mode. Beides gibt es erst in den Betas. Der win32-Modus dort nimmt die Taste aus der US-Belegung (xterm.js #6169) und passt nicht zu deutschen Tastaturen.
- Strg+Enter lässt sich ohne erweiterte Tastenkodierung nicht von Enter unterscheiden. Nicht Teil dieses Tickets.
- Umgesetzt 4. Dezember 2026: `src/renderer/src/terminal-keys.ts` entscheidet je Taste als reine Funktion (`keyActionOf`, `mouseActionOf`), `terminalKeysFor(host)` gibt den Handler nur unter Windows. `TerminalPane.vue` hängt ihn ein, wenn es einen gibt, und führt die Aktion aus. Zwischenablage über den Hauptprozess: neuer Vertragsbereich `clipboard` (`readText`, `hasImage`, `writeText`), Electron 45 bietet dort nur die asynchrone API.
- **Umschalt+Enter (E-4): `\n`.** Mit echtem `claude attach` (2.1.336, mitgeliefertes ConPTY) geprüft: `zeile1`, `\n`, `zeile2` ergibt zwei Zeilen in der Eingabe, nichts wird abgeschickt, Claude Code zeigt „ctrl+g to edit in Notepad“. Die anderen beiden Folgen waren damit nicht mehr nötig.
- Echt geprüft in der App (Maschine 1): mehrzeiliger Text aus der Zwischenablage mit Strg+V kommt als zwei Zeilen in der Eingabe an, Umschalt+Enter macht eine dritte, Strg+C ohne Markierung leert die Eingabe, Rechtsklick ohne Markierung fügt ein.
- Offen, darum bleibt der Status: Bild einfügen (Strg+V mit Bild, Alt+V) und Markieren mit Umschalt+Ziehen plus Strg+C sind nicht echt geprüft (die Fernsteuerung kann Umschalt beim Ziehen nicht halten). Die deutsche Tastatur (`@ { } [ ] \ | ~ €`, Akzent-Tasten) braucht einen Menschen an der Tastatur; der Handler lässt AltGr, Strg+Alt, `Dead` und Eingabe-Editoren laut Unit-Test durch. Der Hinweis zum Markieren mit Umschalt+Ziehen fehlt noch in der Doku der App.
- Echt geprüft in `terminal/16` (2026-12-04, `claude` 2.1.336): Text, mehrzeiliger Text, Bild mit Strg+V und Alt+V (Bild über .NET in die Zwischenablage, claude beschrieb es richtig), Umschalt+Enter, Strg+C leert die Eingabe, Umschalt+Ziehen plus Strg+C kopiert, Rechtsklick fügt ein. Dabei behoben: Rechtsklick fügte doppelt ein (claude fügt im Mausmodus selbst ein), und jede Mausbewegung hob die Markierung auf. `hasImage` ist jetzt `readPaste`.
- Offen bleibt die deutsche Tastatur (`@ { } [ ] \ | ~ €`, Akzent-Tasten): braucht einen Menschen an der Tastatur. Luis: diese Zeichen in einer Session tippen und prüfen, dass sie so ankommen.
- Feinschliff 23 (4. Dezember 2026): Der Hinweis zum Markieren mit Umschalt+Ziehen steht jetzt im README (Tasten im Terminal unter Windows) und in `docs/user-flows.md`, Abschnitt 22. Offen bleibt nur die deutsche Tastatur.
- Gebündelt (6. Dezember 2026): Die Prüfung unter Windows ist Teil der [Windows-Abnahme in einer Sitzung](../../testarchitektur/issues/09-windows-abnahme-in-einer-sitzung.md) und wird hier abgehakt.
