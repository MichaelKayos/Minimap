# Job 16: Minimap einstellen

> Wenn Minimap anders arbeiten soll, als es vorgibt, will ich die Einstellungen an einer Stelle finden und ändern, damit die Änderung überall gilt, wo sie wirkt.

`describe` je Use Case: `Minimap einstellen › <Use Case>`. Bestand und Herkunft der Fälle: testing/60, `## Comments`.

## Ausgangslage

Aus Nordlicht (`seedFixtures`): Umgebung Nordlicht mit ihren Sessions, Dateien in der Seitenleiste.

`ausgangslage.mjs` stellt nach jeder Journey zurück, was sie einstellt: Automatisch speichern aus, Dateien als gemerkten Bereich (über die App und in `settings.json`), Reihenfolge und Auswahl der Bereiche im Ribbon, keine abgeschaltete Erweiterung und Claude Code im Terminal als Vorgabe des Anbieters.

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

## 5. Eine Erweiterung abschalten

Datei: `erweiterung-abschalten.e2e.mjs` (erweiterungen/07)

- **Auslöser:** Der Schalter einer Kern-Erweiterung in der Gruppe „Erweiterungen“ am Ende der Seite Einstellungen.
- **Ergebnis:** Abschalten wirkt sofort und ohne Neustart: Status „aus“, ihr Eintrag im Menü ist aus. Der Zustand bleibt über einen Neustart; Einschalten bringt die Erweiterung samt Menü und Seite zurück. Hat sie laufende Arbeit (Inbox: Turns), fragt das Fenster vorher wie beim Beenden; „Abbrechen“ lässt sie an (erweiterungen/08).
- **Grenzen:** Menü des Hauptprozesses, die Routen der Erweiterung im Hauptprozess (`switchMainPlugins`), `settings.json` über einen Neustart; für die laufende Arbeit die Zustellung der Inbox mit der Ersatz-CLI (`INBOX_WAIT`; Profil, Chats, `.gitignore` und `agents.json` stellt `useInboxTurnState` in `ausgangslage.mjs` zurück).

Was darunter liegt: Liste, Status als Wort de/en, Tastatur und Summenzeile (`tests/unit/renderer/src/components/settings/SettingsExtensionsGroup.test.ts`, `tests/unit/renderer/src/components/extensions/SettingsExtensions.test.ts`), Einstellungen aus dem Schema (`tests/unit/renderer/src/extensions/core-entries.node.test.ts`, `tests/unit/renderer/src/composables/use-extension-list.node.test.ts`), Bereiche im Hauptprozess (`tests/unit/main/ipc/plugins/switch.test.ts`), Menü und Suche (`tests/unit/main/menu/menu.test.ts`, `tests/unit/renderer/src/search/sources/actions.node.test.ts`), offene Seite und Effekt-Bereiche im Fenster (`tests/unit/renderer/src/plugins/switch.node.test.ts`).

### Journey: Abschalten wirkt ohne Neustart, bleibt über einen Neustart, und Einschalten bringt den Systemmonitor zurück

1. Umgebung Nordlicht öffnen, „Einstellungen“ im Ribbon, „Erweiterungen“ in der Gliederung → die Überschrift „Erweiterungen“ hat den Fokus, der Systemmonitor steht als „an“.
2. Den Systemmonitor abhaken → „aus“, „Diagnose › Systemmonitor“ ist im Menü aus.
3. Minimap neu starten, Nordlicht öffnen → der Eintrag im Menü ist weiter aus; in den Einstellungen steht der Systemmonitor als „aus“.
4. Den Systemmonitor anhaken → „an“, der Eintrag im Menü ist wieder wählbar.
5. „Diagnose › Systemmonitor“ → die Seite Systemmonitor.

### Journey: Laufen Turns der Inbox, fragt das Abschalten wie das Beenden; „Abbrechen“ lässt sie an

1. Umgebung Nordlicht öffnen, Inbox, Rolle „E2E Abschalten“ freigeben, „Neue Unterhaltung“ mit „INBOX_WAIT“ → die Zustellung ist in Arbeit.
2. „Einstellungen“, „Erweiterungen“, die Inbox abhaken → die Rückfrage „1 Inbox-Turn wird beendet. Inbox abschalten?“.
3. „Abbrechen“ → die Inbox bleibt „an“.
4. Die Inbox abhaken, „Inbox abschalten“ → „aus“.

Rückfragen in allen Fenstern und die Felder der Canvas prüfen `tests/unit/main/ipc/plugins/switch-off.test.ts` und `tests/unit/renderer/src/plugins/leaving.node.test.ts`.

## 6. Erweiterungen eines Ordners vertrauen

Datei: `erweiterungen-vertrauen.e2e.mjs` (erweiterungen/11)

- **Auslöser:** Einen Ordner öffnen, der unter `.minimap/extensions/` Erweiterungen mitbringt, denen nicht vertraut wird; nach einer Änderung an ihren Dateien erneut.
- **Ergebnis:** Die Vertrauensfrage nennt Ordner und Erweiterungen, der Fokus steht auf „Nicht starten“. „Vertrauen und starten“ speichert den Hash je Erweiterung für den Ordner, die Erweiterung ist „an“. Ändert sich ihr Inhalt, fragt Minimap beim nächsten Öffnen erneut, mit „geändert“; nach Esc steht sie als „nicht vertraut“.
- **Grenzen:** Dateien im Ordner der Umgebung, der Hash im Hauptprozess, `extension-trust.json` in den Nutzerdaten über einen Neustart.

Die Journey legt die Erweiterung vor jedem Fall an und löscht danach `.minimap/extensions/` in Nordlicht und `extension-trust.json`. Was darunter liegt: Dialog, Marken, Zeile zum Risiko, Fokus und Esc (`tests/unit/renderer/src/components/extensions/ExtensionTrustDialog.test.ts`), wann das Fenster fragt und Zurücknehmen (`tests/unit/renderer/src/stores/extension-trust.node.test.ts`, `tests/unit/renderer/src/components/settings/SettingsExtensionsGroup.test.ts`), Hash, Speicher, Adressen je Umgebung und Protokoll (`tests/unit/main/ipc/plugins/extension-trust.test.ts`, `tests/unit/shared/extension-api/trust.test.ts`).

### Journey: Die Frage kommt beim ersten Öffnen und nach einer Änderung erneut; erst nach dem Vertrauen ist sie an

1. Nordlicht mit einer Erweiterung unter .minimap/extensions/ öffnen → die Vertrauensfrage nennt den Ordner und die Erweiterung, der Fokus steht auf „Nicht starten“.
2. „Vertrauen und starten“ → die Frage ist zu; die Nutzerdaten halten den Hash der Erweiterung für Nordlicht.
3. „Einstellungen“, „Erweiterungen“ → Team-Notizen steht unter „Aus diesem Ordner“ als „an“.
4. Das Bündel der Erweiterung ändern, Minimap neu starten, Nordlicht öffnen → die Frage kommt erneut, mit „geändert“.
5. Esc → die Frage ist zu; in den Einstellungen steht Team-Notizen als „nicht vertraut“.

## 7. Eine Erweiterung stürzt ab

Datei: `erweiterung-abgestuerzt.e2e.mjs` (erweiterungen/12)

- **Auslöser:** Der Haupt-Teil einer Erweiterung aus den Nutzerdaten bringt den Erweiterungs-Host zum Absturz, auch nach dessen Neustart; danach ein Start mit `--safe-mode`.
- **Ergebnis:** Das Fenster bleibt bedienbar. Der Host startet einmal neu; nach dem zweiten Absturz ist die Erweiterung als „fehlgeschlagen · abgestürzt“ abgeschaltet, ein leiser Hinweis ohne Aktion sagt es. Im abgesicherten Start steht „ohne Erweiterungen“ in der Statusleiste, der Hinweis darauf kommt einmal, die Gruppe „Erweiterungen“ zeigt die Zeile „Abgesicherter Start“ mit „Normal neu starten“, die Erweiterung steht als „aus“.
- **Grenzen:** Der Host als eigener Prozess, der Absturz und sein Neustart, die Dateien in `userData/extensions/`, der Schalter beim Start und das Menü des Hauptprozesses.

Die Journey legt die Probe (`fixtures/erweiterungen/absturz-probe`) nach dem Öffnen in die Nutzerdaten und löscht danach `extensions/` im Profil. „Normal neu starten“ und „Hilfe › Ohne Erweiterungen neu starten“ klickt sie nicht: `app.relaunch` startet eine App, die Playwright nicht verfolgt. Was darunter liegt: Aufsicht, Neustart, Endlosschleife, Schuld und Aufrufe (`tests/unit/main/ipc/plugins/extension-host.test.ts`), der Host selbst (`tests/unit/extension-host/run.test.ts`), Neustart mit Schalter (`tests/unit/main/app/extension-host-parts.test.ts`, `tests/unit/main/adapters/electron/relaunch.test.ts`), Hinweis, Wort und Zeile (`tests/unit/renderer/src/stores/user-extensions.node.test.ts`, `tests/unit/renderer/src/components/frame/EnvironmentStatusBar.test.ts`, `tests/unit/renderer/src/components/settings/SettingsExtensionsGroup.test.ts`).

### Journey: Nach dem zweiten Absturz ist die Probe mit Grund abgeschaltet, das Fenster bleibt bedienbar, der abgesicherte Start lässt sie aus

1. Nordlicht öffnen, die Probe in die Nutzerdaten legen, „Einstellungen“, „Erweiterungen“ → der Host startet ihren Haupt-Teil, sie stürzt ab, der Host startet einmal neu, sie stürzt wieder ab.
2. → ein leiser Hinweis „„Absturz-Probe“ ist abgestürzt und wurde abgeschaltet“ ohne Aktion; die Probe steht als „fehlgeschlagen · abgestürzt“.
3. „Dokumente“ in der Gliederung → das Fenster ist bedienbar, die Überschrift „Dokumente“ hat den Fokus.
4. Minimap mit --safe-mode neu starten, Nordlicht öffnen → in der Statusleiste „ohne Erweiterungen“, einmal der Hinweis „Gestartet ohne Erweiterungen von Nutzern“; „Hilfe › Ohne Erweiterungen neu starten“ steht im Menü.
5. „Einstellungen“, „Erweiterungen“ → die Zeile „Abgesicherter Start“ mit „Normal neu starten“, die Probe steht als „aus“.
