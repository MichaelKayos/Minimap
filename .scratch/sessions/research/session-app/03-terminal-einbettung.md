# Recherche: Plattformübergreifende Terminal-Einbettung

Ticket: [03-terminal-einbettung](../../../terminal/issues/01-terminal-einbettung.md)
Stand: 2026-11-28. Repo-Daten (Stars, Releases, Issues) wurden über die GitHub-API, npm, crates.io und pub.dev abgefragt.

## Kurzfassung

- Für ein **PTY unter Windows (ConPTY)** gibt es zwei ernsthafte Bausteine: **node-pty** (Microsoft, steckt in VS Code) und **portable-pty** (aus WezTerm, Rust). node-pty ist deutlich besser gepflegt und erprobt.
- Für die **Darstellung** ist **xterm.js** (läuft in einem Webview) praktisch konkurrenzlos. Es ist das Terminal in VS Code, und Claude Code wird dort täglich genutzt.
- **Flutter** (xterm.dart + flutter_pty) ist aktuell zu wenig gepflegt.
- **Empfehlung (Entscheidung bei dir):** Electron + xterm.js + node-pty + chokidar. Tauri 2 + xterm.js + portable-pty ist die schlanke Alternative mit mehr Eigenarbeit unter Windows.

## Vergleichstabelle

| Kriterium | Electron + xterm.js + node-pty | Tauri 2 + xterm.js + portable-pty | Flutter + xterm.dart + flutter_pty | Wails v3 (Go) + xterm.js |
|---|---|---|---|---|
| PTY unter Windows | ConPTY, gute Reife, aktiv gepflegt. Offene Fehler betreffen vor allem kill/Abbau (siehe unten) | ConPTY über portable-pty. Letzter crates.io-Release 0.9.0 vom 2025-02; ein Windows-kill-Fix liegt nur auf `main` | flutter_pty nennt sich selbst „experimental“, letzter Release 2025-01 | Keine eigene PTY-Lösung; man bräuchte eine Go-Bibliothek (nicht untersucht) |
| TUI-Darstellung (Farben, Maus, Resize, Shortcuts) | xterm.js, WebGL-Renderer, das gleiche Terminal wie in VS Code | xterm.js im System-Webview (WKWebView / WebView2); auf beiden Systemen modernes Chromium bzw. WebKit | xterm.dart, letzter Release v4.0.0 vom 2024-02, offene Issues zu „Stuttering“ und neueren Flutter-Versionen | xterm.js (wie Tauri) |
| App-Größe | Groß, weil Chromium und Node mitgeliefert werden (Erfahrungswert grob 80–150 MB, nicht aus Primärquelle) | Klein, weil das System-Webview genutzt wird. WebView2 ist ab Windows 10 (April 2018) und 11 Teil des Systems | Mittel | Klein (System-Webview) |
| Aufwand für Solo-Entwickler | Am geringsten: alles in TypeScript, viele Beispiele (VS Code, Hyper, Tabby). Nativer Build von node-pty (Electron-Rebuild) nötig | Mittel: Rust-Backend für PTY-Brücke. Das Plugin `tauri-plugin-pty` ist sehr jung (22 Stars, „Developing!“), also eher eigene Brücke schreiben | Hoch, wenig Ökosystem | Mittel bis hoch (Go plus eigene PTY-Brücke) |
| Dateibeobachtung (Explorer) | chokidar 6.0.0 (2026-10) | `tauri-plugin-fs` mit Feature `watch` (`watch` / `watchImmediate`, rekursiv möglich), dazu `notify` 9.0.0 (2026-11) in Rust | Dart `watcher`-Paket (nicht vertieft untersucht) | Go `fsnotify` (nicht vertieft untersucht) |
| Pflegezustand | Electron, xterm.js und node-pty sind alle sehr aktiv (Pushes im Nov 2026) | Tauri sehr aktiv (v2.13.0 am 2026-11-28); portable-pty mit langsamen Releases | Schwach (xterm.dart letzter Push 2025-06, flutter_pty 2025-01) | Wails v3.0.0 stabil seit 2026-10-26, v3.1.0 am 2026-11-01 |

## Details pro Baustein

### xterm.js (Darstellung)
- Unterstützt curses-Programme wie vim und tmux inklusive Mausereignissen. Dazu GPU-Rendering über das WebGL-Addon, Unicode-11- und Graphem-Addons, IME, Links, Suche und Fit-Addon für Resize. Quelle: https://github.com/xtermjs/xterm.js
- Wird von VS Code, Tabby, Hyper, JupyterLab, Theia, Wave Terminal und weiteren genutzt. Quelle: https://github.com/xtermjs/xterm.js
- Stabile Version `@xterm/xterm` 6.0.0 (Release 2025-12-22), Betas laufend aus `master`. `@xterm/addon-webgl` 0.19.0. Quellen: https://github.com/xtermjs/xterm.js/releases, https://registry.npmjs.org/@xterm/xterm
- **Bezug zu Claude Code:** Im Claude-Code-Repo gibt es offene Issues speziell zu xterm.js-Terminals, zum Beispiel Tab-/Pfeil-Annahme von Vorschlägen (#106562) und Unicode-Breiten bei Emojis (#105454). Das zeigt: Es wird breit genutzt, aber Kleinigkeiten (Unicode-Addon, Tastenbelegung) muss man selbst prüfen. Quellen: https://github.com/anthropics/claude-code/issues/106562, https://github.com/anthropics/claude-code/issues/105454

### node-pty (PTY für Node/Electron)
- Läuft auf Linux, macOS und Windows. Unter Windows nur noch ConPTY (winpty wurde entfernt), ab Windows 10 1809. Quelle: https://github.com/microsoft/node-pty
- Benötigt mindestens Node 16 bzw. Electron 19. Die Node-Unterstützung folgt der Version, die VS Code nutzt. Nicht thread-sicher. Quelle: https://github.com/microsoft/node-pty
- Nutzer: VS Code, Hyper, Theia und weitere. Quelle: https://github.com/microsoft/node-pty
- Stabil auf npm: 1.1.0. Aktive Beta-Reihe 1.2.0 (beta.17 vom 2026-10-22). Quellen: https://registry.npmjs.org/node-pty, https://github.com/microsoft/node-pty/releases
- **Offene ConPTY-Issues** (rund 20 offen). Sie betreffen vor allem das Beenden und Aufräumen von Prozessen, zum Beispiel doppeltes `kill()` mit Absturz (#983), Handle-Lecks (#947, #965) und unbehandelte Socket-Fehler (#960). Für eine App mit mehreren Sessions heißt das: `kill()` nur einmal aufrufen, Fehler-Handler setzen und den Abbau gut testen. Quelle: https://github.com/microsoft/node-pty/issues?q=is%3Aissue+is%3Aopen+conpty

### portable-pty (PTY für Rust/Tauri)
- Teil des WezTerm-Repos. Letzte Version auf crates.io 0.9.0 vom 2025-02-11, sehr viele Downloads. Quelle: https://crates.io/crates/portable-pty
- Auf `main` wird weitergearbeitet (zum Beispiel Wechsel von winapi auf windows-sys, 2026-08). Ein Windows-Fix für `kill()` ist aber noch in keinem Release (Issue #8338, offen). Dazu kommen ältere offene Windows-Issues (#6783 „0.9.0 doesn't work on windows“, #4205 PATH-Problem). Quellen: https://github.com/wezterm/wezterm/issues/8338, https://github.com/wezterm/wezterm/issues/6783, https://github.com/wezterm/wezterm/issues/4205
- `tauri-plugin-pty` 0.3.1 (2026-07) verbindet das mit xterm.js. README: „Developing!“, 22 Stars, keine Releases auf GitHub. Quelle: https://github.com/Tnze/tauri-plugin-pty

### Tauri 2
- Sehr aktiv: v2.13.0 am 2026-11-28. Quelle: https://github.com/tauri-apps/tauri/releases
- Kleine Binaries, weil das System-Webview genutzt wird. WebView2 ist auf Windows 10 (ab April 2018) und 11 Teil des Betriebssystems. Der Standard-Installer lädt es bei Bedarf nach (0 MB zusätzlich). Quellen: https://v2.tauri.app/concept/size/, https://v2.tauri.app/distribute/windows-installer/
- Dateibeobachtung: `tauri-plugin-fs` mit Feature `watch`, Rechte `fs:allow-watch` und dazu ein Pfad-Scope. Quelle: https://v2.tauri.app/plugin/file-system/

### Flutter (xterm.dart + flutter_pty)
- xterm.dart: letzter Release v4.0.0 (2024-02), letzter Push 2025-06, 111 offene Issues, darunter „Major issues with the latest flutter“ (#207) und „Stuttering using interactive commands“ (#73). Quelle: https://github.com/TerminalStudio/xterm.dart/issues
- flutter_pty: README nennt es „an experimental package“, letzte Version 0.4.2 (2025-01). Offenes Issue zu `flutter_pty.dll` unter Windows (#202). Quellen: https://github.com/TerminalStudio/flutter_pty, https://pub.dev/packages/flutter_pty

### Wails
- v3.0.0 stabil seit 2026-10-26, v3.1.0 am 2026-11-01. Quelle: https://github.com/wailsapp/wails/releases
- Bietet kein eigenes PTY. Es müsste eine Go-PTY-Bibliothek mit ConPTY-Unterstützung dazukommen. Das wurde hier nicht vertieft geprüft.

### Dateibeobachtung allgemein
- chokidar 6.0.0 (2026-10-19), 14 offene Issues. Quelle: https://github.com/paulmillr/chokidar
- notify (Rust) 9.0.0 (2026-11-21). Quelle: https://github.com/notify-rs/notify

## Empfehlung (nur Empfehlung, die Entscheidung fällt in einem späteren Ticket)

**Electron + xterm.js (mit WebGL- und Unicode-11-Addon) + node-pty + chokidar.**

Begründung:
1. **Geringstes Risiko beim Kern:** Genau diese Kombination ist VS Codes integriertes Terminal. Darin läuft Claude Code bei vielen Nutzern unter macOS und Windows.
2. **Beste Windows-Pflege:** node-pty bekommt laufend ConPTY-Fixes von Microsoft. portable-pty hat seit Februar 2025 keinen Release mehr, und ein bekannter Windows-kill-Fehler ist nicht veröffentlicht.
3. **Eine Sprache (TypeScript)** für Terminal, Sidebar und Explorer. Das ist für einen Solo-Entwickler am wenigsten Aufwand.
4. **Nachteil:** große App (Chromium wird mitgeliefert). Für eine private App ist das meist unkritisch.

**Alternative, wenn die App-Größe wichtig ist:** Tauri 2 + xterm.js + portable-pty, mit einer eigenen kleinen Rust-Brücke statt des jungen Plugins, oder portable-pty direkt von Git `main`. Dann rechne mit Rust-Aufwand und eigenen Windows-Tests.

**Nicht empfohlen:** Flutter, weil die Terminal-Pakete schwach gepflegt und als experimentell markiert sind.

**Hinweise zum Testen (unabhängig von der Wahl):** Windows-Abbau mehrerer PTYs testen (kill, natürliches Ende, Fenster schließen). Mit dem Claude-Code-TUI Tab, Pfeiltasten, Ctrl+Enter, Emojis und Resize prüfen.
