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

## Abnahmekriterien

- [ ] Jede Agenda-Frage ist entschieden oder bewusst vertagt, mit Datum und Nummer (Q1 …) in der Spezifikation festgehalten.
- [ ] Die Spezifikation ist auf den entschiedenen Stand gebracht; überholte Varianten sind entfernt oder als verworfen markiert.
- [ ] Neue Begriffe stehen in `GLOSSARY.md`, ohne Kollision mit bestehenden Einträgen.
- [ ] Der Umfang des Clickdummys ist festgelegt.

## Comments
