# Electron statt Tauri für die Session-App

Die Session-App wird mit Electron gebaut, nicht mit dem schlankeren Tauri 2. Den Ausschlag gibt das eingebettete Terminal: node-pty (Microsoft, steckt in VS Code) ist die reifste PTY-Lösung für Windows (ConPTY), während Tauris portable-pty seit Februar 2025 keinen Release hat und ein Windows-kill-Fix unveröffentlicht ist. Da die App privat ist, wiegt die größere App (ca. 100–150 MB statt ca. 10 MB) weniger als das Risiko, beim späteren Windows-Port neu schreiben zu müssen. Zudem gibt es das Agent SDK für die Session-Daten als TypeScript-Paket, das in Electron direkt läuft.

Nachtrag 4. Dezember 2026, gemessen statt geschätzt: Das Windows-Paket (`dist/win-unpacked`, electron-builder 26.18.0) ist 380,9 MB groß, davon `app.asar` 22 MB. Vor dem Aufräumen in Feinschliff 22 waren es 423 MB und 62,9 MB. Die Schätzung von 100–150 MB war also zu klein; den Großteil macht Electron selbst aus. Das macOS-Paket ist nicht gemessen.

Grundlage: [Plattformübergreifende Terminal-Einbettung](../../.scratch/session-app/issues/03-terminal-einbettung.md), entschieden in [Technik festlegen](../../.scratch/session-app/issues/06-technik-festlegen.md).
