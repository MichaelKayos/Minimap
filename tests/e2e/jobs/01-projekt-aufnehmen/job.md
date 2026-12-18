# Job 01: Projekt aufnehmen

> Wenn ich an einem Projekt arbeiten will, will ich es in Minimap öffnen und einrichten, damit ich Dateien, Sessions und Backlog an einem Ort habe.

`describe` je Use Case: `Projekt aufnehmen › <Use Case>`. Bestand und Herkunft der Fälle: testing/43, `## Comments`.

## Ausgangslage

Aus Nordlicht (`seedFixtures`): die Startseite mit Nordlicht unter „Zuletzt geöffnet“, die Umgebung Nordlicht mit ihren Sessions. Das Testprofil bietet „Projekt einrichten“ nicht von selbst an (`setupAutoOffer: false`).

`ausgangslage.mjs` legt zusätzlich an:

- **Leere Ordner neben Nordlicht** (`Suedlicht` für Use Case 1, `Nordwind` für Use Case 2): `beforeEach` legt sie leer an, `afterAll` nimmt sie aus „Zuletzt geöffnet“ und löscht sie.
- **Angebot „Projekt einrichten“** (nur Use Case 2): `beforeAll` schaltet es ein, `afterAll` wieder aus, in der App und in `settings.json` (auch wenn die App kein Fenster mehr hat).
- **Claude Code fehlt** (nur Use Case 3): `claude-fehlt` im Testprofil, dazu ein Neustart der App; `afterEach` entfernt die Datei und wartet auf die gelungene Prüfung, auch nach einem Fehler.

## 1. Ordner öffnen

Datei: `ordner-oeffnen.e2e.mjs`

- **Auslöser:** „Ordner öffnen“ auf der Startseite oder Datei → „Ordner öffnen …“ in einer Umgebung, dann einen Ordner wählen.
- **Ergebnis:** Die Umgebung des Ordners steht im eigenen Fenster; das Fenster, aus dem ich kam, hat sich geschlossen.
- **Grenzen:** Ordnerwahl des Systems (ersetzt), Menü der App (Hauptprozess), Dateisystem, Fenster.

### Journey: Der gewählte Ordner öffnet sich im eigenen Fenster und ersetzt das bisherige

1. Startseite → „Ordner öffnen“ sichtbar.
2. „Ordner öffnen“, Nordlicht wählen → Dashboard von Nordlicht.
3. Fenster → nur Nordlicht, die Startseite hat sich geschlossen.
4. Datei → „Ordner öffnen …“, den leeren Ordner `Suedlicht` wählen → neues Fenster, im Raster „Noch keine Sessions“.
5. Fenster → nur `Suedlicht`, keine Meldung des Systems.

### Journey (Abzweig, Fehler aus dem Dateisystem): Ein fehlender Ordner meldet sich im Fenster, ohne Dialog des Systems, und nichts öffnet sich

1. Startseite → „Ordner öffnen“ sichtbar.
2. „Ordner öffnen“, einen Ordner wählen, den es nicht gibt → Hinweis „Dieser Ordner lässt sich nicht öffnen.“ auf der Startseite.
3. Fenster → nur die Startseite, keine Meldung des Systems.
4. Nordlicht öffnen → Umgebung Nordlicht.
5. Datei → „Ordner öffnen …“, denselben Ordner wählen → derselbe Hinweis in der Umgebung.
6. Fenster → nur Nordlicht, keine Meldung des Systems.

## 2. Projekt einrichten

Datei: `projekt-einrichten.e2e.mjs`

- **Auslöser:** Einen Ordner ohne `.minimap/setup.json` öffnen; Minimap bietet „Projekt einrichten“ an; „Einrichten und Session starten“.
- **Ergebnis:** Die Dateien für Agenten und Board liegen im Ordner, und die Einrichtungs-Session läuft am Ticket „Einrichtung prüfen“.
- **Grenzen:** Ordnerwahl (ersetzt), Dateisystem (Einrichtung, Ticket), Start einer Session über die PTY (nachgebautes `claude --bg`), Tastatur.

### Journey: Die Einrichtung legt die Dateien an und startet die Einrichtungs-Session am Ticket „Einrichtung prüfen“

1. „Ordner öffnen“, den leeren Ordner `Nordwind` wählen → Dialog „Projekt einrichten“.
2. Haken „Danach eine Einrichtungs-Session starten“ → gesetzt.
3. „Einrichten und Session starten“ → der Dialog schließt sich.
4. Startterminal → fragt „Vertraust du diesem Ordner?“.
5. `j` → das Terminal der Session.
6. Kopf der Session → Ticket `#01`.
7. Platte → `.minimap/setup.json` da, im Ticket `01-einrichtung-pruefen.md` steht die Session, die Spalte (`stage:`) bleibt.

## 3. Claude Code nachinstallieren

Datei: `claude-code-nachinstallieren.e2e.mjs`

- **Auslöser:** Minimap startet ohne Claude Code; Klick auf die Warnung „Claude Code nicht verfügbar“.
- **Ergebnis:** Der Befehl zum Installieren liegt in der Zwischenablage; nach der Installation nimmt „Erneut prüfen“ Dialog und Warnung weg.
- **Grenzen:** Prüfung von `claude` im Hauptprozess, Neustart der App, Zwischenablage des Systems, IPC.

### Journey: Die Fehlerbehebung kopiert den Befehl zum Installieren, danach verschwindet die Warnung

1. Minimap ohne Claude Code starten → Startseite, ohne auf die Prüfung zu warten.
2. → unten rechts die Warnung „Claude Code nicht verfügbar“.
3. → die Startseite zeigt keinen Fehler.
4. Warnung anklicken → Dialog „Claude Code ist nicht bereit“ mit dem Befehl des Systems.
5. „Kopieren“ → „Kopiert“.
6. Zwischenablage des Systems → der Befehl.
7. Claude Code installieren, „Erneut prüfen“ → der Dialog schließt sich.
8. → die Warnung ist fort.

## 4. Offene Umgebung nach vorn holen

Datei: `offene-umgebung-nach-vorn.e2e.mjs` (übernommen von testing/44 aus `02-umgebung-und-sessions`)

- **Auslöser:** Auf der Startseite „Ordner öffnen“ und einen Ordner wählen, dessen Umgebung schon in einem Fenster offen ist.
- **Ergebnis:** Dieses Fenster kommt nach vorn; ein zweites gibt es nicht, die Startseite schließt sich.
- **Grenzen:** Ordnerwahl (ersetzt), Fenster und Fokus im Hauptprozess.

### Journey: Die schon offene Umgebung kommt nach vorn, ein zweites Fenster gibt es nicht

1. Nordlicht öffnen → nur das Fenster Nordlicht.
2. Datei → Startseite → Startseite und Nordlicht.
3. „Ordner öffnen“, Nordlicht wählen → die App holt das Fenster von Nordlicht nach vorn.
4. Fenster → nur Nordlicht, dasselbe Fenster wie vorher.
5. → im Fenster weiter das Raster von Nordlicht.

## Auftrag im Dashboard vorbereiten

Datei: `auftrag-im-dashboard-vorbereiten.e2e.mjs`

- **Auslöser:** Auf der Startseite einen Auftrag für Nordlicht entwerfen und übergeben.
- **Ergebnis:** Nach dem Blick auf alle Sessions steht der ungesendete Auftrag wieder im Dashboard.
- **Grenzen:** Wechsel vom Startfenster ins Projektfenster und Sessionliste aus dem Hauptprozess.

### Journey: Nach dem Blick ins Raster steht der Auftrag unverändert im Dashboard

1. Nordlicht wählen und einen Auftrag schreiben → Ziel und Text sind sichtbar.
2. Übergeben → der Entwurf steht im Dashboard des Projekts.
3. „Alle Sessions“ wählen → das Raster zeigt die geladenen Sessions.
4. „Zurück“ wählen → der Entwurf steht wieder im Dashboard desselben Fensters.
