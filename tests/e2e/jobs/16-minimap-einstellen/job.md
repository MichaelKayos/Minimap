# Job 16: Minimap einstellen

> Wenn Minimap anders arbeiten soll, als es vorgibt, will ich die Einstellungen an einer Stelle finden und ändern, damit die Änderung überall gilt, wo sie wirkt.

`describe` je Use Case: `Minimap einstellen › <Use Case>`. Bestand und Herkunft der Fälle: testing/60, `## Comments`.

## Ausgangslage

Aus Nordlicht (`seedFixtures`): Umgebung Nordlicht mit ihren Sessions, Dateien in der Seitenleiste.

`ausgangslage.mjs` stellt nach jeder Journey zurück, was sie einstellt: Automatisch speichern aus, Dateien als gemerkten Bereich (über die App und in `settings.json`), Reihenfolge und Auswahl der Bereiche im Ribbon und Claude Code im Terminal als Vorgabe des Anbieters.

Ersatzteile: keine über Nordlicht hinaus. Echt sind Fenster, Fokus, IPC, das Menü des Hauptprozesses und die gespeicherten Einstellungen.

## 1. Einstellungen öffnen und ändern

Datei: `einstellungen-oeffnen.e2e.mjs`

- **Auslöser:** „Gehe zu → Einstellungen“ im Menü oder „Einstellungen“ im Ribbon; ein Eintrag der Gliederung in der Seitenleiste; ein Feld einer Gruppe.
- **Ergebnis:** Die Seite Einstellungen steht im Hauptbereich, ihre Überschrift hat den Fokus, die Seitenleiste zeigt die Gliederung; ein Eintrag springt zu seiner Gruppe; „Automatisch speichern“ wirkt sofort, das Häkchen im Menü „Datei“ folgt. Ein Bereich im Ribbon verlässt die Seite.
- **Grenzen:** Menü des Hauptprozesses (Gehe zu, Häkchen), Fenster und Fokus nach dem Sprung, `settings.json` über IPC.

Was darunter liegt: Gliederung, Markierung beim Rollen und Tastatur (`tests/unit/renderer/src/components/frame/SidePanel.settings.test.ts`, `tests/unit/renderer/src/settings/settings-groups.node.test.ts`), Sprung zur Gruppe (`tests/unit/renderer/src/components/frame/SettingsPage.links.test.ts`), das Häkchen im Menü (`tests/unit/main/adapters/electron/menu-template.test.ts`).

### Journey: Gehe zu öffnet die Einstellungen, die Gliederung springt, und Automatisch speichern folgt im Menü

1. Umgebung Nordlicht öffnen → das Raster „Sessions“.
2. „Gehe zu → Einstellungen“ im Menü → die Seite Einstellungen, ihre Überschrift hat den Fokus, der Knopf im Ribbon ist gewählt.
3. → die Seitenleiste zeigt die Gliederung mit den Gruppen der Seite.
4. „Dokumente“ in der Gliederung → die Überschrift „Dokumente“ hat den Fokus, der Eintrag ist markiert.
5. „Automatisch speichern“ anhaken → das Häkchen im Menü „Datei“ ist gesetzt.
6. „Automatisch speichern“ wieder abhaken → das Häkchen im Menü ist weg.
7. „Dateien“ im Ribbon → die Seite Einstellungen ist zu, Dateien ist gewählt.

## 2. Die Vorgabe des Anbieters ändern

Datei: `vorgabe-des-anbieters.e2e.mjs`

- **Auslöser:** In der Gruppe „Anbieter“ „Für alle Ordner“ wählen und „Speichern“.
- **Ergebnis:** „Gespeichert“, die Seite bleibt stehen; „Neue Session“ schlägt danach diesen Anbieter und diese Session-Art vor.
- **Grenzen:** IPC und Hauptprozess, die die Vorgabe speichern und dem Dialog „Neue Session“ wieder geben.

Was darunter liegt: Rückfrage, stale, Tastatur und was „Speichern“ schreibt (`tests/unit/renderer/src/components/settings/SettingsProviders.test.ts`), das Zahnrad über dem Raster und der Schnellstart springen zur Gruppe (`tests/unit/renderer/src/components/frame/EnvironmentView.providers.test.ts`), die Vorgabe im Dialog (`tests/unit/renderer/src/components/dialogs/NewSessionDialog.providers.test.ts`).

### Journey: Die gespeicherte Vorgabe für alle Ordner steht im Dialog „Neue Session“

1. Umgebung Nordlicht öffnen → das Raster „Sessions“.
2. „Einstellungen“ im Ribbon → die Seite Einstellungen mit der Gruppe „Anbieter“.
3. „Für alle Ordner“ auf „Codex · Chat“, „Speichern“ → „Gespeichert“, die Seite bleibt stehen.
4. „Sessions“ im Ribbon → die Seite Sessions, die Einstellungen sind zu.
5. „Mit Optionen“ → der Dialog „Neue Session“ mit Anbieter Codex und Session-Art Chat.
6. Esc → der Dialog ist zu.

## 3. Die Leiste anpassen

Datei: `leiste-anpassen.e2e.mjs`

- **Auslöser:** Einen Bereich im Ribbon ziehen; Rechtsklick auf einen Bereich und „Ausblenden“; ein Häkchen unter „Bereiche in der Leiste“.
- **Ergebnis:** Das Ribbon zeigt die gewählten Bereiche in der eigenen Reihenfolge, auch nach einem Neustart.
- **Grenzen:** Ziehen im echten Fenster, `settings.json` über einen Neustart.

Was darunter liegt: Menü, Tastatur, Zurücksetzen und die Lücke beim Ziehen (`tests/unit/renderer/src/components/frame/AppRibbon.customise.test.ts`), Reihenfolge als Regel (`tests/unit/renderer/src/frame/ribbon-order.node.test.ts`), die Häkchen (`tests/unit/renderer/src/components/settings/SettingsGeneral.test.ts`).

### Journey: Gezogene Reihenfolge und ausgeblendeter Bereich gelten nach dem Neustart

1. Umgebung Nordlicht öffnen → das Ribbon beginnt mit Workspace.
2. „Studio“ vor „Workspace“ ziehen → Studio steht zuoberst, Workspace darunter.
3. Rechtsklick auf „Inbox“, „Ausblenden“ → Inbox fehlt im Ribbon.
4. Minimap neu starten, Nordlicht öffnen → Studio steht zuoberst, Inbox fehlt.
5. „Einstellungen“, „Inbox“ anhaken → Inbox steht wieder im Ribbon.

## 4. Knopf Schließen

Datei: `knopf-schliessen-beendet.e2e.mjs`

- **Auslöser:** Die Einstellung „Knopf Schließen“ auf „beenden“, danach das letzte Fenster schließen (ADR 0025, app-rahmen/80).
- **Ergebnis:** Mit der Vorgabe „in den Tray“ verbirgt Schließen das Fenster; mit „beenden“ beendet das letzte geschlossene Fenster die App, sofort und ohne Neustart.
- **Grenzen:** Schließen aus dem Hauptprozess (`host.window`), der Tray (`host.tray`, Ersatz über `MINIMAP_E2E_TRAY=1`), `settings.json` über IPC, das Ende des Hauptprozesses.

Die Journey startet die App mit dem Ersatz des Trays neu, stellt danach „in den Tray“ wieder ein und startet ohne Tray. Die Seite Einstellungen prüft `tests/unit/renderer/src/components/settings/SettingsGeneral.test.ts`.

### Journey: Mit „in den Tray“ verbirgt Schließen, mit „beenden“ beendet das letzte Fenster die App

1. Umgebung Nordlicht öffnen → der Tray nennt Nordlicht.
2. Fenster schließen → verborgen, dieselbe Zahl Fenster.
3. „Zeigen“ im Tray → das Fenster ist wieder sichtbar.
4. „Knopf Schließen“ auf „beenden“ → gespeichert, ohne Neustart.
5. Alle Fenster schließen → die App endet.
