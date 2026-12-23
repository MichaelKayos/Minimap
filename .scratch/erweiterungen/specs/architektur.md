# Architektur der Erweiterungen

Technischer Plan zu den Entscheidungen der [Spezifikation](../spec.md). Der Spike ([02](../issues/02-spike-registries-aus-einer-liste.md), [Ergebnis](../research/spike-02.md)) hat den Plan bestätigt; Abweichungen stehen in den Abschnitten 2 und 3 (Stand 17. Dezember 2026). Dateien bleiben in ihren heutigen Ordnern; eine Erweiterung fügt kleine Registrierungsdateien hinzu, die auf sie zeigen.

## 1. Schichten

```mermaid
graph TD
  subgraph Renderer["Renderer (abgeschottet, ohne Node)"]
    RH["Erweiterungs-Host (Renderer): Seiten, Felder, Reiter, Befehle, Status, Einstellungen"]
    RC["Renderer-Teile der Erweiterungen (Vue, gemeinsames vue/pinia/API)"]
  end
  subgraph Main["Hauptprozess"]
    MH["Erweiterungs-Host (Haupt): Liste, Manifest, Vertrauen, Lebenszyklus, Router"]
    KC["Haupt-Teile der Kern-Erweiterungen"]
    P["Ports: Dateien, Sessions, Tickets, Einstellungen, Daten, Logger"]
  end
  subgraph EH["Erweiterungs-Host-Prozess (utilityProcess)"]
    UC["Haupt-Teile der Nutzer-Erweiterungen (Node)"]
  end
  RC --> RH
  RH -- "typisierter Vertrag ext.<id>.*" --> MH
  MH --> KC
  MH -- MessagePort --> UC
  KC --> P
  UC -- "API v1 über MessagePort" --> MH
```

- Kern-Erweiterungen sind eingebaut und stehen in einer statischen Liste (`as const`); Nutzer-Erweiterungen kommen zur Laufzeit dazu. Beide erfüllen dieselbe API (Q1, Q8).
- Der Haupt-Teil einer Kern-Erweiterung läuft im Hauptprozess, der einer Nutzer-Erweiterung im Erweiterungs-Host-Prozess (Q12); Fähigkeiten, die er anbietet, ruft der Kern auf demselben Weg wie `ext.<id>.*` (erweiterungen/35).

## 2. Die Einheit einer Erweiterung

```ts
// src/shared/plugins/inbox.ts: läuft in Haupt und Renderer, ohne Node und Vue
export const inbox = definePlugin({
  id: 'inbox',
  contract: inboxContract,                       // Valibot-Einträge, Bereich ext.inbox.* (Q20)
  settings: { autopilot: v.optional(v.boolean(), false) },   // gespeichert als 'inbox.autopilot'
  commands: [{ id: 'inbox.open', title: 'inbox.open', keys: 'Mod+Shift+I' }],
  messages: { de: inboxDe, en: inboxEn },        // beide Sprachen Pflicht für Kern (Q19)
  uses: [],  // genutzte Erweiterungen (Q22); was sie bietet, baut der Haupt-Teil (provides), den Dienst nennt die id
  contributes: { pages: ['inbox'], sidebarTabs: [], paneKinds: [], statusItems: ['inbox.delivery'] }
})

// src/main/ipc/plugins/inbox.ts: Haupt-Teil (Spike 02: nicht unter src/main/plugins/)
// Form seit erweiterungen/19: Kontextobjekt { api, own, closes, used, core }, gestartet beim ersten Gebrauch.
export const inboxMain = defineMainPlugin(inbox, {
  provides: ({ api, own, core }: CoreContext<InboxCore>) => own(createAppInbox(core)),  // api: dieselbe Fläche wie für Nutzer (Q21); core: intern (Ausnahme von Q8)
  routes: (router, { core }, { provided }) => ({ inbox: routeInbox(router, provided, core.registry) }),
  contributes: { running: ({ provided }) => provided.runningCount() }   // Satz von Funktionen, Schlüssel ohne Code (Q17)
})

// src/renderer/src/plugins/inbox.ts: Renderer-Teil
export const inboxRenderer = defineRendererPlugin(inbox, {
  pages: [{ kind: 'inbox', load: () => import('../components/inbox/InboxView.vue') }],
  commandHandlers: { 'inbox.open': ({ navigate }) => navigate([{ type: 'page', kind: 'inbox' }]) }
})

export const corePlugins = [systemMonitor, inbox, canvas, worktrees /* … */] as const
// erweiterungen/19: mainPlugins und rendererPlugins sind Sätze nach `id` (`satisfies MainPartsById<…>` bzw.
// `RendererPartsById<…>`); die Folge gibt corePlugins (`inPluginOrder`).
```

Abweichungen nach [Spike 02](../research/spike-02.md): `routes(router, parts)` liefert je Bereich ein `Disposable` statt `start(api, scope) → { handlers }` (die vorhandenen `route…`-Funktionen bleiben; die Form mit Handler-Objekt kommt mit API v1); Kern-Erweiterungen behalten ihre Bereiche, Kanäle, Befehls-IDs und Einstellungsschlüssel (`ext.<id>.*` und `<id>.<key>` nur für Nutzer-Erweiterungen); Befehlstitel lesen den eigenen Katalog; Seiten tragen `filter`, `hidden` und `component` oder `load`; ein Befehl nennt seinen Platz in Menü und Übersicht mit `before`; neue fallow-Zone `renderer-plugins`. Erste Kern-Erweiterung ist der Systemmonitor (04), die Inbox folgt in 08.

Eine Nutzer-Erweiterung ist dasselbe als Paket: `extension.json` trägt die Daten von `definePlugin` (ohne `provides`; Q22 meint Dienst im Haupt-Teil und Nutzung in `uses`); `manifestToPlugin` macht daraus dasselbe `Plugin` mit `origin: 'user'`, das mit dem Kern in einem Register steht (erweiterungen/25), die Einstiege `renderer` und `main` zeigen auf fertige ESM-Bündel (Q15).

## 3. Was der Host aus der Liste ableitet

| Heute geschlossen | Abgeleitet | Prüfung, die bleibt |
|---|---|---|
| `contract` in `src/shared/contract/index.ts` | Kernbereiche plus `ext.<id>` je Erweiterung | `ContractApi`, Fake-API, Komponenten-Lint (`reads`) |
| `routeAll` in `src/main/ipc/routes/all.ts` | `router.area` je Kern-Erweiterung; MessagePort je Nutzer-Erweiterung | `AreaHandlers` vollständig je Bereich |
| Seiten in `pages.ts` und `MainPages.vue` | Vereinigung von `contributes.pages`, lazy | `PageKind` als Union |
| `SIDEBAR_TABS` | Vereinigung von `contributes.sidebarTabs` | Literal-Union |
| `SETTINGS` | Schlüssel `<id>.<key>`, Disjunktheit per Typ | Valibot je Schlüssel, Rückfall auf Vorgaben |
| Schalter der Liste (`disabledPlugins` bis erweiterungen/37) | `pluginSwitches` (`'on'`/`'off'` je `id`, Kern wie Nutzer) über der Vorgabe aus den Daten (`defaultSwitch`, nur Kern, ohne Angabe an); gelesen nur über `switchedOff` | Valibot, ein altes `disabledPlugins` wird beim Lesen `'off'` (`legacySwitches`) |
| Befehle in `commands.ts` | zusammengeführt, IDs `<id>.<befehl>` | stabile IDs (`docs/breaking-changes.md`), CLI-tauglich (Q24) |
| Katalog `Messages` | Kernkatalog plus Teile je Erweiterung | Lint `feste-texte`; de/en per Typ |
| Verdrahtung in `compose.ts` | `uses`/`provides`, Start in Abhängigkeitsfolge; Fähigkeiten (`createCapabilities`, erweiterungen/26); Gespräche der Prüfung über die Fähigkeit `review-threads` (27), kein Import des Workflows aus der Inbox | fallow-Zone je Erweiterung, keine Zyklen; fallow ohne `workflow → agent-inbox`, Lint `workflow-ohne-inbox` |
| Einzel-Haken (`agentDelivery`, `agentProfiles`, `worktreeView`) | Fähigkeiten des Kerns (`src/shared/capabilities/`), Anbieter nach Regel (`chooseProviders`), erweiterungen/26 | Katalog-Test, Typtest der Ergebnisse |
| Ribbon, Seitenleisten-Listen, Statusleiste, Suchquellen, Tray, `uiCommands`, Follower, Beispieldaten (Ticket 05; die Inbox braucht sie) | Beiträge der Erweiterung, aus der Liste gelesen | Typprüfung wie oben; Probe: Eintrag entfernen ohne fremde Datei (`npm run probe:remove`, CI je Erweiterung, erweiterungen/22) |

Stand erweiterungen/31: Die Assistenten des Studios (`studio-assistants`) sind die erste Kern-Erweiterung mit `uses` auf eine andere Kern-Erweiterung (`design-studio`); ihre vier Routen kommen aus der Liste, `routeAll` behält nur den Workflow-Assistenten und baut den Kern-Dienst `assistants` (`src/main/ipc/routes/assistants.ts`) für beide.

Zusätze nach Spike 02: Disjunktheit Kern gegen Erweiterung per Typ (`Disjoint`), Ableitungen über die Vereinigung distributiv, Befehlsreihenfolge über `before` auch in der Übersicht der Kürzel.

Schwierig, in dieser Reihenfolge: die Kopplung in `compose.ts`, die Inhaltsarten der Felder (an 19 Stellen geschaltet) und der eine Katalogtyp. Sie kommen spät.

## 4. Lebenszyklus

- **Erst erklären, dann starten (Q17).** `contributes` und das Manifest sind Daten; der Host zeigt Einträge, bevor Code läuft. Code startet beim ersten Gebrauch (Seite öffnet, Befehl läuft, Abhängiger braucht ihn).
- **Bereich je Erweiterung.** Jede Erweiterung bekommt einen Kind-`Scope` (Haupt) und einen Effekt-Bereich (Renderer); alles, was sie registriert, endet mit ihm. Abschalten ohne Neustart (Q11).
- **Lazy Renderer-Teile.** `defineAsyncComponent`; das Budget des Einstiegs bleibt geprüft.
- **Fehler (Q23).** Absturz des Erweiterungs-Hosts: ein Neustart; danach wird die Erweiterung mit Grund aus geschlossener Menge abgeschaltet: `crashed`, `load-failed`, `incompatible-version`, `invalid-manifest`, `reserved-id`, `too-slow` und `name-conflict` (Quelle: `FAILURE_REASONS` in `src/shared/plugins/failure.ts`). `name-conflict` setzt das Register im Fenster (`registerPlugins`, erweiterungen/25), wenn eine Nutzer-Erweiterung einen Namen oder eine `id` trägt, die schon im Register steht; im Hauptprozess dieselbe Regel über `registerUserExtensions` (`src/main/ipc/plugins/user-register.ts`, erweiterungen/19): Die Aufsicht des Hosts startet nur eingetragene Haupt-Teile, der Grund steht in `user-extensions.list` und `extension.disabled`. Keine Gründe, sondern Zustände sind „braucht X“ (`needs` in `src/shared/plugins/order.ts`, ebenso „aus“ und ein Kreis) und „nicht vertraut“ (die Vertrauensfrage, Q7): Eine solche Erweiterung startet nicht, ist aber nicht fehlgeschlagen. Abgesicherter Start: Menü und Schalter `--safe-mode` (Name offen).

## 5. Behälter für Beiträge

| Behälter | Regel |
|---|---|
| Befehl (Menü, Kürzel, CLI) | Titel de/en; stabile, namensräumige ID; Nutzer-Erweiterungen mit `menu`, `keys`, `overview` im Manifest, Kürzel: Kern zuerst, dann die frühere (erweiterungen/28) |
| Hauptseite | eigene Vue-Komponente; Rahmen übernimmt Fokus, Esc, Verlauf |
| Seitenleisten-Reiter | Reihenfolge legt der Host fest; Nutzer-Erweiterungen mit `contributes.ribbonAreas` (Bereich `<id>.<bereich>`, Liste `sidebarLists`, Zähler `ribbonCount` erst nach dem Laden, erweiterungen/29); ein „+“ in der Kopfzeile mit `ribbonAreas.<bereich>.add` öffnet das Menü der Liste (erweiterungen/30) |
| Rechte Seitenleiste einer Seite (`pageAside`) | je eigene Seite eine Komponente; steht statt der Vorgabe des Rahmens, solange die Seite gezeigt wird und die Erweiterung läuft (erweiterungen/30) |
| Inhaltsart eines Felds | Endungen im Manifest, Ansicht im Bündel (`paneKinds`), lädt beim ersten Öffnen; Endungen des Kerns reserviert; bei zwei Nutzer-Erweiterungen die frühere (erweiterungen/24). Offen: Ansage und Speicherschlüssel erklärt (nach dem Umbau der Inhaltsarten) |
| Statuseintrag | ein Wort aus dem Katalog je Erweiterung, ohne eigene Farbe; für Nutzer-Erweiterungen aus `contributes.status.words` über `status.set` (erweiterungen/28). Bewusste Teilung: das Wort geht über den Store (`user-extension-status`, auch vom Haupt-Teil), nicht über den Behälter `statusItems`, der Komponenten des Kerns trägt |
| Einstellungen | Schema, eigener Abschnitt in der Einstellungsliste (Behälter `settingsSections`, für Nutzer mit `contributes.settingsSection`, lädt beim Aufklappen, erweiterungen/29) |
| Benachrichtigung, Ton, Fokus holen | gibt es nicht |
| Fähigkeit (erweiterungen/26) | `trust-exemption` nur Kern für immer (Q7, erweiterungen/32); `session-tools` (viele Anbieter, vorerst nur Kern, erweiterungen/32: Werkzeugsätze beim ersten Start einer Session); der Kern erklärt sie (`src/shared/capabilities/`); Regel ein Anbieter (der erste der Liste, die übrigen „stehen zurück“) oder viele; Schemas für Ein- und Ausgabe, Methoden antworten mit Ergebnis (`unavailable` immer); Nutzer im Renderer direkt, im Hauptprozess über den Erweiterungs-Host (erweiterungen/35: MessagePort, Schemas des Kerns auf beiden Seiten, Frist `HOST_ACTIVATE_MS`; nie gesendet `unavailable`, danach bei schreibenden Methoden `writes.maybe`); offen nur `message-delivery`, synchrone Haupt-Methoden und `review-threads` nur Kern |

## 6. API v1 (Q21) und Sicherheitsgurte (Q6)

- `files`: `read`, `update(entry, text, { expect })` (ohne `expect` verweigert), `follow`, `poll`. Sperrliste: `.claude/**`, `.mcp.json`, `CLAUDE.md` (Ergänzung aus der Claude-Code-Doku offen, Research FU-02).
- `sessions`: `list`, `status`, `start({ template })` über den Ablauf „Neue Session“. Kein `write` in Terminals.
- `tickets`: lesen; schreiben nur über `writeTicket`.
- `commands`, `settings`, `data` (`loadData`/`saveData`), `logger`, `environment` (aktiver Ordner).
- Nicht in v1: PTY, Agent-Provider-Port, rohes Git.
- Ergebnisse statt Ausnahmen: jede Funktion liefert einen Wert oder einen `reason` aus geschlossener Menge (`docs/architecture.md`).

Die Gurte sind kein Sicherheitsrand: Ein Haupt-Teil mit Node und ein Renderer-Teil mit `window.minimap` können sie umgehen. Die Doku der API sagt das.

## 7. Laden, Orte, Vertrauen

- Orte (Q16): eingebaut → Nutzerdaten `userData/extensions/<id>/` → Repository `.minimap/extensions/<id>/`. Kern-IDs reserviert; Nutzerdaten schlagen Repository.
- Manifest mit Valibot gelesen; ungültig → Erweiterung als „fehlgeschlagen“ mit Grund, Rest der App läuft.
- Vertrauen (Q7): je Umgebung gespeichert, mit Hash über Manifest und Bündel jeder Erweiterung; neuer Hash → neue Frage, bis dahin startet nur der Code nicht (Beiträge bleiben unsichtbar).
- Gemeinsame Bibliotheken (Q14): Der Renderer-Host stellt `vue`, `pinia` und `@minimap/extension-api` als Import-Map bzw. über ein Modul-Register bereit; der Renderer bleibt abgeschottet (kein Node).
- Laden der Renderer-Bündel unter der CSP des Fensters: eigenes Protokoll für Erweiterungsdateien (Vorschlag `minimap-extension://<id>/…`), Klärung in [10](../issues/10-lader-fuer-nutzer-erweiterungen.md).

## 8. Aus Obsidian übernommen, und nicht

| Übernommen | Nicht übernommen |
|---|---|
| Eine Einheit je Erweiterung mit `onload`/Freigabe (`Component`, hier `Scope`) | Node im Renderer |
| `register*`-Aufrufe, die beim Abschalten enden | Code aus geteilten Ordnern ohne Vertrauensfrage |
| Abschaltbare Kern-Erweiterungen | Freies DOM außerhalb von Behältern, eigene Benachrichtigungen |
| Manifest mit `minAppVersion` | Store und Verzeichnis (erst nach Q3-Neubewertung) |
| `loadData`/`saveData` | Verzögerte Ansichten nachträglich: hier von Anfang an lazy |

## 9. Ereignisse (Q29–Q34, ADR 0027)

- **Katalog:** `src/shared/contract/events/` hält die Ereignisse des Kerns als Einträge des Vertrags (`define.ts`, Art „Ereignis“), je Bereich eine Datei. Jedes hat ein Schema, `clients` (ADR 0024) und einen Satz im Katalog der Doku, der aus der Laufzeitbeschreibung erzeugt wird. Ein Lint-Test prüft: Name `<bereich>.<was-geschah>`, Nutzlast nur aus Kennungen, Marken und Picklisten, kein freier Text.
- **Quelle:** Ein Ereignis entsteht an genau einer Stelle im Kern, dort, wo der Zustand wechselt (zum Beispiel `next` im Lebenszyklus der Terminals, `writeTicket`, der Wächter). Ein Port `EventSink` nimmt es an, vergibt `id` und `at`, schreibt es ins Journal und gibt es an die Verbindungen weiter, die es abonniert haben. Die Routen veröffentlichen keine Ereignisse am Sink vorbei.
- **Abo:** `events.on(name, handler)` in der API v1 und für Fenster `window.minimap.events.on`. Beides läuft über `evt` im Strom der Verbindung; das Abo endet mit dem `Scope` (Erweiterung) bzw. dem `ConnectionScope` (Verbindung).
- **Journal:** Adapter unter `src/main/adapters/event-journal/` (Port `EventJournal`, zweiter `EventOutlet` des Sinks, vor den Abos), eine Datei mit JSON-Zeilen je Tag (UTC) unter `userData/events/`, Teile ab 5 MB, höchstens 7 Tage und 50 MB, Ältestes fällt beim Wechsel der Datei zuerst weg. Anhängen ganzer Zeilen; ein halb geschriebenes Ende schneidet das Journal beim Öffnen ab, Leser überspringen kaputte Zeilen. Der Cursor ist die `id` eines Ereignisses, `<startkennung>:<nummer>`. `events.since(cursor)` liest daraus, höchstens 500 auf einmal mit `more`. Ein abgelaufener oder unbekannter Cursor liefert `reason: 'expired'`. Die CLI liest die Datei ohne App (Format in `docs/ereignisse.md`).
- **Gegendruck:** Je Verbindung eine begrenzte Warteschlange unquittierter Ereignisse (`EVENT_QUEUE_LIMIT`, Quittung `events.ack` aus `events.on`). Läuft sie über, trennt der Kern die Verbindung mit Grund `slow-consumer` (`CloseReason`); der Client liest über den Cursor nach. Ein Fenster lässt sich nicht trennen und bekommt weiter alles.
- **Eigene Ereignisse:** `ext.<id>.*` mit Schema im Manifest. Der Host prüft beim Senden gegen das Schema und gegen die Kennung der sendenden Erweiterung.

## 10. Werkzeuge für Agenten (Q35, Q36)

- **Server:** `src/main/adapters/extension-tools/` als stdio-Server mit Node, gestartet über `--mcp-config` wie der Server „studio“ (`src/main/adapters/studio-tool/`). Die Datei für `--mcp-config` liegt unter den Nutzerdaten, nicht im Repository.
- **Ohne App:** `scaffold_extension`, `validate_manifest`, `build_extension`, `describe_api` und `list_events` brauchen den Kern nicht. Sie nutzen das Schema des Manifests, die Vorlage und die Laufzeitbeschreibung aus `src/shared/`.
- **Mit App:** `reload_extension` und `extension_status` gehen über das Gateway an den Kern, wie beim Server „studio“, und sind nur für den Entwicklungsordner freigeschaltet. Gateway, Grants und Pipe gehören seit erweiterungen/32 der Kern-Erweiterung `extension-development` (Werkzeugsatz über `session-tools`); der MCP-Prozess und die Regeln der Antworten (`extension-tool-answers.ts`) bleiben Kern.
- **Grenzen:** Schreibziel ist nur der Ordner der einen Erweiterung, geprüft mit einem Pfadvergleich nach dem Auflösen von Links. Dazu gelten die Gurte aus Abschnitt 6. Jedes Werkzeug liefert einen Wert oder einen `reason` aus geschlossener Menge.

