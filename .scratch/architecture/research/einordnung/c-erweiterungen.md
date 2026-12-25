# Einordnung des Fenstervertrags: Erweiterungen (mit `events.*` und Erweiterungs-Entwicklung)

Stand: 24.12.2026, Zweig `feature/zielarchitektur-umbau-tickets`. Grundlage: Plan `.scratch/architecture/specs/zielarchitektur.md` (A2, A4, A11, A23, E86, E87, E88, „Zählung des Fenstervertrags je Bereich“). Die Tabelle ist aus dem geladenen Vertrag erzeugt (`src/shared/contract/index.ts`, 816 Einträge: 623 Anfragen, 72 Nachrichten, 121 Ereignisse); kein Eintrag dieses Bereichs fehlt oder steht doppelt.

## Vertragsdateien

`src/shared/contract/events/subscribe.ts` (`events.*`), `extensions.ts`, `extension-api.ts`, `extension-events.ts`, `extension-host.ts`, `user-extensions.ts`, `extension-development.ts` (Kern-Erweiterung `extension-development`). Routen: `src/main/ipc/routes/events.ts`, `extensions.ts` mit `extension-flow.ts`, `extension-api*.ts`, `extension-events.ts`, `extension-host.ts`, `user-extensions.ts`, `src/main/ipc/plugins/extension-development/routes.ts`.

**Wie gelesen:** Verträge sind Eintrag für Eintrag gelesen. Mit Route gelesen: `extensions.execute`, `userExtensions.*`, `extensionDevelopment.*`. Nur nach Vertrag und Kommentar eingeordnet: `events.*`, `extensionApi.*`, `extensionEvents.publish`, `extensionHost.*`.

## Zusammenfassung

Aufrufbare Einträge: **35** (27 Anfragen, 8 Nachrichten); dazu 7 Ereignisse, die keine Zeile bekommen. Die Zahlen decken sich mit der Zählung des Plans.

| Einordnung | Einträge |
| --- | --- |
| lesend | 11 |
| schreibend | 3 |
| nur Mensch | 3 |
| navigate | 1 |
| fensterprivat | 2 |
| Protokoll | 8 |
| offen | 7 |
| **Summe** | **35** |

Die offenen Zeilen sind entschieden; den Ausgang je Zeile nennt der Nachtrag am Ende. Auch `extensionEvents.publish` ist entschieden: kein eigener Dienst, der Eintrag hängt am Feld `events` des Manifests (E190).

Lesarten: „Stufe“ nennt bei `nur Mensch` „Besitzer“ (das Tor nimmt den Aufruf nur vom Fenster an, gleich mit welcher Stufe, A23); bei `fensterprivat`, `Protokoll` und `entfällt` steht ein Strich, weil keine Operation entsteht. In der Bemerkung steht zuerst, woher die Umgebung kommt: „Umgebung vom Fenster“ (die Route nimmt sie vom rufenden Fenster, als Operation wird sie ein Argument), „Umgebung als Argument, gegen das Fenster geprüft“, „Umgebung als Argument, ein Fenster muss sie zeigen (`not-open`)“, „ohne Umgebung (Profil)“, „ohne Umgebung (Erweiterungs-Host)“, „hängt am rufenden Fenster“ (braucht `needsApp`) oder „Pfad als Argument“ (ein Ordner oder eine Sandbox, kein Fenster nötig). Die Marke `reads` des Vertrags heißt nicht „lesend“: Sie gilt auch für Einträge, die nur das Fenster bedienen.

## Offene Einträge mit Frage und Empfehlung

Offen sind 7 Einträge: `extensions.execute`, `extensionApi.loadData`, `extensionApi.saveData`, `extensionApi.log`, `extensionEvents.publish`, `userExtensions.call`, `extensionDevelopment.chooseFolder`.

- **E1 `extensions.execute`: nur Mensch, und wohin gehört es?** Der Eintrag führt den Bestätigungsablauf für MCP-Erweiterungen einer nativen Session (prüfen, auflisten, bestätigen, aufrufen) und startet dabei einen lokalen MCP-Server. Empfehlung: in den Bereich Sessions verschieben und nach Aktion teilen: `inspect` und `list` lesend (`see`), `review` und `call` nur Mensch (die Bestätigung ist die Rechteerteilung), `cancel` schreibend.
- **E2 `extensionApi.*` (zehn Einträge): eigene Operationen oder Namen für Operationen der Bereiche?** Empfehlung: keine eigenen Operationen. Die Plugin-API ist ein Gesicht des Katalogs („kein Gesicht hat eigene Handler“): `readFile` und `updateFile` rufen die Operationen des Bereichs Dateien, `sessions` die des Bereichs Sessions, `tickets` und `writeTicket` die des Boards, `gitState` die von Git, `settings` und `setSetting` `settings.get` und `settings.set`, `active` `view.windows`, `startSession` eine `navigate`-Operation des Bereichs Sessions. Die Tabelle nennt je Eintrag die Einordnung der Ziel-Operation. Folge für die Tickets: ein Ticket „Plugin-API auf den Katalog umhängen“, nachdem die Bereiche ihre Operationen haben.
- **E3 `extensionApi.loadData`, `saveData`, `log`, `extensionEvents.publish`: Operation oder Host-Dienst?** Das ist Technik einer Erweiterung, kein Fach. Empfehlung: Host-Dienste (`storage`, `log`, Ereignisse senden), keine Einträge im Katalog; aufrufbar nur von der Erweiterung selbst (Aufruferart `plugin`).
- **E4 `userExtensions.call`: Werden Routen einer Nutzer-Erweiterung Operationen?** Heute ist der Eintrag die Brücke vom Renderer-Teil zum Haupt-Teil einer Erweiterung mit deren eigenem Vertrag. Empfehlung: keine Operation des Katalogs; er bleibt Transport der Plugin-API, erreichbar nur für das Fenster. Trägt eine Erweiterung später eigene Operationen in den Katalog ein, ist das eine eigene Entscheidung.
- **E5 `extensionDevelopment.chooseFolder`: teilen?** Der Ordnerdialog ist die Sicherheitsgrenze: Der Entwicklungsordner ist von der Vertrauensfrage ausgenommen, und der Pfad kommt bewusst nie über den Vertrag. Empfehlung: nicht teilen; ein Ablauf nur für den Menschen am Fenster (Entwicklungsmodus, A23), keine Operation mit Pfad als Argument.
- **Q1 (gilt für alle Bereiche): Welche Stufe verlangt die Wirkung `navigate`?** `define-operation.ts` kennt die Wirkung, legt aber keine Stufe dafür fest; A11 nennt nur Lesen (`view` oder `see`) und `write` (`control`). Das bestehende `view.show` zeigt etwas im Fenster und trägt `view` mit Wirkung `read`. Empfehlung: `view`, wenn die Operation nur zeigt, was der Aufrufer ohnehin lesen darf (`canvas.show`); `control`, wenn sie etwas lädt oder den Nutzer unterbricht (Browser-Tab laden, Dialog „Neue Session“ öffnen). Immer mit `needsApp` und dem Grund `no-window`.

## Eingeordnet, aber zu bestätigen

Die Regeln entscheiden diese Fälle; die Einordnung dehnt sie aber oder hat eine Folge, die der Nutzer kennen sollte.

- `userExtensions.restart` ist als nur Mensch eingeordnet (schaltet alle Nutzer-Erweiterungen, wirkt auf das Profil). Die Regel nennt den Neustart nicht wörtlich.
- `events.subscribe` ist als lesender Strom mit `see` eingeordnet. Heute bindet nichts das Abo an die Ordner des Aufrufers; das Tor muss je Ereignis prüfen, ob der Aufrufer im Ordner des Ereignisses `see` hat (A22).

## Anmerkungen

- `extensionHost.*` (acht Einträge) ist das Protokoll zwischen Kern und Erweiterungs-Host (`clients: ['extension-host']`). Es ist weder fachlich noch fensterprivat und steht darum unter dem eigenen Etikett „Protokoll“; der Plan führt diese acht ebenfalls in keiner Spalte.
- Zeilen ohne eigene Operation, obwohl lesend, schreibend oder navigate eingeordnet: `events.ack` (Teil des Stromprotokolls) und die zehn Einträge von `extensionApi.*` aus Frage E2 (sie nennen die Einordnung der Ziel-Operation im jeweiligen Bereich). Eigene Operationen dieses Bereichs sind damit nur `events.subscribe`, `events.since`, `userExtensions.list`, `userExtensions.trust`, `revokeTrust`, `restart` und `extensionDevelopment.state`.
- `extensionApi.*` nimmt die Umgebung als Argument; der Kern antwortet `not-open`, wenn kein Fenster sie zeigt. Ohne Fenster gilt dafür E80 (Ordner aus `minimap serve --folder` oder mit Client-Token).

## Vorschlag zur Teilung in Tickets

Je Gruppe höchstens etwa 15 Operationen. Offene Einträge stehen in keiner Gruppe; die Notiz nennt, wohin sie nach der Entscheidung gehören. Fensterprivate Einträge bleiben im Fenstervertrag und brauchen kein Ticket.

- **ER-1 Ereignisstrom** (lesend; 3 Einträge, 2 Operationen): `events.subscribe`, `events.ack`, `events.since`. Notiz: `events.ack` wird Teil des Stromprotokolls, keine eigene Operation
- **ER-2 Nutzer-Erweiterungen lesen** (lesend; 2 Einträge, 2 Operationen): `userExtensions.list`, `extensionDevelopment.state`
- **ER-3 Nur Mensch: Vertrauen und Neustart** (nur Mensch; 3 Einträge, 3 Operationen): `userExtensions.trust`, `userExtensions.revokeTrust`, `userExtensions.restart`. Notiz: nach E1 dazu die bestätigenden Teile von `extensions.execute`
- **ER-4 Plugin-API auf den Katalog umhängen (keine neuen Operationen)** (lesend, schreibend, navigate; 10 Einträge, 0 Operationen): `extensionApi.active`, `extensionApi.readFile`, `extensionApi.updateFile`, `extensionApi.sessions`, `extensionApi.startSession`, `extensionApi.tickets`, `extensionApi.writeTicket`, `extensionApi.settings`, `extensionApi.setSetting`, `extensionApi.gitState`. Notiz: zehn Einträge rufen danach Operationen anderer Bereiche (Frage E2)

## Tabelle

| Kennung | Zweck | Einordnung | Stufe | Antwortform | Bemerkung |
| --- | --- | --- | --- | --- | --- |
| `events.subscribe` | Ereignisse des Katalogs nach Namen abonnieren | lesend | see | Strom (Ereignisse des Katalogs, `events.extension`) | ohne Umgebung (Profil). Für `window`, `extension-host` und `local` freigeschaltet. Wird die Strom-Operation des Katalogs (A22); es fehlt die Bindung an die Ordner des Aufrufers (heute filtert nur `where`) |
| `events.ack` | Verarbeitete Ereignisse quittieren | lesend | see | – | Nachricht; ohne Umgebung (Profil). Keine eigene Operation: Quittung im Protokoll des Stroms (`slow-consumer`) |
| `events.since` | Ereignisse nach einem Cursor aus dem Journal nachlesen | lesend | see | Ergebnis | ohne Umgebung (Profil). Antwortet `expired`, wenn der Cursor zu alt ist |
| `extensions.execute` | MCP-Erweiterung einer nativen Session prüfen, auflisten, aufrufen | offen | Besitzer | Ergebnis | Umgebung vom Fenster. Multiplexer `inspect`, `list`, `review`, `call`, `cancel` mit Einmal-Token und `confirmed: true`; startet einen lokalen MCP-Server. Gehört fachlich zu den nativen Sessions; die Session muss dem Fenster gehören. Frage E1 |
| `extensionApi.active` | Aktiven Ordner (Fenster oder Fokus) nennen | lesend | view | Ergebnis | hängt am rufenden Fenster. Braucht ein Fenster (`none`); deckt sich mit `view.windows`. Frage E2 |
| `extensionApi.readFile` | Textdatei der Umgebung lesen | lesend | see | Ergebnis | Umgebung als Argument, ein Fenster muss sie zeigen (`not-open`). Fällt auf die Lese-Operation des Bereichs Dateien. Frage E2 |
| `extensionApi.updateFile` | Textdatei gegen gelesenen Stand ersetzen | schreibend | control | Ergebnis | Umgebung als Argument, ein Fenster muss sie zeigen (`not-open`). Gurte `expect-required` und `blocked`; fällt auf die Schreib-Operation des Bereichs Dateien. Frage E2 |
| `extensionApi.sessions` | Sessions der Umgebung mit Status lesen | lesend | see | Ergebnis | Umgebung als Argument, ein Fenster muss sie zeigen (`not-open`). Fällt auf die Liste des Bereichs Sessions. Frage E2 |
| `extensionApi.startSession` | Dialog „Neue Session“ mit Vorlage im Fenster öffnen | navigate | control (Frage Q1) | Ergebnis (`asked`) | Umgebung als Argument, ein Fenster muss sie zeigen (`not-open`). Schickt dem Fenster den Befehl `extension-api.start-asked`; den Start löst der Nutzer aus. Ohne Fenster `no-window`. Frage E2 |
| `extensionApi.tickets` | Tickets des Boards lesen | lesend | see | Ergebnis | Umgebung als Argument, ein Fenster muss sie zeigen (`not-open`). Fällt auf die Lese-Operation des Bereichs Board. Frage E2 |
| `extensionApi.writeTicket` | Ticket gegen Hash ändern | schreibend | control | Ergebnis | Umgebung als Argument, ein Fenster muss sie zeigen (`not-open`). Fällt auf die Schreib-Operation des Bereichs Board. Frage E2 |
| `extensionApi.runCommand` | Freigegebenen Menübefehl im Fenster ausführen | fensterprivat | – | – | hängt am rufenden Fenster. Menü; nur die Freigabeliste `EXTENSION_COMMANDS`. Bleibt ein Dienst der Plugin-API am Fenster |
| `extensionApi.settings` | Gespeicherte Einstellungen einer Erweiterung lesen | lesend | see | Ergebnis | Umgebung als Argument, ein Fenster muss sie zeigen (`not-open`). Fällt auf `settings.get` und den Host-Dienst `settings`. Die Erweiterung nennt sich selbst (`extension` ist keine Berechtigung). Frage E2 |
| `extensionApi.setSetting` | Einstellung einer Erweiterung setzen (App oder Ordner) | schreibend | control (Ordner), Besitzer (App) | Ergebnis | Umgebung als Argument, ein Fenster muss sie zeigen (`not-open`). Fällt auf `settings.set` und den Host-Dienst `settings`; die Route prüft den Wert heute nicht gegen das Manifest. Frage E2 |
| `extensionApi.loadData` | Eigene Daten der Erweiterung laden | offen | – | Ergebnis | ohne Umgebung (Profil). Technik, kein Fach: Kandidat für einen Host-Dienst statt einer Operation. Frage E3 |
| `extensionApi.saveData` | Eigene Daten der Erweiterung ersetzen | offen | – | Ergebnis | ohne Umgebung (Profil). Wie `loadData`. Frage E3 |
| `extensionApi.gitState` | Stand einer Arbeitskopie lesen | lesend | see | Ergebnis | Umgebung als Argument, ein Fenster muss sie zeigen (`not-open`). Fällt auf die Lese-Operation des Bereichs Git. Frage E2 |
| `extensionApi.log` | Zeile ins Protokoll der App schreiben | offen | – | – | Nachricht; ohne Umgebung (Profil). Host-Dienst `log` statt Operation. Frage E3 |
| `extensionEvents.publish` | Eigenes Ereignis `ext.<id>.*` einer Erweiterung senden | offen | – | Ergebnis | ohne Umgebung (Profil). Nur für die Erweiterung selbst sinnvoll (der Kern prüft Kennung und Manifest). Frage E3 |
| `extensionHost.diagnostic` | Host meldet ein Diagnose-Ereignis einer Instanz | Protokoll | – | – | Nachricht; ohne Umgebung (Erweiterungs-Host). Nur Verbindung `extension-host` |
| `extensionHost.parts` | Host holt Haupt-Teile mit Manifest und Code | Protokoll | – | – | ohne Umgebung (Erweiterungs-Host). Nur Verbindung `extension-host` |
| `extensionHost.cursor` | Host holt den Cursor zum Nachlesen | Protokoll | – | – | ohne Umgebung (Erweiterungs-Host). Nur Verbindung `extension-host` |
| `extensionHost.enter` | Host meldet: gleich läuft Code der Instanz | Protokoll | – | – | Nachricht; ohne Umgebung (Erweiterungs-Host). Nur Verbindung `extension-host` |
| `extensionHost.failed` | Host meldet: Bündel lädt nicht | Protokoll | – | – | Nachricht; ohne Umgebung (Erweiterungs-Host). Nur Verbindung `extension-host` |
| `extensionHost.status` | Host setzt das Statuswort einer Instanz | Protokoll | – | – | Nachricht; ohne Umgebung (Erweiterungs-Host). Nur Verbindung `extension-host` |
| `extensionHost.reply` | Host beantwortet Aufruf, Eingriff oder Fähigkeit | Protokoll | – | – | Nachricht; ohne Umgebung (Erweiterungs-Host). Nur Verbindung `extension-host` |
| `extensionHost.alive` | Host antwortet auf die Frage nach einem Lebenszeichen | Protokoll | – | – | Nachricht; ohne Umgebung (Erweiterungs-Host). Nur Verbindung `extension-host` |
| `userExtensions.list` | Nutzer-Erweiterungen aus Nutzerdaten und Ordner lesen | lesend | see | Ergebnis + Strom (`user-extensions.status`) | Umgebung vom Fenster. Stößt nebenbei den Abgleich der laufenden Haupt-Teile an (`host.refresh`); als Operation davon lösen |
| `userExtensions.trust` | Erweiterungen des Ordners mit ihren Hashes vertrauen | nur Mensch | Besitzer | Ergebnis | Umgebung vom Fenster. Vertrauensfrage (A23, E86) |
| `userExtensions.revokeTrust` | Vertrauen für den Ordner zurücknehmen | nur Mensch | Besitzer | Ergebnis | Umgebung vom Fenster. Vertrauensfrage (A23) |
| `userExtensions.call` | Haupt-Teil einer Erweiterung über `ext.<id>.<name>` rufen | offen | – | Ergebnis | Umgebung vom Fenster. Brücke vom Renderer-Teil zum Haupt-Teil einer Nutzer-Erweiterung; ihr eigener Vertrag ist kein Teil des Katalogs. Frage E4 |
| `userExtensions.mode` | Abgesicherten Start und einmaligen Hinweis abfragen | fensterprivat | – | – | ohne Umgebung (Profil). Verbraucht Zustand: `announce` gibt es einmal je Lauf. `safeMode` selbst gehört in `core.status` |
| `userExtensions.restart` | App mit oder ohne Nutzer-Erweiterungen neu starten | nur Mensch | Besitzer | Ergebnis | ohne Umgebung (Profil). Schaltet alle Nutzer-Erweiterungen und wirkt auf das ganze Profil (A11); läuft über den Ablauf zum Beenden |
| `extensionDevelopment.state` | Entwicklungsordner und Lage des Fensters lesen | lesend | see | Ergebnis | ohne Umgebung (Profil); Kern-Erweiterung `extension-development`. `here` hängt am rufenden Fenster (zeigt es einen Ordner?) |
| `extensionDevelopment.chooseFolder` | Ordnerdialog öffnen, Wahl wird Entwicklungsordner | offen | Besitzer | Ergebnis | hängt am rufenden Fenster; Kern-Erweiterung `extension-development`. Dialog und Schreiben in einem; der Ordner schaltet die Ausnahme von der Vertrauensfrage frei und kommt bewusst nie als Pfad über den Vertrag. Frage E5 |

## Nachtrag: Ausgang der offenen Zeilen

Stand: 24. Dezember 2026. Die Zeilen der Tabelle oben bleiben, wie sie erhoben wurden. Hier steht je offener Zeile, was nach den Entscheidungen des Plans gilt.

Lesart: „Ticket“ nennt das Bauticket. Bei „fensterprivat“ und „Transport“ steht dort das Ticket, das die Kennung so nennt, sonst „–“. Die geschlossene Liste aller Einträge, die keine Operation sind, baut app-rahmen/132; sie führt auch die Klasse „Transport“. Die Spalte „Frage“ nennt die Fragen E1 bis E5 dieser Datei, nicht Entscheidungen des Plans. erweiterungen/75 steht auf `needs-info`, bis der Entwurf der Host-Dienste zum zweiten Mal geprüft ist; seine Kriterien können sich noch ändern.

| Eintrag | Frage | Ausgang | Entscheidung | Ticket |
| --- | --- | --- | --- | --- |
| `extensions.execute` | E1 | geteilt nach Aktion; die Operationen gehören fachlich zu den nativen Sessions. `inspect` und `list`: Operation, lesend ab `see`. `cancel`: Operation, schreibend mit `control`. `review` und `call`: Operation, nur der Mensch; Einmal-Token und `confirmed: true` bleiben Pflicht. | E116, E128 | erweiterungen/61 (`inspect`, `list`, `cancel`); erweiterungen/55 (`review`, `call`) |
| `extensionApi.loadData` | E3 | Host-Dienst `profile`. Keine Operation des Katalogs. | E128, E137 | erweiterungen/75 |
| `extensionApi.saveData` | E3 | Host-Dienst `profile`. Keine Operation des Katalogs. | E128, E137 | erweiterungen/75 |
| `extensionApi.log` | E3 | Host-Dienst `log`. Keine Operation des Katalogs. | E128, E137 | erweiterungen/75 |
| `extensionEvents.publish` | E3 | Kein eigener Host-Dienst und keine Operation des Katalogs: `publish` hängt am Feld `events` des Manifests; ein Ereignis `ext.<id>.*` sendet nur die Erweiterung selbst über den Host. | E128, E190 | erweiterungen/75 |
| `userExtensions.call` | E4 | Transport: keine Operation und nicht fensterprivat, in A2 die dritte Gruppe. | E128 | – |
| `extensionDevelopment.chooseFolder` | E5 | Operation, nur der Mensch. Sie öffnet den Ordnerdialog im rufenden Fenster, nimmt keinen Pfad als Argument und antwortet ohne Fenster mit `no-window`. | E128 | erweiterungen/55 |

### Nachträglich entschieden

- `extensionEvents.publish`: E190 vom 25. Dezember 2026 legt fest, dass es keinen zwölften Dienst gibt; der Eintrag hängt am Feld `events` des Manifests.
