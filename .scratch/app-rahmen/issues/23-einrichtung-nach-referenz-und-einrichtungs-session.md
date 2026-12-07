# 23: Einrichtung nach der Referenz und Einrichtungs-Session

**What to build:** Die Einrichtung aus app-rahmen/22 legt alles an, was ein Ordner für die Arbeit mit Minimap braucht, nach dem Vorbild dieses Repos (`CLAUDE.md`, `docs/agents/`, `docs/adr/`, ein erstes Feature). Beim ersten Öffnen eines nicht eingerichteten Ordners geht der Dialog von selbst auf. Danach startet auf Wunsch eine Einrichtungs-Session, die den Nutzer befragt und prüft, ob alles zum Arbeiten mit der App und ihrem Workflow passt.

**Type:** task

**Blocked by:** 22

**Status:** claimed

## Abnahmekriterien

- [ ] Beim ersten Öffnen eines Ordners ohne `.minimap/setup.json` geht der Dialog „Projekt einrichten“ von selbst auf, einmal je Ordner (gemerkt im Benutzerdatenordner). Danach bleiben Hinweis und Menüeintrag; ist der Hinweis ausgeblendet, geht der Dialog nicht von selbst auf. Ohne Bestätigung wird weiterhin nichts geschrieben.
- [ ] Die eingebauten Vorlagen bilden `docs/agents/issue-tracker.md`, `triage-labels.md`, `domain.md` und den Abschnitt „Agent skills“ der `CLAUDE.md` dieses Repos vollständig nach, allgemein gehalten: ohne Minimap-eigene Bereiche, ohne Sprachregel, in de und en.
- [ ] Die Einrichtung legt `docs/adr/README.md` an, wenn es fehlt.
- [ ] Hat der Ticket-Ordner noch kein Feature, legt die Einrichtung ein erstes Feature („Erste Schritte“ / „Getting started“) mit `spec.md` und dem Ticket `01` „Einrichtung prüfen“ an, damit das Board nicht leer ist. Gibt es schon ein Feature, entsteht keins.
- [ ] Der Dialog hat den Haken „Danach eine Einrichtungs-Session starten“, vorbelegt an. Mit Haken startet nach erfolgreicher Einrichtung eine Session mit einem eingebauten Auftrag (Platzhalter Projektname und Ticket-Ordner), der den Nutzer Frage für Frage befragt und die Einrichtung prüft und ergänzt. Der Auftrag lässt sich wie die übrigen Vorlagen im Benutzerdatenordner ersetzen.
- [ ] Unit-Tests für die neuen Inhalte und Pfade, das erste Feature und den Auftrag; E2E: Dialog geht von selbst auf, und mit Haken startet die Einrichtungs-Session.
- [ ] `GLOSSARY.md` und `docs/agents/issue-tracker.md` beschreiben die Einrichtungs-Session und die neuen Dateien.

## Entscheidungen

- **Auslöser:** Der Dialog geht beim ersten Öffnen von selbst auf (vorbelegt, ein Klick zum Bestätigen). Hinweis und Menü bleiben. Nie ohne Bestätigung (wie in 22).
- **Einrichtungs-Session:** Haken im Dialog, vorbelegt an, wie „Gleich eine Session starten“ bei „Neues Feature“.
- **Inhalte:** vollständige allgemeine Kopie der Referenz in `docs/agents/` dieses Repos, dazu `docs/adr/` und ein erstes Feature.
- **Ticket:** eigenes Ticket; 22 bleibt, wie es gebaut ist, in der Nachprüfung. Gleicher Branch und PR #25.

## Comments
