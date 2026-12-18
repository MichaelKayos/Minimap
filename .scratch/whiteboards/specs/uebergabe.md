# Whiteboards · Übergabe am 15. Dezember 2026

Der Nutzer hat am 15. Dezember 2026 die Übergabe aller 45 freigegebenen Aufgaben und einen Draft-PR gegen main bestätigt. Der Prototyp ist abgenommen. Fünf weitere Aufgaben warten auf die gemeinsame Studio-Freigabe.

B steht für [Bibliothek](../spec.md), C für [Canvas](../../whiteboard-canvas/spec.md) und V für [Vorlagen](../../whiteboard-vorlagen/spec.md). Die Kürzel gelten nur hier. In den Tickets stehen die vollständigen Bezüge.

| Ticket | Typ | Blocker | Entscheidung | Grund |
|---|---|---|---|---|
| B01 | prototype | – | Abgenommen | Clickdummy in Runde 26 bestätigt |
| B02 | task | B01 | Autopilot | Ribbon, Bereichswahl und Navigation mit leerer Übersicht |
| B03 | task | B02, C01, B06 | Autopilot | Vorschau, Filter und Dateifehler je Kachel |
| B04 | task | B03 | Autopilot | Baum und Zuordnung ohne Änderung an Dateien |
| B05 | task | B04 | Autopilot | Lokale Reihenfolge und Pins je Ansicht |
| B06 | task | B01 | Autopilot | Getrennte Speicher und Metadaten mit zwei Profilen |
| B07 | task | B04, B06, C02 | Autopilot | Übertragung mit Zielprüfung und Konfliktschutz |
| B08 | task | B04, B05 | Autopilot | Seitenleiste, Tastatur und Scrollposition |
| B09 | task | B08, B10, C07 | Autopilot | Persönliche Sichtbarkeit und Rücksetzen |
| B10 | task | B05, B07, V01 | Autopilot | Kachelaktionen und Menügrenzen |
| B11 | task | B07, C26 | Zurückgestellt | Freigabe der Feature- und Objektidentitäten fehlt |
| C01 | task | B02, B06 | Autopilot | Gemeinsamer Dokumentzustand für beide Einstiege |
| C02 | task | C01, B03 | Autopilot | Leere Datei sicher anlegen und öffnen |
| C03 | task | C07, V01 | Autopilot | Freihand und Haftnotizen im bestehenden Editor |
| C04 | task | C07 | Autopilot | Quellbezüge und Vorschauen ohne Seiteneffekte |
| C05 | task | C03, C04, C31 | Autopilot | Geprüfte Änderungsvorschläge am Board |
| C06 | task | C05 | Autopilot | Freigabe je Projektaktion und Wiederholungsschutz |
| C07 | task | C01 | Autopilot | Randlose Fläche und kontextbezogener Inspektor |
| C08 | task | C07, B08 | Autopilot | Navigation, Lesezeichen und Minimap |
| C09 | task | C03, C08, C19, C21 | Autopilot | Hierarchie, Klappen und Anordnen |
| C10 | task | C09 | Autopilot | Schreibgeschützte Präsentation in Baumreihenfolge |
| C11 | task | C05, C19, V01 | Autopilot | Typisierte Kanten und bestätigter Kontext |
| C12 | task | C04, C09, C11 | Autopilot | Nur lesender Backlog-Import |
| C13 | task | C12 | Autopilot | Abgleich mit Vorschau und Zyklentest |
| C14 | task | C13 | Autopilot | Bestätigte Neuanlage mit Wiederanlauf |
| C15 | task | C04, C09 | Autopilot | Sessionkarten über bestehende Steuerung und Inbox |
| C16 | task | C11, C15 | Autopilot | Manuelle Übergabe über vorhandene Zustellung |
| C17 | task | C16 | Autopilot | Regeln und Freigabe in der Inbox |
| C18 | task | C03 | Autopilot | Auswahl, Verbinden und Textgesten |
| C19 | task | C18 | Autopilot | Schnellleiste und Kontextmenü |
| C20 | task | C18 | Autopilot | Formsuche und Einrasten |
| C21 | task | C19, C20 | Autopilot | Acht Griffe und numerische Maße |
| C22 | task | C19, C21 | Autopilot | Sichere Markdown-Darstellung und Gestaltung |
| C23 | task | C04, C21 | Autopilot | Rahmenlose Bilder und Quellschutz |
| C24 | task | C11, C20, C33 | Autopilot | C4-Abschnitte und Architekturgrenzen |
| C25 | task | C12, C15, C23 | Autopilot | Einheitlicher Picker für vorhandene Quellen |
| C26 | task | C21, C22 | Autopilot | Explizite Gruppen mit eigenem Rahmen |
| C27 | task | C25, B11 | Zurückgestellt | Freigabe des Studio-Referenzformats fehlt |
| C28 | task | C26, C27 | Zurückgestellt | Freigabe der Flow- und Schrittidentitäten fehlt |
| C29 | task | C05, C27, C31 | Zurückgestellt | Freigabe der Actor-Laufzeit und ihrer Rechte fehlt |
| C30 | task | C14, C28 | Zurückgestellt | Freigabe versionierter Abnahmebezüge fehlt |
| C31 | task | C03, C04, C19 | Autopilot | Composer und lokaler Verlauf unabhängig vom Studio |
| C32 | task | C17 | Autopilot | Automatische Zustellung und Start gegen Mehrfachausführung absichern |
| C33 | task | C09, C10, C20 | Autopilot | Visuelle Fensterrahmen und Typwechsel |
| V01 | task | B03, C02 | Autopilot | Unabhängige Layouts je Speicherbereich |
| V02 | task | V01 | Autopilot | Statische Kopie ohne Ausführung |
| V03 | task | V01, C17 | Autopilot | Optionale Rollen und Abläufe ohne Berechtigungen |
| V04 | task | V02, V03, C14, C32 | Autopilot | Arbeitsvorlage nach Vorschau anwenden |
| V05 | task | V01, B08 | Autopilot | Getrennte Gruppen, Kategorie und Labels |
| V06 | task | V02, V05 | Autopilot | Lokale Favoriten und kombinierbare Filter |
| V07 | task | V02, V04 | Autopilot | Neutrale Struktur einfügen und austauschen |

## Reihenfolge

B01 ist abgeschlossen. B02 und B06 können unabhängig starten. Der Wächter berücksichtigt Ready als Auslöserspalte und Build als Zielspalte. Die tatsächliche Abholung erfordert die Übernahme in den geöffneten Hauptordner und einen dort eingeschalteten Autopiloten. Der Wächter sortiert beim nächsten freien Platz im Epic zuerst nach Feature-ID und dann numerisch. Nach den beiden Starts wird C01 frei, sobald beide Vorgänger im Hauptordner als erledigt gelten. Infrastruktur und Ansicht werden so vor der gemeinsamen Bibliothek B03 geprüft. Die Prüfspalte allein löst keinen Blocker.

Die Simulation mit Minimaps `readTicket`, `featureInfo` und `autopilotQueue` erkennt 45 Aufgaben in Ready. Zwei sind abholbar, 43 warten auf Vorgänger. Bei einem freien Platz und sofortiger Auflösung jedes geprüften Tickets ergibt sich für dieses Epic folgende Reihenfolge. Parallele Arbeit, andere Epics und die tatsächliche Abnahme können sie verändern.

1. B02 → B06 → C01 → C07 → C04 → B03 → C02 → V01
2. C03 → C18 → C19 → C20 → C21 → C22 → C23 → C26 → C31
3. C05 → C06 → C11 → V02 → B04 → B05 → B07 → B08
4. C08 → C09 → C10 → C12 → C13 → C14 → C15 → C16 → C17
5. C25 → C32 → C33 → C24 → V03 → V04 → V05 → V06 → V07 → B10 → B09

## Schnitt zum Produktstudio

B11 und C27–C30 bleiben auf ausdrücklichen Wunsch bis zur gemeinsamen Freigabe auf „Clarify“. „Zurückgestellt“ bezeichnet hier die ausstehende Abstimmung mit dem Produktstudio. Die [gemeinsamen Prüffälle](../../whiteboard-canvas/specs/produktstudio.md) bleiben erhalten. C31 umfasst den eigenständigen Chat. C32 trennt die automatische Ausführung von der Einrichtung C17. C33 ergänzt die Rahmen aus C09 um Fensterdarstellungen.

## Abnahme

Die Abnahme gilt dem [Clickdummy](../prototype/bibliothek/README.md). Für die Umsetzung gelten die offenen Kriterien je Ticket. Unbeaufsichtigte Prüfungen verwenden Testprofile, temporäre Projektordner und Ersatzanbieter. Keine echten Sitzungen oder Kundeninhalte verwenden. Die spätere manuelle Sichtprüfung umfasst insbesondere Übersicht, dezente Tags, Fokusführung, Griffgrößen und Composer auf schmalen Fenstern.
