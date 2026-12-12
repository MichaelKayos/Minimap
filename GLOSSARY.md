# Minimap

Minimap (working name: Session-App) is an open-source desktop app for macOS and Windows for viewing, starting, and working with local Claude Code sessions inside one project folder.

## Language

Die Oberfläche gibt es auf Deutsch und Englisch (`src/shared/i18n/`). `_English_` nennt das Wort, das die englische Oberfläche für einen Begriff nimmt.

**Umgebung**:
Ein einzelner Projektordner, den die App öffnet. Ein App-Fenster zeigt genau eine Umgebung.
Im sichtbaren Text der Oberfläche heißt sie überall **Ordner** (_English_: folder), denn so sieht der Nutzer sie. „Umgebung“ bleibt das Wort für Code, Doku und Tickets.
_Avoid_: Workspace, Projekt, Repo
_English_: Environment (im Code). _Not_: Workspace, Project

**Session**:
Eine lokale Claude-Code-Unterhaltung, die in einer Umgebung gestartet wurde, egal ob aus der App oder von außerhalb.
_Avoid_: Agent, Chat, Konversation
_English_: Session. _Not_: Chat, Conversation

**Gestartet aus**:
Eine Session, die eine andere mit `claude --bg` gestartet hat, ist deren *startende Session*. Minimap liest das aus ihrem Transkript (der Aufruf und die Antwort „backgrounded · <kurze ID>“) und merkt es sich; der Session-Baum hängt die gestartete eingerückt darunter. Hat nichts mit *Subagent* zu tun. Im Code `startedFrom`.
_Avoid_: Kind-Session, Eltern-Session (in der Oberfläche)
_English_: Started from

**Subagent**:
Ein Helfer, den eine Session für eine Teilaufgabe startet. Er gehört immer zu genau einer Session.
_Avoid_: Agent (allein), Task
_English_: Subagent. _Not_: Agent (alone), Task

**Fremde Session**:
Eine Session, die außerhalb der App gestartet wurde, etwa in einem anderen Terminal.
_Avoid_: externe Session
_English_: Outside session. _Not_: External session

**Status**:
Was eine Session gerade tut, aus deiner Sicht. Es gibt genau vier: *braucht dich* (sie kann ohne dich nicht weiter, etwa wegen einer Erlaubnis oder Frage), *frei* (sie ist fertig und wartet auf deine nächste Nachricht), *läuft* (sie arbeitet, du musst nichts tun) und *beendet*. Der Status ist unabhängig vom Ort.
_Avoid_: wartet auf dich, idle, busy
_English_: Status: *needs you*, *ready*, *running*, *ended*. _Not_: idle, busy, waiting

**Subagent-Status**:
Was ein Subagent gerade tut. Es gibt genau drei: *läuft*, *fertig* und *unbekannt* (die App kann es nicht feststellen). Ein Subagent braucht dich nie direkt; das tut nur seine Session. Die Wörter unterscheiden sich bewusst vom Status einer Session.
_Avoid_: frei, beendet, braucht dich (für Subagents)
_English_: Subagent status: *running*, *done*, *unknown*

**Ort**:
Wo eine Session gerade läuft: in der App, im fremden Terminal, im Hintergrund oder nirgends (beendet). Der Ort ist unabhängig vom Status.
_Avoid_: Modus, Quelle
_English_: Location: *App*, *Terminal*, *Background*, *nowhere*

**Shell**:
Ein Terminal ohne Claude: eine Kachel im Raster, in der nur die Shell des Systems läuft (unter Windows `pwsh`, sonst `powershell`; unter macOS und Linux die Login-Shell aus `$SHELL`), gestartet mit „Neues Terminal“. Sie lebt nur so lange wie ihr Fenster (siehe **Fenster-Bereich**), übersteht aber sein Neuladen, und hat statt des Status einen Zustand als Wort: *offen*; *beendet (Code n)* oder *beendet (Signal n)*, wenn sie selbst endete; ohne Code *von Minimap beendet*, *Verbindung verloren* und *Start gescheitert*. Ob in ihr gerade ein Programm läuft, steuert nur die Rückfragen beim Schließen und Beenden und wird nicht angezeigt. Sie ist keine Session: Sie zählt in keinem Status-Zähler, Filter, keiner Benachrichtigung und keinen Kosten, und im Reiter „Sessions“ steht sie in der eigenen Gruppe „Terminals“. Plan in `.scratch/terminal/specs/shell.md`.
_Avoid_: Terminal (allein; das ist auch die Ansicht einer Session), Konsole, Shell-Session
_English_: Shell; die Oberfläche sagt *terminal* („New terminal“, Gruppe „Terminals“), Zustände *open*, *exited (code n)*, *exited (signal n)*, *ended by Minimap*, *connection lost*, *failed to start*

**Herkunft** (_English_: Origin):
Aus welcher Oberfläche eine Session gestartet wurde: *App* (Claude Desktop), *VS Code* oder *CLI*. Sie steht im Transkript (`entrypoint`) und ist darum auch bei beendeten Sessions bekannt. Die Herkunft ist unabhängig von Ort und Status. Bei Hintergrund-Sessions kommt der Ort als Zusatz dazu („CLI · Hintergrund“). Die Oberfläche nennt die Herkunft; Anhängen, Umbenennen und Übernehmen hängen weiter vom Ort ab.
_Avoid_: Quelle, Client

**Worktree**:
Eine isolierte Arbeitskopie eines Ordners, in der eine oder mehrere Sessions arbeiten, ohne den Hauptordner zu berühren. Er hat einen *Besitzer* (das Ticket oder Feature, an dem er angelegt wurde, oder keinen) und eine *Umsetzung*: *Git* (`git worktree`, ab Werk neben dem Ordner unter `<Ordnername>.worktrees/<name>`) oder später *Kopie* (ohne Git). Der Besitzer steht im Branch-Namen (`minimap/<feature>/<nn-slug>`, `minimap/<feature>/feature`, `minimap/session-<kurz>`). Sein Zustand ist immer ein Wort: *sauber*, *offene Änderungen*, *n Commits voraus*, *zusammengeführt*, *fehlt*. Minimap merged nie selbst; *Aufräumen* entfernt Worktree und Branch, nur wenn er zusammengeführt und sauber ist. Plan in `.scratch/worktree-management/spec.md`, Entscheidung zu `git` in [ADR 0016](docs/adr/0016-git-nur-fuer-worktrees.md).
_Avoid_: Arbeitsbereich, Workspace, Sandbox, Kopie (allein; das ist eine Umsetzung)
_English_: Worktree

**Hauptordner**:
Der Ordner, den das Fenster zeigt, im Unterschied zu seinen Worktrees. Bei Git der Haupt-Checkout.
_Avoid_: Main-Checkout (in der Oberfläche), Original
_English_: Main folder

**Basis** (eines Worktrees):
Der Branch, von dem ein Worktree abzweigt und in den seine Arbeit zurückgeht; ab Werk der im Hauptordner ausgecheckte. Minimap merkt sich die Basis; an ihr misst sie *n Commits voraus* und *zusammengeführt*.
_Avoid_: Ziel-Branch, Upstream
_English_: Base

**Vorbereitung** (eines Worktrees):
Was Minimap in einem neuen Worktree tut, bevor `claude` startet: ignorierte Dateien aus `.worktreeinclude` kopieren und die Befehle aus `.minimap/worktree.json` ausführen, ohne sie die Installation passend zur Lockdatei. Scheitert sie, steht der Worktree trotzdem.
_Avoid_: Setup (in der Oberfläche), Installation (allein)
_English_: Preparation

**Aufräumen** (eines Worktrees):
Worktree und Branch entfernen, nur wenn er zusammengeführt und sauber ist und keine Session oder Shell in ihm läuft. Ignorierte Dateien darin nennt Minimap vorher in einer Rückfrage; einen fremd gesperrten Worktree räumt sie nicht auf. Minimap merged nie selbst.
_Avoid_: Löschen, Entfernen (allein)
_English_: Clean up

**Worktree entfernen**:
Nur den Ordner eines Worktrees entfernen, der Branch bleibt; bei *sauber* und *n Commits voraus*, wenn nichts offen ist und keine Session in ihm läuft. Für Worktrees, die nie *zusammengeführt* werden. Steckt der Inhalt eines Branches mit Commits voraus schon in der Basis (Squash-Merge), heißt sein Zustand *zusammengeführt (Squash)*, und *Aufräumen* löscht dann auch den Branch.
_Avoid_: Aufräumen (das löscht auch den Branch), Löschen
_English_: Remove worktree

**Übernehmen**:
Eine noch laufende fremde Session in die App holen. Es bleibt dieselbe Session, sie wird nicht neu gestartet.
_Avoid_: Fortsetzen, Attach, Mitschreiben
_English_: Take over. _Not_: Resume, Attach

**Fortsetzen**:
Eine beendete Session weiterführen.
_Avoid_: Übernehmen, Resume
_English_: Resume. _Not_: Take over, Continue

**Beenden**:
Eine laufende Session aufhören lassen. Ihre Unterhaltung bleibt erhalten und kann fortgesetzt werden.
_Avoid_: Stoppen, Kill, Schließen
_English_: End. _Not_: Stop, Kill, Close

**Aufbau**:
Was zwischen dem Klick auf „Neue Session“ (oder dem Öffnen einer Session) und dem ersten ruhigen Bild ihres Terminals geschieht. Die Oberfläche zeigt ihn als Liste von Schritten im Rahmen der Session, an der Stelle, wo danach das Terminal steht. Im Code `Build` (`src/renderer/src/sessions/start-steps.ts`).
_Avoid_: Ladebildschirm, Start-Seite
_English_: Starting the session (Beschriftung der Liste)

**Schritt**:
Ein Teil des Aufbaus mit einem Zustand: offen, läuft, erledigt, gescheitert. Die Schritte heißen „Startordner wird geprüft“, „Session wird gestartet“, „Session wird gesucht“, „Terminal wird verbunden“ und „Claude Code wird geladen“; eine vorhandene Session zeigt nur die letzten beiden. Läuft ein Schritt länger als 1 s, steht seine Dauer dabei. Im Code `Step`.
_Avoid_: Phase (die heißt im Hauptprozess `StartPhase` und ist nur ein Teil davon)

**Canvas**:
Eine Datei `.canvas` (JSON Canvas, auch von Obsidian mit Advanced Canvas geschrieben) und ihre Ansicht: Knoten und Kanten auf einer Fläche, die sich verschieben und zoomen lässt. Im Code `src/shared/canvas/`.
_Avoid_: Whiteboard, Board
_English_: Canvas

**Zusammenführen**:
Was geschieht, wenn sich eine Canvas von außen ändert, während eigene Änderungen noch nicht geschrieben sind. Verglichen wird pro Knoten und Kante an der `id`: Eine Änderung nur auf einer Seite gilt; ändern beide Seiten verschiedene Felder, bleiben beide; dasselbe Feld ändert die Gegenseite (Claude), dann gewinnt die Änderung von außen, mit Hinweis und Rückgängig; gelöscht gegen geändert: die Änderung gewinnt. Regeln in der [Spec](docs/superpowers/specs/2026-12-04-canvas-design.md), Abschnitt „Zusammenführen pro `id`“.
_Avoid_: Abgleichen, Überschreiben
_English_: Merge

**Feature**:
Ein Ordner im Basisordner des Workflows (Standard `.scratch/`) mit `spec.md`, `map.md` oder `issues/`. Sein Name kommt aus dem Titel der `spec.md`, sonst aus dem Ordnernamen. Im Code `Feature` (`src/shared/workflow/`).
In diesem Repo ist jedes Feature ein **Bereich** (_English_: area): ein Ordner je Teil des Produkts, etwa `sessions` oder `workflow-board`. Ein Plan für eine größere Arbeit ist kein eigenes Feature, sondern liegt im Bereich unter `specs/`; neue Tickets kommen in den Bereich, den sie ändern. Welche Bereiche es gibt, sagen die Ordner unter `.scratch/` selbst.
_Avoid_: Vorhaben, Projekt; „Epic“ für ein einzelnes Feature (siehe *Epic*); „Bereich“ für etwas anderes als einen solchen Ordner (siehe *Fenster-Bereich*)
_English_: Feature; in diesem Repo area

**Epic**:
Eine Gruppe thematisch zusammengehöriger Features, nur als Ansicht, ohne eigenen Ordner. Ein Feature gehört zu einem Epic durch die Zeile `epic: "<id>"` in der Frontmatter seiner `spec.md`, und nur dort; Titel, Beschreibung und Reihenfolge der Epics stehen unter `epics` in der Workflow-Konfiguration (`.minimap/workflow.json` oder lokal). Die ID entsteht beim Anlegen aus dem Titel und bleibt danach fest. Ein Feature liegt in höchstens einem Epic oder in keinem; Tickets hängen nie direkt an einem Epic, und Epics enthalten keine Epics. Ein Epic, das nur in `epic:` vorkommt, ist *nicht eingetragen*.
In diesem Repo fasst ein Epic Bereiche zusammen; ein Epic ist selbst kein Bereich.
_Avoid_: Gruppe, Themenfeld, Vorhaben, Projekt; Epic als Ordner unter `.scratch/`
_English_: Epic

**Feature Backlog**:
Die Seite mit allen Features und Epics eines Ordners, erreichbar über den gleichnamigen Reiter der Seitenleiste. Sie zeigt die Abschnitte **Epics** (je Epic eine Karte mit Stand und den Features, die dich brauchen oder laufen) und **Weitere Features** (Features ohne Epic), beide einklappbar; ein Klick auf ein Feature öffnet sein *Workflow-Board*. Früher hieß die Seite „Features“.
_Avoid_: Features (als Name der Seite), Übersicht (im sichtbaren Text), Backlog (allein)
_English_: Feature Backlog

**Ticket**:
Eine Datei `issues/NN-slug.md` in einem Feature, im Format des lokalen Trackers (`docs/agents/issue-tracker.md`). Ihr Pfad relativ zur Umgebung identifiziert sie; der *Triage-Status* steht in `Status:`, die Spalte des Boards optional als `stage` im Frontmatter.
_Avoid_: Issue (in der Oberfläche), Karte (das ist nur seine Darstellung im Board), Aufgabe
_English_: Ticket

**Session-Baum**:
Der Reiter **Sessions** der Seitenleiste: die Sessions des Ordners unter Feature und Ticket, gestartete unter ihrer startenden Session, beendete je Ebene zu „n beendet“ zusammengefasst. Sessions am Feature selbst (`sessions:` in seiner `spec.md`) stehen direkt unter seiner Überschrift vor den Tickets; hängt eine Session an Ticket und Feature, steht sie beim Ticket. Jede oberste Session lässt sich auf eine Feature- oder Ticket-Zeile ziehen und hängt danach nur noch dort; auf „Ohne Ticket“ gezogen ist sie gelöst. Dasselbe über „Verknüpfen …“ bzw. „Verknüpfung ändern …“ im Kontextmenü und neben dem Chip an Kachel und Kopf; eine neue Session schon beim Start über „Verknüpfen mit“ im Dialog „Neue Session“. Daneben der Reiter **Explorer**.
_Avoid_: Session-Liste, Sidebar (in der Oberfläche heißt sie „Seitenleiste“)
_English_: Session tree

**Workflow-Board**:
Die Ansicht eines Features mit seinen Tickets in Spalten, erreichbar über das *Feature Backlog* neben dem Session-Raster. Die Spalten haben stabile IDs und sind je Umgebung einstellbar. Hat nichts mit einer Canvas zu tun.
_Avoid_: Board (allein, wegen Canvas), Kanban
_English_: Board (in der Oberfläche, wo der Zusammenhang klar ist)

**Spalte**:
Eine Spalte des Workflow-Boards: stabile `id`, Titel und Farbe, eingestellt in `.minimap/workflow.json` oder lokal. Die `id` ändert sich nicht, wenn der Titel sich ändert; sie steht als `stage` im Frontmatter eines Tickets, wenn seine Spalte von der seines Status abweicht. Jeder Status gehört über `mapping` zu einer Spalte, `resolved` zur geschlossenen. Startet eine Session an einem Ticket, rückt es in die Zielspalte (`sessionTarget`, oder `target` der Vorlage). Die Spalten rechts davon, vor der geschlossenen, sind **Prüfspalten** (in der Vorgabe „Nachprüfen“, `verify`): Dorthin schiebt die umsetzende Session ein fertiges Ticket, statt es zu schließen, und eine Review-Session oder der Nutzer schließt es. Ohne Prüfspalte schließt die umsetzende Session selbst. Im Code `WorkflowColumn` (`src/shared/workflow/model.ts`).
_Avoid_: Lane, Stage, Phase (im Text; `stage` ist nur das Feld)
_English_: column; Prüfspalte: review column

**Vorlage** (Session-Vorlage):
Die erste Nachricht für eine Session, die vom Workflow-Board aus startet, mit Name, Beschreibung, den *Einstiegen*, an denen sie angeboten wird (Ticket, Bug-Ticket, Neues Ticket, Neuer Bug, Neues Feature, Neue Session im Feature), der Standard-Markierung je Einstieg und der Zielspalte. Eine Datei `<id>.md` in `.minimap/templates/` (*Repo*, für alle im Team) oder in `templates/` im Benutzerdatenordner (*Lokal*, nur auf diesem Rechner); bei gleicher ID gilt die lokale. Dazu kommt ein eingebauter Satz (*Vorgabe*). Format in `docs/agents/issue-tracker.md`, im Code `SessionTemplate` (`src/shared/workflow/templates.ts`).
_Avoid_: Prompt (das ist nur ihr Text), Preset, Muster
_English_: Template (in der Oberfläche), Session template

**Autopilot**:
Setzt die freigegebenen Tickets eines Ordners selbständig um: Der *Wächter* holt sie aus der *Auslöserspalte*, Minimap legt je Ticket einen Worktree an und startet darin einen *Orchestrator*; der Lauf endet in der Prüfspalte, ohne Merge. Eingeschaltet je Ordner, eingestellt lokal je Rechner im Dialog „Autopilot“ im Kopf von „Alle Sessions“. Plan in `.scratch/always-on-agents/spec.md`.
_Avoid_: Always on (in der Oberfläche), Dauerbetrieb, Automatik
_English_: Autopilot

**Wächter**:
Der Teil des *Autopilots* im Hauptprozess, der Tickets, Worktrees und Sessions eines Ordners beobachtet und abholbare Tickets startet, ohne ein Modell aufzurufen. Einer je Ordner; er lebt, solange ein Fenster des Ordners offen ist. Nur in Code und Doku, nicht in der Oberfläche.
_Avoid_: Watcher, Daemon, Scheduler
_English_: Watcher (Code)

**Orchestrator**:
Die Session, die der *Wächter* an einem Ticket startet und die es mit Subagents im Worktree bis in die Prüfspalte umsetzt. Eine normale Session mit der Vorlage des Einstiegs `auto-ticket` oder `auto-bug-ticket`; in der Oberfläche trägt sie den Zusatz „automatisch“ an der Herkunft. Nur in Code und Doku.
_Avoid_: Agent (allein), Worker
_English_: Orchestrator (Code)

**Auslöserspalte**:
Die Spalte, aus der der *Autopilot* Tickets abholt, ab Werk „Bereit“ (`ready`); nie die Zielspalte und keine Spalte der Triage. Beim Abholen rückt das Ticket in die Zielspalte; mit Worktree und außerhalb der Auslöserspalte gilt es als beansprucht.
_Avoid_: Trigger-Spalte, Eingangsspalte
_English_: Trigger column

**Hängengeblieben**:
Ein Ticket mit Worktree des *Autopilots*, an dem keine Session lebt und das weder in der Auslöserspalte noch in einer Prüfspalte steht, etwa nach einem Absturz oder einem gescheiterten Start. Der Wächter startet es nie von selbst neu; der Dialog „Autopilot“ bietet „Erneut starten“.
_Avoid_: verwaist, kaputt
_English_: Stuck

**Agent** (Agent Inbox):
Eine benannte Rolle, an die man in der Inbox schreibt: ein Profil `.minimap/agents/<id>.md` mit stabiler ID, Beschreibung, Rollenprompt, Provider, erlaubten Empfängern (`allowed_targets`) und Rechten (`capability_profile`). Je Agent und *Chat* gehört genau eine kurzlebige Claude-Session dazu, die nur die Inbox fortsetzt und die in Raster und Session-Baum nicht erscheint. Ein Agent ist keine Session und kein Subagent. Plan in `.scratch/agent-inbox/spec.md`. Im Code `AgentProfile`.
_Avoid_: Bot, Assistent; Agent als Wort für eine Session
_English_: Agent

**Chat** (Agent Inbox):
Ein dauerhaftes Gespräch in der Inbox zwischen dem Nutzer und *Agenten*: ein Ordner `.minimap/chats/<uuid>/` mit `thread.md` und einer Datei je *Nachricht*. Ein Chat ist keine Session. Im Code `Thread`.
_Avoid_: Thread (in der Oberfläche), Konversation, Unterhaltung
_English_: Chat

**Nachricht** (Agent Inbox):
Eine unveränderliche Markdown-Datei mit Frontmatter in einem *Chat*, mit Absender, ausdrücklichen Empfängern und Art (Frage, Entscheidung, Auftrag, Übergabe, Antwort, Status). Eine Korrektur ist eine neue Nachricht. Nicht zu verwechseln mit der ersten Nachricht einer Session (*Vorlage*).
_English_: Message

**Zustellung** (Agent Inbox):
Eine *Nachricht* an genau einen Empfänger, mit eigenem Zustand: *wartet*, *wartet auf Freigabe*, *in Arbeit*, *erledigt*, *gescheitert*, *unklar*, *angehalten* oder *abgebrochen*. Die Wörter unterscheiden sich bewusst vom Status einer Session. Gelesen oder ungelesen ist davon unabhängig. *Unklar* wird nie still wiederholt, nur über „Erneut ausführen“.
_Avoid_: läuft, frei, fertig (für Zustellungen); Lesebestätigung
_English_: Delivery: *queued*, *awaiting approval*, *in progress*, *done*, *failed*, *unclear*, *halted*, *canceled*

**Zusteller**:
Der Teil der Inbox im Hauptprozess, der neue *Nachrichten* erkennt, *Zustellungen* im Journal anlegt und je Zustellung einen kurzen Turn (`claude -p --resume`) für den *Agenten* startet. Einer je Umgebung; er lebt, solange ein Fenster der Umgebung offen ist. Anders als der *Wächter* ruft er selbst ein Modell auf. Nur in Code und Doku.
_Avoid_: Worker, Scheduler, Wächter
_English_: Dispatcher (Code)

**Einrichtung**:
Was „Projekt einrichten …“ in einer Umgebung anlegt, damit Agenten darin arbeiten können: die Agenten-Datei (`AGENTS.md` mit Inhalt und `CLAUDE.md` mit nur `@AGENTS.md`, oder ein gekennzeichneter Minimap-Abschnitt in einer vorhandenen, die noch nicht auf `docs/agents/` verweist), `GLOSSARY.md`, die Anleitungen unter `docs/agents/`, `docs/adr/README.md`, den Ticket-Ordner mit dem Feature „Erste Schritte“ (nur, wenn er noch keines hat), `.minimap/workflow.json` und die Startvorlagen. Die Inhalte sind eine allgemeine Abschrift der Anleitungen von Minimap selbst (`src/shared/setup/content/`). Beim ersten Öffnen eines nicht eingerichteten Ordners geht der Dialog einmal von selbst auf. Nur nach Bestätigung im Dialog, und nur was fehlt: Vorhandenes bleibt unverändert. Die Inhalte kommen aus eingebauten Vorlagen in der Sprache, die der Dialog wählt (vorbelegt mit der der App); eine gleichnamige Datei in `setup-templates/` im Benutzerdatenordner ersetzt eine eingebaute. Im Code `src/main/setup/`.
_Avoid_: Initialisierung, Onboarding, Scaffolding
_English_: Setup (in der Oberfläche „Set Up Project …“)

**Einrichtungs-Session**:
Die Claude-Session, die nach der Einrichtung auf Wunsch startet (Haken „Danach eine Einrichtungs-Session starten“, vorbelegt). Ihre erste Nachricht kommt aus der Vorlage `init-session`: Sie liest, was die Einrichtung angelegt hat, befragt den Nutzer zum Projekt und prüft, ob alles zur App und ihrem Workflow passt.
_Avoid_: Init-Session, Onboarding-Session
_English_: setup session

**setup.json**:
Die Datei `.minimap/setup.json`, die die Einrichtung zuletzt schreibt. Gibt es sie, gilt die Umgebung als eingerichtet, und der Hinweis „Projekt einrichten …“ erscheint nicht. Sie hält je betrachteter Datei Vorlage, Vorlagen-Fassung, Herkunft, Modus (`file`, `section`, `skipped`) und das Kennzeichen des Geschriebenen, für eine spätere Aktualisierung. Format in `docs/agents/issue-tracker.md`.
_Avoid_: Setup-Datei, Marker

**Feld** (_English_: Pane):
Ein Teil des Workspace mit einer Session (Terminal oder Leseansicht), einer Datei oder leer. Genau ein Feld ist aktiv und bekommt die Tastatur. Jede Session und jede Datei steht in höchstens einem Feld. Mindestens 240 × 160 px; ihre Zahl ist nicht begrenzt, reicht der Platz nicht, rollt der Hauptbereich. Plan in `.scratch/app-rahmen/specs/felder.md`. Nicht zu verwechseln mit den Eingabefeldern eines Dialogs (Spezifikation Session-App, 7.3).
_Avoid_: Hälfte (das frühere Modell mit höchstens zwei), Kachel (die steht im Raster), View, Pane im Deutschen

**Workspace** (_English_: Workspace):
Die Ansicht im Hauptbereich, in der der Nutzer in einem oder mehreren Feldern mit Sessions und Dateien arbeitet. „Workspace“ über „Alle Sessions“ zeigt die Zahl der Felder und öffnet die aktuelle Anordnung. Aus der Session-Übersicht führt „Workspace öffnen“ zurück in den Workspace, sobald eine Anordnung gemerkt ist.

**Detailansicht** (_English_: Item detail):
Zeigt eine Session oder ein Terminal aus der Session-Übersicht oder der Seitenleiste oder eine Datei aus dem Explorer im ganzen Hauptbereich. Die Anordnung des Workspace bleibt dabei erhalten.

**Anordnung** (_English_: Layout):
Die Aufteilung der Felder im Workspace und die Auswahl des aktiven Felds. Mit einem Feld erscheint der Workspace im Vollbild. Minimap merkt sich die Anordnung je Umgebung in `layouts.json` im Benutzerdatenordner. Keine Tabs.
_Avoid_: Split, geteilte Ansicht, Layout im Deutschen

**Titelzeile**:
Die oberste Zeile jedes Fensters (40 px), die Minimap selbst zeichnet, statt Titelleiste und Menüleiste des Systems: Menü (☰, nicht unter macOS), Knopf der Seitenleiste, Zurück und Vor, Umschalter des Ordners, „Projekt einrichten …“, Datei suchen und die Fensterknöpfe des Systems (`titleBarOverlay`; unter macOS die Ampel). Freie Stellen sind Ziehfläche. Entscheidung in ADR 0012, im Code `TitleBar.vue`.
_Avoid_: Kopfzeile (so hieß die frühere Leiste der Umgebung), Header, Titelleiste (die des Systems)
_English_: title bar

**Studio** (_English_: Studio):
Eine eigene Ansicht im Hauptbereich einer Umgebung mit Tableiste, in der Prototypen in einem eingebetteten Browser laufen; dort markiert der Nutzer Stellen, schreibt Rückmeldungen und übergibt sie als Auftrag an die Session des Prototyps, die in der rechten Seitenleiste steht. Plan in `.scratch/design-studio/spec.md`.
_Avoid_: Design Studio (in der Oberfläche), Browser (allein), Workspace

**Prototyp** (_English_: Prototype):
Etwas, das im Studio geöffnet wird: Name, Quelle (eine HTML-Datei im Projekt oder eine lokale Dev-URL) und genau eine zugehörige Session. Abgelegt in `.minimap/studio/prototypes/`. Ein Clickdummy unter `.scratch/<bereich>/prototype/` wird beim ersten Öffnen zum Prototyp.
_Avoid_: Design, Variante, Preview

**Rückmeldung** (_English_: Note):
Ein Kommentar zu 1–8 markierten Elementen oder einem Bereich einer Seite im Studio, mit Route, Viewport und Revision. Ihr Review-Status (*offen*, *zur Prüfung*, *erledigt*) gehört dem Nutzer. Eine Datei je Rückmeldung unter `.minimap/studio/notes/`.
_Avoid_: Annotation, Feedback, Kommentar (allein), Marker

**Auftrag** (im Studio, _English_: Request):
Ausgewählte Rückmeldungen mit einer Anweisung, eingefroren in `.minimap/studio/handoffs/<id>.md` und der Session des Prototyps zugestellt, indem Minimap einen kurzen Verweis in ihr Terminal tippt. Der Agent schreibt sein Ergebnis unter `## Ergebnis` in dieselbe Datei. Nicht zu verwechseln mit der Nachrichtenart *Auftrag* der Inbox.
_Avoid_: Handoff, Paket, Batch

**Beleg** (_English_: Evidence):
Eine Aufnahme oder ein geprüftes Ergebnis zu einer Rückmeldung oder einem Auftrag, mit Herkunft, Zeit und Viewport. Belege liegen lokal in den App-Daten, nicht im Projekt. Was der Agent nur behauptet, ist eine *Agentennotiz*, kein Beleg.
_Avoid_: Evidenz, Screenshot (allein), Nachweis

**Prüftab** (_English_: Check tab):
Ein eigener Browser-Tab im Studio mit frischem Speicher, den die Session eines Prototyps nach einer *Freigabe* des Nutzers bedienen darf, um ihren Prototyp zu prüfen.
_Avoid_: Agenten-Tab, geteilter Tab

**Freigabe** (im Studio, _English_: Grant):
Die zeitlich begrenzte, widerrufbare Erlaubnis des Nutzers, dass eine Session einen Prüftab beobachtet („Nur beobachten“) oder bedient („Lesen und testen“). Wird nie gespeichert; ein neuer Umfang braucht eine neue Freigabe.
_Avoid_: Berechtigung, Zugriff, Permission

## Für Entwickler

**Das Bild steht**:
Die Regel, ab wann das Terminal statt der Schritte gezeigt wird: nach der ersten echten Ausgabe von `claude` 150 ms lang nichts Neues, oder 50 ms nach dem Ende einer synchronisierten Ausgabe (`ESC[?2026l`), spätestens 2 s nach der ersten Ausgabe. Platzhalter wie „Attaching…“, „Session is starting“ und „Starting background service…“ zählen nicht als Ausgabe; kommt 20 s lang nichts anderes, wird gezeigt, was da ist. Im Code `src/shared/screen-settle.ts`, in der Aufzeichnung `terminal:settled`.
_Avoid_: erstes Bild (zählt schon die Platzhalter), fertig geladen

**PTY-Helfer**:
Unter Windows der eine Hilfsprozess, in dem alle Terminals der App laufen (`utilityProcess` „Minimap ConPTY“, `src/main/adapters/node-pty/win32/`). Er startet mit der App, bündelt die Ausgabe und beantwortet die DA1-Abfrage des ConPTY. Endet er unerwartet, verlieren alle Terminals ihre Verbindung, und die App verbindet sie einmal von selbst neu. Unter macOS gibt es ihn nicht. Siehe ADR 0008.
_Avoid_: ConPTY (das ist die Schicht von Windows darunter), Worker, Pty-Host

**Port**:
Eine Schnittstelle im Hauptprozess, die sagt, was die App von etwas außerhalb braucht, ohne zu sagen, wie es geht: `HostPlatform`, `ClaudeCli`, `ClaudeData`, `Logger` unter `src/main/ports/`. Der übrige Hauptprozess soll nur die Ports kennen, nicht die Adapter dahinter.
_Avoid_: Interface (allein), Service

**Adapter**:
Die Umsetzung eines Ports für ein echtes Gegenüber: `adapters/platform/` (`darwin.ts`, `win32.ts`), `adapters/claude-cli/`, `adapters/claude-data/`. Nur Adapter lesen die Dateien von Claude Code und rufen `claude` auf. Die E2E ersetzt sie in der ersten Stufe durch Teile aus `tests/fakes/`.
_Avoid_: Treiber, Wrapper

**Naht**:
Die Stelle, an der ein Port vom Adapter getrennt ist, damit im Test ein Ersatzteil stehen kann. Nähte gibt es nur an echten Grenzen (Tabelle in `docs/review/spec.md`, Abschnitt 2.3); die Entscheidung steht in [ADR 0015](docs/adr/0015-hauptprozess-als-duenne-schicht.md).
_Avoid_: Schnittstelle (allein), Schicht

**Zusammenbau**:
Die eine Stelle, an der aus Adaptern und Funktionen der Hauptprozess entsteht: `compose()` in `src/main/app/compose.ts`. `src/main/index.ts` gibt die echten Teile (`app/host-parts.ts`), der E2E-Einstieg Ersatzteile. ESLint erlaubt `process.platform` nur unter `src/main/app/`.
_Avoid_: Bootstrap, Container, Composition Root (im deutschen Text)

**Fenster-Bereich**:
Alles, was eine geladene Seite eines Fensters im Hauptprozess belegt: Terminals, Datei-Wächter, Vorschau, die Dateiliste der Suche, Reservierungen beim Starten und Fortsetzen. Schließt das Fenster, lädt es neu oder stürzt die Seite ab, endet der Bereich und mit ihm alles darin; nur die Shells überstehen das Neuladen und gehören dann dem neuen Bereich. Im Code `WindowScope`.
_Avoid_: Fenster-Kontext, Session (die ist etwas anderes)

**Kurze ID**:
Die ID, unter der Claude Code eine Session im Hintergrund für `claude attach`, `stop` und `rm` führt, etwa `0b2bcfa8`. Die volle ID (`SessionId`) nennen Transkripte und `claude agents`; die kurze nur Sessions im Hintergrund. Im Code `AttachId`, geprüft nur im Adapter `adapters/claude-cli/`.
_Avoid_: Attach-ID, Job-ID

**Ticket (der Vorschau)**:
Ein zufälliger, nicht erratbarer Wert (32 Bytes als Hex), den der Hauptprozess für ein *Feld* eines Fensters und die HTML-Datei darin ausstellt. Die Adresse des Rahmens der HTML-Vorschau (`minimap-preview://<Ticket>/?v=<Version>`) nennt nur das Ticket, keinen Pfad; wer es nicht kennt, bekommt nichts. Laden lässt sich nur die zuletzt ausgegebene Version. Es gilt, solange dieses Feld diese Datei zeigt, und endet mit dem Wechsel der Datei, mit dem Feld und mit dem Fenster-Bereich. Im Code `PreviewTicket` (`shared/preview-frame.ts`), ausgestellt in `preview-tickets.ts`. Nicht zu verwechseln mit einem Ticket des Workflow-Boards, der Markdown-Datei unter `.scratch/<Bereich>/issues/`. Siehe ADR 0018.
_Avoid_: Token, Schlüssel
