# 06: Protokoll in eine Datei (Arbeitspaket 0.5)

**What to build:** Ein Interface `Logger` mit Ausgabe nach `app.getPath('logs')`, dazu Handler für `unhandledRejection` und `uncaughtException`. Heute landen Fehler in `console.error`, und eine gepackte App unter Windows hat keine Konsole (Befund A10 im [Review](../../../docs/review/review.md)). Wie bisher kommen keine Inhalte aus Transkripten oder Prozess-Dateien ins Protokoll. Bezug: [Plan](../../../docs/review/spec.md), Phase 0, Arbeitspaket 0.5.

**Blocked by:** None (can start immediately)

**Status:** ready-for-agent

- [ ] Fehler des Hauptprozesses gehen über `Logger` in eine Datei unter `app.getPath('logs')`
- [ ] `unhandledRejection` und `uncaughtException` werden protokolliert
- [ ] Das Protokoll enthält keine Inhalte aus Transkripten oder Prozess-Dateien
- [ ] Eine gepackte App unter Windows hinterlässt nach einem Fehler eine lesbare Protokolldatei

## Comments

- Auf dem Branch `codex/windows-diagnostics` gibt es schon `src/main/diagnostics.ts`. Vor dem Bauen prüfen, was davon im `Logger` aufgeht.
