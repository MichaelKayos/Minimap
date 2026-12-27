# 63: Gemeinsame Index- und CRUD-Ansichten für das Studio

**What to build:** Entwürfe, Features und Prototypen über denselben Listen- und Detailaufbau verwalten. Die Sidebar zeigt pro Abschnitt nur Favoriten und „Alle anzeigen“.

**Type:** prototype

**Status:** needs-info

[I24–I27](../spec.md) · [Komponentenvertrag](../specs/index-und-verwaltung.md) · [Beispielbestand](../../design-studio/prototype/produktstudio-gesamt/clickdummy.html?bestand=gross#interviews)

## Abnahmekriterien

- [ ] Ohne Suchbegriff zeigt jeder Abschnitt nur seine aktiven Favoriten und „Alle anzeigen“. Der Index bleibt auch ohne Favoriten erreichbar.
- [ ] „Alle anzeigen“ öffnet auch bei leerem Bestand den typgebundenen Index. Suche, Sortierung, Favoriten- und Archivfilter funktionieren für alle drei Arten.
- [ ] Der Name öffnet die Details, „Öffnen“ das Werkzeug. Beim Feature öffnet der Name die Arbeitsfläche und „Verwalten“ die Details. Die Detailansicht zeigt die Beziehungen und führt zur Bearbeitung. Der Rückweg erhält den Listenkontext.
- [ ] „In Feature umwandeln“ ist im Interview und in den Entwurfsdetails erreichbar. Das neue Feature erhält den Stern automatisch. Der Entwurf verschwindet. Gespräch, Name, Notiz und offene Antwort bleiben erhalten. Erst der ausdrückliche Research-Start legt einen Auftrag an.
- [ ] Anzeigename und Notiz lassen sich ändern. Archivierung und Wiederherstellung betreffen genau eine Identität, einschließlich aller Versionen eines Prototyps. Verknüpfungen und Sterne bleiben erhalten.
- [ ] Für die App sind Präsentationskomponenten und fachliche Adapter getrennt spezifiziert. Die spätere Implementierung testet getrennte Adapter, Lade- und Fehlerzustände und den Schutz ungespeicherter Änderungen.

## Offene Entscheidungen vor der App-Umsetzung

- Welche Anzeigenamen, Notizen und Archivzustände gelten persönlich und welche für das Team?
- Wie werden schreibgeschützte und externe Prototypquellen dargestellt, wenn sie nicht mehr erreichbar sind?
- Wie soll die App mit laufenden Aufträgen zu inzwischen archivierten Einträgen umgehen?

## Comments

Die [Browserprobe](../../design-studio/prototype/produktstudio-gesamt/studio-flow.test.mjs) verwendet den gemeinsamen HTML-Clickdummy. Die produktiven Vue-Komponenten sind Gegenstand der späteren Umsetzung.
