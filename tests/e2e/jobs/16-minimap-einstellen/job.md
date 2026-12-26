# Job 16: Minimap einstellen

> Wenn Minimap anders arbeiten soll, als es vorgibt, will ich die Einstellungen an einer Stelle finden und ändern, damit die Änderung überall gilt, wo sie wirkt.

`describe` je Use Case: `Minimap einstellen › <Use Case>`. Bestand und Herkunft der Fälle: testing/60, `## Comments`.

## Ausgangslage

Aus Nordlicht (`seedFixtures`): Umgebung Nordlicht mit ihren Sessions, Dateien in der Seitenleiste.

`ausgangslage.mjs` stellt nach jeder Journey zurück, was sie einstellt: Automatisch speichern aus, Dateien als gemerkten Bereich (über die App und in `settings.json`), Reihenfolge und Auswahl der Bereiche im Ribbon, keine abgeschaltete Erweiterung und Claude Code im Terminal als Vorgabe des Anbieters.

Ersatzteile: keine über Nordlicht hinaus. Echt sind Fenster, Fokus, IPC, das Menü des Hauptprozesses und die gespeicherten Einstellungen.

## 1. Einstellungen öffnen und ändern

Datei: `einstellungen-oeffnen.e2e.mjs`

- **Auslöser:** „Gehe zu → Einstellungen“ im Menü oder „Einstellungen“ im Ribbon; ein Eintrag der Gliederung in der Seitenleiste; ein Feld eines Abschnitts.
- **Ergebnis:** Die Seite Einstellungen steht im Hauptbereich und zeigt einen Abschnitt (app-rahmen/84); über das Menü hat der Filter der Gliederung den Fokus, über das Ribbon der Titel. Die Seitenleiste zeigt die Gliederung; ein Eintrag zeigt seinen Abschnitt, dessen Titel den Fokus bekommt; „Automatisch speichern“ wirkt sofort, das Häkchen im Menü „Datei“ folgt. Ein Bereich im Ribbon verlässt die Seite.
- **Grenzen:** Menü des Hauptprozesses (Gehe zu, Häkchen), Fenster und Fokus nach dem Sprung, `settings.json` über IPC.

Was darunter liegt: Gliederung, Filter und Tastatur (`tests/unit/renderer/src/components/frame/SidePanel.settings.test.ts`, `tests/unit/renderer/src/settings/settings-sections.node.test.ts`), ein Abschnitt je Seite, Titel und Auswahlfeld ohne Gliederung (`tests/unit/renderer/src/components/settings/SettingsPage.test.ts`), Sprung zum Abschnitt (`tests/unit/renderer/src/components/settings/SettingsPage.links.test.ts`), das Häkchen im Menü (`tests/unit/main/adapters/electron/menu-template.test.ts`).

### Journey: Gehe zu öffnet die Einstellungen, die Gliederung springt, und Automatisch speichern folgt im Menü

1. Umgebung Nordlicht öffnen → das Raster „Sessions“.
2. „Gehe zu → Einstellungen“ im Menü → die Seite Einstellungen mit dem Abschnitt „Allgemein“, der Filter der Gliederung hat den Fokus, der Knopf im Ribbon ist gewählt.
3. → die Seitenleiste zeigt die Gliederung mit den Gruppen der Seite.
4. „Dokumente“ in der Gliederung → die Seite zeigt nur den Abschnitt „Dokumente“, seine Überschrift hat den Fokus, der Eintrag ist markiert.
5. „Allgemein“ in der Gliederung → der Abschnitt „Allgemein“, seine Überschrift hat den Fokus.
6. „Automatisch speichern“ anhaken → das Häkchen im Menü „Datei“ ist gesetzt.
7. „Automatisch speichern“ wieder abhaken → das Häkchen im Menü ist weg.
8. „Dateien“ im Ribbon → die Seite Einstellungen ist zu, Dateien ist gewählt.

## 2. Die Vorgabe des Anbieters ändern

Datei: `vorgabe-des-anbieters.e2e.mjs`

- **Auslöser:** Im Abschnitt „Anbieter / Vorgaben“ den „Standard-Anbieter“ für alle Ordner wählen (app-rahmen/86).
- **Ergebnis:** Ohne Knopf „Speichern“ gilt die Wahl kurz danach, die Seite bleibt stehen; „Neue Session“ schlägt danach diesen Anbieter und diese Session-Art vor.
- **Grenzen:** IPC und Hauptprozess, die die Vorgabe speichern und dem Dialog „Neue Session“ wieder geben.

Was darunter liegt: Frist, Schreiben beim Verlassen, Rückfrage beim Abschalten in der Zeile, stale und Tastatur (`tests/unit/renderer/src/components/settings/SettingsProviderDefaults.test.ts`), eine Änderung während des Schreibens (`tests/unit/renderer/src/composables/use-provider-draft.test.ts`), Verbindungen und Diagnose ohne Hinweissätze (`tests/unit/renderer/src/components/settings/SettingsProviderChecks.test.ts`), das Zahnrad über dem Raster und der Schnellstart springen zur Gruppe (`tests/unit/renderer/src/components/frame/EnvironmentView.providers.test.ts`), die Vorgabe im Dialog (`tests/unit/renderer/src/components/dialogs/NewSessionDialog.providers.test.ts`).

### Journey: Die gespeicherte Vorgabe für alle Ordner steht im Dialog „Neue Session“

1. Umgebung Nordlicht öffnen → das Raster „Sessions“.
2. „Einstellungen“ im Ribbon, „Anbieter“ in der Gliederung → die Seite Einstellungen mit dem Abschnitt „Anbieter / Vorgaben“.
3. „Standard-Anbieter · Alle Ordner“ auf „Codex · Chat“ → kurz danach gespeichert, ohne Knopf, die Seite bleibt stehen.
4. „Sessions“ im Ribbon → die Seite Sessions, die Einstellungen sind zu.
5. „Mit Optionen“ → der Dialog „Neue Session“ mit Anbieter Codex und Session-Art Chat.
6. Esc → der Dialog ist zu.

## 3. Die Leiste anpassen

Datei: `leiste-anpassen.e2e.mjs`

- **Auslöser:** Einen Bereich im Ribbon ziehen; Rechtsklick auf einen Bereich und „Ausblenden“; ein Häkchen oder „nach oben“ unter „Ribbon“ in den Einstellungen (app-rahmen/85).
- **Ergebnis:** Das Ribbon zeigt die gewählten Bereiche in der eigenen Reihenfolge, auch nach einem Neustart.
- **Grenzen:** Ziehen im echten Fenster, `settings.json` über einen Neustart.

Was darunter liegt: Menü, Tastatur, Zurücksetzen und die Lücke beim Ziehen (`tests/unit/renderer/src/components/frame/AppRibbon.customise.test.ts`), Reihenfolge als Regel (`tests/unit/renderer/src/frame/ribbon-order.node.test.ts`), Häkchen, Pfeile und „Ausgeblendet“ unter „Ribbon“ (`tests/unit/renderer/src/components/settings/SettingsGeneralSection.test.ts`, `tests/unit/renderer/src/settings/ribbon-moves.node.test.ts`).

### Journey: Gezogene Reihenfolge und ausgeblendeter Bereich gelten nach dem Neustart

1. Umgebung Nordlicht öffnen → das Ribbon beginnt mit Workspace.
2. „Studio“ vor „Workspace“ ziehen → Studio steht zuoberst, Workspace darunter.
3. Rechtsklick auf „Inbox“, „Ausblenden“ → Inbox fehlt im Ribbon.
4. Minimap neu starten, Nordlicht öffnen → Studio steht zuoberst, Inbox fehlt.
5. „Einstellungen“, „Inbox“ anhaken → Inbox steht wieder im Ribbon.
6. „Workspace nach oben“ unter „Ribbon“ → Workspace steht wieder zuoberst, Studio darunter.

## 4. Knopf Schließen

Datei: `knopf-schliessen-beendet.e2e.mjs`

- **Auslöser:** Die Einstellung „Fenster schließen“ (`closeButton`) auf „App beenden“, danach das letzte Fenster schließen (ADR 0025, app-rahmen/80).
- **Ergebnis:** Mit der Vorgabe „in den Tray“ verbirgt Schließen das Fenster; mit „beenden“ schließt das letzte Fenster wie ohne Tray, sofort und ohne Neustart: unter Windows und Linux endet die App, unter macOS bleibt sie im Dock (der Treiber wartet je System, `restartAfterLastWindowClosed` in `tests/e2e/support/system.mjs`; die Regel prüft `tests/unit/main/app/window-lifecycle.test.ts`).
- **Grenzen:** Schließen aus dem Hauptprozess (`host.window`), der Tray (`host.tray`, Ersatz über `MINIMAP_E2E_TRAY=1`), `settings.json` über IPC, das Ende des Hauptprozesses bzw. der App ohne Fenster.

Die Journey startet die App mit dem Ersatz des Trays neu, stellt danach „in den Tray“ wieder ein und startet ohne Tray. Die Zeile „Fenster schließen“ der Seite Einstellungen, auch ohne Tray („Kein Tray“), prüft `tests/unit/renderer/src/components/settings/SettingsGeneralSection.test.ts`.

### Journey: Mit „in den Tray“ verbirgt Schließen, mit „beenden“ schließt das letzte Fenster wie ohne Tray

1. Umgebung Nordlicht öffnen → der Tray nennt Nordlicht.
2. Fenster schließen → verborgen, dieselbe Zahl Fenster.
3. „Zeigen“ im Tray → das Fenster ist wieder sichtbar.
4. „Fenster schließen“ auf „App beenden“ → gespeichert, ohne Neustart.
5. Alle Fenster schließen → kein Fenster bleibt, die App handelt wie ohne Tray.

## 5. Eine Erweiterung abschalten

Datei: `erweiterung-abschalten.e2e.mjs` (erweiterungen/07)

- **Auslöser:** Der Schalter einer Kern-Erweiterung in der Gruppe „Erweiterungen“ der Seite Einstellungen.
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

### Journey: Abschalten nimmt Bereich und Knöpfe des Studios ohne Neustart weg, Einschalten bringt sie zurück

Datei: `studio-aus-und-an.e2e.mjs` (erweiterungen/36).

1. Umgebung Nordlicht öffnen → „Studio“ im Ribbon.
2. „Einstellungen“, „Erweiterungen“, das Design-Studio abhaken → „aus“; „Studio“ fehlt im Ribbon.
3. Das Design-Studio anhaken → „an“; „Studio“ ist zurück.
4. „Studio“ im Ribbon → die Liste „Prototypen“ und „Idee ausarbeiten“ (Assistenten, erweiterungen/31) in der Seitenleiste.

### Journey: Wartet ein Auftrag, fragt das Abschalten vorher; „Abbrechen“ lässt das Studio an

Datei: `studio-aus-und-an.e2e.mjs` (erweiterungen/36, Kriterium 3). Prototyp, Rückmeldung und Auftrag legt die Journey über die Kanäle des Studios an (der Weg über Gast und Notiz gehört zu Job 17) und löscht sie danach samt `studio-handoffs.json` im Profil. Dass die Pipe des MCP-Servers „studio“ mit dem Abschalten schließt, prüfen `tests/unit/main/ipc/plugins/design-studio.test.ts` und `tests/unit/main/studio/tool-server-run.test.ts`.

1. Umgebung Nordlicht mit einem Prototyp öffnen, ein Auftrag an „Dateiliste überarbeiten“ → er wartet (die Session ist beschäftigt).
2. „Einstellungen“, „Erweiterungen“, das Design-Studio abhaken → die Rückfrage „1 Auftrag des Studios wird nicht zugestellt. Design-Studio abschalten?“.
3. „Abbrechen“ → das Design-Studio bleibt „an“, „Studio“ steht im Ribbon.
4. Das Design-Studio abhaken, „Design-Studio abschalten“ → „aus“; „Studio“ fehlt im Ribbon.

### Journey: Mit abgeschaltetem Design-Studio lädt die App-Vorschau eines Chats die lokale Seite

Datei: `chat-vorschau-ohne-studio.e2e.mjs` (erweiterungen/36, Kriterium 2). Die App läuft mit dem Ersatz für Ollama (`MINIMAP_E2E_OLLAMA=1`) wie in Job 03, Use Case 11; die Seite kommt von einem HTTP-Server der Journey auf `127.0.0.1`. `afterEach` stellt `agents.json` und den Schalter zurück, startet ohne Ersatz neu und löscht die Ollama-Dateien im Profil und `notiz.md`.

1. Das Design-Studio in den Einstellungen aus, App mit dem Ersatz für Ollama, Nordlicht öffnen → „Studio“ fehlt im Ribbon.
2. „Mit Optionen“, Ollama, `qwen3:1.7b`, „Nur lesen“, Erste Nachricht, „Starten“ → die Antwort des Modells im Chat (ohne Dateifreigabe; die Journey prüft die Vorschau, nicht das Schreiben).
3. „Weitere Aktionen“, „App-Vorschau“ → der Dialog „App-Vorschau“ mit dem Feld „Lokale Adresse“.
4. Die Adresse eines lokalen Servers, „Vorschau öffnen“ → ein Gast lädt die Seite, ihr Titel ist „Vorschau ohne Studio“.

Rückfragen in allen Fenstern und die Felder der Canvas prüfen `tests/unit/main/ipc/plugins/switch-off.test.ts` und `tests/unit/renderer/src/plugins/leaving.node.test.ts`.

## 6. Erweiterungen eines Ordners vertrauen

Datei: `erweiterungen-vertrauen.e2e.mjs` (erweiterungen/11)

- **Auslöser:** Einen Ordner öffnen, der unter `.minimap/extensions/` Erweiterungen mitbringt, denen nicht vertraut wird; nach einer Änderung an ihren Dateien erneut.
- **Ergebnis:** Die Vertrauensfrage nennt Ordner und Erweiterungen, der Fokus steht auf „Nicht starten“. „Vertrauen und starten“ speichert den Hash je Erweiterung für den Ordner, die Erweiterung ist „an“. Ändert sich ihr Inhalt, fragt Minimap beim nächsten Öffnen erneut, mit „geändert“; nach Esc steht sie als „nicht vertraut“.
- **Grenzen:** Dateien im Ordner der Umgebung, der Hash im Hauptprozess, `extension-trust.json` in den Nutzerdaten über einen Neustart.

Die Journey legt die Erweiterung vor jedem Fall an und löscht danach `.minimap/extensions/` in Nordlicht und `extension-trust.json`. Was darunter liegt: Dialog, Marken, Zeile zum Risiko, Fokus und Esc (`tests/unit/renderer/src/components/extensions/ExtensionTrustDialog.test.ts`), wann das Fenster fragt und Zurücknehmen (`tests/unit/renderer/src/stores/extension-trust.node.test.ts`, `tests/unit/renderer/src/components/settings/SettingsExtensionsGroup.test.ts`), Hash, Speicher, Adressen je Umgebung und Protokoll (`tests/unit/main/ipc/plugins/extension-trust.platform.test.ts`, `tests/unit/shared/extension-api/trust.test.ts`).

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

1. Nordlicht öffnen, die Probe in die Nutzerdaten legen, „Einstellungen“, „Erweiterungen“ → der Host startet ihren Haupt-Teil gleich (sie wartet auf `environment.opened`, und Nordlicht ist schon offen, erweiterungen/19), sie stürzt ab, der Host startet einmal neu und sie gleich wieder (sie lief vorher), sie stürzt wieder ab.
2. → ein leiser Hinweis „„Absturz-Probe“ ist abgestürzt und wurde abgeschaltet“ ohne Aktion; die Probe steht als „fehlgeschlagen · abgestürzt“.
3. „Dokumente“ in der Gliederung → das Fenster ist bedienbar, die Überschrift „Dokumente“ hat den Fokus.
4. Minimap mit --safe-mode neu starten, Nordlicht öffnen → in der Statusleiste „ohne Erweiterungen“, einmal der Hinweis „Gestartet ohne Erweiterungen von Nutzern“; „Hilfe › Ohne Erweiterungen neu starten“ steht im Menü.
5. „Einstellungen“, „Erweiterungen“ → die Zeile „Abgesicherter Start“ mit „Normal neu starten“, die Probe steht als „aus“.

## 8. Den MCP-Endpunkt starten und stoppen

Datei: `mcp-endpunkt-starten.e2e.mjs` (mcp-server/07)

- **Auslöser:** In der Gruppe „MCP-Server“ (direkt nach „Erweiterungen“) einen Port wählen, „Starten“, danach „Stoppen“.
- **Ergebnis:** Der Zustand steht als Wort da: „aus“, „läuft auf Port n“ mit der Adresse, „gestoppt“. Solange er läuft, nimmt der Hauptprozess auf `127.0.0.1` und dem Port Verbindungen an und das Feld „Port“ ist gesperrt; gestoppt ist der Port frei.
- **Grenzen:** Der Hauptprozess bindet und gibt frei (TCP auf `127.0.0.1`), der Port aus `settings.json` über IPC, der gemeldete Zustand.

Die Journey nimmt einen freien Port des Systems, damit parallele Teile nicht auf denselben treffen; `afterEach` stoppt den Endpunkt und stellt den Port auf die Vorgabe 47615. Was darunter liegt: Zustände, Knöpfe, Port, Token und Rückfrage (`tests/unit/renderer/src/components/mcp-server/McpEndpoint.test.ts`), Server, Clients und die letzten 200 Aufrufe (`tests/unit/renderer/src/components/mcp-server/SettingsMcpServer.test.ts`), Store, Einstellungen und Ruhe außerhalb der Gruppe (`tests/unit/renderer/src/components/settings/SettingsMcpServerGroup.test.ts`), Binden, Token und Überwachung im Hauptprozess (`tests/unit/main/mcp-endpoint/endpoint.test.ts`, `tests/unit/main/ipc/routes/mcp-endpoint.test.ts`).

### Journey: Gestartet läuft der Endpunkt auf dem gewählten Port, gestoppt ist der Port wieder frei

1. Umgebung Nordlicht öffnen, „Einstellungen“ im Ribbon, „MCP-Server“ in der Gliederung → die Überschrift „MCP-Server“ hat den Fokus, der Endpunkt steht als „aus“.
2. Einen freien Port ins Feld „Port“ → der Port ist gemerkt, der Zustand bleibt „aus“.
3. „Starten“ → „läuft auf Port n“ mit der Adresse; auf dem Port nimmt der Hauptprozess Verbindungen an.
4. „Stoppen“ → „gestoppt“; der Port ist wieder frei, das Feld wieder änderbar.

## 9. Den MCP-Eintrag im Projekt einrichten und entfernen

Datei: `mcp-projekt-einrichten.e2e.mjs` (mcp-server/08)

- **Auslöser:** In der Gruppe „MCP-Server“ unter „Im Projekt“ „Einrichten …“, den Diff bestätigen; danach „Entfernen …“ und bestätigen.
- **Ergebnis:** Jeder eigene Eintrag steht mit seinem Zustand als Wort da: „nicht eingerichtet“, „eingerichtet“. Geschrieben wird erst nach der Bestätigung im Diff; `.mcp.json` enthält danach genau `minimap-extensions` und `minimap-inbox` (nur HTTP, Port, Token und Ordner über Variablen). Entfernen lässt ein leeres `mcpServers` stehen und die Datei selbst.
- **Grenzen:** Der Hauptprozess liest und schreibt die Datei im Ordner der Umgebung (atomar, über den Port der Umgebungsdateien), die Umgebung des Fensters als Ordner, der Diff aus dem Hauptprozess.

Die Journey löscht `.mcp.json` vorher und danach. Was darunter liegt: Eintrag, Zustände, Byte für Byte mit Tabs, CRLF und fremden Servern (`tests/unit/main/mcp-endpoint/project/mcp-json.test.ts`), `entry-modified`, `file-changed`, `file-invalid`, `write-failed` (`tests/unit/main/mcp-endpoint/project/setup.test.ts`), `folder-not-open` (`tests/unit/main/ipc/routes/mcp-project.test.ts`), Dialog, Abbrechen und neuer Diff nach einer Änderung (`tests/unit/renderer/src/components/mcp-server/McpProject.test.ts`, `tests/unit/renderer/src/components/settings/SettingsMcpServerGroup.project.test.ts`).

### Journey: Eingerichtet nach dem Diff steht der Eintrag in .mcp.json, entfernt bleibt ein leeres mcpServers

1. Umgebung Nordlicht öffnen, „Einstellungen“, „MCP-Server“ → unter „Im Projekt“ steht „.mcp.json“ mit „Datei fehlt“, beide Einträge „nicht eingerichtet“.
2. „Einrichten …“ → der Diff „„.mcp.json“ anlegen?“; „Einrichten“ → beide „eingerichtet“, `.mcp.json` enthält genau die beiden Einträge.
3. „Entfernen …“ → der Diff; „Entfernen“ → beide „nicht eingerichtet“, `.mcp.json` bleibt mit leerem `mcpServers`.

## 10. Eine Einstellung finden

Datei: `einstellung-finden.e2e.mjs` (app-rahmen/84)

- **Auslöser:** Strg+, (Cmd+,) und ein Wort im Filter der Gliederung, Enter.
- **Ergebnis:** Strg+, öffnet die Seite mit dem Fokus im Filter; statt der Gruppen stehen die Treffer da, Enter öffnet den ersten Abschnitt und setzt den Fokus auf das Feld seiner Zeile, der Filter ist danach leer.
- **Grenzen:** Das Kürzel über Fenster und Menü des Hauptprozesses (unter macOS wählt der Treiber den Menüeintrag, `pressSettingsKey` in `tests/e2e/support/system.mjs`), Fenster und Fokus nach dem Sprung.

Was darunter liegt: Treffer, Tasten und Esc, Unterpunkte der Gliederung (`tests/unit/renderer/src/settings/settings-filter.node.test.ts`, `tests/unit/renderer/src/components/frame/SidePanel.settings.test.ts`), Sprung, Markierung, fehlende Zeile und der Titel „Gruppe / Abschnitt“ (`tests/unit/renderer/src/components/settings/SettingsPage.test.ts`), Strg+, mit eingeklappter Seitenleiste und im Terminal (`tests/unit/renderer/src/components/frame/EnvironmentView.ribbon.test.ts`, `tests/unit/renderer/src/terminal/terminal-keys.node.test.ts`).

### Journey: Strg+, setzt den Fokus in den Filter, Enter springt zur Zeile

1. Umgebung Nordlicht öffnen → das Raster „Sessions“.
2. Strg+, → die Seite Einstellungen mit dem Abschnitt „Allgemein“, der Filter der Gliederung hat den Fokus.
3. „Sprache“ tippen → statt der Gruppen steht der Treffer „Sprache“ mit seinem Abschnitt da.
4. Enter → das Auswahlfeld „Sprache“ hat den Fokus, der Filter ist leer, die Gruppen stehen wieder da.

## 11. Beiträge einer Nutzer-Erweiterung

Datei: `nutzer-erweiterung-beitraege.e2e.mjs` (erweiterungen/28, 29)

- **Auslöser:** Nordlicht öffnen, während in den Nutzerdaten eine Erweiterung mit Befehl im Menü, Ribbon-Bereich und Statuswort liegt; ihr Befehl im Menü; „Gehe zu“ zu ihrem Bereich; ihr Schalter in der Gruppe „Erweiterungen“.
- **Ergebnis:** Der Befehl steht im Menü „Ansicht“, ihr Bereich im Ribbon und unter „Gehe zu“. Der Befehl lädt das Bündel und setzt das Statuswort in der Statusleiste; „Gehe zu“ wählt den Bereich, seine Liste aus dem Bündel steht in der Seitenleiste. Abgehakt steht sie als „aus“, und ohne Neustart fehlen Menüeinträge, Bereich und Statuswort.
- **Grenzen:** Menü des Hauptprozesses, die Dateien in `userData/extensions/`, das Bündel über das Protokoll `minimap-extension:`, der Schalter über IPC.

Die Journey legt die Erweiterung vor dem Fall in die Nutzerdaten und löscht danach `extensions/` im Profil. Was darunter liegt: Platz, Titel aus dem Katalog, Kürzel und Rückfall (`tests/unit/main/ipc/plugins/user-menu.test.ts`), Bereich, Liste und Zähler (`tests/unit/renderer/src/components/frame/user-plugin-area.test.ts`, `tests/unit/renderer/src/frame/user-areas.node.test.ts`), das Statuswort (`tests/unit/renderer/src/components/frame/EnvironmentStatusBar.status.test.ts`).

### Journey: Menü, Ribbon und Statuswort einer Nutzer-Erweiterung stehen da und gehen mit ihrem Schalter ohne Neustart

1. Nordlicht mit der Erweiterung „Notiz-Stapel“ in den Nutzerdaten öffnen, „Einstellungen“, „Erweiterungen“ → sie steht als „an“; „Ansicht › Notizen zeigen“ und „Gehe zu › Notizen“ stehen im Menü, „Notizen“ im Ribbon.
2. „Ansicht › Notizen zeigen“ → das Bündel lädt, in der Statusleiste steht „gezeigt“.
3. „Gehe zu › Notizen“ → der Bereich ist gewählt, seine Liste aus dem Bündel steht in der Seitenleiste.
4. „Einstellungen“, „Erweiterungen“, Notiz-Stapel abhaken → „aus“; ohne Neustart fehlen beide Einträge im Menü, der Bereich im Ribbon und das Statuswort.

## 12. Einen Prompttext anpassen

Datei: `prompttext-anpassen.e2e.mjs` (cli-aufrufe/25)

- **Auslöser:** Workflow › Vorlagen, Reiter „Prompt-Texte“: einen Text wählen, ändern, „Speichern“; später „Zurücksetzen“.
- **Ergebnis:** Im Kopf der Seite steht „Dieser Rechner“. Der gespeicherte Text steht als „geändert“ da, und der nächste Turn, der ihn nimmt, bekommt ihn im stdin der CLI; „Zurücksetzen“ bringt die Vorgabe, auch für den Turn danach.
- **Grenzen:** IPC (`prompts.override.set` und `prompts.override.reset`), `prompts.json` im Profil über den Hauptprozess, der Turn der Inbox bis zur Eingabe der Ersatz-CLI (`printTurn` in `tests/fakes/platform.ts` antwortet nur mit `INBOX_REPLY` im stdin). Profil, Chats, `.gitignore` und `agents.json` stellt `useInboxTurnState` zurück, den Text die Journey selbst über die App.

Was darunter liegt: Liste, Entwurf, Gründe als Wort, Marken und `block.untrusted` (`tests/unit/renderer/src/components/workflow/PromptTextsTab.test.ts`, `tests/unit/renderer/src/workflow/prompt-texts.node.test.ts`), die Geltung je Reiter (`tests/unit/renderer/src/components/settings/SettingsTemplates.test.ts`), Lesen und Schreiben der Abweichungen (`tests/unit/main/prompts/`).

### Journey: Der gespeicherte Text geht mit dem nächsten Turn an die CLI; „Zurücksetzen“ bringt die Vorgabe

1. Umgebung Nordlicht öffnen, Inbox, Rolle „E2E Prompttext“ freigeben → kein „Rollen prüfen“ mehr.
2. „Einstellungen“, Workflow › Vorlagen, Reiter „Prompt-Texte“ → im Kopf „Dieser Rechner“.
3. `inbox.section.role` wählen → das Feld zeigt „Rolle:“, Zustand „Vorgabe“.
4. „Rolle (INBOX_REPLY):“ eintippen, „Speichern“ → Zustand „geändert“.
5. Inbox, „Neue Unterhaltung“ an „E2E Prompttext“ mit „Bitte bestätigen“ → die Antwort der Ersatz-CLI steht im Chat.
6. Einstellungen, `inbox.section.role`, „Zurücksetzen“ → das Feld zeigt „Rolle:“, Zustand „Vorgabe“.
7. Inbox, „Neue Unterhaltung“ mit „Noch einmal bestätigen“ → die Zustellung ist erledigt, ohne Antwort.

## 13. Ein Profil beim Start abbilden

Datei: `profil-beim-start.e2e.mjs` (cli-aufrufe/31, Q16)

- **Auslöser:** Im Teil „Aufruf“ (Anbieter › Aufruf) auf dem Weg „Terminal“ von Claude Code den Modus eines Profils ändern; danach im Dialog „Neue Session“ dieses Profil wählen und starten.
- **Ergebnis:** Der Dialog bietet die Profile statt der Wörter der CLI; der Start im Terminal nimmt den Modus der Abweichung, nicht die Vorgabe.
- **Grenzen:** `cli-calls.json` über IPC und Hauptprozess, der Startdienst bis zum Prozess im Terminal (die Ersatz-CLI `fake-claude-bg.cjs` schreibt ihren Aufruf nach `start-args.json`; das Durchreichen des Aufrufs steht in `tests/fakes/platform.ts`). Über Pipes bleibt der Modus fest (Q28); der Start ohne erste Nachricht scheitert dort am Vertrauen und geht ins Terminal.

Die Journey setzt Abweichungen und gemerkte Wahl über die App zurück, stellt `agents.json` wieder her und löscht `start-args.json`. Was darunter liegt: Profile, Namen, Warnung und Bestätigung im Dialog (`tests/unit/renderer/src/components/dialogs/NewSessionDialog.test.ts`, `NewSessionDialog.full.test.ts`), Abbildung, Abweichung und alte Wörter (`tests/unit/shared/cli-calls/start-profiles.test.ts`, `tests/unit/main/sessions/new-session-choices.test.ts`), der Hinweis zu `bypassPermissions` nach dem wirksamen Modus (`tests/unit/main/sessions/new-session-profile.test.ts`), `agy -i` (`tests/unit/main/cli-calls/profile-recording.test.ts`; im E2E gibt es keine Ersatz-CLI für `agy`).

### Journey: Die Abweichung eines Profils aus „Aufruf“ steht im Aufruf der gestarteten Session

1. Umgebung Nordlicht öffnen, „Einstellungen“, „Anbieter“ › „Aufruf“ → der Teil „Aufruf“ mit Claude Code.
2. Weg „Terminal“ → der Block „Profile“ mit „Arbeitsordner freigeben“, Zustand „Vorgabe“.
3. „Freigabemodus“ von „Arbeitsordner freigeben“ auf „Nicht fragen“ → Zustand „geändert · 1“.
4. „Sessions“, „Mit Optionen“ → der Dialog „Neue Session“ bietet die Profile, nicht die Wörter der CLI.
5. Profil „Arbeitsordner freigeben“, „Starten“ → Claude Code fragt im Terminal nach dem Vertrauen.
6. → der Versuch über Pipes und das Terminal starteten `claude --bg --permission-mode=dontAsk` (Q44) mit der Datei für den Server `minimap` (`--mcp-config`).
7. „j“ → Claude Code hat die Session angelegt (agents.json).

## 14. Erweiterung messen

`erweiterung-messen.e2e.mjs` · Die Messung aus dem Haupt-Teil einer Nutzer-Erweiterung erreicht den Monitor über die echte Host-Verbindung.

1. Messprobe im Prüfprofil installieren, neu starten und Nordlicht öffnen.
2. Unter „Diagnose“ den Systemmonitor öffnen. „Messungen von Erweiterungen“ aufklappen. Die Zeile nennt messprobe, abgleich und Erfolgreich.

## 15. Ein Konto hinzufügen

Datei: `konto-hinzufuegen.e2e.mjs` (mehrere-konten/06)

- **Auslöser:** Im Abschnitt „Anbieter / Konten“ „Konto hinzufügen …“, danach „Standardkonto“ für diesen Ordner und „Entfernen“.
- **Ergebnis:** Das Konto steht mit Namen und Ordner in der Liste, sein fehlender Ordner ist nach einer Rückfrage leer angelegt; die Wahl des Standardkontos gilt sofort. Entfernen nimmt es aus der Liste, der Ordner bleibt. Als Standardkonto bleibt es gewählt, bis der Nutzer ein anderes nimmt.
- **Grenzen:** `accounts.json` und `provider-settings.json` im Profil über IPC und Hauptprozess, der Konfigurationsordner auf der Platte.

`useAccountState` entfernt danach jedes weitere Konto über die App und löscht den Ordner. Was darunter liegt: Vorschlag, Gründe je Feld, Umbenennen, laufende Sessions, Tastatur und Fokus (`tests/unit/renderer/src/components/settings/SettingsAccounts.test.ts`), Wörter und Feld je Grund (`tests/unit/renderer/src/settings/accounts.node.test.ts`), Register und Ordnerregeln (`tests/unit/main/providers/accounts.test.ts`), Kontozustand (`tests/unit/main/providers/account-states.test.ts`), Standardkonto und sein Rückfall (`tests/unit/main/providers/preferences.test.ts`).

### Journey: Ein Konto mit neuem Ordner steht in der Liste und lässt sich als Standardkonto wählen; Entfernen lässt den Ordner stehen

1. Umgebung Nordlicht öffnen, „Einstellungen“, „Anbieter“ › „Konten“ → das erste Konto und das von Codex stehen da, ohne Standardkonto.
2. „Konto hinzufügen …“, Name „E2E Arbeit“ → als Ordner ist „~/.claude-e2e-arbeit“ vorgeschlagen.
3. Einen Ordner eintragen, den es nicht gibt, „Hinzufügen“ → Minimap fragt, ob es ihn leer anlegt.
4. „Anlegen“ → das Konto steht in der Liste, der Ordner ist da und leer.
5. „Standardkonto · Dieser Ordner“ auf „E2E Arbeit“ → gespeichert, ohne Knopf.
6. „Entfernen“, bestätigen → die Zeile ist weg, der Ordner bleibt; „Dieser Ordner“ steht auf „Entferntes Konto“.
7. Dort das Konto für alle Ordner wählen → mit einem Konto gibt es kein Standardkonto mehr zu wählen.

## 16. Ein Konto an- und abmelden

Datei: `konto-anmelden.e2e.mjs` (mehrere-konten/07)

- **Auslöser:** In der Zeile eines abgemeldeten Kontos „Anmelden …“, danach „Abmelden …“.
- **Ergebnis:** Die CLI fragt in einem Terminal unter der Zeile und bekommt, was man dort tippt; mit ihrem Ende schließt es sich, und die Zeile zeigt ohne Neustart den neuen Zustand als Wort.
- **Grenzen:** Hilfe und Befehl der CLI über den Hauptprozess, die PTY im Ordner des Kontos, der danach neu gelesene Kontozustand.

Was darunter liegt: Hilfe der CLI und Gründe (`tests/unit/shared/claude/auth-help.test.ts`, `tests/unit/main/providers/account-login.test.ts`), laufende Sessions, neue Kontokennung, „doppelt“, Neuladen und dass keine Ausgabe ins Protokoll kommt (`tests/unit/main/app/account-login.test.ts`), Knöpfe, Wahl und Fokus (`tests/unit/renderer/src/components/settings/AccountLogin.test.ts`). Das eine Konto von Codex (mehrere-konten/11) geht denselben Weg mit `codex login`; Stand und Befehl der CLI prüft `tests/unit/main/adapters/codex/account.test.ts`, den ganzen Ablauf `tests/unit/main/app/codex-account.test.ts`.

### Journey: Ein abgemeldetes Konto meldet sich im Terminal an und wieder ab

1. Ein Konto mit einem abgemeldeten Ordner eintragen → die Zeile zeigt „abgemeldet“ und „Anmelden …“.
2. „Anmelden …“, „Abo“ → die CLI fragt im Terminal nach dem Code, die Zeile zeigt „Anmeldung im Terminal“.
3. Code tippen, Enter → das Terminal ist weg, die Zeile zeigt „angemeldet“.
4. „Abmelden …“ → die Zeile zeigt wieder „abgemeldet“.

## 17. Den Namen eines Kontos an den Sessions sehen

Datei: `konto-umbenennen.e2e.mjs` (mehrere-konten/14)

- **Auslöser:** Bei zwei Konten im Abschnitt „Anbieter / Konten“ „Umbenennen“, danach das zweite Konto „Entfernen“.
- **Ergebnis:** Die Kacheln nennen hinter dem Anbieter den neuen Kontonamen, ohne Neustart. Mit nur noch einem Konto nennen sie wieder nur den Anbieter.
- **Grenzen:** `accounts.json` über IPC und Hauptprozess, das Ereignis `accounts.changed` an das Fenster.

`useAccountState` gibt dem ersten Konto danach seinen Namen „Claude“ zurück. Was darunter liegt: wann ein Name steht (`tests/unit/renderer/src/stores/accounts.node.test.ts`), Kachel, Leseansicht und Filter (`SessionTile.test.ts`, `ReadingView.test.ts`, `SessionFilterMenu.test.ts` unter `tests/unit/renderer/src/components/sessions/`).

### Journey: Der neue Name steht ohne Neustart auf der Kachel und verschwindet mit dem zweiten Konto

1. Zweites Konto „E2E Arbeit“ eingetragen, Umgebung Nordlicht öffnen, Sessions → die Kachel nennt „Claude“.
2. Einstellungen › Anbieter › Konten, „Claude“ in „E2E Privat“ umbenennen → die Zeile nennt den neuen Namen.
3. Zurück zu den Sessions → die Kachel nennt „Claude · E2E Privat“.
4. „E2E Arbeit“ entfernen → es bleibt ein Konto.
5. Zurück zu den Sessions → die Kachel nennt nur noch „Claude“.

## 18. Konten für ein Projekt auswählen

Datei: `konten-je-projekt.e2e.mjs` (mehrere-konten/18, 19)

- **Auslöser:** Bei zwei Konten im Abschnitt „Anbieter / Konten“ „Nur ausgewählte Konten“, danach ein Konto abwählen.
- **Ergebnis:** In diesem Projekt startet das abgewählte Konto nichts mehr. Seine Sessions bleiben auf den Kacheln und nennen „Konto in diesem Projekt aus“. Ohne die Auswahl gelten wieder alle.
- **Grenzen:** `provider-settings.json` über IPC und Hauptprozess.

`useAccountState` nimmt die Auswahl danach zurück. Was darunter liegt: die Regel mit Unterordnern und Worktrees (`tests/unit/main/providers/policy.accounts.test.ts`), Start und Fortsetzen (`tests/unit/main/sessions/account-off.test.ts`), Chats und die geänderte Anmeldung (`tests/unit/main/sessions/native-account.test.ts`), der Schalter (`SettingsAccounts.test.ts`) und der Dialog (`NewSessionDialog.accounts.test.ts`).

### Journey: Ein abgewähltes Konto startet hier nichts, seine Sessions bleiben sichtbar

1. Zweites Konto „E2E Arbeit“ eingetragen, Umgebung Nordlicht öffnen, „Nur ausgewählte Konten“ → alle Konten sind gewählt.
2. „Claude“ abwählen → nur „E2E Arbeit“ und Codex gelten.
3. Sessions → die Kachel bleibt und nennt „Konto in diesem Projekt aus“.
4. Dialog „Neue Session“ → das Standardkonto steht als aus da, „Starten“ ist gesperrt.
5. „Nur ausgewählte Konten“ ausschalten → die Kachel nennt den Grund nicht mehr.
