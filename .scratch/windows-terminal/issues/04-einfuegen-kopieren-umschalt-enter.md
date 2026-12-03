# 04: Einfügen, Kopieren und Umschalt+Enter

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

**Status:** ready-for-agent

- [ ] Unit-Tests für die Entscheidung je Taste, darunter: Strg+V, Strg+C mit und ohne Markierung, Umschalt+Enter, AltGr+Q bleibt unangetastet, Akzent-Taste bleibt unangetastet
- [ ] E2E unter Windows: Text in der Zwischenablage, Strg+V, das nachgebaute `claude` zeigt ihn als Eingefügtes (mit Klammern), nicht als `^V`
- [ ] E2E unter Windows: Umschalt+Enter ergibt im nachgebauten `claude` eine neue Zeile
- [ ] Mit echtem `claude`: Text einfügen, mehrzeiligen Text einfügen, Bild einfügen (Strg+V und Alt+V), Umschalt+Enter, Strg+C bricht ab, Markieren mit Umschalt+Ziehen und Strg+C kopiert, Rechtsklick fügt ein
- [ ] Deutsche Tastatur: `@ { } [ ] \ | ~ €` und `´` + Buchstabe kommen richtig an
- [ ] Welche Folge für Umschalt+Enter gewählt wurde, steht unter „Comments“
- [ ] Unter macOS ändert sich nichts: Der Handler wird dort nicht eingehängt, ein Unit-Test hält das fest

## Comments

- Warum Strg+V heute nichts einfügt: xterm.js bildet Strg+Buchstabe auf ein Steuerzeichen ab und verwirft das Ereignis (`src/common/input/Keyboard.ts`), darum feuert kein `paste`. Unter macOS trägt Cmd+V `metaKey`, das xterm.js nicht anfasst.
- xterm.js 6.0.0 kennt weder Kitty-Tastatur noch win32-input-mode. Beides gibt es erst in den Betas. Der win32-Modus dort nimmt die Taste aus der US-Belegung (xterm.js #6169) und passt nicht zu deutschen Tastaturen.
- Strg+Enter lässt sich ohne erweiterte Tastenkodierung nicht von Enter unterscheiden. Nicht Teil dieses Tickets.
