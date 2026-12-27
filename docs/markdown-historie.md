# Lokale Historie für Markdown

Über die Uhr in der Dokumentleiste lässt sich der aktuelle Text als benannter Stand sichern. Ein Klick auf eine Version zeigt sie neben dem Editorinhalt und nennt die erste abweichende Zeile. „Als Entwurf übernehmen“ sichert den aktuellen Editorinhalt zuerst als „Vor Wiederherstellung“. Erst danach ersetzt der gewählte Text den Entwurf. Ist die Sicherung fehlgeschlagen oder hat sich der Text inzwischen erneut geändert, bleibt der Editor unverändert. Für die Projektdatei gelten die normale Speicherautomatik und der Schutz bei externen Änderungen.

## Aufbewahrung

Wenn Minimap eine Markdown-Datei erfolgreich ersetzt, übernimmt die automatische Historie den vorigen Text. Das erste Anlegen einer Datei hat noch keinen Vorgänger. Schlägt die lokale Sicherung fehl, weist ein Hinweis auf die Lücke hin. Die Datei selbst ist dann bereits gespeichert.

Die Einstellungen im Dialog gelten auf diesem Gerät für alle Umgebungen. Die Vorgaben sind 30 Tage, 50 automatische Stände pro Datei und 250 MiB automatische Historie pro Umgebung. Das Budget zählt die UTF-8-Bytes des Textes. Dateisystem- und JSON-Overhead kommen hinzu. Bei Zugriff auf die Historie oder einer neuen Sicherung fallen abgelaufene und überzählige Stände weg, die ältesten zuerst. Das Abschalten stoppt neue automatische Sicherungen. Benannte Stände und Sicherungen vor einer Wiederherstellung bleiben unabhängig vom Budget bis zur bestätigten Löschung erhalten.

## Ablage

Der App-Datenordner enthält unter `markdown-history/<SHA-256 des Umgebungspfads>/` einen Index mit Pfaden, Namen, Zeiten und Größen. Jede Fassung liegt in einer eigenen JSON-Datei mit UUID. Die App liest beim Öffnen des Dialogs nur den Index. Der Index merkt vorgesehene Löschungen, damit die App unterbrochene Aufräumarbeiten beim nächsten Zugriff fortsetzen kann. Die Dateien enthalten Klartext. Ein Wechsel des Umgebungspfads oder eine Umbenennung der Datei ergibt einen anderen Verlauf.

Die Sicherung ungespeicherter Entwürfe bleibt separat in `markdown-drafts.json`. Die erste Änderung wird sofort zur Sicherung übergeben, weitere Eingaben werden für höchstens 250 ms gebündelt. Änderungen, die beim Absturz noch unterwegs waren, können fehlen. Beim erneuten Öffnen lässt sich ein vorhandener Entwurf übernehmen oder ausdrücklich löschen. Die Historie löscht keine Entwürfe und keine Rückmeldungen.
