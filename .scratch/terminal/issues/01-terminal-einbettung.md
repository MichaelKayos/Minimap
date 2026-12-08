---
description: "Welche Desktop-Technik bettet ein vollwertiges Terminal mit PTY für das interaktive claude-Programm auf macOS und Windows am besten ein?"
---

# 01: Plattformübergreifende Terminal-Einbettung

**Früher:** `session-app/03`

Map: [Session-App](../../sessions/specs/session-app-map.md)

**Type:** research

**Status:** resolved

## Question

Welche Desktop-Techniken können ein vollwertiges Terminal (PTY), in dem das interaktive `claude`-Programm läuft, auf macOS und Windows einbetten? Mögliche Kandidaten:

- Electron mit xterm.js und node-pty
- Tauri mit xterm.js und einer Rust-PTY
- Flutter
- weitere

Zu vergleichen sind:
- Reife der PTY-Lösung unter Windows (ConPTY)
- Darstellungsqualität für Claude Codes TUI
- App-Größe und Aufwand
- Dateisystem-Beobachtung für den Explorer
- Pflegezustand der Bibliotheken

## Answer

- Für ConPTY unter Windows ist **node-pty** (Microsoft, steckt in VS Code) am reifsten und am besten gepflegt. **portable-pty** (Rust) hat seit Februar 2025 keinen Release, und ein Windows-kill-Fix ist noch nicht veröffentlicht.
- Für die Darstellung des TUI ist **xterm.js** im Webview der Standard. Es ist das gleiche Terminal wie in VS Code.
- **Flutter** (xterm.dart, flutter_pty) ist schwach gepflegt und experimentell. Wails bietet kein eigenes PTY.
- **Empfehlung:** Electron + xterm.js + node-pty + chokidar. Die schlanke Alternative ist Tauri 2 + xterm.js + portable-pty, mit mehr Rust- und Windows-Aufwand. Die Entscheidung fällt in einem späteren Ticket.

[Rechercheergebnis](../../sessions/research/session-app/03-terminal-einbettung.md)
