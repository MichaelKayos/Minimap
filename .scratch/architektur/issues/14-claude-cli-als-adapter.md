# 14: `ClaudeCli` als Interface mit Adapter (Arbeitspaket 2.1)

**What to build:** Alles Wissen über die Claude-CLI steht an einer Stelle: `adapters/claude-cli/` hinter dem Interface `ClaudeCli` (Skizze: Abschnitt 2.4 im [Plan](../../../docs/review/spec.md)). Dorthin ziehen alle Argumentlisten (`agents --json`, `--all`, `--bg`, `--bg --resume`, `attach`, `attach --help`, `stop`, `rm`), die regulären Ausdrücke über ihre Ausgabe („backgrounded · ID“, „Workspace not trusted.“, „started a copy as“, „bypassPermissions requires accepting the disclaimer“, „Usage: claude attach“) und die Prüfung der kurzen ID. Heute ist das auf `sessions/activity.ts`, `claude-check.ts`, `new-session.ts`, `resume.ts`, `stop.ts` und `terminals.ts` verteilt (Befund A2 im [Review](../../../docs/review/review.md)). Aufgezeichnete Ausgaben der heutigen CLI liegen als Beispieldateien neben dem Adapter. `SessionId` und `AttachId` werden eigene Typen: Wer eine `AttachId` hat, hat sie geprüft. Die Fehlerarten aus [13](13-fehler-mit-art.md) (`workspace-trust`, `bypass-disclaimer`, `cli-failed`) entstehen im Adapter. Bezug: Plan, Phase 2, Arbeitspaket 2.1.

**Blocked by:** None (can start immediately)

**Status:** ready-for-agent

- [ ] Außerhalb von `adapters/claude-cli/` kommt kein Literal `'agents'`, `'--bg'`, `'attach'`, `'stop'` oder `'rm'` mehr vor
- [ ] Die Parser haben Tests gegen aufgezeichnete Ausgaben der heutigen CLI
- [ ] `SessionId` und `AttachId` sind eigene Typen; die kurze ID wird nur im Adapter geprüft

## Comments

- Erst verschieben, dann ändern (Regeln für den Umbau, Abschnitt 5 des Plans): Zuerst zieht der Code unverändert um, die Tests gegen Beispieldateien kommen vorher dazu.
- Die Beispieldateien müssen von einer echten `claude`-Version stammen. Die Version gehört in den Dateinamen oder einen Kommentar daneben.
- `platform.runClaude` und `platform.claudeTerminal` bleiben vorerst der Weg zum Prozess; wie `claude` gestartet wird, ändert erst [15](15-umgebung-einmal-aufloesen.md).
