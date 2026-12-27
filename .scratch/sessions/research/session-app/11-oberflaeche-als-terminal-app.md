# Recherche: Oberfläche als Terminal-App (TUI)

Ticket: [11-oberflaeche-als-terminal-app](../../../architecture/issues/02-oberflaeche-als-terminal-app.md)
Stand: 2026-11-28. Repo-Daten (Stars, Releases, letzte Pushes, Issues) wurden über die GitHub-API, npm, crates.io und PyPI abgefragt.

**Lokal beobachtet vs. dokumentiert:** Auf diesem Mac sind weder `tmux`, `zellij`, Go, Rust/Cargo noch Node installiert (lokal geprüft mit `which`). Es wurde deshalb **nichts lokal ausprobiert**. Alle Aussagen unten sind **dokumentiert** (Doku, Quellcode, Issues), außer wo „Einschätzung“ steht.

## Kurzfassung

- **Terminal im Terminal geht grundsätzlich.** tmux und zellij tun genau das, und die Claude-Code-Doku beschreibt tmux als unterstützt, mit Einschränkungen (Konfiguration für Shift+Enter, Benachrichtigungen, Bilder; mehr Flackern, weil tmux bis 3.6 kein synchronisiertes Ausgeben kann). Selbst gebaute Einbettungen mit Bibliotheken (Go `x/vt`, Rust `vt100`, Python `pyte`) sind **weniger vollständig** als tmux oder xterm.js.
- **Live-Kacheln gehen nur eingeschränkt.** Text lässt sich im Terminal nicht verkleinern. Eine Kachel zeigt entweder Claude in Kachelgröße (sehr wenige Zeilen) oder nur die letzten Zeilen als Textausschnitt. Farbige Rahmen sind leicht.
- **Explorer:** Baum, Live-Aktualisierung, Code-Vorschau und Suche gehen gut. **Bilder** gehen nur in Kitty, Ghostty, iTerm2 und Windows Terminal (Sixel), **nicht in Terminal.app** (dort nur Ersatz aus Blockzeichen). **Cmd+P** kommt nicht zuverlässig an, Ersatz Strg+P. **Rechtsklick-Menü** und **Ziehen aufs Terminal** sind nur als selbst gezeichnete Nachbildung mit Maus-Ereignissen möglich.
- **Windows:** Ink + node-pty und Bubble Tea + `x/xpty` können ConPTY. zellij hat eigene Windows-Builds. **tmux gibt es nicht nativ für Windows.** Textual + pyte hat keinen fertigen Windows-Weg.
- **Bester TUI-Kandidat (Empfehlung):** **Ink (TypeScript) + node-pty + @xterm/headless.** Gleiche Sprache, gleiche PTY- und Datenschicht wie im Electron-Plan, und xterm.js ist der vollständigste Emulator. Die Darstellung des Terminal-Puffers in Ink und das Kachel-Raster müssen aber selbst gebaut werden.
- **Gegen Electron:** Electron schafft alle Punkte aus Layout und Explorer **gleichwertig**. Eine TUI verliert bei Bildern (Terminal.app), Cmd+P, Ziehen, Rechtsklick, Markdown-Darstellung und Live-Kacheln. Die Entscheidung fällt in [Ticket 12](../../../architecture/issues/03-electron-oder-terminal-app.md).

## Ergebnistabelle: Layout- und Explorer-Punkte

Spalten: **Ink** = Ink + node-pty + @xterm/headless (bester Kandidat), **tmux/zellij** = Multiplexer als Grundlage mit eigener Steuer-Oberfläche, **Electron** = bisheriger Plan zum Vergleich.

| Punkt (aus [app-rahmen/01](../../../app-rahmen/issues/01-fenster-layout.md) / [dateien/01](../../../dateien/issues/01-datei-explorer.md)) | Ink (TUI) | tmux/zellij als Basis | Electron |
|---|---|---|---|
| Darkmode | gleichwertig (Farben hängen aber vom Terminal-Thema ab) | gleichwertig (wie Ink) | gleichwertig |
| Startseite mit Umgebungs-Karten, oranger Rahmen | gleichwertig (Karten aus Rahmenzeichen) | gleichwertig | gleichwertig |
| Explorer links, immer sichtbar, Baum mit Klappen, Symbole | eingeschränkt (Symbole nur mit Nerd Font oder Unicode) | eingeschränkt (eigenes Pane) | gleichwertig |
| Raster aus Kacheln, Spaltenzahl nach Breite | gleichwertig (selbst gebaut) | eingeschränkt (Pane-Layout von tmux/zellij, kein freies Raster) | gleichwertig |
| Farbiger Statusrahmen, Leuchten/getönter Hintergrund | eingeschränkt (Rahmenfarbe ja, „Leuchten“ nein) | eingeschränkt (Rahmenfarbe pro Pane nur begrenzt steuerbar, Einschätzung) | gleichwertig |
| Live-Ausschnitt des Terminals in der Kachel | eingeschränkt (Claude in Kachelgröße oder nur letzte Textzeilen) | eingeschränkt (kleines Pane oder `capture-pane`-Text, wie claude-squad) | gleichwertig (xterm.js mit kleiner Schrift skalierbar) |
| Vollbild einer Session, Explorer bleibt links | gleichwertig (Emulator in großem Bereich) | gleichwertig (echtes Pane, beste Darstellung) | gleichwertig |
| Kopfzeile mit Wechsel-Kästchen, Esc zurück | eingeschränkt (Esc braucht Claude selbst, anderes Kürzel nötig) | eingeschränkt (Präfix-Taste von tmux/zellij) | gleichwertig |
| Klick auf Kachel, Maus allgemein | gleichwertig (Maus-Protokoll) | gleichwertig | gleichwertig |
| Baum aktualisiert sich live | gleichwertig (chokidar) | gleichwertig | gleichwertig |
| Code-Vorschau mit Syntaxfarben | gleichwertig (z. B. Shiki mit ANSI-Ausgabe, Einschätzung) | gleichwertig | gleichwertig |
| Markdown gerendert + Umschalter | eingeschränkt (nur Fett, Farben, Einrückung; keine echten Schriftgrößen) | eingeschränkt | gleichwertig |
| Bildvorschau | eingeschränkt: Kitty, Ghostty, iTerm2 ≥ 3.5, Windows Terminal ≥ 1.22 (Sixel); **Terminal.app nicht möglich** (nur Blockzeichen-Ersatz) | eingeschränkt, zusätzlich `allow-passthrough` in tmux nötig | gleichwertig |
| „Im Standardprogramm öffnen“, „Im Finder zeigen“, „Pfad kopieren“ | gleichwertig (`open`, `open -R`, `pbcopy`; Windows: `start`, `explorer /select`) | gleichwertig | gleichwertig |
| Rechtsklick-Menü | eingeschränkt (selbst gezeichnetes Menü; Verhalten je Terminal ungeprüft) | eingeschränkt | gleichwertig (natives Menü) |
| Datei aufs Terminal ziehen → `@pfad` einfügen | eingeschränkt (Nachbildung: Maustaste im Baum drücken, über dem Terminal loslassen; kein Zieh-Bild) | eingeschränkt | gleichwertig |
| Cmd+P (Windows Strg+P) | eingeschränkt: Cmd kommt meist nicht an → Strg+P oder Lupe; möglicher Konflikt mit Claudes eigenen Kürzeln | eingeschränkt | gleichwertig |
| Shift+Enter, Tastenkürzel in Claude | eingeschränkt (App muss Tasten selbst weiterreichen, siehe unten) | eingeschränkt (tmux-Konfiguration nötig, dokumentiert) | gleichwertig (VS-Code-ähnlich, `/terminal-setup`) |

Nichts ist ganz **nicht möglich**, außer **Bildvorschau in Terminal.app**.

## Details

### 1. Terminal im Terminal (PTY + VT-Emulation)

**Claude Code im Multiplexer (dokumentiert):**
- In tmux braucht Claude Code für Shift+Enter und Benachrichtigungen `extended-keys`, `allow-passthrough` und `focus-events`. Quelle: https://code.claude.com/docs/en/terminal-config.md (Abschnitt „Configure tmux“)
- Der Vollbild-Modus (`/tui fullscreen`) läuft in tmux mit drei Einschränkungen: Mausmodus in tmux nötig; nicht mit `tmux -CC` in iTerm2; tmux bis 3.6 kann kein synchronisiertes Ausgeben, deshalb mehr Flackern. Quelle: https://code.claude.com/docs/en/fullscreen.md (Abschnitt „Use with tmux“)
- Shift+Enter geht ohne Einrichtung nur in Terminals mit Kitty-Tastatur-Protokoll (Ghostty, Kitty, iTerm2, WezTerm, Warp, Windows Terminal ≥ 1.25). Quelle: https://code.claude.com/docs/en/terminal-config.md
- Offene Claude-Code-Issues zu Multiplexern, z. B. Shift+Enter in zellij unter Windows (#111141), Scrollen in zellij (#101238), Scroll-Flut in Multiplexern (#9935). Quellen: https://github.com/anthropics/claude-code/issues/111141, https://github.com/anthropics/claude-code/issues/101238, https://github.com/anthropics/claude-code/issues/9935

**Emulator-Bibliotheken (Quellcode/Issues):**
- **Go `charmbracelet/x/vt`:** eigener Emulator von Charm, kann Alternativ-Bildschirm (1049), SGR-Maus (1006), Bracketed Paste. In `key.go` steht aber: „TODO: Support Kitty, CSI u, and XTerm modifyOtherKeys“. Das Repo nennt sich selbst „experimental packages with no promises of backwards compatibility“. Letzte vt-Änderung 2026-10-12 („fixes for interactive bash in crush“). Quellen: https://github.com/charmbracelet/x/tree/main/vt, https://github.com/charmbracelet/x/blob/main/vt/key.go, https://github.com/charmbracelet/x
- **Rust `vt100`** (0.18.1, 2026-10): für Programme gedacht, „that want to run other terminal applications - programs like screen or tmux“. Offenes Issue zu Modus 2026 (synchronisiertes Ausgeben), #43. Quelle: https://github.com/doy/vt100-rust, https://github.com/doy/vt100-rust/issues/43
- **Rust `tui-term`** (0.3.4, 2026-04, 234 Stars): Ratatui-Widget auf Basis von `vt100` und `portable-pty`. README: „work in progress“. Quelle: https://github.com/a-kenji/tui-term, https://crates.io/crates/tui-term
- **Rust `alacritty_terminal`** (0.26.0, 2026-04): Emulator-Kern von Alacritty, als Bibliothek nutzbar; kein fertiges Ratatui-Widget gefunden. Quelle: https://crates.io/crates/alacritty_terminal
- **Python `pyte`**: letzter Release 0.8.2 vom 2023-11. `textual-terminal` (auf pyte) letzter Release 0.3.0 vom 2023-01, letzter Push 2024-06. Quellen: https://pypi.org/project/pyte/, https://github.com/mitosch/textual-terminal
- **Node `@xterm/headless`** 6.0.0 (2025-12): xterm.js ohne Browser, läuft in Node. Gleicher Kern wie im VS-Code-Terminal. Für Ink gibt es kein fertiges Terminal-Widget (npm-Suche ohne Treffer); man muss den Puffer selbst in Ink-Text übersetzen. Quellen: https://www.npmjs.com/package/@xterm/headless, https://github.com/xtermjs/xterm.js

**Tasten weiterreichen (Einschätzung):** In jeder Einbettung empfängt die äußere App die Tasten und schreibt Bytes in das PTY. Für Shift+Enter muss sie also selbst eine Folge senden, die Claude versteht (wie die Tastenbelegung, die `/terminal-setup` für VS Code einträgt). Das setzt voraus, dass das **äußere** Terminal Shift+Enter überhaupt unterscheidbar meldet (Kitty-Protokoll). Nicht geprüft.

**Vollbild durch Übergabe:** Statt Emulation kann die App das ganze Terminal an `claude` übergeben (z. B. Bubble Tea `tea.ExecProcess`). Dann ist Claude perfekt dargestellt, aber der Explorer links ist während dieser Zeit weg. Das widerspricht dem Layout („Explorer bleibt links stehen“). Einschätzung.

### 2. Raster mit Live-Kacheln

- Terminal-Text hat feste Zellgröße. Eine Kachel von z. B. 40×12 Zellen zeigt Claude nur in dieser Größe; das PTY muss auf diese Größe gestellt werden, und beim Öffnen im Vollbild wird neu umgebrochen (Resize). Einschätzung.
- Vorbild: **claude-squad** (Go, Bubble Tea v1 + creack/pty, 8,9k Stars) verwaltet mehrere Claude-Sessions über **tmux** und zeigt eine Vorschau. Es setzt tmux voraus. Quelle: https://github.com/smtg-ai/claude-squad (README „Prerequisites: tmux“, `go.mod`)
- Mehrere Emulatoren gleichzeitig zu rendern kostet CPU; bei Ink (React-Neuberechnung) besonders zu prüfen. Einschätzung, nicht gemessen.

### 3. Explorer-Punkte

**Bildvorschau je Terminal:**

| Terminal | Protokoll | Quelle |
|---|---|---|
| Kitty ≥ 0.28 | Kitty-Grafikprotokoll | https://sw.kovidgoyal.net/kitty/graphics-protocol/, https://code.claude.com/docs/en/plugins/mods/gallery.md |
| Ghostty | Kitty-Grafikprotokoll | https://code.claude.com/docs/en/plugins/mods/gallery.md |
| iTerm2 ≥ 3.5 | iTerm2-Inline-Bilder (Claude Code zeichnet dort Bilder nur im Vollbild-Modus) | https://iterm2.com/documentation-images.html, https://code.claude.com/docs/en/plugins/mods/gallery.md |
| Windows Terminal ≥ 1.22 | Sixel („Terminal and conhost now support Sixels!“) | https://github.com/microsoft/terminal/releases/tag/v1.22.2362.0, PR #17421 |
| Terminal.app | keine Grafik-Unterstützung dokumentiert; Claude Code nennt es nicht | (keine Primärquelle für „nein“; nur Fehlen in obigen Listen) |
| in tmux | nur mit tmux ≥ 3.3, `allow-passthrough` und `focus-events` | https://code.claude.com/docs/en/plugins/mods/gallery.md („Draw an Image inside tmux“) |

- Bibliotheken: `ratatui-image` 11.1.0 (2026-10) kann Sixel, Kitty und iTerm2 und fällt sonst auf Halbblock-Zeichen zurück. Quelle: https://github.com/ratatui/ratatui-image

**Maus, Rechtsklick, Ziehen:**
- Claude Code selbst fängt im Vollbild-Modus Maus-Ereignisse ab (Klicken, Ziehen zum Markieren, Scrollen). Das zeigt: Mausbedienung in TUIs funktioniert. Quelle: https://code.claude.com/docs/en/fullscreen.md („Use the mouse“)
- iTerm2 meldet Mausereignisse nur, wenn im Profil „Enable mouse reporting“ an ist. Quelle: https://code.claude.com/docs/en/fullscreen.md („Mouse wheel scrolling“)
- Bubble Tea v2 bietet `MouseModeCellMotion`/`MouseModeAllMotion`; damit lassen sich Drücken, Bewegen und Loslassen auswerten (Grundlage für Zieh-Nachbildung). Quelle: https://github.com/charmbracelet/bubbletea/blob/main/UPGRADE_GUIDE_V2.md
- Ein Rechtsklick wird im Maus-Protokoll als Taste gemeldet; das Menü muss die App selbst zeichnen. Ob jedes Terminal (z. B. Terminal.app) den Rechtsklick weitergibt statt eigenes Menü zu zeigen, wurde nicht geprüft.

**Cmd-Taste:**
- Claude-Code-Doku: „the terminal mouse protocol has no way to encode the Cmd key“. Quelle: https://code.claude.com/docs/en/fullscreen.md
- Das Kitty-Tastatur-Protokoll kennt `super` („the command key on mac keyboards“). Quelle: https://sw.kovidgoyal.net/kitty/keyboard-protocol/ — aber Terminals belegen Cmd-Kürzel meist selbst (Einschätzung). Bubble Tea v2 kann „Keyboard Enhancements“ anfordern. Quelle: https://github.com/charmbracelet/bubbletea/blob/main/UPGRADE_GUIDE_V2.md
- Folge: Strg+P bzw. ein eigenes Kürzel statt Cmd+P.

### 4. Windows

| Kandidat | ConPTY | Pflege | Quelle |
|---|---|---|---|
| Ink + node-pty | ja, nur ConPTY | node-pty 1.1.0, Beta-Reihe 1.2.0 aktiv; siehe [Recherche 03](03-terminal-einbettung.md) | https://github.com/microsoft/node-pty |
| Bubble Tea + `x/xpty` / `x/conpty` | ja (`conpty_windows.go`) | aktiv, aber „experimental“ | https://github.com/charmbracelet/x/tree/main/xpty |
| Ratatui + tui-term / portable-pty | ja | portable-pty seit 0.9.0 (2025-02) ohne Release, Windows-kill-Fix nur auf `main` (siehe Recherche 03) | https://crates.io/crates/portable-pty |
| Textual + pyte | kein eingebauter Weg; Pythons `pty` ist nur Unix, man bräuchte z. B. pywinpty (nicht untersucht) | pyte seit 2023 ohne Release | https://pypi.org/project/pyte/ |
| tmux | **nein**, läuft laut README auf „OpenBSD, FreeBSD, NetBSD, Linux, macOS and Solaris“ → unter Windows nur WSL o. ä. | aktiv (3.8, 2026-09) | https://github.com/tmux/tmux |
| zellij | ja, eigene Windows-Builds (`x86_64-pc-windows-msvc`); 0.46.0: „works on linux, mac and windows“ | sehr aktiv (0.46.1, 2026-11-24), aber ~2000 offene Issues | https://github.com/zellij-org/zellij/releases |

### 5. Datenquellen je Sprache

- Agent SDK mit `listSessions` gibt es offiziell für **TypeScript** und **Python** (`list_sessions()`). Quellen: https://code.claude.com/docs/en/agent-sdk/typescript.md, https://code.claude.com/docs/en/agent-sdk/python.md
- **Go und Rust** haben kein offizielles SDK: dort JSONL selbst lesen oder ein kleines Node-Hilfsprogramm aufrufen. `claude agents --json` geht in jeder Sprache (Prozess starten). Einschätzung.

### 6. Pflegezustand (GitHub/Registries, 2026-11-28)

| Bibliothek | Stand |
|---|---|
| Ink | 8.0.0 (2026-10-03), 40k Stars, 29 offene Issues |
| Bubble Tea | v2.2.0 (2026-11-26), 46k Stars |
| charmbracelet/x (vt, xpty) | letzter Push 2026-11-26, „experimental“ |
| Ratatui | 0.30.2 (2026-06), 23k Stars, aktiv |
| tui-term | 0.3.4 (2026-04), „work in progress“ |
| Textual | 8.2.8 (2026-06), 38k Stars |
| pyte / textual-terminal | 2023 / 2023, kaum gepflegt |
| tmux | 3.8 (2026-09) |
| zellij | 0.46.1 (2026-11-24) |

## Bewertung der Kandidaten

1. **Ink + node-pty + @xterm/headless (empfohlen als bester TUI-Kandidat).** Vorteile: TypeScript wie geplant; SDK `listSessions`, chokidar, Shiki direkt nutzbar; node-pty mit bester ConPTY-Pflege; xterm.js ist der vollständigste Emulator. Nachteile: kein fertiges Terminal-Widget für Ink, Puffer-zu-Ink-Darstellung und Raster selbst bauen; Leistung mehrerer Live-Kacheln ungeprüft.
2. **Bubble Tea v2 + x/vt + x/xpty.** Stark gepflegt, Charm nutzt `x/vt` selbst (Crush). Aber `x/vt` ohne Kitty-Tastatur-Protokoll (TODO im Code), „experimental“, und kein SDK in Go.
3. **tmux oder zellij als Basis.** Beste Darstellung von Claude, weil ausgereift und von Claude Code dokumentiert (tmux). Aber: tmux nicht auf Windows; freies Kachel-Raster, Statusrahmen und Explorer-Interaktion (Ziehen in ein anderes Pane) sind schwer steuerbar. zellij wäre unter Windows möglich, sein Plugin-System wurde hier nicht vertieft geprüft.
4. **Ratatui + tui-term.** Funktioniert, aber `vt100` ohne Modus 2026, tui-term „work in progress“, portable-pty mit alten Releases, kein SDK.
5. **Textual + pyte.** Nicht empfohlen: pyte und textual-terminal kaum gepflegt, kein Windows-PTY.

## Empfehlung (nur Empfehlung, die Entscheidung fällt in Ticket 12)

- Wenn TUI, dann **Ink + node-pty + @xterm/headless**. Vor einer Entscheidung einen kleinen Prototyp bauen: ein Claude in einem Bereich neben einem Baum, plus vier Mini-Kacheln; prüfen in iTerm2, Ghostty und Terminal.app: Shift+Enter, Esc, Maus, Resize, Flackern.
- **Electron bleibt technisch überlegen** für dieses Layout: alle Punkte gleichwertig, keine Abhängigkeit vom Terminal des Nutzers (Bilder, Cmd+P, Rechtsklick, Ziehen). Die TUI gewinnt bei Größe, Startzeit und „läuft im gewohnten Terminal“.
