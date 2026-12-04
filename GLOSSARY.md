# Minimap

Minimap (working name: Session-App) is a private desktop app (macOS now, Windows later) for viewing, starting, and working with local Claude Code sessions inside one project folder.

## Language

**Umgebung**:
Ein einzelner Projektordner, den die App öffnet. Ein App-Fenster zeigt genau eine Umgebung.
_Avoid_: Workspace, Projekt, Repo

**Session**:
Eine lokale Claude-Code-Unterhaltung, die in einer Umgebung gestartet wurde, egal ob aus der App oder von außerhalb.
_Avoid_: Agent, Chat, Konversation

**Subagent**:
Ein Helfer, den eine Session für eine Teilaufgabe startet. Er gehört immer zu genau einer Session.
_Avoid_: Agent (allein), Task

**Fremde Session**:
Eine Session, die außerhalb der App gestartet wurde, etwa in einem anderen Terminal.
_Avoid_: externe Session

**Status**:
Was eine Session gerade tut, aus deiner Sicht. Es gibt genau vier: *braucht dich* (sie kann ohne dich nicht weiter, etwa wegen einer Erlaubnis oder Frage), *frei* (sie ist fertig und wartet auf deine nächste Nachricht), *läuft* (sie arbeitet, du musst nichts tun) und *beendet*. Der Status ist unabhängig vom Ort.
_Avoid_: wartet auf dich, idle, busy

**Subagent-Status**:
Was ein Subagent gerade tut. Es gibt genau drei: *läuft*, *fertig* und *unbekannt* (die App kann es nicht feststellen). Ein Subagent braucht dich nie direkt; das tut nur seine Session. Die Wörter unterscheiden sich bewusst vom Status einer Session.
_Avoid_: frei, beendet, braucht dich (für Subagents)

**Ort**:
Wo eine Session gerade läuft: in der App, im fremden Terminal, im Hintergrund oder nirgends (beendet). Der Ort ist unabhängig vom Status.
_Avoid_: Modus, Quelle

**Herkunft** (_English_: Origin):
Aus welcher Oberfläche eine Session gestartet wurde: *App* (Claude Desktop), *VS Code* oder *CLI*. Sie steht im Transkript (`entrypoint`) und ist darum auch bei beendeten Sessions bekannt. Die Herkunft ist unabhängig von Ort und Status. Bei Hintergrund-Sessions kommt der Ort als Zusatz dazu („CLI · Hintergrund“). Die Oberfläche nennt die Herkunft; Anhängen, Umbenennen und Übernehmen hängen weiter vom Ort ab.
_Avoid_: Quelle, Client

**Übernehmen**:
Eine noch laufende fremde Session in die App holen. Es bleibt dieselbe Session, sie wird nicht neu gestartet.
_Avoid_: Fortsetzen, Attach, Mitschreiben

**Fortsetzen**:
Eine beendete Session weiterführen.
_Avoid_: Übernehmen, Resume

**Beenden**:
Eine laufende Session aufhören lassen. Ihre Unterhaltung bleibt erhalten und kann fortgesetzt werden.
_Avoid_: Stoppen, Kill, Schließen
