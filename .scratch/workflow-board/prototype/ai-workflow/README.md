# Workflow-Board ausprobieren

[Clickdummy öffnen](clickdummy.html). Die HTML-Datei läuft direkt in einem Desktop-Browser. Über **Features** erreichst du die Übersicht. **Workflow konfigurieren → Ticket-Ordner** bietet die Ordnerauswahl, die Lesefreigabe und das erneute Einlesen.

1. Wähle den Ordner `.scratch` dieses Repos oder den konfigurierten Basisordner. Der Browser fragt nach Lesezugriff. Wenn die Freigabe gespeichert ist, lädt der Clickdummy die aktuellen Dateien beim nächsten Öffnen. **Zugriff erlauben** bestätigt eine vom Browser erneut verlangte Freigabe.
2. Öffne ein Feature und dann ein Ticket. Wähle **Markdown**, um die Quelldatei zu sehen. Ziehe eine Datei aus dem Explorer ins Ticket oder füge sie über **Datei auswählen** hinzu.
3. Öffne **Session starten** und prüfe den vorgeschlagenen Auftrag. Der simulierte Start zeigt die zugehörige Kachel im Raster.
4. **Neues Feature** kann im freigegebenen Ordner eine echte `spec.md` und einen Unterordner `issues/` anlegen. Für diesen Schritt einen eigenen Testordner wählen, wenn du nur ausprobieren willst.

Kartenbewegungen, Abnahmen und Session-Starts laufen im Clickdummy mit temporärem Zustand. Der Schreibzugriff wird beim Anlegen eines echten Features separat angefragt. Für das automatische Einlesen ist eine speicherbare Ordnerfreigabe nötig. Eine reine Dateiauswahl liest die gewählten Dateien einmal ein.

Die [Spezifikation](../../specs/ai-workflow.md) beschreibt die App-Integration. Die [Karte](../../specs/ai-workflow-map.md) verweist auf die Umsetzungstickets.
