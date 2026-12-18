---
description: "Lässt sich die Oberfläche statt mit Electron als Terminal-App (TUI) umsetzen, und welcher Kandidat schneidet am besten ab?"
---

# 02: Lässt sich die Oberfläche als Terminal-App umsetzen?

**Früher:** `technik/03`, davor `session-app/11`

Map: [Session-App](../../sessions/specs/session-app-map.md)

**Type:** research

**Status:** resolved

## Question

Kann die gewünschte Oberfläche statt mit Electron als Terminal-App (TUI) gebaut werden, die in einem normalen Terminal läuft? Maßstab sind die Entscheidungen aus [Fenster-Layout](../../app-rahmen/issues/01-fenster-layout.md) und [Wie verhält sich der Datei-Explorer?](../../dateien/issues/01-datei-explorer.md) sowie die Bedingungen: macOS in v1, später Windows ohne Neuschreiben.

Mögliche Kandidaten:
- Ink (TypeScript/React, wie Claude Code selbst)
- Bubble Tea (Go)
- Ratatui (Rust), mit tui-term o. ä.
- Textual (Python)
- tmux (oder zellij) als Grundlage, mit eigener Steuer-Oberfläche

Zu prüfen, pro Kandidat:
- **Terminal im Terminal:** Kann das interaktive `claude` in einem Bereich (Kachel oder Vollbild) eingebettet werden, also mit PTY und VT-Emulation? Wie zuverlässig wird Claudes TUI dabei dargestellt? Oder übergibt man im Vollbild einfach das ganze Terminal?
- **Raster mit Live-Kacheln:** Können mehrere laufende Sessions gleichzeitig als Kacheln mit farbigem Statusrahmen gezeigt werden?
- **Explorer-Punkte:** Dateibaum mit Live-Aktualisierung, Code- und Markdown-Vorschau, Bildvorschau (in welchen Terminals: iTerm2, Kitty, Ghostty, Terminal.app, Windows Terminal?), Rechtsklick-Menü, Datei aufs Terminal ziehen, Cmd+P bzw. Ersatz.
- **Windows:** ConPTY-Unterstützung und Pflegezustand der PTY-Bibliothek; tmux nur über WSL?
- **Datenquellen:** Passen Agent SDK (`listSessions`), `claude agents --json` und JSONL-Lesen zur Sprache?
- **Pflegezustand** der Bibliotheken und bekannte Probleme.

Ergebnis: Welche Punkte aus Layout und Explorer gehen gleichwertig, eingeschränkt oder gar nicht? Welcher TUI-Kandidat ist der beste, und wie schneidet er gegen Electron ab?

## Answer

- Claude in einem Bereich einer anderen TUI geht (PTY + Emulator); am ausgereiftesten in tmux/zellij, eigene Emulatoren (Go `x/vt`, Rust `vt100`, `pyte`) sind lückenhafter.
- Live-Kacheln nur eingeschränkt: Text lässt sich nicht verkleinern, Kacheln zeigen Claude in Mini-Größe oder nur die letzten Zeilen.
- Explorer: Baum, Live-Aktualisierung, Code und Suche gehen; Bilder nur in Kitty, Ghostty, iTerm2 und Windows Terminal, nicht in Terminal.app; Cmd+P, Rechtsklick und Ziehen nur als Ersatz.
- Windows: node-pty, `x/xpty` und zellij können ConPTY; tmux nur über WSL.
- Bester TUI-Kandidat: Ink + node-pty + @xterm/headless (TypeScript, gleiche Datenschicht); Electron schafft alle Punkte gleichwertig.

[Rechercheergebnis](../../sessions/research/session-app/11-oberflaeche-als-terminal-app.md)
