---
title: "Always on Agents"
description: "Let an agent loop automatically implement your ready tickets."
epic: "agentic-development"
sessions: ["16324a46-af2a-4c46-b983-c3e915c37a7f"]
---

# Always on Agents

Ein **Wächter** sieht die Tickets eines Ordners, die zur Umsetzung freigegeben sind, und übergibt sie einzeln an einen **Orchestrator**. Der setzt das Ticket in einem eigenen Worktree vollständig um, bis es in der Prüfspalte steht. Die Sessions, die dabei entstehen, sind normale Sessions: Sie erscheinen im Session-Raster, im Session-Baum und in der Worktree-Ansicht wie jede andere.

Stand: Grilling vom 2026-12-10, Entscheidungen Q1–Q30, nach dem Clickdummy Q31–Q37, Ablauf des Orchestrators Q38. Im Oberflächentext heißt das Ganze **Autopilot**.

## Ausgangslage

- **Konzept außerhalb von Minimap:** `C:\Projects\always-on-agents\docs\concept` (Revision 0.2, 2026-11-17) beschreibt einen eigenständigen „Always-on Agent Workspace“: Docker-Host, Rust-Controller mit SQLite, Obsidian-Vault als Ein- und Ausgang, Codex, Claude Code und Ollama als Anbieter, ein Kostenbuch je Modellaufruf und ein nächtliches „Dreaming“. Dieser Bereich portiert die Idee auf Minimap und passt sie an.
- **In Minimap vorhanden:** Workflow-Board mit Spalten und Status (`.minimap/workflow.json`), Sessions an Tickets mit Zielspalte (`sessionTarget`, hier `build`), Session-Vorlagen (`.minimap/templates/`), die Prüfspalte (`verify`) als Ende einer Umsetzung (`docs/agents/issue-tracker.md`, „Closing implementation tickets“) und der Skill `implement-ticket`, der als Orchestrator mit Subagents ein Ticket in einem eigenen Worktree bis in die Prüfspalte bringt, dabei aber den Nutzer an mehreren Stellen fragt.
- **Geplant, nicht gebaut:** Worktrees aus der App (`worktree-management`, Tickets 04, 06, 07 und 12 sind `ready-for-agent`). Minimap legt Worktrees selbst an, merged nie und räumt nie von selbst auf.
- **Verwandt:** `dreaming-and-agentic-improvement` (das Projekt verbessert sich aus der Arbeit seiner Sessions), `kosten` (Tokens und geschätzte Kosten je Ticket, ausdrücklich ohne Budgets), `message-inbox` (Nachrichten von Agenten an den Nutzer), `the-minimap-cli`.

## Festgelegt (Vorgabe des Nutzers)

- **Auslöser:** Ein Ticket ist für die automatische Umsetzung vorbereitet, sobald es in einer bestimmten Spalte steht, je nach Konfiguration „Bereit“ (`ready`) oder „Bauen“ (`build`).
- **Wächter und Orchestrator:** Ein Wächter holt solche Tickets selbständig ab und gibt sie an einen Orchestrator. Der Orchestrator kümmert sich um die vollständige Umsetzung in einem Worktree.
- **Einstieg:** Ein neuer Knopf im Kopf des Session-Rasters („Alle Sessions“) öffnet die Konfiguration dieses Features in einem Dialog.
- **Sichtbarkeit:** Sessions, die darüber starten, erscheinen ganz normal in den Session-Übersichten.
- **Verwandtschaft:** Das Feature ist eng mit `dreaming-and-agentic-improvement` verwandt.

## Entscheidungen (Grilling 2026-12-10)

- **Auslöser** (Q1): eine einstellbare Auslöserspalte, ab Werk „Bereit“ (`ready`). Beim Abholen rückt das Ticket wie bei jedem Session-Start in die Zielspalte (`sessionTarget`, ab Werk „Bauen“); das ist zugleich der Anspruch.
- **Welche Tickets** (Q2): nur Typ `task` und `bug`, alle `Blocked by` `resolved`, keine laufende Session am Ticket. Wayfinding-Tickets (`research`, `prototype`, `grilling`) und `review` bleiben liegen, ebenso `needs-triage` und `needs-info`, auch wenn sie per `stage` in der Auslöserspalte stehen.
- **Geltungsbereich** (Q3): eingeschaltet je Ordner; ab Werk alle Features, im Dialog auf Features oder Epics einschränkbar.
- **Konfiguration** (Q4): nur lokal je Rechner im Benutzerdatenordner, nicht in `workflow.json`.
- **Orchestrator** (Q5): Minimap ruft selbst kein Modell auf. Sie beobachtet, beansprucht und startet eine normale Session mit einer Session-Vorlage; diese Session ist der Orchestrator. Eingebaute Vorlage „Automatisch umsetzen“ an einem neuen Einstieg `auto-ticket`, ersetzbar über `.minimap/templates/` (Minimap selbst: `/implement-ticket {{file}}`).
- **Ohne Nutzer entscheiden** (Q6): Basis ist der aktuelle `HEAD` des Hauptordners, das Ergebnis bleibt auf dem Worktree-Branch `minimap/<feature>/<nn-slug>`. Minimap legt den Worktree vor dem Start an; im Automatikbetrieb immer mit Worktree. Die Session fragt nur bei echter Unklarheit und steht dann auf *braucht dich*.
- **Ende eines Laufs** (Q7): Ticket in der Prüfspalte (`stage: verify`). Worktree und Branch bleiben, kein Merge, kein Aufräumen. Ist der Check rot, bleibt das Ticket in „Bauen“ mit Kommentar; kein automatischer neuer Versuch.
- **Gleichzeitigkeit** (Q8): ab Werk 1, einstellbar bis 4. Nur eine Session mit Status *läuft* belegt einen Platz; *braucht dich* und *frei* geben ihn frei.
- **Reihenfolge** (Q9): Epic-Reihenfolge, dann Feature alphabetisch, dann kleinste Ticketnummer.
- **Lebensdauer** (Q10): Der Wächter läuft nur, solange ein Fenster mit dem Ordner offen ist. Gestartete Sessions laufen als `claude --bg` trotzdem weiter. Der Schalter bleibt gespeichert; beim nächsten Öffnen macht der Wächter weiter. Betrieb ohne Fenster (Tray) später als eigenes Ticket.
- **Ort im Code** (Q11): im Hauptprozess, mit dem vorhandenen Dateiwächter auf `.scratch/` und der Statusabfrage (`claude agents --json`). Er schreibt das Ticket selbst; dafür kommt ein Schreibweg für `sessions:` und `stage` in den Hauptprozess, den heute die Oberfläche geht.
- **Der Worktree ist der Anspruch** (Q12): Minimap legt zuerst den Worktree mit Branch `minimap/<feature>/<nn-slug>` an; ein Ticket mit Worktree ist beansprucht, ablesbar aus `git worktree list`, auch nach einem Neustart. `stage` und `sessions:` schreibt Minimap in die Kopie des Tickets im Worktree (`worktree-management` Q10), nie in den Hauptordner.
- **Hängengeblieben** (Q13): Ein Ticket mit Worktree, an dem keine Session lebt und das nicht in der Prüfspalte steht, startet nie still neu. Es steht im Dialog als *hängengeblieben* mit „Erneut starten“.
- **Gescheiterter Start** (Q14): Scheitert Vorbereitung oder Start von `claude`, bleibt der Worktree (`worktree-management` Q22) und das Ticket gilt als hängengeblieben. Der Wächter nimmt das nächste Ticket; nach 3 gescheiterten Starts hintereinander hält er an („angehalten · 3 Starts gescheitert“).
- **Berechtigungsmodus** (Q15): ab Werk „Automatisch“ (`auto`), wählbar alle Modi außer „Alles erlauben“. Blendet die Claude-Konfiguration `auto` aus, gilt „Änderungen annehmen“.
- **Modell und Effort** (Q16): eigene Felder im Dialog, ab Werk „Standard“, unabhängig vom Dialog „Neue Session“.
- **Kennzeichnung** (Q17): Minimap merkt sich lokal, welche Sessions der Wächter gestartet hat, und zeigt das als Zusatz zur Herkunft: „CLI · Hintergrund · automatisch“.
- **Aufmerksamkeit** (Q18): keine neue Benachrichtigung; eine automatische Session auf *braucht dich* erscheint wie jede andere (Statuswort, Zähler im Fenstertitel, Taskleiste). Mehr später über `message-inbox`.
- **Name** (Q19): „Autopilot“ in Deutsch und Englisch. „Wächter“ und „Orchestrator“ stehen nur im Glossar und im Code.
- **Knopf** (Q20): im Kopf von „Alle Sessions“ vor „Beendet (n)“, Zustand als Wort: „Autopilot aus“, „Autopilot · 1 läuft · 4 bereit“, „Autopilot angehalten“. Ein Klick öffnet den Dialog; ein- und ausgeschaltet wird dort. Ausschalten holt nichts Neues, laufende Sessions laufen weiter.
- **Verlauf** (Q21): lokales Protokoll der Läufe (Ticket, Session, Worktree, Start, Ende, Ergebnis als Wort: *in Prüfung*, *Check rot*, *braucht dich*, *hängengeblieben*); der Dialog zeigt die letzten Einträge.
- **Abgrenzung zu Dreaming** (Q22): Dieser Bereich liefert Läufe (Protokoll, Sessions, Ergebnisse im Review). Was daraus wird, auch ob Dreaming den Wächter mit Zeitplan nutzt, entscheidet `dreaming-and-agentic-improvement`. Hier kein Zeitplan, keine Ruhezeiten.
- **Abhängigkeiten** (Q23): Die Umsetzung hängt an `worktree-management/04`, `06`, `07` und `12`.
- **Zurück nach „Bereit“** (Q24, verfeinert Q12): Beansprucht ist ein Ticket, das einen Worktree hat und nicht in der Auslöserspalte steht. Steht es mit Worktree wieder in der Auslöserspalte und lebt dort keine Session, startet der Wächter eine neue Session im selben Worktree. Zurück nach „Bauen“ (etwa aus dem Review) startet nichts.
- **Bugs** (Q25): zwei neue Einstiege für Vorlagen: `auto-ticket` (Typ `task`) mit der eingebauten Vorlage „Automatisch umsetzen“ und `auto-bug-ticket` (Typ `bug`) mit „Bug automatisch beheben“, die den Bug zuerst nachstellt und einen roten Test schreibt.
- **Vorlage im Dialog** (Q26): je Einstieg eine Auswahl, vorgewählt die Standardvorlage nach den heutigen Regeln. Bearbeitet werden Vorlagen weiter unter „Workflow konfigurieren › Vorlagen“.
- **Ein Wächter je Ordner** (Q27): auch wenn der Ordner in mehreren Fenstern offen ist; er lebt, solange eines davon offen ist.
- **Keine Zeitgrenze** (Q28): weder je Lauf noch je Tag; die Gleichzeitigkeit ist die einzige Bremse. Keine Kostengrenzen.
- **Begriffe** (Q29): im Glossar **Autopilot**, **Wächter**, **Orchestrator**, **Auslöserspalte**, **Hängengeblieben**; die Einstiege `auto-ticket` und `auto-bug-ticket` in `docs/agents/issue-tracker.md`.
- **Schnitt** (Q30): zuerst ein Clickdummy für Knopf und Dialog, dann die Umsetzungstickets; Tray-Betrieb als späteres Ticket.

### Nach dem Clickdummy (Review Runde 2, 2026-12-10)

- **Übernehmen** (Q31): Einstellungen im Dialog gelten erst mit „Übernehmen“, „Verwerfen“ nimmt sie zurück, wie in „Workflow konfigurieren“. Sonst startet schon ein Pfeiltastendruck auf „Gleichzeitig“ weitere Sessions.
- **„n in <Spalte>“** (Q32, ändert den Wortlaut aus Q20): Knopf und Untertitel sagen „Autopilot · 1 von 1 läuft · 7 in Ready“ (Titel der Auslöserspalte), leer „Ready leer“. „bereit“ hieße im Englischen „ready“ und kollidierte mit dem Status *ready* (frei). Knopf und Dialog nutzen dieselbe Formel.
- **Ursache und Ausgabe** (Q33, ergänzt Q13, Q14, Q21): Ein hängengebliebenes Ticket nennt die Ursache als Wort, *Vorbereitung gescheitert* oder *Start gescheitert*, mit Zeit, und die Ausgabe des gescheiterten Schritts lässt sich aufklappen. Beide Wörter gehören zu den Ergebnissen des Verlaufs (Q21).
- **Rot für Fehler** (Q34): „angehalten“, *Vorbereitung gescheitert*, *Start gescheitert* und *Check rot* stehen in Rot; Amber bleibt allein *braucht dich*, Blau *läuft*, „an“ ist nicht eingefärbt.
- **Auslöserspalte nie die Zielspalte** (Q35, schränkt Q1 ein): Die Auslöserspalte liegt links der Zielspalte (`sessionTarget`) und ist keine Spalte von `needs-triage` oder `needs-info`; ab Werk „Bereit“. „Bauen“ als Auslöser würde über Q24 Tickets mit rotem Check (Q7) und hängengebliebene (Q13) von selbst neu starten.
- **„Erneut starten“** (Q36): startet sofort, auch wenn der Autopilot aus oder angehalten ist oder alle Plätze belegt sind; eine bewusste Handlung. Es zählt nicht zu den 3 Fehlstarts (Q14) und hebt „angehalten“ nicht auf. Der Knopf zeigt „Startet …“, danach steht das Ticket in „In Arbeit“ oder mit neuer Zeit unter „Hängengeblieben“.
- **Aufgeben** (Q37): kein eigener Knopf im Dialog. Wer ein hängengebliebenes Ticket aufgibt, räumt seinen Worktree im Reiter „Worktrees“ auf (oder entfernt den Eintrag); danach hat das Ticket keinen Worktree und ist wieder abholbar.
- **Aus der Review, ohne eigene Entscheidung:** Was dich braucht, steht im Dialog oben (Hängengeblieben, dann *braucht dich* in „In Arbeit“); Sessions heißen wie jeder Ticket-Start „#<nn> <Titel>“ (`sessionName`); neue automatische Kacheln kommen hinten ins Raster.

### Ablauf des Orchestrators (2026-12-10)

- **Teile parallel, Teures am Ende** (Q38, ergänzt Q5–Q7): Der Orchestrator liest und plant, schneidet das Ticket in Teile, die verschiedene Dateien berühren, und lässt sie von Subagents parallel bauen, test-first und nur mit den schnellen Prüfungen des Projekts. Am Ende, einmal: die vollen Prüfungen, ein Review durch frische Subagents (Kriterien, Standards) mit Behebung der schweren Befunde, ein Verbesserungs- und Polierdurchgang, dann die vollen Prüfungen noch einmal. Grün: Prüfspalte (Q7); rot: das Ticket bleibt, die Ausgabe steht unter `## Comments`. Wie viele Subagents und teure Läufe gleichzeitig laufen, richtet sich nach den freien Ressourcen der Maschine (Speicher, Kerne), gemessen vor jedem schweren Schritt und unter Abzug dessen, was andere Orchestrators schon belegen; reicht es nicht, wird das Team kleiner und die teuren Läufe laufen nacheinander (Ressourcenbudget in `CLAUDE.md`). So arbeiten die eingebauten Vorlagen, `implement-ticket` und `implement-feature` (dort zusätzlich Tickets in Wellen).

## Dialog „Autopilot“

Ergibt sich aus den Entscheidungen; der Clickdummy prüft die Anordnung.

- Reiter „Tickets“ (zuerst) und „Einstellungen“; Fuß mit Ein-/Ausschalten (bei „angehalten“ „Fortsetzen“) und „Schließen“, bei geänderten Einstellungen „Verwerfen“ und „Übernehmen“ (Q31).
- Auslöserspalte (ab Werk „Bereit“, Q35), Features oder Epics (ab Werk alle, mit Suche und „n ausgewählt · m in Ready“), Gleichzeitigkeit (1–4).
- Vorlage je Einstieg (`auto-ticket`, `auto-bug-ticket`), Modell, Effort, Berechtigungsmodus (ab Werk „Automatisch“).
- Hängengeblieben (mit Ursache, Ausgabe und „Erneut starten“), In Arbeit (*braucht dich* zuerst), Als Nächstes aus der Auslöserspalte, Blockiert (zugeklappt).
- Die letzten Läufe aus dem Verlauf.

## Aus dem Konzept

Übernommen:

- **Ein Weckvorgang ist begrenzt:** holen, Kontext aufbauen, arbeiten, Stand festhalten, zurückgeben. Wer nichts zu tun hat, ruft kein Modell auf („No inference runs solely to check the queue“): Der Wächter liest Dateien, nicht Claude.
- **Beanspruchen statt doppelt starten:** Ein abgeholtes Ticket ist sichtbar beansprucht, ein zweiter Wächter oder Neustart startet es nicht noch einmal. Im Konzept per Lease mit Ablauf; in Minimap über den Worktree des Tickets (Q12, Q24).
- **Gleichzeitigkeit:** Ab Werk eine Umsetzung zur Zeit, einstellbar (Q8).
- **Fragen statt raten:** Braucht der Orchestrator eine Entscheidung, hält er an und fragt (Konzept: `ask_owner`, Entscheidungskarte). In Minimap ist das der Status *braucht dich* der Session und, später, die `message-inbox`.
- **Grenzen nur für Fehlstarts:** nach 3 gescheiterten Starts hält der Wächter an (Q14). Zeit- und Tagesgrenzen des Konzepts (10 Minuten, 12 Läufe je Tag) sind weggelassen (Q28).
- **Pause:** Ausschalten stoppt neue Abholungen, laufende Arbeit bleibt (Q20).
- **Wiederaufnahme nach Neustart:** beanspruchte, aber verwaiste Tickets werden erkannt, nicht stillschweigend neu gestartet (Q13).
- **Lernspur getrennt:** Abgeschlossene Läufe liefern Material für Dreaming; Dreaming löst sich nicht selbst aus.

Weggelassen:

- Docker-Host, Rust-Controller, SQLite-Warteschlange, signierte Ereignisse von außen, Obsidian-Vault: Minimap ist die App, die Tickets unter `.scratch/` sind die Warteschlange („Files are the truth“).
- Codex und Ollama: Minimap startet nur `claude`.
- Kostenbuch je Modellaufruf, OpenTelemetry-Empfänger, Budgets: `kosten` zeigt Summen je Ticket und sieht keine Budgets vor.
- Freigabe einzelner Schreibvorgänge mit Diff: Der Orchestrator arbeitet im Worktree auf eigenem Branch; zusammenführen tut weiter der Nutzer.

## Hinweise aus der Produktrecherche (nicht entschieden)

Aus der Produktrecherche vom 2026-12-10 (lokal unter `docs/research/`, nicht versioniert). Vorschläge, keine Entscheidungen; die Research-IDs stehen in Klammern.

- **Abdeckung:** Die Entscheidungen oben decken G16, G24 und US06 weitgehend: nur `task` und `bug`, Anspruch über die Zielspalte, begrenzte Gleichzeitigkeit, kein neuer Versuch, kein Merge.
- **Menschliche Kapazität begrenzen** (G16, widerspricht Q8): Nach Q8 gibt eine Session auf *braucht dich* ihren Platz frei. Die Recherche schlägt vor, auch den Menschen als Engpass zu zählen: Der Wächter holt nichts mehr, wenn eine einstellbare Zahl Tickets in der Prüfspalte wartet oder Sessions auf *braucht dich* stehen. Sonst wächst der Stapel ungeprüfter Arbeit. Erst nach Erfahrung mit Q8 entscheiden.
- **Schutzschalter** (Risiko 11.3, erweitert Q14): Q14 hält nach 3 gescheiterten Starts an. Offen ist, ob auch mehrere Läufe mit rotem Check (Q7) in Folge den Wächter anhalten sollen.
- **Budgets** (G27): Q28 schließt Kostengrenzen aus, `kosten` ebenso. Die Recherche sieht sie höchstens als Opt-in, und erst wenn `kosten` verlässlich misst.

## Tickets

[issues/](issues/)
