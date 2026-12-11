# 01: Grilling Message Inbox: Laufzeitmodell, Vertrauen, Begriffe und Zählung entscheiden

**What to build:** Die offenen Entscheidungen der [Spezifikation](../spec.md) (D01–D16) und die Befunde des Reviews unten im Grilling klären, die Spezifikation danach auf den entschiedenen Stand bringen und den Clickdummy vorbereiten. In diesem Ticket wird nichts gebaut.

**Type:** grilling

**Status:** needs-triage

Bezug: [Spezifikation](../spec.md), [Researchreport](../research/message-inbox/research-report.md), [always-on-agents](../../always-on-agents/spec.md), [the-minimap-cli](../../the-minimap-cli/spec.md), [kosten](../../kosten/spec.md), [sessions/34](../../sessions/issues/34-merken-wenn-eine-session-dich-braucht.md), [workflow-board/33](../../workflow-board/issues/33-was-dich-braucht-im-workflow.md), [release/07](../../release/issues/07-probe-mit-externen-nutzern.md), `GLOSSARY.md`.

## Befunde aus dem Review (2026-12-11)

Abgleich des Konzepts mit Repo, Glossar und den Nachbarbereichen am Stand `13bea40c`. Die Spezifikation ist inhaltlich unverändert übernommen; die Befunde stehen hier, nicht als stille Änderung im Konzept.

1. **Widerspruch zum Autopilot (größter Punkt).** `always-on-agents` Q5: „Minimap ruft selbst kein Modell auf“; der Autopilot startet normale Sessions (`claude --bg`) mit einer Session-Vorlage. Die Spezifikation (§5.2 Schritt 5, §6, §6.1 `InboxRuntimePort`) lässt Minimap dagegen eigene Turns über `claude -p` fahren, mit eigenem Scheduler, Leases und Run-Zuständen. Das wäre ein zweites Laufzeitmodell neben Sessions, Autopilot und „nie zwei schreibende Prozesse in einer Session“.
2. **Autopilot als Hauptkunde fehlt.** `always-on-agents` Q18 und „Fragen statt raten“ verweisen ausdrücklich auf die Inbox für Fragen des Orchestrators an den Nutzer. Keine Journey A–F deckt „Orchestrator braucht eine Entscheidung“ ab. Ebenso ähnelt `uncertain` dem schon entschiedenen *Hängengeblieben* (nie still neu starten, „Erneut starten“ im Dialog).
3. **Begriffe kollidieren mit dem Glossar.**
   - „Workspace“ ist im Glossar die Feld-Ansicht im Hauptbereich und für Umgebung ausdrücklich zu vermeiden; die Spezifikation meint damit durchgehend die Umgebung.
   - „Automatik“ (Wireframe, UI10) steht unter _Avoid_ beim Autopilot.
   - „Worker“, „Watcher“, „Scheduler“ stehen unter _Avoid_ bei Wächter und Orchestrator.
   - „Agent“ und „Chat“ sind als Wörter für Session zu vermeiden; hier sind sie neue, eigene Begriffe (Agentenprofil, Thread/Chat, Nachricht, Zustellung) und brauchen eigene Glossar-Einträge.
   - Zustellstatus `running` trifft auf den Session-Status *läuft*; der Subagent-Status wählt bewusst andere Wörter.
4. **Limits sind keine Kosten.** `kosten` schließt Budgets ausdrücklich aus. §5.4 meint Aktivierungs- und Kettenlimits; das Wort „Budget“ führt in die falsche Richtung.
5. **Versionierung von `.minimap/`.** `workflow.json` und `templates/` sind heute geteilt und versioniert; `.gitignore` kennt kein `chats/`. Minimap ändert fremde Konfiguration sonst nicht still. D06 braucht eine konkrete Antwort, wer das Ignorieren einträgt.
6. **Profil vs. Vorlage.** Agentenprofile (`.minimap/agents/`) und Session-Vorlagen (`.minimap/templates/` + lokal im Benutzerdatenordner) folgen demselben Muster Repo/Lokal; die Abgrenzung (§4.5) ist zu bestätigen, auch gegenüber `agent-and-session-organization`.
7. **Schreibweg für Agenten.** D16 („kontrollierter Sendepfad“) ist ein naheliegender erster Befehl der `the-minimap-cli`, statt eines eigenen Inbox-Writers.
8. **Erklärtexte.** UI01 „Zweck erklären“, der „klare Warnhinweis“ (§4.6) und „UI erklärt Zahl“ (§7.1) widersprechen der Linie ohne Hinweis- und Erklärsätze in der Oberfläche; im Clickdummy prüfen.
9. **Agenten-Datei.** Minimap selbst hat kein `AGENTS.md`; die SOP für eingerichtete Projekte gehört in die Einrichtung (`src/shared/setup/content/`).
10. **Quellen.** Externe Links und Issue-Nummern des Reports sind nicht erneut geprüft; der Report kennzeichnet sie selbst als qualitative, unverifizierte Signale.

## Agenda

Von der engsten Bedingung nach außen; jede Antwort schränkt die folgenden ein.

1. **Laufzeitmodell** (Befund 1, 2; D04, D05, D15): Aktiviert die Inbox einen Agenten durch Start/Fortsetzen einer normalen Session mit Vorlage (wie der Autopilot) oder durch eigene, von Minimap gesteuerte Turns? Folgen für Provider-Gate, Session-Baum, Zustände und „ein Prozess je Session“.
2. **Vertrauen und Schreibweg** (D01, D16, Befund 7): Wer darf eine Aktivierung auslösen? Externe Dateien, Minimap-CLI, MCP später.
3. **Identität und Begriffe** (D09, Befund 3, 6): Agentenprofil vs. Session vs. Vorlage, deutsche und englische Wörter, Statuswörter der Zustellung; danach Glossar-Einträge.
4. **Aufmerksamkeit** (D12, Befund 2): Wie zählt „Was dich braucht“ Fragen aus der Inbox neben *braucht dich* von Sessions, ohne doppelte Zählung? Wie kommen Orchestrator-Fragen hinein?
5. **Ablage und Versionierung** (D06, D07, D08, D14, Befund 5): `.minimap/chats/` vs. Benutzerdatenordner, Worktrees, Journal-Technik, Aufbewahrung.
6. **Routing und Grenzen** (D03, D10, D11, Befund 4): Adressiert vs. Runde, Delegationsrechte, Limits und ihr Name.
7. **Lebensdauer** (D02): wie der Wächter nur bei offenem Fenster?
8. **Handoff und Ticket** (D13): Inbox transportiert, Ticket bleibt verbindlich.
9. **Lieferstufen**: P0-Schnitt nach den Antworten oben; Codex nach `release/07`.

## Grilling-Stand

Runde 1 (2026-12-11):

- **Q1 Laufzeitmodell:** Eigene Turns wie in der Spezifikation (Variante A). Die Inbox ist ein neuer, eigener Weg, Turns auszuführen, neben Sessions und Autopilot; Autopilot-Q5 gilt weiter nur für den Autopilot.
- **Q2 Begriffe:** *Umgebung* statt „Workspace“ (Oberfläche: *Ordner*), *Grenzen* statt „Budget“.
- **Q3 Vertrauen:** Die Inbox ist lokal und an den Nutzer gebunden; Agenten dürfen durch Dateien selbständig aktiviert werden, ohne „Zulassen“ je Nachricht.
- **Q4 Ablage:** `.minimap/chats/` im Projektordner; Minimap ändert `.gitignore` nicht, die Einrichtung bietet den Eintrag an.
- **Q5 Autopilot:** Fragen des Orchestrators landen schon in P0 in der Inbox (Journey G).
- **Q6 Codex:** providerneutraler Vertrag, zuerst nur Claude, Codex nach `release/07`.

Runde 2 (2026-12-11):

- **Q7 Sichtbarkeit:** Inbox-Turns sind kurzlebig und nicht für längere interaktive Arbeit gedacht; sie erscheinen nicht wie normale Sessions in Raster und Session-Baum und lassen sich nicht übernehmen.
- **Q8 Identität:** Agent = Profil `.minimap/agents/<id>.md` mit stabiler ID; je Agent und Chat genau eine Claude-Session, deren ID im Journal steht; Vorlage optional als Startkontext.
- **Q9 Freigaben:** `capability_profile` → feste CLI-Flags (`read-only` Standard, `edit`, `full` = eigene Einstellungen des Nutzers); fehlende Freigabe beendet den Turn mit einer Frage „Freigabe nötig“; nie `--dangerously-skip-permissions`.
- **Q10 Replay:** Baseline je Umgebung; Vorhandenes beim ersten Öffnen, nach Branchwechsel oder Journal-Verlust ist Historie und startet nichts.
- **Q11 Schreibweg:** Agenten schreiben Nachrichten in P0 direkt nach SOP; die Antwort eines Turns schreibt Minimap aus dessen strukturiertem Ergebnis (`reply`, `no_reply`, `delegate`, `request_human`). CLI und MCP später.
- **Q12 Lebensdauer:** Zustellung im Hauptprozess, solange ein Fenster der Umgebung offen ist; Turns sind Kindprozesse; Beenden-Dialog fragt nach laufenden Turns; abgebrochene Turns werden *unklar*, nie still wiederholt.
- **Q13 Wörter:** Zustellung *wartet*, *wartet auf Freigabe*, *in Arbeit*, *erledigt*, *gescheitert*, *unklar*, *angehalten*, *abgebrochen*; Oberfläche *Chat* (Code `Thread`) und *Agent* (Code `AgentProfile`); Glossar-Einträge für Agent, Chat, Nachricht, Zustellung.

Runde 3 (2026-12-11):

- **Q14 Ausblenden:** Sessions aus dem Inbox-Journal erscheinen nicht in Raster, Session-Baum, Status-Zähler und „Was dich braucht“; „Verlauf ansehen“ in den Zustelldetails zeigt das Transkript lesend; in *Kosten* unter „Inbox“.
- **Q15 Kontinuität:** je Turn `-p --resume` auf die Session des Agenten im Chat; Neuaufbau aus der Historie nur, wenn das Fortsetzen scheitert.
- **Q16 Orchestrator:** schreibt eine `question` und beendet den Turn; Minimap stoppt die *freie* Session und setzt sie mit der Antwort per `claude --bg --resume <id>` fort; das Ticket gilt bis dahin als wartend, nicht als *hängengeblieben*. Prompt bei `--bg --resume` im Spike prüfen.
- **Q17 Zählung:** ein Attention-Item je offener Frage oder Entscheidung und Empfänger, gezählt wie *braucht dich* (Fenstertitel, Taskleiste); Ungelesen zählt nicht; *gescheitert*/*unklar* nur mit nötiger Entscheidung.
- **Q18 Routing:** adressiert als Standard; `@all` als ausdrückliche Runde, jeder Agent höchstens einmal, ohne Folgerunde; Agenten schreiben nur an `allowed_targets`.
- **Q19 Grenzen:** Startwerte aus §5.4 als Messhypothesen, je Umgebung einstellbar; bei Erreichen *angehalten*, nur eine neue menschliche Nachricht setzt zurück.
- **Q20 Ticket:** Nachrichten verlinken Tickets nur; Status und Spalte ändern sich nur über das Board.
- **Q21 Aufbewahrung:** unveränderliche Nachrichten, Korrektur als neue Nachricht, Archivieren; Löschen nur archivierter Chats nach Bestätigung; kein Export in P0.
- **Q22 Neustart:** bekannte *wartende* Zustellungen laufen nach dem Abgleich weiter; *unklar* und unterbrochene *in Arbeit* nie automatisch, sondern mit „Erneut ausführen“ in „Was dich braucht“.
- **Q23 Journal:** Entscheidung im Spike; `node:sqlite`, wenn Electron 45 es verlässlich mitbringt, sonst Append-only-Journal mit einem Schreiber; keine neue native Abhängigkeit.
- **Q24 Anbieter-Bedingungen:** abgelehnt; kein Prüf-Gate vor dem Release (Auslegung siehe Runde 4).

Runde 4 (2026-12-11):

- **Q25 Auslegung Q24:** Automatische Turns laufen mit der eigenen Anmeldung des Nutzers, ohne Prüf-Gate und ohne manuellen Ersatzmodus; nie API-Key, Minimap liest und speichert keine Anmeldedaten. Das Risiko aus den Anbieter-Bedingungen steht als bewusst getragenes Risiko in der Spezifikation.
- **Q26 P0-Schnitt:** P0 = Dateivertrag, Chats, Profile, Journal mit Baseline, automatische Turns, Routing inkl. `@all`-Runde, Grenzen, Pause/Stopp, Fragen in „Was dich braucht“, Journey G, Ausblenden der Inbox-Turns. P1 = Suche, Snooze, Minimap-CLI als Schreibweg, OS-Benachrichtigungen nach Probe. P2 = MCP, dynamische Sprecherwahl, mehrere Rechner. Codex nach `release/07`.
- **Q27 Erklärtexte:** gestrichen; leerer Zustand nur mit „Neuer Chat“ und „Agent anlegen“, Einstellungen nur mit beschrifteten Schaltern.
- **Q28 Clickdummy:** Journeys A–G, UI01–UI12, Statuswörter aus Q13, Zählung aus Q17, Journey G neben dem Dialog „Autopilot“; simulierte Daten unter `prototype/message-inbox/`, echtes App-Styling.

Ergebnis: Spezifikation auf den entschiedenen Stand gebracht, Glossar ergänzt (Agent, Chat, Nachricht, Zustellung, Zusteller). Nächster Schritt: Clickdummy.

## Abnahmekriterien

- [ ] Jede Agenda-Frage ist entschieden oder bewusst vertagt, mit Datum und Nummer (Q1 …) in der Spezifikation festgehalten.
- [ ] Die Spezifikation ist auf den entschiedenen Stand gebracht; überholte Varianten sind entfernt oder als verworfen markiert.
- [ ] Neue Begriffe stehen in `GLOSSARY.md`, ohne Kollision mit bestehenden Einträgen.
- [ ] Der Umfang des Clickdummys ist festgelegt.

## Comments
