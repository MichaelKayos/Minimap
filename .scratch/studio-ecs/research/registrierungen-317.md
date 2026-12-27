# Laufzeiten und Abonnements prüfen

[Ticket 07](../issues/07-watcher.md) · [Draft-PR #317](https://github.com/MichaelKayos/Minimap/pull/317) · [Produktstand e496159ec](https://github.com/MichaelKayos/Minimap/commit/e496159ecc70da2c2206890a7c5e313a437a6415)

## Was die Momentaufnahme zählt

Unter **Studio → Produktmodell → Laufzeiten** zeigt die Auswahl die Anzahl der Registrierungen nach Art. „Nur aktive Registrierungen“ blendet abgeschlossene Einträge, Anbieter und Ausführungen aus. Der Textfilter durchsucht die Einträge der gewählten Gruppe. Im Detail zählt „Aktiv für diesen Besitzer“ auch andere Arten derselben Zuständigkeit. Ein Timer für eine gebündelte Aktualisierung darf bereits beendet sein, obwohl die zugehörigen Beobachter noch laufen.

| Art | Erfasste Quelle | Ende |
| --- | --- | --- |
| Dateiüberwachung | Verbraucher am gemeinsamen Verteiler mit Wächterkennung, Tiefe und Anzahl der Filterregeln | Abmeldung eines Verbrauchers, gemeinsamer Wächter endet nach dem letzten |
| Regelmäßige Abfrage | Workflow-Monitor je Umgebung, auch bei mehreren Fenstern. Grundintervall fünf Sekunden. Gezählt werden übernommene Abfragen bei offenem Fenster. | Abbau der Workflow-Routen |
| Timer | Aktualisierung der Projektkarte, 50 ms für mehrere Änderungen | Auslösung oder Schließen |
| Beobachter | Board, Sessionliste, Anbieter-Sessions und Worktrees der Projektkarte | Wechsel oder Schließen |
| Ereignisabos | Neue Tickets und übrige Projektänderungen über den vorhandenen Ereignisstrom | Wechsel oder Schließen |
| Reaktive Abos | Abruf der Laufzeiten und Zurücksetzen der Quellennachweise im Studio-Fenster | Projektwechsel oder Abbau der Komponente |

Die Registrierungen enthalten feste Quellenkennungen, Anfang, letzte Meldung, Anzahl und Ende. Dateiwächter liefern als letzte Meldung eine Art mit Zeitpunkt. Weder Ereignisinhalte noch Pfade oder Rückrufe werden an die Ansicht weitergereicht. Pro Protokoll bleiben höchstens 256 beendete Registrierungen im Speicher. Aktive Einträge werden dadurch nicht verdrängt.

## Gegenproben

- `project-map.test.ts` öffnet und schließt die Karte zehnmal. Pro Öffnung entstehen vier Beobachter und zwei Ereignisabos. Zwei direkte Änderungsmeldungen führen zu einem Timer. Im ersten Durchlauf läuft er ab, in den übrigen neun wird er beim Schließen beendet. Nach jedem Schließen bleiben null aktive Einträge, ein später Rückruf verändert den Stand nicht. Ohne zugängliche Umgebung entsteht keine Registrierung.
- `watch-hub.test.ts` teilt einen Dateiwächter zwischen zwei Verbrauchern und wechselt die Schließreihenfolge. Ein Eintrag mit bekannter Umgebung und fehlendem Besitzer erscheint als offene Zuordnung. Ohne bestätigte Umgebung erscheint er in keiner Projektsicht.
- `workflow-runs.test.ts` prüft den gemeinsamen Poll zweier Fenster und dessen Abbau. `runtime-inventory.test.ts` prüft das Speicherlimit, Mehrfachabmeldung und die Trennung der Projekte.
- `ModelInventory.test.ts` prüft die Filter und das Entfernen veralteter Details. Die Electron-Journey `jobs/17-produkte-im-studio-entwickeln/laufzeiten` wechselt von der Projektkarte ins Studio, prüft die Abmeldung von `ticket.created` und aktualisiert die aktiven Abos.
- Die Windows-Live-App zeigte im isolierten leeren Projekt nach dem Wechsel neun Datei-Abos, eine regelmäßige Abfrage, einen Timer, vier Beobachter, zwei Ereignisabos und zwei reaktive Abos. Beide Ereignisabos der Projektkarte waren abgemeldet. Die genauen Zahlen hängen vom geöffneten Projekt ab.

## Grenzen

Die Bilanz erfasst die genannten Anmeldestellen und die bereits zugeordneten Verbraucher der Dateiüberwachung. Sie durchsucht keine beliebigen Prozesse, fremden Erweiterungen oder Quellbäume nach weiteren Registrierungen. Die statischen Fundstellen mit Rückweg zur konkreten Dateifassung gehören zu [15](../issues/15-inventar.md). Ohne Projektzugriff liefert der Host keine Daten. Der lokale Fensteranteil wird nur nach erfolgreichem Abruf ergänzt.

## Zweite Verwendung im Plugin-Host

Ab 0369001a7 bindet der Host die Plugin-ID an die eingehende Beschreibung. Inbox meldet `inbox.attention` beim Beobachten des Ordners. Canvas meldet `canvas.document` beim Öffnen einer Canvas je Feld. Bei beiden zählt die Zustellung eines neuen Stands, keine bloße Zeitgeberauslösung. Die Registrierung endet mit dem Verbraucher oder spätestens beim Abbau der Erweiterung. [Schnittstelle und gemessene Änderungskosten](../../../docs/howto/plugin-aktivitaet.md).
