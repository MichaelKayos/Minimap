# Ein PluginService je Profil

1. Januar 2027 · Angenommen durch die Nutzerentscheidungen E414 bis E417 zum Folgeinkrement von PR 30. Ergänzt [ADR 0021](0021-eine-plugin-api-fuer-kern-und-nutzer.md) und [ADR 0060](0060-app-rahmen-als-reine-huelle.md).

## Anlass

Der Hauptprozess kann eine Kern-Erweiterung beim ersten Gebrauch verlieren, obwohl ihr Schalter weiterhin auf „an“ steht. Auf dem Stand `8e099c6d12` berechnet der Nutzer-Host seine Abhängigkeiten aus diesen Schaltern. Zwei Ordner können außerdem verschiedene Instanzen mit derselben ID enthalten. Ein Fenster, das nur die ID beobachtet, kann dabei einen alten Beitrag weiterverwenden.

## Entscheidung

Der Kern baut einen PluginService je Profil auf, auch ohne Fenster. Er führt die Verfügbarkeit der Kern-Erweiterungen und den Aktivierungsstand der Nutzer-Hauptteile zusammen. Die ID bezeichnet die Erweiterung, der bestehende Instanzschlüssel bezeichnet zusätzlich ihren Geltungsbereich. Eine Meldung gilt nur für die aktuelle Hostverbindung und eine zugeordnete Instanz.

Die Einstellungen besitzen die gewünschte Schaltung. Der Schalter im Kern verwaltet die Bereiche und ihre Reihenfolge. Die Aufsicht besitzt Hostprozess, Fehler und Wiederanlauf. Der Host führt fremden Code aus. Jedes Fenster verwaltet die eigenen Komponenten. Lesen löst keine Aktivierung aus. Der Dienst speichert keinen zweiten Schalter und gibt keine zusätzlichen Rechte.

Ein Hauptteil gilt als registriert, nach der Zuordnung als startbereit und nach erfolgreichem Start als aktiv. Der Kern bestätigt den Start seiner eigenen Hauptteile. CLI und MCP erhalten über `plugins.list` mit Leserecht die Kern-, Profil- und Projektansicht des gewählten Ordners. Die Antwort enthält weder Pfade noch Instanzschlüssel.

Ein Fenster sendet über `app.switchPlugin` die ID und die Aktion. Der Dienst prüft feste Erweiterungen, laufende Arbeiten und vor dem Schreiben erneut die gewählte Instanz. Während der Rückfrage lehnt er weitere Schaltaufträge ab. Nur die Einstellungen schreiben die Wahl. Über `settings.set` lässt sich keine Schalterliste mehr ersetzen. Einschalten erteilt kein Vertrauen.

## Abwägung und Folgen

Die bisherige Aufteilung lässt einen Startfehler für abhängige Nutzer-Erweiterungen unsichtbar. Eine reine Leseansicht kann ihn anzeigen, veranlasst aber keinen erneuten Abgleich. Der Dienst löst diesen Abgleich bei geänderter Verfügbarkeit aus. Dafür müssen die Laufzeiten Änderungen melden und beim Abbau ihre Bindungen lösen.

Beim Neustart gehen aktive Zustände verloren. Erst die bestätigte Aktivierung im neuen Lauf stellt sie wieder her. Fenster bekommen den Stand über die bestehende Liste und ein typisiertes Zustandsereignis. Ein Ausfall ändert die Nutzerwahl nicht. Der Zugang zu Funktionen bleibt beim Tor und bei den deklarierten Fähigkeiten. Die [Umsetzung und Abnahme](../../.scratch/architecture/specs/plugin-service.md) ordnet die vorhandenen Tickets zu.
