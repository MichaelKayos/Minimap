# Workflows austauschen

Im Menü einer gespeicherten Definition öffnet **Export und Dokumentation** die Vorschau. Erst **Datei speichern** startet den Download.

- **Standard-BPMN** enthält das Diagramm mit Aufgaben, Bahnen und Verbindungen. Der Export setzt `isExecutable` auf `false` und entfernt Minimap-Attribute. Agenten und Prompts erscheinen als Dienstaufgaben. Minimap-Abschlussregeln, Einstellungen und Versionsbindungen fehlen in diesem Format.
- **Minimap-Paket** ist eine einzelne UTF-8-JSON-Datei mit der Endung `.workflow.json`. Sie enthält das Manifest mit `schema_version: 1`, den Ablauf, seine gebundenen Teilprozesse und die erzeugte Markdown-Dokumentation. Das Manifest nennt die benötigten Agenten, Skills, Dateien, Namen von Geheimnissen und Aufrufe. Die exportierten Einstellungen beschränken sich auf deklarative Angaben. Feldvorgaben, lokale Freigaben, Sitzungsdaten und Laufhistorie bleiben im Projekt oder auf dem Rechner. Vor der Weitergabe eigene Freitexte, besonders Prompts, auf vertrauliche Angaben prüfen.
- **Dokumentation** erzeugt eine Markdown-Datei mit Eingaben, Aufgaben, Regeln, Verbindungen und Änderungen. Wenn möglich vergleicht Minimap mit der nach Versionsbezeichnung vorangehenden Fassung.

## Import

Unter **Importieren** eine BPMN-Datei oder ein Minimap-Paket bis 4 MB wählen. Namen der Zieldatei prüfen. Agenten als lokale Adresse wie `agent:reviewer`, Projektskills als Namen unter `.claude/skills/`, Dateien relativ zum Projekt und Geheimnisnamen dem lokalen Speicher zuordnen. Aufgerufene Teilprozesse müssen bereits in der passenden Fassung im Zielprojekt vorliegen. Der Import ersetzt sie nicht.

Bei **Als persönliche Vorlage exportieren** muss jede Umgebung die Übernahme ausdrücklich bestätigen. Die Bestätigung gilt nur für die gewählte Umgebung. Die Übernahme erzeugt stets einen neuen Entwurf. Bestehende Dateien, Freigaben und laufende Prozesse bleiben unverändert.
