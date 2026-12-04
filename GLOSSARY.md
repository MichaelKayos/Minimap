# Minimap

Minimap (working name: Session-App) is a private desktop app for macOS and Windows for viewing, starting, and working with local Claude Code sessions inside one project folder.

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

## Für Entwickler

**Fenster-Bereich**:
Alles, was eine geladene Seite eines Fensters im Hauptprozess belegt: Terminals, Datei-Wächter, Vorschau, die Dateiliste der Suche, Reservierungen beim Starten und Fortsetzen. Schließt das Fenster, lädt es neu oder stürzt die Seite ab, endet der Bereich und mit ihm alles darin. Im Code `WindowScope`.
_Avoid_: Fenster-Kontext, Session (die ist etwas anderes)

**Kurze ID**:
Die ID, unter der Claude Code eine Session im Hintergrund für `claude attach`, `stop` und `rm` führt, etwa `0b2bcfa8`. Die volle ID (`SessionId`) nennen Transkripte und `claude agents`; die kurze nur Sessions im Hintergrund. Im Code `AttachId`, geprüft nur im Adapter `adapters/claude-cli/`.
_Avoid_: Attach-ID, Job-ID
