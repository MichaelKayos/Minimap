# Karte für das Workflow-Board

## Ziel

[Spezifikation](spec.md) und [Clickdummy](prototype/clickdummy.html) sind der Einstieg. Das Board ergänzt das Session-Raster mit Markdown-Tickets und dem Start einer Session pro Ticket.

## Entscheidungen

- **Features** öffnet je Feature ein eigenes Board. Die Konfiguration und die Auswahl des Ticket-Ordners liegen in der Feature-Übersicht.
- `.scratch/` ist der Standard. Bestehende Tracker-Dateien bleiben lesbar. Optionale Frontmatter-Felder reichen für Angaben, die das Board zusätzlich braucht.
- Der Explorer bleibt beim geöffneten Ticket benutzbar. Ein Datei-Drop legt eine Referenz an. Der Auftrag einer neuen Session übernimmt solche Referenzen.
- Der Clickdummy liest echte Dateien, kann nach Browserfreigabe ein Feature anlegen und simuliert Ticket-Änderungen und Session-Starts. Die produktive Anbindung ist in den folgenden Tickets beschrieben.

## Umsetzung

| Ticket | Ergebnis | Blockiert durch |
| --- | --- | --- |
| [01](issues/01-clickdummy-ablegen.md) | Clickdummy und Prüfnachweis | |
| [02](issues/02-markdown-tracker-einlesen.md) | Dateien und Triage-Status lesen | |
| [03](issues/03-feature-uebersicht-und-board.md) | Feature-Übersicht, Board und Ticket-Details | 02 |
| [04](issues/04-workflow-je-umgebung-konfigurieren.md) | Basisordner und Spalten speichern | 02, 03 |
| [05](issues/05-feature-mit-spezifikation-anlegen.md) | Feature mit `spec.md` anlegen | 02, 03, 04 |
| [06](issues/06-tickets-aus-dem-board-pflegen.md) | Tickets anlegen, verschieben und abschließen | 02, 03, 04 |
| [07](issues/07-dateien-am-ticket-referenzieren.md) | Dateien aus dem Explorer referenzieren | 03, 06 |
| [08](issues/08-session-aus-ticket-starten.md) | Session starten und mit Ticket verknüpfen | 03, 04, 06, 07 |
| [09](issues/09-integrierte-abloeufe-pruefen.md) | Integrierte Abläufe auf Windows und macOS abnehmen | 05, 06, 07, 08 |
| [10](issues/10-features-suchen.md) | Features in der Übersicht suchen | 03 |
| [11](issues/11-session-zum-neuen-feature.md) | Neues Feature mit Ticket „Erstes Konzept“ und Session | 04, 05, 08 |
| [12](issues/12-feinschliff-board-und-dialog.md) | Feinschliff an Board und Dialog „Neue Session“ | 03, 06, 08 |
| [13](issues/13-session-zum-neuen-ticket.md) | Neues Ticket mit Session starten | 06, 08, 11 |
| [14](issues/14-session-folgt-dem-workflow.md) | Session zum Ticket folgt dem Workflow | 13 |
| [15](issues/15-tickets-archivieren.md) | Tickets archivieren | 06, 08 |
| [16](issues/16-features-einstellen.md) | Features einstellen | 03, 06, 15 |
| [17](issues/17-neue-session-im-feature.md) | Neue Session im Feature | 11, 14 |
| [18](issues/18-feature-bearbeiten.md) | Feature bearbeiten | 03, 06 |
| [19](issues/19-nur-offene-ohne-geschlossene-spalte.md) | „Nur offene“ ohne geschlossene Spalte | 03 |
| [20](issues/20-tracker-dateien-im-board-format.md) | Tracker-Dateien im Format des Boards | 18 |
| [21](issues/21-nur-offene-gemerkt.md) | „Nur offene“ gemerkt und ohne Springen | 19 |
| [22](issues/22-parallele-aenderung-im-test-ohne-rennen.md) | Parallele Änderung im Test ohne Rennen | 09 |
| [23](issues/23-bug-tickets.md) | Bug-Tickets | 13, 14 |
| [24](issues/24-listenansicht.md) | Listenansicht im Feature | 21 |
