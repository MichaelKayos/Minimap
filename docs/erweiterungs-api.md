# Erweiterungs-API v1

Referenz der API, die Erweiterungen von Minimap nutzen (erweiterungen/09, Q15, Q17, Q18, Q21, [ADR 0021](adr/0021-eine-plugin-api-fuer-kern-und-nutzer.md)). Dieselbe Fläche gilt für Haupt-Teile (im Erweiterungs-Host, Node) und Renderer-Teile (im Fenster). Für Autoren steht sie im Typenpaket `@minimap/extension-api` (`packages/extension-api/`), mit einer Vorlage, die eine Beispiel-Erweiterung zu ESM-Bündeln baut.

Kein Semver-Versprechen vor einer öffentlichen Veröffentlichung (Q27). Jede Änderung an der API, an `extension.json` und an den Ablagen steht in [breaking-changes.md](breaking-changes.md#erweiterungs-api).

## Die Gurte sind kein Sicherheitsrand

Die API schützt die Invarianten der App vor **ehrlichen** Erweiterungen (Q6): `files.update` schreibt nur mit `expect`; Dateien von Claude Code sind gesperrt; es gibt kein Schreiben in Terminals, keine Benachrichtigung, keinen Ton; Status kommt als Wort. **Das ist kein Schutz vor böswilligem Code.** Ein Haupt-Teil läuft mit Node und kann Dateien direkt schreiben; ein Renderer-Teil läuft im Fenster und erreicht `window.minimap` ganz. Schutz vor fremdem Code geben die Vertrauensfrage je Ordner (Q7), der Vorrang der Nutzerdaten vor dem Repository (Q16) und der abgesicherte Start (Q23).

Gesperrt für `files.update` (`blockedWrite` in `src/shared/extension-api/guards.ts`, Groß- und Kleinschreibung egal, in jeder Tiefe):

| Gesperrt | Warum |
|---|---|
| jeder Ordner `.claude/` | Einstellungen, Agenten, Befehle, Skills und Hooks von Claude Code; Claude Code findet auch verschachtelte `.claude/skills` |
| jeder Ordner `.claude-plugin/` | Plugin-Marktplätze von Claude Code im Repository |
| `.mcp.json` | MCP-Server des Projekts |
| `CLAUDE.md`, `CLAUDE.local.md` | Gedächtnis von Claude Code, auch in Unterordnern |
| `.minimap/extensions/` | Erweiterungen eines Ordners; ihr Inhalt trägt den Hash der Vertrauensfrage |
| `.minimap/extension-settings/` | Einstellungen je Ordner; schreiben tut nur der Kern |

Eine Datei, die `CLAUDE.md` mit `@pfad` einbindet, ist nicht gesperrt: Die Sperrliste kennt nur feste Namen.

Die Liste gilt für den Eintrag, wie er dasteht (`..`, `.` und `\` aufgelöst, also sperrt `x/../.minimap/extensions/y/main.js` wie `.minimap/extensions/y/main.js`), und im Kern noch einmal für das Ziel nach dem Auflösen der Links (`blockedTarget` in `src/main/ipc/routes/extension-api.ts`): Ist `docs/cfg` ein Link auf `.claude/`, ist `docs/cfg/settings.json` gesperrt; für eine neue Datei zählt ihr aufgelöster Ordner. Lesen sperrt die API nicht, auch nicht unter `.claude/` (Q6 nennt nur Schreiben).

## Ergebnisse

Jede Funktion liefert einen Wert oder `{ reason }` aus einer geschlossenen Menge, nie eine Ausnahme und nie einen Satz:

```ts
const read = await api.files.read(environment, 'docs/plan.md')
if ('reason' in read) return api.logger.warn(`nicht lesbar: ${read.reason}`)
```

## Bereiche

Jede Funktion mit `environment` nimmt den Ordner einer Umgebung, wie `environment.active()` oder ein Ereignis ihn liefert. Zeigt kein Fenster diesen Ordner, ist die Antwort `not-open`.

| Bereich | Funktionen | Gründe |
|---|---|---|
| `environment` | `active()`: der Ordner des Fensters, im Host der des Fensters mit dem Fokus | `none` |
| `files` | `read(env, entry)` → `{ text, version }`; `update(env, entry, text, { expect })` → `{ version }`, `expect` ist `{ version }` oder `'absent'`; `follow(env, entry, handler)` meldet jeden neuen Stand (folgt `files.changed` für den ganzen Ordner einer offenen Umgebung ohne `.git`, `node_modules`, `.claude` und `.minimap`, bis zur Tiefe 7; tiefer oder in diesen Ordnern nimmt man `poll`); `poll(env, entry, handler, { everyMs })` liest im Takt (mindestens 1000 ms, Vorgabe 5000) | `ReadReason`, `UpdateReason` mit `expect-required` und `blocked` |
| `sessions` | `list(env)` → `{ sessions: { id, status, title? }[] }`; `status(env, id)`; `start(env, { template })` öffnet im Fenster der Umgebung den Dialog „Neue Session“ mit der Vorlage, der Nutzer startet (`{ asked: true }`); die neue Session meldet `session.status-changed` | `not-open`, `unknown`, `unknown-template` |
| `tickets` | `list(env)`, `read(env, path)` → Tickets wie die Karten (`path`, `feature`, `number`, `title`, `type`, `status`, `stage`, `markdown`, `hash`); `writeTicket(env, path, { hash, change })` ändert über `writeTicket` des Boards, wenn das Ticket noch den Stand `hash` hat | `changed`, `missing`, die Gründe des Boards (`blocked`, `criteria`, `closed`, `column`, `triage`, …) |
| `commands` | `run(id)` führt einen eigenen Befehl `<id>.<befehl>` aus (im Fenster; im Erweiterungs-Host `no-window`, nicht aus `activate` heraus) oder einen Befehl des App-Menüs aus der Freigabeliste (stabile ID): `new-session-dialog`, `file-search`, `sidebar-toggle`, `git-bar-toggle`, `zoom-*`, `key-overview` und die `go-*` der Ansicht, der Bereiche und der Felder außer `go-settings` und `go-closePane` (`EXTENSION_COMMANDS` in `src/shared/extension-api/guards.ts`). Was Erweiterungen, Vertrauen, Neustart, Diagnose, Einstellungen oder Beenden betrifft, Dateien schreibt oder ohne Rückfrage startet, ist `not-allowed` | `no-window`, `unknown-command`, `not-allowed`, `failed` |
| `settings` | `get(env?)` → je Einstellung des Manifests ihr Wert, bei fehlendem oder falschem Wert die Vorgabe; `set(key, value, env?)` | `unknown-setting`, `invalid-value`, `not-open` |
| `data` | `loadData()` → `{ data }`, `{}` ohne Daten; `saveData(data)` ersetzt sie (JSON-Objekt bis 1 MB). Kein `localStorage` | `unreadable`, `failed`, `too-large` |
| `logger` | `error`, `warn`, `info`, `debug` mit einem Text; die Zeile trägt die Kennung der Erweiterung. Keine Inhalte von Nutzern protokollieren | – |
| `events` | `on(name, handler)` für Ereignisse des Katalogs ([ereignisse.md](ereignisse.md)) und eigene `ext.<id>.*` (eigene und aus `uses`), `since(cursor)` liest aus dem Journal nach; `publish(name, nutzlast)` sendet ein eigenes Ereignis `ext.<eigene id>.*` → `{ id }` ([unten](#eigene-ereignisse-erweiterungen16-q32)); Ereignisse des Kerns nie (Q29) | `expired`; beim Senden `PublishReason`: `not-own`, `not-running`, `unknown-event`, `invalid-payload` |

Nicht in v1: PTY und Schreiben in Terminals, der Agent-Provider-Port, rohes Git, Benachrichtigungen, Töne, eigene Farben in der Statusleiste.

Alles, was eine Erweiterung anmeldet (`events.on`, `follow`, `poll`, `own`), endet, wenn sie abgeschaltet wird.

## Erst erklären, dann starten (Q17)

Menü, Befehle, Seiten und Einstellungen kommen aus dem Manifest; Code der Erweiterung läuft dafür nicht. Ein Bündel exportiert eine Erweiterung:

```ts
import { defineExtension } from '@minimap/extension-api'

export default defineExtension({
  activate({ api, own }) {
    own(api.events.on('ticket.moved', ({ payload }) => api.logger.info(`verschoben nach ${payload.to}`)))
  },
  commands: {
    async zaehlen({ api }) {
      const active = await api.environment.active()
      if ('reason' in active) return
      const listed = await api.tickets.list(active.environment)
      if (!('reason' in listed)) api.logger.info(`Tickets: ${listed.tickets.length}`)
    }
  }
})
```

Der Host lädt das Bündel erst beim ersten Gebrauch (`lazyExtension` in `src/shared/extension-api/lazy.ts`): ein Befehl läuft oder eine Seite öffnet. Dann läuft einmal `activate(context)`, danach der Handler mit demselben Kontextobjekt `{ api, own }`.

Eine Seite aus `contributes.pages` ist eine Vue-Komponente unter `pages` im Bündel (`pages: { uebersicht: Komponente }`). Der Host zeigt sie im Hauptbereich unter seiner Überschrift (der Titel aus dem Manifest, sie bekommt den Fokus) mit dem Weg zurück zum Raster, und gibt ihr das Kontextobjekt als Prop `context`. `vue` importiert das Bündel; der Host stellt seine eigene Instanz bereit (Q14). Das Kontextobjekt ersetzt Composables im Setup. Ein Bündel, das nicht lädt, ist `load-failed`; ein Handler, der wirft, ist `failed`. Abschalten gibt in umgekehrter Folge frei, was `own` bekam, dann läuft `deactivate`.

## Manifest `extension.json`

Gelesen mit `readManifest` (`src/shared/extension-api/manifest.ts`), Fixtures unter `fixtures/erweiterungen/manifeste/`. Ein ungültiges Manifest liefert `invalid-manifest` mit den Stellen als Pfade (`settings.grenze.default`).

| Feld | Pflicht | Inhalt |
|---|---|---|
| `id` | ja | Kleinbuchstaben, Ziffern und `-`, höchstens 64 Zeichen (CLI-tauglich, Q24) |
| `name` | ja | Name in der Liste der Erweiterungen |
| `version`, `minAppVersion` | ja | `1.2.0` oder `1.2.0-beta.1` |
| `renderer`, `main` | nein | Fertige ESM-Bündel relativ zum Ordner, `.js` oder `.mjs`, ohne `..`; ohne beide ist es eine Erweiterung ohne Code (Q9) |
| `contributes.commands` | nein | je Befehl `{ title }`, ein Schlüssel des Katalogs; die ID wird `<id>.<befehl>` |
| `contributes.pages` | nein | je Seite `{ title, filter?, hidden? }` |
| `contributes.paneKinds` | nein | je Inhaltsart `{ files: ['.endung'] }` |
| `provides`, `uses` | nein | Dienste und genutzte Erweiterungen (Q22); sich selbst nutzen ist ungültig |
| `events` | nein | eigene Ereignisse, je Name `<was-geschah>` (wie ein Befehl) `{ title, payload? }`; `payload` je Feld (`sessionId`-Form, höchstens 20) `{ type: 'id' }` (eine Kennung: eine Zeile ohne Steuerzeichen, bis 4096 Zeichen) oder `{ type: 'choice', options }`. Der volle Name ist `ext.<id>.<was-geschah>` |
| `settings` | nein | je Schlüssel `{ type, default, title, scope? }`: `boolean`; `number` mit `min`/`max`; `string` mit `maxLength`; `choice` mit `options`. Die Vorgabe muss passen. `scope`: `app` (Vorgabe) oder `folder` |
| `messages` | ja | `en` Pflicht, `de` empfohlen (Q19); Schlüssel → Text. Jeder `title` muss in `en` stehen |

## Eigene Ereignisse (erweiterungen/16, Q32)

Eine Erweiterung erklärt im Manifest unter `events`, was sie meldet, und sendet es mit `api.events.publish`:

```ts
// extension.json: "events": { "gezaehlt": { "title": "counted", "payload": { "art": { "type": "choice", "options": ["offen", "alle"] } } } }
own(api.events.on('ticket.moved', () => void api.events.publish('ext.zaehler.gezaehlt', { art: 'offen' })))
// Eine andere Erweiterung mit "uses": ["zaehler"]:
own(api.events.on('ext.zaehler.gezaehlt', ({ id, payload }) => api.logger.info(`${id}: ${payload.art}`)))
```

- **Senden nur über den Kern** (`extension-events.publish`, für Fenster und Erweiterungs-Host): Der Kern prüft, dass der Name unter `ext.<eigene id>.` steht (sonst `not-own`, auch für jedes Ereignis des Kerns), dass die Erweiterung für den Absender läuft (im Fenster für dessen Ordner, im Host als Haupt-Teil; sonst `not-running`), dass ihr Manifest das Ereignis erklärt (`unknown-event`) und dass die Nutzlast genau passt, ohne Feld zu viel (`invalid-payload`). Dann vergibt der Sink `id` und `at` in derselben Folge wie für den Kern, schreibt es ins Journal und gibt es an die Abos. Die API prüft `not-own` vorher, ohne zu senden.
- **Abonnieren:** eigene Ereignisse und die einer Erweiterung aus `uses` (Q22). Steht sie nicht in `uses`, meldet `events.on` nichts an, sagt es im Protokoll und gibt ein Abmelden, das nichts tut; `events.since` lässt ihre Ereignisse aus. Das prüft die API der Erweiterung, nicht der Kern: Mehrere Erweiterungen teilen sich eine Verbindung. Ein Fenster der App (`window.minimap.events.on`) kann jedes `ext.<id>.*` abonnieren.
- **Nur lesen:** Wie die des Kerns greifen eigene Ereignisse nicht ein; `publish` gibt nur die `id` zurück. Gehandelt wird über Befehle und den eigenen Vertrag.
- **Abgeschaltet oder entfernt:** Ihre Ereignisse gehören nicht mehr zum Katalog. Senden geht nicht mehr (`not-running`), und `events.since` überspringt ihre alten Zeilen im Journal ohne Fehler; ein Cursor auf eine solche Zeile gilt weiter. Ebenso, wenn ein neues Manifest das Schema ändert: Alte Zeilen, die nicht mehr passen, fallen beim Nachlesen weg.
- **Eine Kennung in zwei Ordnern:** Zwei vertraute Ordner können verschiedene Erweiterungen mit derselben `id` haben. Beim Senden gilt das Manifest der Instanz des Absenders; beim Nachlesen genügt es, wenn eine laufende Instanz das Ereignis mit passendem Schema erklärt.

## Orte, Vorrang und Laden (erweiterungen/10, Q16)

| Ort | Abschnitt in der Liste | Startet |
|---|---|---|
| `userData/extensions/<id>/` | „Für alle Ordner“ | ja, wenn das Manifest passt |
| `.minimap/extensions/<id>/` im Ordner | „Aus diesem Ordner“ | erst nach der Vertrauensfrage je Ordner, solange ihr Inhalt dem vertrauten Hash gleicht (erweiterungen/11, unten); sonst „nicht vertraut“ |

- Der Name des Ordners ist die `id` des Manifests. Gibt es eine `id` an beiden Orten, gilt die Kopie der Nutzerdaten; die des Ordners erscheint nicht.
- Reserviert sind die IDs der Kern-Erweiterungen und `host`.
- Eine Erweiterung, die nicht startet, steht in der Liste als „fehlgeschlagen“ mit Grund, der Rest der App läuft: `invalid-manifest` (fehlt, kein JSON, passt nicht zum Schema oder zum Namen des Ordners), `reserved-id`, `incompatible-version` (`minAppVersion` ist neuer als die App), `load-failed` (das Bündel lädt nicht).
- Die Liste liest beide Orte neu, wenn die Einstellungen sie zeigen und wenn die Suche öffnet (`user-extensions.list`). Abschalten geht wie bei Kern-Erweiterungen über `disabledPlugins`; was die Erweiterung anmeldete, endet.
- Renderer-Bündel laden als ES-Module über `minimap-extension://<id>/<datei>` (`src/shared/extension-api/hosting.ts`, ausgeliefert von `src/main/ipc/plugins/user-extensions.ts`). Die CSP des Fensters erlaubt Skripte nur von der App und aus diesem Schema (`script-src 'self' minimap-extension:`); der Renderer bleibt abgeschottet (`sandbox`, kein Node). Importe von `vue`, `pinia` und `@minimap/extension-api` biegt der Host auf eigene Module um (`minimap-extension://host/…`), die die Instanzen des Fensters weitergeben: Eine Erweiterung folgt der Vue-Version der App.
- Befehle und Seiten stehen in der Suche unter „Aktionen“ (`<id>.<befehl>`, `<id>.<seite>`), Titel aus dem Katalog der Erweiterung. Einstellungen stehen als Felder in der Liste der Erweiterungen und werden über `settings.set` nach dem Manifest gespeichert.
- Den Haupt-Teil (`main`) startet der Erweiterungs-Host-Prozess (erweiterungen/12, unten).

## Haupt-Teil im Erweiterungs-Host (erweiterungen/12, Q12, Q23)

- **Ein Prozess für alle Haupt-Teile:** Der Kern startet einen `utilityProcess` (Bündel `out/main/extension-host.js`), sobald eine bereite Erweiterung einen Haupt-Teil hat und nicht in `disabledPlugins` steht; ohne solche läuft keiner. Der Host holt über `extension-host.parts` den Code (Nutzerdaten; aus einem Ordner nur vertraut und mit dem Hash der Lesung), lädt jedes `main`-Bündel als ES-Modul und ruft `activate`. Die API v1 erreicht er nur über den MessagePort zum Kern (`connectToCore`), mit denselben Einträgen `extension-api.*` wie das Fenster. Ändern sich Schalter, Vertrauen oder Code, startet der Kern den Host neu mit dem, was laufen soll.
- **Form des Bündels:** eine Datei ESM ohne relative Importe; `@minimap/extension-api` stellt der Host bereit, Module von Node (`node:fs` und Verwandte) gehen. Eine Erweiterung aus einem Ordner hat je Ordner einen eigenen Schlüssel (`<id>.<scope>`), wie ihre Adresse im Fenster.
- **Eigener Vertrag `ext.<id>.*`:** Der Renderer-Teil ruft seinen Haupt-Teil mit `api.ext.call(eintrag, eingabe)`; `eintrag` ist `{ name, input, output }` mit Schemas nach Standard Schema (etwa Valibot, im Bündel der Erweiterung). Das Bündel gibt dieselben Einträge als `contract` aus und je `name` einen Handler unter `handlers` (`(eingabe, context) => ausgabe`). Beide Seiten prüfen Eingabe und Ausgabe mit denselben Schemas; das Ergebnis ist `{ output }` oder ein Grund aus `CallReason`: `invalid-input`, `invalid-output`, `unknown-entry`, `not-running`, `load-failed`, `failed` (Handler warf), `timeout` (30 s). Kanal ist `ext.<id>.<name>` über `user-extensions.call`; nur ein Fenster darf ihn rufen, und nur für eine Erweiterung, die es sieht.
- **Absturz und Endlosschleife:** Das Fenster bleibt bedienbar, der Host ist ein eigener Prozess. Endet er unerwartet oder antwortet er 10 s nicht auf ein Lebenszeichen (alle 5 s gefragt), beendet der Kern ihn und startet ihn neu. Passiert das zweimal innerhalb von 60 s (`CRASH_LIMIT` in `src/main/ipc/plugins/extension-host.ts`), ist die Instanz schuld, deren Code zuletzt lief (der Host meldet vor jedem Laden, jedem Aufruf und jedem Ereignis-Handler `extension-host.enter`); sie steht als „fehlgeschlagen · abgestürzt“ (`crashed`) da, ein leiser Hinweis ohne Aktion sagt es (`user-extensions.disabled`, mit `key`, nur Fenster mit dieser Instanz), die übrigen laufen weiter. Abstürze weiter auseinander starten nur neu. Ein Bündel, das nicht lädt, dessen `activate` länger als 10 s braucht (`HOST_ACTIVATE_MS`) oder das größer ist als 8 Mio. Zeichen (`MAIN_PART_CHARS`), steht als `load-failed`; die übrigen starten weiter. Fehlschläge gelten je Instanz (`<id>` oder `<id>.<scope>`, `instanceKeyOf`): Ein Absturz in einem Ordner lässt dieselbe Erweiterung eines anderen Ordners laufen. Aus und wieder ein, neuer Code (anderer Hash) oder Neuladen (`reload_extension`) versuchen es neu; sonst gilt die Abschaltung bis zum nächsten Start der App. Ihre Einstellungen und Daten bleiben, `disabledPlugins` ändert sich nicht. Code und Ende von stderr des Hosts stehen im Protokoll.
- **Startfolge nach `uses` (Q22):** Der Kern gibt die Haupt-Teile in Startfolge (`hostOrder` in `src/main/ipc/plugins/host-order.ts`, dieselbe Regel `startOrder` wie im Fenster): erst die der Nutzerdaten, dann je Ordner; wer eine andere nutzt, startet nach ihr. Nutzen darf eine Instanz laufende Kern-Erweiterungen, die Nutzerdaten und Erweiterungen desselben Ordners. Ist eine Voraussetzung aus, fehlt sie oder schlug sie fehl, startet nicht, wer sie braucht; die Liste zeigt „braucht X“. Lädt eine Voraussetzung im Host nicht, überspringt der Host, wer sie nutzt, und der Kern nimmt beide ohne Neustart aus der Menge. Haupt-Teile aktivieren beim Start des Hosts, nicht erst beim ersten Gebrauch (eigenes Ticket).
- **Nachlesen nach `slow-consumer` (ADR 0027, Q34):** Trennt der Kern den Host, weil er Ereignisse nicht quittierte, merkt er sich die letzte Quittung (ohne eine das letzte Ereignis vor dem Abo) und startet den Host neu. Der neue Host holt diesen Cursor einmal (`extension-host.cursor`), startet die Haupt-Teile und liest dann mit `catchUp` nach (`src/extension-host/events.ts`): Die Handler bekommen, was dazwischen kam, ohne Doppel mit dem, was live kommt. Ist der Cursor abgelaufen (`expired`), fehlt die Lücke; die Erweiterungen starteten mit dem neuen Host ohnehin neu und lesen in `activate` ihren Stand. Wird der Host zweimal innerhalb von 60 s so getrennt (`SLOW_LIMIT`), schaltet der Kern die zuletzt aktive Instanz mit „kommt nicht nach“ (`too-slow`) ab, statt endlos neu zu starten.
- **Geschlossene Ordner:** Schließt das Fenster einer Umgebung, vergisst der Lader ihren Ordner (`release`): Das Protokoll liefert seine Dateien nicht mehr, und die Haupt-Teile dieses Ordners enden beim Abgleich. Der Host startet nur neu, wenn sich die Menge der Haupt-Teile ändert. Nimmt der Nutzer das Vertrauen während einer Lesung zurück, schreibt die Lesung ihren alten Stand nicht zurück.
- **Abgesicherter Start (Q23):** `--safe-mode` auf der Kommandozeile oder „Hilfe › Ohne Erweiterungen neu starten“ startet Minimap ohne Erweiterungen von Nutzern: kein Host, keine Bündel, die Liste zeigt sie als „aus“. Die Statusleiste sagt leise „ohne Erweiterungen“, ein Hinweis kommt einmal je Start, die Gruppe „Erweiterungen“ hat die Zeile „Abgesicherter Start“ mit „Normal neu starten“. Beide Neustarts laufen über den Ablauf zum Beenden (Rückfrage bei laufenden Sessions).

## Vertrauen je Ordner (erweiterungen/11, Q7)

- **Hash:** Je Erweiterung aus `.minimap/extensions/<id>/` rechnet der Lader SHA-256 über jede Datei ihres Ordners (auch in Unterordnern, also Manifest, Bündel und deren Teile) und daraus den Hash der Erweiterung über Pfade und Datei-Hashes (`contentText` in `src/shared/extension-api/trust.ts`, Rechnen in `src/main/ipc/plugins/extension-trust.ts`). Verweise und Ordner `node_modules` zählen nicht und werden nicht geliefert (dort liegen die Abhängigkeiten zum Bauen; ausgeliefert und gestartet wird nur, was einen Hash hat). Eine Datei mit gleichem Stempel liest er nicht neu. Mehr als 2000 Dateien oder eine, die sich nicht lesen lässt: „fehlgeschlagen · lädt nicht“.
- **Gespeichert:** `userData/extension-trust.json`, je Umgebung (ihr Pfad) die vertrauten Hashes je `id`; gelesen mit Valibot, was nicht passt, fällt weg und gilt als nicht vertraut. Ein Ordner hat nie mehr Vertrauen, als dort steht; ein anderer Ordner mit denselben Erweiterungen fragt selbst.
- **Zustand:** Gleicht der Hash dem vertrauten, ist sie bereit. Sonst „nicht vertraut“: beim ersten Mal ohne Marke, danach `new` (seit dem Vertrauen hinzugekommen) oder `changed` (anderer Inhalt), in der Frage „neu“ bzw. „geändert“.
- **Frage:** Das Fenster fragt beim Öffnen des Ordners (`ExtensionTrustQuestion.vue`, Store `extension-trust`), nach „Nicht starten“ nicht wieder von selbst für denselben Inhalt; „Vertrauen…“ in der Liste fragt jederzeit. Der Dialog nennt je Erweiterung Name, Kennung, Version, Marke und Teile; braucht eine Node, sagt eine Zeile das Risiko. Fokus auf „Nicht starten“, Esc und ✕ sind Nein.
- **Vertrauen:** `user-extensions.trust` mit den Hashes, die die Frage zeigte (nur Fenster dürfen rufen); was sich seitdem änderte, fragt erneut. `user-extensions.revoke-trust` nimmt es für den Ordner des Fensters zurück; seine Erweiterungen hören auf, und das Protokoll liefert ihre Dateien sofort nicht mehr.
- **Ausnahme im Entwicklermodus (erweiterungen/13, Q36):** Liegt der Ordner der Erweiterung im Entwicklungsordner und ist der Entwicklermodus an, ist sie ohne Frage bereit (Marke `development` in der Liste), denn nach jedem Bau ändert sich ihr Hash. Gelesen und ausgeliefert wird wie sonst; siehe unten „Entwicklermodus“.
- **Adressen:** Eine vertraute Erweiterung aus einem Ordner lädt unter `minimap-extension://<id>.<scope>/<datei>`; `scope` vergibt der Lader je Umgebung, damit zwei Fenster mit verschiedenen Ordnern dieselbe `id` haben können. Das Protokoll liefert eine Datei nur, wenn ihre Bytes noch den Hash der letzten Lesung haben.

## Ablagen (Q18)

| Was | Wo | Schreibt |
|---|---|---|
| Einstellungen `scope: 'app'` | `userData/extension-data/<id>/settings.json` | Kern |
| Einstellungen `scope: 'folder'` | `.minimap/extension-settings/<id>.json` im Ordner | Kern |
| Daten (`loadData`/`saveData`) | `userData/extension-data/<id>/data.json` | Kern |

In den Nutzerdaten stehen die Werte unter einem eigenen Schlüssel: `{ "version": 1, "settings": { … } }` bzw. `{ "version": 1, "data": { … } }`. `version` ist die Fassung der Datei, die der Adapter der App-Daten setzt; so darf eine Erweiterung auch selbst einen Schlüssel `version` haben. Die ältere Form mit den Werten oben in der Datei liest der Kern weiter und schreibt sie beim nächsten Speichern in die neue. Eine Datei einer neueren Fassung (von einer neueren App) bleibt unverändert, und `set`/`saveData` melden `failed`.

## Über den Vertrag

Die Fläche entsteht aus den Einträgen `extension-api.*` (`src/shared/contract/extension-api.ts`), freigeschaltet für `window` und `extension-host` (ADR 0024); dazu `events.subscribe`, `events.ack` und `events.since` und für eigene Ereignisse `extension-events.publish` (Route `src/main/ipc/routes/extension-events.ts`, Katalog `src/main/ipc/plugins/extension-events.ts`). Die Routen stehen in `src/main/ipc/routes/extension-api.ts` und prüfen die Gurte noch einmal. `createExtensionApi(client, { id, settings }, repeat)` (`src/shared/extension-api/client.ts`) baut die Fläche aus `createApi(transport)`; im Fenster aus `window.minimap`, im Erweiterungs-Host aus der Verbindung von `connectToCore`. Den Takt für `files.poll` gibt der Aufrufer wie die Verbindung (`Repeat`): im Fenster `ownInterval` (`src/renderer/src/composables/use-dom-event.ts`, über `useInterval`), im Erweiterungs-Host `setInterval`.

Die Kennung `extension` in den Anfragen nennt die Erweiterung selbst. Sie ordnet Einstellungen, Daten und Protokoll zu und ist keine Berechtigung.

## Typenpaket und Vorlage

`packages/extension-api/` enthält `index.d.ts` (gibt die Typen des Hosts aus `src/shared/extension-api/api.ts` weiter, eine Quelle), `index.js` (`defineExtension`), `types/` (die Deklarationen, die die API aus `src/shared/` erreicht, erzeugt von `scripts/lib/extension-api-types.mjs`; der Katalog der Oberfläche steht dort nur als loser Typ) und `template/`: `extension.json`, `src/renderer.ts`, `src/main.ts`, `vite.config.ts` und `package.json` mit `npm run build`. Die Vorlage baut mit Vite `dist/renderer.js` und `dist/main.js` als ESM; `vue`, `pinia` und `@minimap/extension-api` bleiben Importe, der Host stellt sie bereit (Q14). Der Test `tests/unit/packages/extension-api.test.ts` baut die Vorlage, führt die Bündel mit `lazyExtension` aus und prüft, dass der Host die Typen des Pakets erfüllt.

Das Paket ist nicht auf npm. Das Gerüst (`scaffold_extension`) legt es darum als Kopie unter `vendor/extension-api/` in den Ordner der Erweiterung: `package.json` mit `valibot` als einziger (Peer-)Abhängigkeit, die npm mitinstalliert, `index.js`, `index.d.ts` mit Verweisen auf `./types/shared/…` statt auf `src/shared/` und `types/` (`src/main/adapters/extension-tools/vendor.ts`). Die `package.json` der Vorlage nennt es mit `file:./vendor/extension-api`; `npm install` geht so ohne Registry, und `npm run typecheck` braucht kein Repository von Minimap (`tests/unit/main/adapters/extension-tools/vendor.test.ts`). Ändert sich ein Typ der API, scheitert `tests/lint/typenpaket.test.ts`, bis `types/` neu geschrieben ist: `MINIMAP_API_TYPES=write npx vitest run --project lint tests/lint/typenpaket.test.ts`.

Eine Erweiterung von Hand bauen: Vorlage in einen eigenen Ordner kopieren, die Kopie des Pakets nach `vendor/extension-api/` legen (oder die Abhängigkeit auf `file:` zu `packages/extension-api/` zeigen lassen), `id`, `name` und Texte in `extension.json` setzen, `npm install`, `npm run build`. Den Ordner nach `userData/extensions/<id>/` (für alle Ordner) oder `.minimap/extensions/<id>/` (je Ordner, hinter der Vertrauensfrage) legen; die Liste der Erweiterungen zeigt ihn beim nächsten Öffnen der Einstellungen. Die Vorlage bringt einen Befehl, eine Seite und eine Einstellung mit; `vue` steht mit der Version des Hosts in ihren Entwicklungsabhängigkeiten. Der Test baut sie und lädt sie als Nutzer-Erweiterung aus den Nutzerdaten.

## Werkzeuge für Agenten über MCP (erweiterungen/17, Q35, Q36)

Ein Agent, der eine Erweiterung baut, bekommt den Werkzeugsatz „extensions“ als eigenen MCP-Server über stdio, wie den Server „studio“. Nur eine Session, die mit `extension: { id, place }` startet (Vorlage „Neue Erweiterung“ oder Freigabe des Nutzers für diese Session, erweiterungen/13), bekommt ihn, beim ersten Start über `--mcp-config <datei> --strict-mcp-config --allowedTools mcp__extensions__…`. Andere Sessions bekommen keinen MCP-Schalter. Keine Hooks, kein Eintrag in `.mcp.json`, keine Änderung an der Konfiguration von Claude Code.

| Werkzeug | Ohne App | Liefert |
|---|---|---|
| `scaffold_extension` (`name` optional) | ja | `{ id, files }` aus `packages/extension-api/template`, Kennung und Name gesetzt, dazu das Typenpaket unter `vendor/extension-api/`; schon da: `exists` |
| `validate_manifest` | ja | `{ valid, id, version, renderer, main, events }`; sonst `missing`, `not-json` oder `invalid-manifest` mit `issues` als Punktpfade (`events.gezaehlt.title`) |
| `build_extension` | ja | `vite build` aus `node_modules` des Ordners mit `node` aus `PATH`: `{ built, output }`; ohne `npm install` `dependencies-missing`, ohne Node `node-missing`, sonst `build-failed` mit `output` oder `no-bundle` |
| `reload_extension` | nein | liest die Liste neu, gleicht den Erweiterungs-Host ab (`refresh`), sagt es den Fenstern (`user-extensions.reloaded`) und liefert den Status |
| `extension_status` | nein | `{ id, place, state }` wie in der Liste der App, mit Grund der Aufsicht (`crashed`, `load-failed`); unbekannt `not-found` |
| `describe_api` | ja | die Fläche `ExtensionApi`, wie eine Erweiterung sie nutzt: je Bereich (`files`, `sessions`, `tickets`, `commands`, `settings`, `data`, `logger`, `environment`, `events`, `ext`) ein Satz und je Methode Signatur mit Ergebnis und alle Gründe; keine Kanäle des Hosts |
| `list_events` | ja | Ereignisse des Kerns, die eigenen aus dem Manifest und, wenn die App läuft, die der laufenden Erweiterungen; `app` sagt, ob sie lief |

- **Ergebnisse:** ein Wert als JSON, sonst ein Ergebnis mit `isError` und dem Text `refused: <grund>`, bei manchen Gründen mit Daten in der zweiten Zeile. Die Gründe stehen in `EXTENSION_TOOL_REASONS` (`src/shared/extension-tools/tools.ts`). `list_events` entsteht aus der Laufzeitbeschreibung des Vertrags (`src/shared/contract/manifest.ts`, `src/shared/extension-tools/catalog.ts`), nicht von Hand. `describe_api` liest die Tabelle `API_SURFACE` (`src/shared/extension-tools/api-surface.ts`): Ihre Typen verlangen jeden Bereich und jede Methode von `ExtensionApi` und genau die Gründe ihres Ergebnisses; nur Sätze und Signaturen sind Text.
- **Grenzen (Q36):** Kein Werkzeug nimmt einen Pfad. Den Ordner der einen Erweiterung (`.minimap/extensions/<id>/` oder `userData/extensions/<id>/`) setzt die App in die Umgebung des Servers. Geschrieben wird nur darin, geprüft nach dem Auflösen von Links (`src/main/adapters/extension-tools/folder.ts`): `..` hinaus und Links nach draußen sind `outside`, `.claude/`, `.mcp.json` und `CLAUDE.md` sind `blocked`. Der Build läuft mit der `vite.config.ts` im Ordner, nicht im Repository von Minimap. Die Werkzeuge starten keine Session, schreiben in kein Terminal und setzen nie Vertrauen: Nach einem Bau ändert sich der Hash, und das Fenster fragt neu (Q7). Ausnahme ist allein die Erweiterung, deren Ordner der Nutzer im Fenster als Entwicklungsordner wählt, im Entwicklermodus; die Werkzeuge erreichen weder Modus noch Ordner.
- **Gateway:** `reload_extension` und `extension_status` fragen den Kern über eine Pipe (`src/main/ipc/plugins/extension-tools.ts`) und wirken nur, wenn der Entwicklermodus an ist und der Ordner der Erweiterung der Entwicklungsordner ist, genau dieser (sonst `not-development-folder`; erweiterungen/13). Ohne laufende App: `app-not-running`. Zwei Dateien unter `userData/extension-tools/`: die für `--mcp-config` und die des Grants mit Pipe und Token dieses Laufs (0600). Die Grants stehen in `userData/extension-tools.json`; nach jedem Start der App bekommen sie ein neues Token.
- **Prozess und Paket (Spec-Review P1-9):** Der MCP-Prozess ist das Programm der App selbst mit dem Startschalter `--minimap-mcp-server=extensions` (beim Server „studio“ `=studio`; `src/shared/mcp/server-switch.ts`), beim Entwickeln mit dem Hauptbündel vorne. Der Einstieg `src/main/index.ts` erkennt ihn vor allem anderen und betreibt nur den stdio-Server (`src/main/app/mcp-server-mode.ts`): kein Fenster, kein Tray, keine Sperre der einzigen Instanz, kein Symbol im Dock, Ende mit dem Ende der Eingabe. Chromium bekommt ein eigenes Profil (`--user-data-dir=userData/extension-tools/server`), damit es nicht in die Nutzerdaten der laufenden App schreibt, unter Linux `--ozone-platform=headless`. So läuft der Werkzeugsatz auch im ausgelieferten Paket, ohne die Fuse `runAsNode` einzuschalten: Der Schalter startet nur den festen Code der App, kein Skript. Vorlage und Typenpaket liegen dafür im Paket (`packages/extension-api/**` in `electron-builder.yml`, gelesen im asar-Archiv). `build_extension` nimmt nie das Programm der App als Node: Der Bau führt Code aus dem Ordner der Erweiterung aus (`vite.config.ts`, Pakete aus `node_modules`), und mit dem Programm der App wäre das genau der allgemeine Node, den die Fuse verbietet. Er startet `node` aus `PATH`, das der Nutzer für `npm install` ohnehin braucht; fehlt es, `node-missing`. Belegt: `tests/unit/main/app/mcp-server-mode.test.ts` baut das Hauptbündel und spricht es ohne `ELECTRON_RUN_AS_NODE` über stdio an; das Paket selbst (Fuses, asar, Windows-Konsole) zeigt erst `npm run check:full`.

## Entwicklermodus und Vorlage „Neue Erweiterung“ (erweiterungen/13, Q25, Q36)

Einstellungen › Erweiterungen › Entwicklung. Gespeichert in `userData/extension-development.json` (`src/main/ipc/plugins/extension-development.ts`), über den Vertrag `extension-development.*` nur für Fenster.

- **Entwicklungsordner:** kommt nur aus dem Ordnerdialog des Systems (`extension-development.choose-folder`); kein Pfad geht über den Vertrag. Er ist genau der Ordner **einer** Erweiterung: `<ordner>/.minimap/extensions/<id>/` oder `userData/extensions/<id>/`, mit `extension.json` darin. Jeder andere Ordner ist `not-extension-folder` (leiser Hinweis), auch einer mit vielen Repos wie `~/code` oder `.minimap/extensions/` mit mehreren Erweiterungen: Fremde Klone darunter laden nie ohne Vertrauensfrage. Ein früher gespeicherter weiterer Ordner gilt nicht mehr. Er gilt nur, solange der Entwicklermodus an ist.
- **Ausnahme von der Vertrauensfrage:** Die Erweiterung, deren Ordner (`<umgebung>/.minimap/extensions/<id>/` oder `userData/extensions/<id>/`) der Entwicklungsordner ist (Gleichheit, nicht „liegt darin“), trägt in der Liste die Marke `development`; aus einem Ordner der Umgebung ist sie ohne Frage bereit. Sonst gilt alles wie bisher: Das Protokoll liefert nur Bytes mit dem Hash der letzten Lesung, der Haupt-Teil kommt mit diesen Bytes in den Host, ohne Modus fragt der Ordner wie jeder andere. Die Werkzeuge, der Erweiterungs-Host und Erweiterungen im Host erreichen weder Modus noch Ordner. Ein Renderer-Teil im Fenster erreicht `window.minimap` ganz (siehe oben, kein Sicherheitsrand); er kann den Modus schalten, aber keinen Ordner setzen.
- **Neu laden:** „Neu laden“ steht nur an Erweiterungen mit der Marke `development` (Abnahme 06). Es liest die Liste neu; der Kern gleicht dabei den Host ab (`refresh`: neuer Code, neuer Host). Das Renderer-Bündel endet und lädt beim nächsten Gebrauch unter neuer Adresse (`?reload=<n>`), sonst gäbe das Fenster das alte Modul zurück. Offene Seiten der Erweiterung behalten ihre Komponente bis zum nächsten Öffnen. Nach `reload_extension` eines Agenten sendet der Kern `user-extensions.reloaded`, und jedes Fenster tut dasselbe.
- **Ladefehler als Wort:** wie in der Liste immer, „fehlgeschlagen · Grund“ (`load-failed`, `invalid-manifest`, `crashed` …); `extension_status` liefert dieselben Wörter.
- **Vorlage „Neue Erweiterung…“:** im Fenster eines Ordners, sobald der Entwicklermodus an ist (`here` in `extension-development.state`: Das Fenster zeigt einen Ordner), auch ohne gewählten Entwicklungsordner, mit einer Kennung (Kleinbuchstaben, Ziffern, Bindestriche). Sie öffnet „Neue Session“ mit Name, erster Nachricht aus dem Katalog (`extensions.developer.prompt`) und `extension: { id, place: 'folder' }`; so bekommt nur diese Session den Werkzeugsatz „extensions“ für genau `.minimap/extensions/<id>/`. Die erste Nachricht nennt die API-Doku als Werkzeuge (`describe_api`, `list_events`) und den Weg: Gerüst, dann bittet der Agent den Nutzer, `.minimap/extensions/<id>/` als Entwicklungsordner zu wählen, `npm install`, prüfen, bauen, neu laden, Status. Bis der Nutzer wählt, fragt die neue Erweiterung wie jede andere (Q7), und `reload_extension` ist `not-development-folder`. Den Ordner setzt nur der Nutzer im Ordnerdialog, nie die Session oder ein Werkzeug; so bleibt die Ausnahme eine ausdrückliche Wahl (Q36). Keine Hooks, nichts an der Konfiguration von Claude Code.
