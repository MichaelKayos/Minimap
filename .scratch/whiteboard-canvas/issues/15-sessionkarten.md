# 15: Sessions im Rahmen bedienen

**What to build:** Mehrere bestehende Sessions in einem Rahmen verknüpfen, ihren Fortschritt verfolgen, Rückfragen beantworten und verfügbare Aktionen im Inspektor ausführen.

**Type:** task

**Blocked by:** 04, 09

**Status:** ready-for-agent

Plan: [whiteboard-canvas/spec.md](../spec.md), Entscheidungen 4, 12, 18, 36.

## Abnahmekriterien

- [ ] Karten zeigen Titel, Anbieter, Aufgabe, Statuswort und letzte verfügbare Ausgabe. Dieselbe Session hat in allen Ansichten denselben Stand.
- [ ] Im Inspektor bleibt die Eingabe bei neuer Ausgabe und Auswahlwechsel erhalten. Rückfragen sind über die Inbox und die Karte erreichbar. Eine Antwort erledigt dieselbe Rückfrage in beiden Ansichten.
- [ ] Nur die von der Session unterstützten Aktionen sind bedienbar. Öffnen, Kopieren oder Entfernen einer Karte startet und beendet keine Session. Es gibt keinen zweiten schreibenden Prozess.
- [ ] Projektboards und Vorlagen speichern keine privaten Ausgaben, Nachrichten oder Zugangsdaten. Ein fehlender Zugriff bleibt als solcher sichtbar.

## Comments

[Beispiel](../../whiteboards/prototype/bibliothek/clickdummy.html#sessions) · [Sessions](../../sessions/spec.md) · [Inbox](../../agent-inbox/spec.md)

15.12.2026 · Übergabe an den Autopilot. Sessionkarten über bestehende Steuerung und Inbox.
