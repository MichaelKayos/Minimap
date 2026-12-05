# 07: Dateien aus dem Explorer am Ticket referenzieren

**What to build:** Eine Datei aus dem Explorer kann auf das offene Ticket gezogen werden. Die Ticket-Details bieten außerdem eine Dateiauswahl und eine Liste der Referenzen. Siehe [Clickdummy](../prototype/clickdummy.html).

**Blocked by:** 03, 06

**Status:** ready-for-agent

## Abnahmekriterien

- [ ] Der Explorer bleibt beim geöffneten Ticket bedienbar und das Ticket zeigt während des Ziehens sein Ablageziel. Dateiauswahl funktioniert auch per Tastatur.
- [ ] Referenzen werden als relative Pfade in `references` gespeichert. Mehrfaches Hinzufügen erzeugt nur einen Eintrag. Pfade außerhalb der Umgebung werden abgewiesen.
- [ ] Eine Referenz lässt sich in der Dateivorschau öffnen oder aus dem Ticket entfernen. Fehlende Dateien werden erkennbar angezeigt.
- [ ] Die bestehenden Ziehziele für Terminal und geteilte Ansicht bleiben benutzbar.

## Comments
