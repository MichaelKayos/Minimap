# Outside File Import and Sync

Stand 21.12.2026 · Sieben Gesprächsrunden, Q1–Q45 bestätigt. Die Versionsnummern bezeichnen die drei Ausbaustufen des Moduls.

## 1.0 – Import

**Einstieg und Ziel (Q1, Q2, Q5, Q6, Q26, Q27, Q45).** Das eigenständige Kernmodul `outside-file-sync` heißt in beiden Sprachen „Import & Sync“. Es ist über die Hauptnavigation und den Explorer erreichbar. Der Systemdialog, ein externer Drop oder eine Dateiliste aus der Zwischenablage wählen eine oder mehrere Dateien oder Ordner aus. Die Quelle bleibt unverändert. Unterstützt sind im Dateisystem erreichbare Pfade einschließlich Netzlaufwerken, USB und lokal eingebundenen Cloud-Ordnern. Direkte FTP-, SFTP- und Cloud-Dienste liegen außerhalb der drei Releases.

Beim Drop schlägt Minimap den getroffenen Ordner vor. Das Ziel lässt sich bis zur Projektwurzel ändern oder neu anlegen. Beispiel für die Quelle `Fotos/2026/bild.jpg` und das Ziel `material/`:

| Auswahl | Ergebnis im Projekt |
| --- | --- |
| Ordner Fotos übernehmen | `material/Fotos/2026/bild.jpg` |
| Nur Inhalt übernehmen | `material/2026/bild.jpg` |
| Einzeldatei auswählen | `material/bild.jpg` |

**Vorschau (Q7–Q9, Q15, Q16, Q18, Q42).** Vor dem Schreiben zeigt ein aufklappbarer Baum die gewählten Dateien, Zielpfade, Anzahl, Gesamtgröße, Konflikte und den Git-Status einschließlich ignorierter Ziele. Die Auswahl ist pro Datei und Ordner änderbar. Git-Index und Ignore-Regeln bleiben unangetastet. Konfigurierbare Ausschlüsse umfassen anfangs `.git`, `node_modules`, `.DS_Store` und `Thumbs.db`. Ein- und Ausschlussregeln nutzen Glob-Muster wie `**/*.pdf` oder `assets/**`. Symlinks und Windows-Junctions werden standardmäßig übersprungen. Warnungen markieren etwa `.env`, private Schlüssel und Zugangsdaten. Solche Dateien beginnen abgewählt und müssen bewusst eingeschlossen werden.

Für Namenskonflikte stehen Überschreiben, Überspringen und Beide behalten mit automatischer Umbenennung bereit, einzeln oder gesammelt. Abbrechen beendet den Import. Bei „Beide behalten“ gilt künftig der tatsächlich vergebene Zielname. Für lokal geänderte Dateien bleibt die ausdrückliche Bestätigung erforderlich.

**Ausführung und Rücknahme (Q10, Q17, Q35–Q37, Q44).** Minimap liest große Bäume schrittweise, stellt nur sichtbare Zeilen dar und kopiert mit begrenzter Parallelität im Hintergrund. Vor dem Schreiben prüft es den Platz einschließlich Sicherungen. Bei Platzmangel wartet der Lauf. Fortschritt, Abbrechen und Ergebnisbericht bleiben erreichbar. Nach Abbruch oder Neustart sind fertige Dateien weiter vorhanden. Der Verlauf bietet Fortsetzen und Rückgängig an.

Rückgängig entfernt unveränderte Neuzugänge und stellt überschriebene oder durch Spiegelung entfernte Dateien aus der zugehörigen Sicherung wieder her. Spätere lokale Arbeit bleibt geschützt. Sicherungen liegen standardmäßig sieben Tage vor, mit konfigurierbarem Budget von zunächst 2 GB und Warnung vor vorzeitigem Verwerfen. Der Verlauf erklärt, welche Schritte noch rückgängig zu machen sind.

**Oberfläche und Profile (Q3, Q11, Q28–Q30, Q32–Q34).** Die Übersicht bündelt laufende Importe, Konflikte und ab 2.0 aktive Verbindungen. „Verbindungen“ dient ab 2.0 der Verwaltung. Der Verlauf enthält pro Vorgang Quelle, Ziel, Zeitpunkt, Dateianzahl, Größe, Status und Ergebnis. Er bietet erneuten Import, ab 1.1 Aktualisieren und ab 2.0 das Einrichten einer Verbindung für einen Ordner. Der Explorer zeigt Herkunft und verfügbare Aktionen im Kontextmenü, dezente Symbole und den Status als Wort. Fehler und Konflikte erscheinen am Modul. Automatische Erfolge stehen still im Verlauf.

Profile speichern projektrelatives Ziel, Ordnerstruktur, Filter und Konfliktstrategie unabhängig von Verbindungen. „Diese Umgebung“ und „Alle Umgebungen“ bestimmen die Reichweite. Herkunft, Verlauf, Dateistände und Verbindungen bleiben lokal je Umgebung in SQLite. Im Projekt entstehen keine Verwaltungsdateien.

## 1.1 – Manueller Abgleich

**Vergleich (Q12–Q14, Q31, Q43).** Maßstab ist die letzte erfolgreiche Übernahme pro Datei. Minimap vergleicht beide Seiten über Größe, Änderungszeit und bei Bedarf einen Hash. Ein Textvergleich zeigt Unterschiede, Bilder stehen nebeneinander, sonstige Binärdateien zeigen Metadaten. Die Entscheidung erfolgt vor dem Überschreiben. Eindeutige Umbenennungen oder Verschiebungen werden als zusammengehörig erkannt.

| Seit der letzten Übernahme | Aktualisieren | Spiegeln ab 2.0 |
| --- | --- | --- |
| Neue Quelle, Ziel frei | Hinzufügen | Hinzufügen |
| Nur Quelle geändert | Aktualisieren | Aktualisieren |
| Ziel lokal geändert, Quelle ebenfalls geändert | Bestätigung abwarten | Bestätigung abwarten |
| Nur Ziel lokal geändert | Bewahren | Bewahren |
| Quelle gelöscht, Ziel unverändert | Melden und behalten | Eigenes Ziel sichern und entfernen |
| Quelle umbenannt, Ziel unverändert | Neuen Pfad übernehmen, alten behalten | Neuen Pfad übernehmen, alten gesichert entfernen |
| Quelle unvollständig gelesen | Keine Löschung ableiten | Keine Löschung ableiten |

## 2.0 – Ordner verbinden

**Verwaltung (Q4, Q19–Q25).** Jede Umgebung kann mehrere benannte Verbindungen mit eigenen Quell- und Zielordnern, Filtern und Einstellungen führen. Die Richtung ist immer von außen ins Projekt. Überlappende Ziele und rekursive Verbindungen werden abgelehnt. Jede Verbindung lässt sich bearbeiten, pausieren, fortsetzen und entfernen. „Alle pausieren“ wirkt auf die Umgebung. Beim Entfernen bleiben die Dateien standardmäßig erhalten.

| Modus | Auslöser | Übernahme |
| --- | --- | --- |
| Manuell | Auf Anforderung | Nach Auswahl |
| Überwacht (Vorgabe) | Wächter meldet Änderungen | Nach Auswahl |
| Automatisch | Wächter meldet Änderungen | Nach Regeln, Konflikte bleiben offen |

„Aktualisieren“ ist die Vorgabe. „Spiegeln“ muss eigens aktiviert werden und wirkt nur auf Dateien der Verbindung. Die Beobachtung läuft nur bei geöffneter Umgebung. Beim Wiederöffnen berücksichtigt der nächste Abgleich zwischenzeitliche Änderungen gemäß Modus. Bei „Quelle nicht erreichbar“ unterbleiben Löschungen. Nach Rückkehr liest Minimap den Bestand neu ein.

**Automatik (Q40, Q41).** Ein Konflikt hält nur die betroffene Datei zurück. Die Übersicht sammelt die Entscheidungen. Eine geplante Löschung von mehr als 20 % oder mehr als 100 Dateien stoppt die automatische Spiegelung vor der Ausführung und verlangt eine manuelle Bestätigung.

## Technische Umsetzung und Auslegungen

**Modulgrenze (Q38, Q39).** Die [Ticketfolge](import-plan.md) liefert drei einzeln nutzbare Stufen. Die interne Schnittstelle erlaubt später anderen Modulen und Workflows, freigegebene Quellen zu verwenden. Jede neue externe Quelle braucht eine ausdrückliche Nutzerfreigabe. Der Hauptprozess prüft den Zugriff. Der Renderer erhält geprüfte Daten und Befehle nach dem [IPC-Vertrag](../../../docs/adr/0014-ausgaben-und-ereignisse-als-schemas.md). Fachlogik, Ports und Adapter folgen der [Architektur](../../../docs/architecture.md).

Folgende Auslegungen konkretisieren die bestätigten Entscheidungen für die Umsetzung.

- Ein eigener SQLite-Speicher im lokalen Profil folgt dem [Profilspeicher-Rezept](../../../docs/howto/profilspeicher.md). Die isolierte Session-Migrationsprobe bleibt getrennt. Sicherungsinhalte liegen im lokalen Profil außerhalb des Projekts.
- Ein Ausschluss hat Vorrang vor einem Einschluss. Ein Filterwechsel bedeutet keine Löschung. Eine lokal gelöschte Datei zählt als lokale Änderung. Unsichere Zuordnungen gehen zur Prüfung.
- Für die Löschquote zählt der zuletzt vollständig bestätigte Bestand der Verbindung vor dem Lauf. Alle geplanten Löschungen werden zusammen bewertet. Bei 100 von 500 greift keine Grenze, bei 21 von 100 die relative und bei 101 von 1.000 die absolute. Ohne belastbaren Bestand gibt es keine automatische Löschung.
- Ein im Tray verborgenes Fenster zählt gemäß [ADR 0025](../../../docs/adr/0025-schliessen-legt-das-fenster-in-den-tray.md) weiter als offen. Pro Umgebung koordiniert ein Schreiber die Läufe. Der [FileWatcher](../../../src/main/ports/file-watcher.ts) liefert Hinweise. Gebündelte Ereignisse lösen erneutes Lesen aus.
- Bei unzureichendem Sicherungsbudget wartet der Lauf auf eine Entscheidung. Sichtbare Texte stammen aus beiden Katalogen. In der Oberfläche heißt eine Umgebung gemäß [Glossar](../../../GLOSSARY.md) „Ordner“ bzw. „folder“.
