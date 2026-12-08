---
description: "Wo und in welchem Format legt Claude Code Sessions und Subagents lokal ab, und woran liest eine fremde App deren Status ab?"
---

# 01: Wie speichert Claude Code Sessions und Subagents lokal?

**Früher:** `session-app/01`

Map: [Session-App](../specs/session-app-map.md)

**Type:** research

**Status:** resolved

## Question

Wo und in welchem Format legt Claude Code (CLI, VS Code und Claude Desktop) lokale Sessions und ihre Subagents ab? Konkret:

- Ordnerstruktur
- Dateiformat
- Woran lassen sich Arbeitsordner (cwd), Titel, Model, letzte Aktivität und Subagent-Verknüpfung ablesen?
- Wie erkennt eine fremde App zuverlässig den Status *läuft*, *wartet auf Eingabe* oder *beendet*? Möglichkeiten: Prozesse, Lock-Dateien, Hooks, Dateiänderungen.
- Gilt das alles auch unter Windows?

## Answer

- Transkripte liegen als JSONL unter `~/.claude/projects/<cwd mit Nicht-Alphanumerischem → "-">/<session-id>.jsonl`, Subagents unter `<session-id>/subagents/agent-*.jsonl` (+ `.meta.json`, lokal beobachtet). Windows: `%USERPROFILE%\.claude`, gleiche Struktur.
- Das Zeilenformat ist laut Doku intern und versionsabhängig. cwd, Titel, letzte Aktivität und Branch liefern offiziell die Agent-SDK-Funktionen `listSessions({dir})` / `getSessionInfo()`. Model und Subagent-Anzahl gibt es nur per Transkript-Parsing oder Hooks.
- Live-Status offiziell per `claude agents --json [--all] [--cwd]`: `status` busy/waiting/idle plus `waitingFor`. Nicht gelistet heißt beendet. Ergänzend ereignisgetrieben über Hooks (`Stop`, `Notification` idle_prompt/permission_prompt, `SessionEnd`, `SubagentStart/Stop`).
- CLI, Desktop und VS Code nutzen dieselbe Engine und denselben `projects/`-Baum, führen aber eigene Session-Listen (`entrypoint`-Feld unterscheidet, lokal beobachtet). Eine Session nie in zwei Prozessen gleichzeitig fortsetzen.

[Rechercheergebnis](../research/session-app/01-lokale-session-daten.md)
