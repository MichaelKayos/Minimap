# Minimap

Minimap (working name: Session-App) is an open-source desktop app for macOS and Windows for viewing, starting, and working with local agent sessions of several providers (Claude Code, Codex, Gemini, Ollama) inside one project folder.

## Language

Die Oberfläche gibt es auf Deutsch und Englisch (`src/shared/i18n/`). `_English_` nennt das Wort, das die englische Oberfläche für einen Begriff nimmt.

**Umgebung**:
Ein einzelner Projektordner, den die App öffnet. Ein App-Fenster zeigt genau eine Umgebung.
Im sichtbaren Text der Oberfläche heißt sie überall **Ordner** (_English_: folder), denn so sieht der Nutzer sie. „Umgebung“ bleibt das Wort für Code, Doku und Tickets. Einzige Ausnahme ist der Reiter **Umgebung** (_English_: Environment) in der *Begleitfläche* einer Session: Er zeigt mehr als den Ordner, nämlich wo die Session arbeitet (Ordner, Branch, Repository, Worktrees, Anweisungen, Gedächtnis) und welche Dateien sie geändert hat.
_Avoid_: Workspace, Projekt (das ist, was im Ordner liegt, siehe *Projekt*), Repo
_English_: Environment (im Code). _Not_: Workspace, Project

**Begleitfläche** (_English_: companion area):
Die Fläche neben dem Chat einer Agenten-Session, mit den Reitern Vorschau, Änderungen, Team, Umgebung und, wenn es einen Plan gibt, Plan. Die Wahl des Reiters merkt sich Minimap je Session. Unter 820 px Breite liegt sie über dem Chat. Im Code `Companion` (`src/renderer/src/composables/use-native-desk.ts`).
_Avoid_: Seitenleiste (das ist die linke Leiste des Fensters), Panel

**Delivery System** (_English_: delivery system):
Regeln, Skills, Rollen und Vorlagen, mit denen Menschen und Agenten eine Idee bis zur abgenommenen Lieferung bringen, als Dateien im Projekt und mit einer gemeinsamen Version. Inhalt und Version stehen in `.minimap/delivery-system.md`. Der *Wertstrom* ist der Weg darin.
_Avoid_: Prozess, Framework

**Wertstrom** (_English_: value stream):
Der Weg eines Gegenstands (Plan oder Ticket) von der Idee bis zur bewerteten Wirkung beim Nutzer, in Phasen mit Gates. Die Reihenfolge ist eine Empfehlung, Rückwege gehören dazu. Als Workflows und Skills in `docs/wertstrom.md`.
_Avoid_: Prozess, Pipeline

**Gate**:
Eine Entscheidung im *Wertstrom* (G1 bis G11), die ein Mensch auf Belege und eine unabhängige Prüfung stützt. Sie steht mit Datum, Urteil und Grund unter `## Gates` des Plans. Ein übersprungenes Gate braucht einen Grund.
_Avoid_: Meilenstein, Freigabe (die ist nur ein mögliches Ergebnis)

**Projekt** (_English_: project):
Alles, was in einer Umgebung zusammengehört, um ein Produkt mit Agenten zu entwickeln: die nötige Dokumentation (Produkt, Glossar, Entscheidungen, Specs, Tickets unter `.scratch/`) und die Werkzeuge (Skills, Workflows, Agenten, MCP-Einträge, Skripte). Sein Zweck: alle Tätigkeiten sammeln und ordnen, die es braucht, um ein Produkt zu erforschen, zu entwickeln und auszuliefern. Ein Projekt lebt in einem Ordner, der Umgebung; seine Worktrees sind weitere Arbeitskopien desselben Projekts ([ADR 0027](docs/adr/0027-arbeitsstand-und-projekt.md)). Die Umgebung ist der Ort, das Projekt ihr Inhalt und sein Zweck. Seine Umgebung beschreibt und konfiguriert es in *ENVIRONMENT.md*.
_Avoid_: Projekt für den Ordner allein (das ist die *Umgebung*), für einen Bereich oder ein Epic
_English_: Project. _Not_: Workspace, Repo

**ENVIRONMENT.md**:
Die Datei im Wurzelordner eines Projekts, die seine Umgebung beschreibt und konfiguriert: Frontmatter für das, was Minimap liest (`version`, `name`, `docs`, `backlog`, `whiteboards`, `setup`), der Text darunter für Menschen und Agenten. Einstieg, kein Ersatz für Dateien mit eigenem Zweck wie `.minimap/workflow.json`; keine Geheimnisse ([ADR 0038](docs/adr/0038-environment-md-beschreibt-und-konfiguriert-die-umgebung.md)). Minimap zeigt und bearbeitet sie unter Einstellungen › Ordner; ihr Stand als Wort: *fehlt*, *gültig*, *teilweise ungültig*, *ungültig*.
_Avoid_: Projektkonfiguration (für `.minimap/`), Einstellungen (das sind die der App)

**Arbeitsstand** (M15, _English_ Work Context)
Ein benannter, lokal versionierter und bearbeitbarer Bestand zu einem Vorhaben. Er gehört zum Projekt und überdauert einzelne Sessions. Eindeutig zusammengehörige Worktrees teilen das Projekt. Die jeweilige Arbeitskopie bleibt als Herkunft erkennbar. Siehe [M15](.scratch/native-agent-sessions/spec.md#m15--dauerhaft-bearbeitbare-arbeitsstände).

**Schreibziel** (einer Session in M15)
Höchstens ein ausgewählter Arbeitsstand, an dem der Agent gemäß Zustand und Freigabe Änderungen vornehmen darf. Mehrere Sessions können denselben Arbeitsstand bearbeiten.

**Wissensquelle** (M15)
Ein zusätzlich ausgewählter Arbeitsstand, den die Session nur lesen darf. Die Fassung kann fest gewählt sein oder dynamisch zum Nachladen bereitstehen.

**Grundkontext** (M15)
Bestätigte Auswahl aus Ziel, Prioritäten, verbindlichen Entscheidungen, offenen Aufgaben und Kurzfortschritt für den nächsten ausdrücklich gesendeten Auftrag. Details können später gezielt nachgeladen werden.

**Session**:
Das technische Objekt hinter einem **Chat**: eine feste Kennung von Minimap um ein Gespräch bei genau einem Anbieter. Sie gehört zu einer Umgebung und einem Agenten, hat beliebig viele **Läufe**, höchstens einen Schreiber und kann Kinder und Nachfolger haben. Die Kennungen des Anbieters sind eine Eigenschaft; nach `/clear` bleibt sie dieselbe. Vier Arten: nativ, Terminal, fremd und Cloud. Im Code und in der Agenten-API das eine Wort dafür. Zielbild in ADR 0066; bis zum Umbau (Paket 20) entsteht sie noch beim Öffnen und endet mit ihrem Prozess.
_Avoid_: Agent, Konversation; Chat (im Code)
_English_: Session. _Not_: Conversation

**Agentenanbieter** (_English_: provider):
Agentenlaufzeit wie Claude Code, Codex, Gemini oder ein lokales Modell über Ollama; Minimap soll alle großen Anbieter unterstützen. Bei Ollama stellt Minimap selbst die Laufzeit ([ADR 0029](docs/adr/0029-ollama-als-eigener-anbieter.md)). Eine **Instanz** bezeichnet eine konfigurierte Installation oder ein Profil. Ein **Konto** ist eine Anmeldung mit eigenem Konfigurationsordner; zwei Ordner mit derselben Identität sind zwei Konten. Der **Speicherbereich** bestimmt, in welchem Datenbestand ein Gespräch liegt.

**Konfigurationsordner** (_English_: config folder):
Der Ordner, in dem die CLI eines Anbieters Anmeldung, Einstellungen und Verlauf eines Kontos ablegt: `CLAUDE_CONFIG_DIR` (sonst `~/.claude`), bei Codex `CODEX_HOME`. Ein Konto ist in Minimap genau ein Konfigurationsordner (ADR 0037). Minimap schreibt nicht hinein.
_Avoid_: Profil (bei Codex heißt `--profile` nur eine Einstellungsdatei)

**Standardkonto** (_English_: default account):
Das Konto, das ein Ordner für neue Sessions vorschlägt und das Autopilot, Inbox und Workflows dort immer nehmen. Es liegt nur in den App-Daten, nie im Repository.

**Kontoauswahl** (_English_: account choice):
Welche Konten in einem Projekt gelten. Ohne Auswahl gelten alle; mit Auswahl nur die gewählten, ein später eingetragenes ist aus. Ein Konto, das nicht gilt, heißt „in diesem Projekt aus“: Es startet dort nichts, seine Sessions bleiben lesbar.
_Avoid_: deaktiviertes Konto (das Konto selbst bleibt eingetragen und angemeldet)

**Kontozustand** (_English_: account state):
Wort für die Bereitschaft eines Kontos: angemeldet, abgemeldet, Limit bis {Zeit} (ohne Zeitpunkt „Limit erreicht“), nicht erreichbar und gleiches Konto wie „{Name}“. Ob es ein Abo oder API-Zugang nutzt, spielt keine Rolle. Kein Sessionstatus: Eine Session behält ihre vier Statuswörter und nennt den Kontozustand nur als Grund.

**Gespräch** (_English_: conversation):
Verlauf beim Anbieter, etwa ein Codex-Thread. Seine externe Kennung ist von der Minimap-ID getrennt. Die **Bindung** hält die Zuordnung fest.

**Session-Art** (_English_: interface):
Nativ, Terminal, fremd oder Cloud. Nativ und Terminal darf dieselbe Session wechseln, wenn nichts läuft; Agenten mit eigenem Profil gibt es nur nativ. Eine **Ansicht** zeigt die Session steuernd oder beobachtend. Eine **Laufzeit** ist die konkrete Ausführung, ein **Turn** ein einzelner Auftrag darin.

**Übergabe zwischen Anbietern** (_English_: handoff):
Ausgewählter Kontext geht an eine neue verknüpfte Session. Ein Wechsel der Session-Art behält bei bestätigter Übernahme dasselbe Gespräch. Siehe [ADR 0020](docs/adr/0020-agent-provider.md).

**Gestartet aus**:
Eine Session, die eine andere mit `claude --bg` gestartet hat, ist deren *startende Session*. Minimap liest das aus ihrem Transkript (der Aufruf und die Antwort „backgrounded · <kurze ID>“) und merkt es sich; der Session-Baum hängt die gestartete eingerückt darunter. Hat nichts mit *Subagent* zu tun. Im Code `startedFrom`.
_Avoid_: Kind-Session, Eltern-Session (in der Oberfläche)
_English_: Started from

**Subagent**:
Ein Helfer, den eine Session für eine Teilaufgabe startet. Er gehört immer zu genau einer Session.
_Avoid_: Agent (allein), Task
_English_: Subagent. _Not_: Agent (alone), Task

**Fremde Session**:
Eine Session, die ein anderes Programm im Projektordner führt, etwa in einem anderen Terminal. Minimap zeigt sie und liest nur. Nach dem Zielbild (ADR 0066) meldet sie sich über MCP selbst an, wenn der Nutzer das Programm für das Projekt zugelassen hat, und beginnt mit Lesen. Übernimmt er sie, bleibt es derselbe Eintrag. Bis dahin hat sie keinen Agenten in Minimap.
_Avoid_: externe Session
_English_: Outside session. _Not_: External session

**Cloud-Session**:
Ein Verweis auf eine Session in der Cloud, den der Nutzer von Hand anlegt, um den Überblick zu behalten: Titel, Adresse, Notiz, Verknüpfung, offen oder erledigt. Er liegt nur in seinem Profil. Minimap fragt die Cloud nie ab. Noch nicht gebaut (ADR 0066, E389).
_English_: Cloud session

**Status**:
Was eine Session gerade tut, aus deiner Sicht. Es gibt genau vier: *braucht dich* (sie kann ohne dich nicht weiter, etwa wegen einer Erlaubnis oder Frage), *frei* (sie ist fertig und wartet auf deine nächste Nachricht), *läuft* (sie arbeitet, du musst nichts tun) und *beendet*. Der Status ist unabhängig vom Ort.
_Avoid_: wartet auf dich, idle, busy
_English_: Status: *needs you*, *ready*, *running*, *ended*. _Not_: idle, busy, waiting

**Subagent-Status**:
Was ein Subagent gerade tut. Es gibt genau drei: *läuft*, *fertig* und *unbekannt* (die App kann es nicht feststellen). Ein Subagent braucht dich nie direkt; das tut nur seine Session. Die Wörter unterscheiden sich bewusst vom Status einer Session.
_Avoid_: frei, beendet, braucht dich (für Subagents)
_English_: Subagent status: *running*, *done*, *unknown*

**Statuswort**:
Das eine Wort einer Nutzer-Erweiterung in der Statusleiste, ein Schlüssel ihres Katalogs aus `contributes.status.words`, gesetzt mit `status.set` (erweiterungen/28). Ohne eigene Farbe, höchstens eins je Erweiterung, vor dem ersten Gebrauch keins. Kein *Status* einer Session.
_Avoid_: Statusmeldung, Badge
_English_: Status word

**Ort**:
Wo eine Session gerade läuft: in der App, im fremden Terminal, im Hintergrund oder nirgends (beendet). Der Ort ist unabhängig vom Status.
_Avoid_: Modus, Quelle
_English_: Location: *App*, *Terminal*, *Background*, *nowhere*

**Shell**:
Ein Terminal ohne Claude: eine Kachel im Raster, in der nur die Shell des Systems läuft (unter Windows `pwsh`, sonst `powershell`; unter macOS und Linux die Login-Shell aus `$SHELL`), gestartet mit „Neues Terminal“. Sie lebt nur so lange wie ihr Fenster (siehe **Fenster-Bereich**), übersteht aber sein Neuladen, und hat statt des Status einen Zustand als Wort: *offen*; *beendet (Code n)* oder *beendet (Signal n)*, wenn sie selbst endete; ohne Code *von Minimap beendet*, *Verbindung verloren* und *Start gescheitert*. Ob in ihr gerade ein Programm läuft, steuert nur die Rückfragen beim Schließen und Beenden und wird nicht angezeigt. Sie ist keine Session: Sie zählt in keinem Status-Zähler, Filter, keiner Benachrichtigung und keinen Kosten, und im Reiter „Sessions“ steht sie in der eigenen Gruppe „Terminals“. Plan in `.scratch/terminal/specs/shell.md`.
_Avoid_: Terminal (allein; das ist auch die Ansicht einer Session), Konsole, Shell-Session
_English_: Shell; die Oberfläche sagt *terminal* („New terminal“, Gruppe „Terminals“), Zustände *open*, *exited (code n)*, *exited (signal n)*, *ended by Minimap*, *connection lost*, *failed to start*

**Terminal-Kennung**:
Die eine Kennung eines laufenden Terminals jeder Art (Session mit `claude attach` oder direkt, Shell, Start-Terminal), mit der das Fenster schreibt, die Größe ändert, bestätigt und schließt und unter der Ausgabe und Ende kommen (`terminal.*`). Nur der Kern vergibt sie, beim Öffnen, und meldet sie dem Fenster mit `terminal.opened` für die Verbindung, die es dabei nannte; sie bleibt, solange das Terminal lebt, auch über ein Neuladen. Die Nummer einer Shell (`shellId`) und die `requestId` eines Starts nennt nur das Fenster; sie gelten nur für das Öffnen und für das Verwerfen, bevor die Kennung da ist. Im Code `TerminalId` (`src/shared/brands.ts`), terminal/77, ADR 0026.
_Avoid_: PTY-Nummer, Terminal-ID der Session
_English_: terminal id

**Herkunft** (_English_: Origin):
Aus welcher Oberfläche eine Session gestartet wurde: *App* (Claude Desktop), *VS Code* oder *CLI*. Sie steht im Transkript (`entrypoint`) und ist darum auch bei beendeten Sessions bekannt. Die Herkunft ist unabhängig von Ort und Status. Bei Hintergrund-Sessions kommt der Ort als Zusatz dazu („CLI · Hintergrund“). Die Oberfläche nennt die Herkunft; Anhängen, Umbenennen und Übernehmen hängen weiter vom Ort ab.
_Avoid_: Quelle, Client

**Worktree**:
Eine isolierte Arbeitskopie eines Ordners, in der eine oder mehrere Sessions arbeiten, ohne den Hauptordner zu berühren. Er hat einen *Besitzer* (das Ticket oder Feature, an dem er angelegt wurde, oder keinen) und eine *Umsetzung*: *Git* (`git worktree`, ab Werk neben dem Ordner unter `<Ordnername>.worktrees/<name>`) oder später *Kopie* (ohne Git). Der Besitzer steht im Branch-Namen (`minimap/<feature>/<nn-slug>`, `minimap/<feature>/feature`, `minimap/session-<kurz>`). Sein Zustand steht immer in Worten: *sauber*, *offene Änderungen*, *n Commits voraus*, *zusammengeführt*, *fehlt*, dazu *Ticket offen*, *Ticket in Prüfung* oder *Ticket erledigt*, *n Commits zurück*, *fremd gesperrt*, *zusammengeführt in …* (der Hauptordner steht nicht auf der Basis, dazu *Hauptordner auf …*) und *nicht vorbereitet*; vor dem ersten Lesen *Zustand unbekannt*. Sein *Schritt* ist die eine Aktion, die als Nächstes dran ist (Vorbereiten, Zusammenführen …, Aufräumen, Worktree entfernen … oder Eintrag entfernen …), gesperrt mit dem Grund als Wort, oder keine. Minimap merged nie selbst; *Aufräumen* entfernt Worktree und Branch, nur wenn er zusammengeführt und sauber ist. Plan in `.scratch/worktree-management/spec.md`, Entscheidung zu `git` in [ADR 0016](docs/adr/0016-git-nur-fuer-worktrees.md).
_Avoid_: Arbeitsbereich, Workspace, Sandbox, Kopie (allein; das ist eine Umsetzung)
_English_: Worktree

**Pull Request** (PR):
Ein **Inkrement**, das das Team dem Produkt hinzufügen will, und der Einstieg dazu, wie es gebaut wurde. Er entsteht lokal und so früh wie möglich (Skill `start-pr`): Sein Datensatz `.minimap/pull-requests/<id>.md` ist der PR, mit eindeutiger, nie wiederverwendeter ID (`pr-<slug>-<hash>`), Zuweisungen (GitHub `assignees`), optional Mitarbeitenden, einer *Stufe*, seinem *Arbeitsstand* (Feld `arbeitsstand`, ein Verweis, sobald Minimap Arbeitsstände führt), Branch, Basis und Worktree (je PR einer, damit mehrere Inkremente nebeneinander laufen), Kommentaren und, sobald gepusht, der Verknüpfung mit GitHub (Nummer und Adresse, sonst keine). Regeln für bereit und fertig in `DEFINITION_OF_READY.md` und `DEFINITION_OF_DONE.md`, Labels in `.minimap/pr-labels.json`.
_Avoid_: Merge Request, Änderung (allein), Branch (das ist nur sein Teil im Git)
_English_: pull request

**Stufe** (eines Pull Requests):
Wie weit ein Pull Request ist, genau eine zur Zeit: *ideation* (umrissen), *design* (Grilling, Clickdummy), *refinement* (in baubare Tickets geschnitten), *in-development* (wird gebaut), *in-review* (fertig und geprüft, wartet auf Review). Auf GitHub das Label `stage:<stufe>`, im Datensatz das Feld `stage`. Die Reihenfolge ist eine Empfehlung, kein Tor: ein PR springt in jede Stufe, vor und zurück, wie Entdeckung, Entwurf und schrittweise Lieferung es brauchen. Die Skills setzen die Stufe ihrer Arbeit (Skill `stage-pr`). `done` ist keine Stufe, sondern das Zeichen der Abnahme neben *in-review*. Nicht zu verwechseln mit der *Spalte* eines Tickets, die im Ticket ebenfalls `stage` heißt.
_Avoid_: Phase, Status (das ist der Triage-Stand eines Tickets), Spalte
_English_: stage

**Hauptordner**:
Der Ordner, den das Fenster zeigt, im Unterschied zu seinen Worktrees. Bei Git der Haupt-Checkout. Steht er auf dem Branch, von dem Worktrees abzweigen, heißt es *Basis von n Worktrees*.
_Avoid_: Main-Checkout (in der Oberfläche), Original
_English_: Main folder

**Worktree-Schritt**:
Die eine Aktion, die an einem Worktree als Nächstes dran ist: Vorbereiten, Zusammenführen …, Aufräumen, Worktree entfernen … oder Eintrag entfernen …, aus seinem Zustand und dem Stand des Tickets. Gesperrt, solange Sessions oder Terminals ihn halten; der Grund steht als Wort dabei. Im Kopf der Ansicht, in der Reiterzeile und im Menü ⋯ derselbe. Im Code `WorktreeStepId` (`src/shared/git/worktree-step.ts`).
_Avoid_: Schritt allein (das ist ein Teil des Session-Starts), Phase
_English_: Worktree step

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
Eine noch laufende fremde Session in die App holen. Es bleibt dieselbe Session, sie wird nicht neu gestartet. Geht nur am Rechner, nicht auf der *Handyseite*.
_Avoid_: Fortsetzen, Attach, Mitschreiben; nicht für Teile eines Verlaufs, die ein neuer Chat mitbekommt (siehe *In neuem Chat fortsetzen*)
_English_: Take over. _Not_: Resume, Attach

**Fortsetzen**:
Eine beendete Session weiterführen. Es bleibt dieselbe Session; ein neuer Chat aus ihrem Verlauf ist *In neuem Chat fortsetzen*.
_Avoid_: Übernehmen, Resume
_English_: Resume. _Not_: Take over, Continue

**In neuem Chat fortsetzen**:
Aus einer Session, die man nur liest, eine neue native Session beginnen, mit eigenem Auftrag und ausgewählten Teilen ihres Verlaufs (letzte Nachricht, letzte Antwort, geänderte Dateien). Die Vorlage bleibt unberührt: Sie läuft weiter oder bleibt beendet, an sie geht nichts. Am Rechner in der Leseansicht, auf der *Handyseite* mit dem *Recht* **Sessions starten**. Im Code `src/shared/sessions/session-handover.ts`.
_Avoid_: Fortsetzen (allein; das führt dieselbe Session weiter), Übernehmen (das holt dieselbe Session in die App)
_English_: Continue in new chat. _Not_: Resume, Take over

**Remote Control** (Fernsteuerung):
Die Freigabe dieses Rechners für gekoppelte Handys im selben Netz, ein- und auszuschalten in der Titelleiste. Der Rechner bleibt der einzige, der Sessions führt und jede Anfrage prüft; das Handy liest und schickt Aufträge. In der Oberfläche heißt sie in beiden Sprachen Remote Control, „Fernsteuerung“ steht in Doku und Tickets. Anleitung in `docs/remote-control.md`.
_Avoid_: Fernzugriff, Remote (allein; das ist in Git die Gegenstelle)
_English_: Remote Control

**Handyseite** (_English_: phone page):
Die Webseite, die der Rechner bei laufender *Remote Control* an gekoppelte Geräte ausliefert, mit Chats, *Mindmap* (*Gesprächsbaum*), *Backlog* und den Angaben zum Gerät. Sie hat eigene Ansichten, aber die Wörter und Bausteine der App. Im Code `src/renderer/src/phone/`.
_Avoid_: App (allein), mobile App, Web-App

**Kopplung** (_English_: pairing):
Die dauerhafte Zulassung eines Geräts für *Remote Control*, begonnen mit einem Code, der einmal gilt. Sie gehört zu einem Browserprofil und zu diesem Minimap-Profil, gilt 90 Tage und endet vorher mit **Entfernen**. Sie allein erlaubt Lesen und Aufträge an Sessions offener Projekte; alles Weitere ist ein *Recht*.
_Avoid_: Anmeldung, Login, Verbindung (die kann abreißen, die Kopplung bleibt)

**Recht** (je Gerät, _English_: permission):
Was ein gekoppeltes Gerät über Lesen und Aufträge hinaus darf, am Rechner je Gerät vergeben und anfangs aus: *Freigaben und Terminaleingaben* und *Sessions starten*. Das zweite umfasst auch Ideen, ihren Draft-PR, die *Übergabe an den Autopiloten* und das Schreiben in der Inbox; *Agentenprofile* ändert ein Gerät nur mit beiden. Es begrenzt das Gerät, nicht den Agenten; was der darf, sagt das *Berechtigungsprofil*. Auf der *Handyseite* steht es unter **Einstellungen**, ändern lässt es sich dort nicht.
_Avoid_: Berechtigung (die gehört zur Session), Freigabe (die beantwortet eine einzelne Anfrage), Rolle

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
_Avoid_: Whiteboard (das ist die Zeichenfläche der App), Board
_English_: Canvas

**Whiteboard**:
Eine Zeichenfläche über der ganzen App unter der Titelzeile, mit Laserpointer, Stift, Pfeil und Notizen, zum Zeigen und Skizzieren beim Präsentieren. „Neues Whiteboard“ öffnet stattdessen eine leere, deckende Fläche; von dort führt „Im Editor öffnen“ in den Editor der Bibliothek. Gespeichert ist es eine `.canvas`-Datei am Speicherort (Einstellungen › Ordner, Vorgabe `Whiteboards/`), die auch die Canvas-Ansicht öffnet. Das einer Seite erscheint dort beim Einschalten von selbst, auch nach einem Neustart, solange die Seite eine feste Kennung oder einen Pfad in der Umgebung hat (nicht Terminals und startende Sessions); „Whiteboard öffnen“ listet alle des Projekts, wie die Bibliothek; neben einem, das nicht am Speicherort liegt, steht sein Ordner. Jede Seite hat ihr eigenes; eine Seite ist, was der vordere Tab zeigt: ein gespeicherter Workspace, eine Anordnung nach ihren Inhalten oder eine Ansicht wie das Archiv. Im Code `src/shared/whiteboard/` und `src/renderer/src/whiteboard/`.
_Avoid_: Canvas (eine Datei und ihre Ansicht), Board, Overlay
_English_: Whiteboard

**Whiteboard-Bibliothek**:
Die Übersicht der Whiteboards mit Vorschau, Gruppen, Anheftungen, eigener Reihenfolge und Vorlagen, erreichbar über „Whiteboards“ im Ribbon. Sie hat zwei Speicherbereiche der Whiteboards (nicht der Speicherbereich eines _Anbieters_, der den Datenbestand eines Gesprächs bestimmt). „Projekt“ zeigt die `.canvas`-Dateien der Umgebung ohne Vorlagen, `node_modules` und verborgene Ordner außer `.minimap`, bis zu einer Grenze der Suche; neue liegen am Speicherort, Gruppen, Archiv und Vorlagen unter `.minimap/whiteboards/`, über Git teilbar. „Persönlich“ liegt im Profil und ist in jeder Umgebung dasselbe; das liest und ändert nur der Nutzer im Fenster, kein Agent und nicht die CLI. Anheftungen und Reihenfolge stehen in beiden Bereichen nur im Profil. Eine Gruppe ist kein Ordner: Ein Board gehört zu höchstens einer, seine Datei bleibt, wo sie ist. Eine Vorlage ist hier das Layout eines Boards, keine _Session-Vorlage_. Gehört zur Kern-Erweiterung `canvas`; das schnelle Zeichnen über der App läuft auch ohne sie. Im Code `src/shared/contract/whiteboard-library.ts` und `src/main/ipc/plugins/canvas/library/`.
_Avoid_: Galerie, Boardliste, Sammlung
_English_: Whiteboard library

**Zusammenführen**:
Was geschieht, wenn sich eine Canvas von außen ändert, während eigene Änderungen noch nicht geschrieben sind. Verglichen wird pro Knoten und Kante an der `id`: Eine Änderung nur auf einer Seite gilt; ändern beide Seiten verschiedene Felder, bleiben beide; dasselbe Feld ändert die Gegenseite (Claude), dann gewinnt die Änderung von außen, mit Hinweis und Rückgängig; gelöscht gegen geändert: die Änderung gewinnt. Regeln in der [Spec](docs/superpowers/specs/2026-12-04-canvas-design.md), Abschnitt „Zusammenführen pro `id`“.
_Avoid_: Abgleichen, Überschreiben
_English_: Merge

**Feature**:
Ein Ordner im Basisordner des Workflows (Standard `.scratch/`) mit `spec.md`, `map.md` oder `issues/`. Sein Name kommt aus dem Titel der `spec.md`, sonst aus dem Ordnernamen. Im Code `Feature` (`src/shared/workflow/`).
In diesem Repo ist jedes Feature ein **Bereich** (_English_: area): ein Ordner je Teil des Produkts, etwa `sessions` oder `workflow-board`. Ein Plan für eine größere Arbeit ist kein eigenes Feature, sondern liegt im Bereich unter `specs/`; neue Tickets kommen in den Bereich, den sie ändern. Welche Bereiche es gibt, sagen die Ordner unter `.scratch/` selbst.
_Avoid_: Vorhaben, Projekt; „Epic“ für ein einzelnes Feature (siehe *Epic*); „Bereich“ allein für etwas anderes als einen solchen Ordner (siehe *Fenster-Bereich*, *Ribbon-Bereich*)
_English_: Feature; in diesem Repo area

**Epic**:
Eine Gruppe thematisch zusammengehöriger Features, nur als Ansicht, ohne eigenen Ordner. Ein Feature gehört zu einem Epic durch die Zeile `epic: "<id>"` in der Frontmatter seiner `spec.md`, und nur dort; Titel, Beschreibung und Reihenfolge der Epics stehen unter `epics` in der Workflow-Konfiguration (`.minimap/workflow.json` oder lokal). Die ID entsteht beim Anlegen aus dem Titel und bleibt danach fest. Ein Feature liegt in höchstens einem Epic oder in keinem; Tickets hängen nie direkt an einem Epic, und Epics enthalten keine Epics. Ein Epic, das nur in `epic:` vorkommt, ist *nicht eingetragen*.
In diesem Repo fasst ein Epic Bereiche zusammen; ein Epic ist selbst kein Bereich.
_Avoid_: Gruppe, Themenfeld, Vorhaben, Projekt; Epic als Ordner unter `.scratch/`
_English_: Epic

**Feature Backlog**:
Die Seite mit allen Features und Epics eines Ordners, erreichbar über den gleichnamigen **Ribbon-Bereich**. Sie zeigt die Abschnitte **Epics** (je Epic eine Karte mit Stand und den Features, die dich brauchen oder laufen) und **Weitere Features** (Features ohne Epic), beide einklappbar; ein Klick auf ein Feature öffnet sein *Workflow-Board*. Früher hieß die Seite „Features“.
_Avoid_: Features (als Name der Seite), Übersicht (im sichtbaren Text), Backlog (allein; das ist die Liste auf der *Handyseite*)
_English_: Feature Backlog

**Backlog** (Handyseite):
Der Reiter mit der offenen *Arbeit* des gewählten Projekts, gelesen aus den Branches in Git und ergänzt um GitHub. Eine Zeile zeigt Status, Titel, Nummer, *Stufe* und letzte Aktivität, darunter höchstens eine Besonderheit; was dich braucht, geht dabei allem anderen vor. Filtern und Sortieren gilt je Gerät.
_Avoid_: Feature Backlog (die Seite am Rechner), PR-Liste
_English_: Backlog

**Arbeit** (Backlog der *Handyseite*):
Ein *Pull Request*, wie ihn das *Backlog* der Handyseite nennt: ein Vorhaben mit Titel, *Stufe* und Stand, zu verstehen ohne Git. Geht sie in ihr Ziel, heißt sie „übernommen“. Nummer, Branch und Ziel stehen in den Einzelheiten. Nur ein Wort der Oberfläche: Chat, *Mindmap*, Rechner, Code und Tickets sagen Pull Request. Nicht gemeint ist der *Arbeitsstand*, der lokale Bestand zu einem Vorhaben, an dem Sessions schreiben.
_Avoid_: PR, Pull Request (im sichtbaren Text des Backlogs), Arbeitsstand (dafür)
_English_: Work

**Ticket**:
Eine Datei `issues/NN-slug.md` in einem Feature, im Format des lokalen Trackers (`docs/agents/issue-tracker.md`). Ihr Pfad relativ zur Umgebung identifiziert sie; der *Triage-Status* steht in `Status:`, die Spalte des Boards optional als `stage` im Frontmatter.
_Avoid_: Issue (in der Oberfläche), Karte (das ist nur seine Darstellung im Board), Aufgabe
_English_: Ticket

**Release**:
Ein geplanter oder ausgelieferter Stand des Produkts: eine Datei `releases/plan/<version>.md` im Basisordner (Vorgabe `.scratch/`) mit Version (SemVer, gleich dem Dateinamen), Name, geplantem und tatsächlichem Datum, Status (geplant, in Arbeit, veröffentlicht, abgesagt) und Umfang aus Epics, Features und Tickets ([ADR 0042](docs/adr/0042-releases-als-markdown-dateien-im-backlog.md)). Der Fortschritt kommt aus den Tickets im Umfang; „Veröffentlichen …“ hält die erledigten als `shipped` fest, danach bleibt das Release fest. Dazu Freigabekriterien (`criteria`, mit oder ohne Bezug auf ein Ticket), ein Entwurf der Release Notes im Text und nach dem Veröffentlichen die Meldungen (`follow_ups`). Minimap plant und dokumentiert Releases in der Ansicht „Releases“ im *Feature Backlog*, einer Planungsfläche mit einer Bahn je offenem Release; ein Ticket ohne Feature liegt im Sammel-Feature „Ohne Feature“; Pakete, Tags und GitHub-Releases baut der Release-Workflow (`pakete.yml`). Spec `.scratch/releases/spec.md`.
Nicht die *Fassung* eines Workflows: „Veröffentlichen“ eines Workflows legt eine unveränderliche Fassung seiner Definition an, ein Release ist ein Stand des Produkts. Auch nicht die Bereiche `release` (Freigabekriterien des Early-Access-Releases) und `release-workflow` (Bauen und Veröffentlichen der Pakete).
_Avoid_: Version (für das Release selbst; sie ist nur seine Nummer), Fassung, Meilenstein, Sprint
_English_: Release

**Planungsfläche** (_English_: planning surface):
Die Ansicht der offenen *Releases* im *Feature Backlog*: links der Backlog als Baum aus Epics, Features und Tickets, rechts je offenem Release eine Bahn in der Reihenfolge der Versionen. Eine Karte auf eine Bahn ziehen nimmt sie in den Umfang; Positionen gibt es nicht. Züge werden gesammelt und erst mit „Speichern …“ nach dem Diff aller betroffenen Dateien geschrieben. Veröffentlichte und abgesagte Releases stehen unter „Abgeschlossen“.
_Avoid_: Board (das ordnet Tickets nach Spalten), Roadmap, Canvas
_English_: planning surface

**Freigabekriterium** (_English_: release criterion):
Eine Bedingung, die vor dem Veröffentlichen eines *Releases* erfüllt sein soll: ein Eintrag in `criteria` seiner Datei, mit Titel und entweder dem Bezug auf ein *Ticket*, dann kommt der Stand von dort, oder `done`, dann wird es von Hand abgehakt. Ein Ticket, das es nicht gibt, heißt „nicht gefunden“ und zählt als nicht erfüllt. Steht im Reiter „Freigabe“.
Nicht das Akzeptanzkriterium eines Tickets und nicht die *Freigabe* im Studio.
_Avoid_: Akzeptanzkriterium, Gate, Checkliste
_English_: release criterion

**Meldung** (am Release, _English_: report):
Ein *Ticket*, das nach dem Veröffentlichen zu einem *Release* gemeldet und ihm von Hand zugeordnet wurde: eine Kennung `<bereich>/NN` in `follow_ups` der Release-Datei, dem einzigen Feld in deren Kopf, das Minimap an einem veröffentlichten Release noch schreibt. Von selbst kommt nichts dazu.
_Avoid_: Bug (das ist ein Typ des Tickets), Nachtrag, Folgeticket
_English_: report

**Idee** (_English_: idea):
Der Anfang eines Vorhabens auf Ebene des Produkts (warum, für wen), vor jedem Feature: eine Datei `.scratch/ideen/NN-slug.md` mit Titel, Beschreibung und Status. Ein Feature nennt seine Ideen mit `ideas:` in seiner `spec.md`; die Idee listet nichts. Status als Wort: *offen*, *verfolgt* (ein Feature nennt sie), *umgesetzt* (alle ihre Features geschlossen), *verworfen*; geschrieben werden nur *offen* und *verworfen*. Eine Idee ohne Feature heißt auf der *Projektkarte* *unerkundet*. Was die Ideation des Studios erzeugt, heißt in Doku und Code *Entwurf*, auch wenn das Studio „Neue Idee“ anbietet. Siehe [ADR 0036](docs/adr/0036-ideen-und-pull-requests-in-markdown.md).
_Avoid_: Vorhaben, Wunsch, Epic (für eine Idee)
_English_: Idea

**Zweig** (_English_: branch, conversation branch):
Ein nativer Chat, der aus einem anderen entstand und dessen Gespräch bis zur gewählten Stelle kennt, begonnen mit **Abzweigen**. Der Ursprung bleibt unverändert. Ein Chat aus mehreren Zweigen heißt *zusammengeführt*. Archiviert wird ein Chat mit seinen Zweigen.
_Avoid_: Fork, Branch (das ist der von Git), Kopie, Hauptchat (den gibt es nicht mehr)

**Gesprächsbaum** (_English_: conversation tree):
Ein Chat mit allen *Zweigen*, die aus ihm entstanden, und dem, was daraus zusammengeführt wurde. Auf der *Handyseite* eine Zeile; als Bild heißt er **Mindmap**. Sie entsteht allein aus den Abzweigungen, kein Agent zeichnet sie.
_Avoid_: Thread, Projektkarte (das ist eine andere Ansicht)

**Idee im Gespräch** (Handyseite, dort nur „Idee“):
Ein nativer Chat, der vom Handy mit einer Idee oder einem gewünschten Ergebnis begann und sie im eigenen Worktree zu Plan und Tickets unter `.scratch/<bereich>/` klärt. Sie steht bei den Chats. Eine Datei `.scratch/ideen/NN-slug.md` entsteht dabei nicht.
_Avoid_: Idee (allein, in Doku und Tickets), Grilling
_English_: Idea in conversation

**Projektkarte** (_English_: Project map):
Die Seite, die den Ordner von der *Idee* bis zum Merge zeigt: je Idee eine Bahn, Spalten Idee, Feature, Ticket, Session, Worktree und Pull Request, in den Zoomstufen *Weit* und *Nah*; dazu die Liste mit denselben Daten. Eine Auswahl zeigt ihre *Herkunft* (links davon) und *Folgen* (rechts davon). Die Karte liest nur. Ihre kleine Übersicht mit Sichtfenster unten links heißt *Übersicht der Karte*. Spec `.scratch/projektkarte/spec.md`.
_Avoid_: Karte (allein, das ist die Karte eines Tickets im Board), Minimap (das ist die App), Graph, Canvas
_English_: Project map

**Azure-DevOps-Verbindung**:
Mit welchem Projekt in Azure DevOps ein Ordner verbunden ist: der Name der Organisation und das Projekt. Sie steht in `.minimap/azure-devops/connection.json` und ist über das Repository geteilt. An den Dienst geht erst etwas, wenn der Nutzer sie auf diesem Rechner *bestätigt* hat; eine nur geteilte ist *unbestätigt*. „Trennen“ löscht Datei und Bestätigung, das **Backlog-Abbild** bleibt. Nicht verwechseln mit **Verbindung** (Für Entwickler), dem Client des Hauptprozesses. Im Code `AzureConnection` (`src/shared/azure-devops/connection.ts`). Siehe ADR 0057.
_Avoid_: Verbindung (allein, außerhalb der Seite „Azure DevOps“), Konto, Login
_English_: Azure DevOps connection

**Backlog-Abbild**:
Die offenen Work Items eines Projekts in Azure DevOps als Dateien im Ordner, je Work Item eine: `.minimap/azure-devops/backlog/<id>.md`. *Abrufen* bringt sie auf den Stand von Azure DevOps und entfernt, was dort erledigt ist; geschrieben wird nur in diese Richtung. Eine *von Hand geänderte* Datei überschreibt der Abruf nur nach einer Rückfrage. Hat das Projekt mehrere Teams, zeigt der Umschalter „Team“ davon das *Backlog eines Teams*: die Work Items aus dessen Bereichen und Backlog-Iteration. Work Items sind keine **Tickets** und erscheinen nicht auf dem Board. Siehe ADR 0057.
_Avoid_: Backlog (allein), Synchronisation, Import (der übernimmt einmal in Tickets), Feature Backlog
_English_: backlog mirror

**Import** (Anforderungen):
Das einmalige Übernehmen fremder Anforderungen aus einem Ordner mit Markdown-Dateien (etwa einem Obsidian-Vault) in den Basisordner, über „Anforderungen importieren …“ im *Feature Backlog*. Je gefundenem Typ wählt der Nutzer Epic, Feature, Ticket oder „Nicht importieren“; der Elternteil kommt aus einem Feld der Frontmatter, nicht aus Ordnern. Der Import schreibt nur neue Dateien und neue Epics, nie in die Quelle, und gleicht danach nichts mehr ab. Was er anlegt, trägt in der Frontmatter `imported_from` (Pfad der Quelldatei relativ zur Quelle), Tickets dazu `source_id`; ein zweiter Import derselben Quelle überspringt diese Dateien und legt nichts doppelt an. Die übrige Frontmatter der Quelle steht im Abschnitt `## Herkunft` der Datei; das ist nicht die *Herkunft* einer Session. Spec `.scratch/workflow-board/specs/anforderungen-importieren.md`.
_Avoid_: Synchronisation, Abgleich, Migration
_English_: Import (requirements)

**Session-Baum**:
Der Abschnitt „Sessions“ in der Seitenleiste des **Ribbon-Bereichs** Workspace, unter der Liste der Workspaces (früher ein eigener Bereich Sessions, davor der Reiter „Work“); sein Name führt zu „Alle Sessions“, „Gehe zu › Sessions“ (Strg+Umschalt+S) bringt den Fokus hinein. Er zeigt die Sessions des Ordners unter Feature und Ticket, gestartete unter ihrer startenden Session, beendete je Ebene zu „n beendet“ zusammengefasst. Sessions am Feature selbst (`sessions:` in seiner `spec.md`) stehen direkt unter seiner Überschrift vor den Tickets; hängt eine Session an Ticket und Feature, steht sie beim Ticket. Jede oberste Session lässt sich auf eine Feature- oder Ticket-Zeile ziehen und zieht damit von der Zeile, unter der sie steht, dorthin um; auf „Ohne Ticket“ gezogen ist sie von dieser gelöst. Ihre übrigen Verknüpfungen bleiben. Dasselbe über „Verknüpfen …“ bzw. „Verknüpfung ändern …“ im Kontextmenü und neben dem Chip an Kachel und Kopf; eine neue Session schon beim Start über „Verknüpfen mit“ im Dialog „Neue Session“. Die *Anzeige* im Menü Filtern wählt je Ordner **Gruppiert** (so) oder **Ohne Gruppierung**: eine flache Liste nach Status und jüngster Aktivität, ohne Feature- und Ticketzeilen, hinter dem Titel leise „Feature › Ticketnummer“ (app-rahmen/73; im Code `sessionTreeGrouping`, `flatSessionList`). Daneben der Bereich des Ribbons **Dateien** mit dem Explorer.
_Avoid_: Session-Liste, Sidebar (in der Oberfläche heißt sie „Seitenleiste“)
_English_: Session tree

**Workflow-Board**:
Die Ansicht eines Features mit seinen Tickets in Spalten, erreichbar über das *Feature Backlog* neben dem Session-Raster. Die Spalten haben stabile IDs und sind je Umgebung einstellbar. Hat nichts mit einer Canvas zu tun.
_Avoid_: Board (allein, wegen Canvas), Kanban
_English_: Board (in der Oberfläche, wo der Zusammenhang klar ist)

**Workflow-Skill**:
Ein Skill im offenen Format Agent Skills (`SKILL.md`, dazu `references/*.md`), den Minimap auf Klick aus einer veröffentlichten Fassung eines Workflows erzeugt, damit jeder Agent den Ablauf auch ohne Minimap ausführt. Er liegt als eigene Kopie je Ziel unter `.claude/skills/<name>/` und `.agents/skills/<name>/` und trägt in `metadata` den Marker `minimap-workflow`, `minimap-version` und `minimap-fingerprint`. Nur Ordner mit Marker gehören Minimap. Zustand je Ziel: *nicht eingerichtet*, *aktuell*, *veraltet* (neuere Fassung veröffentlicht) oder *abweichend* (von Hand geändert); geschrieben wird nur nach Diff. Keine Skripte, keine Rechte. Siehe ADR 0035 und `.scratch/workflows/specs/workflows-als-skills.md`.
_Avoid_: Export (das ist BPMN oder Paket), Befehl, Command
_English_: workflow skill

**Spalte**:
Eine Spalte des Workflow-Boards: stabile `id`, Titel und Farbe, eingestellt in `.minimap/workflow.json` oder lokal. Die `id` ändert sich nicht, wenn der Titel sich ändert; sie steht als `stage` im Frontmatter eines Tickets, wenn seine Spalte von der seines Status abweicht. Jeder Status gehört über `mapping` zu einer Spalte, `resolved` zur geschlossenen. Startet eine Session an einem Ticket, rückt es in die Zielspalte (`sessionTarget`, oder `target` der Vorlage). Die Spalten rechts davon, vor der geschlossenen, sind **Prüfspalten** (in der Vorgabe „Nachprüfen“, `verify`): Dorthin schiebt die umsetzende Session ein fertiges Ticket. Eine Review-Session gibt ein Urteil ab. Nur der Nutzer schließt das Ticket, auch bei Boards ohne Prüfspalte. Im Code `WorkflowColumn` (`src/shared/workflow/model.ts`).
_Avoid_: Lane, Stage, Phase (im Text; `stage` ist nur das Feld)
_English_: column; Prüfspalte: review column

**Vorlage** (Session-Vorlage):
Die erste Nachricht für eine Session, die vom Workflow-Board aus startet, mit Name, Beschreibung, den *Einstiegen*, an denen sie angeboten wird (Ticket, Bug-Ticket, Neues Ticket, Neuer Bug, Neues Feature, Neue Session im Feature, Session im Epic, Session ohne Feature, Worktree zusammenführen; ohne Klick `auto-ticket` und `auto-bug-ticket`, an denen der *Autopilot* startet), der Standard-Markierung je Einstieg und der Zielspalte. Eine Datei `<id>.md` in `.minimap/templates/` (*Repo*, für alle im Team) oder in `templates/` im Benutzerdatenordner (*Lokal*, nur auf diesem Rechner); bei gleicher ID gilt die lokale. Dazu kommt ein eingebauter Satz (*Vorgabe*). Format in `docs/agents/issue-tracker.md`, im Code `SessionTemplate` (`src/shared/workflow/templates.ts`).
_Avoid_: Prompt (das ist nur ihr Text), Preset, Muster
_English_: Template (in der Oberfläche), Session template

**Aufrufkatalog** (_English_: call catalog):
Die Liste aller Aufrufwege (`<anbieter>.<weg>`, etwa `claude.chat`) mit ihren Einträgen in `src/shared/cli-calls/`: welche Flags, Variablen und Werte Minimap einer Agenten-CLI gibt, je Eintrag fest, einstellbar oder je Aufruf gesetzt. Aus ihm entstehen jeder Aufruf und seine Vorschau.
_Avoid_: Befehlsliste
_English_: call catalog

**Berechtigungsprofil** (_English_: permission profile):
Was ein Agent ohne Rückfrage darf, als eine von vier Kennungen: `read-only` (liest, schreibt nicht), `approval` (schreibt mit Rückfrage je Werkzeug, mit der Unterwahl `shell` auch für Befehle), `workspace` (ändert Dateien im Arbeitsordner ohne Rückfrage) und `full` (ohne Rückfrage, auch Befehle; die Wahl fragt einmal nach, bevor sie wirkt). Ein Satz für alle Anbieter, je Weg eine Teilmenge: der Chat bietet alle an, Agenten-Turns `read-only`, `workspace` und `full`. Die alten Namen `edit` und `bypass` heißen `workspace` und `full`. Der Nutzer wählt ein Profil, er legt keine eigenen an.
_Avoid_: Freigabeprofil, Rechtestufe; nicht das Profil eines Agenten in der Inbox (Rolle, Vorlage, Empfänger, siehe *Minimap-Agent*), nicht der *Zugriff* der Agenten-API und nicht die *Freigabe* im Studio
_English_: permission profile

**Abbildung** (eines Berechtigungsprofils, _English_: mapping):
Die Einträge im Aufrufkatalog (`src/shared/cli-calls/`), die ein *Berechtigungsprofil* je Anbieter und Aufrufweg setzt: Freigabemodus, Werkzeuge und Regeln bei Claude, `--mode` bei `agy`, die Werte von `approvalPolicy` und `sandboxPolicy` bei Codex, das Werkzeugangebot bei Ollama. Was in `read-only` Schreiben sperrt oder was das Protokoll prüft, ist fest; die übrigen Werte lassen sich je Weg ändern und zurücksetzen, nur aus dem Fenster, und wo eine Änderung die Isolation lockert, steht eine Zeile mit der Folge daneben.
_Avoid_: Mapping, Preset
_English_: mapping

**Vorlagenvariable** (_English_: template variable):
Ein `{{name}}` in einer *Vorlage* (Sitzungs- oder Setup-Vorlage), einem Prompttext oder einem Zusatzargument eines Aufrufs, das Minimap aus dem Kontext füllt: Ticket, Feature, Epic, Worktree, Branch und Basis, Projekt und Umgebung, Datum, Sprache, Anbieter und Modell. Jede hat einen deutschen und einen englischen Namen, beide gelten in jeder Vorlage, und steht einmal im Verzeichnis `src/shared/template-variables/` mit den Orten, an denen sie gilt. Unbekanntes bleibt stehen; eine bekannte Variable ohne Wert wird leer. Ein `{{baustein:<name>}}` setzt dagegen einen Prompttext ein, keinen Wert aus dem Kontext.
_Avoid_: Platzhalter (das ist die Schreibweise `{{…}}`, nicht die Variable), Makro
_English_: template variable

**Autopilot**:
Startet bei einem Ereignis und arbeitet ohne Rückfrage je Schritt. Ein Projekt hat mehrere nebeneinander: den *Ticket-Autopiloten* und jeden Workflow, dessen neueste veröffentlichte Fassung einen anderen Auslöser als „von Hand“ hat. Name, Schritte und Auslöser stehen im Workflow im Repo; ob er an ist und was er darf, gilt lokal je Rechner in seiner Aktivierung. Eine neue Fassung oder andere Rechte setzen ihn aus, bis ein Mensch zustimmt. Zustände: wartet, läuft, braucht dich, angehalten (für eine *Fastlane*), ausgesetzt, aus. Plan in `.scratch/workflows/specs/autopiloten.md`.
_Avoid_: Automatik, Bot, Trigger (das ist nur sein Auslöser)
_English_: Autopilot

**Ticket-Autopilot**:
Der *Autopilot*, der die freigegebenen Tickets eines Ordners selbständig umsetzt; wo nur „Autopilot“ steht und es um Tickets geht, ist er gemeint. Der *Wächter* holt sie aus der *Auslöserspalte*, Minimap legt je Ticket einen Worktree an und startet darin einen *Orchestrator*; der Lauf endet in der Prüfspalte, ohne Merge. Auswahl und Priorität der Features stehen im Repo. Der Schalter und das Holintervall gelten lokal je Ordner und Rechner. Dazu nimmt er Draft-PRs aus der *Übergabe an den Autopiloten*; deren Tickets baut er nacheinander in einem Worktree und im selben Pull Request. Plan in `.scratch/always-on-agents/spec.md`.
_Avoid_: Always on (in der Oberfläche), Dauerbetrieb, Automatik
_English_: Ticket autopilot

**Übergabe an den Autopiloten**:
Das Label `autopilot` an einem Draft-PR: Ein beliebiger Rechner mit eingeschaltetem *Ticket-Autopiloten* soll alle offenen Tickets darin bauen. Der erste beansprucht ihn über die Referenz `refs/minimap/claims/pr-<Nummer>`; bis dahin lässt sie sich zurücknehmen. Siehe [ADR 0062](docs/adr/0062-uebergabe-an-den-autopiloten-ueber-github.md).
_Avoid_: Zuweisung, Delegation (die läuft zwischen Sessions)
_English_: Handover to the Autopilot

**Wächter**:
Der Teil des *Autopilots* im Hauptprozess, der Tickets, Worktrees und Sessions eines Ordners beobachtet und abholbare Tickets startet, ohne ein Modell aufzurufen. Einer je Ordner, auch ohne Fenster über `minimap autopilot`. Nur in Code und Doku, nicht in der Oberfläche.
_Avoid_: Watcher, Daemon, Scheduler
_English_: Watcher (Code)

**Orchestrator**:
Die Session, die der *Wächter* an einem Ticket startet und die es mit Subagents im Worktree bis in die Prüfspalte umsetzt. Eine normale Session mit der Vorlage des Einstiegs `auto-ticket` oder `auto-bug-ticket`; in der Oberfläche trägt sie den Zusatz „automatisch“ an der Herkunft. Nur in Code und Doku.
_Avoid_: Agent (allein), Worker
_English_: Orchestrator (Code)

**Factory**:
Eine Arbeitsweise der Entwicklung für große Vorhaben (Skill `factory`): Der *Delivery Manager* teilt einen Pull Request in *Pakete*, die Sitzungen auf mehreren Rechnern und Abos nebeneinander bauen, abgestimmt nur über Dateien und Branches. Kein Teil der App.
_Avoid_: Fabrik, Schwarm

**Integration Manager**:
Die Sitzung, die einen *PR-Stapel* mergebar hält und *Lieferungen* annimmt (Skill `integrate-stack`). Sie legt fest, in welcher Reihenfolge nachgezogen wird, und sorgt dafür, dass ein Konflikt nur einmal gelöst wird. Einen einzelnen Pull Request nach `main` führt der *Delivery Manager*. Nur in Skills und Doku.
_Avoid_: Merge-Manager

**PR-Stapel**:
Offene Pull Requests, die aufeinander aufbauen: Die Basis des einen ist der Branch des anderen, der unterste geht nach `main`. `npm run stapel` zeigt seinen Stand. Nur in Skills und Doku.
_Avoid_: *Stapel* allein (das ist die Arbeitsliste eines Rechners)

**Lieferung**:
Ein fertiger, geprüfter Stand, den eine Sitzung auf einem Fork für einen Pull Request bereitlegt (`pr-<nr>/uebertrag`). Übertragen wird er erst mit dem Ja des Nutzers. Nur in Skills und Doku.
_Avoid_: Übertrag (das ist der Push)

**Delivery Manager**:
Die Sitzung, die einen großen oder kritischen Pull Request bis zum Merge nach `main` führt und den Nutzer dabei berät (Skill `deliver-pr`). Sie klärt Abhängigkeiten, lässt *Inkremente* bauen und prüfen und ist dafür der einzige Ansprechpartner des Nutzers. Normale Features führt das Produktmanagement mit eigenem Team selbst. Bei großen Vorhaben schneidet sie mit dem Skill `factory` *Pakete* für *Umsetzer*. Ziele, Bereitsetzen und Merge entscheidet der Nutzer. Nur in Skills und Doku.
_Avoid_: Haupt-Orchestrator

**Solution Architekt**:
Die Sitzung, die das Architekturdokument mit seinen ADRs und Plänen verantwortet (Skill `steer-architecture`). Sie hält den Code regelmäßig gegen die Zielarchitektur (*Konformitätsprüfung*), schreibt den Verbesserungsplan und lässt das Ziel in *Inkrementen* von *Umsetzern* bauen. Das Ziel selbst entscheidet der Nutzer. Nur in Skills und Doku.
_Avoid_: Architekt allein, Chefarchitekt

**Konformitätsprüfung**:
Der regelmäßige Vergleich des Codes mit der Zielarchitektur an einem genannten Commit. Ergebnis ist ein Bericht `docs/review/architektur-soll-ist-<Datum>.md` mit Verbesserungsplan. `npm run architektur` sagt, wann die nächste fällig ist. Nur in Skills und Doku.
_Avoid_: Architektur-Audit, *Fundament-Review* (der prüft die ganze Codebasis, nicht nur das Ziel)

**Paket**:
Eine Gesamtlieferung der *Factory*: mehrere Tickets mit einem Ziel, eigenem Branch und einem *Umsetzer*. Nur in Skills und Doku.
_Avoid_: Arbeitspaket-Ticket

**Umsetzer**:
Die Sitzung, die mit dem Skill `factory-worker` ein *Paket* übernimmt, erkannt an ihrem Namen (`codex-windows`), nicht am GitHub-Konto. Sie leitet ihre Unteragenten selbst. Nur in Skills und Doku.
_Avoid_: *Orchestrator* (der startet am Autopilot)

**Auslöserspalte**:
Die Spalte, aus der der *Autopilot* Tickets abholt, ab Werk „Bereit“ (`ready`); nie die Zielspalte und keine Spalte der Triage. Beim Abholen rückt das Ticket in die Zielspalte; mit Worktree und außerhalb der Auslöserspalte gilt es als beansprucht.
_Avoid_: Trigger-Spalte, Eingangsspalte
_English_: Trigger column

**Hängengeblieben**:
Ein Ticket mit Worktree des *Autopilots*, an dem keine Session lebt und das weder in der Auslöserspalte noch in einer Prüfspalte steht, etwa nach einem Absturz oder einem gescheiterten Start. Ebenso ein Ticket, dessen letzten Lauf der Wächter an der Zeitgrenze beendet hat (*an Grenze gestoppt*). Der Wächter startet es nie von selbst neu; der Dialog „Autopilot“ bietet „Erneut starten“. Ruht die Session nur für eine *Fastlane*, ist das Ticket nicht hängengeblieben: Es geht danach von selbst weiter.
_Avoid_: verwaist, kaputt
_English_: Stuck

**Zeitgrenze** (Autopilot):
Wie lange ein Lauf des *Autopilots* arbeiten darf. Es zählt nur die Zeit auf *läuft*; wartet er auf die Person oder eine Entscheidung oder ist seine Session frei, steht die Uhr, danach bleibt der Rest. Ab Werk 120 Minuten, je Ordner änderbar, nicht abschaltbar. Sie gilt auch bei ausgeschaltetem Autopilot, solange ein Fenster des Ordners offen ist. In der Oberfläche „Zeitgrenze je Lauf“.
_Avoid_: Timeout, Zeitlimit, Laufzeit (das ist die Dauer von Start bis Ende)
_English_: Time limit

**An Grenze gestoppt**:
Ergebnis eines Laufs des *Autopilots*, dessen Session der *Wächter* an der *Zeitgrenze* beendet hat; die Art der Grenze steht dahinter („an Grenze gestoppt · Zeit“). Unterhaltung und Worktree bleiben, das Ticket steht unter *Hängengeblieben* und startet nur mit „Erneut starten“.
_Avoid_: abgebrochen, gescheitert (das ist ein Start)
_English_: Stopped at limit

**Reservierung** (Ticket):
Hält ein Ticket nur, solange ein *Autopilot*-Start oder ein Workflow-Auslöser daran beginnt; allein im Speicher des Hauptprozesses, nach dem Start oder einem Neustart weg. Verhindert, dass zwei Wege dasselbe Ticket zugleich starten. Nur in Code und Doku.
_Avoid_: Sperre, Anspruch (der folgt danach)
_English_: Reservation

**Anspruch** (Ticket):
Wer ein Ticket nach dem Start hält: eine Session, die daran arbeitet und nicht sicher beendet ist (daraus gestartet oder vom Agenten so genannt, dazu jede Verknüpfung aus der Zeit vor remote-control/536; bloß verknüpfte halten es nicht, auch keine von Hand), oder ein Workflow-Lauf mit offener Arbeit im Laufjournal. Er steht in gespeicherten Daten und übersteht einen Neustart. Hat ein anderer Rechner das Ticket, siehe *Auf anderem Rechner*.
_Avoid_: Reservierung (die gilt nur während des Starts), Sperre
_English_: Claim

**Anspruch** (Pull Request):
Welcher Rechner die Autopiloten an einem Pull Request laufen lässt: eine Markierung auf GitHub mit Kennung und Name des Rechners und dem Zeitpunkt (ADR 0052). Er gilt von der ersten Arbeit bis nach der Retro, auch wenn alle Rechner dasselbe Konto nutzen. Nur ein Mensch gibt einen fremden frei (*Freigeben*). Nicht das Label `claimed`: Das sagt, welcher Mensch daran schreibt.
_Avoid_: Sperre, Reservierung, Zuweisung (die gehört dem Konto)
_English_: Claim

**Fastlane**:
Der Vorrang eines Features oder Pull Requests vor den übrigen: am Feature `fastlane: true` in der `spec.md`, am Pull Request das Label `fastlane` auf GitHub. Den Vorrang vergibt nur der Mensch. Ein Agent trägt ihn höchstens ein, wenn der Mensch es ihm für genau dieses Stück aufgetragen hat; keine Operation für Agenten setzt ihn (E258, E264). Kein Rang: Etwas trägt sie oder nicht. Epics tragen sie nicht. Arbeitet ein *Autopilot* daran, ruhen die Läufe der übrigen auf diesem Rechner, auch die des *Ticket-Autopiloten*, bis sie abgenommen ist oder auf einen Menschen wartet; Sessions des Nutzers ruhen nie.
_Avoid_: Eilig, Express, Priorität (das ist die Reihenfolge im Feature Backlog)
_English_: Fastlane

**Stapel**:
Die Pull Requests, die ein Rechner beansprucht, an denen seine Autopiloten arbeiten oder die auf ihren Start warten, dazu Features mit *Fastlane*. Wartendes steht in der Reihenfolge, in der es dran ist: *Fastlane* (die ältere zuerst), Priorität (Label `P0` bis `P3`), Alter. Es steht in den Aktivierungen und übersteht einen Neustart. Wie viele Pull Requests der Rechner daraus zugleich beansprucht, begrenzt „Pull Requests zugleich“.
_Avoid_: Queue, Backlog
_English_: Stack

**Priorität** (Feature Backlog):
Die Reihenfolge der Epics und der Features darin, die der Nutzer im Feature Backlog per Ziehen oder Tastatur festlegt; Features ohne Epic haben eine eigene Liste nach allen Epics. Sie gilt im Feature Backlog und für den *Autopilot*. Gespeichert in der Workflow-Konfiguration (`epics[].features`, `looseFeatures`). Plan in `.scratch/always-on-agents/specs/rechneruebergreifend.md`.
_Avoid_: Rang, Ranking, Dringlichkeit (das ist die Sortierung nach „braucht dich“)
_English_: Priority

**Roadmap**:
Die Vorhaben, an denen das Projekt als Nächstes arbeitet, in `docs/ueberblick/roadmap.md`: *Jetzt*, *Danach*, *Später* und *Nicht*. Ein **Vorhaben** sagt, warum es sich lohnt und woran man sieht, dass es fertig ist; es gilt, sobald dabeisteht, wann und von wem es entschieden wurde, vorher ist es ein Vorschlag. Ein *Pull Request* nennt sein Vorhaben in seiner Beschreibung oder steht „neben der Roadmap“; daraus und aus den Tickets berechnet `npm run ueberblick` den Fortschritt. Die *Priorität* ordnet dagegen Epics und Features im Feature Backlog.
_Avoid_: Meilenstein, Epic (für ein Vorhaben)
_English_: Roadmap

**Prüfbremse**:
Die Grenze, ab der der *Autopilot* nichts Neues holt: so viele seiner Tickets stehen in der Prüfspalte, ohne dass ihr Branch gemergt ist. Lokal je Rechner, ab Werk 5. In der Oberfläche „wartet auf Prüfung (n)“.
_Avoid_: Limit, Drossel
_English_: Review brake

**Auf anderem Rechner**:
Ein Ticket, dessen Branch des *Autopilots* auf dem Remote liegt, ohne Worktree auf diesem Rechner und nicht gemergt: Ein anderer Rechner hat es beansprucht. Nur lesend; nie *hängengeblieben*. Siehe ADR 0029.
_Avoid_: fremd, remote (allein)
_English_: On another machine

**Frage offen**:
Ergebnis eines Laufs des *Autopilots*, dessen Frage niemand in der Inbox beantworten kann, etwa ohne Fenster oder mit abgeschalteter Inbox: Der *Orchestrator* hat sie als `**Frage:**` ins Ticket geschrieben und geendet, statt zu warten. Sonst stellt Minimap die Frage in der Inbox, und der Lauf *wartet auf Entscheidung*, bis die Antwort ihn fortsetzt.
_Avoid_: blockiert (das ist ein offener Blocker)
_English_: Question open

**Routine**:
Eine wiederkehrende Pflicht eines Projekts mit einem Zuständigen (`human:<id>` oder `agent:<id>`): Titel, Rhythmus (`every`, etwa `2w`), Schritte als Markdown-Checkliste und die letzte Erledigung (`last_done`, `last_done_by`), sonst kein Verlauf. Eine Datei `.minimap/routines/<id>.md`, committet mit dem Repository. Ihr Zustand steht als Wort: *fällig*, *überfällig*, *erledigt*, *pausiert*, *ungültig* (vorgeschlagen dazu *geplant*). Eine Routine läuft nie von selbst, auch nicht mit einem Agenten als Zuständigem: Eine Person hakt sie ab oder startet mit einem Klick den Workflow oder die Vorlage, die sie nennt. Das unterscheidet sie von einem Workflow mit Zeitplan-Auslöser, der ohne Menschen startet, und vom *Autopilot*, der einmalige Tickets umsetzt. Ribbon-Bereich „Routinen“ (`routines`). Spec `.scratch/routinen/spec.md`, [ADR 0043](docs/adr/0043-routinen-als-markdown-dateien-in-minimap.md). Claude Code nannte seine geplanten Aufgaben in der Cloud früher ebenfalls „Routinen“; das ist etwas anderes.
_Avoid_: Aufgabe (allein), Zeitplan, Job, wiederkehrendes Ticket
_English_: Routine

**Verbrauch** (_English_: usage):
Die Tokens einer Session, gelesen aus ihrem Transkript von Claude Code auf diesem Rechner, je Modell, Effort und Tag, jede Antwort einmal. Der Verbrauch ist die Grundlage der *Geschätzten Kosten*; Minimap hält ihn nur im Hauptprozess und schreibt nichts in die Transkripte.
_Avoid_: Nutzung, Konsum
_English_: Usage. _Not_: Consumption

**Geschätzte Kosten** (_English_: estimated cost):
Der Verbrauch mal die Preise der Tabelle (eingebaut oder aus `prices.json`), in US-Dollar, mit Stand der Preise. Es ist eine Schätzung nach API-Listenpreisen: Wer ein Abo hat, zahlt diesen Betrag nicht. Hat ein Modell keinen Preis, steht dort „Preis unbekannt“, nie 0.
_Avoid_: Kosten (allein), Rechnung, Ausgaben
_English_: Estimated cost. _Not_: Cost (alone), Bill

**Gemeldete Kosten** (_English_: reported cost):
Der Betrag, den Claude Code selbst für eine Session angibt (`cost-state`). Er enthält auch Aufrufe im Hintergrund wie Verdichtungen, die im Verbrauch fehlen, und bei einer Abzweigung (`--fork-session`) den Ursprung, falls er sich nicht abziehen lässt. Beide Beträge stehen nebeneinander und werden nie vermischt.
_Avoid_: tatsächliche Kosten, echte Kosten
_English_: Reported cost. _Not_: Actual cost

**Laufzeit** (_English_: runtime):
Die Dauer einer Session, wie Claude Code sie meldet; ohne Meldung die Spanne der Zeitstempel, dann mit dem Hinweis „aus Zeitstempeln“. Nicht zu verwechseln mit der *Laufzeit* einer Session-Art (siehe **Session-Art**), die ist die konkrete Ausführung.
_Avoid_: Dauer (in der Kostenansicht)
_English_: Runtime

**Modellzeit** (_English_: model time):
Die Zeit, in der Modelle antworteten, summiert über Session und Subagenten; sie kann größer sein als die *Laufzeit*, weil Subagenten parallel laufen. Gibt es sie nicht (ohne `cost-state`), steht „–“.
_Avoid_: API-Zeit, Rechenzeit
_English_: Model time

**Effort** (_English_: effort):
Die Stufe, mit der Claude Code eine Antwort anforderte (aus dem Transkript); die Kosten lassen sich danach aufteilen. Das Wort bleibt in beiden Sprachen Effort. Ohne Angabe: unbekannt.
_Avoid_: Denktiefe, Aufwand
_English_: Effort

**Provider** (der Kosten):
Der Weg zum Modell, über den eine Session lief: Anthropic (Claude API oder Abo), Bedrock oder Vertex. Er bestimmt, welcher Preis gilt; eigene Preise in `prices.json` können je Provider gelten. Nicht zu verwechseln mit dem *Agentenanbieter* (Claude Code oder Codex), dessen englisches Wort auch „provider“ ist: dort steht „Provider“ in der Kostenansicht nur für den Weg zum Modell.
_Avoid_: Anbieter (das ist der *Agentenanbieter*), Cloud
_English_: Provider

**Kostenbuch** (_English_: cost ledger):
Die lokale Datei je Umgebung im Benutzerdatenordner, in der Minimap die Summen je Session festhält (Schlüssel: die Session-ID). Die Summen bleiben, wenn Claude Code ein altes Transkript löscht; die Session steht dann mit „Transkript gelöscht“. Sie gehört dem Rechner und kommt nicht ins Repository.
_Avoid_: Cache, Datenbank, Log
_English_: Cost ledger

**Kennzahlen** (einer Session; _English_: metrics):
Was eine Session außer Tokens messbar macht: Werkzeugaufrufe (davon fehlgeschlagen), Subagenten, geänderte Dateien, hinzugefügte und entfernte Zeilen, Prompts, Turns, Verdichtungen, Skills, Websuchen, Abrufe, Werkzeugzeit, Pull Requests. Sie stehen überall, wo Kosten stehen. Die Pfade der geänderten Dateien bleiben lokal; die *Momentaufnahme fürs Team* enthält nur Zahlen.
_Avoid_: Statistik, Telemetrie
_English_: Metrics

**Ohne Ticket** (_English_: Without ticket):
Die Gruppe der Sessions mit Verbrauch, die weder über `sessions:` eines Tickets, eines Features noch über einen Epic-Link (`epic-sessions.json`) noch geerbt von einer startenden Session einem Ticket, Feature oder Epic zugeordnet sind. Ihre Summe gehört zum Ordner, aber zu keinem Ticket. Dasselbe gilt für „Ohne Epic“.
_Avoid_: Nicht zugeordnet, Sonstige
_English_: Without ticket

**Momentaufnahme fürs Team** (_English_: team snapshot):
Die Summen der Sessions dieses Rechners, die „Für das Team speichern“ auf der Seite „Kosten“ nach `.minimap/usage/<Bezeichnung>.json` im Ordner schreibt, nur auf Klick und ohne Commit. Wer sie per Git teilt, lässt die anderen mit „Team“ die Kosten aller Rechner je Ticket und Feature sehen. Sie enthält Zahlen, keine Titel, Prompts oder Pfade. Die *Bezeichnung* des Rechners (vorgegeben sein Hostname, änderbar neben dem Knopf) steht im Dateinamen; die eigene Datei erkennt Minimap an einer zufälligen Kennung (`machineId`). Format in `docs/agents/issue-tracker.md`.
_Avoid_: Export, Bericht, Sync
_English_: Team snapshot. _Not_: Export, Report

**Akteur** (Produktstudio):
Ein Beteiligter mit eigener Identität, der in einem betrachteten System eine **Rolle** einnimmt. Das kann ein Mensch, ein KI-Teammitglied, ein anderes System oder eine Maschine sein.
_English_: Actor

**KI-Teammitglied** (Produktstudio):
Ein **Agent**, der als **Akteur** an einer Aufgabe mitarbeitet. Alex bleibt derselbe Agent, wenn er vom Interview in einen Workshop wechselt. Seine Rolle und die erlaubten Handlungen gelten im jeweiligen Zusammenhang.
_English_: AI team member

**Agent** (Agents):
Ein adressierbarer Beteiligter mit stabiler Identität. Ein Agent kann in unterschiedlichen Rollen auftreten. Gleichnamige Profile begründen keine gemeinsame Identität.
_English_: Agent

**Minimap-Agent** (Agents):
Der Name des mitgelieferten **Agenten** (Kennung `assistant`, E380). Alle Agenten, die Minimap ausführt, heißen einfach **Agenten**: je eine stabile Identität mit Profil, **Mini-Brain**, optionalem **Big-Brain** und Gedächtnis. Der Mensch spricht einen Agenten über den Composer an; mit Minimap arbeitet er über die **Agenten-API**. Ein Agent hat Chats, und jeder Chat ist eine Session. Ohne Wahl gehört eine Session dem Standardagenten `minimap`. Ein Agent aus Projektdateien handelt erst nach Aktivierung auf diesem Rechner. Programme von außen heißen „Fremde Programme“. Bis zum Umbau zeigt die Oberfläche noch „Minimap“ und „Minimap-Agenten“. Plan in `.scratch/agents-actors-and-personas/specs/minimap-agenten.md`, ADR 0034, ADR 0066.
_Avoid_: Bot, Assistent; Minimap-Agenten (für die Gruppe); Agent als Wort für eine Session
_English_: Minimap agent

**Mini-Brain** (Agents):
Das Verhalten eines **Minimap-Agenten**: ein Behavior Tree aus Daten mit festem Knotensatz, der an jedem **Takt** die nächste Aktion wählt, auch wann das **Big-Brain** denkt. Deterministisch, ohne Modell.
_English_: mini-brain

**Big-Brain** (Agents):
Das angebundene Sprachmodell eines **Minimap-Agenten**: die Session eines Anbieters (Claude, Codex; Ollama über Minimaps eigene Schleife nach ADR 0029) oder ein kurzer eigener Modellaufruf. Ein Aufruf heißt **Gedanke**.
_English_: big-brain

**Gedanke** (Agents):
Ein Aufruf des **Big-Brains**, den das **Mini-Brain** plant: ein Auftrag mit Versuch in der Session eines Chats. Je Chat läuft höchstens einer. Sein Ende kommt als Ereignis zurück und steht im Journal des Agenten.
_English_: thought

**Takt** (Agents):
Eine Auswertung des **Mini-Brains** zu genau einem Ereignis, als reine Funktion. Ergebnis sind Beschlüsse und geplante Wirkungen als Daten. Ohne Ereignis gibt es keinen Takt.
_English_: tick

**Agenten-API**:
Die öffentliche, versionierte Schnittstelle, über die Agenten mit Minimap arbeiten: ein Katalog von Operationen nach Anwendungsfällen (`view.show`). Daraus entstehen die MCP-Werkzeuge des einen Servers `minimap` und die Befehle der CLI `minimap`. Auch Erweiterungen tragen Operationen bei, etwa die Interaktionsseiten (`interactions.create`). Der interne Vertrag ist etwas anderes. ADR 0034, ADR 0047.
_English_: agent API

**Aufrufer** (Agenten-API):
Wer eine Operation der **Agenten-API** ruft, so wie Minimap ihn erkennt: ein **Minimap-Agent** (mit oder ohne Session), ein fremder Client mit benanntem Client-Token oder der Nutzer selbst an einem Fenster (`owner`), der keinen **Zugriff** braucht. Der Token des Rechners öffnet nur den **MCP-Endpunkt**; wer ruft, sagt er nicht.
_English_: caller

**Ansicht** (Agenten-API):
Was der Hauptbereich eines Fensters gerade zeigt, als Verweise mit Fenster, Umgebung und Sichtbarkeit (`view.show`). Sie enthält keine Inhalte.
_English_: view

**Blick** (Agenten-API):
Ein Bild des Fensters, so wie der Nutzer es sieht (`view.capture`). Minimap speichert es nicht.
_English_: glance

**Steuern** (Agenten-API):
Dem Nutzer etwas zeigen oder in seiner Umgebung etwas ändern, mit der gleichnamigen, höchsten Stufe des **Zugriffs**. Zeigen: eine Ansicht, Datei, Session oder ein Ticket öffnen, zurückgehen, eine Stelle markieren. Ändern: einen Autopiloten vorschlagen (`autopilots.propose`) oder das Produktmodell des Studios speichern (`ecs.edit`). Keine Operation tippt, sendet, hängt an, setzt fort oder gibt frei. Die Interaktionsseiten brauchen die Stufe nicht, sie sind je Ordner eingeschaltet (ADR 0047).
_English_: control

**Vorschlag** (Agenten-API):
Was ein **Aufrufer** möchte und erst mit einem Klick des Nutzers geschieht. Beim Zeigen, während der Nutzer arbeitet: statt eines Wechsels der Ansicht eine leise Zeile mit „Öffnen“, höchstens eine je Fenster. Beim *Autopiloten*: ein Eintrag „Vorschlag von …“ oben in der Liste, der erst mit „Einschalten“ wirkt (`autopilots.propose`).
_English_: suggestion

**Zugriff** (Agenten-API):
Die Stufe, die ein **Aufrufer** für eine Umgebung hat: Aus, Ansicht, Sehen oder Steuern. Erteilt vom Nutzer, mit Frist für Sehen und Steuern, jederzeit widerrufbar.
_Avoid_: Freigabe (die einer Session für Befehle und Dateien)
_English_: access

**Erteilung** (Agenten-API):
Die Handlung des Nutzers, die einem **Aufrufer** einen **Zugriff** gibt, und ihr Eintrag im Register: Stufe, Umgebung und Frist. Sie endet mit der Frist, dem Widerruf oder dem Kern; das **Client-Token** überdauert sie. Ohne Frist stehen Erteilungen nur in den Einstellungen.
_Avoid_: Freigabe
_English_: grant

**Journal der Erteilungen** (Agenten-API):
Was der Kern über **Erteilungen** und **Client-Tokens** festhält: jede Erteilung, Hebung, Senkung und jedes Ende, jedes Anlegen und Widerrufen, mit Zeit, Halter, Ordner, Stufe und Weg, dazu je Gerät von *Remote Control* jede *Kopplung*, jedes *Recht* und jedes Entfernen, und jeden bestätigten oder selbst erneuerten Wechsel ihres Zertifikats. Eine Stufe, die ohne Eintrag in der Datei der Einstellungen steht, trägt er beim Start als „außerhalb von Minimap geändert“ ein. Es macht eine erschlichene Stufe sichtbar und verhindert sie nicht. Nur der Mensch liest es, je Ordner in Einstellungen › MCP-Server unter *Journal*.
_Avoid_: Protokoll, Audit-Log
_English_: journal of access grants

**Client-Token** (Agenten-API):
Der benannte Ausweis eines fremden **Aufrufers** für einen Ordner, angelegt und widerrufen im Fenster oder am Terminal mit `minimap token`. Es sagt, wer ruft, und trägt selbst keine Stufe. Minimap speichert nur den Hash.
_Avoid_: Token (allein; das ist auch der Token des Rechners und das Token je Session), API-Schlüssel
_English_: client token

**Operationskatalog** (Agenten-API):
Die eine Liste aller Operationen der **Agenten-API**, je mit Kennung, Schemas, Gründen, Stufe und Wirkung (`src/shared/agent-api/catalog.ts`). MCP-Werkzeuge und Befehle der CLI entstehen daraus. In der Agenten-API kurz „Katalog“.
_Avoid_: Aufrufkatalog (das sind die Aufrufe, mit denen Minimap Agenten-CLIs startet)
_English_: operation catalog

**Tor** (Agenten-API):
Die eine Stelle im Kern, die vor jeder Operation Aufrufer, Eingabe, Ziel und **Zugriff** prüft, gleich, ob der Aufruf über die CLI oder MCP kommt (`src/main/agent-api/gate.ts`).
_Avoid_: Tür (die ist der Weg zum Tor), Router (der gehört zum Vertrag), Gate
_English_: gate

**Lokale Tür** (Agenten-API):
Der Weg, auf dem die CLI `minimap` und der MCP-Server über stdio den laufenden Kern erreichen: eine Pipe oder ein Socket nur für den Nutzer dieses Rechners. Sie gibt selbst keinen **Zugriff**; den prüft das **Tor**. ADR 0024, ADR 0059.
_Avoid_: Endpunkt (das ist der MCP-Endpunkt über HTTP), Socket (allein)
_English_: local door

**Kern ohne Fenster**:
Minimap, mit `minimap serve` im Terminal gestartet: dasselbe Programm und derselbe Hauptprozess, ohne offenes Fenster, erreichbar über die **lokale Tür**. Je Profil läuft höchstens ein Kern; startet der Nutzer die App dazu, öffnet er das Fenster. Er läuft im Vordergrund, bis `minimap stop` oder Strg+C ihn beendet oder das Terminal zugeht. Eine laufende Session, ungespeicherte Änderungen (auch in einem Fenster im Tray) und ein offenes Fenster halten ihn: Dann beendet ihn erst ein zweites Strg+C binnen fünf Sekunden, und nach dem Schließen des Terminals endet er, sobald ihn nichts mehr hält. `minimap autopilot` ist ein eigener Prozess ohne Tür. ADR 0059.
_Avoid_: Daemon, Dienst, Server, Headless-Modus
_English_: windowless core

**Agentenauftrag** (Agents):
Eine abgegrenzte Aufgabe für einen Agenten in einem Projektordner. Der Auftrag kann auf eine Rückfrage oder Freigabe warten und umfasst gegebenenfalls mehrere Ausführungsversuche.
_English_: Agent run

**Agenten-Laufzeit** (intern, _English_: agent runtime)
Führt den Agenten über einzelne Aufträge hinweg. Sie verwaltet seine Identität, sein Profil, seinen Posteingang und seine Arbeit.

**Harness-Laufzeit** (intern, _English_: harness runtime)
Führt einen einzelnen Lauf zum Modell. Sie bindet den Adapter der Session ein, überwacht die Zeitgrenze und verarbeitet die gemeldeten Zustandswechsel. Beide Begriffe bleiben intern. Die Oberfläche spricht von Agenten und Sessions.

**Harness** (intern, _English_: harness):
Alles, was ein Agent außer dem Modell bekommt: Beschreibung der Umgebung, Kontext, Werkzeuge, Rechte, Grenzen, Zähler, Ereignisse und die Steuerung durch den Menschen. Minimap trägt den Harness rund um die Schleife des Anbieters und baut keine eigene (Bereich `agent-harness`, agent-harness/01). Nur ein interner Begriff, nie in der Oberfläche. Nicht gemeint: die Testumgebung der Tests (dort weiter „Testumgebung“) und die Schleife eines Anbieters. Ein **Agentenauftrag** ist eine Aufgabe innerhalb des Harness, die Laufzeit einer Session ihre konkrete Ausführung.
_Avoid_: Framework, Agent-Runtime (für das Ganze)

**Konsultation** (Agents):
Ein Agent holt zu einer bestimmten Frage einen zweiten Agenten hinzu und bleibt für die ursprüngliche Aufgabe verantwortlich. Der hinzugezogene Agent erhält den dafür freigegebenen Ausschnitt.
_English_: Consultation

**Rolle** (Produktstudio):
Die Aufgabe oder Verantwortung eines **Akteurs** in einem bestimmten Zusammenhang. Mehrere Akteure können dieselbe Rolle übernehmen, ein Akteur kann je nach Ablauf mehrere Rollen haben.
_English_: Role

**Persona** (Produktstudio):
Ein Modell einer Nutzerperspektive mit Zielen, Arbeitsbedingungen und Bedürfnissen. Dieselbe **Persona** kann in unterschiedlichen **Rollen** auftreten.
_English_: Persona

**Forschungsnotiz** (Produktstudio):
Eine einzelne Aussage oder Beobachtung mit ihrer Herkunft. Sie kann keiner, einer oder mehreren **Personas** zugeordnet sein.
_English_: Research note

**Feature-Refinement** (Produktstudio):
Ein Interview zur Klärung einer Idee, in dem eine bearbeitbare **Feature-Definition** entsteht. Die erste gesendete Nachricht beginnt das Interview.
_English_: Feature refinement

**Feature-Definition** (Produktstudio):
Der bearbeitbare Entwurf aus dem **Feature-Refinement** mit Problem, Zielgruppe, gewünschtem Ergebnis, Annahmen und offenen Fragen. Die bestätigte Fassung ist die Grundlage einer Runde **Feature Research**.
_English_: Feature definition

**Feature Research** (Produktstudio):
Die ausdrücklich gestartete Untersuchung einer **Feature-Definition**. Mit der ersten Runde beginnt der Lebenszyklus eines neuen **Features** oder die Arbeit an einem gewählten bestehenden Feature wird fortgesetzt.
_English_: Feature research

**Research-Pool** (Produktstudio):
Die gemeinsame Sammlung der **Forschungsnotizen**, einschließlich der noch keiner **Persona** zugeordneten Notizen.
_English_: Research pool

**Perspektivwechsel** (Produktstudio):
Ein **Akteur** betrachtet eine Aufgabe für eine begrenzte Zeit aus der Sicht einer **Persona**. Er bleibt als Urheber seines Beitrags erkennbar.
_English_: Perspective switch

**Simulierte Persona** (Produktstudio):
Eine **Persona**, die in einer Sitzung als eigenständig ansprechbarer **Akteur** auftritt. Ihre Beiträge sind Simulationen.
_English_: Simulated persona

**Gruppe** (Produktstudio):
Eine Zusammenfassung von **Akteuren** nach einem gemeinsamen Merkmal. Ein Akteur kann mehreren Gruppen angehören.
_English_: Group

**Team** (Produktstudio):
Ein Zusammenschluss von **Akteuren**, die mit verteilten **Rollen** an einem gemeinsamen Ziel arbeiten. Ein Akteur kann in verschiedenen Teams unterschiedliche Rollen übernehmen.
_English_: Team

**Agentenprofil** (Agent Inbox):
Die im Projekt adressierbare Beschreibung eines **Agenten** in der Inbox: ein Profil `.minimap/agents/<id>.md` mit stabiler ID, Beschreibung, Rollenprompt, Provider, erlaubten Empfängern (`allowed_targets`) und Rechten (`capability_profile`). Je Agent und *Chat* gehört genau eine kurzlebige Claude-Session dazu, die nur die Inbox fortsetzt und die in Raster und Session-Baum nicht erscheint. Ein Agent ist keine Session und kein Subagent. Plan in `.scratch/agent-inbox/spec.md`. Im Code `AgentProfile`.
Seit ADR 0034 (M9) gehen Agentenprofile in **Minimap-Agenten** auf; bis dahin gilt dieser Eintrag für die Inbox.
_Avoid_: Bot, Assistent; Agent als Wort für eine Session
_English_: Agent profile

**Kontakt** (Kontakte):
Eine Person oder ein *Agent* im Adressbuch eines Projekts: eine Datei `.minimap/contacts/<id>.md` mit Frontmatter (Art, Name, Rolle, optional E-Mail, Verweis auf ein *Agentenprofil*) und einem Profiltext. Ein Kontakt beschreibt nur und gewährt keine Rechte; Adresse `human:<id>` oder die des verknüpften Profils. Plan in `.scratch/kontakte/spec.md`. Im Code `Contact`.
_Avoid_: Benutzer, Mitglied (für die Datei)
_English_: Contact

**Ich-Kontakt** (Kontakte):
Der *Kontakt*, der in einer Umgebung den Nutzer dieses Rechners darstellt. Die Zuordnung liegt lokal in den App-Daten, nicht im Repository; `human:owner` wird mit ihm angezeigt. Angelegt wird er auf Klick aus „Mein Profil“ in den Einstellungen.
_English_: Own contact

**Chat**:
Das Gespräch mit einem Agenten, wie der Nutzer es sieht. Ein Chat ist genau eine **Session**. Er arbeitet, wartet auf den Nutzer oder ruht; er endet nie von selbst, nur der Nutzer archiviert oder löscht ihn. Vor der ersten Nachricht gibt es nur einen Entwurf (ADR 0066, ersetzt Q1 aus ADR 0034). Für Gespräche der Inbox siehe **Faden**.
_Avoid_: Konversation, Unterhaltung; Session (in der Oberfläche)
_English_: Chat

**Faden** (Agent Inbox):
Nachrichten zwischen dem Nutzer und einem oder mehreren Agenten in der **Inbox**: ein Ordner `.minimap/chats/<uuid>/` mit `thread.md` und einer Datei je *Nachricht*, im Code `Thread`. Ein Faden ist keine Session; jeder Agent antwortet aus seiner eigenen, einer je Faden. In der Oberfläche heißt er bis zum Umbau noch Chat.
_English_: Thread

**Lauf** (einer Session; _English_: run):
Ein Auftrag an ein Modell, vom Start bis zum Ergebnis, geführt vom Harness. Er gehört zu einer Session oder steht allein, etwa ein Commit-Vorschlag, eine unabhängige Prüfung oder ein Gedanke ohne Chat. Nicht der Lauf eines Workflows; der heißt Workflow-Lauf.
_Avoid_: Einzelturn, versteckte Session

**Nachricht** (Agent Inbox):
Eine unveränderliche Markdown-Datei mit Frontmatter in einem *Chat*, mit Absender, ausdrücklichen Empfängern und Art (Frage, Entscheidung, Auftrag, Übergabe, Antwort, Status). Eine Korrektur ist eine neue Nachricht. Nicht zu verwechseln mit der ersten Nachricht einer Session (*Vorlage*).
_English_: Message

**Zustellung** (Agent Inbox):
Eine *Nachricht* an genau einen Empfänger, mit eigenem Zustand: *wartet*, *wartet auf Freigabe*, *in Arbeit*, *erledigt*, *gescheitert*, *unklar*, *angehalten* oder *abgebrochen*. Die Wörter unterscheiden sich bewusst vom Status einer Session. Gelesen oder ungelesen ist davon unabhängig. *Unklar* wird nie still wiederholt, nur über „Erneut ausführen“.
_Avoid_: läuft, frei, fertig (für Zustellungen); Lesebestätigung
_English_: Delivery: *queued*, *awaiting approval*, *in progress*, *done*, *failed*, *unclear*, *halted*, *canceled*

**Bündel** (Agent Inbox):
Mehrere kurz aufeinander folgende *Nachrichten* eines Chats an denselben *Agenten*, die der *Zusteller* in einem Turn übergibt. In einem Chat mit gemeinsamem Protokoll (V2) enthält es nur Nachrichten desselben Absenders. Es startet nach 20 Sekunden Ruhe, spätestens nach 60 Sekunden, ab 20 Nachrichten oder sobald etwas Dringendes dabei ist. Es zählt je Kette als eine Aktivierung; jede Nachricht behält ihre eigene *Zustellung* mit ihrem Ausgang.
_Avoid_: Stapel, Batch, Sammelnachricht
_English_: Bundle

**Zusteller**:
Der Teil der Inbox im Hauptprozess, der neue *Nachrichten* erkennt, *Zustellungen* im Journal anlegt und je Zustellung einen kurzen Turn (`claude -p --resume`) für den *Agenten* startet. Einer je Umgebung; er lebt, solange ein Fenster der Umgebung offen ist. Anders als der *Wächter* ruft er selbst ein Modell auf. Nur in Code und Doku.
_Avoid_: Worker, Scheduler, Wächter
_English_: Dispatcher (Code)

**Sandbox-Projekt** (_English_: sandbox project):
Ein Wegwerf-Projekt, das Minimap auf Klick („Sandbox-Projekt“ auf der Startseite und im Ordnerumschalter) im **Sandbox-Ordner** anlegt, eingerichtet wie nach „Projekt einrichten …“ und mit Git, und beim Beenden der App wieder löscht; mit Änderungen oder laufender Session erst nach Rückfrage, „Sandbox löschen …“ löscht es jederzeit, „Behalten …“ macht es zu einem gewöhnlichen Ordner. Erkennbar an `.minimap/sandbox.json` und überall am Chip **Sandbox**. Spec `.scratch/sandbox-projekt/`, [ADR 0048](docs/adr/0048-sandbox-projekte-im-eigenen-ordner.md).
_Avoid_: Sandbox allein (das ist auch der *Sandbox-Modus* von Codex, die Rechte eines Agenten), Temp-Projekt, Demo
_English_: Sandbox project. _Not_: Temp project, Demo

**Sandbox-Ordner** (_English_: sandbox folder):
Der lokale Ordner je Profil, in dem Minimap seine Sandbox-Projekte und deren Worktrees anlegt (Windows `%LOCALAPPDATA%\Minimap\Sandboxes\`, macOS `~/Library/Application Support/Minimap/Sandboxes/`, Linux `~/.local/share/minimap/sandboxes/`); nicht der Temp-Ordner des Systems. Minimap löscht nur darin.
_Avoid_: Temp-Ordner

**Verwaist** (eines Sandbox-Projekts; _English_: orphaned):
Das Zustandswort einer Sandbox mit Änderungen, die beim Start keine laufende Instanz hält, meist nach einem Absturz; sie steht zuerst auf der Startseite mit „Behalten …“ und „Löschen“. **Nicht gelöscht** heißt eine, deren Löschen scheiterte, etwa weil dort eine Session außerhalb von Minimap lief. Nicht zu verwechseln mit *Festgefahren* beim Autopilot.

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
Die Ansicht im Hauptbereich, in der der Nutzer in einem oder mehreren Feldern mit Sessions und Dateien arbeitet. „Workspace“ über „Alle Sessions“ zeigt die Zahl der Felder und öffnet die aktuelle Anordnung. Aus der Session-Übersicht führen der Bereich Workspace im Ribbon, „Gehe zu › Workspace“ und die Liste der Workspaces in der Seitenleiste zurück in den Workspace; einen eigenen Knopf im Raster gibt es nicht mehr.

**Tab** (_English_: tab):
Ein Eintrag der Leiste über dem Hauptbereich (`TabBar.vue`, [ADR 0049](docs/adr/0049-tabs-im-hauptbereich.md), Plan `.scratch/app-rahmen/specs/tabs.md`). Ein Tab hält eine Ansicht des Hauptbereichs: einen Workspace mit seiner Anordnung oder eine Seite, auch eine Session oder Datei allein. Jede Session, Datei und Seite steht in höchstens einem Tab; erneutes Öffnen bringt ihren Tab nach vorn. Gezeichnet wird der vordere Tab, dahinter bleibt der zuletzt gezeigte Workspace montiert. Tabs gehören zum Fenster des Ordners und werden je Ordner gemerkt. Am Tab steht nur „braucht dich“, als Punkt und Wort. Innerhalb eines Felds gibt es keine Tabs. Die Leiste ist `src/renderer/src/components/frame/TabBar.vue`.
_Avoid_: Reiter, Registerkarte, Ansicht (allein)

**Workspace-Tab** (_English_: workspace tab):
Ein Tab, der einen Workspace hält. Er bleibt, bis man ihn schließt; nichts ersetzt seinen Inhalt. Unbenannt heißt er „Workspace n“ und verwirft seine Anordnung beim Schließen; „Als Workspace speichern …“ nimmt ihn in die Bibliothek der gespeicherten Workspaces. Löst die „Aktuelle Anordnung“ als eigenen Eintrag ab.

**Loser Tab** (_English_: temporary tab):
Der eine Tab, dessen Inhalt ersetzt wird, wenn Ribbon, Seitenleiste, Suche, Kachel oder Explorer etwas öffnen; sein Titel steht kursiv. „Tab behalten“ macht ihn fest, Teilen macht ihn zum Workspace-Tab. Löst die Detailansicht als eigene Betriebsart ab (app-rahmen/92).
_Avoid_: Vorschau-Tab (die Vorschau zeigt Dateien), temporärer Tab

**Detailansicht** (_English_: Item detail):
Abgelöst durch den **losen Tab** (app-rahmen/92): Was hier stand, zeigt heute der lose Tab. Zeigt eine Session oder ein Terminal aus der Session-Übersicht oder der Seitenleiste oder eine Datei aus dem Explorer im ganzen Hauptbereich. Die Anordnung des Workspace bleibt dabei erhalten. Diffs und Remote-Branches aus der Git-Leiste erscheinen so als Overlay über der Ansicht davor (`showOverlay`): Ein weiterer Klick ersetzt den Inhalt, ✕ oder Esc führen zur Ansicht davor zurück, Teilen übernimmt es als Feld in die Anordnung.

**Anordnung** (_English_: Layout):
Die Aufteilung der Felder im Workspace und die Auswahl des aktiven Felds. Mit einem Feld erscheint der Workspace im Vollbild. Minimap merkt sich die Anordnung je Umgebung in `layouts.json` im Benutzerdatenordner. Keine Tabs innerhalb eines Felds; mit den Tabs im Hauptbereich (`TabBar.vue`, [ADR 0049](docs/adr/0049-tabs-im-hauptbereich.md)) hat jeder **Workspace-Tab** seine eigene Anordnung.
_Avoid_: Split, geteilte Ansicht, Layout im Deutschen

**Git-Leiste**:
Die eigene Spalte ganz rechts, die sich über Branch und Zustand in der Statusleiste öffnet: Änderungen im Hauptordner, Verlauf des aktuellen Branches als Graph, Diff je Commit und Datei; mit Git Integration dazu die üblichen Git-Schritte (vormerken, committen, Fetch, Pull, Push, Branches, Stashes). Nur im Hauptordner, nicht in Worktrees. Entscheidung in [ADR 0022](docs/adr/0022-git-leiste-liest-und-schreibt.md), Pläne in `.scratch/git/spec.md` und `.scratch/git-integration/spec.md`.
_Avoid_: Git-Seitenleiste (die rechte Seitenleiste ist eine andere)
_English_: Git bar

**Titelzeile**:
Die oberste Zeile jedes Fensters (40 px), die Minimap selbst zeichnet, statt Titelleiste und Menüleiste des Systems: Menü (☰, nicht unter macOS), Knopf der Seitenleiste, Zurück und Vor, Umschalter des Ordners, „Projekt einrichten …“, die Lupe der Suche, der Knopf der rechten Seitenleiste und die Fensterknöpfe des Systems (`titleBarOverlay`; unter macOS die Ampel). Freie Stellen sind Ziehfläche. Entscheidung in ADR 0012, im Code `TitleBar.vue`.
_Avoid_: Kopfzeile (so hieß die frühere Leiste der Umgebung), Header, Titelleiste (die des Systems)
_English_: title bar

**Ribbon** (_English_: ribbon):
Die schmale Leiste links in jedem Umgebungsfenster, die Hauptnavigation: je **Ribbon-Bereich** ein Symbol, unten Einstellungen und Ein-/Ausklappen; ausgeklappt mit Beschriftung. Ein Klick wählt den Bereich, ein Klick auf den gewählten klappt die Seitenleiste ein oder aus. Unten öffnet **Einstellungen** die gleichnamige Seite im Hauptbereich. Das Ausklappen gilt für alle Ordner (`ribbonExpanded`), ebenso die eigene Reihenfolge der Bereiche und welche ausgeblendet sind (`ribbonOrder`, `ribbonHidden`; `src/renderer/src/frame/ribbon-order.ts`); Einstellungen und Ein-/Ausklappen stehen fest. Im schmalen Fenster (bis 760 px) steht es immer eingeklappt und öffnet die Seitenleiste als Schublade über dem Hauptbereich. Eingeklappt tragen Workspace (für die Sessions) und Inbox die Zahl dessen, was dich braucht, auf dem Symbol; ihre Summe steht als Wort in der Titelzeile, ausgeklappt steht unter jedem Namen sein Zähler als Wort (Zählregel in `src/renderer/src/frame/ribbon-counts.ts`). Plan in `.scratch/app-rahmen/specs/seitenleiste.md`.
_Avoid_: Activity Bar, Symbolleiste, Navigationsleiste

**Ribbon-Bereich** (_English_: ribbon area):
Ein Eintrag des Ribbons, ohne eigene Wahl in dieser Reihenfolge: Workspace, Feature Backlog, Inbox, Workflows, Dateien, Worktrees, Studio. Ein ausgeblendeter Bereich fehlt nur im Ribbon; „Gehe zu“, Suche und Kürzel öffnen ihn weiter. Der frühere Bereich Sessions ist im Workspace aufgegangen; ein gemerktes `sessions` gilt als Workspace, in Reihenfolge und Ausblenden fällt es weg. Jeder hat seinen Inhalt in der Seitenleiste und einen Befehl unter „Gehe zu“; alle außer Dateien und Worktrees haben eine Übersichtsseite im Hauptbereich. Die Seitenleiste merkt sich den gewählten je Ordner (`sidebarTabs`), ohne gemerkten gilt Workspace. Öffnet der Hauptbereich die Übersicht eines anderen Bereichs, etwa über „Gehe zu“, die Suche oder Zurück, folgt der gewählte, außer Dateien oder Worktrees sind gewählt. Oben in der Seitenleiste steht die Kopfzeile des Bereichs: sein Name und höchstens seine Aktionen. Im Workspace steht neben dem Namen der aktive Workspace als Text mit Chevron, der den Umschalter mit allen Workspaces öffnet (früher in der Statusleiste); das Plus „Neuer Workspace …“ speichert die aktuelle Anordnung unter neuem Namen als Workspace und macht ihn aktiv (ohne Anordnung ist es aus). Beim Abschnitt Sessions des Workspace, bei Feature Backlog, Inbox, Workflows und Studio führt der Name zur Übersicht, mit einem Pfeil zurück davor, solange ein Eintrag offen ist (`SidebarHeading.vue`, `src/renderer/src/frame/sidebar-heading.ts`). Darunter listet Workspace seine Workspaces (Aktuelle Anordnung, ungespeicherte Ansicht, gespeicherte Ansichten; nicht die Vorlagen), unter dem aktiven eingerückt die Felder seiner Anordnung, und darunter den Session-Baum; Feature Backlog die sichtbaren Features, Inbox zuerst „Braucht dich“ und dann die übrigen Unterhaltungen, Workflows die Workflows mit ihren laufenden Läufen; ein Klick öffnet den Eintrag im Hauptbereich (`SidebarPlaceList.vue`, `src/renderer/src/frame/sidebar-lists.ts`, `src/renderer/src/frame/sidebar-activity-rows.ts`). Auch eine Nutzer-Erweiterung kann Bereiche bringen (`contributes.ribbonAreas`, erweiterungen/29): Sie heißen `<id>.<bereich>`, ihre Liste lädt mit dem Bündel erst beim ersten Öffnen. Im Code `RibbonArea` (`src/shared/ribbon-areas.ts`). Wo der Ribbon gemeint ist, darf es kurz „Bereich des Ribbons“ heißen, nie „Bereich“ allein: Das ist ein Ordner unter `.scratch/` (siehe *Feature*).
_Avoid_: Bereich (allein), Reiter (so hießen die vier Einträge des früheren Umschalters), Tab (das ist ein Eintrag der Leiste über dem Hauptbereich, siehe *Tab*), Ort

**Seite Einstellungen** (_English_: Settings page):
Die Seite im Hauptbereich hinter **Einstellungen** unten im Ribbon und „Gehe zu“ (Cmd+, bzw. Strg+,). Sie zeigt genau einen **Abschnitt**; die Gruppen Allgemein, Dokumente, Anbieter, Inbox (solange die Erweiterung läuft), Autopilot, Workflow, Erweiterungen und MCP-Server haben je einen oder mehrere Abschnitte (Anbieter: Vorgaben, Verbindungen und Diagnose; Workflow: Board, Vorlagen). Der Titel nennt „Gruppe / Abschnitt“, ein Abschnitt nur für den geöffneten Ordner trägt „Dieser Ordner · <Name>“. Solange sie steht, zeigt die Seitenleiste den Filter und ihre **Gliederung**: die Gruppen, die des gezeigten Abschnitts mit ihren Unterpunkten; ohne Gliederung stehen Filter und Auswahlfeld oben auf der Seite. Innerer Zustand (Breiten, gemerkte Bereiche, Darstellungsumschalter) steht nicht darauf. Gruppen und Abschnitte in `src/renderer/src/settings/settings-sections.ts`, die Seite `src/renderer/src/components/settings/SettingsPage.vue` (app-rahmen/84).
_Avoid_: Präferenzen, Optionen, Einstellungsdialog

**MCP-Endpunkt** (_English_: MCP endpoint):
Der lokale HTTP-Zugang zu Minimaps eigenen MCP-Servern für Clients von außen (Claude Code im eigenen Terminal, Codex, Gemini CLI): ein Port auf `127.0.0.1` und `::1` (Vorgabe 47615), ein Pfad je Server (`/mcp/extensions`, `/mcp/inbox`), nur mit dem Token des Rechners. Ab Werk aus, gestartet in der Gruppe „MCP-Server“ der Seite Einstellungen, endet immer mit der App. Sein Zustand als Wort: *aus*, *startet*, *läuft auf Port n*, *Port belegt*, *gestoppt*. Sessions, die Minimap startet, bekommen ihre Server weiter über stdio, nicht über den Endpunkt. Plan in `.scratch/mcp-server/spec.md`.
_Avoid_: MCP-Dienst, Daemon, Gateway, Server (allein, für den Endpunkt)

**Projekteintrag** (_English_: project entry):
Ein Eintrag mit Minimaps eigenem Namen (`minimap-extensions`, `minimap-inbox`) in einer Projektdatei eines Agenten wie `.mcp.json`, der auf den MCP-Endpunkt zeigt: nur HTTP, Port, Token und Ordner über Variablen, kein Pfad, kein Geheimnis. Minimap schreibt ihn nur auf Klick nach einem Diff und entfernt nur ihn wieder ([ADR 0028](docs/adr/0028-eigene-eintraege-in-projektdateien-von-agenten.md)). Sein Zustand als Wort: *nicht eingerichtet*, *eingerichtet*, *abweichend*.
_Avoid_: Installation, MCP-Konfiguration (für die ganze Datei)

**Suche** (_English_: Search):
Das Overlay für die ganze App, geöffnet mit Mod+K oder der Lupe in der Titelzeile: findet Sessions, Tickets, Dateien, Aktionen, Chats und Text im offenen Ordner und führt Befehle aus. Mod+F öffnet sie mit „Sessions“, `/` im Session-Baum ebenso; die Seitenleiste hat kein eigenes Suchfeld mehr. Filter auf Board, Feature Backlog und Inbox sind keine Suche, sie grenzen eine Ansicht ein; dort fokussiert Mod+F den Filter. Plan in `.scratch/suche/specs/app-suche.md`.
_Avoid_: Befehlspalette, Command Palette, Quick Open (in der Oberfläche), Dateisuche für das Ganze

**Studio** (_English_: Studio):
Eine eigene Ansicht im Hauptbereich einer Umgebung mit Tableiste, in der Prototypen in einem eingebetteten Browser laufen; dort markiert der Nutzer Stellen, schreibt Rückmeldungen und übergibt sie als Auftrag an die Session des Prototyps, die in der rechten Seitenleiste steht. Das Studio ist die Kern-Erweiterung `design-studio`, an nach der Vorgabe und abschaltbar; seine Seite und sein Ribbon-Bereich heißen `studio` und stehen in ihren Daten. Die Gastseiten der Chat-Vorschau gehören zum Kern. Interviews, Personas, Ideen und Recherche-Pool sind die Kern-Erweiterung `studio-assistants` (Assistenten des Studios), die das Studio nutzt (`uses`) und ihre Reiter über `design-studio.tabs` beiträgt; der Workflow-Assistent gehört nicht dazu. Plan in `.scratch/design-studio/spec.md`.
_Avoid_: Design Studio (in der Oberfläche), Browser (allein), Workspace

**Prototyp** (_English_: Prototype):
Etwas, das im Studio geöffnet wird: Name, Quelle (eine HTML-Datei im Projekt oder eine lokale Dev-URL) und genau eine zugehörige Session. Abgelegt in `.minimap/studio/prototypes/`. Ein Clickdummy unter `.scratch/<bereich>/prototype/` wird beim ersten Öffnen zum Prototyp.
_Avoid_: Design, Variante, Preview

**Designsystem** (_English_: Design system):
Die verbindliche Gestaltung, nach der Prototypen im Studio entstehen: eine `DESIGN.md` (Tokens im Frontmatter, Leitlinien als Text) mit erzeugter `tokens.css` und einer Musterseite `preview.html`, abgelegt unter `.minimap/studio/design-systems/ds-<id>/` oder mit einer vorhandenen `DESIGN.md` verknüpft. Im Studio ein Prototyp der Art `design-system` mit eigener Session. Eines ist der *Standard* des Projekts; jeder Prototyp ist mit höchstens einem verknüpft. Plan in `.scratch/design-systems/spec.md`.
_Avoid_: Theme, Styleguide, Vorlage

**Artefakt** (Studio, _English_: Artifact):
Etwas, das im Studio als Tab geöffnet, markiert und über Aufträge bearbeitet wird; der Oberbegriff für die Arten `prototype` (**Prototyp**), `design-system` (**Designsystem**), `user-flow`, `architecture` und `decision`. Ein Datensatz `prototypes/pr-<id>.json` mit `kind` und genau einer Session. Flows, Architektur und Entscheidungen sind Markdown mit Frontmatter und Mermaid; Minimap rendert sie mit den IDs der Quelle als Anker. Erfüllt ein **Deliverable**. Plan in `.scratch/studio-methoden/spec.md` (M1–M5).
_Avoid_: Prototyp (für andere Arten als `prototype`), Dokument, Asset

**Methode** (Studio, _English_: Method):
Eine Vorlage, nach der ein **Deliverable** entsteht: Name, Zweck, Disziplin, Phase, erzeugte Artefaktart, Startauftrag mit Platzhaltern, vorgeschlagene Abnahmekriterien und eine Folge benannter Schritte, von denen einzelne als Halt auf den Nutzer warten. Sie führt nichts selbst aus, erteilt keine Rechte und bindet keinen Agenten. Mitgelieferte Methoden kommen aus dem Katalog, eigene liegen eingecheckt unter `.minimap/studio/methods/`. Plan in `.scratch/studio-methoden/spec.md` (M6–M9).
_Avoid_: Skill, Vorlage (allein; das sind die Startvorlagen des Boards), Workflow

**Deliverable** (_English_: Deliverable):
Ein zugesagtes Ergebnis des Studios: was vorliegen soll, wofür und woran die Abnahme erkennbar ist (etwa ein User Flow, ein Designsystem, eine Architekturentscheidung). Ein Ticket der Art `deliverable` unter `.scratch/<bereich>/issues/` mit den Zeilen `**Art:**` und `**Methode:**`; ein oder mehrere Artefakte in `references` erfüllen es. Seine Zustände *beschrieben*, *in Arbeit*, *zur Prüfung*, *abgenommen* und *verworfen* leitet das Studio aus Status und Spalte des Tickets ab. Die Abnahme fixiert je Artefakt den Inhalts-Hash (`**Abgenommen:**`); Umsetzungstickets verweisen mit `**Grundlage:**` darauf. Das Studio-Backlog ist eine Ansicht auf diese Tickets. Plan in `.scratch/studio-methoden/spec.md` (M17–M23).
_Avoid_: Arbeitsergebnis (kollidiert mit dem Ergebnis eines Auftrags), Liefergegenstand, Artefakt (das ist die Datei, die es erfüllt)

**Grundlage geändert** (_English_: Basis changed):
Das Zustandswort an einem **Artefakt**, wenn sich ein Artefakt geändert hat, auf das es sich mit `based_on` stützt, gemessen am Hash, den Minimap in seinem Datensatz merkt. „Übernehmen“ stellt der Session die Änderung als Auftrag zu, „Ignorieren“ lässt den Stand gelten. Wirkt nur eine Stufe weit. Am Umsetzungsticket heißt `**Grundlage:**` dagegen der Verweis auf ein **Deliverable**. Plan in `.scratch/studio-methoden/spec.md` (M13, M15).

**Token-Block** (_English_: Token block):
Der Block `<style data-design-system="ds-…">` mit den `--ds-*`-Variablen eines **Designsystems** in der Quelle eines damit verknüpften Prototyps. Er gehört Minimap: Es ersetzt nur seinen Inhalt, deterministisch und ohne Auftrag, und schreibt ihn nur ohne Session oder bei *frei*, mit `expect` auf den gelesenen Stand; alles außerhalb bleibt, wie es war. Bis dahin steht der Prototyp auf **Tokens warten**. Im Code `src/shared/studio/token-block.ts`, `src/main/studio/token-blocks.ts`.
_Avoid_: Theme-Block, Stilblock

**Tokens warten** (_English_: Tokens waiting):
Das Zustandswort eines Prototyps, dessen **Token-Block** nicht den gültigen Tokens seines **Designsystems** gleicht, weil seine Session nicht *frei* ist oder das Schreiben abgelehnt wurde. Es wird aus der Datei abgeleitet, nicht gespeichert, und endet beim nächsten *frei*. Ungültige Tokens lassen niemanden warten.

**Designsystem geändert** (_English_: Design system changed):
Das Zustandswort an einem Prototyp, wenn die Leitlinien (der Text der `DESIGN.md`) seines **Designsystems** nicht mehr dem Stand entsprechen, den ein „Übernehmen“-Auftrag zuletzt übernahm (der gespeicherte `guidanceHash`); ein eben verknüpfter Prototyp hat noch keinen. „Übernehmen“ stellt dem Agenten die Änderung zu, „Ignorieren“ lässt den Stand gelten. Die Tokens bringt Minimap selbst nach, siehe **Token-Block**.

**Musterseite** (_English_: Preview page):
Die `preview.html` eines **Designsystems**: eine Seite aus seinen Tokens und Komponenten, die das Studio als Prototyp der Art `design-system` zeigt, damit man die Gestaltung sieht, bevor ein Prototyp sie trägt.
_Avoid_: Vorschau (die Vorschau einer Datei), Styleguide

**Rückmeldung** (_English_: Note):
Ein Kommentar zu 1–8 markierten Elementen oder einem Bereich einer Seite im Studio, mit Route, Viewport und Revision. Ihr Review-Status (*offen*, *zur Prüfung*, *erledigt*) gehört dem Nutzer. Eine Datei je Rückmeldung unter `.minimap/studio/notes/`.
_Avoid_: Annotation, Feedback, Kommentar (allein), Marker

**Auftrag** (im Studio, _English_: Request):
Ausgewählte Rückmeldungen mit einer Anweisung, eingefroren in `.minimap/studio/handoffs/<id>.md` und der Session des Prototyps zugestellt, indem Minimap einen kurzen Verweis in ihr Terminal tippt. Der Agent schreibt sein Ergebnis unter `## Ergebnis` in dieselbe Datei. Nicht zu verwechseln mit der Nachrichtenart *Auftrag* der Inbox.
_Avoid_: Handoff, Paket, Batch

**Beleg** (_English_: Evidence):
Eine Aufnahme oder ein geprüftes Ergebnis, womit etwas geprüft wurde. Zwei Orte: Im Studio gehört ein Beleg zu einer Rückmeldung oder einem Auftrag, mit Herkunft, Zeit und Viewport, und liegt lokal in den App-Daten, nicht im Projekt. An einem Abnahmekriterium steht er im Ticket, als eingerückte Zeile `  - Beleg: <art> · <text> · <commit>` unter dem Kriterium (Arten `test`, `befehl`, `screenshot`, `commit`, `manuell`); ihn schreibt die umsetzende Session. Bei geändertem Stand bleibt er nur gültig, wenn Minimap zuverlässig feststellen kann, dass die relevanten Grundlagen unverändert sind. Plan in `.scratch/verified-delivery/spec.md`. Was der Agent nur behauptet, ist eine *Agentennotiz*, kein Beleg.
_Avoid_: Evidenz, Screenshot (allein), Nachweis

**Prüfliste** (_English_: Review list):
Der Abschnitt „Zu prüfen“ ganz oben im *Feature Backlog*: alle Tickets eines Ordners, deren Spalte eine Prüfspalte ist, über alle Features, die älteste Wartezeit zuerst. Die Wartezeit merkt sich Minimap lokal, nicht im Ticket. Plan in `.scratch/pruefliste/spec.md`.
_Avoid_: Review-Queue, Inbox, Warteschlange

**Prüfnotiz** (_English_: Review note):
Eine Notiz zum ganzen Ticket, zu einer Zeile oder zu einem Bereich im Diff. Gespeicherte Notizen gehören zum gemeinsamen *Chat* des Tickets. Erst „Senden“ erzeugt eine *Zustellung*. „Zurückgeben …“ schreibt die ausgewählten Notizen ins Ticket und kann den Chat verknüpfen. Nach der Übergabe bleibt die Notiz bis zur menschlichen Bestätigung nachvollziehbar. Eine gemeldete Korrektur heißt „Bereit zur Prüfung“. Ändert sich die zugehörige Zeile, wird der Zeilenbezug unabhängig davon als „veraltet“ gekennzeichnet. Das *Gespräch der Prüfung* (Modell des Workflows, `ReviewThread`) verbindet Notizen mit einem *Chat*, wenn eine Erweiterung die Fähigkeit `review-threads` anbietet (heute die Inbox). Nicht zu verwechseln mit der *Rückmeldung* im Studio. Plan in `.scratch/aenderungen-pruefen/spec.md`.
_Avoid_: Kommentar (allein), Review-Kommentar, Annotation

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

**Clickdummy-Werkbank**:
Das Werkzeug unter `scripts/clickdummy/`, mit dem Clickdummies aus den echten Vue-Komponenten, Stores, Texten und Stilen der App entstehen, mit dem falschen Transport und den Beispieldaten von `npm run dev:web`. Ein Clickdummy ist ein Einstieg `.scratch/<bereich>/prototype/<thema>/main.ts` mit `mountClickdummy` aus dem Kit; das Panel „Prototyp“ zeigt Zustände, Randfälle, Lastdaten und das Protokoll der Schreibzugriffe. `npm run clickdummy -- <bereich>/<thema>` öffnet ihn mit Neuladen, `npm run clickdummy:build -- <bereich>/<thema>` baut ihn als eine HTML-Datei. Kein Produktfeature: `src/` importiert nie daraus. Ein Entwurf als `.vue` zieht beim Bau des Tickets nach `src/` um. Rezept `docs/howto/clickdummy.md`, Plan `.scratch/user-interface/specs/clickdummy-werkbank.md`.
_Avoid_: Storybook, Komponentenkatalog, Prototyp-Feature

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

**Verbindung**:
Ein Client des Hauptprozesses, der über den Vertrag spricht: ein Fenster oder der Erweiterungs-Host, später auch ein lokaler Client (ADR 0024). Jede Route bekommt ihren Absender als Verbindung; ihre Kennung vergibt der Hauptprozess. Was nur ein Fenster kann (Fokus, Kontextmenü, Systemdialog, Zwischenablage, Terminals), verlangt die Verbindung eines Fensters. Welche Arten einen Eintrag des Vertrags rufen dürfen, nennt er mit `clients` (ohne Angabe nur Fenster); jede andere weist der Router ab. Im Code `Connection` mit `ConnectionId`, beim Fenster `WindowConnection` (`src/main/ports/connection.ts`).
_Avoid_: Seite (als Absender), Client (allein), Socket

**Bereich einer Verbindung** (beim Fenster: **Fenster-Bereich**):
Alles, was eine Verbindung im Hauptprozess belegt: Terminals, Datei-Wächter, Vorschau, die Dateiliste der Suche, Abos, Reservierungen beim Starten und Fortsetzen. Schließt die Verbindung, endet der Bereich und mit ihm alles darin. Bei einem Fenster heißt das: Es schließt, lädt neu oder die Seite stürzt ab; nur die Shells überstehen das Neuladen und gehören dann dem neuen Bereich derselben Verbindung: Terminals und Shells gehören der Kennung der Verbindung, nicht der Nummer der Seite, und die Kennung bleibt beim Neuladen gleich. Neu laden kann nur ein Fenster. Im Code `ConnectionScope`, nach der `ConnectionId`.
_Avoid_: Fenster-Kontext, Session (die ist etwas anderes)

**Job** (der E2E-Suite):
Eine Aufgabe, für die ein Entwickler Minimap einsetzt, als Job-Story „Wenn …, will ich …, damit …“, etwa „Mit einer Session arbeiten“. Zwölf Jobs bilden den Katalog in `docs/e2e-teststrategie.md`; je Job ein Ordner `tests/e2e/jobs/<NN>-<job>/` mit `job.md`. Ein Job hängt nicht an Ansichten oder Tickets. Siehe ADR 0022.
_Avoid_: Feature, Bereich (der ist ein Ordner unter `.scratch/`), Auftrag (das ist der Hintergrund-Job von Claude Code)

**Use Case** (der E2E-Suite):
Ein abgegrenzter Weg, einen *Job* zu erledigen, mit Auslöser und Ergebnis. Im Code eine Datei `<use-case>.e2e.mjs` mit `test.describe('<Job> › <Use Case>')`.
_Avoid_: Szenario, Fall

**Journey**:
Ein Durchlauf eines *Use Case* mit fester Ausgangslage, vom Auslöser des Nutzers bis zum sichtbaren Ergebnis, über mindestens eine echte Grenze (Fenster, IPC, Dateisystem, PTY). Im Code ein `test(…)`, benannt nach dem Ergebnis, mit höchstens zwölf `test.step`. Was keine Grenze überquert, ist keine Journey, sondern ein Unit- oder Komponententest.
_Avoid_: E2E-Fall (so hießen die Tests vor der Ordnung nach Jobs, ADR 0022), Flow, Szenario

**Kurze ID**:
Die ID, unter der Claude Code eine Session im Hintergrund für `claude attach`, `stop` und `rm` führt, etwa `0b2bcfa8`. Die volle ID (`SessionId`) nennen Transkripte und `claude agents`; die kurze nur Sessions im Hintergrund. Im Code `AttachId`, geprüft nur im Adapter `adapters/claude-cli/`.
_Avoid_: Attach-ID, Job-ID

**Ticket (der Vorschau)**:
Ein zufälliger, nicht erratbarer Wert (32 Bytes als Hex), den der Hauptprozess für ein *Feld* eines Fensters und die HTML-Datei darin ausstellt. Die Adresse des Rahmens der HTML-Vorschau (`minimap-preview://<Ticket>/?v=<Version>`) nennt nur das Ticket, keinen Pfad; wer es nicht kennt, bekommt nichts. Laden lässt sich nur die zuletzt ausgegebene Version. Es gilt, solange dieses Feld diese Datei zeigt, und endet mit dem Wechsel der Datei, mit dem Feld und mit dem Fenster-Bereich. Im Code `PreviewTicket` (`shared/preview-frame.ts`), ausgestellt in `preview-tickets.ts`. Nicht zu verwechseln mit einem Ticket des Workflow-Boards, der Markdown-Datei unter `.scratch/<Bereich>/issues/`. Siehe ADR 0018.
_Avoid_: Token, Schlüssel

**Erweiterung**:
Ein Paket, das Minimap über die Plugin-API Befehle, Seiten, Reiter, Felder, Einstellungen, Texte und eigene Logik hinzufügt: ein Ordner mit `extension.json` und fertigen Bündeln, oder nur Manifest und Dateien. Erweiterungen liegen eingebaut, in den Nutzerdaten oder im Repository unter `.minimap/extensions/`; die aus den Nutzerdaten und dem Repository starten erst nach der Vertrauensfrage, die eine für das ganze Profil, die andere für den Ordner. Im Code heißen beide im Register `Plugin` (`src/shared/plugins/`): eine *Kern-Erweiterung* aus `definePlugin`, eine aus den Nutzerdaten oder dem Repository (Nutzer-Erweiterung) aus ihrem `ExtensionManifest` (`src/shared/extension-api/`) mit `manifestToPlugin` (`origin: 'user'`); ihr Bündel bleibt `defineExtension` mit der API v1 `ExtensionApi`. Siehe ADR 0021 und `.scratch/erweiterungen/`.
_Avoid_: Plugin (in der Oberfläche, wegen der Plugins von Claude Code), Add-on, Modul, Feature (das ist ein Bereich unter `.scratch/`)
_English_: Extension. _Not_: Plugin, Add-on

**Ansicht** (Oberfläche):
Ein Inhalt, den eine Erweiterung anmeldet und den der Rahmen in einer Region zeigt: in der linken Leiste, im Hauptbereich (als Seite oder Feld) oder in der rechten Leiste. Jede Ansicht hat eine Typ-ID `<erweiterung>.<name>` und steht im Ansichtsregister; Statuswörter und Dialoge sind keine Ansichten. Titel und Status ihres Inhalts nennt die Ansicht, der Rahmen zeichnet beides. Siehe ADR 0060; geplant im Plan „App-Rahmen als reine Hülle“ (`.scratch/oberflaechen-architektur/specs/app-rahmen-als-huelle.md`), noch nicht gebaut.
_Avoid_: Seite (die ist eine Ansicht im Hauptbereich), Panel, Widget
_English_: view

**Region**:
Ein fester Platz des Rahmens, an dem Erweiterungen beitragen: Ribbon, linke Leiste, Hauptbereich, rechte Leiste, Statusleiste, Titelzeile, Überlagerungen, Stapel des Fensters. Titelzeile und Stapel des Fensters nehmen nur Beiträge von Kern-Erweiterungen und nur für das, was dort heute steht (im Stapel die Freigabe-Anfragen und der leise Vorschlag eines Agenten); das Raster mit seinen Kacheln ist keine Region, sondern eine Ansicht der Sessions. Was auch ohne geöffnete Umgebung gilt (Whiteboard, Konten), kommt aus einer eigenen kleinen Liste nur für Kern-Erweiterungen. Die Menge ist geschlossen. Siehe ADR 0060; geplant im selben Plan, noch nicht gebaut.
_Avoid_: Bereich (der ist ein Ordner unter `.scratch/` oder ein Ribbon-Bereich), Slot, Zone
_English_: region

**Kern-Erweiterung**:
Eine eingebaute Erweiterung, die mit Minimap kommt und in der festen Liste des Kerns steht, etwa die Inbox oder das Design-Studio (`design-studio`). Im Code `Plugin` aus `definePlugin` (nur Kern; Nutzer-Erweiterungen entstehen mit `manifestToPlugin`); ihr Haupt-Teil läuft im Hauptprozess, nutzt die API v1 wie Nutzer-Erweiterungen und dazu intern `core` (`@internal`, eine benannte Ausnahme von Q8 mit Erlaubnisliste, `tests/lint/core-glieder.test.ts`) und startet beim ersten Gebrauch; ihr Renderer-Teil hat keine Fabriken mehr, ein Befehl nennt mit `opens`, was er öffnet (erweiterungen/19). Optionale Kern-Erweiterungen lassen sich in den Einstellungen abschalten; Sessions, Terminal, Explorer, Board, Rahmen und Einrichtung gehören heute zum Kern selbst und sind keine. Mit ADR 0060 werden die Fachbereiche feste Kern-Erweiterungen (nicht abschaltbar, wie Git); Rahmen und Einrichtung bleiben Kern (geplant).
_Avoid_: Core-Plugin, eingebautes Plugin
_English_: Core extension

**Fähigkeit**:
Ein Dienst mit fester Schnittstelle, den der Kern erklärt (`src/shared/capabilities/`) und nutzt, wenn eine Erweiterung ihn anbietet: `message-delivery`, `agent-directory`, `worktree-view`, `review-threads`, `inbox-chats`. Der Kern kennt keinen Anbieter; er fragt `capabilities.get('<name>')`. Eine Erweiterung nennt sie in den Daten bzw. im Manifest unter `capabilities` und gibt die Umsetzung im Teil bzw. Bündel. Anders als ein *Beitrag* (viele, addiert) folgt sie einer Regel: ein Anbieter (der erste der Liste, die übrigen „stehen zurück“) oder viele. Anders als ein *Dienst* aus `uses` gehört sie dem Kern, nicht einer Erweiterung. Jede Methode antwortet mit einem Ergebnis (`{ value }` oder ein Grund, `unavailable` immer dabei). Nutzer-Erweiterungen bieten Haupt-Fähigkeiten über den Erweiterungs-Host an (heute nur `message-delivery`); erreicht ein Aufruf ihn nicht, gilt `unavailable`. Nicht zu verwechseln mit `capability_profile`, den Rechten eines **Agentenprofils**.
_Avoid_: Haken, Hook, Slot
_English_: Capability

**Erweiterungs-Host**:
Der eine Hilfsprozess (`utilityProcess`), in dem die Haupt-Teile aller Nutzer-Erweiterungen laufen. Stürzt er ab, startet die App ihn einmal neu und schaltet danach die fehlerhafte Erweiterung ab. Im Renderer heißt der Teil, der Beiträge einsetzt, ebenfalls Host, ist aber kein Prozess.
_Avoid_: Plugin-Host, Sandbox (er ist keine)
_English_: Extension host

**Entwicklermodus** (der Erweiterungen):
Die Kern-Erweiterung „Erweiterungs-Entwicklung“ (`extension-development`, erweiterungen/32), standardmäßig aus: Ist sie an, ist der Entwicklermodus an (kein eigener Schalter mehr), und ihr Abschnitt unter ihrer Zeile in Einstellungen › Erweiterungen trägt den **Entwicklungsordner**, den der Nutzer im Ordnerdialog wählt: genau der Ordner einer Erweiterung (`.minimap/extensions/<id>` oder `userData/extensions/<id>`, mit `extension.json`), nie ein Ordner mit mehreren Repos oder Erweiterungen. Solange sie läuft, lädt diese eine Erweiterung ohne Vertrauensfrage (die Ausnahme bietet sie als Fähigkeit `trust-exemption` an, die nur eine Kern-Erweiterung anbieten darf; abgeschaltet gilt die Frage sofort wieder), trägt „Neu laden“, und die Werkzeuge „extensions“ dürfen sie neu laden und ihren Zustand lesen. Den Werkzeugsatz „extensions“ bekommt eine Session nur von ihr, als Anbieter der Fähigkeit `session-tools`. Im Fenster eines Ordners startet von dort die Session-Vorlage „Neue Erweiterung“; ihren Ordner wählt der Nutzer danach selbst. Im Code `src/main/ipc/plugins/extension-development/` (`ExtensionDevelopment`, Gateway der Werkzeuge), Doku in `docs/erweiterungs-api.md`.
_Avoid_: Debug-Modus, Entwickleroptionen
_English_: Developer mode, development folder

**Ereignis**:
Eine Meldung des Kerns, dass etwas geschah, etwa `session.status-changed` oder `ticket.moved`: ein Eintrag des Vertrags mit Schema, der nur Kennungen und Wörter aus geschlossenen Mengen trägt. Fenster, Erweiterungen und später die CLI abonnieren Ereignisse, eingreifen können sie damit nicht; gehandelt wird über Befehle. Eine Kern-Erweiterung erklärt ihre eigenen Ereignisse in ihrer Einheit unter `<id>.*` (etwa `inbox.message-received`); sie gehören zum selben Katalog, solange sie läuft (ADR 0033). Eine Nutzer-Erweiterung darf eigene Ereignisse unter `ext.<id>.*` senden (ADR 0027).
_Avoid_: Hook (greift ein), Notification (ist eine Meldung an den Nutzer)
_English_: Event

**Eingriff**:
Die Antwort eines **Eingreifers** vor einem Lauf oder einer Aufgabe eines Workflows: erlauben, erklärte Felder ändern (Eingaben, Prompt, Commit-Nachricht, Grenzen nur enger) oder mit einem erklärten Grund ablehnen. Anders als ein **Ereignis** kommt er vorher und hält den Schritt an, bis die Antwort da ist, höchstens 5 s; fällt er aus, hält der Lauf an („Prüfung ausgefallen“). Jeder Eingriff steht im Laufjournal (architecture/136).
_Avoid_: Hook, Abfangen, Veto
_English_: Intervention

**Eingreifer**:
Eine Erweiterung, die vor Lauf (`run`) oder Aufgabe (`task`) eines Workflows gefragt wird: eine Kern-Erweiterung über `scope.workflows.intercept`, eine Nutzer-Erweiterung im Haupt-Teil über `api.workflows.intercept`, nur für Ebenen und Gründe, die sie unter `intercepts` erklärt. Gefragt wird der Reihe nach, erst die Kern-Erweiterungen, dann die Nutzer-Erweiterungen; die Liste der Erweiterungen zeigt „greift in Workflows ein“.
_Avoid_: Interceptor (im deutschen Text), Middleware
_English_: Interceptor

**Journal der Ereignisse**:
Die Dateien unter den Nutzerdaten (`events/`, eine je Tag), in die der Kern jedes Ereignis schreibt, höchstens 7 Tage und 50 MB. Wer etwas verpasst hat, liest ab einem *Cursor* nach, der `id` des letzten Ereignisses, das er sah; die CLI liest es auch ohne laufende App. Hilfe für Integrationen, keine Quelle der Wahrheit.
_Avoid_: Event-Log, Audit-Log
_English_: Event journal
