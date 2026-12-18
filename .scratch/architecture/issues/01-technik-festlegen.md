---
description: "Mit welchem Framework, welcher Sprache und welcher Terminal-Bibliothek wird die App gebaut, und wie liest sie die Session-Daten?"
---

# 01: Technik festlegen

**Früher:** `technik/01`, davor `session-app/06`

Map: [Session-App](../../sessions/specs/session-app-map.md)

**Type:** grilling

**Status:** resolved

**Blocked by:** sessions/01, sessions/02, terminal/01

## Question

Mit welcher Technik wird die App gebaut: Framework, Sprache, Terminal-Bibliothek? Und wie liest sie die Session-Daten? Grundlage sind die Ergebnisse von [Wie speichert Claude Code Sessions und Subagents lokal?](../../sessions/issues/01-lokale-session-daten.md), [Kann eine fremde, laufende Session übernommen oder mitgeschrieben werden?](../../sessions/issues/02-laufende-session-uebernehmen.md) und [Plattformübergreifende Terminal-Einbettung](../../terminal/issues/01-terminal-einbettung.md). Bedingungen: macOS in v1, später Windows ohne Neuschreiben.

## Answer

- **Framework:** Electron, gebaut und gestartet mit electron-vite. Warum nicht Tauri: [ADR 0001](../../../docs/adr/0001-electron-statt-tauri.md).
- **Sprache:** TypeScript überall (Hauptprozess und Oberfläche).
- **Oberfläche:** Vue, Zustand mit Pinia.
- **Terminal:** xterm.js (Zusätze: WebGL-Darstellung, anklickbare Links, Größenanpassung) + node-pty. `claude` läuft in der Login-Shell des Nutzers (macOS z. B. `zsh -l`, Windows später PowerShell), damit `PATH`, Aliase und Umgebungsvariablen stimmen. Auch `claude agents --json` läuft über diese Umgebung.
- **Explorer:** chokidar (Datei-Wächter), Shiki (Code-Vorschau), markdown-it (Markdown-Vorschau).
- **Session-Daten:**
  - Titel, Ordner, letzte Aktivität: Agent SDK `listSessions`.
  - Status: `claude agents --json`, alle 2 Sekunden abgefragt; nicht gelistet heißt *beendet*.
  - Model und Anzahl der Subagents: aus den JSONL-Dateien in `~/.claude/projects/`, beobachtet mit chokidar. Das Lesen steckt in einem eigenen, fehlertoleranten Baustein; fehlt ein Feld, zeigt die Kachel „–“.
- **Keine Hooks:** Die App verändert nichts an der Claude-Konfiguration.
- **Tests:** Vitest nur für den JSONL-Lese-Baustein, mit echten Beispielzeilen als Testdaten. Die Oberfläche wird von Hand getestet.
