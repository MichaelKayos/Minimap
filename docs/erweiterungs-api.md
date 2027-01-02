# Erweiterungs-API v1

Referenz der API, die Erweiterungen von Minimap nutzen (erweiterungen/09, Q15, Q17, Q18, Q21, [ADR 0021](adr/0021-eine-plugin-api-fuer-kern-und-nutzer.md)). Dieselbe Fläche gilt für Haupt-Teile (im Erweiterungs-Host, Node) und Renderer-Teile (im Fenster). Für Autoren steht sie im Typenpaket `@minimap/extension-api` (`packages/extension-api/`), mit einer Vorlage, die eine Beispiel-Erweiterung zu ESM-Bündeln baut.

Kein Semver-Versprechen vor einer öffentlichen Veröffentlichung (Q27). Jede Änderung an der API, an `extension.json` und an den Ablagen steht in [breaking-changes.md](breaking-changes.md#erweiterungs-api).

## Die Gurte sind kein Sicherheitsrand

Die API schützt die Invarianten der App vor **ehrlichen** Erweiterungen (Q6): `files.update` schreibt nur mit `expect`; Dateien von Claude Code sind gesperrt; es gibt kein Schreiben in Terminals, keine Benachrichtigung, keinen Ton; Status kommt als Wort. **Das ist kein Schutz vor böswilligem Code.** Ein Haupt-Teil läuft mit Node und kann Dateien direkt schreiben; ein Renderer-Teil läuft im Fenster und erreicht `window.minimap` ganz. Schutz vor fremdem Code geben die Vertrauensfrage je Ordner (Q7) und für die Nutzerdaten (erweiterungen/97), der Vorrang der Nutzerdaten vor dem Repository (Q16) und der abgesicherte Start (Q23).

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
| `files` | `read(env, entry)` → `{ text, version }`; `update(env, entry, text, { expect })` → `{ version }`, `expect` ist `{ version }` oder `'absent'`; `follow(env, entry, handler)` meldet jeden neuen Stand (folgt `files.changed` für den ganzen Ordner einer offenen Umgebung ohne `.git`, `node_modules`, `.claude` und `.minimap`, bis zur Tiefe 7; tiefer oder in diesen Ordnern nimmt man `poll`); `poll(env, entry, handler, { everyMs })` liest im Takt (mindestens 1000 ms, Vorgabe 5000) | `ReadReason`, `UpdateReason` mit `expect-required` und `blocked`; beide mit `credential-file` für eine Datei mit Zugangsdaten, etwa `.env` (Liste des Nutzers, agenten-zugriff/73) |
| `sessions` | `list(env)` → `{ sessions: { id, kind, provider, status, title?, lastRun? }[] }`: Sessions aus `claude agents` (`kind: 'cli'`, `provider: 'claude'`) und native Sessions aus dem Register der App (`kind: 'native'`, `provider` `claude` oder `codex`, wie in `session.*`), der Umgebung zugeordnet wie `environment` in `session.*`; `status` wie in der Liste der App (`needs-you`, `free`, `running`, `ended`, bei unklarem Ende `unknown`); nur native Einträge mit beendetem Lauf tragen `lastRun: { result, reason? }` (`result` wie in `session.run-finished`, `reason` nur bei `failed`, ein Wort aus einer geschlossenen Liste, kein Text); eine native Kennung steht einmal da, als native; Sessions einer Erweiterung (etwa der Inbox) und archivierte native Sessions fehlen, CLI-Einträge führen archivierte wie bisher (session-ereignisse/07); `status(env, id)` sucht in dieser Liste, für eine unbekannte Kennung `unknown`; `start(env, { template })` öffnet im Fenster der Umgebung den Dialog „Neue Session“ mit der Vorlage, der Nutzer startet (`{ asked: true }`); die neue Session meldet `session.status-changed` | `not-open`, `unknown`, `unknown-template` |
| `tickets` | `list(env)`, `read(env, path)` → Tickets wie die Karten (`path`, `feature`, `number`, `title`, `type`, `status`, `stage`, `markdown`, `hash`); `writeTicket(env, path, { hash, change })` ändert über `writeTicket` des Boards, wenn das Ticket noch den Stand `hash` hat; `change` (`TicketChange`) ist eine der Arten `stage`, `criterion`, `addCriterion` (nur `label`), `removeCriterion`, `resolve`, `reopen`, `archive`, `restore`, `addReference`, `removeReference` und `status`, jede andere weist der Vertrag ab | `changed`, `missing`, die Gründe des Boards (`blocked`, `criteria`, `closed`, `column`, `triage`, …) |
| `commands` | `run(id)` führt einen eigenen Befehl `<id>.<befehl>` aus (im Fenster; im Erweiterungs-Host `no-window`, nicht aus `activate` heraus) oder einen Befehl des App-Menüs aus der Freigabeliste (stabile ID): `new-session-dialog`, `file-search`, `sidebar-toggle`, `git-bar-toggle`, `zoom-*`, `key-overview` und die `go-*` der Ansicht, der Bereiche und der Felder außer `go-settings` und `go-closePane` (`EXTENSION_COMMANDS` in `src/shared/extension-api/guards.ts`). Was Erweiterungen, Vertrauen, Neustart, Diagnose, Einstellungen oder Beenden betrifft, Dateien schreibt oder ohne Rückfrage startet, ist `not-allowed` | `no-window`, `unknown-command`, `not-allowed`, `failed` |
| `settings` | `get(env?)` → je Einstellung des Manifests ihr Wert, bei fehlendem oder falschem Wert die Vorgabe, von einem Geheimnis nur `{ secret: 'set' \| 'unset' }`; `set(key, value, env?)`. Der Kern prüft beides noch einmal ([unten](#einstellungen-im-manifest-erweiterungen52)) | `unknown-setting`, `invalid-value`, `not-allowed`, `unavailable`, `not-open`, `failed` |
| `data` | `loadData()` → `{ data }`, `{}` ohne Daten; `saveData(data)` ersetzt sie (JSON-Objekt bis 1 MB). Kein `localStorage` | `unreadable`, `failed`, `too-large` |
| `logger` | `error`, `warn`, `info`, `debug` mit einem Text; die Zeile trägt die Kennung der Erweiterung. Keine Inhalte von Nutzern protokollieren | – |
| `events` | `on(name, handler, { where })` für Ereignisse des Katalogs ([ereignisse.md](ereignisse.md)) und eigene `ext.<id>.*` (eigene und aus `uses`), `once(name, handler, { where })` nur für das erste passende; `where` filtert auf Felder der Nutzlast, ein Wort oder `{ prefix }` für eine Kennung, im Kern vor dem Versand ([Filter](ereignisse.md)); `since(cursor)` liest aus dem Journal nach; `publish(name, nutzlast)` sendet ein eigenes Ereignis `ext.<eigene id>.*` → `{ id }` ([unten](#eigene-ereignisse-erweiterungen16-q32)); Ereignisse des Kerns nie (Q29) | `expired`; beim Senden `PublishReason`: `not-own`, `not-running`, `unknown-event`, `invalid-payload` |
| `git` | `state(env, checkout?)` → `{ checkout, branch, head, status, upstream }` (architecture/132): der Stand einer Arbeitskopie mit denselben Kennungen und Wörtern wie die Ereignisse `git.*` ([ereignisse.md](ereignisse.md)), damit eine Erweiterung beim Start liest und danach den Ereignissen folgt. `checkout` ist `''` für den Hauptordner, sonst der Name des Worktrees unter `.git/worktrees/` (wie in `git.*` und `worktrees.*`); ohne `checkout` die Umgebung selbst. `branch` ist `''` bei losgelöstem HEAD, `head` der volle Commit oder `null` ohne Commit, `status` `clean`, `changes`, `conflict` oder `operation`, `upstream` `none`, `in-sync`, `ahead`, `behind` oder `diverged`. Verknüpfte Worktrees melden nur `git.branch-changed` und `git.head-moved`: Zustand und Upstream lassen sich für sie lesen, aber nicht über Ereignisse folgen. Nur Lesen: kein Schreiben, kein freier Git-Befehl, kein Pfad. Statt `not-open` heißt eine Umgebung ohne Fenster hier `unknown-environment`; `failed`, solange Git keinen festen Stand nennt (ein anderes `git` hält die Sperre des Index, eine Operation schreibt), später noch einmal | `unknown-environment`, `no-git`, `not-a-repository`, `unknown-checkout`, `failed` |

| `status` | `set(word)` setzt das Statuswort der Erweiterung in der Statusleiste (erweiterungen/28): ein Schlüssel aus `contributes.status.words`, Text aus dem eigenen Katalog; `set(undefined)` nimmt es weg. Im Renderer- und im Haupt-Teil; es gilt das zuletzt gesetzte. Vor dem ersten Gebrauch steht keins ([unten](#menü-kürzel-und-statuswort-erweiterungen28)) | `unknown-word`, `not-running` |
| `workflows` | `intercept(ebene, handler)` meldet einen Eingreifer vor dem Lauf (`run`) oder vor jeder Aufgabe (`task`) an, nur im Haupt-Teil und nur für Ebenen aus `intercepts` des Manifests ([unten](#eingriffe-in-workflows-architecture136)) → Abmelden | `not-declared`, `not-main` |

Nicht in v1: PTY und Schreiben in Terminals, der Agent-Provider-Port, rohes Git, Benachrichtigungen, Töne, eigene Farben in der Statusleiste. Git nur über die benannten Lesefunktionen in `git`.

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

### Ansicht im Feld (`paneKinds`, erweiterungen/24)

Eine Inhaltsart aus `contributes.paneKinds` zeigt Dateien ihrer Endungen im Feld in einer eigenen Ansicht statt als Text, wie die Canvas. Das Renderer-Bündel gibt je Art eine Vue-Komponente und den Schlüssel ihres Hinweises im eigenen Katalog:

```ts
export default defineExtension({
  paneKinds: { zaehlung: { component: CountView, notice: 'countUnreadable' } }
})
```

- Die Komponente bekommt die Props `path` (die Datei), `pane` (das Feld), `active` (das Feld hat den Fokus) und `context` (das Kontextobjekt). Sie meldet ihren Stand mit `mode` (`PaneViewMode`): `loading`, `edit` und `readOnly` zeigen sie; bei `invalidAtStart` und `tooLarge` zeigt das Feld den Quelltext mit dem Hinweis `notice` (mit seiner Sprache, `lang`); bei `unavailable` den Quelltext ohne Hinweis. Ein anderer Wert gilt nicht. `close` schließt das Feld.
- Sie schreibt ihre Datei allein: Neben ihr steht kein Texteditor, auch der Quelltext ist nur zum Lesen.
- Das Bündel lädt beim ersten Öffnen einer passenden Datei. Fehlt zu einer Art des Manifests die Ansicht oder steht `notice` nicht in `messages.en`, lädt es nicht (`load-failed`, im Protokoll nur die Art), auch wenn zuerst ein Befehl lief; die Datei öffnet dann als Text.
- Läuft die Erweiterung nicht (aus, fehlgeschlagen, nicht vertraut, abgesicherter Start), öffnet die Datei als Text. Geht sie aus oder fehlt ihr, was sie nutzt („braucht X“), schließen ihre Felder mit dem Hinweis „X ist aus: Felder geschlossen“; ein Fehlschlag lässt das Feld offen, mit Text.
- Belegen zwei Nutzer-Erweiterungen dieselbe Endung, gilt die frühere unter den laufenden (Nutzerdaten vor Ordner); die spätere läuft weiter und steht in der Liste als „an · .count vergeben“. Ist die frühere aus, gilt die spätere.
- `validate_manifest` (MCP) prüft die reservierten Endungen nicht, wie die reservierten IDs: Das Werkzeug nennt ein solches Manifest gültig, die App nicht.

## Manifest `extension.json`

Gelesen mit `readManifest` (`src/shared/extension-api/manifest.ts`), Fixtures unter `fixtures/erweiterungen/manifeste/`. Ein ungültiges Manifest liefert `invalid-manifest` mit den Stellen als Pfade (`settings.grenze.default`).

| Feld | Pflicht | Inhalt |
|---|---|---|
| `id` | ja | Kleinbuchstaben, Ziffern und `-`, höchstens 64 Zeichen (CLI-tauglich, Q24). `core` und die IDs der Kern-Erweiterungen sind vergeben (`reserved-id`) |
| `name` | ja | Name in der Liste der Erweiterungen |
| `version`, `minAppVersion` | ja | `1.2.0` oder `1.2.0-beta.1` |
| `renderer`, `main` | nein | Fertige ESM-Bündel relativ zum Ordner, `.js` oder `.mjs`, ohne `..`; ohne beide ist es eine Erweiterung ohne Code (Q9) |
| `contributes.commands` | nein | je Befehl `{ title, keys?, menu?, section?, before?, overview? }`, `title` ein Schlüssel des Katalogs; die ID wird `<id>.<befehl>`. Menü und Kürzel [unten](#menü-kürzel-und-statuswort-erweiterungen28) |
| `contributes.pages` | nein | je Seite `{ title, filter?, hidden? }` |
| `contributes.paneKinds` | nein | je Inhaltsart `{ files: ['.endung'] }`, Endungen klein mit Punkt; die Ansicht bringt das Renderer-Bündel unter `paneKinds` (unten). Reserviert sind die Endungen der Kern-Erweiterungen (heute `.canvas`) und die, die die Vorschau selbst darstellt (`.md`, `.markdown`, `.html`, `.htm`): `invalid-manifest`. Belegen zwei Nutzer-Erweiterungen dieselbe, gilt die frühere unter den laufenden (erweiterungen/24) |
| `contributes.status` | nein | `{ words: ['schluessel', …] }`: die Statuswörter für `status.set`, Schlüssel aus `messages.en` (erweiterungen/28) |
| `contributes.ribbonAreas` | nein | je Bereich (höchstens 10) `{ title, icon, before?, focus?, overview, page? }`; der Bereich heißt `<id>.<bereich>`. [Unten](#ribbon-bereiche-und-eigener-abschnitt-erweiterungen29) |
| `contributes.settingsSection` | nein | `true`: ein eigener Abschnitt unter den Feldern der Einstellungen (erweiterungen/29) |
| `uses` | nein | Erweiterungen, deren Dienst diese nutzt (Q22); den Dienst nennt die `id`; sich selbst nutzen ist ungültig |
| `capabilities` | nein | Fähigkeiten des Kerns, die sie anbietet (erweiterungen/26, 35): `agent-directory`, `worktree-view`, `visual-check` und `design-studio.tabs` (brauchen `renderer`), `message-delivery` (braucht `main`); ein anderer Name, eine Fähigkeit nur des Kerns (`review-threads`, `trust-exemption`, `pull-request-view`, `pull-request-sessions`, `pull-request-handover`, `inbox-chats`, `agent-profiles`, `agent-pages`, vorerst `session-tools`) oder eine Seite ohne ihr Bündel ist `invalid-manifest` mit Pfad `capabilities` |
| `activation` | nein | `{ events: [...] }`: Ereignisse, bei deren erstem der Haupt-Teil startet (erweiterungen/19): Namen aus dem Katalog des Kerns, eigene `ext.<id>.*` (aus `events`) oder `ext.<id>.*` einer Erweiterung aus `uses`. Ohne startet er erst beim ersten `ext.call` |
| `events` | nein | eigene Ereignisse, je Name `<was-geschah>` (wie ein Befehl) `{ title, payload? }`; `payload` je Feld (`sessionId`-Form, höchstens 20) `{ type: 'id' }` (eine Kennung: eine Zeile ohne Steuerzeichen, bis 4096 Zeichen) oder `{ type: 'choice', options }`. Der volle Name ist `ext.<id>.<was-geschah>` |
| `intercepts` | nein | Eingriffe in Workflows je Ebene `run` und `task`: `{ reasons: ['gesperrt', …] }`, die geschlossene Menge der Gründe einer Ablehnung (je ein Wort wie ein Befehl). Die Liste der Erweiterungen zeigt „greift in Workflows ein“ |
| `calls` | nein | Operationen des Katalogs, die sie über die API v1 hinaus ruft, mit ihrer Kennung (`['board.move-ticket']`); jede andere weist das Tor mit `no-access` ab (agenten-zugriff/48). Ohne das Feld bleibt genau die Fläche der API v1. Eine Änderung ändert den Inhalt, und die Vertrauensfrage kommt erneut. Eine Methode der API dafür gibt es noch nicht, sie kommt mit erweiterungen/62 |
| `settings` | nein | je Schlüssel eine Definition `{ kind, scope, default, title, … }` ([unten](#einstellungen-im-manifest-erweiterungen52)) oder die ältere Form `{ type, default, title, scope? }`: `boolean`; `number` mit `min`/`max`; `string` mit `maxLength`; `choice` mit `options`; dort ist `scope` ohne Angabe `app`. Die Vorgabe muss passen |
| `messages` | ja | `en` Pflicht, `de` empfohlen (Q19); Schlüssel → Text. Jeder `title` muss in `en` stehen |

Ein Feld `provides` gibt es nicht (erweiterungen/23): `provides`/`uses` in Q22 meint Dienst und Nutzung, nicht zwei Felder; ein Manifest mit `provides` ist ungültig (`invalid-manifest`, Stelle `provides`).

### Einstellungen im Manifest (erweiterungen/52)

Eine Einstellung ist eine Definition der [Einstellungsschicht](howto/gespeicherte-einstellung.md#definition-für-die-einstellungsschicht), dasselbe Format wie im Kern:

```json
"settings": {
  "takt": { "kind": "slider", "scope": "folder", "min": 1, "max": 60, "default": 15, "title": "every" },
  "token": { "kind": "secret", "scope": "app", "title": "token" }
}
```

- **Arten:** `toggle`, `text`, `multiline`, `number`, `slider`, `choice`, `file`, `folder`, `color`, `group`, `page`, `list` und `secret`, höchstens vier ineinander. Die ältere Form mit `type` gilt weiter und wird beim Lesen zu einer Definition.
- **Anders als im Kern:** `scope` ist Pflicht. `title`, `keywords`, `description` und die Titel von Feldern und Auswahlen sind Schlüssel aus `messages.en`. `visible` und `locked` fragen nur nach eigenen Einstellungen, mit vollem Namen (`<id>.<name>`), nie nach einem Geheimnis. `pattern` gibt es nicht: Der Ausdruck liefe im Hauptprozess, schon vor der Vertrauensfrage.
- **Abgelehnt** wird das ganze Manifest mit der Stelle, etwa `settings.token.default`: ein Merkmal, das die Art nicht kennt, `kind`, `local`, `rights` oder `strictest` neben `type` (andere unbekannte Felder der älteren Form fallen weiter weg), eine Vorgabe oder ein strengster Wert, der nicht passt, Rechte oder ein Geheimnis mit `scope: 'folder'` ohne `local: true`.
- **Namensraum:** Eine Erweiterung erreicht nur die Einstellungen ihres Manifests. Ein Name wie `core.mcpServerInbox` oder `andere.farbe`, den es dort nicht gibt, ist `not-allowed`, ein anderer unbekannter `unknown-setting`. Welche Erweiterung ruft und welches Manifest gilt, entscheidet der Kern, nicht die Anfrage.
- **Rechte und Geheimnisse** (`rights`, `secret`) setzt nur der Besitzer: das Fenster samt dem Renderer-Teil (E86). Der Haupt-Teil bekommt `not-allowed`. `rights` macht eine Einstellung strenger und gibt der Erweiterung nichts. `set(key, null)` entfernt ein Geheimnis. Den Wert eines Geheimnisses liest auch die Erweiterung selbst nicht. Ohne Schlüsselbund ist Setzen `unavailable`. Bekommt eine vorhandene Einstellung erst in einer neuen Fassung `rights`, gilt ihr alter Wert nicht mehr, sondern `strictest`, bis der Besitzer neu wählt. Das gilt nicht für einen Wert, der im Projektordner lag: Den liest der Kern mit Rechten nie, es gilt die Vorgabe.
- **Werte:** höchstens 100.000 Zeichen als JSON. Gruppen, Listen und `nullable` geben andere Typen als `SettingValue`; dafür nimmt `get` einen Typ: `api.settings.get<{ orte: string[] }>()`.
- **Fenster:** Die Liste der Erweiterungen zeigt `toggle`, Texte, Zahlen, `choice`, Pfade und Farben. Geheimnisse, Gruppen, Listen und `nullable` bekommen ihr Bedienelement mit app-rahmen/121; bis dahin setzt sie der eigene Abschnitt (`settingsSection`).
- **Ereignis:** Jede Änderung ist `setting.changed` mit `<id>.<name>` und dem Ordner, ohne Wert.

**Eine Erweiterung aus einem Projekt** wählt ihre `id` selbst und kann heißen wie eine, die der Nutzer installiert hat. Darum gelten Rechte und Geheimnisse für sie nur in ihrem Ordner, auch mit `scope: 'app'`, und liegen getrennt von denen der installierten. Einstellungen je Ordner erreicht sie nur in ihrem eigenen Ordner. Werte ohne Rechte für alle Ordner und die Daten (`data`) teilen sich dagegen alle Erweiterungen derselben `id`.

## Fähigkeiten (erweiterungen/26)

Eine *Fähigkeit* ist ein Dienst mit fester Schnittstelle, den der Kern erklärt und nutzt, wenn eine Erweiterung ihn anbietet (Katalog in `src/shared/capabilities/`). Eine Nutzer-Erweiterung nennt sie im Manifest unter `capabilities` und gibt die Umsetzung im Renderer-Bündel unter demselben Namen:

```js
export default defineExtension({
  capabilities: {
    'agent-directory': {
      profiles: () => ({ value: [{ id: 'reviewer', name: 'Reviewer', body: '' }] }),
      defaults: () => ({ value: [] })
    }
  }
})
```

- Im Renderer-Bündel: `agent-directory` (Profile der Agenten für die Workflows, Vorgaben der Rollenwahl) `worktree-view` (Komponenten `top` und `below` der Ansicht eines Worktrees) und `visual-check` (Prüftab für Bildvergleich und Wiederholprüfung der Prüfspalte, ein Anbieter: `approval()`, `current()`, `resolve({ id })`, `activate(tabId)`; heute das Design-Studio, erweiterungen/36). Im Haupt-Bündel: `message-delivery` (erweiterungen/35, siehe unten). `review-threads` (Gespräche der Prüfung, erweiterungen/27) bietet nur eine Kern-Erweiterung an; im Manifest einer Nutzer-Erweiterung ist es `invalid-manifest` mit Pfad `capabilities`.
- Jede Methode antwortet mit `{ value }` oder einem Grund (`{ reason }`, `unavailable` immer erlaubt). Der Kern prüft jede Antwort mit den Schemas der Fähigkeit; eine, die nicht passt, oder ein Wurf gilt als `unavailable`, bei einer Methode, die schreibt (`writes`, etwa `deliver`), als ihr Grund für „vielleicht“ (`uncertain`, erweiterungen/35).
- Das Manifest braucht für jede Seite der Fähigkeit ihr Bündel (`renderer` bzw. `main`), sonst ist `capabilities` ungültig. Nennt das geladene Bündel eine angekündigte Fähigkeit nicht (oder fehlt eine Komponente), steht die Erweiterung als fehlgeschlagen (`load-failed`), und der nächste Anbieter gilt.
- Das Bündel lädt beim ersten Gebrauch. Bis dahin antwortet eine Methode, die sofort antworten muss, `unavailable`, und der Kern zeigt seinen Rückfall; danach rechnet er neu.
- Bietet schon eine Kern-Erweiterung oder eine frühere der Liste dieselbe Fähigkeit an, steht die Erweiterung in der Liste mit „steht zurück“ und wird nicht gefragt, bis die frühere ausgeht.

### Reiter im Design-Studio (`design-studio.tabs`, erweiterungen/36)

Eine Fähigkeit im Namensraum des Design-Studios: Nur das Studio liest sie, anbieten dürfen Kern- und Nutzer-Erweiterungen, viele zugleich (Regel „viele“, in der Folge der Liste nach den eigenen Reitern des Studios). Eigene Fähigkeiten erklären Nutzer-Erweiterungen nicht (erweiterungen/38). Ist das Studio aus, fragt niemand; Reiter fehlen, ohne Fehler.

```js
const Entry = { render: () => h('button', { onClick: () => (state.open = true) }, 'Mein Reiter') }
const loadPanel = () => import('./panel.js') // feste Funktion: das Studio merkt sich die geladene Komponente je Funktion

export default defineExtension({
  capabilities: {
    'design-studio.tabs': {
      tabs: () => ({ value: [{ id: 'mein-reiter', entry: Entry, panel: { load: loadPanel } }] }),
      open: (id) => ({ value: id === 'mein-reiter' && state.open }),
      close: () => ((state.open = false), { value: undefined })
    }
  }
})
```

- `tabs()` (synchron) gibt die Reiter des Anbieters, höchstens 20, je mit `id` (`^[a-z][a-z0-9-]{0,63}$`, je Anbieter eindeutig) und bis zu vier Teilen: `entry` (Komponente, steht im Bereich „Studio“ der Seitenleiste über den Prototypen), `panel` (`{ load }`, nimmt die Seitenleiste ein, solange der Reiter offen ist), `stage` (`{ load }`, nimmt die Bühne der Studio-Seite statt Tableiste und Seite ein) und `start` (Komponente, ein Knopf auf der leeren Bühne neben „Prototyp öffnen“; seit erweiterungen/31, etwa „Ideen ausarbeiten“). `load` gibt ein Modul mit `default`.
- `open(id)` (synchron, reaktiv gelesen) sagt, ob der Reiter offen ist; offen ist er nur, wenn die Erweiterung es selbst sagt (etwa nach einem Klick in `entry`). Der erste offene Reiter mit `panel` bzw. `stage` gilt.
- `close(id)` (synchron): Das Studio ruft es, wenn ein Browser-Tab aktiv wird (Reiter mit `stage`), wenn „Prototyp öffnen“ die Liste zeigt (Reiter mit `panel`), wenn ein Teil `back` meldet und wenn der Anbieter ausgeht, während der Reiter offen ist.
- Vor dem Laden des Bündels antwortet `tabs()` `unavailable`: Das Studio zeigt keine Reiter der Erweiterung und rechnet neu, sobald es da ist.

### Im Haupt-Teil (erweiterungen/35)

Eine Fähigkeit des Hauptprozesses bietet eine Nutzer-Erweiterung aus ihrem Haupt-Teil an, der im Erweiterungs-Host läuft. Für Nutzer offen ist bisher nur `message-delivery` (eine Nachricht des Workflows an einen Menschen, etwa `human:local`); jede weitere Öffnung ist eine eigene Entscheidung. Manifest mit `main` und `"capabilities": ["message-delivery"]`, im `main`-Bündel:

```js
export default defineExtension({
  capabilities: {
    'message-delivery': {
      async deliver({ environment, text, target }) {
        // … zustellen
        return { value: { threadId } } // oder { reason: 'uncertain' } bzw. { reason: 'unavailable' }
      }
    }
  }
})
```

- **Weg:** Der Kern ruft über den MessagePort (`extension-host.capability`), wie beim eigenen Vertrag `ext.<id>.*`; die Antwort kommt über `extension-host.reply`. Host und Kern prüfen Eingabe und Antwort mit den Schemas des Kerns (`src/shared/capabilities/`), nicht mit Schemas des Bündels. Nie geht ein Fehler nach außen: Eine ungültige Eingabe erreicht den Code nicht (`unavailable`); scheitert die Methode, nachdem ihr Code begann (Wurf, abgelehntes Promise, ungültige Antwort), ist das bei `deliver` `uncertain`, denn vielleicht ist schon zugestellt, bei einer Methode, die nur liest, `unavailable`. `unavailable` als eigene Antwort des Bündels geht durch. Der erste Aufruf startet den Haupt-Teil (erweiterungen/19). Typen für Autoren: `MessageDeliveryOffer` im Typenpaket.
- **Frist und Gründe:** Erreicht ein Aufruf den Host nicht (keine Instanz für die Umgebung, keine Verbindung innerhalb von 10 s, der Host endet vorher, ungültige Eingabe), ist das `unavailable`, und der Kern verhält sich wie ohne Anbieter (der Workflow lehnt die Nachricht ab). Ist er gesendet, hat der Host 10 s (`HOST_ACTIVATE_MS`, ab dem Senden, auch wenn der Aufruf erst startet). Läuft die Frist danach ab, auch weil der Start des Haupt-Teils hängt, oder stürzt der Host, liefert `deliver` `uncertain` (im Workflow `unknown`), denn vielleicht ist schon zugestellt; so kommt keine Nachricht doppelt. Mit dem Warten auf die Verbindung dauert ein Aufruf so höchstens 2 × `HOST_ACTIVATE_MS` (20 s). Eine Methode, die nur liest, gibt dann `unavailable`. Scheitert der Start im Host (`load-failed`), ist das ebenfalls `unavailable`: Die Methode lief nicht.
- **Welche Instanz:** Hat die Eingabe ein Feld `environment` (bei `message-delivery` ja), antwortet die Instanz wie beim eigenen Vertrag nach Q16: die aus den Nutzerdaten, sonst die vertraute Instanz aus dem Ordner dieser Umgebung. Eine Erweiterung aus einem Ordner stellt nur für diesen Ordner zu.
- **Folge und Abschalten:** Die Inbox (Kern) geht vor; eine Nutzer-Erweiterung steht dahinter („steht zurück“) und stellt zu, wenn die Inbox aus ist. Unter Nutzer-Erweiterungen gilt die Folge des Registers wie im Fenster (Nutzerdaten, dann Ordner), nicht die Startfolge nach `uses`: Je Aufruf antwortet die erste, die für die Umgebung eine laufende Instanz hat. Haben zwei Ordner je einen eigenen Anbieter, stellt in jedem Fenster der des eigenen Ordners zu. Aus, fehlgeschlagen, zweimal abgestürzt, Ordner zu oder abgesicherter Start nehmen sie ohne Neustart heraus.
- **Nur Kern:** `review-threads` und Fähigkeiten mit synchronen Haupt-Methoden bleiben Kern-Erweiterungen vorbehalten, ebenso die, über die *Remote Control* Pull Requests, Inbox und Agenten aufs Handy bringt (heute aus den Erweiterungen Pull Requests und Inbox, je ein Anbieter):
  - `pull-request-view` (remote-control/12): `list({ root })` nennt die offenen Pull Requests eines Projekts aus dem Stand auf dem Rechner, `refresh({ root })` holt ihn im Hintergrund neu, `read({ root, id })` die Einzelheiten. Keine Methode ändert etwas. Nur Kern, weil Titel, Diffs und Kommentare von hier an gekoppelte Handys gehen.
  - `pull-request-sessions` (remote-control/13): `place({ root, id })` nennt den Worktree des Pull Requests, seinen Branch und seine Sessions, `link({ root, id, session })` verknüpft eine Session mit ihm. Nur Kern, weil die Antwort den Ordner einer vom Handy gestarteten Session bestimmt; der Pfad bleibt auf dem Rechner.
  - `pull-request-handover` (remote-control/23): `hand({ root, id, move })` übergibt einen Draft-PR dem Autopiloten (`give`), nimmt das zurück (`take-back`) oder lässt ihn nach einer Frage weiterarbeiten (`resume`); `asked({ root, id })` nennt frisch von GitHub, wie weit er ist (`handover`, `null` ohne Übergabe), und die Frage, auf die er wartet. Nur Kern, weil danach auf irgendeinem Rechner ein Agent ohne Aufsicht arbeitet.
  - `inbox-chats` (remote-control/80): `list({ root })` nennt die Unterhaltungen der Inbox eines Projekts und wer etwas annimmt, `read({ root, id })` eine mit ihren letzten Nachrichten und offenen Aufträgen, `act({ root, key, move })` antwortet, schreibt, archiviert oder steuert einen Auftrag; dieselbe `key` schreibt nicht zweimal. Nur Kern, weil danach Agenten arbeiten.
  - `agent-profiles` (remote-control/81): `list({ root })` und `read({ root, id })` nennen die Agenten eines Projekts, `save({ root, write, confirmed })` schreibt ein Profil gegen die gelesene Fassung und verlangt vor weiteren Rechten eine Bestätigung, `approve({ root, id, token })` gibt genau die gelesene Fassung frei. Nur Kern, weil sich hier entscheidet, was ein Agent darf.
  - `agent-pages` (remote-control/143): `list({ root })` nennt die Seiten, die Agenten eines Projekts angelegt haben, und ob seine Läufe welche anlegen dürfen, `read({ root, id })` liefert eine davon mit dem Inhalt eines Berichts, `allow({ root, on })` schaltet die Erlaubnis des Projekts. Nur Kern, weil sich hier entscheidet, was ein Agent darf.

## Eigene Ereignisse (erweiterungen/16, Q32)

Eine Erweiterung erklärt im Manifest unter `events`, was sie meldet, und sendet es mit `api.events.publish`:

```ts
// extension.json: "events": { "gezaehlt": { "title": "counted", "payload": { "art": { "type": "choice", "options": ["offen", "alle"] } } } }
own(api.events.on('ticket.moved', () => void api.events.publish('ext.zaehler.gezaehlt', { art: 'offen' })))
// Eine andere Erweiterung mit "uses": ["zaehler"]:
own(api.events.on('ext.zaehler.gezaehlt', ({ id, payload }) => api.logger.info(`${id}: ${payload.art}`)))
// Nur Tickets, die nach `verify` gehen, unter `.scratch/git/` (architecture/124):
own(api.events.on('ticket.moved', ({ payload }) => api.logger.info(payload.ticket), {
  where: { to: 'verify', ticket: { prefix: '.scratch/git/' } }
}))
```

- **Senden nur über den Kern** (`extension-events.publish`, für Fenster und Erweiterungs-Host): Der Kern prüft, dass der Name unter `ext.<eigene id>.` steht (sonst `not-own`, auch für jedes Ereignis des Kerns), dass die Erweiterung für den Absender läuft (im Fenster für dessen Ordner, im Host als Haupt-Teil; sonst `not-running`), dass ihr Manifest das Ereignis erklärt (`unknown-event`) und dass die Nutzlast genau passt, ohne Feld zu viel (`invalid-payload`). Dann vergibt der Sink `id` und `at` in derselben Folge wie für den Kern, schreibt es ins Journal und gibt es an die Abos. Die API prüft `not-own` vorher, ohne zu senden.
- **Abonnieren:** eigene Ereignisse und die einer Erweiterung aus `uses` (Q22). Steht sie nicht in `uses`, meldet `events.on` nichts an, sagt es im Protokoll und gibt ein Abmelden, das nichts tut; `events.since` lässt ihre Ereignisse aus. Das prüft die API der Erweiterung, nicht der Kern: Mehrere Erweiterungen teilen sich eine Verbindung. Ein Fenster der App (`window.minimap.events.on`) kann jedes `ext.<id>.*` abonnieren.
- **Dieselbe Form wie im Kern** (architecture/124): Die Felder `{ type: 'id' }` und `{ type: 'choice', options }` sind dieselben, mit denen eine Kern-Erweiterung `defineEvents` aufruft. `manifestEvents(manifest)` (`src/shared/extension-api/manifest-events.ts`) macht aus `events` des Manifests dieselben Einträge des Katalogs, mit dem Bereich `ext.<id>` und dem englischen Text des Titels als Satz; ein Test vergleicht beide Formen.
- **Nur lesen:** Wie die des Kerns greifen eigene Ereignisse nicht ein; `publish` gibt nur die `id` zurück. Gehandelt wird über Befehle und den eigenen Vertrag.
- **Abgeschaltet oder entfernt:** Ihre Ereignisse gehören nicht mehr zum Katalog. Senden geht nicht mehr (`not-running`), und `events.since` überspringt ihre alten Zeilen im Journal ohne Fehler; ein Cursor auf eine solche Zeile gilt weiter. Ebenso, wenn ein neues Manifest das Schema ändert: Alte Zeilen, die nicht mehr passen, fallen beim Nachlesen weg.
- **Eine Kennung in zwei Ordnern:** Zwei vertraute Ordner können verschiedene Erweiterungen mit derselben `id` haben. Beim Senden gilt das Manifest der Instanz des Absenders; beim Nachlesen genügt es, wenn eine laufende Instanz das Ereignis mit passendem Schema erklärt.

## Orte, Vorrang und Laden (erweiterungen/10, Q16)

| Ort | Abschnitt in der Liste | Startet |
|---|---|---|
| `userData/extensions/<id>/` | „Für alle Ordner“ | erst nach der Vertrauensfrage für die Nutzerdaten, die im ganzen Profil gilt, solange ihr Inhalt dem vertrauten Hash gleicht (erweiterungen/97, unten); sonst „nicht vertraut“ |
| `.minimap/extensions/<id>/` im Ordner | „Aus diesem Ordner“ | erst nach der Vertrauensfrage je Ordner, solange ihr Inhalt dem vertrauten Hash gleicht (erweiterungen/11, unten); sonst „nicht vertraut“ |

- Der Name des Ordners ist die `id` des Manifests. Gibt es eine `id` an beiden Orten, gilt die Kopie der Nutzerdaten, auch wenn ihr nicht vertraut wird; die des Ordners erscheint nicht und läuft nicht an ihrer Stelle.
- Reserviert sind die IDs der Kern-Erweiterungen und `host`.
- Eine Erweiterung, die nicht startet, steht in der Liste als „fehlgeschlagen“ mit Grund, der Rest der App läuft: `invalid-manifest` (fehlt, kein JSON, passt nicht zum Schema oder zum Namen des Ordners, oder eine Inhaltsart belegt eine reservierte Endung, erweiterungen/24), `reserved-id`, `incompatible-version` (`minAppVersion` ist neuer als die App), `load-failed` (das Bündel lädt nicht), `name-conflict` (ein Name oder die `id` steht schon im Register, im Fenster und im Hauptprozess, erweiterungen/25 und 19; nur diese steht, auch ihr Haupt-Teil, die übrigen laufen).
- Die Liste liest beide Orte neu, wenn die Einstellungen sie zeigen und wenn die Suche öffnet (`user-extensions.list`). Abschalten geht wie bei Kern-Erweiterungen über `pluginSwitches` (`'off'`); was die Erweiterung anmeldete, endet. Übriger geladener Code läuft bis zum Neuladen des Fensters weiter; die Liste sagt es (unten, „Vertrauen je Ordner“).
- Renderer-Bündel laden als ES-Module über `minimap-extension://<id>/<datei>` (`src/shared/extension-api/hosting.ts`, ausgeliefert von `src/main/ipc/plugins/user-extensions.ts`). Die CSP des Fensters erlaubt Skripte nur von der App und aus diesem Schema (`script-src 'self' minimap-extension:`); der Renderer bleibt abgeschottet (`sandbox`, kein Node). Importe von `vue`, `pinia` und `@minimap/extension-api` biegt der Host auf eigene Module um (`minimap-extension://host/…`), die die Instanzen des Fensters weitergeben: Eine Erweiterung folgt der Vue-Version der App.
- Befehle und Seiten stehen in der Suche unter „Aktionen“ (`<id>.<befehl>`, `<id>.<seite>`), Titel aus dem Katalog der Erweiterung. Sie kommen aus dem Register des Fensters: `manifestToPlugin` macht aus dem Manifest dasselbe `Plugin` wie für den Kern (Befehle als `uiCommands`), Zustände, Befehle und Seiten leiten sich für beide mit denselben Funktionen ab (erweiterungen/25). Einstellungen stehen als Felder in der Liste der Erweiterungen und werden über `settings.set` nach dem Manifest gespeichert.
- Den Haupt-Teil (`main`) startet der Erweiterungs-Host-Prozess (erweiterungen/12, unten).

## Menü, Kürzel und Statuswort (erweiterungen/28)

Ein Befehl steht in der Suche; mit den Feldern aus `contributes.commands` auch im App-Menü und auf einer Taste:

```json
"zaehlen": {
  "title": "count",
  "menu": "view",
  "keys": "Mod+Alt+T",
  "overview": { "area": "general" }
}
```

- `menu`: das Untermenü (`file`, `edit`, `view`, `go`, `window`, `help`). Der Befehl steht dort in einem eigenen Abschnitt (`section`, Vorgabe `ext-<id>`) mit Strich davor, mit `before` vor einem Eintrag des Kerns im selben Untermenü, sonst am Ende. Titel aus dem eigenen Katalog in der Sprache der App (Rückfall Englisch). Auf der Startseite ist er aus; abgeschaltet, nicht vertraut oder vom Host abgeschaltet fehlt er, ohne Neustart. Das Menü des Fensters mit dem Fokus zeigt die Befehle seines Ordners.
- `keys`: `Mod+Alt+K` (`Mod` ist Cmd unter macOS, sonst Strg) oder `{ "darwin": "Command+Alt+K", "other": "Control+Alt+K" }`. Nötig ist `Mod`, `Control`, `Command` oder `Alt`; nur eine F-Taste darf allein stehen. Ein Kürzel gilt nur, wenn weder der Kern (Befehle, Rollen des Menüs wie Kopieren, unter Windows und Linux jedes Strg+Buchstabe fürs Terminal) noch eine frühere Erweiterung (Nutzerdaten vor Ordner) es hat; die Liste der Erweiterungen nennt ein nicht geltendes als „Kürzel … vergeben“. Das Kürzel löst im Fenster aus und lädt das Bündel beim ersten Mal; das Menü zeigt es nur.
- `overview`: Pflicht mit `keys`; `area` ist ein Bereich der Übersicht der Kürzel (`general`, `view`, …), `before` die ID einer Zeile dort.
- Statuswort: `contributes.status.words` nennt die Wörter, `api.status.set('counted')` zeigt eins in der Statusleiste: höchstens eins je Erweiterung, ohne eigene Farbe, mit `lang` der Sprache, in der der Text steht. Ein Klick führt nur zur Liste der Erweiterungen. Vor dem ersten Gebrauch steht keins, und kein Wort lädt ein Bündel beim Start (Q17); wer ein Wort ab Start braucht, setzt es in `activate` eines Haupt-Teils mit `activation.events`. Abschalten, Absturz und Neuladen nehmen es weg.

## Ribbon-Bereiche und eigener Abschnitt (erweiterungen/29)

Ein Bereich im Ribbon mit Liste in der Seitenleiste, Zähler und „Gehe zu“, wie die Inbox; das Manifest erklärt ihn, das Bündel lädt erst beim ersten Öffnen (Q17):

```json
"ribbonAreas": {
  "tickets": { "title": "tickets", "icon": "ticket", "before": "workflows", "focus": true, "overview": true, "page": "uebersicht" }
},
"settingsSection": true
```

- `title`: Schlüssel des eigenen Katalogs (Rückfall Englisch, mit `lang`). `icon`: ein Symbol des Ribbons (`RIBBON_ICONS` in `src/shared/search-icon.ts`), ein anderes ist `invalid-manifest`. `before`: ein Bereich des Kerns (`workspace`, `features`, `workflows`, `explorer`, `workContexts`, `studio`, `inbox`, `whiteboards`, `monitor`), ohne Angabe am Ende. `focus: true`: „Gehe zu“ bringt den Fokus in die Liste. `overview: true` braucht `page`, eine Seite aus `contributes.pages`; sie ist die Übersicht (Klick im Ribbon, Name in der Kopfzeile). Ein Befehl `go-<bereich>` in `contributes.commands` ist ungültig: Den Befehl `<id>.go-<bereich>` unter „Gehe zu › Bereiche“ bringt der Bereich selbst mit, ohne Kürzel.
- Bündel: `sidebarLists: { <bereich>: Komponente }` (bekommt `context`, bietet `focusList()`), `ribbonCount: { <bereich>: (context) => ({ needs?, count?, word? }) }` (synchron; `word` ein Schlüssel des eigenen Katalogs; geprüft mit Valibot, was nicht passt, zählt nicht) und `settingsSection: Komponente`. Fehlt eine Liste eines Bereichs oder der angekündigte Abschnitt, ist das `load-failed`, und ihre Bereiche verschwinden.
- Der Zähler gilt erst, wenn das Bündel geladen ist (erstes Öffnen des Bereichs oder anderer Gebrauch); `needs` zählt in die Summe der Titelzeile.
- Gemerkt werden die Bereiche wie die des Kerns (`sidebarTabs`, `ribbonOrder`, `ribbonHidden`); fehlt die Erweiterung, fällt ein gemerkter Bereich beim Gebrauch still auf die Vorgabe.

## Haupt-Teil im Erweiterungs-Host (erweiterungen/12, Q12, Q23)

- **Ein Prozess für alle Haupt-Teile:** Der Kern startet einen `utilityProcess` (Bündel `out/main/extension-host.js`), sobald eine bereite Erweiterung einen Haupt-Teil hat und der Schalter sie nicht abschaltet (`pluginSwitches`); ohne solche läuft keiner. Der Host holt über `extension-host.parts` den Code (von beiden Orten nur vertraut und mit dem Hash der Lesung), lädt jedes `main`-Bündel als ES-Modul und ruft `activate`. Die API v1 erreicht er nur über den MessagePort zum Kern (`connectToCore`), mit denselben Einträgen `extension-api.*` wie das Fenster. Ändern sich Schalter, Vertrauen oder Code, startet der Kern den Host neu mit dem, was laufen soll.
- **Form des Bündels:** eine Datei ESM ohne relative Importe; `@minimap/extension-api` stellt der Host bereit, Module von Node (`node:fs` und Verwandte) gehen. Eine Erweiterung aus einem Ordner hat je Ordner einen eigenen Schlüssel (`<id>.<scope>`), wie ihre Adresse im Fenster.
- **Fähigkeiten:** Neben `ext.<id>.*` ruft der Kern im Host auch Fähigkeiten, die ein Haupt-Teil anbietet (`extension-host.capability`, siehe „Im Haupt-Teil“ unter Fähigkeiten).
- **Eigener Vertrag `ext.<id>.*`:** Der Renderer-Teil ruft seinen Haupt-Teil mit `api.ext.call(eintrag, eingabe)`; `eintrag` ist `{ name, input, output }` mit Schemas nach Standard Schema (etwa Valibot, im Bündel der Erweiterung). Das Bündel gibt dieselben Einträge als `contract` aus und je `name` einen Handler unter `handlers` (`(eingabe, context) => ausgabe`). Beide Seiten prüfen Eingabe und Ausgabe mit denselben Schemas; das Ergebnis ist `{ output }` oder ein Grund aus `CallReason`: `invalid-input`, `invalid-output`, `unknown-entry`, `not-running`, `load-failed`, `failed` (Handler warf), `timeout` (30 s). Kanal ist `ext.<id>.<name>` über `user-extensions.call`; nur ein Fenster darf ihn rufen, und nur für eine Erweiterung, die es sieht.
- **Absturz und Endlosschleife:** Das Fenster bleibt bedienbar, der Host ist ein eigener Prozess. Endet er unerwartet oder antwortet er 10 s nicht auf ein Lebenszeichen (alle 5 s gefragt), beendet der Kern ihn und startet ihn neu. Passiert das zweimal innerhalb von 60 s (`CRASH_LIMIT` in `src/main/ipc/plugins/extension-host.ts`), ist die Instanz schuld, deren Code zuletzt lief (der Host meldet vor jedem Laden, jedem Aufruf und jedem Ereignis-Handler `extension-host.enter`); sie steht als „fehlgeschlagen · abgestürzt“ (`crashed`) da, ein leiser Hinweis ohne Aktion sagt es (`extension.disabled` mit Grund und, aus dem Ordner einer Umgebung, mit `environment`; das Fenster mit dieser Instanz zeigt es, architecture/135), die übrigen laufen weiter. Abstürze weiter auseinander starten nur neu. Ein Bündel, das nicht lädt, dessen `activate` länger als 10 s braucht (`HOST_ACTIVATE_MS`) oder das größer ist als 8 Mio. Zeichen (`MAIN_PART_CHARS`), steht als `load-failed`; die übrigen starten weiter. Fehlschläge gelten je Instanz (`<id>` oder `<id>.<scope>`, `instanceKeyOf`): Ein Absturz in einem Ordner lässt dieselbe Erweiterung eines anderen Ordners laufen. Aus und wieder ein, neuer Code (anderer Hash) oder Neuladen (`reload_extension`) versuchen es neu; sonst gilt die Abschaltung bis zum nächsten Start der App. Ihre Einstellungen und Daten bleiben, `pluginSwitches` ändert sich nicht. Code und Ende von stderr des Hosts stehen im Protokoll.
- **Startfolge nach `uses` (Q22):** Der Kern gibt die Haupt-Teile in Startfolge (`hostOrder` in `src/main/ipc/plugins/host-order.ts`, dieselbe Regel `startOrder` wie im Fenster): erst die der Nutzerdaten, dann je Ordner; wer eine andere nutzt, startet nach ihr. Nutzen darf eine Instanz laufende Kern-Erweiterungen, die Nutzerdaten und Erweiterungen desselben Ordners. Ist eine Voraussetzung aus, fehlt sie oder schlug sie fehl, startet nicht, wer sie braucht; die Liste zeigt „braucht X“. Lädt eine Voraussetzung im Host nicht, überspringt der Host, wer sie nutzt, und der Kern nimmt beide ohne Neustart aus der Menge. Haupt-Teile aktivieren beim ersten Gebrauch (erweiterungen/19): beim ersten Aufruf `ext.<id>.*` oder beim ersten Ereignis aus `activation.events`; vorher startet, was sie nutzen, und `activate` hat die Frist `HOST_ACTIVATE_MS`. Das auslösende Ereignis bekommt ihr Handler nach `activate` noch. Gleich beim Start des Hosts startet, was in einem Host dieses App-Laufs schon lief, was ein Agent eben mit `reload_extension` neu lud, und was auf `environment.opened` wartet, wenn ein Ordner, für den es gälte, schon offen ist (Feld `start` in `extension-host.parts`); ein `environment.opened` von vor dem Host kommt dabei nicht nochmal.
- **Nachlesen nach `slow-consumer` (ADR 0027, Q34):** Trennt der Kern den Host, weil er Ereignisse nicht quittierte, merkt er sich die letzte Quittung (ohne eine das letzte Ereignis vor dem Abo) und startet den Host neu. Der neue Host holt diesen Cursor einmal (`extension-host.cursor`), legt die Haupt-Teile bereit, startet gleich die, die vorher liefen (`start`, siehe oben), und liest dann mit `catchUp` nach (`src/extension-host/events.ts`): Die Handler bekommen, was dazwischen kam, ohne Doppel mit dem, was live kommt; ein Ereignis aus `activation.events` in der Lücke startet eine, die noch nicht lief. Ist der Cursor abgelaufen (`expired`), fehlt die Lücke; die Erweiterungen starten mit dem neuen Host ohnehin neu und lesen in `activate` ihren Stand. Wird der Host zweimal innerhalb von 60 s so getrennt (`SLOW_LIMIT`), schaltet der Kern die zuletzt aktive Instanz mit „kommt nicht nach“ (`too-slow`) ab, statt endlos neu zu starten.
- **Geschlossene Ordner:** Schließt das Fenster einer Umgebung, vergisst der Lader ihren Ordner (`release`): Das Protokoll liefert seine Dateien nicht mehr, und die Haupt-Teile dieses Ordners enden beim Abgleich. Der Host startet nur neu, wenn sich die Menge der Haupt-Teile ändert. Nimmt der Nutzer das Vertrauen während einer Lesung zurück, schreibt die Lesung ihren alten Stand nicht zurück.
- **Abgesicherter Start (Q23):** `--safe-mode` auf der Kommandozeile oder „Hilfe › Ohne Erweiterungen neu starten“ startet Minimap ohne Erweiterungen von Nutzern: kein Host, keine Bündel, die Liste zeigt sie als „aus“. Die Statusleiste sagt leise „ohne Erweiterungen“, ein Hinweis kommt einmal je Start, die Gruppe „Erweiterungen“ hat die Zeile „Abgesicherter Start“ mit „Normal neu starten“. Beide Neustarts laufen über den Ablauf zum Beenden (Rückfrage bei laufenden Sessions).

## Eingriffe in Workflows (architecture/136)

Ein **Ereignis** meldet, was geschah; niemand kann es aufhalten. Ein **Eingriff** kommt vorher: Vor jedem Lauf (Start, Wiederholung einer Prüfung, Auslöser, Aufruf als Kind, Neustart, Abzweigung) und vor jeder Aufgabe (Ausführung, nicht Prüfung oder Simulation) fragt der Kern die Eingreifer und wartet auf ihre Antwort. Lesen erlaubt noch keinen Eingriff: Ein Eingreifer einer Nutzer-Erweiterung braucht die ausdrückliche Freigabe des Nutzers je Lauf ([ADR 0040](adr/0040-gefilterte-ereignissicht.md)). Ohne sie hält der Schritt an, und der Laufmonitor bietet die Freigabe an; sie gilt für diese Instanz, diese Umgebung, diesen Lauf und diese Ebene, nicht für Neustart oder Abzweigung.

- **Anmelden:** Kern-Erweiterungen erklären `intercepts: { run?: { reasons }, task?: { reasons } }` in `definePlugin` und melden im Haupt-Teil mit `context.workflows.intercept(ebene, handler)` aus `provides(context)` (gilt ab dem ersten Gebrauch, erweiterungen/19) an; Nutzer-Erweiterungen erklären dasselbe im Manifest und melden in ihrem Haupt-Teil mit `api.workflows.intercept(ebene, handler)` an (je Ebene einer, ein zweiter ersetzt den ersten). Nicht erklärte Ebenen und Gründe scheitern beim Übersetzen (Kern) oder mit `not-declared` (Nutzer). Die Anmeldung endet mit dem Bereich der Erweiterung. Der Host antwortet für eine Instanz erst, wenn ihr `activate` fertig ist; hat sie für die Ebene dann keinen Handler, erlaubt sie.
- **Schritt:** Der Handler bekommt eine Beschreibung (`RunStep` oder `TaskStep` aus `@minimap/extension-api`): Umgebung, Workflow, Fassung, Lauf, beim Lauf Ursprung (`start`, `restart`, `fork`), Auslöser und Quelle, bei der Aufgabe Kennung, Art und Eintrag, dazu `fields`, die Felder, die er ändern darf. Er bekommt eine Kopie; was er daran ändert, gilt nicht.
- **Antwort:** `{ allow: true }`, `{ allow: true, change }` oder `{ reject: grund }` mit einem erklärten Grund. Ändern darf er nur Felder aus `fields` (`src/shared/workflows/intercept.ts`): beim Start die Eingaben (`inputs`, ohne geheime) und `maxSteps`, beim Neustart nur `maxSteps`, bei der Abzweigung nichts; bei Aufgaben `prompt` (Prompt und Agent), `message` (Commit-Nachricht des Dienstes), bei den übrigen Arten nichts. Grenzen nur enger. Rechte, Akteur, Berechtigungsmodus und Pfade ändert kein Eingreifer; ändert eine Änderung das Recht oder das Ziel der Aufgabe, gilt sie als ungültig.
- **Kette:** zuerst die Kern-Erweiterungen in der Folge ihrer Liste, dann die Nutzer-Erweiterungen in der Folge des Hosts (`hostOrder`: Nutzerdaten, dann je Ordner, Abhängigkeiten zuerst). Jeder sieht die Änderungen der vorigen. Die erste Ablehnung endet die Kette: Eine Aufgabe endet mit `workflow.task-ended` `rejected`, der Lauf wartet auf eine Person; ein Lauf beginnt nicht und endet mit `workflow.run-ended` `rejected`. Beide nennen Eingreifer (`by`) und Grund (`reason`).
- **Fail-closed:** Antwortet ein Eingreifer nicht in 5 s (`INTERCEPT_MS`), wirft er, endet der Host oder ist die Antwort ungültig (unbekannter Grund, nicht erlaubtes Feld, falsche Form), hält der Schritt an: `workflow.run-waiting` mit `for: 'interceptor'`, im Laufmonitor „Prüfung ausgefallen“ mit „Erneut prüfen“ und „<Eingreifer> überspringen“. Das Überspringen steht im Journal.
- **Journal:** Jeder Prüfpunkt trägt seine Eingriffe (`interventions`): Eingreifer, Ergebnis (`allowed`, `changed`, `rejected`, `failed`, `skipped`), Grund oder Ausfall und je geändertem Feld alt und neu; geheime Werte stehen als verborgen. Ein angehaltener oder abgelehnter Lauf hat einen Prüfpunkt `intercepted` vor dem Beginn.
- **Ohne Eingreifer** läuft alles wie vorher, ohne Timer und ohne Warten. Prüfungen einzelner Aufgaben und Simulationen fragen keine Eingreifer.

## Vertrauen je Ordner (erweiterungen/11, Q7)

- **Hash:** Je Erweiterung aus `.minimap/extensions/<id>/` rechnet der Lader SHA-256 über jede Datei ihres Ordners (auch in Unterordnern, also Manifest, Bündel und deren Teile) und daraus den Hash der Erweiterung über Pfade und Datei-Hashes (`contentText` in `src/shared/extension-api/trust.ts`, Rechnen in `src/main/ipc/plugins/extension-trust.ts`). Verweise und Ordner `node_modules` zählen nicht und werden nicht geliefert (dort liegen die Abhängigkeiten zum Bauen; ausgeliefert und gestartet wird nur, was einen Hash hat). Eine Datei mit gleichem Stempel liest er nicht neu. Mehr als 2000 Dateien oder eine, die sich nicht lesen lässt: „fehlgeschlagen · lädt nicht“.
- **Gespeichert:** `userData/extension-trust.json`, je Umgebung (ihr Pfad) die vertrauten Hashes je `id`; gelesen mit Valibot, was nicht passt, fällt weg und gilt als nicht vertraut. Ein Ordner hat nie mehr Vertrauen, als dort steht; ein anderer Ordner mit denselben Erweiterungen fragt selbst.
- **Zustand:** Gleicht der Hash dem vertrauten, ist sie bereit. Sonst „nicht vertraut“: beim ersten Mal ohne Marke, danach `new` (seit dem Vertrauen hinzugekommen) oder `changed` (anderer Inhalt), in der Frage „neu“ bzw. „geändert“.
- **Frage:** Das Fenster fragt beim Öffnen des Ordners (`ExtensionTrustQuestion.vue`, Store `extension-trust`), nach „Nicht starten“ nicht wieder von selbst für denselben Inhalt; „Vertrauen…“ in der Liste fragt jederzeit. Der Dialog nennt je Erweiterung Name, Kennung, Version, Marke und Teile; braucht eine Node, sagt eine Zeile das Risiko. Fokus auf „Nicht starten“, Esc und ✕ sind Nein.
- **Vertrauen:** `user-extensions.trust` mit den Hashes, die die Frage zeigte (nur Fenster dürfen rufen); was sich seitdem änderte, fragt erneut. `user-extensions.revoke-trust` nimmt es für den Ordner des Fensters zurück (nächster Punkt).
- **Zurücknehmen (erweiterungen/96):** Ein geladenes ES-Modul lässt sich nicht entladen; `deactivate` und `own` beenden nur, was die Erweiterung angemeldet hat. Darum lädt Minimap das Fenster neu. Vorher fragt es nach Ungespeichertem (Dateien, Canvas, Zeichnungen); „Abbrechen“ lässt das Vertrauen und alles andere, wie es war. Dann speichert Minimap den Entzug, das Protokoll liefert die Dateien nicht mehr, der Haupt-Teil endet mit dem Abgleich des Erweiterungs-Hosts, und jedes Fenster des Ordners lädt neu; Fenster anderer Umgebungen bleiben. Lässt sich der Entzug nicht speichern, sagt es ein Hinweis, nichts lädt neu, und die Erweiterungen bleiben vertraut. Ein eigenes `beforeunload` hält weder das Neuladen noch das Schließen auf, und bis die alte Seite weg ist, nimmt Minimap für den Ordner kein Vertrauen an. Shells laufen weiter, `claude attach` hängt sich neu an. Das neu geladene Fenster stellt die Vertrauensfrage nicht gleich wieder (E297); „Vertrauen…“ in der Liste fragt, ebenso das nächste Öffnen des Ordners. Eine Erweiterung im Entwicklungsordner braucht kein Vertrauen (unten, Ausnahme im Entwicklermodus) und lädt danach beim nächsten Gebrauch wieder.
- **Abschalten (erweiterungen/96):** Der Schalter lädt nichts neu. Der Haupt-Teil endet; im Fenster-Teil endet, was mit `own` angemeldet ist, und `deactivate` läuft. Übriger Code des geladenen Bündels läuft weiter, mit allen Rechten des Fensters: Dann steht in der Liste „Geladener Code läuft noch, bis das Fenster neu lädt.“ mit „Fenster neu laden“ (fragt ebenso nach Ungespeichertem). Dieselbe Zeile steht bei jeder, die nicht läuft und deren Bündel dieses Fenster bekommen hat, etwa nach einem Fehlschlag, auch wenn das Bündel erst beim Laden warf (erweiterungen/97). Kam das Bündel nie an, fehlt sie.
- **Grenze:** Ändert sich der Inhalt einer vertrauten Erweiterung, läuft ihr alter Code bis zum Neuladen weiter; Minimap lädt dafür nicht von selbst neu. Schaltet man eine aus und ohne Neuladen wieder ein, läuft der alte Code neben dem neuen.

## Vertrauen für die Nutzerdaten (erweiterungen/97, E227, E269)

Eine Erweiterung aus `userData/extensions/` startet wie eine aus dem Ordner erst, wenn der Nutzer ihr vertraut hat, auch wenn ihr Manifest weder `services` noch `calls` nennt. Hash, Zustände, Dialog und Grenze sind dieselben wie oben; nur das ist anders:

- **Geltung:** im ganzen Profil, je Kennung und Hash, in jeder Umgebung und ohne Fenster (`minimap serve`, Autopilot): Dort läuft eine vertraute, eine andere nicht. Gespeichert in derselben Datei unter `user-data`, getrennt von den Ordnern: Vertrauen für einen Ordner macht nichts aus den Nutzerdaten bereit und umgekehrt.
- **Ohne Vertrauen** liefert Minimap keine Datei von ihr aus und startet keinen Haupt-Teil; Befehle, Menü, Seiten, Inhaltsarten, Fähigkeiten und Eingreifer meldet sie nicht an.
- **Frage:** beim Öffnen eines Ordners, vor der für den Ordner, mit eigenem Titel und dem Satz, dass das Vertrauen in jedem Ordner gilt. Je Inhalt fragt in einem Lauf der App nur ein Fenster (`user-extensions.claim-user-question`); nach „Nicht starten“ fragt erst der nächste Start wieder, „Vertrauen…“ unter „Für alle Ordner“ jederzeit. Die Startseite fragt nicht.
- **Vertrauen:** `user-extensions.trust-user` mit den Hashes der Frage. Andere Fenster erfahren es (`user-extensions.user-trusted`) und lesen ihre Liste neu.
- **Zurücknehmen:** `user-extensions.revoke-user-trust` lädt **jedes** Fenster neu, auch die Startseite, denn ihr Code kann in jedem laufen. Vorher fragt jedes nach Ungespeichertem; bricht eins ab, bleibt alles, wie es war. Bis die letzte alte Seite weg ist, nimmt Minimap für die Nutzerdaten kein Vertrauen an. Danach fragt bis zum nächsten Start kein Fenster von selbst (E297).
- **Entwicklungsordner:** bleibt ausgenommen, solange `extension-development` an ist (E213). Geht sie aus, läuft die Erweiterung sofort nicht mehr, außer ihr Inhalt ist vertraut.
- **Ausnahme im Entwicklermodus (erweiterungen/13, Q36):** Liegt der Ordner der Erweiterung im Entwicklungsordner und ist der Entwicklermodus an, ist sie ohne Frage bereit (Marke `development` in der Liste), denn nach jedem Bau ändert sich ihr Hash. Gelesen und ausgeliefert wird wie sonst; siehe unten „Entwicklermodus“.
- **Adressen:** Eine vertraute Erweiterung aus einem Ordner lädt unter `minimap-extension://<id>.<scope>/<datei>`; `scope` vergibt der Lader je Umgebung, damit zwei Fenster mit verschiedenen Ordnern dieselbe `id` haben können. Das Protokoll liefert eine Datei nur, wenn ihre Bytes noch den Hash der letzten Lesung haben.

## Ablagen (Q18)

| Was | Wo | Schreibt |
|---|---|---|
| Einstellungen `scope: 'app'` | `userData/extension-data/<id>/settings.json`; mit Rechten und Geheimnisse darin unter `$owned` | Kern |
| Einstellungen `scope: 'folder'` | `.minimap/extension-settings/<id>.json` im Ordner | Kern |
| Einstellungen `scope: 'folder'` mit `local: true` | `userData/folder-settings.json` je Ordner als `<id>.<name>`; mit Rechten und Geheimnisse als `owned/<id>.<name>` | Kern |
| Dasselbe für eine Erweiterung aus einem Projekt, dazu ihre Rechte und Geheimnisse mit `scope: 'app'` | `userData/folder-settings.json` je Ordner mit `project/` vor `<id>`, also `project/<id>.<name>` und `owned/project/<id>.<name>` | Kern |
| Wert eines Geheimnisses | Schlüsselbund des Systems; in den Dateien oben steht nur der Verweis | Kern |
| Daten (`loadData`/`saveData`) | `userData/extension-data/<id>/data.json` | Kern |

In den Nutzerdaten stehen die Werte unter einem eigenen Schlüssel: `{ "version": 1, "settings": { … } }` bzw. `{ "version": 1, "data": { … } }`. `version` ist die Fassung der Datei, die der Adapter der App-Daten setzt; so darf eine Erweiterung auch selbst einen Schlüssel `version` haben. Die ältere Form mit den Werten oben in der Datei liest der Kern weiter und schreibt sie beim nächsten Speichern in die neue. Eine Datei einer neueren Fassung (von einer neueren App) bleibt unverändert, und `set`/`saveData` melden `failed`.

## Über den Vertrag

Die Fläche entsteht aus den Einträgen `extension-api.*` (`src/shared/contract/extension-api.ts`), freigeschaltet für `window` und `extension-host` (ADR 0024); dazu `events.subscribe`, `events.ack` und `events.since` und für eigene Ereignisse `extension-events.publish` (Route `src/main/ipc/routes/extension-events.ts`, Katalog `src/main/ipc/plugins/extension-events.ts`). Die Routen stehen in `src/main/ipc/routes/extension-api.ts` und prüfen die Gurte noch einmal. `createExtensionApi(client, { id, settings }, repeat)` (`src/shared/extension-api/client.ts`) baut die Fläche aus `createApi(transport)`; im Fenster aus `window.minimap`, im Erweiterungs-Host aus der Verbindung von `connectToCore`. Den Takt für `files.poll` gibt der Aufrufer wie die Verbindung (`Repeat`): im Fenster `ownInterval` (`src/renderer/src/composables/use-dom-event.ts`, über `useInterval`), im Erweiterungs-Host `setInterval`.

Die Kennung `extension` in den Anfragen nennt die Erweiterung selbst. Sie ordnet Daten und Protokoll zu und ist keine Berechtigung. Für Einstellungen sucht der Kern dazu die laufende Instanz (`extensionInstances` in `src/main/ipc/routes/extension-api-settings.ts`): im Fenster die seines Ordners, aus dem Erweiterungs-Host den Haupt-Teil, dessen Kennung `instance` nennt. Haupt-Teile teilen sich einen Prozess und eine Verbindung; voreinander schützt sie das nicht.

## Typenpaket und Vorlage

`packages/extension-api/` enthält `index.d.ts` (gibt die Typen des Hosts aus `src/shared/extension-api/api.ts` weiter, eine Quelle), `index.js` (`defineExtension`), `types/` (nur die Deklarationen mit den Typen der API v1, die `index.d.ts` aus `src/shared/` erreicht, erzeugt von `scripts/lib/extension-api-types.mjs`; die Erlaubnisliste in `tests/lint/typenpaket.test.ts` wächst nur mit einem Eintrag in `breaking-changes.md`) und `template/`: `extension.json`, `src/renderer.ts`, `src/main.ts`, `vite.config.ts` und `package.json` mit `npm run build`. Die Vorlage baut mit Vite `dist/renderer.js` und `dist/main.js` als ESM; `vue`, `pinia` und `@minimap/extension-api` bleiben Importe, der Host stellt sie bereit (Q14). Der Test `tests/unit/packages/extension-api.test.ts` baut die Vorlage, führt die Bündel mit `lazyExtension` aus und prüft, dass der Host die Typen des Pakets erfüllt.

Das Paket ist nicht auf npm. Das Gerüst (`scaffold_extension`) legt es darum als Kopie unter `vendor/extension-api/` in den Ordner der Erweiterung: `package.json` mit `valibot` als einziger (Peer-)Abhängigkeit, die npm mitinstalliert, `index.js`, `index.d.ts` mit Verweisen auf `./types/shared/…` statt auf `src/shared/` und `types/` (`src/main/adapters/extension-tools/vendor.ts`). Die `package.json` der Vorlage nennt es mit `file:./vendor/extension-api`; `npm install` geht so ohne Registry, und `npm run typecheck` braucht kein Repository von Minimap (`tests/unit/main/adapters/extension-tools/vendor.test.ts`). Ändert sich ein Typ der API, scheitert `tests/lint/typenpaket.test.ts`, bis `types/` neu geschrieben ist: `MINIMAP_API_TYPES=write npx vitest run --project lint tests/lint/typenpaket.test.ts`.

Eine Erweiterung von Hand bauen: Vorlage in einen eigenen Ordner kopieren, die Kopie des Pakets nach `vendor/extension-api/` legen (oder die Abhängigkeit auf `file:` zu `packages/extension-api/` zeigen lassen), `id`, `name` und Texte in `extension.json` setzen, `npm install`, `npm run build`. Den Ordner nach `userData/extensions/<id>/` (für alle Ordner) oder `.minimap/extensions/<id>/` (je Ordner) legen, beide hinter der Vertrauensfrage; die Liste der Erweiterungen zeigt ihn beim nächsten Öffnen der Einstellungen. Die Vorlage bringt einen Befehl, eine Seite und eine Einstellung mit; `vue` steht mit der Version des Hosts in ihren Entwicklungsabhängigkeiten. Der Test baut sie und lädt sie als Nutzer-Erweiterung aus den Nutzerdaten.

## Erweiterungen eines Projekts abfragen

Ab Agenten-API 1.25 zeigt `minimap plugins list --json` die Erweiterungen des eigenen Projekts. Am MCP-Server `minimap` rufst du dafür `call-operation` mit `{"operation":"plugins.list","input":{}}` auf. Beide Wege brauchen die laufende App oder `minimap serve` und mindestens die Stufe „Sehen“. Das Tor übernimmt den Projektordner des Aufrufers. Die Eingabe der Operation bleibt leer.

Ein Eintrag in `result.plugins` enthält die Kennung `id`, den Geltungsbereich `scope` (`core`, `profile` oder `project`) und den Stand `lifecycle` (`registered`, `ready` oder `active`). Wenn `reason` gesetzt ist, hat dieser Grund Vorrang. So kennzeichnet etwa `untrusted` eine Erweiterung, der das Vertrauen fehlt. Die Abfrage startet keine Erweiterung und liefert weder Ordnerpfade noch interne Instanzkennungen.

## Werkzeuge für Agenten über MCP (erweiterungen/17, Q35, Q36)

Ein Agent, der eine Erweiterung baut, bekommt den Werkzeugsatz „extensions“ als eigenen MCP-Server über stdio, wie den Server „studio“. Nur eine Session, die mit `extension: { id, place }` startet (Vorlage „Neue Erweiterung“ oder Freigabe des Nutzers für diese Session, erweiterungen/13), bekommt ihn, und nur, solange die Kern-Erweiterung „Erweiterungs-Entwicklung“ an ist: Sie gibt ihn als Anbieter der Fähigkeit `session-tools` (erweiterungen/32; Haupt, viele Anbieter, vorerst nur Kern), die der Kern bei jedem ersten Start fragt, ohne einen Werkzeugsatz beim Namen zu kennen. Er kommt beim ersten Start über `--mcp-config <datei> --strict-mcp-config --allowedTools mcp__extensions__…`. Andere Sessions bekommen keinen MCP-Schalter. Keine Hooks, keine Änderung an der Konfiguration von Claude Code (`settings.json`, `.claude/`). Einzige Ausnahme nach [ADR 0028](adr/0028-eigene-eintraege-in-projektdateien-von-agenten.md): Minimap schreibt seine eigenen Einträge (`minimap-extensions`, `minimap-inbox`) in Projektdateien von Agenten wie `.mcp.json`, nur auf Klick in den Einstellungen, mit Diff vorher und wieder entfernbar (mcp-server/08). Das ist ein Weg des Kerns, keiner der Erweiterungs-API: Für Erweiterungen und für diese Werkzeuge bleibt die Sperrliste (erweiterungen Q6, kein Schreiben in `.mcp.json`, `.claude/`, `CLAUDE.md`) unverändert.

| Werkzeug | Ohne App | Liefert |
|---|---|---|
| `scaffold_extension` (`name` optional) | ja | `{ id, files }` aus `packages/extension-api/template`, Kennung und Name gesetzt, dazu das Typenpaket unter `vendor/extension-api/`; schon da: `exists` |
| `validate_manifest` | ja | `{ valid, id, version, renderer, main, events }`; sonst `missing`, `not-json` oder `invalid-manifest` mit `issues` als Punktpfade (`events.gezaehlt.title`) |
| `build_extension` | ja | `vite build` aus `node_modules` des Ordners mit `node` aus `PATH`: `{ built, output }`; ohne `npm install` `dependencies-missing`, ohne Node `node-missing`, sonst `build-failed` mit `output` oder `no-bundle` |
| `reload_extension` | nein | liest die Liste neu, gleicht den Erweiterungs-Host ab (`refresh`), meldet `extension.reloaded` (architecture/135) und liefert den Status; mit neuem Code oder nach einem Fehlschlag startet der neue Host die Erweiterung gleich (Q25); ohne neuen Code und ohne Fehlschlag bleibt der Host: Lief sie, läuft sie weiter, sonst startet sie beim ersten Gebrauch |
| `extension_status` | nein | `{ id, place, state }` wie in der Liste der App, mit Grund der Aufsicht (`crashed`, `load-failed`); unbekannt `not-found` |
| `describe_api` | ja | die Fläche `ExtensionApi`, wie eine Erweiterung sie nutzt: je Bereich (`files`, `sessions`, `tickets`, `commands`, `settings`, `data`, `logger`, `environment`, `events`, `ext`) ein Satz und je Methode Signatur mit Ergebnis und alle Gründe; keine Kanäle des Hosts |
| `list_events` | ja | Ereignisse des Kerns, die eigenen aus dem Manifest und, wenn die App läuft, die der laufenden Erweiterungen; `app` sagt, ob sie lief. Je Ereignis `{ extension, name, description, payload, example }`: wem es gehört (`core`, die `id` einer Kern-Erweiterung oder der eigenen), Satz, Nutzlast als JSON Schema und eine Nutzlast als Beispiel (architecture/126) |
| `events_since` (`cursor`, `names`, `where`, `limit`, alle optional) | nein | liest nur zum Lesen aus dem Journal der Ereignisse nach (architecture/126): `{ events, more, cursor }`, höchstens `limit` (ab Werk und höchstens `JOURNAL_PAGE`, 500) nach dem Ereignis `cursor`, ohne Cursor ab dem ältesten, das das Journal hält; weiter mit dem gelieferten `cursor`, solange `more`. Abgelaufen oder unbekannt: `expired` |

- **Nachlesen mit `events_since`:** `names` sind Namen des Katalogs oder `ext.<id>.*`, `where` derselbe Filter wie bei `events.on` (je Feld der Nutzlast ein Wort oder `{ prefix }`, [ereignisse.md](ereignisse.md#katalog)). Ein Filter, der zu einem genannten Namen nicht passt, ist `invalid-input`. Gezählt wird nur, was passt. Was eine abgeschaltete oder fehlgeschlagene Erweiterung meldete, kommt nicht heraus (der Katalog zur Laufzeit wie bei `events.since`, `src/main/ipc/routes/all.ts`); die Nutzlast trägt nur Kennungen und Wörter, keine Inhalte und keine Geheimnisse (Q31). Das Werkzeug startet nichts und schreibt nichts. Es gilt wie die übrigen nur für Sessions, denen der Nutzer den Server gibt (Q35): über stdio mit dem Grant der Session, am MCP-Endpunkt für die eine Erweiterung im Entwicklungsordner. Eine Session, die vorher begann, behält beim Fortsetzen ihre gespeicherten `--allowedTools` und sieht `events_since` erst in einer neuen Session. Ablauf und Code: `src/shared/extension-tools/events-since.ts`, Regeln der Antworten `src/main/ipc/plugins/extension-tool-answers.ts` (`since`).
- **Ergebnisse:** ein Wert als JSON, sonst ein Ergebnis mit `isError` und dem Text `refused: <grund>`, bei manchen Gründen mit Daten in der zweiten Zeile. Die Gründe stehen in `EXTENSION_TOOL_REASONS` (`src/shared/extension-tools/tools.ts`). `list_events` entsteht aus der Laufzeitbeschreibung des Vertrags (`src/shared/contract/manifest.ts`, `src/shared/extension-tools/catalog.ts`), nicht von Hand. `describe_api` liest die Tabelle `API_SURFACE` (`src/shared/extension-tools/api-surface.ts`): Ihre Typen verlangen jeden Bereich und jede Methode von `ExtensionApi` und genau die Gründe ihres Ergebnisses; nur Sätze und Signaturen sind Text.
- **Grenzen (Q36):** Kein Werkzeug nimmt einen Pfad. Den Ordner der einen Erweiterung (`.minimap/extensions/<id>/` oder `userData/extensions/<id>/`) setzt die App in die Umgebung des Servers. Geschrieben wird nur darin, geprüft nach dem Auflösen von Links (`src/main/adapters/extension-tools/folder.ts`): `..` hinaus und Links nach draußen sind `outside`, `.claude/`, `.mcp.json` und `CLAUDE.md` sind `blocked`. Der Build läuft mit der `vite.config.ts` im Ordner, nicht im Repository von Minimap. Die Werkzeuge starten keine Session, schreiben in kein Terminal und setzen nie Vertrauen: Nach einem Bau ändert sich der Hash, und das Fenster fragt neu (Q7). Ausnahme ist allein die Erweiterung, deren Ordner der Nutzer im Fenster als Entwicklungsordner wählt, im Entwicklermodus; die Werkzeuge erreichen weder Modus noch Ordner.
- **Gateway:** `reload_extension` und `extension_status` fragen den Kern über eine Pipe und wirken nur, wenn der Entwicklermodus an ist und der Ordner der Erweiterung der Entwicklungsordner ist, genau dieser (sonst `not-development-folder`; erweiterungen/13). Pipe, Token und Grants gehören der Erweiterungs-Entwicklung (`src/main/ipc/plugins/extension-development/tools-gateway.ts`), die Regeln der Antworten dem Kern (`src/main/ipc/plugins/extension-tool-answers.ts`). Ist sie aus, während die App läuft: `switched-off` (in der Datei des Grants steht dann `{ "off": true }`). Ohne laufende App: `app-not-running`. `events_since` fragt über dieselbe Pipe, mit jedem gültigen Grant und ohne Entwicklungsordner, wie die laufenden Erweiterungen in `list_events`. Zwei Dateien unter `userData/extension-tools/`: die für `--mcp-config` und die des Grants mit Pipe und Token dieses Laufs (0600). Die Grants stehen in `userData/extension-tools.json`; öffnet ein Fenster ihren Ordner, bekommen sie die Pipe und ein neues Token dieses Laufs.
- **Über den MCP-Endpunkt (mcp-server/04, Q1, Q6, Q18):** Läuft der lokale HTTP-Endpunkt und ist der Schalter des Servers an (`mcpServerExtensions`, ab Werk an), steht derselbe Werkzeugsatz unter `http://127.0.0.1:<port>/mcp/extensions` für Clients von außen, mit `Authorization: Bearer <token>` und `X-Minimap-Folder: <ordner>`. Beide Wege teilen eine Beschreibung der Werkzeuge mit denselben Schemas und Gründen (`src/main/adapters/extension-tools/toolset.ts`); der Server am Endpunkt ist `src/main/adapters/extension-tools/http-server.ts`, eingehängt von `src/main/app/extension-tools-http.ts`. Fehlt die Kopfzeile, antwortet jedes Werkzeug `folder-missing`; kommt sie als nicht erweiterte Variable an (`${PWD}` wörtlich, etwa unter Windows ohne `PWD`), `folder-unexpanded`; ist der Ordner nach dem Auflösen von `..` und Links (Groß- und Kleinschreibung nach den Regeln des Systems) keine offene Umgebung, `folder-not-open` (`src/main/adapters/mcp-http/open-folder.ts`). Einen Grant gibt es über HTTP nicht: Die eine Erweiterung ist die, deren Ordner der Nutzer im Entwicklermodus als Entwicklungsordner gewählt hat, und nur, wenn er `<umgebung>/.minimap/extensions/<id>/` dieser Umgebung oder `userData/extensions/<id>/` ist (`ExtensionToolAnswers.atEndpoint`); sonst `not-development-folder`. Ihr Ordner geht durch dieselben Gurte wie über stdio (`folder.ts`). Status, Neuladen und die laufenden Erweiterungen fragt der Server im Prozess der App direkt, ohne Pipe. Ist der Schalter aus, antwortet der Pfad `server-disabled` (404), und offene Verbindungen dieses Servers enden. Sessions, die Minimap startet, bekommen den Werkzeugsatz weiter nur über stdio per `--mcp-config` (Q6), mit `app-not-running`, wenn die App nicht läuft.
- **Prozess und Paket (Spec-Review P1-9):** Der MCP-Prozess ist das Programm der App selbst mit dem Startschalter `--minimap-mcp-server=extensions` (beim Server „studio“ `=studio`; `src/shared/mcp/server-switch.ts`), beim Entwickeln mit dem Hauptbündel vorne. Der Einstieg `src/main/index.ts` erkennt ihn vor allem anderen und betreibt nur den stdio-Server (`src/main/app/mcp-server-mode.ts`): kein Fenster, kein Tray, keine Sperre der einzigen Instanz, kein Symbol im Dock, Ende mit dem Ende der Eingabe. Chromium bekommt ein eigenes Profil (`--user-data-dir=userData/extension-tools/server`), damit es nicht in die Nutzerdaten der laufenden App schreibt, unter Linux `--ozone-platform=headless`. So läuft der Werkzeugsatz auch im ausgelieferten Paket, ohne die Fuse `runAsNode` einzuschalten: Der Schalter startet nur den festen Code der App, kein Skript. Vorlage und Typenpaket liegen dafür im Paket (`packages/extension-api/**` in `electron-builder.yml`, gelesen im asar-Archiv). `build_extension` nimmt nie das Programm der App als Node: Der Bau führt Code aus dem Ordner der Erweiterung aus (`vite.config.ts`, Pakete aus `node_modules`), und mit dem Programm der App wäre das genau der allgemeine Node, den die Fuse verbietet. Er startet `node` aus `PATH`, das der Nutzer für `npm install` ohnehin braucht; fehlt es, `node-missing`. Belegt: `tests/unit/main/app/mcp-server-mode.platform.test.ts` baut das Hauptbündel und spricht es ohne `ELECTRON_RUN_AS_NODE` über stdio an; das Paket selbst (Fuses, asar, Windows-Konsole) zeigt erst `npm run check:full`.

## Entwicklermodus und Vorlage „Neue Erweiterung“ (erweiterungen/13, Q25, Q36)

Seit erweiterungen/32 die Kern-Erweiterung `extension-development` („Erweiterungs-Entwicklung“), standardmäßig aus: Man schaltet sie in Einstellungen › Erweiterungen ein, dann ist der Entwicklermodus an; einen eigenen Schalter gibt es nicht mehr. Ihr Abschnitt steht unter ihrer Zeile (Behälter `settingsSections`), der Befehl „Neue Erweiterung…“ (Suche) klappt ihn auf. Gespeichert in `userData/extension-development.json` (`src/main/ipc/plugins/extension-development/`), über den Vertrag `extension-development.*` nur für Fenster. Die Ausnahme von der Vertrauensfrage fragt der Lader über die Fähigkeit `trust-exemption` (nur Kern, nie im Manifest); schaltet man die Erweiterung aus, gilt die Frage sofort wieder, ohne Neustart, und die Werkzeuge antworten auf `reload` und `status` mit `switched-off`.

- **Entwicklungsordner:** kommt nur aus dem Ordnerdialog des Systems (`extension-development.choose-folder`); kein Pfad geht über den Vertrag. Er ist genau der Ordner **einer** Erweiterung: `<ordner>/.minimap/extensions/<id>/` oder `userData/extensions/<id>/`, mit `extension.json` darin. Jeder andere Ordner ist `not-extension-folder` (leiser Hinweis), auch einer mit vielen Repos wie `~/code` oder `.minimap/extensions/` mit mehreren Erweiterungen: Fremde Klone darunter laden nie ohne Vertrauensfrage. Ein früher gespeicherter weiterer Ordner gilt nicht mehr. Er gilt nur, solange die Erweiterungs-Entwicklung läuft.
- **Ausnahme von der Vertrauensfrage:** Die Erweiterung, deren Ordner (`<umgebung>/.minimap/extensions/<id>/` oder `userData/extensions/<id>/`) der Entwicklungsordner ist (Gleichheit, nicht „liegt darin“), trägt in der Liste die Marke `development` und ist ohne Frage bereit. Sonst gilt alles wie bisher: Das Protokoll liefert nur Bytes mit dem Hash der letzten Lesung, der Haupt-Teil kommt mit diesen Bytes in den Host, ohne Modus fragt der Ordner wie jeder andere. Die Werkzeuge, der Erweiterungs-Host und Erweiterungen im Host erreichen weder Modus noch Ordner. Ein Renderer-Teil im Fenster erreicht `window.minimap` ganz (siehe oben, kein Sicherheitsrand); er kann den Modus schalten, aber keinen Ordner setzen.
- **Neu laden:** „Neu laden“ steht nur an Erweiterungen mit der Marke `development` (Abnahme 06). Es liest die Liste neu; der Kern gleicht dabei den Host ab (`refresh`: neuer Code, neuer Host). Das Renderer-Bündel endet und lädt beim nächsten Gebrauch unter neuer Adresse (`?reload=<n>`), sonst gäbe das Fenster das alte Modul zurück. Offene Seiten der Erweiterung behalten ihre Komponente bis zum nächsten Öffnen. Nach `reload_extension` eines Agenten meldet der Kern `extension.reloaded` (architecture/135), und jedes Fenster tut dasselbe.
- **Ladefehler als Wort:** wie in der Liste immer, „fehlgeschlagen · Grund“ (`load-failed`, `invalid-manifest`, `crashed` …); `extension_status` liefert dieselben Wörter.
- **Vorlage „Neue Erweiterung…“:** im Fenster eines Ordners, sobald der Entwicklermodus an ist (`here` in `extension-development.state`: Das Fenster zeigt einen Ordner), auch ohne gewählten Entwicklungsordner, mit einer Kennung (Kleinbuchstaben, Ziffern, Bindestriche). Sie öffnet „Neue Session“ mit Name, erster Nachricht aus dem Katalog der Erweiterung (`extensionDevelopment.section.prompt`) und `extension: { id, place: 'folder' }`; so bekommt nur diese Session den Werkzeugsatz „extensions“ für genau `.minimap/extensions/<id>/`. Die erste Nachricht nennt die API-Doku als Werkzeuge (`describe_api`, `list_events`) und den Weg: Gerüst, dann bittet der Agent den Nutzer, `.minimap/extensions/<id>/` als Entwicklungsordner zu wählen, `npm install`, prüfen, bauen, neu laden, Status. Bis der Nutzer wählt, fragt die neue Erweiterung wie jede andere (Q7), und `reload_extension` ist `not-development-folder`. Den Ordner setzt nur der Nutzer im Ordnerdialog, nie die Session oder ein Werkzeug; so bleibt die Ausnahme eine ausdrückliche Wahl (Q36). Keine Hooks, nichts an der Konfiguration von Claude Code.
