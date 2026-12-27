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
2. „Ordner öffnen“, Nordlicht wählen → Umgebung Nordlicht.
3. Fenster → nur Nordlicht, die Startseite hat sich geschlossen.
4. Datei → „Ordner öffnen …“, den leeren Ordner `Suedlicht` wählen → neues Fenster mit „Noch keine Sessions“.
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

## 5. Sandbox-Projekt anlegen

Datei: `sandbox-anlegen.e2e.mjs` (sandbox-projekt/02, [ADR 0048](../../../../docs/adr/0048-sandbox-projekte-im-eigenen-ordner.md))

- **Auslöser:** „Sandbox-Projekt“ auf der Startseite oder im Ordnerumschalter der Titelzeile.
- **Ergebnis:** Eine eingerichtete Sandbox liegt im Sandbox-Ordner des Profils und steht in einem eigenen Fenster; weitere stehen daneben.
- **Grenzen:** Dateisystem (Einrichtung, Markierung, Umbenennen), Fenster, Git (nachgebaut).
- **Aufräumen:** `afterAll` nimmt die Sandboxes aus „Zuletzt geöffnet“ und löscht den Sandbox-Ordner des Testprofils.

### Journey: Zwei Sandboxes stehen nebeneinander, jede eingerichtet in ihrem eigenen Fenster

1. Startseite → „Sandbox-Projekt“ sichtbar.
2. „Sandbox-Projekt“ → neues Fenster „Sandbox · <Datum> <Uhrzeit>“ mit einem eingerichteten Ordner.
3. Fenster → nur dieses, die Startseite hat sich geschlossen.
4. Ordnerumschalter → „Sandbox-Projekt“ → zweites Fenster mit einem anderen Ordner.
5. Fenster → beide offen, das erste zeigt weiter seinen Ordner.
6. Platte → im Sandbox-Ordner liegen genau diese beiden.

## 6. Sandbox-Projekte nach einem Absturz

Datei: `sandbox-aufraeumen.e2e.mjs` (sandbox-projekt/06, [ADR 0048](../../../../docs/adr/0048-sandbox-projekte-im-eigenen-ordner.md))

- **Auslöser:** Minimap startet, nachdem es mit offenen Sandboxes abgestürzt ist.
- **Ergebnis:** Unveränderte Sandboxes sind fort. Geänderte stehen zuerst unter „Zuletzt geöffnet“, als „Verwaist“, zum Behalten oder Löschen.
- **Grenzen:** Absturz und Neustart, Sperre der Instanz, Dateisystem (Löschen), Git (nachgebaut).
- **Aufräumen:** wie Use Case 5.

### Journey: Die unveränderte ist fort, die geänderte ist „Verwaist“ und lässt sich löschen

1. Startseite → zwei Sandboxes anlegen, beide liegen im Sandbox-Ordner.
2. In die zweite eine Datei legen, Absturz, Neustart → nur die zweite liegt noch da.
3. Startseite → sie steht zuerst, als „Verwaist“ mit „1 Änderung“.
4. „Löschen“ → Rückfrage mit den Änderungen, der Fokus liegt auf „Abbrechen“.
5. „Löschen“ in der Rückfrage → Karte und Ordner sind fort.

## 7. Sandbox-Projekt löschen

Datei: `sandbox-loeschen.e2e.mjs` (sandbox-projekt/08, [ADR 0048](../../../../docs/adr/0048-sandbox-projekte-im-eigenen-ordner.md))

- **Auslöser:** „Sandbox löschen …“ im Ordnerumschalter der Sandbox oder an ihrer Karte auf der Startseite.
- **Ergebnis:** Nach der Rückfrage ist das Fenster der Sandbox zu, die Startseite steht da, Ordner und Karte sind fort.
- **Grenzen:** Fenster (auch das letzte), Dateisystem (Löschen), Git (nachgebaut).
- **Aufräumen:** wie Use Case 5.

### Journey: Aus dem Umschalter und von der Karte: Fenster zu, Startseite da, Ordner fort

1. Sandbox anlegen, eine Datei hineinlegen → nur ihr Fenster ist offen.
2. Ordnerumschalter → „Sandbox löschen …“ → Rückfrage mit „1 Änderung“, der Fokus liegt auf „Abbrechen“.
3. „Löschen“ → das Fenster ist zu, die Startseite steht da, Ordner und Karte sind fort.
4. Neue Sandbox anlegen, Startseite daneben öffnen → ihre Karte steht da.
5. „Sandbox löschen …“ an der Karte → Rückfrage, auch ohne Änderungen.
6. „Löschen“ → nur die Startseite ist offen, Ordner und Karte sind fort.
