# Clickdummy: Zugriff der Agenten (agenten-zugriff/04)

Das echte Fenster der App (`App.vue`, Umgebung „Nordlicht“ aus den Beispieldaten von `npm run dev:web`) mit den Entwürfen des Zugriffs: die leise Anfrage, das Wort in der Statusleiste, die Liste mit „Beenden“, der Abschnitt *Zugriff* in der echten Gruppe „MCP-Server“ der Einstellungen und der Vorschlag „Öffnen“ statt Wechsel der Ansicht. Grundlage: [Spec](../../spec.md) Q2, Q3, Q8, Q9, Q10, „Zugriff (Freigabemodell)“ und „Ruhige Oberfläche“. Baut: Ticket [17](../../issues/17-oberflaeche-des-zugriffs.md).

## Öffnen

- Mit Neuladen: `npm run clickdummy -- agenten-zugriff/zugriff`, dann die Adresse aus der Ausgabe (Port 5175 oder der nächste freie).
- Ohne Server: `npm run clickdummy:build -- agenten-zugriff/zugriff` schreibt `dist/clickdummy.html` (nicht im Repo, rund 27 MB). Öffnet über `file:///…/dist/clickdummy.html#anfrage`.

## Durchklicken

1. `#anfrage`: Unten rechts über der Statusleiste steht „Zugriff erteilen“ mit Aufrufer, Ordner, Zeit des Verbindens, Stufe und Frist (15 Min. vorgewählt, 1 Std., Bis zum Beenden). Kein Dialog, kein Fokuswechsel, kein Ton, kein Blinken. In der Statusleiste steht „Codex fragt an“; ein Klick darauf gibt der Anfrage den Fokus.
2. „Erteilen“: Die Anfrage geht, in der Statusleiste steht „Codex sieht mit“. „Ablehnen“: Sie geht, und es steht nichts mehr da. Beides steht im Protokoll des Panels.
3. `#status`, `#liste`: Ein Klick auf das Wort öffnet die Liste, höchste Stufe zuerst, je Eintrag Ordner, Restzeit und „Beenden“; oben „Alle beenden“, unten „Einstellungen“. Mehrere Zugriffe: das Wort des stärksten und „+n“.
4. `#einstellungen`: Einstellungen › MCP-Server, Abschnitt *Zugriff* nach *Server*: dieselbe Liste unter „Aktiv“, darunter „Vorab erteilt“ je Minimap-Agent (Ansicht, Sehen, Steuern; ohne „Aus“, weil eigene Agenten die Ansicht immer lesen, Q2) und je Client (Aus, Ansicht, Sehen, Steuern).
5. `#vorschlag`: Codex steuert, der Fokus steht im Composer der rechten Seitenleiste (der Nutzer tippt). Statt die Ansicht zu wechseln, steht „Codex möchte öffnen: Feature Backlog“ mit „Öffnen“ (wechselt dorthin), links neben der Seitenleiste, und „Verwerfen“.
6. `#kein-zugriff`: nichts in der Statusleiste, keine Anfrage.

Randfälle im Panel: `mehrere-anfragen` (drei Anfragen: eine Karte mit „1 von 3“, in der Statusleiste „3 Anfragen“; nach Erteilen oder Ablehnen folgt die nächste), `lange-namen`, `rahmen` (ein ruhiger 1-px-Rahmen um das Fenster, solange jemand steuert; Option der Spec). Lastdaten `#…&last`: zwölf Zugriffe, „Minimap steuert +11“, die Liste rollt.

## Hash-Links

| Hash | Was |
|---|---|
| `#anfrage` | eine Anfrage (Vorgabe) |
| `#anfrage&mehrere-anfragen` | drei Anfragen |
| `#status` | „Codex sieht mit“ |
| `#liste` | Liste offen, drei Zugriffe |
| `#liste&last` | zwölf Zugriffe |
| `#einstellungen` | Einstellungen › MCP-Server › Zugriff |
| `#vorschlag` | Vorschlag „Öffnen“ |
| `#vorschlag&rahmen` | dazu der Rahmen beim Steuern |
| `#kein-zugriff` | nichts |
| `&lang=en`, `&host=darwin` | Englisch, macOS (Vorgabe Windows, Deutsch) |
| `&panel` | Panel „Prototyp“ |

## Echt und erfunden

- Echt: das ganze Fenster, Statusleiste, Seite Einstellungen mit der Gruppe „MCP-Server“, `SettingsRow.vue`, Knöpfe und `.segmented` aus den Stilen der App, die Navigation zu Features und Einstellungen.
- Neu (Entwürfe, ziehen in Ticket 17 nach `src/renderer/src/components/agent-access/`): `ZugriffAnfrage.vue`, `ZugriffStatus.vue`, `ZugriffListe.vue`, `ZugriffEinstellungen.vue`, `ZugriffVorschlag.vue`; Texte in `texte.ts` (de, en), Stand in `zugriff.ts` (in der App das Register aus Ticket 07).
- Weil die App dafür noch keinen Platz hat, hängt `Zugriff.vue` Wort und Abschnitt per `Teleport` in Statusleiste und Gruppe; Code der App ändert der Clickdummy nicht.
- Namen der Aufrufer, Zeiten und Vorab-Freigaben sind erfunden.
