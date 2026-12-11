# Terminals und Sessions in Minimap: Review und Politurplan

Stand 11. Dezember 2026. Geprüfter Minimap-Stand: `eb6241d95ebc08c284e30641452ebdc9d076d702` im lokalen Worktree. Drei Teilrecherchen liefen parallel: VS Code und Herdr, OpenCode und Orca, sowie Minimap-Architektur und Fehlerpfade. Die Synthese gleicht sie mit den Minimap-Spezifikationen, Produktentscheidungen und Testfällen ab. Aussagen zu Vergleichsprodukten beruhen auf Primärquellen und Quelltext. Für Minimap sind reproduzierte Befunde, Quelltextbefunde und Messhypothesen getrennt gekennzeichnet.

## Empfehlung

Produktvorgabe: Aussehen und Bedienung bleiben der heutige Maßstab. Layout, Styling, Texte, Menüs, Befehle, Tastenkürzel und standardmäßige Lebensdauer bleiben unverändert. Technische Korrekturen dürfen fehlerhafte Ausführung, veraltete Eingaben oder Datenverlust verhindern. Die Umsetzung erfolgt in den vorhandenen Integrationspfaden und nutzt bestehende Ergebnisse und Meldungen.

Zuerst die reproduzierten Rennen beim Anhängen, Beenden, Fortsetzen und ausstehenden Shell-Start beheben. Danach die Parser- und Reload-Fehler, verspätete Eingaben und konkurrierende Worktree-Bereinigung absichern. Lastmessungen entscheiden, ob Attach-Ausgabe eine interne Flusskontrolle erhält. Die aktuelle Wiederverbindung und die gemerkte Anordnung erhalten strengere Tests und belastbare Speichergrenzen.

### Bestehender Vertrag für Feld, Prozess und Session

| Vorgang | Zusage für Minimap |
| --- | --- |
| Feld schließen oder Ansicht wechseln | Das Feld verschwindet. Die Shell bleibt über Baum und Raster erreichbar. Eine sichtbare Claude-Session verliert dadurch nicht ihre Konversation. |
| Terminal schließen | Der Shell-Prozess und sein zugehöriger Prozessbaum enden. Läuft ein Programm in der Shell, gilt die vorhandene Rückfrage. |
| Verbindung wiederherstellen | Nach einem absichtlichen Fenster-Reload kann dieselbe Shell mitsamt begrenzter Ausgabe wieder verbunden werden. Ein normaler App-Neustart ist derzeit ein anderer Fall. |
| Session fortsetzen | Claude Code führt die gespeicherte Konversation fort oder verbindet Minimap mit bereits laufender Arbeit. Die Session-ID, die Attach-ID, eine PTY-Instanz und das angezeigte Feld haben unterschiedliche Rollen. |

Die app-eigene Trennung beruht auf dem Fensterbereich, der gemeinsamen Zustandsmaschine für PTYs und dem separaten Zugriffsmodell für Claude. Der Hintergrunddienst von Claude muss beim Beenden von Minimap-Terminals unberührt bleiben. Anwendung und Produktbeschreibung sind bei dieser Unterscheidung bereits weiter als manche ältere Entwurfsnotiz. [Produkt](../../../PRODUCT.md#L19), [Shell-Spezifikation](../specs/shell.md), [Terminalregeln](../../../src/main/terminal/CLAUDE.md#L5), [Session-Zugriff](../../../src/main/sessions/CLAUDE.md#L5), [ADR 0018](../../../docs/adr/0018-der-prozessbaum-eines-terminals-endet-ganz.md), [Anthropics Agent View](https://code.claude.com/docs/en/agent-view#read-session-state-from-a-script)

## Vergleich mit vier Produkten

### VS Code – Terminal als Arbeitsfläche

- Ein Terminal kann im Panel bleiben, im Editor-Raster stehen oder zwischen Fenstern bewegt werden. Die Sichtbarkeit einer Instanz und das Beenden ihres Prozesses sind getrennte Aktionen. Gruppen bündeln Splits, und der Startordner kann vom Workspace oder vom Elternterminal kommen. Ein separater, verzögert gestarteter PTY-Host verbindet sich per IPC und überwacht seinen Zustand. [Terminal Basics](https://code.visualstudio.com/docs/terminal/basics), [PTY-Host, 1.150.0](https://github.com/microsoft/vscode/blob/1.150.0/src/vs/platform/terminal/node/ptyHostService.ts#L27-L52)
- Beim Reload kann VS Code denselben Prozess wieder verbinden. Beim Wiederöffnen nach einem App-Neustart kann es einen neuen Prozess starten und gespeicherte Historie anzeigen. Im Quelltext erhält die Wiederherstellung eine neue PTY-ID und einen Verlaufstrenner. Für diesen Weg werden der alternative Bildschirm und Terminalmodi aus der gespeicherten Historie herausgelassen. Der lokale Backend-Code ermittelt die Umgebung erneut anhand der gespeicherten Startinformationen. [Persistente Sessions](https://code.visualstudio.com/docs/terminal/advanced#_persistent-sessions), [Revive, 1.150.0](https://github.com/microsoft/vscode/blob/1.150.0/src/vs/platform/terminal/node/ptyService.ts#L238-L290), [Serialisierung](https://github.com/microsoft/vscode/blob/1.150.0/src/vs/platform/terminal/node/ptyService.ts#L1037-L1065), [lokales Backend](https://github.com/microsoft/vscode/blob/1.150.0/src/vs/workbench/contrib/terminal/electron-browser/localTerminalBackend.ts#L302-L337)
- VS Code definiert bewusst, welche Tastenkürzel die Oberfläche vor der Shell abfängt. Shell-Integration liefert bei vorhandener Unterstützung Start und Ende von Befehlen, Verzeichnis, Status und Navigation. Die zugängliche Terminalansicht bietet einen lesbaren Ausgabepuffer, und der Fokus lässt sich per Tastatur aus dem Terminal bewegen. Für den Datenpfad bestätigt der Renderer verarbeitete Ausgabe, worauf der Host den Prozess abhängig vom Rückstand pausieren und fortsetzen kann. [Tastaturregeln](https://code.visualstudio.com/docs/terminal/advanced#_keyboard-shortcuts-and-the-shell), [Shell-Integration](https://code.visualstudio.com/docs/terminal/shell-integration), [Barrierefreiheit](https://code.visualstudio.com/docs/configure/accessibility/accessibility#_terminal-accessibility), [Renderer-Bestätigung](https://github.com/microsoft/vscode/blob/1.150.0/src/vs/workbench/contrib/terminal/browser/terminalInstance.ts#L1612-L1620), [PTY-Flusskontrolle](https://github.com/microsoft/vscode/blob/1.150.0/src/vs/workbench/contrib/terminal/node/terminalProcess.ts#L573-L589)

**Technischer Bezug für Minimap.** Explizite PTY-Identität und Ausgabe-Bestätigung sind technische Referenzen für Reload, Backpressure und Fensterwechsel.

### Herdr – Terminal-Multiplexer mit Agentenstatus

- In der untersuchten Herdr-TUI hält ein Hintergrundserver echte PTYs. Fenster oder Clients können sich trennen und später wieder verbinden. Workspaces enthalten Tabs mit geteilten und zoombaren Feldern. Der Goto-Picker findet einzelne Felder nach Namen, Pfad, Agent und Zustand. Ein Präfix trennt Befehle der Oberfläche von normalen Terminaltasten. [Konzepte](https://herdr.dev/tui/docs/concepts/), [Tastatur und Goto](https://herdr.dev/tui/docs/keyboard/), [Server, v0.9.5](https://github.com/herdrdev/herdr/blob/v0.9.5/src/server/headless.rs#L1-L14)
- Nach einem Server-Neustart stellt Herdr zunächst Struktur, Startordner und Fokus wieder her. Optional steht Bildschirmhistorie zur Verfügung. Unterstützte Agenten können über ihre eigene Session-ID fortsetzen. Dieser Weg startet einen neuen Agentenprozess. Die experimentelle Weitergabe lebender PTYs an einen neuen Server ist eine gesonderte Unix-Funktion. Wiederherstellung kann Fehler im ursprünglichen Feld anzeigen, etwa wenn der Ordner fehlt. Die Bildschirmhistorie wird separat gespeichert und an den Layout-Stand gebunden. [Was überlebt](https://herdr.dev/tui/docs/session-state/#what-survives), [Native Agent-Wiederherstellung](https://herdr.dev/tui/docs/session-state/#native-agent-session-restore), [Restore-Fehler im Feld](https://github.com/herdrdev/herdr/blob/v0.9.5/src/persist/restore.rs#L424-L452), [Windows-Grenzen](https://herdr.dev/tui/docs/windows-beta/#not-supported-on-windows)
- Semantische Agentenereignisse haben, wo vorhanden, Vorrang. Für andere Agenten kann Herdr Status aus dem Vordergrundprozess und dem Bildschirm ableiten, mit erkennbaren Grenzen bei unbekannten Aufforderungen. Ein bislang ungesehener Abschluss ist eine eigene Anzeige neben dem laufenden Zustand. Die Übersicht priorisiert blockierte vor ungesehenen erledigten und laufenden Agenten. [Agentenerkennung](https://herdr.dev/tui/docs/agents/), [Quellenpriorität](https://github.com/herdrdev/herdr/blob/v0.9.5/src/terminal/state.rs#L1-L23), [Aufmerksamkeitsrangfolge](https://github.com/herdrdev/herdr/blob/v0.9.5/src/workspace/aggregate.rs#L47-L70)

**Technischer Bezug für Minimap.** Setze für Minimap die dokumentierte Claude-Quelle und eigene Verbindungsdaten in Beziehung. Statuswörter und heutige Navigation bilden den Referenzstand.

### OpenCode – Session und interaktives Terminal als getrennte Objekte

- Die Oberfläche bindet Terminals an eine Session. Das v2-Backend unterscheidet Session-Daten, reguläre PTYs, persistente PTYs und den Shell-Auftrag mit Ausgabe als Datenstrom. Der TUI hält eigene Kommandos für Terminalauswahl, Fokus, Sessionwechsel, Wiederöffnen, Session-ID kopieren und den nächsten ungelesenen Tab vor. Die experimentelle Persistenz-API benennt einen Input- und Resize-Verantwortlichen sowie beobachtende Verbindungen und kann ab einer Ausgabe-Position wieder ansetzen. [Terminal-Umstellung](https://github.com/anomalyco/opencode/pull/60346), [API](https://opencode.ai/docs/build/api#persistent-pty), [TUI-Tastatur](https://opencode.ai/docs/cli/keybinds/), [Shell-Aufträge](https://github.com/anomalyco/opencode/blob/dev/packages/core/src/shell.ts)
- Nach Server-Rückkehr gleicht die Oberfläche zunächst die Liste mit dem Server ab. Ein noch vorhandenes sichtbares Terminal wird einmal wieder verbunden. Fehler aus einer früheren Verbindung ersetzen keinen neueren Zustand. Ein verspäteter Start übernimmt den Fokus nur, wenn der konkrete Fokuswunsch weiterhin aktuell ist. Die Daemon-Dokumentation knüpft Fortleben bei Serverneustart an eine vorbereitete Übergabe. Ein Daemon-Absturz kann Prozesse beenden. [Reconnect-Korrektur](https://github.com/anomalyco/opencode/pull/61847), [Fokus-Korrektur](https://github.com/anomalyco/opencode/pull/61852), [Prozess-Daemon](https://github.com/anomalyco/opencode/blob/dev/packages/process-daemon/README.md)
- OpenCode kann Agentenaktivität semantisch ausgeben. Das Signal einer TUI kann sich auf ihre Sitzungstabs beziehen. Ein Terminalfeld allein ist daher kein universeller Schlüssel für den Status. [Programmstatus im TUI](https://github.com/anomalyco/opencode/blob/dev/packages/tui/src/context/program-status.ts), [Einführung des Signals](https://github.com/anomalyco/opencode/pull/55172)

**Technischer Bezug für Minimap.** Trenne Fenster-Scope, Eingaberecht, PTY-Verbindung und Provider-Session. Überholte Effekte laufen gegen die Identität des ursprünglichen Vorgangs.

### Orca – Worktree als Ort für Terminal und Agent

- Gemeint ist die Agenten-Entwicklungsumgebung von Stably, das Projekt `stablyai/orca`. Worktrees bündeln Terminal-Tabs, Dateien, Ansichten und Agenten. Innerhalb eines Terminal-Tabs bleiben die Splits eigene Shells. Die Navigation führt direkt zu Worktrees und Agenten. Die Reihenfolge der Schnellauswahl bleibt beim Öffnen stabil. Das separate schwebende Terminal kennt Anzeigen, Fokussieren und Ausblenden als verschiedene Schritte. [Projekt](https://github.com/stablyai/orca), [Tabs und Splits](https://orca.dev/docs/model/tabs-panes-splits), [Quick Open](https://orca.dev/docs/model/quick-open), [Terminal](https://orca.dev/docs/terminal)
- Orca unterscheidet die Wiederverbindung mit dem laufenden Daemon von einer Wiederherstellung nach Neustart des Rechners oder Daemon-Verlust. Danach sind Layout und gespeicherter Bildschirm verfügbar, ein vorher laufender Prozess kann beendet sein. Eine ausdrücklich vollständige Beendigung räumt lokale Terminals auf. In der Implementierung hängt das Trennen einer Ansicht die Verbindung aus, und das Erzeugen oder Anhängen derselben PTY-ID wird serialisiert. Prüfpunkte berücksichtigen Ausgabepuffer, Maße und Generation. [Session Restore](https://orca.dev/docs/model/session-restore), [Terminal-Host](https://github.com/stablyai/orca/blob/main/src/main/daemon/terminal-host.ts), [Checkpoint-Datei](https://github.com/stablyai/orca/blob/main/src/main/daemon/daemon-checkpoint-file.ts)
- Die Oberfläche nutzt xterm.js. Seit Orca 1.4.296 ist für Desktop und Node der native Host der Standard mit node-pty als Rückfall. Der native Host hält Betriebssystem-Handles, während der TypeScript-Daemon Session-IDs, Startkontext, Emulatorzustand und Replay verantwortet. Das Produkt bietet Hosts und Besitzkontext in der Ressourcenverwaltung sowie Shell-Profile und eine konfigurierbare Terminaltastatur. Agenten-Hibernation wird experimentell angeboten und setzt unter anderem einen beendeten Arbeitsschritt, ein verborgenes Feld und eine fortsetzbare Agenten-ID voraus. Sie startet beim Fortsetzen einen neuen CLI-Prozess. [Terminal](https://orca.dev/docs/terminal), [Release 1.4.296](https://github.com/stablyai/orca/releases/tag/v1.4.296), [Host-Umstellung und Tests](https://github.com/stablyai/orca/pull/59326), [Besitzvertrag des nativen Hosts](https://github.com/stablyai/orca/blob/main/native/orca-terminal-host/README.md#ownership-contract), [Hibernation](https://orca.dev/docs/agents/hibernation)

**Technischer Bezug für Minimap.** Worktree-Besitz und Wiederverbindungsgrenzen liefern Vergleichsfälle für die Abnahme. Minimap behält den aktuellen Fenster- und Quit-Vertrag.

### Vergleich nach technischer Aufgabe

| Aufgabe | Nachweis aus dem Vergleich | Prüffrage für Minimap |
| --- | --- | --- |
| Lebensdauer und Identität | VS Code, Herdr, OpenCode und Orca unterscheiden laufenden Prozess, restauriertes Bild und Agenten-Fortsetzung. | Kann jeder aktuelle Reload-, Schließ- und Fortsetzen-Pfad genau den weiterhin gültigen Besitzer ermitteln? |
| Kontext einer Shell | Vergleichsprodukte behandeln den Startort als eigenen Kontext. | Bleibt der heute zulässige Startort kanonisch geprüft, und sperrt App-eigene Bereinigung aktive Starts und Prozesse am selben Ort? |
| Eingabe und Fokus | VS Code trennt Terminaltasten und App-Befehle. OpenCode verwirft veraltete Fokuswünsche. | Erreicht jede heutige Aktion genau einmal das richtige Feld und dieselbe PTY, auch bei verzögerten Ergebnissen? |
| Durchsatz und Wiederverbindung | VS Code und xterm.js beschreiben ACKs, begrenzte Historie und Wiederverbindungsgrenzen. | Arbeiten der bestehende Ein- und Ausgabepfad auch bei Last, verdeckten Ansichten und Reload korrekt? |

## Befunde im Minimap-Code

### Reproduzierte Fehler

| Priorität | Befund | Abhilfe und Abnahme |
| --- | --- | --- |
| **P0** | **Attach kann mit einem Session-Stopp kollidieren.** Im Reducer-Test mit zurückgehaltener Prüfung startet ein vor dem Stopp begonnenes Attach nach der Prüfung noch eine PTY, obwohl dieselbe Session als stoppend geführt wird. Die Aufnahme behandelt die Reihenfolge korrekt, wenn der Stopp beim Lookup schon sichtbar ist. Die Lücke liegt zwischen Lookup, abschließender Prüfung und Attach. Die Produktfolge, etwa ein Wiederaufwecken durch die CLI, ist für diesen Ablauf erst in der echten App zu prüfen. [Zugriffs-Reducer](../../../src/shared/sessions/session-access.ts#L275), [Attach-Ablauf](../../../src/main/terminal/attach-attempt.ts#L75), [Session-Stopp](../../../src/main/quit/stop.ts#L85) | Die letzte Freigabe am bestehenden Zugriffs-Reducer für den konkreten Versuch und die aktuelle Stop-Generation einholen. Mit verzögerter Prüfung einmal Stopp während der Prüfung und einmal zwischen Freigabe und Spawn simulieren. Kein Attach-Spawn im Stop-Intervall. Ein erfolgreicher Stopp widerruft ältere Versuche. Nach einem abgebrochenen oder fehlgeschlagenen Stopp gelten erneute Session-Auflösung und Prüfung. |
| **P0** | **Eine geschlossene Shell kann nachträglich starten.** Eine echte Shell-Route mit verzögerter Startordner-Auflösung plus der Terminal-Reducer reproduzieren den Fehler. Die Oberfläche kann den Eintrag entfernen, während der Hauptprozess noch den Ordner prüft. Schließen findet bis dahin keine Shell. Danach startet die PTY im noch lebenden Fensterbereich ohne ihren Eintrag. [Shell-Route](../../../src/main/ipc/routes/shell.ts#L39), [Shell-Reducer](../../../src/shared/terminal/terminal-lifecycle.ts#L817), [Renderer beim Schließen](../../../src/renderer/src/stores/shells.ts#L245) | Ausstehende Öffnung vor dem ersten Warten für Shell-ID und Fensterbereich registrieren. Schließen oder Scope-Wechsel hebt sie auf. Nur ein aktueller, noch gewünschter Start darf den Spawn erreichen. Dieselben Regeln für heute bereits zulässige Shell-Starts in Worktree-Kontexten übernehmen. Eine verzögerte Ordnerantwort nach Schließen, Reload und Fehler prüfen. |
| **P1** | **Die Cursor-Beruhigung kann eine terminalseitige Steuerfolge unterbrechen.** Im Test mit falscher Uhr wurde ein verzögertes Cursor-Ereignis zwischen zwei Chunks derselben Farbsequenz ausgegeben. Ein Terminalparser erhält dadurch eine andere Folge, als die PTY gesendet hat. [Cursorfilter](../../../src/shared/terminal/terminal-output.ts#L86), [xterm-Parser und Chunks](https://xtermjs.org/docs/guides/hooks/) | Cursoränderungen nur an einer belegten Parsergrenze einfügen. Alternativ den Filter bis dahin auf den sicher erkannten Fall begrenzen. Einen Vergleich für zusammenhängende und an jeder Byte- bzw. Zeichengrenze getrennte CSI-/OSC-Folgen, Timerauslösung und Reihenfolge ergänzen. |
| **P1** | **Beim Shell-Replay kann ein alter Titel zurückkommen.** Der Replay-Puffer erkennt einen neuen OSC-Titel nur innerhalb eines vollständigen Chunks. Im Probeablauf mit geteiltem Titel, anschließendem Überlauf des Zeilenpuffers und Reload blieb der alte Titel erhalten. [Replay-Puffer](../../../src/main/terminal/shell-replay.ts#L46), [Escape-Erkennung](../../../src/main/terminal/escape-sequences.ts#L44), [Replay-Tests](../../../tests/unit/main/terminal/shell-replay.test.ts) | Einen begrenzten, inkrementellen Titelparser verwenden. An jeder Splitgrenze testen, mit BEL und ST, bei Pufferüberlauf und danach beim Reload. Die bereits dokumentierte Grenze für alternative Bildschirme als eigenen Fall behandeln. |

Ein zweiter reproduzierter Reducer-Ablauf gehört ins gleiche P0-Paket: Nach der Frist für das erzwungene Ende kann `settled` ein Fortsetzen freigeben, während die alte PTY im Zustand weiterhin als endend geführt wird. Die verfrühte Freigabe ist reproduziert. Zwei gleichzeitig schreibende Prozesse setzen zusätzlich voraus, dass die alte PTY tatsächlich noch lebt. Das Ende der Wartezeit und ein bestätigtes Prozessende brauchen getrennte Ereignisse. Nach Ablauf kann die Oberfläche „Terminal wird noch beendet“ oder einen erneut versuchbaren Fehler anzeigen. Das Gegenstück ist die vorhandene Attach-Sperre für endende Terminals. [Zeitablauf im Terminal-Reducer](../../../src/shared/terminal/terminal-lifecycle.ts#L80), [Fortsetzen nach settled](../../../src/shared/sessions/session-access.ts#L485), [Zugriffs-Testfälle](../../../fixtures/session-access/cases.json)

### Quelltextbefunde und offene Abnahme

1. **Start und Worktree-Bereinigung brauchen eine gemeinsame technische Grenze.** Vorhandene Shells in einem zur Umgebung gehörenden Worktree können mit Bereinigung konkurrieren. Start- und Löschpfade sollen dieselbe kanonische Identität und denselben Belegt-Zustand prüfen. Der derzeit deaktivierte Worktree-Menüeintrag bleibt Teil des UI-Referenzstands. [Worktree-Store](../../../src/renderer/src/stores/worktrees.ts#L60), [Bereinigung](../../../src/main/git/worktree-cleanup.ts#L140), [Shell-Route](../../../src/main/ipc/routes/shell.ts#L39)
2. **Tastaturvertrag und Abnahme sind auseinandergerückt.** Die App registriert `Ctrl+Shift+T`; Shell-Spezifikation und Ticket 46 nennen noch Backtick. Die Renderer-Tastatur und das native Menü haben unterschiedliche Zuständigkeiten. Electron dokumentiert `registerAccelerator: false` für Windows und Linux. Ob macOS pro Tastendruck genau eine Shell öffnet und modale Oberflächen respektiert, ist eine Testfrage. Die bestehenden Unit-Tests belegen die Befehlstabelle und die Renderer-Erkennung. [Befehlsregister](../../../src/shared/app-menu-commands.ts#L83), [Menüvorlage](../../../src/main/adapters/electron/menu-template.ts#L54), [Ticket 46](../issues/46-shell-kuerzel-menue-explorer.md), [Electron-Tastatur](https://www.electronjs.org/docs/latest/tutorial/keyboard-shortcuts/)
3. **Die vorhandenen Links, Tastaturpfade und Fokusregeln brauchen Regressionsabnahme.** Das Claude-Terminal registriert einen Dateilink-Provider. Die Shell bindet Web-Links an. Beide Pfade getrennt mit ihrem aktuellen Geltungsbereich prüfen. Fokus, Clipboard und Tasten bei verzögerter Rückkehr, Feldwechsel und Overlay abdecken. [Shell-Darstellung](../../../src/renderer/src/components/terminal/ShellTerminal.vue#L37), [Claude-Terminal-Links](../../../src/renderer/src/components/terminal/TerminalPane.vue#L503)
4. **Attach-Daten haben einen anderen Durchsatzvertrag als Shell-Daten.** Shells melden verarbeitete Ausgabe über ACK zurück. Bei Claude-Attach veröffentlicht der Hauptprozess Bündel, und der Renderer schreibt sie ohne Bestätigung von xterm.js. Das entspricht der damaligen Entscheidung in Ticket 51. Der synthetische Linux-Lauf verwendete zehn echte PTYs mit künstlichem Dauerstrom und einen Electron-DOM-Renderer. Bei rund 20 MB/s aggregiert lag die Spitze des sekündlichen p95-Pings bei 189 ms. Bei ungebremster Last stieg der Renderer-Arbeitssatz in fünf Sekunden über 1 GB, und xterm.js meldete verworfene Ausgabe. Das ist eine Grenzmessung der Datenkette. Heutige Nutzerlast auf echten Claude-Sessions und den Zielplattformen steht noch zur Messung an. [Dauerlast-Ticket 51](../issues/51-dauerlast-messen.md), [Terminal-Vertrag](../../../src/shared/contract/terminal.ts#L64), [Shell-Bestätigungen](../../../src/shared/terminal/output-flow.ts), [Claude-Datenempfang](../../../src/renderer/src/components/terminal/TerminalPane.vue#L334), [xterm-Flusskontrolle](https://xtermjs.org/docs/guides/flowcontrol/)
5. **Verspätetes Einfügen ist ein Fokusrisiko.** Die Renderer lesen die Zwischenablage asynchron. Der anschließende Einfügepfad speichert keinen erneuten Nachweis dafür, dass dasselbe Feld noch Eingaben annehmen soll. Im Claude-Terminal setzt er den Fokus erneut. Gezielter Test: Zwischenablage-Antwort zurückhalten, in ein anderes Feld wechseln und dann die Antwort freigeben. Erwartung: Die spätere Benutzeraktion gewinnt, das alte Feld übernimmt weder Eingabe noch Fokus. Direkte Benutzereingabe getrennt von Terminal-Protokollantworten prüfen. [Session-Einfügen](../../../src/renderer/src/components/terminal/TerminalPane.vue#L218), [Shell-Einfügen](../../../src/renderer/src/components/terminal/ShellTerminal.vue#L85)
6. **Es gibt schon einen tragfähigen Kern für Wiederverbindung und Ressourcen.** Ein absichtlicher Reload behält Shells mit einer Frist von 60 s und einem begrenzten Ausgabepuffer. Das Layout wird im Raster als geparkte Anordnung wieder sichtbar. Nach einem Windows-Hostverlust kann die Oberfläche Claude-Terminals gedrosselt neu verbinden. Die native Abnahme des vollständigen Prozessbaums ist laut Ticket 57 für macOS und das gebaute Windows-Paket offen. Die vorhandenen Fixtures, die Konformitätstests für PTYs und die Fake-Electron-Fälle sind die Grundlage für weitere Änderungen. [Reload-Vertrag und Grenzen](../issues/48-shell-neuladen-ueberstehen.md), [Reconnect](../../../src/renderer/src/sessions/reconnect.ts), [Plattformabnahme 57](../issues/57-prozessbaum-von-hand-pruefen.md), [Reload-E2E](../../../tests/e2e/fake/25-shell-neuladen.e2e.mjs)

## Vertiefte Pläne je Priorität

- [P0 · Verlässlicher Besitz und sicheres Beenden](terminal-session-p0-lebenszyklus.md)
- [P1 · Stream, Startkontext und bestehende Interaktionen](terminal-session-p1-bedienung.md)
- [P2 · Leistung, Ausgabepfade und Session-Zustand](terminal-session-p2-leistung-und-aufmerksamkeit.md)
- [P3 · Bestehende Wiederherstellung und Beendigung](terminal-session-p3-wiederherstellung.md)

## Architektur- und Qualitätsleitplanken

Die vorhandenen Nähte bestimmen, wo die Korrekturen liegen. Das Ziel ist, eine fachliche Regel an einer Stelle ändern und an ihrer öffentlichen Schnittstelle prüfen zu können. Die Vue-Oberfläche bleibt der Referenzstand.

| Regel | Zuständiges Modul und Schnittstelle |
| --- | --- |
| Wer wann schreiben oder starten darf | Zustandsentscheidungen in `nextAccess` und dem Terminal-Reducer. `createTerminals` hält den App-Zustand und führt die freigegebenen Effekte aus. Der Electron-Router prüft Absender und Form der Nachricht. |
| Was Betriebssystem und CLI tatsächlich nachweisen können | Vorhandene Ports für PTY, CLI und Dateien. Die Adapter liefern normalisierte Tatsachen. Timeout, angenommener Kill und bestätigtes Exit sind unterschiedliche Tatsachen. |
| Reihenfolge, Datenmenge und Lebensdauer des Streams | Main besitzt die Weitergabe und die Ausgabengrenzen. Der Renderer kennt xterm-Verarbeitung, Sichtbarkeit und aktuellen Mount. Beide benutzen dieselbe vereinbarte Einheit, Identität und Fehlersemantik. |
| Welcher Fokuswunsch in der Oberfläche noch gilt | Der bestehende Vue-/Pinia-Pfad für Ansicht, Fenster-Overlays und Terminalbindung. Komponenten geben Absichten und beobachtete Ergebnisse weiter. |
| Was sich nach einem Reload laden lässt | Main besitzt die Belege für lebende Shells und den AppData-Schreiber. Der Layout-Store verbindet bestätigte Referenzen mit verfügbarer Umgebung und aktuellem Fensterbereich. |

1. **Bestehende Module vertiefen.** Eine Schnittstelle umfasst Typen, Reihenfolge, Besitz, Fehlerverhalten und Ressourcenbudget. Die Schnittstelle wächst nur für Wissen, das ein Aufrufer tatsächlich braucht. Für durchgängige Invarianten den bestehenden Besitzer stärken. Vor einer neuen Fassade prüfen, ob beim Entfernen nur Weiterleitungslogik verschwindet. Ein reiner Parser oder Reducer braucht keine neue Adapterfamilie. Für Betriebssystem, IPC und Speicher die vorhandenen, in echten und Fake-Adaptern genutzten Nähte erhalten.
2. **Abhängigkeiten und Lebensdauer sichtbar halten.** `compose` verbindet die vorhandenen Ports mit Adaptern. Mutabler Zustand lebt im zuständigen Fabrikobjekt oder Scope. Abonnements, Timer und laufende Vorgänge haben jeweils eine belegbare Freigabe. Zwischen Main-Bereichen über die vorgesehenen Einstiegspunkte importieren. Komplexe Renderer-Logik in vorhandenen Stores, Composables oder reinen Modulen ablegen.
3. **Regressionsbeleg pro Änderung.** Zuerst eine fehlschlagende, deterministische Folge. Dann die kleinste Korrektur an der zuständigen Naht. Reducer-Fixtures prüfen Invarianten, Routentests Schema und Absender, Besitztests den Lebenszyklus mit Fake-Ports. Native Pakettests prüfen Arbeit, die nur ein echtes Betriebssystem belegen kann. Featureumfang, Formatierungsänderungen und technische Reparatur bleiben in getrennt überprüfbaren Änderungen.
4. **Review-Freigabe an Verhalten binden.** Prüfen lassen, wer autorisiert, wie ein alter Callback scheitert, was ein Timeout beweist, wer Ressourcen freigibt, und wie sich der Fehler reproduzieren lässt. `npm run check:fast` für gezielte Arbeit, `npm run check` und `npm run quality:change` vor der Repo-Abnahme. IPC- und Plattformänderungen zusätzlich mit den jeweiligen Vertrags-, Fake-E2E- und nativen PTY-/Pakettests abnehmen. Änderungen am Besitzer-, Plattform- oder Wiederherstellungsvertrag in der zuständigen Spezifikation bzw. ADR festhalten.

[Minimap-Architektur](../../../docs/architecture.md), [Port und Adapter](../../../docs/howto/port-mit-adapter.md), [IPC-Vertrag](../../../docs/howto/anfrage-oder-ereignis.md), [Native IPC-Nähte in Electron](https://www.electronjs.org/docs/latest/tutorial/ipc), [Repo-Abnahme](../../../docs/agents/issue-tracker.md)

## Umsetzungsplan

| Priorität | Liefergegenstand | Abnahme |
| --- | --- | --- |
| **P0 · Besitz und Beenden** | Attach-Aufnahme und Resume-Freigabe an aktuelle Session und Prozessinstanz binden. Ausstehende Shell-Starts beim Schließen oder Scope-Wechsel widerrufen. | Kein verspäteter Spawn. Kein neuer Schreiber während eines unbestätigt endenden Attach. Prozessbaum und Claude-Dienst im nativen Paket prüfen. |
| **P1 · Integrationskorrektheit** | Streamgrenzen für Cursor, OSC-Titel und Reload robust machen. Bestehende Startkontexte und App-eigene Worktree-Bereinigung koordinieren. Tastatur, Fokus, Clipboard und Menü-Callbacks an ihren aktuellen Besitzer binden. | Keine zusätzliche Route oder sichtbare Aktion. Dieselben Kürzel, Menüs und Fokusziele, mit Schutz vor doppelter Ausführung und überholten Antworten. |
| **P2 · Leistung und Evidenz** | Typische und kontrolliert hohe Last messen. Interne ACK-Variante nur mit bestandenem Vergleich ausrollen. Bestehende Scrollback-, Link- und Sessionstatuspfade gegen Reihenfolge, Datenverlust und veraltete Ereignisse testen. | Gleiche Ansicht, Navigation, Statusdarstellung und Vorschaufunktion. Kein unbemerkter Ausgabeausfall, kein dauerhaft pausierter Prozess, keine Regression der Reaktionszeit unter normaler Last. |
| **P3 · Geltender Wiederherstellungsvertrag** | Absichtlichen Reload, Crash, Fensterende und Quit getrennt absichern. Gespeicherte Anordnung und bestehende Replay-Grenzen zuverlässig anwenden. | Gleiche Shell-Identität beim zulässigen Reload. Kein automatischer Spawn aus alten Layoutdaten nach einem kalten Start. Layout- und Prozessende entsprechen dem heutigen Vertrag. |

Die Vergleichsprodukte bleiben Recherchebelege. Ihre zusätzlichen Funktionen, Ansichten und Persistenzmodelle sind keine Umsetzungspakete. Zulässige Änderungen passieren im bestehenden Terminal-, Session- und Fenstervertrag.

### Prüfreihen

1. **Reducer und Main:** Veraltete Prüfungen, konkurrierende Fenster, Sessionwechsel, Close während Shell-Start, PTY-Ende und verspätete Ausgabebestätigungen reproduzierbar prüfen.
2. **Renderer und Fake-Electron:** Den gleichen Workflow vor und nach dem Fix ausführen. DOM-Struktur, sichtbare Texte, Anordnung, Menüfolge, Befehle, Tastenkürzel und Fokusziele vergleichen. Abweichungen sind ausschließlich korrigierte Fehlerfälle im geltenden Vertrag.
3. **Native Pakete:** Windows x64 mit ausgeliefertem ConPTY/Job Object, macOS Apple Silicon und Linux-Smoke. Reload und Quit, Shell- und Claude-Prozessbaum sowie Tasten aus Terminal und Sidepanel prüfen.
4. **Lastvergleich:** 1, 5 und 10 Sessions, warme Aktion und kalter Start, sichtbarer und verborgener Renderer, Burst und kontrollierter Dauerstrom. p95/p99 bei sichtbarem Echo mit Speicher, Rückstand, Ausgabe-Reihenfolge und Verlust messen. Schwellen sind Vorschläge bis zur Basislinie. [Messskripte](../../../scripts/measure/), [xterm-Flusskontrolle](https://xtermjs.org/docs/guides/flowcontrol/)

Diese Recherche enthält gezielte lokale Reproduktionen und Quelltextprüfung. Native App- und Paketabnahme sind Teil der Umsetzung.

## Bestätigte Entscheidungen und Tracker

Bestätigt am 11. Dezember 2026. Die vorhandene Oberfläche, Texte, Befehle und Lebensdauer sind der Abnahmestand.

- Ein Stopp hat Vorrang vor früherem Anhängen. Bei erfolgreichem Stopp endet der ältere Versuch. Nach abgebrochenem oder fehlgeschlagenem Stopp sind aktuelle Prüfung und weiterhin gültiger Wunsch Voraussetzung.
- Ein unbestätigtes Prozessende führt zum vorhandenen Busy-Ergebnis. Erst ein passender Prozessnachweis hebt die Schreibsperre auf. Windows- und macOS-Paketabnahme sind verbindlich, Linux dient als ergänzender Smoke-Test.
- Replay bleibt begrenzt und setzt an einer gültigen Grenze an. Worktree-Start und -Bereinigung koordinieren App-eigene Vorgänge. Ein verspäteter Paste ist nach Wechsel des Fokuswunsches ungültig.
- Ein interner Attach-ACK-Pilot ist abhängig von einem belegten relevanten Problem. Normale Last bleibt im abgenommenen Budget. Unter Überlast bleiben Eingabe und Beenden erreichbar, und Lücken werden intern erfasst.
- Unvollständige oder fehlgeschlagene Wiederherstellung erhält die letzte gültige Anordnung. Ein ausdrücklich geleertes Layout behält seine heutige Wirkung.

### P0

- [`sessions/61` – Anhängen und Session-Stopp abschließend synchronisieren](../../sessions/issues/61-attach-freigabe-mit-stopp-serialisieren.md)
- [`terminal/70` – Schreibfreigabe an bestätigtes Prozessende binden](../../terminal/issues/70-schreiber-erst-nach-exit-freigeben.md)
- [`terminal/71` – Ausstehenden Shell-Start beim Schließen widerrufen](../../terminal/issues/71-shell-start-beim-schliessen-widerrufen.md)

### P1

- [`terminal/63` – Cursorfilter an Streamgrenzen absichern](../../terminal/issues/63-cursorfilter-an-streamgrenzen-absichern.md)
- [`terminal/64` – Geteilte Shell-Titel und Puffergrenzen erhalten](../../terminal/issues/64-osc-titel-und-puffergrenzen-absichern.md)
- [`terminal/65` – Replay und Live-Ausgabe beim Reload ordnen](../../terminal/issues/65-replay-und-live-ausgabe-ordnen.md)
- [`worktree-management/15` – Shell-Start und Worktree-Bereinigung koordinieren](../../worktree-management/issues/15-shell-start-und-aufraeumen-koordinieren.md)
- [`terminal/66` – Verspätete Terminal-Eingabe und Fokuswünsche verwerfen](../../terminal/issues/66-verspaetete-eingabe-und-fokus-verwerfen.md)
- [`app-rahmen/54` – Nativen Session-Menürückruf an seinen Fensterbereich binden](../../app-rahmen/issues/54-nativen-menue-rueckruf-am-scope-binden.md)

### P2

- [`terminal/67` – Terminalleistung in kontrollierten und echten Läufen messen](../../terminal/issues/67-reale-terminalbasis-messen.md)
- [`terminal/68` – Attach-Flusskontrolle bei belegtem Bedarf intern erproben](../../terminal/issues/68-attach-ack-mit-messnachweis-erproben.md)
- [`terminal/69` – Vorhandene Terminal-Ausgabe und Links gegen Regressionen absichern](../../terminal/issues/69-bestehende-ausgabe-und-links-regressionen.md)
- [`sessions/62` – Überholte Session- und Verbindungsereignisse verwerfen](../../sessions/issues/62-veraltete-session-statusereignisse-verwerfen.md)

### P3

- [`app-rahmen/55` – Letzte gültige Anordnung bei Lade- und Schreibfehlern erhalten](../../app-rahmen/issues/55-letzte-gueltige-anordnung-bei-io-fehlern-erhalten.md)

Bestehende Abnahmen

- [`terminal/46` – bestehendes Kürzel prüfen](../issues/46-shell-kuerzel-menue-explorer.md)
- [`terminal/48` – bestehende Reload-Zusage](../issues/48-shell-neuladen-ueberstehen.md)
- [`terminal/57` – native Prozessbaum-Abnahme](../issues/57-prozessbaum-von-hand-pruefen.md)
