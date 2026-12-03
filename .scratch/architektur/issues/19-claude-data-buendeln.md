# 19: `ClaudeData` bündeln (Arbeitspaket 2.6)

**What to build:** Agent SDK (`listSessions`, `renameSession`), Transkript-Index, Desktop-Archiv und Prozess-Dateien (`sessions/<PID>.json`) kommen hinter ein gemeinsames Interface `ClaudeData`. Die Module gibt es schon, es geht nur um den gemeinsamen Zugang. Heute importieren `sessions/session-list.ts` und der Einstieg das SDK direkt, `transcript/` und das Desktop-Archiv lesen Dateien je für sich (Naht `ClaudeData` in Abschnitt 2.3 des [Plans](../../../docs/review/spec.md)). Bezug: Plan, Phase 2, Arbeitspaket 2.6.

**Blocked by:** None (can start immediately)

**Status:** ready-for-agent

- [ ] Agent SDK, Transkripte, Desktop-Archiv und Prozess-Dateien sind nur über `ClaudeData` erreichbar
- [ ] Die Unit-Tests des Lesemodells laufen ohne das SDK, mit einem Ordner aus Beispieldateien

## Comments

- `renameSession` aus dem SDK wird heute im Einstieg (`main/index.ts`, `renameDependencies.writeTitle`) gebunden; es zieht mit diesem Ticket hinter `ClaudeData`.
