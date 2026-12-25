# Ein Modul für alle CLI-Aufrufe

21. Dezember 2026 · Angenommen am 21. Dezember 2026 (Q15), nach den Antworten des Nutzers Q1–Q9 in der [Spec](../../.scratch/cli-aufrufe/spec.md) und Q10, Q11, Q16 zu den Berechtigungsprofilen ([cli-aufrufe/27](../../.scratch/cli-aufrufe/issues/27-grilling-berechtigungsprofile.md)). Prompts und Vorlagenvariablen: [ADR 0046](0046-ein-modul-fuer-alle-prompts.md). Die Nummern bis 0044 sind auf anderen Zweigen vergeben. Ergänzt [ADR 0007](0007-claude-einmal-ueber-die-login-shell-aufloesen.md) und [ADR 0028](0028-eigene-eintraege-in-projektdateien-von-agenten.md); [ADR 0029](0029-ollama-als-eigener-anbieter.md) bleibt unberührt. Ticket: [cli-aufrufe/01](../../.scratch/cli-aufrufe/issues/01-adr-ein-modul-fuer-alle-cli-aufrufe.md).

**Ausgangslage.** Minimap startet Claude Code, Codex, Antigravity (`agy`) und seine eigenen MCP-Prozesse auf 17 Wegen ([Inventar](../../.scratch/cli-aufrufe/research/inventar.md)). Jeder Anbieter baut Argumente und Umgebung selbst und startet selbst. Isolation und Umgebung unterscheiden sich von Weg zu Weg, `agy` wird zweimal verschieden gesucht, und der Nutzer sieht nicht, womit Minimap eine CLI startet. Er will das sehen, ändern und zurücksetzen können, und alle Aufrufe in einem Modul.

**Entscheidung.**

- **Ein Katalog.** Jeder Aufrufweg (`<anbieter>.<weg>`) steht einmal in `src/shared/cli-calls/`, mit jedem Eintrag (Flag, Codex-`-c`-Schlüssel, Wert in `--settings`, Umgebungsvariable, RPC-Parameter; RPC-Parameter von Codex nur lesend, sie folgen dem Chat-Profil) und seiner Rolle: `protocol` (fest, Minimap bricht ohne), `policy` (einstellbar) oder `call` (je Aufruf gesetzt: Modell, Effort, Freigabemodus, Session-ID, Prompt).
- **Eine Tabelle der Anbieter** (cli-aufrufe/54). Was einen Anbieter ausmacht (Programm mit Suche, Probe und Version, Anbieter der Sessions, Startweg, Aliasse, Modi), steht einmal in `src/shared/cli-calls/providers.ts`; Auswahllisten und Typen leiten sich ab. Angaben zu einem Weg (Vorlagenvariablen, Aufrufe der Vorschau) stehen am Weg und sind Pflicht.
- **Unbeaufsichtigt nie ohne Rückfragen** ist eine Angabe am Weg (`CallPath.unattended`), die die Zusammensetzung nach Profil, Abweichungen und Werten je Aufruf anwendet: Vorschau und Start können sich darin nicht unterscheiden. Zusatzargumente bleiben davon frei.
- **Schichten der Umgebung** (cli-aufrufe/52): Plattform, Worktree, Zusatzvariablen des Nutzers, Protokollvariablen; die spätere gewinnt. Unter Windows gilt das ohne Rücksicht auf die Schreibung eines Namens, sonst mit ihr. Der Konfigurationsordner eines weiteren Kontos (`CLAUDE_CONFIG_DIR`, [ADR 0037](0037-konten-als-eigene-konfigurationsordner.md)) ist eine Protokollvariable auf jedem Weg von Claude; das erste Konto bekommt keinen.
- **Eine Zusammensetzung.** Eine reine Funktion setzt Vorgabe, Abweichungen des Nutzers und Werte je Aufruf zusammen. Start und Vorschau nehmen dieselbe; die Vorschau kürzt nur Tokens und zeigt Werte je Aufruf als Platzhalter.
- **Ein Port.** `AgentCli` (`src/main/ports/agent-cli.ts`) findet das Programm und startet über Pipes, einmal oder als Befehl für die PTY. `ClaudeProcess` und `HostPlatform.findClaude` gehen darin auf; der Rückfall über die Login-Shell nach ADR 0007 bleibt dahinter. Kein Adapter baut mehr Argumente, Umgebung oder Prompt; die Eingabe kommt fertig aus einem eigenen Prompt-Modul.
- **Ein Weg „Agenten-Turn“.** Autopilot, Inbox und Antwort nur lesend von Claude sind ein Weg `claude.turn`; das Profil unterscheidet sie.
- **Einstellbar sind nur Richtlinienwerte**, app-weit je Anbieter und Weg, nur auf diesem Rechner, in `userData/cli-calls.json`, gelesen mit Valibot. Dazu Zusatzargumente und Zusatzvariablen (Name und Wert) je Weg und ein gewähltes Programm je Anbieter. Minimaps eigene Variablen (Tokens, Tür, Endpunkt, `CODEX_HOME`) bleiben fest und gekürzt. Zurücksetzen je Wert, je Anbieter und für das Programm.
- **Nur aus dem Fenster.** Abweichungen, Zusatzargumente und Programmpfad setzt nur das Fenster; Erweiterungen, CLI `minimap` und Agenten-API nicht. Den Pfad liefert nur der Dateidialog.
- **Vorgabe ist das heutige Verhalten**, mit `--safe-mode` als Richtlinienwert, Vorgabe aus (Anweisung des Nutzers vom 21. Dezember 2026). Die Pflichtliste für `--help` folgt aus der wirksamen Zusammensetzung. Unbekannte Flags prüft `--help`, wo möglich: Claude wie heute, Codex und `agy` mit einer neuen Probe; ein Flag, das dort fehlt, wird vor dem Start abgewiesen.
- **Berechtigungsprofile im Katalog** (Anforderung 5). Ein Profilmodell mit Teilmengen je Weg (`read-only`, `approval`, `workspace`, `full`; Agenten-Turns `read-only`, `workspace`, `full`; `edit` wird `workspace`, `bypass` wird `full`; keine eigenen Profile des Nutzers; die Modi des Dialogs „Neue Session“ und von `agy -i` gehören dazu, ebenso das Werkzeugangebot von Ollama); was ein Profil je Anbieter setzt, steht als Einträge mit Profil im Katalog und ist wie die übrigen Richtlinienwerte einstellbar, mit Zurücksetzen. `read-only` ist nicht einstellbar. Fest bleibt auch, was das Protokoll prüft (Modus im `init` von Claude, Rückmeldung von `sandbox` bei Codex) und was `read-only` am Schreiben hindert; die Wahl von `full` behält ihre Warnung und fragt einmal je Session an Ort und Stelle nach, bevor sie wirkt, im Dialog „Neue Session“ bei jedem Start und beim Speichern eines Inbox-Agenten mit `full`. Die Wahl des Profils bleibt im Chat; der Teil „Aufruf“ mit Flags und Profilen bleibt in Einstellungen › Anbieter.
- **Gründe statt Ausnahmen:** `program-missing`, `program-incompatible`, `flag-locked` (auch für den Namen einer festen Umgebungsvariable), `flag-unknown`, `value-invalid`, `path-unsupported`.

**Warum.** Ein Katalog macht jeden Aufruf sichtbar und prüfbar und hält Vorschau und Start gleich. Die Trennung in Protokoll und Richtlinie lässt den Nutzer Verhalten ändern, ohne dass Minimap bricht. Werte in Minimaps eigenen Nutzerdaten statt in den Dateien der Werkzeuge halten die Zurückhaltung aus ADR 0028.

**Verworfen.**

- **Alles frei einstellbar, auch Protokollflags:** ein falscher Wert bricht Chat oder Autopilot ohne klaren Grund.
- **Nur eine Übersicht ohne Einstellung:** erfüllt die Anforderung nicht.
- **Werte je Umgebung oder im Repository:** würde Isolation über ein geteiltes Repository lockern; app-weit reicht (Q1).
- **Abweichungen in `settings.json` der Werkzeuge:** widerspricht ADR 0028.
- **Ein Port je Anbieter wie heute:** hält die Unterschiede, die das Inventar zeigt.
- **Je Verwendung des Agenten-Turns ein eigener Weg:** drei Sätze Abweichungen für denselben Aufruf; das Profil trennt sie schon.
- **RPC-Werte von Codex einstellbar:** Codex meldet sie zurück, und Minimap prüft die Rückmeldung; eine Änderung bräche den Chat.
- **Zwei Profilsätze lassen:** gleiche Bedeutung unter zwei Namen. **Eigene Profile des Nutzers:** bräuchten eigene Nachweise der Fähigkeiten und eine Stelle in jedem Chat.
- **Profilabbildungen in eigener Datei oder Oberfläche:** sie sind Einträge desselben Aufrufs; getrennt liefen Vorschau und Start auseinander.

**Folgen.**

- Die Migration hält jeden heutigen Aufruf genau, mit Tests auf die genauen Argumente. Angleichen von Umgebung und Isolation ist eine eigene Entscheidung ([cli-aufrufe/12](../../.scratch/cli-aufrufe/issues/12-grilling-wege-angleichen.md)).
- Der Nutzer kann Isolation lockern, auch über die Abbildung eines Profils. Wo eine Änderung das tut, steht eine Zeile mit der Folge daneben; `read-only` lässt sich nicht lockern.
- Codex und `agy` bekommen eine Probe `--help` mehr beim Prüfen der Version.
- `claudeSafeMode` und der Pfad der Codex-Terminals ziehen nach `cli-calls.json`; das steht in `docs/breaking-changes.md`.
- `docs/architecture.md` und das Rezept [Einen Agentenanbieter ergänzen](../howto/agent-provider.md) nennen den Katalog als den einen Ort für einen neuen Anbieter: ein Eintrag der Tabelle, seine Wege, sein Adapter.
