# 13: `ClaudeData` bündeln (Arbeitspaket 2.6)

**Früher:** `technik/23`, davor `architektur/19`

**What to build:** Agent SDK (`listSessions`, `renameSession`), Transkript-Index, Desktop-Archiv und Prozess-Dateien (`sessions/<PID>.json`) kommen hinter ein gemeinsames Interface `ClaudeData`. Die Module gibt es schon, es geht nur um den gemeinsamen Zugang. Heute importieren `sessions/session-list.ts` und der Einstieg das SDK direkt, `transcript/` und das Desktop-Archiv lesen Dateien je für sich (Naht `ClaudeData` in Abschnitt 2.3 des [Plans](../../../docs/review/spec.md)). Bezug: Plan, Phase 2, Arbeitspaket 2.6.

**Blocked by:** None (can start immediately)

**Status:** resolved

- [x] Agent SDK, Transkripte, Desktop-Archiv und Prozess-Dateien sind nur über `ClaudeData` erreichbar
- [x] Die Unit-Tests des Lesemodells laufen ohne das SDK, mit einem Ordner aus Beispieldateien

## Comments

- `renameSession` aus dem SDK wird heute im Einstieg (`main/index.ts`, `renameDependencies.writeTitle`) gebunden; es zieht mit diesem Ticket hinter `ClaudeData`.
- **Umgesetzt (2026-12-04):** Port `main/ports/claude-data.ts` (`ClaudeData` mit `listSessions`, `renameSession`, `watchTranscripts`, `watchDesktopArchive`, `readHostApp`, dazu die Typen `LocatedSession`, `TranscriptIndex`, `TranscriptSummary`, `FoundSubagent`, `DesktopArchive` usw.). Adapter `main/adapters/claude-data/`: `index.ts` baut `claudeData(places, logger, store?)`; dorthin sind `transcript/*` (JSONL-Leser, Verlauf, Subagents samt Beispielzeilen und Tests) und aus `sessions/` `transcripts.ts`, `desktop-archive.ts`, `host-app.ts` und `watch-folder.ts` gezogen. Den einzigen Zugang zum SDK hat `index.ts`. `sessions/index.ts` legt das Objekt vorerst selbst an (`sessionData`); den Zusammenbau übernimmt [21](12-zusammenbau-an-einer-stelle.md). `main/index.ts` schreibt Titel über `sessionData.renameSession`, `watchActivity` liest `sessions/<PID>.json` über `readHostApp`.
- **Durchsetzung:** ESLint `no-restricted-imports` verbietet außerhalb von `adapters/claude-data/` das SDK und jeden Import aus `adapters/claude-data/<Datei>` (nur der Ordner selbst, also `index.ts`); `tests/lint/grenzen.test.ts` prüft das.
- **Lesemodell ohne SDK:** `sessions/read-model.test.ts` liest `sessions/fixtures/claude-home/` (zwei Transkripte, ein Subagent, ein Datensatz der Desktop-App) über den echten Adapter; die Liste des SDK kommt aus dem Test (`store`), das SDK-Modul ist leer gemockt. Geprüft werden `sessionsOf` und `overviewOf`.
- **Nebenbei:** `Logger` steht jetzt als Port in `ports/logger.ts` (der Dateiwächter im Adapter meldet Fehler darüber); `subagentStatus` ist Logik des Lesemodells und steht in `sessions/subagent-status.ts`. Die Job-Dateien (`jobs/<ID>/state.json`, `new-session.ts`) liest die App weiter direkt; das Ticket nennt sie nicht, sie gehören bei Gelegenheit auch hinter `ClaudeData`.
