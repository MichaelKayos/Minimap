# Recherche: Terminal unter Windows so glatt wie unter macOS

Stand: 3. Dezember 2026. Gemessen auf Maschine 1 (Windows 11, Build 26300, `conhost.exe` 10.0.26100.9949, node-pty 1.1.0, xterm.js 6.0.0, `claude` 2.1.322, Node 24.20). Die Messskripte lagen außerhalb des Repos und sind nicht eingecheckt. Ticket 01 baut sie als festes Skript nach.

## 1. Was gemessen ist

### 1.1 Eingebautes ConPTY gegen das mitgelieferte

node-pty 1.1.0 bringt ein eigenes ConPTY mit: `node_modules/node-pty/prebuilds/win32-x64/conpty/conpty.dll` und `OpenConsole.exe`, Version 1.23.251008001. Die Option `useConptyDll: true` schaltet es ein. Voreinstellung ist das in Windows eingebaute.

Kunsttest: Ein kleines Programm schreibt die Folgen, die eine moderne Terminal-Oberfläche nutzt. Verglichen wird, was beim Terminal ankommt.

| | eingebaut (10.0.26100) | mitgeliefert (1.23) |
|---|---|---|
| Reihenfolge | umsortiert: `ESC[?2026h` und `ESC[?2026l` kommen **vor** dem Text an, den sie einklammern | Byte für Byte wie geschrieben |
| Abfrage „kann synchronisierte Ausgabe?“ (`ESC[?2026$p`) | conhost antwortet selbst: unbekannt | geht an xterm.js, das mit Ja antwortet |
| Abfrage der Terminal-Version (`ESC[>0q`), der Hintergrundfarbe (OSC 11) | verschluckt | durchgereicht |
| Start | `ESC[2J`, Schreibmarke aus/an, Fenstertitel mit dem Pfad der EXE | nichts Eigenes |
| Größe ändern (120 → 80 Spalten) | zeichnet den ganzen Bildschirm neu (429 Bytes) | 0 Bytes |
| Beenden | forkt `conpty_console_list_agent`, meldet dabei „AttachConsole failed“ | direkt, rund 80 ms |
| Besonderheit | | fragt beim Start `ESC[c` (DA1) und wartet bis zu 3 s auf die Antwort |

Ohne Antwort auf DA1 kam die erste Ausgabe nach 3,1 s, mit Antwort nach 0,15 s. xterm.js beantwortet DA1 von selbst, wenn seine Eingabe schon mit der PTY verbunden ist.

### 1.2 Echtes `claude`

Eine Session ohne Nachricht in einem Ordner, dem Claude Code vertraut. Angehängt mit node-pty wie in Minimap, 120 × 40.

| Schritt | Zeit |
|---|---|
| `claude --bg` | 2,4 s |
| Erstes Anhängen an die frische Session: erstes Byte | 1,4 s |
| Erstes Anhängen: letzte Ausgabe des Aufbaus | 7,6 s |
| Späteres Anhängen: erstes Byte / Aufbau fertig | 0,1 s / 1,0 s |
| `claude stop` | 1,0 s |

`claude attach` läuft immer im Alternativ-Bildschirm mit Mauserfassung (`?1049h`, `?1000h`, `?1002h`, `?1003h`, `?1006h`), meldet Fokus (`?1004h`), nutzt eingeklammertes Einfügen (`?2004h`) und fragt die Terminal-Version ab.

| Beim späteren Anhängen | eingebaut | mitgeliefert |
|---|---|---|
| Bytes bis zum fertigen Bild | 3437 | 2132 |
| Schreibmarke aus / an | 17 / 17 | 11 / 4 |
| `ESC[2J` | 6 bis 8 | 5 |
| Bytes je Größenänderung | rund 5100 | rund 3800 |
| Abfrage der Terminal-Version kommt an | nein | ja |

Synchronisierte Ausgabe (`?2026h`) kam mit dem mitgelieferten ConPTY beim ersten Anhängen dreimal an, in richtiger Reihenfolge. Mit dem eingebauten nie.

**Einordnung:** Der Unterschied ist echt, aber kleiner als im Kunsttest. Den größten Teil der Wartezeit beim Start verursacht Claude Code selbst. Laut einem offenen Fehlerbericht hängt außerdem im Hintergrund-Dienst von Claude Code ein zweites, eingebautes ConPTY (`claude.exe --bg-pty-host`). Daran kann Minimap nichts ändern.

## 2. Was der Code heute tut

- **Ein Prozess je Terminal.** `windows-pty.ts` startet für jede Session einen eigenen `utilityProcess`, darin node-pty. Zehn Sessions sind zehn Hilfsprozesse, zehn conhost und zehn `claude attach`.
- **Jedes Stück Ausgabe einzeln.** Helfer → Hauptprozess → Fenster, ohne Bündeln, ohne Bremse.
- **Alle Sessions im Hintergrund werden sofort angehängt** (`syncWithSessions` im Store), alle zugleich.
- **Zweimal `kill`.** `terminals.ts` schickt nach 3 s ein zweites `kill`. Mit dem mitgelieferten ConPTY stürzt node-pty dabei ab (node-pty #983).
- **Tastatur:** kein eigener Handler. Strg+V schickt unter Windows das Steuerzeichen `0x16`, Umschalt+Enter ein einfaches Enter.
- **Größe:** gebremst wird nur beim Ziehen am Teiler, nicht beim Ziehen am Fensterrand.
- **Kacheln:** jede zeigt ein lebendes xterm.js mit WebGL, per `transform: scale(0.7)` verkleinert.
- **Umgebung:** `claudeEnvironment` setzt `TERM` und `COLORTERM`, reicht aber alles andere durch, auch `TERM_PROGRAM`, `WT_SESSION` und `VSCODE_*` eines Terminals, aus dem Minimap gestartet wurde.

## 3. Was andere machen

### 3.1 VS Code (gleiche Bausteine: xterm.js und node-pty)

| Thema | Lösung |
|---|---|
| ConPTY | liefert `conpty.dll` 1.25 mit, `terminal.integrated.windowsUseConptyDll` steht auf `true` |
| Prozesse | **ein** gemeinsamer PTY-Prozess (`utilityProcess`) für alle Terminals, mit Herzschlag alle 5 s |
| Bündeln | Ausgabe je Terminal 5 ms sammeln (`TerminalDataBufferer`) |
| Bremse | Oberfläche bestätigt je 5000 Zeichen. Über 100 000 unbestätigten hält `pause()` die PTY an, unter 5000 läuft sie weiter |
| Größe | Zeilen sofort, Spalten nach 100 ms. Unsichtbare Terminals erst, wenn Zeit ist |
| Strg+V | liest die Zwischenablage und ruft `terminal.paste()` |
| Strg+C | kopiert nur, wenn Text markiert ist, sonst `^C` |
| Rechtsklick | kopiert bei Markierung, fügt sonst ein |
| Beenden | 250 ms auf letzte Ausgabe warten, höchstens 5 s |
| Zeichner | bei verlorenem WebGL-Kontext auf DOM zurück, nie im Handler neu anlegen |

### 3.2 herdr (`herdrdev/herdr-app`, `herdrdev/herdr-core`)

Anderer Unterbau (Rust, GPUI, libghostty), aber dieselben Windows-Probleme.

- **Liefert ConPTY 1.24 mit**, fest gewählt und mit Prüfsumme. Begründung im Code: Das eingebaute verschluckt Abfragen und Antworten.
- **Ein Dienst besitzt alle Terminals.** Die App schaut nur zu. Bei Minimap entspricht dem `claude` als Dienst und `claude attach` als Zuschauer.
- **Anhängen in der richtigen Größe.** Die App wartet höchstens 100 ms auf das Layout und hängt dann an. Ein Bild in veralteter Größe wirft sie weg.
- **Umschalt+Enter und Esc als win32-input-mode**, sobald ConPTY `ESC[?9001h` anfragt. Format: `ESC[Vk;Sc;Uc;Kd;Cs;Rc_`.
- **Strg+V fügt Text der Zwischenablage ein**, wie Windows Terminal. Bilder liest das Programm selbst.
- **AltGr und Akzent-Tasten** gehen über die Zeicheneingabe des Systems, nicht über die Tastenkodierung.
- **Eigene Schriften** (JetBrains Mono, Symbols Nerd Font) liegen der App bei.

### 3.3 Claude Code selbst

- **Synchronisierte Ausgabe** wird beim Start abgefragt. `CLAUDE_CODE_FORCE_SYNC_OUTPUT=1` erzwingt sie, wenn das Terminal nicht antwortet.
- **`claude attach` ist immer Vollbild-Darstellung.** `tui` und `CLAUDE_CODE_DISABLE_ALTERNATE_SCREEN` gelten dort nicht.
- **Umschalt+Enter** geht von selbst nur in Windows Terminal ab 1.25 und in Terminals mit Kitty-Tastaturprotokoll. Strg+J und `\` + Enter gehen überall.
- **Bild einfügen** ist unter Windows Alt+V. Claude Code liest die Zwischenablage selbst.
- **Mausrad:** xterm.js schickt ein Ereignis je Raste. Die Doku empfiehlt dafür `CLAUDE_CODE_SCROLL_SPEED=3`.
- **Links:** `FORCE_HYPERLINK=1` erzwingt OSC 8.
- **Ruhende Sessions:** Nach etwa einer Stunde ohne Zuschauer hält Claude Code den Prozess einer Session an. Anhängen startet ihn neu („Session is starting“).
- **Offene Fehler bei Claude Code** (nicht von Minimap lösbar): angehängte Sessions zeichnen unter Windows bis zu 60-mal je Sekunde neu (#113049), falsche Breite nach Größenänderung (#80123, #110661), ein gesetztes, unbekanntes `TERM_PROGRAM` kostete in einem Bericht 3 s beim Start (#98832).

### 3.4 xterm.js 6.0.0

- **Synchronisierte Ausgabe** ist seit 6.0 eingebaut und immer an.
- **Strg+V:** xterm.js macht aus Strg+Buchstabe ein Steuerzeichen und verwirft das Ereignis. Darum feuert kein `paste`. Unter macOS trägt Cmd+V `metaKey`, das xterm.js nicht anfasst.
- **Kitty-Tastatur und win32-input-mode** gibt es erst in den Betas von 6.1/7.0. Stabil ist weiter 6.0.0.
- **AltGr:** xterm.js lässt Strg+Alt und `AltGraph` als dritte Ebene durch. Ein eigener Handler muss das auch tun.
- **WebGL:** Chromium erlaubt 16 Kontexte je Fenster und nimmt dann den ältesten weg. `WebglAddon.dispose()` gibt den Kontext in 0.19 nicht frei (#6068).
- **`transform: scale`:** Treffer der Maus stimmen in skalierten Terminals nicht (#6023). Die Kacheln nehmen keine Maus an, das passt.
- **Gebrochene Skalierung (125 %, 150 %):** WebGL und DOM rechnen die Zellbreite verschieden. Nach einem Wechsel des Zeichners muss `fit()` laufen.

## 4. Nicht geprüft

- Welcher Windows-Build das neue ConPTY eingebaut hat. Microsoft nennt keinen. 24H2 und 25H2 tragen laut Messung und Recherche das alte.
- Was `claude attach` unter ConPTY für Umschalt+Enter annimmt: `\n`, `ESC` + `\r` oder das win32-input-mode-Ereignis. Ticket 04 prüft es.
- Ob eine doppelte Antwort auf DA1 beim Programm als Eingabe ankommt.
- Ob `pause()` unter Windows den Prozess wirklich bremst. VS Code verlässt sich darauf.
- Was ein `utilityProcess` je Terminal an Zeit und Speicher kostet. Ticket 01 misst es.
- Alles unter macOS. Die Recherche lief nur unter Windows.

## 5. Quellen

- ConPTY-Neubau: <https://github.com/microsoft/terminal/pull/17510>, synchronisierte Ausgabe: <https://github.com/microsoft/terminal/pull/18826>
- node-pty: <https://github.com/microsoft/node-pty/releases>, Fehler #894 (DA1), #952, #965, #967, #983, #1025 unter <https://github.com/microsoft/node-pty/issues>
- VS Code: `src/vs/platform/terminal/common/terminal.ts`, `terminalDataBuffering.ts`, `node/terminalProcess.ts`, `node/ptyHostMain.ts`, `workbench/contrib/terminal/browser/terminalResizeDebouncer.ts`, `terminalContrib/clipboard/browser/terminal.clipboard.contribution.ts` in <https://github.com/microsoft/vscode>
- xterm.js: `src/common/input/Keyboard.ts`, `src/browser/Clipboard.ts`, `src/common/InputHandler.ts`, Fehler #6023, #6068, #6169 in <https://github.com/xtermjs/xterm.js>
- Claude Code: <https://code.claude.com/docs/en/terminal-config>, `/fullscreen`, `/env-vars`, `/keybindings`, Fehler #91142, #92771, #97501, #98832, #103327, #113049 in <https://github.com/anthropics/claude-code/issues>
- herdr: <https://github.com/herdrdev/herdr-app> (`src/win32_keys.rs`, `src/terminal.rs`), <https://github.com/herdrdev/herdr-core> (`scripts/fetch-conpty.ps1`, `crates/herdr-core/src/platform/windows.rs`)
