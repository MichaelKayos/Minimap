---
title: "Autopilot: Abholen und Starten"
description: "Der Wächter holt freigegebene Tickets und startet je Ticket einen Orchestrator im eigenen Worktree, ohne Klick und ohne Merge."
epic: "autopilot"
sessions: ["16324a46-af2a-4c46-b983-c3e915c37a7f"]
---

# Autopilot: Abholen und Starten

Ein **Wächter** sieht die Tickets eines Ordners, die zur Umsetzung freigegeben sind, und übergibt sie einzeln an einen **Orchestrator**. Der setzt das Ticket in einem eigenen Worktree vollständig um, bis es in der Prüfspalte steht. Die Sessions, die dabei entstehen, sind normale Sessions: Sie erscheinen im Session-Raster, im Session-Baum und in der Worktree-Ansicht wie jede andere.

Stand: Grilling vom 2026-12-10, Entscheidungen Q1–Q30, nach dem Clickdummy Q31–Q37, Ablauf des Orchestrators Q38, beim Bau Q39, nach dem Bau Q40–Q84. Im Oberflächentext heißt das Ganze **Autopilot**.

## Ausgangslage

- **Konzept außerhalb von Minimap:** `C:\Projects\always-on-agents\docs\concept` (Revision 0.2, 2026-11-17) beschreibt einen eigenständigen „Always-on Agent Workspace“: Docker-Host, Rust-Controller mit SQLite, Obsidian-Vault als Ein- und Ausgang, Codex, Claude Code und Ollama als Anbieter, ein Kostenbuch je Modellaufruf und ein nächtliches „Dreaming“. Dieser Bereich portiert die Idee auf Minimap und passt sie an.
- **In Minimap vorhanden:** Workflow-Board mit Spalten und Status (`.minimap/workflow.json`), Sessions an Tickets mit Zielspalte (`sessionTarget`, hier `build`), Session-Vorlagen (`.minimap/templates/`), die Prüfspalte (`verify`) als Ende einer Umsetzung (`docs/agents/issue-tracker.md`, „Closing implementation tickets“) und der Skill `implement-ticket`, der als Orchestrator mit Subagents ein Ticket in einem eigenen Worktree bis in die Prüfspalte bringt, dabei aber den Nutzer an mehreren Stellen fragt.
- **Geplant, nicht gebaut:** Worktrees aus der App (`worktree-management`, Tickets 04, 06, 07 und 12 sind `ready-for-agent`). Minimap legt Worktrees selbst an, merged nie und räumt nie von selbst auf.
- **Verwandt:** `dreaming-and-agentic-improvement` (das Projekt verbessert sich aus der Arbeit seiner Sessions), `kosten` (Tokens und geschätzte Kosten je Ticket, ausdrücklich ohne Budgets), `agent-inbox` (Nachrichten von Agenten an den Nutzer), `the-minimap-cli`.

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
- **Reihenfolge** (Q9, geändert durch [Q87](specs/rechneruebergreifend.md#priorität)): Wie im Feature Backlog, je Feature die kleinste Ticketnummer zuerst.
- **Lebensdauer** (Q10): Der Wächter läuft nur, solange ein Fenster mit dem Ordner offen ist. Gestartete Sessions laufen als `claude --bg` trotzdem weiter. Der Schalter bleibt gespeichert; beim nächsten Öffnen macht der Wächter weiter. Betrieb ohne Fenster (Tray) später als eigenes Ticket.
- **Ort im Code** (Q11): im Hauptprozess, mit dem vorhandenen Dateiwächter auf `.scratch/` und der Statusabfrage (`claude agents --json`). Er schreibt das Ticket selbst; dafür kommt ein Schreibweg für `sessions:` und `stage` in den Hauptprozess, den heute die Oberfläche geht.
- **Der Worktree ist der Anspruch** (Q12): Minimap legt zuerst den Worktree mit Branch `minimap/<feature>/<nn-slug>` an; ein Ticket mit Worktree ist beansprucht, ablesbar aus `git worktree list`, auch nach einem Neustart. `stage` und `sessions:` schreibt Minimap in die Kopie des Tickets im Worktree (`worktree-management` Q10), nie in den Hauptordner.
- **Hängengeblieben** (Q13): Ein Ticket mit Worktree, an dem keine Session lebt und das nicht in der Prüfspalte steht, startet nie still neu. Es steht im Dialog als *hängengeblieben* mit „Erneut starten“.
- **Gescheiterter Start** (Q14): Scheitert Vorbereitung oder Start von `claude`, bleibt der Worktree (`worktree-management` Q22) und das Ticket gilt als hängengeblieben. Der Wächter nimmt das nächste Ticket; nach 3 gescheiterten Starts hintereinander hält er an („angehalten · 3 Starts gescheitert“).
- **Berechtigungsmodus** (Q15): ab Werk „Automatisch“ (`auto`), wählbar alle Modi außer „Alles erlauben“. Blendet die Claude-Konfiguration `auto` aus, gilt „Änderungen annehmen“.
- **Modell und Effort** (Q16): eigene Felder im Dialog, ab Werk „Standard“, unabhängig vom Dialog „Neue Session“.
- **Kennzeichnung** (Q17): Minimap merkt sich lokal, welche Sessions der Wächter gestartet hat, und zeigt das als Zusatz zur Herkunft: „CLI · Hintergrund · automatisch“.
- **Aufmerksamkeit** (Q18): keine neue Benachrichtigung; eine automatische Session auf *braucht dich* erscheint wie jede andere (Statuswort, Zähler im Fenstertitel, Taskleiste). Mehr später über `agent-inbox`.
- **Name** (Q19): „Autopilot“ in Deutsch und Englisch. „Wächter“ und „Orchestrator“ stehen nur im Glossar und im Code.
- **Knopf** (Q20): im Kopf von „Alle Sessions“ vor „Beendet (n)“, Zustand als Wort: „Autopilot aus“, „Autopilot · 1 läuft · 4 bereit“, „Autopilot angehalten“. Ein Klick öffnet den Dialog; ein- und ausgeschaltet wird dort. Ausschalten holt nichts Neues, laufende Sessions laufen weiter.
- **Verlauf** (Q21): lokales Protokoll der Läufe (Ticket, Session, Worktree, Start, Ende, Ergebnis als Wort: *in Prüfung*, *Check rot*, *braucht dich*, *hängengeblieben*); der Dialog zeigt die letzten Einträge.
- **Abgrenzung zu Dreaming** (Q22): Dieser Bereich liefert Läufe (Protokoll, Sessions, Ergebnisse im Review). Was daraus wird, auch ob Dreaming den Wächter mit Zeitplan nutzt, entscheidet `dreaming-and-agentic-improvement`. Hier kein Zeitplan, keine Ruhezeiten.
- **Abhängigkeiten** (Q23): Die Umsetzung hängt an `worktree-management/04`, `06`, `07` und `12`.
- **Zurück nach „Bereit“** (Q24, verfeinert Q12): Beansprucht ist ein Ticket, das einen Worktree hat und nicht in der Auslöserspalte steht. Steht es mit Worktree wieder in der Auslöserspalte und lebt dort keine Session, startet der Wächter eine neue Session im selben Worktree. Zurück nach „Bauen“ (etwa aus dem Review) startet nichts.
- **Bugs** (Q25): zwei neue Einstiege für Vorlagen: `auto-ticket` (Typ `task`) mit der eingebauten Vorlage „Automatisch umsetzen“ und `auto-bug-ticket` (Typ `bug`) mit „Bug automatisch beheben“, die den Bug zuerst nachstellt und einen roten Test schreibt.
- **Vorlage im Dialog** (Q26): je Einstieg eine Auswahl, vorgewählt die Standardvorlage nach den heutigen Regeln. Bearbeitet werden Vorlagen weiter unter „Workflow konfigurieren › Vorlagen“.
- **Ein Wächter je Ordner** (Q27): auch wenn der Ordner in mehreren Fenstern offen ist; er lebt, solange eines davon offen ist.
- **Zeitgrenze je Lauf** (Q28, neu entschieden mit [`laufgrenzen/05`](../laufgrenzen/issues/05-zeitgrenze-fuer-autopilot-laeufe.md)): ab Werk 120 Minuten, änderbar, nicht abschaltbar; was beim Erreichen passiert, steht unten bei *An Grenze gestoppt*. Keine Grenze je Tag und keine für Turns, Kosten oder Kontext. Ursprünglich schloss Q28 jede Zeitgrenze aus.
- **Begriffe** (Q29): im Glossar **Autopilot**, **Wächter**, **Orchestrator**, **Auslöserspalte**, **Hängengeblieben**; die Einstiege `auto-ticket` und `auto-bug-ticket` in `docs/agents/issue-tracker.md`.
- **Schnitt** (Q30): zuerst ein Clickdummy für Knopf und Dialog, dann die Umsetzungstickets; Tray-Betrieb als späteres Ticket.

### Nach dem Clickdummy (Review Runde 2, 2026-12-10)

- **Übernehmen** (Q31): Einstellungen im Dialog gelten erst mit „Übernehmen“, „Verwerfen“ nimmt sie zurück, wie in „Workflow konfigurieren“. Sonst startet schon ein Pfeiltastendruck auf „Gleichzeitig“ weitere Sessions.
- **„n in <Spalte>“** (Q32, ändert den Wortlaut aus Q20): Knopf und Untertitel sagen „Autopilot · 1 von 1 läuft · 7 in Ready“ (Titel der Auslöserspalte), leer „Ready leer“. „bereit“ hieße im Englischen „ready“ und kollidierte mit dem Status *ready* (frei). Knopf und Dialog nutzen dieselbe Formel.
- **Ursache und Ausgabe** (Q33, ergänzt Q13, Q14, Q21): Ein hängengebliebenes Ticket nennt die Ursache als Wort, *Vorbereitung gescheitert* oder *Start gescheitert*, mit Zeit, und die Ausgabe des gescheiterten Schritts lässt sich aufklappen. Beide Wörter gehören zu den Ergebnissen des Verlaufs (Q21).
- **Rot für Fehler** (Q34): „angehalten“, *Vorbereitung gescheitert*, *Start gescheitert*, *Check rot* und *an Grenze gestoppt* stehen in Rot; Amber bleibt allein *braucht dich*, Blau *läuft*, „an“ ist nicht eingefärbt.
- **Auslöserspalte nie die Zielspalte** (Q35, schränkt Q1 ein): Die Auslöserspalte liegt links der Zielspalte (`sessionTarget`) und ist keine Spalte von `needs-triage` oder `needs-info`; ab Werk „Bereit“. „Bauen“ als Auslöser würde über Q24 Tickets mit rotem Check (Q7) und hängengebliebene (Q13) von selbst neu starten.
- **„Erneut starten“** (Q36): startet sofort, auch wenn der Autopilot aus oder angehalten ist oder alle Plätze belegt sind; eine bewusste Handlung. Es zählt nicht zu den 3 Fehlstarts (Q14) und hebt „angehalten“ nicht auf. Der Knopf zeigt „Startet …“, danach steht das Ticket in „In Arbeit“ oder mit neuer Zeit unter „Hängengeblieben“.
- **Aufgeben** (Q37): kein eigener Knopf im Dialog. Wer ein hängengebliebenes Ticket aufgibt, räumt seinen Worktree im Reiter „Worktrees“ auf (oder entfernt den Eintrag); danach hat das Ticket keinen Worktree und ist wieder abholbar.
- **Aus der Review, ohne eigene Entscheidung:** Was dich braucht, steht im Dialog oben (Hängengeblieben, dann *braucht dich* in „In Arbeit“); Sessions heißen wie jeder Ticket-Start „#<nn> <Titel>“ (`sessionName`); neue automatische Kacheln kommen hinten ins Raster.

### Ablauf des Orchestrators (2026-12-10)

- **Teile parallel, Teures am Ende** (Q38, ergänzt Q5–Q7): Der Orchestrator liest und plant, schneidet das Ticket in Teile, die verschiedene Dateien berühren, und lässt sie von Subagents parallel bauen, test-first und nur mit den schnellen Prüfungen des Projekts. Am Ende, einmal: die vollen Prüfungen, ein Review durch frische Subagents (Kriterien, Standards) mit Behebung der schweren Befunde, ein Verbesserungs- und Polierdurchgang, dann die vollen Prüfungen noch einmal. Grün: Prüfspalte (Q7); rot: das Ticket bleibt, die Ausgabe steht unter `## Comments`. Wie viele Subagents und teure Läufe gleichzeitig laufen, richtet sich nach den freien Ressourcen der Maschine (Speicher, Kerne), gemessen vor jedem schweren Schritt und unter Abzug dessen, was andere Orchestrators schon belegen; reicht es nicht, wird das Team kleiner und die teuren Läufe laufen nacheinander (Ressourcenbudget in `CLAUDE.md`). So arbeiten die eingebauten Vorlagen, `implement-ticket` und `implement-feature` (dort zusätzlich Tickets in Wellen).
- **Schalter sofort, Einstellungen mit „Übernehmen“** (Q39, präzisiert Q31, beim Bau 2026-12-11): „Einschalten“, „Ausschalten“ und „Fortsetzen“ im Fuß des Dialogs wirken sofort, wie im Clickdummy. Nur die Felder im Reiter „Einstellungen“ gelten erst mit „Übernehmen“.
- **Kopfzeile im Worktree** (Q40, präzisiert Q17, nach dem Bau 2026-12-11): Die Kopfzeile einer automatischen Session im Worktree zeigt nur „automatisch“, weil sie dort die Herkunft ausblendet; Kachel und Session-Baum zeigen die volle Herkunft.
- **Check rot erkennen** (Q41, ergänzt Q7/Q21): Die Vorlagen „Automatisch umsetzen“ und „Bug automatisch beheben“ (eingebaut und Repo-Vorlage) schreiben bei rotem Check die feste Zeile `**Check rot:**` unter `## Comments`; der Verlauf erkennt sie und schreibt *Check rot*.
- **Vertrauensabfrage** (Q42): Ein Rechercheticket prüft vor dem ersten echten Einsatz, ob `claude --bg` in einem neuen Worktree-Ordner an der Vertrauensabfrage hängt. Bis dahin: Grund unter „Hängengeblieben“, „Erneut starten“ nach einmaligem Vertrauen von Hand. Claudes Konfiguration bleibt unberührt.
- **Plätze** (Q43, bestätigt Q8): Einen Platz belegen nur laufende Sessions mit dem Zeichen „automatisch“ und vom Autopilot losgeschickte, nicht wiedergefundene Sessions; eigene Sessions in Ticket-Worktrees nicht.
- **Einschalten setzt fort** (Q44, präzisiert Q14): „Einschalten“ im Zustand „angehalten“ hebt die Pause mit auf, wie im Clickdummy.
- **Zeit unter „In Arbeit“** (Q45): Zeilen unter „In Arbeit“ zeigen keine Zeit, nur „gerade“ für ein frisch abgeholtes Ticket; „Hängengeblieben“ und „Letzte Läufe“ behalten die Zeit.
- **Null Läufe** (Q46, präzisiert Q32): Läuft nichts, entfällt „n von m läuft“ in Knopf und Untertitel: „Autopilot · 7 in Ready“.
- **Seltener neu lesen** (Q47): Der Wächter liest nur, wenn er an ist, ein Dialog offen ist oder ein Autopilot-Lauf offen ist (seit laufgrenzen/05), und nur bei echter Änderung von Liste, Status oder Ort einer Session. Umgesetzt in Ticket 12: Der Dialog meldet sich beim Öffnen und Schließen (`autopilot.dialog`); Einschalten, Ausschalten, „Fortsetzen“, das Öffnen des Dialogs und ein Start lesen sofort; neue Stände des Boards und der Worktrees lösen nur aus, solange eines davon gilt. Ausgeschaltet und ohne Dialog liest er weiter, bis der letzte offene Lauf endet, damit die Zeitgrenze gilt; er startet dabei nichts. Ohne offenen Lauf liest er dann nicht.
- **Ein Worktree je Ticket wählen** (Q48): Dialog „Session starten“ und Autopilot wählen nach einer Regel: vorhandener Ordner zuerst, dann der neueste. Folgeticket.
- **Von Hand angelegte Ticket-Worktrees** (Q49, bestätigt Q13): Ein Ticket-Worktree ohne Session erscheint unter „Hängengeblieben“, gleich wer ihn angelegt hat.
- **Blocker nur im Hauptordner** (Q50, präzisiert Q2): Ein Blocker gilt erst als erledigt, wenn er im Hauptordner `resolved` ist; der Stand in seinem ungemergten Worktree zählt nicht.
- **Auswahl nur fürs Abholen** (Q51, präzisiert Q3): „Ausgewählte“ Features begrenzen nur, was abgeholt wird; laufende und hängengebliebene Tickets zeigt der Dialog immer.
- **Nachschliff jetzt, Rest als Tickets** (Q52): Q41, Q44–Q46, Q50, Q51 und Q56 setzt Ticket 10 auf `feature/always-on-agents` um; Q42, Q47, Q48 werden die Tickets 11–13.
- **Gemerkte Autopilot-Sessions** (Q53): höchstens 500 IDs in einer Datei für alle Ordner; die ältesten fallen heraus.
- **Reservierung** (Q54): Eine automatische Session wird wie jeder Start für ein Fenster des Ordners reserviert.
- **„Erneut starten“ neben einer Session** (Q55): lehnt nur neben einer Session ab, die *läuft* oder *braucht dich*; neben einer freien Session und bei unbekanntem Status startet es.
- **Ort des Dialogs** (Q56): Der Dialog „Autopilot“ liegt nach `docs/architecture.md` unter `components/dialogs/`, weil ihn `stores/dialogs.ts` öffnet; der Knopf bleibt bei seinem Bereich.
- **Gescheiterter Start außerhalb der Auswahl** (Q57, präzisiert Q51): Ein gescheiterter Start bleibt gemerkt und steht unter „Hängengeblieben“ mit Grund und „Erneut starten“, auch wenn sein Feature nicht ausgewählt ist; nach erneuter Auswahl startet er nicht still neu.
- **Eine Blocker-Regel überall** (Q58, erweitert Q50): Auch Board-Karten und der Dialog „Session starten“ zählen einen Blocker erst als erledigt, wenn er im Hauptordner `resolved` ist.
- **Schließen nur mit Blocker im Hauptordner** (Q59, Folge von Q58): Ein Ticket lässt sich nicht schließen, solange sein Blocker nur im ungemergten Worktree `resolved` ist; das dreht `worktree-management/12` um (Nachtrag dort).
- **Fortschrittsbalken** (Q60): Der Anteil „geschlossen“ zählt den Stand des Tickets selbst, auch aus seinem Worktree; nur Blocker zählen nach dem Hauptordner.
- **Gescheitert und blockiert** (Q61): Ein Ticket mit gescheitertem Start, das zugleich blockiert ist, bleibt gemerkt und steht unter „Blockiert“, nicht unter „Hängengeblieben“, in und außerhalb der Auswahl.
- **Der neueste Worktree** (Q62, präzisiert Q48): „neuest“ heißt zuerst von Minimap gesehen (`seen` im Gedächtnis der Worktrees); bei gleicher Zeit entscheidet der Name. Der Start ohne Klick trägt die Zeit selbst ein.
- **Dialog bei ausgeschaltetem Autopilot** (Q63): Beim Öffnen sind die Listen kurz leer, bis das erste Lesen fertig ist.
- **Git-Änderungen in Agent-Worktrees** (Q64): lösen bei eingeschaltetem Autopilot weiter ein volles Lesen aus; ein Abgleich erst, wenn es spürbar wird.
- **Letztes Ergebnis zählt** (Q65): Bringt eine Session ein Ticket nach *Check rot* doch in die Prüfspalte, wird der Lauf *in Prüfung*.
- **„gerade“** (Q66): 60 Sekunden nach dem Abholen, geprüft alle 30 Sekunden.
- **Clickdummy nachgezogen** (Q67): Untertitel ohne „0 von m läuft“, keine Zeit unter „In Arbeit“.
- **Vorlagen in anderen Repos** (Q68): Schon angelegte Vorlagen bleiben unberührt; ohne Marke endet ein roter Check dort als *hängengeblieben*.
- **Timeouts unter Last** (Q69): eigenes Ticket in `technik`, nicht hier.
- **Aufräumen im Verlauf** (Q70): doppelt gespeicherte Ausgabe und Neulesen beim Nachtrag gehen in Ticket 15 (jetzt `autopilot-dialog/05`).
- **Recherche Vertrauensabfrage** (Q71): Ticket 11 ist `ready-for-agent` und läuft jetzt.
- **Tray** (Q72): Ticket 09 (jetzt `autopilot-ohne-fenster/01`) bleibt `needs-triage`.
- **Review und Merge** (Q73): frische Review über den ganzen Branch (Spec, Integration, Standards); Merge in den Branch von PR #20 und Push durch den Nutzer.
- **Ticket 05** (Q74): steht auf diesem Branch in der Prüfspalte; der Merge bringt Code und Ticketstand auf PR #20 zusammen.
- **„Erneut starten“ bei unbekanntem Status** (Q75, ändert Q55): Ist der Status einer Session im Worktree oder die Session-Liste noch unbekannt, lehnt „Erneut starten“ ab, bis er bekannt ist.
- **Ticket bleibt in der Auslöserspalte** (Q76): Hat ein Start das Ticket nicht aus der Auslöserspalte bewegt (Eintrag ins Ticket gescheitert, Ziel der Vorlage leer oder links der Auslöserspalte), zählt er als *Start gescheitert*, zu den 3 Fehlstarts und unter „Hängengeblieben“. Der Dialog übernimmt keine Vorlage mit solchem Ziel.
- **Fehlender Worktree-Ordner** (Q77, präzisiert Q37): „Erneut starten“ legt keinen neuen Worktree an, sondern lehnt mit „Worktree fehlt“ ab.
- **„Erneut starten“ mit offenen Änderungen** (Nutzer, 23.12.2026, präzisiert Q100): Offene Änderungen im Worktree halten den Klick nicht auf, sie bleiben, wie sie sind. Bei auseinandergelaufenem Branch lehnt er mit diesem Wort ab. Von selbst startet der Wächter dort weiterhin nie.
- **Gründe als Wort** (Q78): Jeder Grund eines gescheiterten Starts hat ein Wort im Katalog neben „Vorbereitung gescheitert“ bzw. „Start gescheitert“; unter „Ausgabe“ steht nur echte Ausgabe von Git oder Claude.
- **Knopf vor dem ersten Lesen** (Q79, präzisiert Q20): zeigt den Schalter als Wort, „Autopilot an“ oder „Autopilot aus“.
- **Letzte Läufe** (Q80): mit Start und Ende wie im Clickdummy.
- **Befunde der Review** (Q81): alle P1 und P2 der Review vom 2026-12-11 behebt Ticket 16.
- **Befehle und Dateien einer gescheiterten Vorbereitung** (Q82, präzisiert Q78): Sind die Befehle der Vorbereitung nicht zugelassen oder ließen sich Dateien nicht kopieren, stehen die Befehle bzw. Dateien als eigenes Feld unter dem Ursachenwort in „Hängengeblieben“, nicht unter „Ausgabe“.
- **Session nach `launched`** (Q83): Taucht nach einem Start mit `launched` binnen 5 Minuten eine Session im Worktree auf, übernimmt der Autopilot sie als „automatisch“; eine spätere gilt als Session des Nutzers.
- **Git-Prüfung scheitert** (Q84): Scheitert die Frage an Git, ob der Worktree eines Fehlstarts noch da ist, gilt er als vorhanden; das Ticket bleibt unter „Hängengeblieben“, nie zwei Worktrees für ein Ticket.

### Über Rechner hinweg (Grilling 2026-12-19)

Plan in [specs/rechneruebergreifend.md](specs/rechneruebergreifend.md), Entscheidungen Q85–Q116, Tickets 18–28, dazu `workflow-board/59–62` und `the-minimap-cli/01–05`. Kurz: Markierung „Autopilot“ und Priorität stehen im Repo (Q85, Q86, Q93; ändert Q3, Q4 und Q51), der Wächter holt in der Reihenfolge des Feature Backlogs (Q87; ändert Q9), holt und spult vor (Q89, [ADR 0029](../../docs/adr/0029-der-autopilot-holt-und-spult-vor.md)), erkennt Ansprüche anderer Rechner am Remote-Branch (Q94, Q108), bremst bei zu viel Ungeprüftem (Q96), und läuft auch ohne Fenster (Q91, [ADR 0030](../../docs/adr/0030-minimap-ohne-fenster.md)).

## Dialog „Autopilot“

Ergibt sich aus den Entscheidungen; der Clickdummy prüft die Anordnung.

- Reiter „Tickets“ (zuerst) und „Einstellungen“; Fuß mit Ein-/Ausschalten (bei „angehalten“ „Fortsetzen“) und „Schließen“, bei geänderten Einstellungen „Verwerfen“ und „Übernehmen“ (Q31).
- Auslöserspalte (ab Werk „Bereit“, Q35), Features oder Epics (ab Werk alle, mit Suche und „n ausgewählt · m in Ready“), Gleichzeitigkeit (1–4).
- Vorlage je Einstieg (`auto-ticket`, `auto-bug-ticket`), Modell, Effort, Berechtigungsmodus (ab Werk „Automatisch“).
- Hängengeblieben (mit Ursache, Ausgabe und „Erneut starten“), In Arbeit (*braucht dich* zuerst), Als Nächstes aus der Auslöserspalte, Blockiert (zugeklappt).
- Eine *freie* Session arbeitet nicht, sie wartet (etwa nach rotem Check, Q7): Außerhalb von Auslöser- und Prüfspalte ist ein Ticket hängengeblieben (Q13), wenn an ihm und in seinem Worktree nur freie oder beendete Sessions sind. In der Auslöserspalte hält jede nicht beendete Session das Ticket, auch eine freie: Daneben startet der Wächter nichts (Q24). „Erneut starten“ startet nicht, solange der Start des Tickets läuft oder gerade gelang, und nicht neben einer Session, die im Worktree arbeitet (*läuft*, *braucht dich*); neben einer freien schon.
- Die letzten Läufe aus dem Verlauf.

## Verlauf der Läufe (Schnittstelle)

Für `dreaming-and-agentic-improvement` und den Dialog (autopilot-dialog/03, Q21, Q22, Q33). Nur die Struktur; wann und wie sie gelesen wird, entscheidet jener Bereich, hier läuft kein Zeitplan.

- **Datei:** `autopilot-runs.json` im Benutzerdatenordner der App, nur lokal je Rechner. Ein JSON-Objekt mit einem Schlüssel je Ordner (`folderKey`: unter Windows mit `/` und in Kleinbuchstaben, sonst der Pfad, wie er ist) und dem Wert: Liste der Läufe, die ältesten zuerst, höchstens die letzten 50 (`MAX_RUNS`); ein Grenzstopp, der der letzte Lauf seines Tickets ist, fällt dabei zuletzt weg, denn er hält das Ticket zurück (laufgrenzen/05). Daneben steht `version`, die Fassung der App, die zuletzt schrieb.
- **Schema:** `readAutopilotRuns` in `src/shared/autopilot/runs.ts` (Valibot); ein ungültiger Eintrag fällt weg, eine ungültige Datei oder ein ungültiger Wert gilt als leer.
- **Felder eines Laufs:** `ticket` (Pfad relativ zum Ordner), `title` (sobald der Wächter das Ticket im Board sah), `sessionId` (nur nach gelungenem Start), `worktree` (Ordner des Worktrees, wenn es ihn gibt), `start` und `end` (ms seit 1970; `end` fehlt, solange der Lauf offen ist), `result`, bei gescheitertem Start `reason` (`UnattendedStartReason`), `output` (Ausgabe des gescheiterten Schritts, höchstens 64 000 Zeichen, das Ende; bei `worktree-failed` der Grund von Git, bei den übrigen Gründen vor dem Worktree der Grund selbst, bei `ticket-copy-failed` die fehlenden Dateien), `failure` (`FailureKind`), `launched` (`claude --bg` lief schon); `limit` (heute nur `time`: welche Grenze ihn stoppte, laufgrenzen/05; bleibt, wenn der Lauf danach *in Prüfung* wird); `clock` (Arbeitszeit für die Zeitgrenze: `worked` ms bis `at`, `working` sagt, ob die Uhr seither läuft; fehlt in alten Einträgen und bei Fehlstarts); `manual` bei „Erneut starten“ (Q36); `halt` (`phase` und `at`: Die Session ruht für eine Fastlane, wird beendet oder geweckt; fehlt sonst) und `takenOver` (der Nutzer hat die Session übernommen, Minimap hält sie nie an), beide aus workflows/89; `checkRedSeen` (wie viele Zeilen `**Check rot:**` das Ticket schon hatte, als der Wächter es zum ersten Mal sah; fehlt bei keiner, Q41).
- **Ergebnisse** (`result`, Wörter in `status.autopilotRun` der Kataloge): `running` *läuft* und `needs-you` *braucht dich* sind offen; endgültig sind `in-review` *in Prüfung*, `check-red` *Check rot*, `stuck` *hängengeblieben*, `limit-stopped` *an Grenze gestoppt*, `prepare-failed` *Vorbereitung gescheitert*, `start-failed` *Start gescheitert*. Ein endgültiger Lauf ändert sich nicht mehr, mit einer Ausnahme: Ein als *hängengeblieben*, *Check rot* oder *an Grenze gestoppt* beendeter Lauf wird *in Prüfung* (mit neuem Ende), wenn eine spätere Lesung das Ticket in einer Prüfspalte oder geschlossen sieht, der Lauf der letzte des Tickets ist und seine Session noch gelistet und nicht beendet ist (etwa nach einer Antwort in der freien Session).
- **Wer schreibt:** der Wächter. Bei jedem Start ein neuer Eintrag: gelungen *läuft*; gescheitert mit Ende gleich Start, `prepare-failed`, die Worktree-Gründe (`worktree-failed`, `worktree-unavailable`) und `ticket-copy-failed` (Ticket oder Spec ließ sich nicht in den Worktree legen) als *Vorbereitung gescheitert*, alle anderen als *Start gescheitert*; ohne offenes Fenster (`no-window`) kein Eintrag. Ein offener Lauf desselben Tickets endet dabei als *hängengeblieben*. Nach jeder Lesung für die offenen Läufe: Ticket in einer Prüfspalte oder geschlossen *in Prüfung* mit Ende (geschlossen zählt auch mit Prüfspalte: Zwischen zwei Lesungen kann das Ticket schon geprüft und geschlossen sein, und ohne offenes Fenster liest der Wächter nicht, Q10); sonst eine neue Zeile `**Check rot:**` unter „Comments“ *Check rot* mit Ende; sonst der Status der eigenen Session, *läuft* oder *braucht dich*; ist sie beendet oder fort, *hängengeblieben* mit Ende; ist sie frei, *hängengeblieben* mit Ende nur, wenn die Warteschlange das Ticket als hängengeblieben sieht (siehe „Dialog ‚Autopilot‘“), sonst bleibt der Lauf, wie er ist.
- ***Check rot*** (Q41): Bei rotem Check schreibt der Orchestrator nach den Vorlagen „Automatisch umsetzen“ und „Bug automatisch beheben“ (eingebaut in beiden Sprachen und `.minimap/templates/automatisch-umsetzen.md`) unter `## Comments` eine Zeile, die mit `**Check rot:**` beginnt, darunter die Ausgabe; die Zeile ist in beiden Sprachen dieselbe (`CHECK_RED_LINE` in `src/shared/autopilot/check-red.ts`). Gelesen wird die geltende Fassung des Tickets, die der Wächter ohnehin liest (`WorkflowSnapshot.tickets`, aus dem Worktree), kein zweites Lesen. *Check rot* wird ein offener Lauf, wenn das Ticket mehr solche Zeilen hat als beim ersten Blick des Wächters (`checkRedSeen`): Eine Zeile aus einem früheren Lauf im selben Worktree (Q24, „Erneut starten“) zählt nicht. Ohne die Zeile endet ein roter Check wie bisher als *hängengeblieben*. Unter „Hängengeblieben“ heißt ein Ticket ohne Fehlstart *Check rot*, wenn sein letzter Lauf so endete.
- ***An Grenze gestoppt*** (laufgrenzen/05): Arbeitet ein Lauf auf *läuft* länger als die Zeitgrenze (`timeLimit` in Minuten, ab Werk 120, 10 bis 1440, nicht abschaltbar; nur Arbeitszeit, `clock`), beendet der Wächter seine Session innerhalb der Lesung, schreibt `limit-stopped` mit Ende und in die Kopie des Tickets `**An Grenze gestoppt:** Zeit, <n> Minuten`. *Braucht dich*, freie Sessions und eine laufende Entscheidung stoppt er nicht, und ihre Uhr steht. Ohne offenes Fenster zählt die Spanne ganz, wenn die Session davor und danach arbeitet, und nur bis zu ihrer letzten Aktivität, wenn sie danach wartet. Ein alter Eintrag ohne `clock` zählt ab `start`, behält bei der ersten Lesung aber mindestens die halbe Grenze. Die Grenze gilt auch ausgeschaltet, solange ein Fenster offen ist. Vor jedem Stopp liest der Wächter neu und merkt ihn in `stopping` (`autopilot.json`); endet die App dazwischen, schließt die nächste Lesung ihn ab; Prüfspalte, offene Frage und *Check rot* gehen vor. Scheitert der Stopp, bleibt der Lauf offen und trägt in „In Arbeit“ den Grund (`stopFailures` in `autopilot.json`); von selbst versucht der Wächter es nicht noch einmal. Nach drei Grenzstopps in Folge hält er an (`limit-stops`). Das Ticket steht unter „Hängengeblieben“, auch in der Auslöserspalte, und startet nur mit „Erneut starten“; das setzt im selben Worktree mit den offenen Änderungen fort, nur ein auseinandergelaufener Branch verhindert es.
- **Zählprotokoll** (laufgrenzen/04): `autopilot-run-counts.json` daneben, mit denselben Schlüsseln, hält je Ordner und Woche nur Summen, höchstens 52 Wochen: `{ "2026-W52": { "runs": { "in-review": 3, "stuck": 1 }, "long": { "stuck": 1 } } }`. `runs` zählt beendete Läufe je Ergebnis, `long` die davon über 60 Minuten Arbeitszeit (`clock`; ohne sie von `start` bis `end`; laufgrenzen/03), auch je Ergebnis. Keine Tickets, Titel oder Session-IDs. Die Woche ist die ISO-Woche des Starts in UTC. Ein Lauf zählt, wenn er endet; wird er später *in Prüfung*, wechselt er das Wort und behält Woche und Dauer bis zum ersten Ende. Mit `limit` zählt er immer als `limit-stopped`. Fehlstarts zählen unter ihrem eigenen Wort, „Erneut starten“ wie jeder Start. Fehlt das Protokoll eines Ordners, beginnt es mit den beendeten Läufen des Verlaufs. Geschrieben nur von `runs-store.ts`, gelesen mit `readRunCounts` in `src/shared/autopilot/run-counts.ts`.
- **Oberfläche:** `autopilot.state` und `autopilot.changed` tragen die Läufe als `runs`, ohne `output`, `checkRedSeen`, `clock`, `halt` und `takenOver`.

## Aus dem Konzept

Übernommen:

- **Ein Weckvorgang ist begrenzt:** holen, Kontext aufbauen, arbeiten, Stand festhalten, zurückgeben. Wer nichts zu tun hat, ruft kein Modell auf („No inference runs solely to check the queue“): Der Wächter liest Dateien, nicht Claude.
- **Beanspruchen statt doppelt starten:** Ein abgeholtes Ticket ist sichtbar beansprucht, ein zweiter Wächter oder Neustart startet es nicht noch einmal. Im Konzept per Lease mit Ablauf; in Minimap über den Worktree des Tickets (Q12, Q24).
- **Gleichzeitigkeit:** Ab Werk eine Umsetzung zur Zeit, einstellbar (Q8).
- **Fragen statt raten:** Braucht der Orchestrator eine Entscheidung, hält er an und fragt (Konzept: `ask_owner`, Entscheidungskarte). In Minimap ist das der Status *braucht dich* der Session und, später, die `agent-inbox`.
- **Grenzen:** nach 3 gescheiterten Starts in Folge (Q14) und nach 3 Grenzstopps in Folge hält der Wächter an; je Lauf gilt die Zeitgrenze (Q28, `laufgrenzen/05`). Die Werte des Konzepts (10 Minuten, 12 Läufe je Tag) sind weggelassen.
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
- **Budgets** (G27): Q28 schloss Kostengrenzen aus, `laufgrenzen/05` bleibt dabei, `kosten` ebenso. Die Recherche sieht sie höchstens als Opt-in, und erst wenn `kosten` verlässlich misst.

## Features des Epics „Autopilot“

Diese Spec hält die Entscheidungen des ganzen Autopiloten (Q1–Q84); die anderen Features verweisen hierher.

- **Autopilot: Abholen und Starten** (dieser Ordner): Auswahl der Tickets, Start im Worktree, Wächter, Vorlagen für den Orchestrator, Worktree-Wahl und die Nacharbeiten nach dem Bau.
- [Autopilot: Dialog und Verlauf](../autopilot-dialog/spec.md): Knopf und Dialog „Autopilot“, Kennzeichnung „automatisch“, Verlauf der Läufe, Clickdummy.
- [Autopilot ohne Fenster](../autopilot-ohne-fenster/spec.md): der Wächter läuft weiter, wenn kein Fenster des Ordners offen ist.

Am 2026-12-20 zogen die Tickets 01, 06, 07, 08 und 15 nach `autopilot-dialog`, 09 nach `autopilot-ohne-fenster`; die alte Nummer steht in ihrer Zeile **Früher:**, die Zuordnung in [docs/agents/scratch-migration/autopilot.tsv](../../docs/agents/scratch-migration/autopilot.tsv).

**Verwandte Tickets in anderen Bereichen:** [agent-inbox/13](../agent-inbox/issues/13-orchestrator-fragen.md) (Fragen des Orchestrators), [workflows/24](../workflows/issues/24-autopilot-auf-gemeinsamen-ablauf-abbilden.md) (Autopilot auf gemeinsamen Ablauf), [gemini-integration/07](../gemini-integration/issues/07-agent-inbox-autopilot-gemini-turns.md) (Autopilot mit Gemini), [integrationsreview/03](../integrationsreview/issues/03-ticketfassung.md) und [integrationsreview/07](../integrationsreview/issues/07-warteschlange.md) (Befunde der Integrationsreview), [testarchitektur/24](../testarchitektur/issues/24-autopilot-journey-sieht-alten-stand.md) (E2E-Journey „Tickets ohne Klick starten“).

## Tickets

[issues/](issues/)
