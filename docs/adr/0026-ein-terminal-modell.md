# Ein Terminal-Modell: eine Kennung, ein Vertrag, ein Weg hinein

Entschieden im Grilling vom 15./16. Dezember 2026 (Q37–Q42), zusammen mit [ADR 0024](0024-ein-vertrag-ueber-jede-verbindung-kein-daemon.md). Plan: [Ein Terminal-Modell](../../.scratch/terminal/specs/ein-terminal-modell.md). Ergänzt [ADR 0008](0008-ein-pty-helfer-fuer-alle-terminals-unter-windows.md) und [ADR 0018](0018-der-prozessbaum-eines-terminals-endet-ganz.md); beide gelten weiter.

**Ausgangslage.** Unten ist Minimap schon einheitlich: ein PTY-Port (`src/main/ports/pty.ts`) mit einem Unix-Adapter (node-pty, Prozessbaum über `ps`) und einem Windows-Adapter (ein Helfer als `utilityProcess` für alle Terminals, Job-Objekt-Addon je Terminal), und ein Lebenszyklus (`next` in `src/shared/terminal/terminal-lifecycle.ts`, ausgeführt von `createTerminals`) für vier Arten: `claude attach` einer Session, Start-Terminal (`claude --bg`), direktes Terminal eines Anbieters ohne Attach (Codex, Gemini, `direct-commands.ts`) und Shell. Darüber laufen die Wege auseinander:

- zwei Vertragsbereiche mit parallelen Einträgen: `terminal.*` (nach `sessionId` und Verbindungs-UUID) und `shell.*` (nach der Nummer der Shell);
- Flusskontrolle (`shell.ack`, `output-flow.ts`) und Puffer fürs Neuladen (`shell-replay.ts`) nur für Shells;
- beim Neuladen eines Fensters beendet `detachWindow` alle angehängten Terminals außer Shells. Bei einem direkten Terminal ist die PTY der Agent selbst; der Lauf endet vermutlich (aus dem Code gelesen, noch nicht nachgestellt: terminal/73);
- `PtyHandle.processes()` liefert nur Namen der Befehle; PIDs und Werte kennt nur das Innere der Adapter;
- vier Komponenten um xterm in der Oberfläche (`TerminalPane`, `ShellTerminal`, `PaneTerminal`, `StartTerminal`).

**Entscheidung.**

- **Eine Kennung, ein Vertrag (Q37).** Jedes Terminal hat eine `TerminalId` (Marke, vom Kern vergeben) und eine Art `kind: 'attach' | 'start' | 'direct' | 'shell'`. `shell.*` geht in `terminal.*` auf: ein `write`, `resize`, `ack`, `data`, `exit`, `close`, alle nach `TerminalId`. Einträge nur für Sessions (`attach`, `showElsewhere`, `focusElsewhere`) und nur für Shells (`numbered`, `rename`, `kept`, `program`) bleiben eigene Einträge über dieselbe Kennung. Die alten Kanäle entfallen.
- **Flusskontrolle für alle, Puffer und Halten nach Art (Q38, Q42).** Die Quittung gilt für jede Art. Beim Neuladen des Fensters:

  | Art | gehalten (Frist `RECONNECT_WITHIN_MS`) | Weg zurück zum Bild |
  |---|---|---|
  | Shell | ja | Rohpuffer wie heute |
  | direkt | **ja, neu** | derselbe Rohpuffer |
  | `attach` | nein, Claude Code hält die Session | `claude attach` zeichnet neu |
  | Start | nein | kurzlebig |

- **Ein Interface für Prozesse (Q39).** `PtyHandle.processes()` wird `PtyHandle.tree()`: je Prozess `pid`, Name, CPU und Speicher. Unix: `ps` mit `pcpu` und `rss`. Windows: das Job-Objekt (`JobObjectBasicProcessIdList`, dazu Zähler für Rechenzeit und Speicher, terminal/75). Systemmonitor, die Frage beim Beenden und das Beenden des Baums (ADR 0018) nutzen diese eine Quelle. Die Zusagen stehen am Port, geprüft in der PTY-Konformitätssuite (`tests/pty/`, `fixtures/pty/`). `tree: session | descendants` bleibt.
- **Ein Weg hinein (Q40).** Schreiben, Größe ändern und Schließen gehen nur über `terminals` (`createTerminals`): Route → `terminals.write(terminalId, data, connection)` → Besitz und `nextAccess`. Ein Lint verbietet `write`, `resize` und `kill` eines `PtyHandle` außerhalb von `src/main/terminal/`. Hier hängen „nie zwei Prozesse in eine Session“ und „Terminals nur für Fenster“ (ADR 0024, Q5).
- **Eine Kernkomponente in der Oberfläche (Q41).** `TerminalView` übernimmt Aufbau von xterm, Tasten, Größe, Links, Einfügen, Aussehen und Quittung; die Komponenten je Art werden dünne Hüllen. Ein Store hält die Verbindungen aller Terminals.

**Warum.** Jede Regel, die heute für Shells und Sessions getrennt gilt, ist eine Stelle, an der eine Art vergessen wird; die Lücke bei direkten Terminals ist ein Beispiel. Ein Vertrag und ein Weg hinein machen ADR 0024 für Terminals überprüfbar (eine Stelle prüft die Art der Verbindung) und die Flusskontrolle bereit für spätere Clients. Ein Interface für Prozesse speist Monitor und Beenden aus derselben Wahrheit, statt dass jeder Aufrufer `ps` oder das Job-Objekt selbst kennt.

**Verworfen.**

- **Emulator im Hauptprozess** (`@xterm/headless` und Serialisieren) statt Rohpuffer: siehe ADR 0024, nur bei einem Daemon.
- **Direkte Terminals über `claude attach`-ähnliches Neuzeichnen:** Codex und Gemini bieten kein Anhängen; der Rohpuffer ist der einzige Weg.
- **Eigene Prozessabfrage im Monitor** (`pidusage`, `systeminformation`): eine zweite Quelle neben dem PTY-Port, unter Windows über WMI langsam.

**Folgen.**

- Der Umbau berührt die Routen der Terminals; architecture/112 (Verbindung) kommt erst danach, damit jede Route einmal umgebaut wird.
- Das Job-Objekt-Addon wird geändert und unter Windows neu gebaut, mit neuen Prüfsummen nach dem Nachtrag von ADR 0018.
- `src/main/terminal/CLAUDE.md` und ein Rezept „Neue Art von Terminal“ unter `docs/howto/` beschreiben den einen Weg.
