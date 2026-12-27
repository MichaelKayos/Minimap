# 07: Wachstum und Aufräumen der App-Daten vermessen

**What to build:** Untersuchen, welche Dateien der App-Daten ohne Grenze wachsen, wie lange ihr synchrones Schreiben den Hauptprozess hält, und was beim Vergessen einer Umgebung übrig bleibt; Ergebnis als Bericht mit Vorschlag.

**Type:** research

**Status:** needs-triage

## Befund

- `forgetEnvironment` (`src/main/environment/recent-environments.ts:44`) entfernt nur den Eintrag in `environments.json`; Einträge je Ordner in `layouts.json`, `window-state.json`, `workflow.json`, `autopilot.json` und weiteren bleiben.
- Grenzen gibt es nur vereinzelt: `RECENT_FOLDERS` (`src/main/environment/recent-items.ts:13`), `MAX_RUNS` (`src/shared/autopilot/runs.ts:48`).
- Jede Änderung schreibt die ganze Datei synchron im Hauptprozess (`src/main/adapters/app-data/json-file.ts:49`, eingerückt). `native-sessions.json` hatte auf einem Entwicklerrechner 400 KB und wird bei jeder Sicherung ganz geschrieben (`src/main/sessions/native-persistence.ts:16`). Für die nativen Sessions ist SQLite geplant (agent-providers/08, 09); dieses Ticket betrifft die übrigen Dateien und den Übergang.

## Abnahmekriterien

- [ ] Ein Bericht unter `research/` dieses Bereichs nennt je Datei aus `APP_FILES`: Schlüssel je Ordner ja oder nein, Grenze, gemessene Größe und Schreibdauer an einem großen Beispiel.
  - Prüfung: standard · Tabelle vollständig gegen APP_FILES · manual
- [ ] Der Bericht schlägt vor, was beim Vergessen einer Umgebung entfernt wird und welche Dateien eine Grenze brauchen; die Vorschläge stehen als Tickets in diesem Bereich.
  - Prüfung: standard · Tickets mit Befund angelegt · manual

## Comments
