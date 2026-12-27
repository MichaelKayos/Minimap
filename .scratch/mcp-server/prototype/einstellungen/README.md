# Clickdummy: Einstellungsgruppe „MCP-Server“ (mcp-server/02)

Das echte Fenster der App (`App.vue`, Umgebung „Nordlicht“ aus den Beispieldaten von `npm run dev:web`) mit der echten Seite Einstellungen. Neu ist die Gruppe **MCP-Server** direkt nach „Erweiterungen“, mit den Abschnitten aus Q19: **Endpunkt**, **Server**, **Im Projekt**, **Ohne laufende App (stdio)**. Seit Ticket 07 sind *Endpunkt* und *Server* die echte Gruppe der App, seit 08 auch *Im Projekt*, seit 09 auch *stdio* mit dem Teil der Inbox. Grundlage: [Spec](../../spec.md) Q2 bis Q5, Q9, Q10, Q13, Q14, Q19, Q20.

## Öffnen

- Mit Neuladen: `npm run clickdummy -- mcp-server/einstellungen`, dann die Adresse aus der Ausgabe (Port 5175 oder der nächste freie).
- Ohne Server: `npm run clickdummy:build -- mcp-server/einstellungen` schreibt `dist/clickdummy.html` (nicht im Repo, rund 26 MB). Öffnet über `file:///…/dist/clickdummy.html#laeuft`.

## Durchklicken

1. `#aus`: ab Werk. Zustand *aus* mit „Starten“; „Starten“ zeigt kurz *startet*, dann *läuft auf Port 47615* mit Adresse. „Stoppen“ führt zu *gestoppt*. Der Port ist nur gestoppt änderbar; außerhalb 1024 bis 65535 steht eine rote Zeile darunter.
2. Token: die Zeile zum Kopieren zeigt das Token gekürzt, „Kopieren“ kopiert es ganz (im Protokoll). Mit `&host=win32` steht die Form für PowerShell da. „Token erneuern …“ fragt und nennt, wie viele Verbindungen es trennt; danach sind die Clients weg.
3. Server: Schalter je Server, Zustand als Wort mit Clients und Aufrufen. „Details“ klappt die Werkzeuge (nur lesend), die verbundenen Clients mit „Verbindungen trennen“ und die letzten Aufrufe auf (Liste fester Höhe; ein Grund steht als Wort, *fehlgeschlagen* rot). `studio` hat keinen Schalter und steht als *nur intern*.
4. Im Projekt: `.mcp.json`, `.codex/config.toml` und `.gemini/settings.json` (seit 10 und 11, Text und Diffs aus den echten Formaten) mit `minimap-extensions` und `minimap-inbox` je *nicht eingerichtet*, *eingerichtet* oder *abweichend*. Unter Codex und Gemini CLI steht, dass sie die Datei nur in vertrauten Projekten oder Ordnern lesen; mit `&host=win32` steht unter den Dateien eine Zeile, dass der Agent `PWD` braucht. „Einrichten …“ und „Entfernen …“ öffnen den Diff (lange Zeilen brechen um, die alte Zeile steht über der neuen); erst „Einrichten“, „Ersetzen“ oder „Entfernen“ im Dialog schreibt (`mcp-project.apply` im Protokoll). Der fremde Server `github` bleibt unberührt.
5. Ohne Ordner steht unter „Im Projekt“ nur „Kein Ordner offen“.
6. „Ohne laufende App (stdio)“: zuletzt, zugeklappt; „Anzeigen“ zeigt die MCP-Konfiguration der Inbox (`InboxConnections.vue`) mit Kopieren und Prüfen. Die Liste „Zugriffe“ bleibt in den Inbox-Einstellungen (Q28): `#inbox-verweis` zeigt dort unter „MCP und Verbindungen“ den Verweis auf die Gruppe „MCP-Server“ und die Zugriffe. Mit `&inbox-aus` ist die Inbox in der Liste der Erweiterungen aus, und der Abschnitt fehlt.
7. `#hinweis`: Beim Start der App mit „Mit der App starten“ und belegtem Port kommt einmal ein ruhiger Hinweis unten rechts (Q20); sonst kein Zeichen außerhalb der Einstellungen.

## Hash-Links

| Hash | Was |
|---|---|
| `#aus` | Endpunkt aus (Vorgabe) |
| `#startet` | Endpunkt startet |
| `#laeuft` | läuft auf Port 47615, 2 Clients |
| `#details` | Server `extensions` aufgeklappt |
| `#server-aus` | Server `inbox` aus |
| `#port-belegt` | Port belegt, „Erneut versuchen“ |
| `#gestoppt` | Endpunkt gestoppt |
| `#token-erneuern` | Rückfrage „Token erneuern“ |
| `#nicht-eingerichtet` | Im Projekt: nicht eingerichtet |
| `#einrichten` | Diff-Dialog „Einrichten …“ |
| `#eingerichtet` | Im Projekt: eingerichtet |
| `#entfernen` | Diff-Dialog „Entfernen …“ |
| `#abweichend` | Im Projekt: `minimap-extensions` abweichend |
| `#abweichend-dialog` | Diff-Dialog für den abweichenden Eintrag („Ersetzen“) |
| `#ohne-ordner` | kein Ordner offen |
| `#stdio` | stdio-Abschnitt aufgeklappt |
| `#inbox-verweis` | Seite Inbox, Einstellungen › MCP und Verbindungen: Verweis und Zugriffe |
| `#hinweis` | ruhiger Hinweis „Port belegt“ beim Start, Raster dahinter |
| `&keine-datei` | Randfall: die Projektdateien fehlen („Datei fehlt“, Diff legt sie an) |
| `&lange-namen` | Randfall: sehr langer Client-Name |
| `&inbox-aus` | Randfall: Inbox aus, ohne Abschnitt *stdio* |
| `&last` | Lastdaten: zwölf Clients, 200 Aufrufe je Server |
| `&lang=en`, `&host=win32` | Englisch, Windows (PowerShell-Zeile, Zeile zu `PWD` unter „Im Projekt“) |
| `&panel` | öffnet das Panel „Prototyp“ |

## Was echt ist, was erfunden

- **Echt:** Fenster, Seite Einstellungen mit ihren Gruppen, seit 07 die Gruppe „MCP-Server“ mit *Endpunkt* und *Server* (`src/renderer/src/components/mcp-server/`, `SettingsMcpServerGroup.vue`) und dem Store `mcp-endpoint` über den falschen Transport, seit 08 *Im Projekt* (`McpProject.vue`, `McpProjectDiff.vue`) mit dem Store `mcp-project`, seit 09 *stdio* mit dem Beitrag der Inbox (`stdioSettings` in `src/renderer/src/plugins/inbox/index.ts`) und die Inbox-Einstellungen (`InboxSettings.vue`), Stile (`settings.css`, `dialogs.css`, `buttons.css`), `ModalDialog`, `AppIcon`, `DiffBody`/`DiffTable` (Diff wie in der Git-Leiste), die Namen-Stile (`ui/item-names.css`), `InboxConnections.vue` mit dem echten Store über den falschen Transport, der Hinweisstapel (`receiveNotice`), die Navigation (`useSidebarActions`).
- **Entwürfe:** keine mehr. `SettingsMcpServer.vue`, `McpEndpoint.vue` und `McpServerRow.vue` sind mit 07 nach `src/` gezogen, `McpProject.vue` mit dem Diff-Dialog (als `McpProjectDiff.vue`) mit 08, der Abschnitt *stdio* mit 09 (Texte in `src/shared/i18n/{de,en}/mcp-server.ts`).
- **Nur Clickdummy:** `Einstellungen.vue` (Rahmen), `zustaende.ts`, `endpunkt.ts` (der Hauptprozess des Endpunkts: beantwortet `mcp-endpoint.*` und meldet Wechsel), `projekt.ts` (der Hauptprozess der Einrichtung: beantwortet `mcp-project.status` und `.apply`), `daten.ts` (Bild der Überwachung und Stand von `.mcp.json` in der Form des Vertrags, Diff mit `lineDiff` aus `src/shared`). Alles schreibt über den echten Vertrag (`mcp-endpoint.start`, `.stop`, `.renew-token`, `.disconnect`, `mcp-project.apply`, `settings.set` mit `mcpEndpointPort`, `mcpEndpointAutoStart`, `mcpServerExtensions`, `mcpServerInbox`).

## Abweichungen zur App

- Ein Wechsel des Zustands setzt alles auf die Daten des Zustands zurück.
- „Starten“ trifft nur im Zustand „Port belegt“ wieder auf den belegten Port.
- Die Zustände `#details`, `#token-erneuern`, `#einrichten`, `#entfernen`, `#abweichend-dialog` und `#stdio` klicken nach dem Wechsel „Details“, „Token erneuern …“, „Einrichten …“, „Entfernen …“ beziehungsweise „Anzeigen“ an.
- `&inbox-aus` schaltet die Inbox über den echten Schalter der Liste ab (`settings.set` mit `disabledPlugins` im Protokoll).
- „Einrichten“ im Clickdummy setzt immer beide Einträge auf *eingerichtet*, ohne den Text der Datei zu rechnen; den Text rechnet erst der Hauptprozess (`src/main/mcp-endpoint/project/`).
- Der Knopf „Prototyp“ unten rechts gehört nicht zur App und kann bei schmalen Fenstern den Fuß eines Dialogs verdecken.
