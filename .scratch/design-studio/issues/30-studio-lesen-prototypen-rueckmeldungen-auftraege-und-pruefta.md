# 30: Studio lesen: Prototypen, Rückmeldungen, Aufträge und Prüftab

**What to build:** Prototypen, Rückmeldungen, Aufträge mit Zustelljournal, der Stand der Prüftab-Freigabe und das Dev-Browser-Ziel einer Session sind über Fenster, CLI und MCP lesbar.

**Type:** task

**Blocked by:** agenten-zugriff/54, agenten-zugriff/38, workflow-board/68

**Status:** ready-for-agent

Plan: [Zielarchitektur](../../architecture/specs/zielarchitektur.md) · Schritt 9 · Entscheidungen 76, 127, 97, 107

**Anforderungen:** A2, A4, A5

Einträge (6): `studio.show`, `studio.resolveSource`, `studioNotes.show`, `studioHandoffs.show`, `studioCheck.show`, `studioDev.target`. Einordnung je Eintrag: [Tabelle](../../architecture/research/einordnung/c-studio.md), Gruppe ST-1. `studio.resolveSource` nennt den Arbeitsordner der zugeordneten Session, `studioDev.target` auch, ob der Agent der Session das Werkzeug „studio“ hat. Die `ecs.*`-Operationen und die Tickets studio-ecs/33 und 35 stehen bei 33.

## Abnahmekriterien

- [ ] Jeder Eintrag der Gruppe ist eine Operation des Katalogs mit Wirkung, Stufe und Antwortform aus der Tabelle, oder er fällt auf die dort genannte Operation. Die Route des Fensters ruft denselben Handler durch das Tor; die CLI liefert gegen einen Kern ohne Fenster dasselbe Ergebnis.
  - Prüfung: standard · Test je Operation: ein Handler, Fenster und CLI, gleiche Antwort · manual
- [ ] Vor dem Bau ist je Eintrag am Dienst bestätigt, dass Einordnung und Stufe der Tabelle stimmen. Jede Abweichung steht mit Grund unter `## Comments`, und die Tabelle ist nachgeführt.
  - Prüfung: critical · Kommentar im Ticket; geänderte Zeilen der Tabelle im Diff · manual
- [ ] Jede Operation nimmt die Umgebung vom Aufrufer oder als Argument (agenten-zugriff/54), läuft ohne Fenster und berührt nur Daten dieses Ordners.
  - Prüfung: critical · Test im Zusammenbau ohne Fenster und mit zwei Ordnern · manual
- [ ] Ein Aufrufer unter der Stufe der Tabelle wird mit einem geschlossenen Grund abgewiesen; keine Antwort enthält ein Geheimnis (Schlüssel, Token).
  - Prüfung: standard · Test je Art von Aufrufer und Stufe · manual
- [ ] Was heute nur als Ereignis antwortet, antwortet als Ergebnis oder als Strom mit Momentaufnahme; ein Paar aus Beobachten und Abbestellen wird ein Strom.
  - Prüfung: standard · Test je betroffener Operation · manual
- [ ] `studioCheck.show` gilt je Fenster und ab `view`: Die Operation braucht ein Fenster und antwortet ohne Fenster mit `no-window`.
  - Prüfung: standard · Test im Zusammenbau ohne Fenster · manual

## Comments
