---
stage: backlog
---
# 19: Kern-Erweiterungen auf API v1 und Start beim ersten Gebrauch

**What to build:** Systemmonitor, Inbox, Canvas und Worktrees nutzen dieselbe Erweiterungs-API v1 wie Nutzer-Erweiterungen und starten erst beim ersten Gebrauch, statt beim Start der App über `parts` und Fabriken (`@unstable`). Dazu aktivieren Haupt-Teile von Nutzer-Erweiterungen im Erweiterungs-Host erst beim ersten Aufruf, Ereignis oder Befehl. Abgespalten aus dem Review des Laufs PR #49 (Spec-Review P1-3/P1-7, Widersprüche zu Q1, Q12, Q17, Q30).

**Type:** task

**Blocked by:** 09, 12, 25, 34, 37

**Status:** ready-for-agent

Plan: [spec.md](../spec.md) (Q1, Q12, Q17, Q22, Q30), [Architektur](../specs/architektur.md), `docs/breaking-changes.md` (Eintrag „API v1“, Kern-Erweiterungen bleiben vorerst auf `parts`), `docs/howto/neue-kern-erweiterung.md`.

## Entscheidungen

1. Eigenes Ticket nach dem Lauf PR #49, nicht in diesem Lauf (Nutzerentscheidung 2026-12-18).
2. Die Startfolge nach `uses` im Host ist schon gebaut (Lauf PR #49); offen ist nur die lazy Aktivierung (Nutzerentscheidung 2026-12-18).
3. 16 blockiert nicht mehr (Review vom 2026-12-18): Kriterium 1 von 16 ist für Kern-Erweiterungen genau das vierte Kriterium hier und geht in diesem Ticket auf; der Rest von 16 ist gebaut. Neu hier aus dem Review: Haupt- und Renderer-Teile passen nach `id` statt nach Index zu `corePlugins` (bisher Ticket 23, Entscheidung 6), wenn es nach dem Ende von `parts` die drei Listen noch gibt. **Entschieden (Nutzer, 2026-12-18):** so übernommen; die Listen bleiben (Prozessgrenze), `mainPlugins` und `rendererPlugins` werden Sätze nach `id` (Kriterium 6, Plan Schritt 1).
4. **Entschieden (Nutzer, 2026-12-18):** Die offenen Fragen des Plans sind nach Empfehlung entschieden (siehe „Entschiedene Fragen“ im Plan): `core` als benannte Ausnahme von Q8 mit Erlaubnisliste (Kriterium 7), `activation.events` (a), keine Trennung wegen `slow-consumer`, `name-conflict` im Hauptprozess in 19, Kontext für Renderer-Teile erst bei Bedarf.
5. **Entschieden (Nutzer, 2026-12-19, nach dem Review):** Der Rückfall `idle.ownSessions` bleibt: Die Inbox liest für die Übersicht der Startseite nur ihre Journale und startet nicht. 26 fasst „Antwort vor dem Start“ als allgemeine Regel.

## Abnahmekriterien

- [x] Jede Kern-Erweiterung bekommt ihr Kontextobjekt über `lazyExtension`/`createExtensionApi` und baut ihre Dienste erst beim ersten Gebrauch (Seite, Befehl, Ereignis, Beitrag); vorher kostet sie beim Start der App nichts außer ihrer Beschreibung.
- [x] `parts` und die Fabriken mit `@unstable` sind entfernt oder nur noch intern im Plugin-Host; `docs/breaking-changes.md` nennt die Änderung.
- [x] Haupt-Teile von Nutzer-Erweiterungen aktivieren im Host beim ersten Aufruf von `ext.<id>.*`, beim ersten abonnierten Ereignis oder Befehl; `activate`-Frist und Startfolge nach `uses` bleiben.
- [x] Ticket 16, Kriterium 1 (`events.on/since` gleich für Kern- und Nutzer-Erweiterungen im Haupt-Teil) ist erfüllt.
- [ ] Startzeit der App mit allen Kern-Erweiterungen an ist nicht schlechter als vorher: Median aus 5 Läufen der Zeile `start` im Protokoll (performance/03) vorher und nachher, höchstens +5 %. Werte im Kommentar.
- [x] Drei Listen in gleicher Folge (`corePlugins`, `mainPlugins`, `rendererPlugins`; `MainPartsOf` und `RendererPartsOf` bilden heute nach Index ab, `src/main/ipc/plugins/define.ts:88-90`, `src/renderer/src/plugins/define.ts:163`): Das Kriterium entfällt, wenn es nach dem Ende von `parts` keine getrennten Listen der Teile mehr gibt. Sonst passen die Teile nach `id`: Fehlt einer oder steht einer doppelt, scheitert die Typprüfung, und eine andere Folge ändert nichts. Prüfweg: Typtest mit `@ts-expect-error` in `tests/unit/shared/plugins/parts-by-id.test.ts`, oder Grep, dass `MainPartsOf` und `RendererPartsOf` nicht mehr existieren.
- [x] `core` ist eine benannte Ausnahme von Q8 (Nachtrag in `spec.md`) und wächst nur mit Begründung: Der Lint-Test `tests/lint/core-glieder.test.ts` hält mit `ALLOWED` je Kern-Erweiterung fest, welche Glieder von `core` sie nutzen darf, und scheitert bei jedem weiteren Glied und bei einem Eintrag ohne Grund. Prüfweg: `npx vitest run --project lint tests/lint/core-glieder.test.ts` grün; ein Probe-Zugriff auf ein nicht erlaubtes Glied lässt ihn scheitern (Fall im Test).
- [x] Ein Nutzer-Name, der schon im Register steht, schaltet auch den Haupt-Teil im Host ab: Der Hauptprozess trägt Nutzer-Erweiterungen über die eine Funktion `registerUserExtensions` (`src/main/ipc/plugins/user-register.ts`) ein, `hostOrder` startet nur die eingetragenen, und `name-conflict` steht in `user-extensions.list` und `extension.disabled`. Prüfweg: Unit-Test in `tests/unit/main/ipc/plugins/user-register.test.ts` und `user-extensions-host.test.ts`.

## Plan

Stand 2026-12-18, Planungs-Subagent, am Code geprüft. Baut auf den Plänen von 23 (`checkedPlugins` um `corePlugins`), 25 (`manifestToPlugin`, `registerPlugins`, Store `plugin-register.ts`) und 34 (`startMainPlugins` ist weg, Tests über `startSwitched` aus `tests/support/switched-plugins.ts`) auf. 26 (Fähigkeiten) kommt danach und ist von 19 blockiert. 37 (`pluginSwitches`) landet vor 19: Wo der Plan Schalter nennt, gilt `pluginSwitches`/`switchedOff` aus 37, nicht mehr `disabledPlugins`.

### Befunde am Code, die den Plan tragen

- **Die API v1 allein reicht keiner Kern-Erweiterung.**
  - Systemmonitor braucht `processMetrics`, `systemProcesses`, `terminals.processTrees` und `registry`.
  - Canvas braucht `images` und `scopeOf`; Worktrees braucht `worktrees`, `worktreeHeld` und `shell`.
  - Die Inbox braucht Provider, Terminals, Git, Journale und Sessions (`inbox/index.ts:49-72`).
  - Q21 schließt PTY, Provider-Port und rohes Git aus. `parts` bleibt also, aber nur noch intern (Kriterium 2: „nur noch intern im Plugin-Host“), siehe Frage 1.
- **Was beim Start heute läuft.**
  - `routeAll` ruft `switchMainPlugins` in `handleRequests()`, nach `ready` und vor dem ersten Fenster (`compose.ts:390, 446, 479`). Jeder `provides` läuft dort.
  - Teuer ist nur die Inbox (`provideInbox`: Journale, Koordinator, Zustellung, Hintergrund). `createSystemMonitor` misst erst mit einem Abo, `createCanvasWatch` ist leicht, und Worktrees hat kein `provides`.
- **Renderer.**
  - Nur der Systemmonitor hat eine Fabrik (`commands['system-monitor']` mit `useSidebarActions().openPage('monitor')`); Inbox, Canvas und Worktrees haben `commands: {}`.
  - Seiten mit `load` laden schon beim Öffnen. Die Behälter (Status, Dialoge, Listen) hängen erst mit `EnvironmentView` ein, also beim Gebrauch eines Ordners.
- **Erweiterungs-Host.** `runHost` → `startAll` ruft für jeden Teil sofort `extension.activate()` (`src/extension-host/run.ts:84-117`). `called` geht schon über `lazyExtension.handle` und lädt beim ersten Aufruf, aber ohne die Frist `HOST_ACTIVATE_MS`. Einen Befehl eines Haupt-Teils kann niemand auslösen (`commands.run` im Host ist `no-window`); ein „Befehl“ erreicht den Haupt-Teil nur über `ext.call`.
- **Beiträge** (`contributions.ts`). `running`, `keepsAlive` und `tray` fragt der Kern synchron, `reviewInbox` ist ein Objekt. Was davon vor dem Start was gilt, steht in der Tabelle unter Schritt 5.
- **Bausteine für die Verbindung im Prozess.** `extensionHostIpc(spawn)` baut schon ein Kanalpaar (`spawn.channel()`, `MessageChannelMain`) und meldet `OpenedStream` an. Der Host verbindet sich mit `connectFrames(portStream(port))`. Die Verbindung eines Kern-Haupt-Teils ist dasselbe ohne `fork`.

### Dateien

Neu:
- `src/shared/plugins/parts-by-id.ts`: `PartsById<L, Part>` (Satz nach `id`, Typ) und `inPluginOrder(list, byId)`, das die Teile in der Folge von `corePlugins` liefert.
- `src/main/ipc/plugins/core-context.ts`: Kontextobjekt eines Kern-Haupt-Teils, also `{ api, own, closes, used, core }` mit `api` aus `createExtensionApi` über die Verbindung im Prozess.
- `src/main/ipc/plugins/core-activation.ts`: Start beim ersten Gebrauch, mit Stellvertreter-Routen aus `plugin.contract`, dem Router, der Handler nur aufzeichnet, und der Fassade der Beiträge.
- `src/main/adapters/electron/core-connection.ts`: Kanalpaar ohne Prozess (`coreConnectionIpc(channel)`), die Kernseite als `OpenedStream` (Art `extension-host`), die Clientseite als `Transport` über `connectFrames`.
- `src/extension-host/activation.ts`: Aktivieren im Host beim ersten Gebrauch, mit Auslösern, Kette nach `uses`, Frist und Puffer des auslösenden Ereignisses. `run.ts` hat schon 200 Zeilen.
- `scripts/measure/measure-start.mjs`: Messhülle für Kriterium 5, siehe „Messweg“. Das eine Skript für Startmessungen; 36 nutzt es wieder.
- `src/main/ipc/plugins/user-register.ts`: `registerUserExtensions(manifests)`, die eine Funktion für das Register im Hauptprozess (Frage 4); 28 nutzt sie.
- `tests/lint/core-glieder.test.ts`: Erlaubnisliste `ALLOWED` der Glieder von `core` je Kern-Erweiterung (Frage 1, Kriterium 7).
- `tests/unit/main/ipc/plugins/user-register.test.ts`.
- `fixtures/erweiterungen/manifeste/gueltig/mit-aktivierung.json` und `ungueltig/aktivierung-unbekannt.json`.

Geändert:
- `src/main/ipc/plugins/define.ts`:
  - `defineMainPlugin` in neuer Form (Schritt 4); `MainPartsOf` fällt weg, dafür `MainPartsById`.
  - `@unstable` fällt weg, `core` wird `@internal`.
  - `mainPluginStarter` startet über `core-activation.ts`.
- `src/main/ipc/plugins/switch.ts`: Ein später Fehlschlag (`onFailed(id, reason)` aus dem Starter) setzt `failures` und gleicht ab (`apply`).
- `src/main/ipc/plugins/contributions.ts`: `addLazy(id, facade)` neben `add`. Die neutralen Fragen überspringen nicht gestartete Teile, die auslösenden starten sie.
- `src/main/ipc/plugins/index.ts`: `mainPlugins` als Satz nach `id`, `satisfies MainPartsById<CorePlugins>`.
- `src/main/ipc/plugins/{system-monitor,inbox,canvas,worktrees}/index.ts`: auf die neue Form.
- `src/main/ipc/routes/all.ts`: `switchMainPlugins(inPluginOrder(corePlugins, mainPlugins), …, { …, coreApi: parts.coreApi })`, zwei Zeilen.
- `src/main/app/host-parts.ts`: baut `coreApi` aus `coreConnectionIpc(new MessageChannelMain)`.
- `src/main/app/extension-host-parts.ts`: `router.serve` auch für die Verbindung des Kerns.
- `src/main/app/app-parts.ts`: neues Feld `coreApi`.
- `tests/unit/main/app/compose-fakes.ts`: Fake mit `channelMain` aus `tests/connection-ipc/node-port`.
- `src/main/ipc/frame-server.ts`: Die Verbindung des Kerns wird nicht wegen `slow-consumer` getrennt (Frage 3).
- `src/shared/plugins/define.ts`: Typ `PluginOpens` und `opens?` an `PluginMenuCommand` und `PluginUiCommand` (Schritt 2); `checkPlugin` prüft, dass die Seite existiert bzw. dass `{ settings: true }` nur mit einem Einstellungsabschnitt steht (ab 29/32).
- `src/renderer/src/plugins/define.ts`: `commands` aus `RendererPlugin` gestrichen; `RendererPartsOf` fällt weg, dafür `RendererPartsById`.
- `src/renderer/src/plugins/index.ts`:
  - `rendererPlugins` als Satz nach `id`.
  - `pluginPages`, `slotsByPlugin` und `usePluginScopes` lesen über `inPluginOrder`.
  - `pluginWindowCommands` baut die Handler aus `opens`.
- `src/renderer/src/plugins/system-monitor/index.ts`: ohne Fabrik.
- `src/shared/plugins/system-monitor/index.ts`: `opens: 'monitor'`.
- `src/renderer/src/composables/use-plugin-scopes.ts`: ohne Fabriken. Die Bereiche bleiben für Behälter und Abschalten; die Handler entstehen aus `opens` über `useSidebarActions` im Rahmen.
- `src/renderer/src/components/frame/MainPages.vue`: nur der Import, falls `pluginPages` die Form ändert.
- `src/shared/extension-api/manifest.ts`: Feld `activation` (Schritt 7) und `crossIssues` für unbekannte Ereignisse.
- `src/extension-host/run.ts`: `startAll` aktiviert nicht mehr, `called` geht über `activation.ts`.
- `src/extension-host/events.ts`: Abo der Auslöser vor dem Aktivieren.
- `src/main/ipc/plugins/host-order.ts` und `app/extension-host-parts.ts`: `name-conflict` über `registerUserExtensions` (Übernahme aus 25, Offen 1 dort, siehe Frage 4); `host-order.ts` startet nur die eingetragenen.
- `src/main/ipc/plugins/extension-tools.ts`: `reload_extension` im Entwicklungsordner aktiviert sofort. Nur so erscheinen Ladefehler gleich als Wort (Q25).
- Tests, Doku, Erzeugtes (`packages/extension-api/types/**`, falls `ExtensionManifest` dort steht): siehe unten.

Gelöscht: keine Datei. Weg sind die Typen `MainPartsOf` und `RendererPartsOf`, `RendererPlugin.commands` und die beiden `@unstable`.

### Schritte

1. **Teile nach `id`** (Kriterium 6).
   - `PartsById<L extends readonly Plugin[], Part extends (p: Plugin) => unknown>` geht als Satz `{ readonly [P in L[number] as P['id']]: Part<P> }` in `parts-by-id.ts`. Weil TS keine höherstufigen Typen hat, je Prozess ein eigener Alias:
     ```ts
     type MainPartsById<L> = { readonly [P in L[number] as P['id']]: MainPlugin<P, never, unknown, unknown> }
     ```
     Dasselbe für `RendererPlugin<P>`. In `shared` liegt nur `inPluginOrder` und ein generischer Kern, den der Test mit eigenen Teil-Typen prüft.
   - Fehlt ein Schlüssel, scheitert `satisfies`; ein überzähliger scheitert ebenso. Doppelt geschrieben gibt TS1117. Eine andere Folge im Literal ändert nichts, weil `inPluginOrder(corePlugins, byId)` die Folge von `corePlugins` nimmt.
   - Alle Leser der Folge gehen darüber: `switchMainPlugins`, `pluginPages`, `slotsByPlugin` („die erste gewinnt“ bei `agentProfiles` und `worktreeView`), `usePluginScopes` und `closePages`.
   - `MainPartsOf`/`RendererPartsOf` fallen weg; der Grep im Prüfweg ist dann leer.
   - Die Sätze nach `id` sind Objekt-Literale (`{ 'system-monitor': …, inbox: … }`). Die Probe „Entfernen“ aus 22 bearbeitet diese Form schon (Eintrag nach `id` entfernen) neben der Array-Form; 19 braucht dort keine Änderung, `npm run probe:remove -- <id>` bleibt für jede Kern-Erweiterung grün.
2. **Befehl, der eine Seite öffnet, als Daten** (Kriterien 1 und 2, Renderer).
   - `opens` ist eine Union, festgelegt hier für alle Folgetickets:
     ```ts
     // src/shared/plugins/define.ts
     export type PluginOpens<Pages extends string> =
       | Pages                          // eigene Seite aus `pages` (heute: Systemmonitor → 'monitor')
       | { readonly settings: true }    // eigene Zeile in Einstellungen › Erweiterungen aufklappen und den Abschnitt `settingsSection` fokussieren (32, Behälter aus 29)
     // PluginMenuCommand.opens?: PluginOpens<keyof P['pages'] & string>   (nur mit `window: true`)
     // PluginUiCommand.opens?:   PluginOpens<keyof P['pages'] & string>
     ```
     Weitere Formen kommen nur als neues Glied der Union mit Eintrag in `docs/breaking-changes.md`. `checkPlugin` prüft eine Seite gegen `pages`; `{ settings: true }` nimmt es an, sobald 29 den Behälter `slots.settingsSections[id]` gebaut hat (bis dahin meldet `checkPlugin` `plugin-opens:` dafür).
   - `pluginWindowCommands` macht aus einer Seite `() => openPage(nameIn(plugin, opens))` mit `useSidebarActions()` einmal im Rahmen; aus `{ settings: true }` den Sprung in die Einstellungen (Handler im Rahmen, gebaut mit 32).
   - Der Systemmonitor verliert seine Fabrik, und `RendererPlugin.commands` mitsamt Fabriken entfällt. So läuft im Fenster vor dem Gebrauch kein Code einer Kern-Erweiterung außer ihrer Beschreibung.
   - Die Behälter bleiben Komponenten. Sie hängen erst mit `EnvironmentView` ein, und das gilt als Gebrauch (Beitrag).
3. **Verbindung im Prozess und Kontextobjekt** (Kriterien 1 und 4).
   - `coreConnectionIpc` meldet beim ersten `connect()` eine Verbindung der Art `extension-host` am Router an. Diese Art gilt, weil der Kern-Haupt-Teil der API gegenübersteht wie ein Haupt-Teil im Host (Q12: „kann später hinausziehen“), ohne neue `clients` im Vertrag.
   - Sie wird erst bei der ersten Aktivierung verbunden, also nach `router.serve`. Bis dahin kostet sie nichts.
   - Alle Kern-Haupt-Teile teilen eine Verbindung, wie im Host.
   - `core-context.ts` baut je Erweiterung `createExtensionApi(client, { id, uses, settings: {} }, repeat)`, mit `repeat` über `setInterval` wie im Host.
   - Daraus `{ api, own, closes, used, core }`:
     - `own` und `closes` aus `PluginScope`.
     - `core` sind die bisherigen `parts`, `@internal`, nie im Typenpaket.
     - `api.events.on/since` laufen über denselben Strom `evt` und dasselbe Journal wie bei Nutzer-Erweiterungen. Das erfüllt Kriterium 4 und Kriterium 1 von 16 für den Kern.
   - `dispose` der API hängt am Kind-`Scope`, damit Abos beim Abschalten enden.
4. **Neue Form des Haupt-Teils** (Kriterien 1 und 2).
   ```ts
   defineMainPlugin(plugin, {
     uses?,                                    // wie bisher (Q22)
     provides?(context): Provided,             // statt (parts, used, scope); Name bleibt (23, Entscheidung 2)
     routes(router, context, own): { [A in keyof P['contract']]: Disposable },
     contributes?: { [K in keyof MainContributions]?: (own, ...args) => … }   // statisch, Schlüssel ohne Code
   })
   ```
   - `contributes` wird ein Satz von Funktionen mit `own` als erstem Argument. So kennt der Host die angebotenen Beiträge, ohne Code auszuführen (Q17); bei `reviewInbox` gibt die Funktion das Objekt.
   - `Parts` heißt im Typ `Core`; `PartsOf`/`PortsOf` bleiben für `routeAll` und `host-parts`.
5. **Start beim ersten Gebrauch im Hauptprozess** (Kriterium 1).
   - `mainPluginStarter.start(id)` legt den Kind-`Scope` an und meldet nur Stellvertreter an:
     - je Bereich aus `plugin.contract` (Daten) `router.area(bereich, stellvertreter)`;
     - jeder Handler ruft `activate()` (synchron) und gibt an den aufgezeichneten echten Handler weiter;
     - dazu die Fassade der Beiträge (`addLazy`).
   - `activate()`:
     - erst die Teile aus `uses` aktivieren, in Folge;
     - dann `provides(context)` und `routes(recordingRouter, context, own)`. `recordingRouter.area/handle/on` zeichnet auf statt anzumelden; ein Kanal außerhalb des Vertrags ist ein Fehlschlag;
     - dann die echten Beiträge (`contributions.add`, holt offene Ordner nach).
   - Wirft das, endet der Bereich. Die auslösende Anfrage bekommt `Failed('not-running')` (bestehende Art in `FAILURE_KINDS`, über `ipcError` ins Fenster), und `switch.ts` setzt `load-failed` und gleicht ab. `extension.disabled` mit `load-failed` meldet `extension-switch-events` wie heute.
   - Beiträge vor dem Start:

     | Beitrag | vor dem Start | Grund |
     |---|---|---|
     | `running`, `closing`, `keepsAlive`, `tray`, `trayArrived` | neutral: 0, nichts, `false`, kein Abschnitt, nichts | Ohne Start läuft nichts; der Hintergrund der Inbox beginnt erst je Ordner (`retain`). |
     | `environmentOpened` | löst aus | Zustellung im Hintergrund und Hinweise je Ordner (Inbox) |
     | `ownSessions` (async) | löst aus, wartet | Züge der Inbox aus einem früheren Lauf blieben sonst in der Liste der Sessions sichtbar |
     | `agentDelivery` (async), `reviewInbox` | lösen aus | Der Workflow fragt danach, auch ohne Fenster (Start ohne Klick) |

   - Gespeicherter Zustand der Inbox (`APP_FILES.inboxBackground`) wird nur je offenem Ordner wieder aufgenommen (`background.ts` `retain`). Es gibt also keinen Grund, sie beim Start zu bauen.
6. **Die vier Haupt-Teile umziehen** (Kriterien 1, 2 und 4). Jeder Teil folgt der Form aus Schritt 4.
   - Systemmonitor: `provides({ core, own })`.
   - Canvas: ebenso.
   - Worktrees: nur `routes`.
   - Inbox: `provideInbox(core, own, closes)`; `contributes` gibt die Beiträge aus `provided.contributions` weiter.
   - Die `route…`-Funktionen bleiben unverändert.
7. **Erweiterungs-Host: Aktivieren beim ersten Gebrauch** (Kriterium 3). Nach Frage 2 (a):
   - Das Manifest bekommt `activation: { events?: string[] }`. Zulässig sind Namen aus dem Katalog des Kerns oder `ext.<id>.*` aus `uses` bzw. die eigenen; `crossIssues` meldet den Pfad `activation.events.<n>`.
   - `startAll` holt die Teile und legt je Teil `lazyExtension` an, aktiviert aber nicht.
   - Für jedes Ereignis aus `activation.events` meldet `hostEvents` ein Abo des Hosts an.
   - Erstes passendes Ereignis:
     - mit `activate(key)` aktivieren;
     - den Puffer an die Handler ausliefern, die `activate` angemeldet hat (nur dieses Ereignis);
     - danach läuft der Strom normal. `catchUp` nach `slow-consumer` aktiviert ebenso.
   - Erster `called` → `activate(key)`, dann `handle`.
   - `activate(key)`:
     - erst die Teile aus `uses` derselben Gruppe (Nutzerdaten oder Ordner), in der Folge von `hostOrder`;
     - `enter` vor dem Code, `within(HOST_ACTIVATE_MS)`;
     - schlägt es fehl, `area.failed({ key, reason: 'load-failed' })`, und wer sie nutzt, ist blockiert (`failedSet`).
   - `hostOrder` bleibt, wer starten *darf*.
   - Ohne `activation` aktiviert ein Teil nur beim ersten `ext.call`.
   - `reload_extension` im Entwicklungsordner aktiviert sofort.
   - Dazu nach 25 (Frage 4, Kriterium 8): eine gemeinsame Funktion für das Register im Hauptprozess, `registerUserExtensions(manifests)` in `src/main/ipc/plugins/user-register.ts`:
     ```ts
     export function registerUserExtensions(
       manifests: readonly { readonly key: string; readonly manifest: ExtensionManifest }[]   // in der Folge Nutzerdaten → Ordner (Q16)
     ): { readonly plugins: readonly Plugin[]; readonly failed: ReadonlyMap<string, 'invalid-manifest' | 'name-conflict'> }
     // = registerPlugins(corePlugins, manifests.map(manifestToPlugin)) aus 25; wirft nie
     ```
     `hostOrder` bekommt nur die eingetragenen; `failed` geht als Fehlschlag in `user-extensions.list` und `extension.disabled`. Es gibt im Hauptprozess kein zweites Register: 28 (Menü, Kürzel) ruft dieselbe Funktion.
8. **Erlaubnisliste für `core`** (Kriterium 7, Frage 1): `tests/lint/core-glieder.test.ts` mit `ALLOWED` wie in Frage 1, Startwerte aus dem Umzug in Schritt 6. Muster: die Erlaubnisliste der Dateien in `tests/lint/typenpaket.test.ts` (34).
9. **Messung** (Kriterium 5), siehe Messweg. Werte unter `## Comments`.
10. **Doku** (Kriterium 2), siehe unten. Danach `packages/extension-api/types/**` neu schreiben (`MINIMAP_API_TYPES=write`).

### Commits in Phasen

Je Phase ein Commit (oder wenige), jeder für sich grün mit `npm run check:fast -- <ref der Phase davor>`; so bleibt der Lauf neben 26/28 konfliktarm und jeder Schritt prüfbar.

- a) **Teile nach `id` + `opens`** (Schritte 1, 2): `parts-by-id.ts`, Sätze `mainPlugins`/`rendererPlugins`, `PluginOpens`, Systemmonitor ohne Fabrik.
- b) **`core-context` + Verbindung im Prozess** (Schritt 3): `core-connection.ts`, `core-context.ts`, `coreApi` in `host-parts.ts`/`app-parts.ts`, keine Trennung wegen `slow-consumer`.
- c) **Aktivierung Haupt** (Schritte 4–6, 8): neue Form von `defineMainPlugin`, `core-activation.ts`, Fassade der Beiträge, die vier Haupt-Teile, `core-glieder.test.ts`.
- d) **Host mit `activation.events`** (Schritt 7 ohne Register): Manifest-Feld, `activation.ts`, `run.ts`/`events.ts`, `reload_extension` sofort.
- e) **`name-conflict` Haupt** (Schritt 7, Register): `user-register.ts`, `host-order.ts`, `extension-host-parts.ts`.
- f) **Messung** (Schritt 9) und Doku (Schritt 10): `scripts/measure/measure-start.mjs`, Werte im Kommentar.

### Messweg Startzeit (Kriterium 5)

Wie performance/03 misst:
- `createStartReport` (`src/main/diagnostics/start-report.ts`) schreibt beim ersten Fenster eine JSON-Zeile `operation: 'start'` mit `ready`, `window`, `first-paint` und `usable` in `main.log`, in Millisekunden ab `performance.timeOrigin` des Hauptprozesses.
- `main.log` liegt unter `app.getPath('logs')`: unter Windows und Linux `<user-data-dir>/logs/main.log`, unter macOS `~/Library/Logs/Minimap/main.log` (dort nach `at` filtern).
- „Bedienbar“ heißt auf der Startseite: die Liste der Umgebungen ist geladen und gezeichnet.
- Bisher lag kein Skript im Repo: Das von 03 lag in `/tmp`, das von 05 unter `artifacts/`. Ab 19 gibt es genau eines, `scripts/measure/measure-start.mjs`; spätere Messungen (36) nutzen es mit eigenen `--out` und eigenem Ordner unter `artifacts/`.

Festgelegt:
1. **Zwei Bauten derselben Art** (`electron-vite build`, wie `npm run build`, nicht der E2E-Bau mit Fakes):
   - Vorher: `git worktree add ../mm-19-vorher <merge-base mit main vor dem ersten Commit von 19>`, `node_modules` als Junction, dort `npx electron-vite build --outDir <abs>/out-19-vorher`.
   - Nachher: im Worktree `npx electron-vite build --outDir out-19-nachher`.
   - Beim Aufräumen die Junction zuerst mit `rmdir` lösen, dann `git worktree remove` (Memory „Junction vor worktree remove“).
2. **Ein Lauf:** `npx electron <out>/main/index.js --user-data-dir=<tmp>/start-<bau>-<n>`, jedes Mal ein frisches Profil, alle Kern-Erweiterungen an (Vorgabe ohne Eintrag in `pluginSwitches`, 37).
   - Warten, bis `main.log` eine Zeile `start` hat (höchstens 60 s), dann den Prozessbaum beenden (Windows `taskkill /T /F`).
   - Ein Lauf ohne Zeile zählt als gescheitert und wird wiederholt, nicht gewertet.
3. **Folge:** Je Bau ein Aufwärmlauf, der verworfen wird (kalter Dateicache, 03: 790 statt etwa 400 ms). Danach abwechselnd V, N, V, N … je 5 gewertete Läufe.
4. **Wertung:** Median je Abschnitt und Bau. Maßgeblich ist `usable` (Ende der Zeile, bedienbar); bestanden mit `Median(nachher) ≤ 1,05 × Median(vorher)`. Alle vier Abschnitte und die Rohwerte kommen in den Kommentar, dazu Rechner, System, Commit beider Bauten und die freie Last.
5. **Ruhe:** keine anderen schweren Läufe nebenher (kein `check`, keine E2E, keine Schreiber). Vorher freien Speicher und Kerne messen (AGENTS.md). Ist die Spanne der fünf Vorher-Werte größer als 10 % ihres Medians (05: Sekunden unter Last unter Windows), gibt es 10 statt 5 Paare; streut es dann noch, steht das im Kommentar, und das Kriterium bleibt offen. Es wird nicht umgedeutet.
6. **Szenario:** die Startseite, wie 03. Das erste Fenster ist immer sie; ein Fenster mit Ordner stellt die App beim Start nicht wieder her. Die Haupt-Teile liegen auf diesem Weg (`routeAll` zwischen `ready` und `window`). Die Startseite fragt `sessions.overviews` und damit `ownSessions`, startet die Inbox also womöglich noch vor `usable` (siehe Risiken).
7. `scripts/measure/measure-start.mjs --out=<vorher> --out=<nachher> [--runs=5]` macht 2 bis 5 und schreibt JSONL nach `artifacts/start-<ticket>/` (Vorgabe `start-19`, Schalter `--name=<ticket>`). Es ist reine Messhülle wie die übrigen unter `scripts/measure/` und gehört nicht zur Suite.

### Tests

| Datei | Projekt | Was |
|---|---|---|
| `tests/unit/shared/plugins/parts-by-id.test.ts` (neu) | node | Typtests mit `@ts-expect-error`: fehlender Schlüssel, überzähliger, doppelter (TS1117). `inPluginOrder` liefert für einen umgestellten Satz die Folge von `corePlugins`. |
| `tests/unit/main/ipc/plugins/core-activation.test.ts` (neu) | node | Probe mit `provides`-Zähler: Nach `start` ist `provides` 0-mal gelaufen, und der Kanal ist angemeldet (`routeHarness`). Die erste Anfrage aktiviert genau einmal, zuerst die Teile aus `uses`. `routes` mit einem fremden Kanal → `load-failed`, die Anfrage bekommt `not-running`, `switch` gleicht ab. Fassade: `running`/`keepsAlive`/`tray` neutral ohne Start; `environmentOpened`, `ownSessions`, `agentDelivery` und `reviewInbox` starten. Abschalten vor dem Start baut nichts. |
| `tests/unit/main/ipc/plugins/core-context.test.ts` (neu) | node | Kriterium 4: Eine Kern-Probe hört in `provides` mit `api.events.on('ticket.moved')` und liest mit `since`; dieselbe Folge wie die Nutzer-Probe in `extension-events-round-trip.test.ts`. Abschalten beendet das Abo. |
| `tests/unit/main/adapters/electron/core-connection.test.ts` (neu) | node | Kanalpaar mit `channelMain`, Art `extension-host`, `hello`/Build, wird nicht getrennt (Frage 3). |
| `tests/unit/main/ipc/plugins/{define,probe,uses,switch,contributions}.test.ts` | node | auf die neue Form; `uses` startet in Folge bei Gebrauch statt beim Start |
| `tests/unit/main/ipc/plugins/{system-monitor,inbox,canvas,worktrees}.test.ts` | node | auf die neue Form; je ein Fall „vor dem ersten Aufruf kein Dienst“ (Inbox: kein Journal geöffnet) |
| `tests/unit/main/ipc/routes/coverage.test.ts` | node | unverändert grün: Jeder Kanal hat einen Handler (den Stellvertreter) |
| `tests/unit/renderer/src/plugins/{define,switch,system-monitor,inbox,worktrees,slots}.node.test.ts` | renderer-node | ohne `commands`; `opens` öffnet `monitor`; Folge der Behälter aus `corePlugins`; Typtest: `opens` nimmt eine eigene Seite oder `{ settings: true }`, eine fremde Seite scheitert (`@ts-expect-error`) |
| `tests/unit/shared/plugins/registry.test.ts` | node | `opens` auf unbekannte Seite → `checkedPlugins` wirft `plugin-opens:` |
| `tests/unit/shared/extension-api/manifest.test.ts` | node | `mit-aktivierung.json` gültig; `aktivierung-unbekannt.json` → Pfad `activation.events.0` |
| `tests/unit/extension-host/run.test.ts` und neu `activation.test.ts` | node | Ohne Auslöser keine Aktivierung; erster `called` aktiviert (mit `uses` zuerst, Frist → `load-failed`); Ereignis aus `activation.events` aktiviert, und der Handler bekommt genau dieses Ereignis; `catchUp` aktiviert ebenso |
| `tests/unit/main/ipc/extension-events-round-trip.test.ts` | node | Proben mit `activation.events: ['ticket.moved']` bzw. `['ext.<id>.…']`; dieselben Erwartungen |
| `tests/unit/main/ipc/plugins/{extension-host,user-extensions-host,extension-tools}.test.ts` | node | `name-conflict` im Hauptprozess (Frage 4); `reload_extension` aktiviert sofort |
| `tests/lint/zone-der-erweiterungen.test.ts` | lint | Listen als Satz erkannt; neue Dateien in der Zone `plugin-host-main` |
| `tests/lint/typenpaket.test.ts` | lint | neu geschrieben, falls `ExtensionManifest` im Paket steht; Erlaubnisliste aus 34 ohne neue Datei |
| `tests/lint/core-glieder.test.ts` (neu) | lint | Kriterium 7: `ALLOWED` je Kern-Erweiterung; ein Zugriff auf ein nicht erlaubtes Glied (Probe-Quelltext im Test) scheitert, ein Eintrag ohne `reason` scheitert, jedes erlaubte Glied wird genutzt (kein toter Eintrag) |
| `tests/unit/main/ipc/plugins/user-register.test.ts` (neu) | node | Kriterium 8: `registerUserExtensions` mit einer Nutzer-Probe, deren Name im Kern steht (`name-conflict`), und einer zweiten ohne Kollision (eingetragen); wirft nie; Folge Nutzerdaten → Ordner |

Kein neuer Fake außer dem Kanalpaar des Kerns in `compose-fakes.ts`.

### Prüfbefehle für den Umsetzer

- Typprüfungen, inkrementell wie `npm run typecheck`:
  - `npx tsc --noEmit --incremental --tsBuildInfoFile .tsbuildinfo/node.tsbuildinfo -p tsconfig.node.json`
  - `node --max-old-space-size=4096 node_modules/vue-tsc/bin/vue-tsc.js --noEmit --incremental --tsBuildInfoFile .tsbuildinfo/web.tsbuildinfo -p tsconfig.web.json`
  - `npx tsc --noEmit --incremental --tsBuildInfoFile .tsbuildinfo/e2e.tsbuildinfo -p tests/e2e/tsconfig.e2e.json`
- Tests:
  - `npx vitest run --project node tests/unit/shared/plugins tests/unit/shared/extension-api tests/unit/main/ipc/plugins tests/unit/main/ipc/routes/coverage.test.ts tests/unit/main/ipc/extension-events-round-trip.test.ts tests/unit/extension-host tests/unit/main/adapters/electron tests/unit/main/app`
  - `npx vitest run --project renderer-node tests/unit/renderer/src/plugins tests/unit/renderer/src/composables`
  - `npx vitest run --project dom tests/unit/renderer/src/components/frame`
- Lint: `npx vitest run --project lint tests/lint/zone-der-erweiterungen.test.ts tests/lint/typenpaket.test.ts tests/lint/core-glieder.test.ts`, `npx oxlint`, `npm run quality:change` (tote Exporte, Grenzen, Kreise).
- Greps:
  - `@unstable` in `src/` (leer)
  - `MainPartsOf|RendererPartsOf` in `src/` und `tests/` (leer)
  - `useSidebarActions` in `src/renderer/src/plugins/` (leer)
  - `parts` als Wort in `docs/howto/neue-kern-erweiterung.md` (nur noch „`core` intern“)
- E2E: `npm run build:e2e`, dann `node tests/e2e/run.mjs --affected` (zieht wegen `src/main` die ganze erste Stufe, etwa 7 min parallel).
- Messung nach dem Messweg, allein auf dem Rechner.

### Doku

- `docs/breaking-changes.md`, §Erweiterungs-API, neuer Absatz (Brüche dieses Tickets: `activation.events` für Nutzer-Erweiterungen, Kontextobjekt und `opens` für Kern-Erweiterungen, `name-conflict` im Host), Skizze:
  > **Kern-Erweiterungen auf API v1, Start beim ersten Gebrauch** (erweiterungen/19, Stand <Datum>):
  > - Kern-Erweiterungen bekommen im Haupt-Teil ein Kontextobjekt `{ api, own, closes, used, core }`. `api` ist die API v1 (`createExtensionApi`) über eine Verbindung im Prozess der Art `extension-host`, mit `events.on/since` wie bei Nutzer-Erweiterungen. `core` sind die Teile des Kerns, `@internal`, nicht im Typenpaket.
  > - `parts`/`@unstable` und die Fabriken der Fensterbefehle entfallen. Ein Befehl, der eine eigene Seite öffnet, nennt sie mit `opens` (`PluginOpens`: eigene Seite oder `{ settings: true }` für den eigenen Abschnitt in den Einstellungen).
  > - `provides(context)`, `routes(router, context, own)`; `contributes` ist ein Satz von Funktionen mit `own` als erstem Argument.
  > - Haupt-Teile starten beim ersten Aufruf ihres Bereichs oder bei einem auslösenden Beitrag (`environmentOpened`, `ownSessions`, `agentDelivery`, `reviewInbox`), nicht mehr mit `routeAll`.
  > - `mainPlugins` und `rendererPlugins` sind Sätze nach `id`; die Folge gibt `corePlugins`.
  > - Nutzer-Erweiterungen: Ein Haupt-Teil aktiviert im Host erst beim ersten `ext.call` oder beim ersten Ereignis aus dem neuen Feld `activation.events` des Manifests. Weg für bestehende Erweiterungen: Wer in `activate` Ereignisse abonniert oder `files.poll` startet, nennt die Ereignisse unter `activation.events` (etwa `environment.opened`), sonst läuft er erst beim ersten Aufruf.
  > - Ein Name, der schon im Register steht, schaltet nun auch den Haupt-Teil im Host ab (`name-conflict`, 25). Der Hauptprozess trägt Nutzer-Erweiterungen über `registerUserExtensions` ein; der Grund steht jetzt auch in `user-extensions.list`, im Ereignis `extension.disabled` und in `extension_status`. Der Satz aus 25 „Setzen tut ihn nur das Fenster; `user-extensions.list`, `extension.disabled` und `extension_status` tragen ihn bis auf Weiteres nie (siehe 19/35)“ wird dabei ersetzt durch: „Fenster und Hauptprozess setzen ihn aus demselben Register; `user-extensions.list`, `extension.disabled` und `extension_status` tragen ihn (erweiterungen/19).“
- `docs/howto/neue-kern-erweiterung.md`:
  - Absatz 2: „drei Listen derselben Folge“ wird „`corePlugins` und zwei Sätze nach `id`“.
  - Schritt 3: neue Form; `core` statt `parts`, Ports unter `core.ports`.
  - Schritte 4 und 6: Satz nach `id`.
  - Schritt 5: ohne Fabriken, `opens`.
  - Abschnitt „API v1 und Nutzer-Erweiterungen“: erster Satz neu, Kern und Nutzer haben dieselbe `api`.
  - Regeln „Erst erklären, dann starten“: Auslöser und neutrale Beiträge.
  - „Grenzen“: `parts` → `core`.
- `docs/erweiterungs-api.md`:
  - Z. 137: Der Satz „Haupt-Teile aktivieren beim Start des Hosts, nicht erst beim ersten Gebrauch (eigenes Ticket)“ wird ersetzt durch die Auslöser `ext.call` und `activation.events`; Frist und `uses` bleiben.
  - Die Tabelle des Manifests bekommt eine Zeile `activation`.
  - Z. 77: auch für Haupt-Teile.
- `.scratch/erweiterungen/specs/architektur.md`:
  - §4: `name-conflict` setzt auch der Hauptprozess (`registerUserExtensions`), Kopf von `host-order.ts` ohne den Hinweis aus 25.
  - §2: Haupt-Teil mit `provides(context)` und `core`; der Kommentar zu den drei Listen wird zu „Sätze nach `id`“.
  - §4 „Erst erklären, dann starten“: Stellvertreter-Routen, Auslöser, `activation.events`.
- `GLOSSARY.md` **Kern-Erweiterung**: Der Satz „nutzt heute noch `parts` … statt der API v1“ wird zu „nutzt die API v1 wie Nutzer-Erweiterungen und dazu intern `core` (`@internal`); ihr Haupt-Teil läuft im Hauptprozess und startet beim ersten Gebrauch“.
- `docs/architecture.md`, Zeile `src/main/ipc/`: „gestartet von `routeAll`“ wird zu „angemeldet von `routeAll`, gestartet beim ersten Gebrauch (`core-activation.ts`)“.

### Gemeinsame Dateien

- Angefasst:
  - `src/main/ipc/routes/all.ts`: zwei Zeilen (`inPluginOrder`, `coreApi`).
  - `src/main/ipc/plugins/contributions.ts`: `addLazy` und das Überspringen nicht gestarteter Teile.
  - `mainPlugins` und `rendererPlugins`: Umbau zu Sätzen. Konflikt mit 30–32, die Einträge hinzufügen; 19 vor ihnen mergen.
- Nicht angefasst:
  - `compose.ts`: die Verbindung kommt über `AppParts.coreApi` aus `host-parts.ts`.
  - `src/renderer/src/frame/plugin-slots.ts`
  - `corePlugins`: bleibt Tupel mit `checkedPlugins` aus 23.
- Weiter geteilt:
  - `src/main/ipc/plugins/define.ts`, `switch.ts` und die Tests aus 34 (nach 34).
  - `contributions.ts` mit 26 (Fähigkeiten ersetzen `agentDelivery`/`reviewInbox`; 26 ist von 19 blockiert und übernimmt die Fassade).
  - `host-order.ts` und `app/extension-host-parts.ts` mit 25 (`registerPlugins`) und 35.
  - `src/main/ipc/plugins/user-register.ts` mit 28: 28 ruft `registerUserExtensions` für Menü und Kürzel, ändert sie aber nicht in ihrer Form.
  - `tests/lint/core-glieder.test.ts` mit 30, 31, 32 und 36: sie ergänzen je Eintrag mit Grund in `ALLOWED`; 38 baut Einträge ab.
  - `scripts/measure/measure-start.mjs` mit 36 (Wiederverwendung, keine Änderung nötig außer `--name`).
  - `src/extension-host/run.ts` mit 35.
  - `docs/breaking-changes.md`, `docs/erweiterungs-api.md`, `architektur.md` §2/§4, `GLOSSARY.md` und `packages/extension-api/types/**` mit 23, 25 und 34.

### Risiken

- **Die Inbox startet womöglich doch beim Start.** Die Startseite fragt `sessions.overviews`, und damit `ownSessions`, was die Inbox auslöst. Dann verschiebt sich ihre Arbeit von vor `window` nach vor `usable`, und das Kriterium 5 entscheidet die Messung. Rückfall: `ownSessions` liest vor dem Start nur die Kennungen aus dem Journal (leicht, ohne Koordinator). Nur mit Rückmeldung, weil es die Inbox teilt.
- **Synchrone Aktivierung im Hauptprozess.** Ein Stellvertreter, der `provides` synchron baut, blockiert die erste Anfrage so lange wie heute der Start. Ein asynchroner Import der Teile (eigene Chunks) bleibt aus: `reviewInbox` und das Nachholen offener Ordner bräuchten sonst Warten.
- **Verbindung im Prozess:** Der Strom wird serialisiert (Kosten je Aufruf, klein). Die Aufsicht des Hosts darf die Kern-Verbindung nicht für den Host halten (Cursor, `slow-consumer`-Zählung); darum eigene `ConnectionIpc` und eigenes `serve`.
- **Späte Fehlschläge:** Ein Fehler, der heute beim Start im Protokoll stand, steht jetzt beim ersten Gebrauch. Der Schalter zeigt „fehlgeschlagen“ erst dann. E2E, die einen Fehlschlag beim Start erwarten, gibt es nicht (Grep `load-failed` in `tests/e2e`: prüfen).
- **Bruch für Nutzer-Erweiterungen**, die in `activate` hören oder pollen, ohne `activation.events` zu nennen. Eingetragen in `breaking-changes.md`; die Vorlage `packages/extension-api/template/extension.json` bekommt kein Feld (eine Seite braucht es nicht).
- **Messung unter Windows:** Die Streuung unter Last (05) kann +5 % überdecken; siehe Messweg Punkt 5.
- **Zeilen:** `define.ts` (Main) hat 232 Zeilen, die Aktivierung zieht nach `core-activation.ts`. `run.ts` hat 200 Zeilen, nach `activation.ts`. Unter 400.

### Entschiedene Fragen (Nutzer, 2026-12-18)

Vom Nutzer am 2026-12-18 nach dem Review der Pläne entschieden, jeweils nach Empfehlung. Die Verweise „Frage N“ im Plan zeigen hierher.

1. **Was heißt „intern“ für `parts`?** **Entschieden (Nutzer, 2026-12-18):** (a) Kontext `{ api, own, closes, used, core }`. `core` ist intern (`@internal`, nie im Typenpaket, nur `origin: 'core'`) und eine benannte Ausnahme von Q8, wie `trust-exemption` (32); der Nachtrag von `spec.md` nennt sie.
   - Damit `core` nicht unbemerkt wächst, begrenzt ein Lint-Test mit Erlaubnisliste, welche Glieder von `core` jede Kern-Erweiterung nutzen darf: `tests/lint/core-glieder.test.ts` mit `ALLOWED: { readonly [id: string]: readonly { member: string; reason: string }[] }`, nach dem Muster der Erlaubnisliste aus 34 (`tests/lint/typenpaket.test.ts`). Der Test liest je Haupt-Teil unter `src/main/ipc/plugins/<id>/` die Zugriffe auf `core.<glied>` (auch zerlegt: `({ core: { glied } })`) und scheitert bei jedem Glied, das für diese `id` nicht in `ALLOWED` steht, und bei einem Eintrag ohne `reason`. Ein neues Glied gibt es nur mit Eintrag und Begründung; 30, 31, 32 und 36 pflegen ihre Einträge.
   - Startwerte von `ALLOWED` (aus den Befunden oben): `system-monitor`: `processMetrics`, `systemProcesses`, `terminals`, `registry`; `canvas`: `images`, `scopeOf`; `worktrees`: `worktrees`, `worktreeHeld`, `shell`; `inbox`: die Glieder, die `provideInbox` heute aus `parts` liest (Provider, Terminals, Git, Journale, Sessions; beim Umsetzen am Code ablesen, `inbox/index.ts:49-72`). Jeder Grund nennt, warum die API v1 (Q21) es nicht deckt (PTY, Provider-Port, rohes Git o. ä.).
   - Das Folgeticket [38](38-glieder-von-core-in-die-api-heben.md) hebt Glieder von `core` in die API, wo es geht.
   - Verworfen: (b) die API v1 so erweitern, dass die vier ohne `core` laufen (widerspricht Q21, sprengt das Ticket); (c) nur die Inbox mit `core` (am Code geht das nicht).
2. **Wie erfährt der Host das „erste abonnierte Ereignis“, bevor `activate` lief?** **Entschieden (Nutzer, 2026-12-18):** (a) neues Feld `activation.events` im Manifest; ohne Feld aktiviert ein Haupt-Teil nur beim ersten `ext.call`. Das ist ein Bruch und steht mit Weg in `docs/breaking-changes.md` (siehe Doku). Q17 gilt so für alle, Q27 erlaubt den Bruch vor der Veröffentlichung. Verworfen: (b) ohne Feld sofort beim Start des Hosts; (c) beim ersten sichtbaren Ereignis.
3. **Darf die Verbindung des Kerns wegen `slow-consumer` getrennt werden?** **Entschieden (Nutzer, 2026-12-18):** (a) Nein, wie ein Fenster. Sie liegt im selben Prozess; ein langsamer Handler eines Kern-Haupt-Teils ist ein Programmierfehler, den Tests finden. Verworfen: (b) Trennen mit `catchUp` wie der Host.
4. **`name-conflict` im Hauptprozess (aus 25, Offen 1 dort).** **Entschieden (Nutzer, 2026-12-18):** (a) hier in 19, Schritt 7. Es gibt **eine** gemeinsame Funktion für das Register im Hauptprozess: `registerUserExtensions(manifests)` in `src/main/ipc/plugins/user-register.ts`. Sie ruft `registerPlugins(corePlugins, manifests.map(manifestToPlugin))` aus 25 und gibt `{ plugins, failed }` zurück; `hostOrder` startet nur die eingetragenen, `failed` (mit `name-conflict` oder `invalid-manifest`) geht in `user-extensions.list` und `extension.disabled`. 28 nutzt dieselbe Funktion für Menü und Kürzel, statt ein eigenes Register zu bauen. Verworfen: (b) in 35.
5. **Kontext für Renderer-Teile des Kerns.** **Entschieden (Nutzer, 2026-12-18):** (a) erst, wenn ein Renderer-Teil ihn braucht. Heute nutzt keiner die API; die Fabrik fällt mit `opens` weg, und ein ungenutztes Kontextobjekt meldet fallow als toten Code. Kriterium 1 gilt im Renderer so: Vor dem Gebrauch läuft kein Code außer der Beschreibung (Seiten mit `load`, Behälter erst mit dem Ordner, keine Fabriken). Verworfen: (b) schon jetzt `{ api, own }` über `usePluginScopes`.

### Abweichungen vom Ticket

- Kriterium 1 nennt `lazyExtension`: Der Kern nutzt `createExtensionApi` wörtlich, `lazyExtension` aber nicht. Dessen Form (`activate`/`commands`/`pages`/`handlers` eines Bündels mit Standard-Schemas) passt nicht zu `router.area` mit Verbindung je Aufruf. Dasselbe Prinzip (einmal starten, Fehler als `load-failed`, `own` endet mit dem Abschalten) liegt in `core-activation.ts`.
- Kriterium 1, Renderer: kein Kontextobjekt, solange niemand es nutzt (Frage 5).
- Kriterium 6 entfällt nicht. Die drei Listen bleiben (Prozessgrenze), zwei davon werden Sätze nach `id`. Prüfweg ist der Typtest *und* der Grep.
- `name-conflict` im Host (aus 25) kommt dazu (Frage 4, Kriterium 8), als eine gemeinsame Funktion `registerUserExtensions`, die 28 mitnutzt.
- Kriterium 7 (Erlaubnisliste für `core`) kam mit dem Review der Pläne am 2026-12-18 dazu (Frage 1).
- `scripts/measure/measure-start.mjs` ist neu, damit die Messung wiederholbar ist; es gehört nicht zur Suite.

## Comments

2026-12-18: Review der Pläne eingearbeitet (Entscheidungen des Nutzers, siehe spec.md Nachtrag). Status `ready-for-agent`; Fragen 1–5 nach Empfehlung entschieden; neu Kriterien 7 (`core-glieder`) und 8 (`registerUserExtensions`), `PluginOpens` mit `{ settings: true }`, Commits in Phasen; Blocked by um 34 ergänzt.

2026-12-19 (Umsetzung, Subagent, Branch `erweiterungen/19-api-v1-lazy`): Phasen a, c, d, e und das Messskript aus f umgesetzt; Phase b (Verbindung im Prozess und Kontextobjekt `{ api, own, closes, used, core }`) **nicht** umgesetzt. Kriterien nicht abgehakt.

- **a) Teile nach `id` + `opens`:** `src/shared/plugins/parts-by-id.ts` (`inPluginOrder`, `InPluginOrder`, `IdsOf`), `mainPlugins`/`rendererPlugins` als Sätze nach `id` (`MainPartsById`, `RendererPartsById`), `orderedMainPlugins` für `routeAll`. `PluginOpens` an Menü- und UI-Befehlen; `checkedPlugins` meldet `plugin-opens:<id>:<befehl>` (unbekannte Seite, und `{ settings: true }` bis 29). `RendererPlugin.commands` und die Fabrik des Systemmonitors sind weg; die Handler baut `opensCommands` in `composables/use-plugin-scopes.ts` (dort `useSidebarActions`, nicht unter `plugins/`).
- **c) Start beim ersten Gebrauch im Hauptprozess:** `src/main/ipc/plugins/core-activation.ts` (Stellvertreter-Routen je Bereich aus `plugin.contract`, `recordingRouter`, Fassade `lazyContributions`). `mainPluginStarter.start` meldet nur Stellvertreter an; `activate` startet erst `uses`, dann `provides`/`routes`/`contributes`. Wirft es: Bereich endet, Anfrage `Failed('not-running')`, `onFailed` → `switch.ts` setzt `load-failed` und gleicht ab (in einer Mikroaufgabe nach der Anfrage). Die Fassade ist der eine Eintrag im Behälter (kein zweites `add`), darum je Ordner genau ein `environmentOpened`; `contributions.add` kopiert die Beiträge nicht mehr (sonst löste der Getter `reviewInbox` beim Kopieren aus). `MainContributions.reviewInbox` darf `undefined` sein.
- **Kriterium 7:** `tests/lint/core-glieder.test.ts` mit `ALLOWED` je Kern-Erweiterung und Grund; Fall mit Probe-Quelltext, toter Eintrag scheitert.
- **d) Host:** Manifest-Feld `activation.events` (Katalog des Kerns, eigene `ext.<id>.*` aus `events`, `ext.<id>.*` aus `uses`; sonst `activation.events.<n>`), Fixtures `gueltig/mit-aktivierung.json`, `ungueltig/aktivierung-unbekannt.json`. `src/extension-host/activation.ts`: bereitlegen ohne Start, Auslöser je Ereignis, erst `uses` derselben Gruppe, Frist `HOST_ACTIVATE_MS`, Fehlschlag `load-failed`, Puffer des auslösenden Ereignisses und der Ereignisse während `activate` (ohne Doppel). `run.ts`: `called` aktiviert vorher; `catchUp` aktiviert über die Auslöser.
- **e) Register:** `registerUserExtensions` in `src/main/ipc/plugins/user-register.ts` (je Instanz gegen den Kern, wirft nie); die Aufsicht (`extension-host.ts`) setzt `name-conflict` als Fehlschlag (meldet `extension.disabled`, steht in `user-extensions.list` über `failures`), `hostOrder` bekommt nur Eingetragene. Satz aus 25 in `docs/breaking-changes.md` ersetzt, `architektur.md` §4 und `erweiterungs-api.md` nachgezogen.
- **f) Messung:** `scripts/measure/measure-start.mjs` nach dem Messweg (Aufwärmlauf, abwechselnd, Median, `spread`, `passed`). **Nicht gemessen:** Auf dem Rechner liefen parallel andere Umsetzer (75 node/electron-Prozesse, 12–17 GB frei von 63,5 GB, 22 Kerne); die Ruhe aus Punkt 5 war nicht gegeben. Befehl: Vorher-Bau aus der Merge-Base mit `main` (oder `c88b12208` für nur 19) in eigenem Worktree mit `node_modules`-Junction, `npx electron-vite build --outDir <abs>/out-19-vorher`; nachher `npx electron-vite build --outDir out-19-nachher`; dann `node scripts/measure/measure-start.mjs --out=<abs>/out-19-vorher --out=out-19-nachher --runs=5`; Werte aus `artifacts/start-19/summary.json` hier eintragen.

Abweichungen vom Plan:
- Phase b fehlt: kein `core-connection.ts`, kein `core-context.ts`, kein `coreApi`; Kern-Haupt-Teile bekommen weiter `(parts, used, scope)` statt `provides(context)`. Damit sind Kriterium 1 (Teil „Kontextobjekt über `createExtensionApi`“) und Kriterium 4 offen. Grund: Umfang; offene Punkte für b: Die Routen `extension-events` erkennen den Absender an der Art `extension-host` und suchen die `id` unter den Teilen des Hosts (`inHost`), und `onSlowConsumer` in `extension-host-parts.ts` schreibt jede Verbindung der Art `extension-host` dem Host zu. Eine Kern-Verbindung derselben Art braucht dort eine Unterscheidung.
- `core-glieder` liest die erklärte Schnittstelle hinter `parts: <Name>` (Glieder und `ports.<port>`), nicht Zugriffe `core.<glied>`: Der Name `core` kommt erst mit b; die Schnittstelle begrenzt per Typ, was ein Teil bekommt, auch bei `...parts`. Startwerte am Code abgelesen (Canvas braucht auch `files`, `registry`, `log`; Systemmonitor `scopes`, `log`).
- `reload_extension` aktiviert nicht sofort: Dazu müsste `extension-host.parts` je Teil „sofort“ tragen (Vertrag); Ladefehler erscheinen jetzt beim ersten Gebrauch.
- `registerUserExtensions` registriert je Instanz gegen den Kern (dieselbe `id` in Nutzerdaten und Ordner kollidierte sonst); die Aufsicht übernimmt nur `name-conflict`, ein ungültiges Manifest meldet weiter der Lader.
- `{ settings: true }` gibt es im Typ, `checkedPlugins` lehnt es bis 29 ab (wie geplant); `opensCommands` baut dafür noch keinen Handler (32).
- Kern-Teile ohne Vertrag und ohne Beiträge können nicht mehr starten (kein Auslöser); heute hat jede Kern-Erweiterung einen Vertrag.

Prüfungen (mit `MINIMAP_TEST_WORKERS=2/3`): `tsc -p tsconfig.node.json`, `vue-tsc -p tsconfig.web.json`, `tsc -p tests/e2e/tsconfig.e2e.json` grün; Unit `node` (extension-host, main/ipc/plugins, main/app, main/ipc/routes, Rundlauf, shared/extension-api, shared/plugins) grün bis auf das bekannte `extension-trust.test.ts` (EPERM symlink); `renderer-node` plugins und `use-plugin-scopes` grün; Lint `zone-der-erweiterungen`, `typenpaket`, `core-glieder` grün; oxlint auf den geänderten Dateien grün. Nicht geprüft: `npm run check`, `quality:change` (fallow), `dom`-Tests des Rahmens, E2E, Probe „Entfernen“ aus 22 (noch nicht gemergt), Startzeit.

Nachtrag (derselbe Lauf, nach Durchsicht):
- Die Vorlage `packages/extension-api/template/extension.json` bekommt `activation.events: ["ticket.moved"]` (Abweichung vom Plan „kein Feld“): ihr Haupt-Teil hört in `activate` auf `ticket.moved` und liefe sonst nie.
- **E2E-Risiko, nicht geprüft:** `fixtures/erweiterungen/absturz-probe` (Haupt-Teil stürzt beim Laden ab) startet ohne Auslöser nicht mehr; `tests/e2e/jobs/16-minimap-einstellen/erweiterung-abgestuerzt.e2e.mjs` erwartet den Absturz nach dem Öffnen der Liste. Weg: der Probe einen Vertrag oder ein `activation.events` geben, das die Journey nach dem Start des Hosts auslöst (etwa `environment.opened` durch erneutes Öffnen des Ordners).
- Die Inbox startet sehr wahrscheinlich schon vor `usable`: `sessions` fragt `pluginSessions` (= `contributions.ownSessions`, `compose.ts:247`), und die Startseite listet Sessions. Den Rückfall des Plans (nur Kennungen lesen) habe ich nicht gebaut; das entscheidet die Messung.
- Das Tor im Host schließt bei einem Fehlschlag (kein Puffer mehr); `tests/unit/extension-host/activation.test.ts` neu. Frist des Aufrufs (`callMs` 30 s) liegt über `HOST_ACTIVATE_MS` (10 s): Der erste Aufruf mit Start läuft nicht vorher ab.
- Hinweis für 28: `registerUserExtensions().plugins` kann dieselbe `id` zweimal tragen (Nutzerdaten und Ordner). Kriterium 8: kein Fall in `user-extensions-host.test.ts`; Erweiterungen ohne Haupt-Teil trägt der Hauptprozess nicht ein (für sie setzt weiter das Fenster den Grund).
- Offen aus der Durchsicht: `contributes` als statischer Satz (Plan Schritt 4). Die Fassade bietet heute alle Schlüssel an; scheitert der Start, antwortet `agentDelivery` mit `uncertain` statt „keine Zustellung“, und eine zweite Kern-Erweiterung mit `contributes` vor der Inbox gewönne `find`. Heute hat nur die Inbox `contributes`.
- `inPluginOrder` lässt zur Laufzeit fehlende Teile weg (Tests, die `corePlugins` durch eine Probe ersetzen, etwa `plugin-area.test.ts`; vorher `TypeError` beim Laden). `dom` `components/frame`: grün bis auf Hook-Timeouts unter Last (`EnvironmentView.keys/narrow/ribbon/drawer`, `plugin-area` im ersten `beforeEach` mit `vi.resetModules`), bekannt; nicht auf ruhigem Rechner wiederholt.

2026-12-19 (Nachlauf, derselbe Subagent und Branch): Phase b nachgeholt. Kriterien nicht abgehakt.

- **Verbindung im Prozess:** `src/main/adapters/electron/core-connection.ts` (`coreConnectionIpc(channel)`, Kanalpaar ohne Prozess, verbindet beim ersten `connect`, reicht einem späten `router.serve` die offene Verbindung nach). Eigenes `serve` in `extension-host-parts.ts` (ohne `opened`, auch im abgesicherten Start), erst bei der ersten Anfrage der API, damit der Start nichts mehr liest als vorher. Eigene Erkennung: `OpenedStream.core` und `Connection.core`; der Rahmen-Server gibt ihr die Kennung `core-<n>` (ein zweites `serve` zählte sonst wieder `extension-host-1`) und kein `disconnect` (Frage 3: nie `slow-consumer`), `onSlowConsumer` zählt sie nie für den Host, und `extension-events` beantwortet einen Absender mit `core` nicht über `inHost` (Kern-Erweiterungen haben keine eigenen Ereignisse im Manifest). `AppParts.coreConnection` (Electron: `MessageChannelMain`, Fakes: `channelMain`), `coreApi` über `extensionHostParts(...).routes` an `routeAll` und `switchMainPlugins`.
- **Kontextobjekt:** `src/main/ipc/plugins/core-context.ts`: `{ api, own, closes, used, core }`, `api` aus `createExtensionApi` über einen `Transport`, der erst bei der ersten Anfrage verbindet (die Aktivierung ist synchron, die Begrüßung nicht; `boot` gibt der Kern). `api` entsteht beim ersten Zugriff und endet mit dem Bereich (Abschalten beendet die Abos); ohne `coreApi` (Tests) scheitert erst der Zugriff.
- **Neue Form:** `provides(context)`, `routes(router, context, own)`, `contributes` als Satz von Funktionen mit `own` vorn; Typparameter `Core` statt `Parts`. Die Fassade der Beiträge bietet nur die Schlüssel aus `contributes` (der offene Punkt aus der Durchsicht ist damit erledigt). Die vier Haupt-Teile sind umgezogen (`CoreContext<…Core>`).
- **Kriterium 7:** `core-glieder` liest jetzt Zugriffe auf `core` (`core.<glied>`, `core.ports.<port>`, zerlegt in Variable und Parameter); geht `core` als Ganzes weiter (Spread, Argument, wie bei der Inbox), zählt jedes Glied der Schnittstelle aus `CoreContext<Name>`. Probe-Fälle für Zugriff, Zerlegen und Ganzes.
- **Absturz-Probe (E2E-Risiko):** `activation.events: ["files.changed"]`; die Journey `16-minimap-einstellen/erweiterung-abgestuerzt` ändert eine Datei im Ordner, bis der Hinweis auf den zweiten Absturz kommt (`waitUntil`, je Sekunde eine Änderung), und räumt sie danach weg.
- TS2375 in `core-activation.ts:86` (Meldung der IDE): mit `tsc -p tsconfig.node.json --noEmit` auf `22858bf1f` nicht nachvollziehbar (Exit 0); die Fassade ist inzwischen neu geschrieben, `reviewInbox` als Getter über `Object.defineProperty`.

Abweichungen: `compose.ts` bekommt eine Zeile (`core: parts.coreConnection`), weil `extensionHostParts` Build und `boot` kennt; `coreApi` kommt über `hostProcess.routes` ohne weitere Zeile. `api` als Getter statt beim Aktivieren gebaut. Kriterium 4 prüft `tests/unit/main/ipc/plugins/core-context.test.ts` mit echtem Router, Sink, Journal und Kanalpaar; Frage 3 `tests/unit/main/adapters/electron/core-connection.test.ts`.

Prüfungen des Nachlaufs (`MINIMAP_TEST_WORKERS=2`): `tsc -p tsconfig.node.json`, `vue-tsc -p tsconfig.web.json`, `tsc -p tests/e2e/tsconfig.e2e.json` grün; Unit `node` (main/ipc/plugins, main/adapters/electron, main/app, main/ipc/routes, main/page, extension-host, Rundlauf, frame-server) 1356 grün, rot nur das bekannte `extension-trust.test.ts` (EPERM symlink); `compose.test.ts` (nach dem späten `serve` des Kerns) und `git-panel-acceptance` (vorher Zeitüberschreitung unter Last) danach einzeln grün; Lint `zone-der-erweiterungen`, `typenpaket`, `core-glieder` grün; oxlint und ESLint auf den geänderten Dateien grün; Greps `@unstable`, `MainPartsOf|RendererPartsOf`, `useSidebarActions` unter `src/renderer/src/plugins/` leer. E2E: `npm run build:e2e`, dann `node tests/e2e/run.mjs --files=jobs/16-minimap-einstellen/erweiterung-abgestuerzt` grün (1 Fall, 1,3 min; Bau vor dem späten `serve`, das diese Journey nicht berührt). `npm run quality:change` (gegen die Merge-Base mit `main`) ohne Befund in der Ausgabe; CRAP nur geschätzt (ohne Coverage). Nicht gelaufen: `npm run check`, dom-Tests des Rahmens, übrige E2E. Ein versehentlich gestarteter Gesamtlauf (falsches Argument an `run.mjs`) wurde nach etwa sechs Fällen abgebrochen. Startzeit nicht gemessen: 18,0 GB frei, aber 83 node/electron-Prozesse anderer Sessions; die Ruhe aus Messweg Punkt 5 war nicht gegeben.

Nach Durchsicht: Canvas und Worktrees laufen in ihren Tests jetzt über den Schalter (Stellvertreter → aufzeichnender Router → echte Handler), wie Systemmonitor und Inbox. `core-glieder` scheitert, wenn `core` als Ganzes weitergeht und keine Schnittstelle hinter `CoreContext<Name>` in derselben Datei steht (Probe-Fall). Grep: keine E2E-Spec baut eine Erweiterung mit Haupt-Teil selbst. Offen bleiben: kein Kern-Teil liest `context.api` (die Verbindung öffnet sich in der App erst, wenn einer es tut; geprüft ist sie mit `MessageChannel` von Node, nicht mit `MessageChannelMain`), `reload_extension` aktiviert nicht sofort (Kriterium 3), kein Fall in `user-extensions-host.test.ts` (Kriterium 8). Web- und E2E-Typprüfung liefen vor dem späten `serve` in `extension-host-parts.ts` (nur Hauptprozess), die Typprüfung `node` danach.


2026-12-19 (Durchsicht Runde 1, derselbe Subagent und Branch). Kriterien nicht abgehakt.

- **Messweg (Kriterium 5):** `scripts/measure/measure-start.mjs` hat `--scenario=fresh|recent` und `--folder=<pfad>` (mehrfach). `recent` legt vor jedem Lauf `environments.json` mit zuletzt geöffneten Ordnern ins Profil (Vorgabe: das Repository); die Startseite fragt dann je Ordner `sessions.overviews` und damit `ownSessions`. `scenario` steht in `runs.jsonl` und `summary.json`. Nicht gemessen. Befehl: `node scripts/measure/measure-start.mjs --out=<abs>/out-19-vorher --out=<abs>/out-19-nachher --runs=5 --scenario=recent --name=19-recent`, daneben derselbe ohne `--scenario` (Startseite ohne Liste); Protokoll wie unter „Messweg Startzeit“, Punkte 1 bis 5.
- **Inbox vor dem ersten Gebrauch:** Ein Haupt-Teil kann für `ownSessions` mit `idle` eine Antwort vor dem Start geben (`defineMainPlugin`, `IdleContributions` in `core-activation.ts`); die Fassade fragt sie, solange der Teil nicht läuft, einmal je Start, und startet nichts. Die Inbox liest dafür nur die Sessions aus ihren Journalen (`inspect` des Ports, `inspectSessionIds`), ohne Zustellung, Host oder offenes Journal. Prüfweg: `inbox.test.ts` „die Übersicht der Startseite fragt ihre Sessions, ohne dass sie startet“ (kein `inboxHost`, `inspect` einmal) und `core-activation.test.ts` „mit einer Antwort vor dem Start (idle) …“. Die übrigen Fälle der Inbox starten sie über den Getter `reviewInbox` statt über `ownSessions`.
- **Zustellung, wenn die Inbox nicht startet:** `agentDelivery` gibt dann `undefined` (Typ `Promise<AgentDelivery> | undefined`), `localMessage` lehnt ab (`reject`) statt `unknown`. Prüfweg: `core-activation.test.ts` „startet die Zustellung nicht, gibt sie undefined …“.
- **Auslöser beim (Neu-)Start des Hosts:** `extension-host.parts` hat je Teil `start` (optional). Die Aufsicht setzt es (`startsAtOnce`) für Instanzen, deren Code in einem Host dieses Laufs schon lief (`enter`), für eben neu geladene (`forget`) und für die mit `environment.opened` in `activation.events`, wenn ein Ordner, für den es gälte, offen ist (aus einem Ordner seiner, aus den Nutzerdaten irgendeiner; `environmentOpen` in `extension-host-parts.ts` über `registry.environmentPages()` und `userExtensions.environmentOf`). Der Host startet sie gleich nach dem Bereitlegen, der Reihe nach, ohne dass ein Aufruf darauf wartet. Ein `environment.opened` von vor dem Host kommt nicht nochmal (wie vor 19). Prüfweg: `extension-host.test.ts` „Gleich starten statt beim ersten Gebrauch“ (3 Fälle), `extension-host-parts.test.ts` „wartet ein Haupt-Teil auf environment.opened …“, `run.test.ts` „was der Kern mit start schickt, startet gleich, der Reihe nach …“. `docs/breaking-changes.md` und `docs/erweiterungs-api.md` sagen es.
- **`reload_extension` (Q25):** Mit neuem Code startet der neue Host die Erweiterung gleich (`forget` merkt sie vor). Abweichung: Ohne neuen Code startet kein neuer Host; lief sie bis dahin nicht, startet sie erst beim ersten Gebrauch. Ein eigener Befehl „jetzt starten“ an den Host wäre eine weitere Nachricht im Vertrag; steht in beiden Dokus.
- **Kern-Teile ohne Vertrag und ohne Beiträge starten nie:** steht in `docs/breaking-changes.md`.
- **core-glieder:** zählt auch umbenannt Zerlegtes (`{ core: c }`, im Parameter und im Rumpf) und als Ganzes die Glieder aus `extends` derselben Datei; eine Basis aus einer anderen Datei gilt als unbegrenzt (`WHOLE`). Je ein Probe-Fall.
- **Absturz-Probe und Journey:** Statt zweier Änderungen im Ordner wartet die Probe jetzt auf `environment.opened`. Nordlicht ist offen, wenn sie dazukommt: Der Host startet sie gleich, sie stürzt ab, der neue Host startet sie gleich wieder (sie lief vorher), zweiter Absturz. Die Journey schreibt keine Datei mehr und wartet nur auf den Hinweis (30 s). Sie prüft damit auch den Start beim Neustart des Hosts. `job.md` Schritt 1 und LIESMICH nachgezogen.
- **Kriterium 8:** `user-extensions-host.test.ts` „schaltet auch den Haupt-Teil ab …“: echter Lader und echte Aufsicht, `canvas` aus den Nutzerdaten startet nicht, `notify('canvas', 'name-conflict')` (daraus `user-extensions.disabled` und `extension.disabled`), `user-extensions.list` zeigt `failed`/`name-conflict`.
- **`PluginUiCommand.opens`:** kein Befehl der Oberfläche nutzte es, und niemand baute einen Handler; entfernt (mit dem Typparameter). `opensProblem` prüft nur Befehle des Menüs.
- **Start vor dem Nachlesen:** Der Host startet, was mit `start` kommt, der Reihe nach, bevor er den Cursor holt und nachliest. Damit bekommen Handler, die eine solche Erweiterung in `activate` anmeldet, auch die Lücke für Ereignisse außerhalb von `activation.events`. Vorher lief dieser Start nebenher, und die Lücke ging verloren. Aufrufe warten nicht darauf. Prüfweg: `run.test.ts` „nach slow-consumer: was gleich startet (start), bekommt die Lücke …“ (vor der Änderung rot).
- **Szenario `recent` gegen den Code gelesen:** `appFiles.file` liegt unter `userData` (`host/app-files.ts`), also bei `--user-data-dir` im Profil. `createAppData` liest `environments.json` in Fassung 1 als `{ entries }`, und `recent-environments.ts` nimmt Einträge `{ path, openedAt }`. Gelaufen ist das Szenario nicht.
- **Typprüfung `scripts/`:** `measure-start.mjs` hatte seit Phase f Typfehler (`results`, `summary`); mit JSDoc behoben.

**Entfernte `expect`-Zeilen, je Zeile** (Zeilen der Basis `c88b12208`):

| Stelle | Was wegfiel | Warum, und was jetzt prüft |
|---|---|---|
| `main/ipc/plugins/canvas.test.ts:35` | `mainPlugins.map(…)` enthält `canvas` | `mainPlugins` ist ein Satz nach `id`; dieselbe Aussage über `Object.values(mainPlugins)`. |
| `main/ipc/plugins/inbox.test.ts:45` | dasselbe für `inbox` | wie oben. |
| `main/ipc/plugins/system-monitor.test.ts:41` | dasselbe für `system-monitor` | wie oben. |
| `main/ipc/plugins/worktrees.test.ts:36` | Folge der vier Haupt-Teile | Die Folge gibt jetzt `orderedMainPlugins` (`inPluginOrder`); dieselbe Erwartung daran. |
| `renderer/…/inbox.node.test.ts:7` | `rendererPlugins` enthält den Teil | Satz nach `id`: über `Object.values(rendererPlugins)`. |
| `renderer/…/inbox.node.test.ts:22` | `commands` ist `{}` | `commands` gibt es nicht mehr (Kriterium 2); geprüft wird, dass das Feld fehlt. |
| `renderer/…/slots.node.test.ts:86` | `statusItems` leer, mit `commands: {}` | dieselbe Erwartung ohne das entfallene Feld. |
| `renderer/…/slots.node.test.ts:88` | ein Eintrag in `statusItems` | dieselbe Erwartung über `Object.values(rendererPlugins)`. |
| `renderer/…/system-monitor.node.test.ts:12` | Handler aus `commands` | Der Handler entsteht aus `opens` (`opensCommands`); geprüft: genau `system-monitor`, und `commands` fehlt. |
| `renderer/…/worktrees.node.test.ts:8` | `rendererPlugins` enthält den Teil | wie `inbox.node.test.ts:7`. |
| `renderer/…/worktrees.node.test.ts:10` | `commands` ist `{}` | wie `inbox.node.test.ts:22`. |
| `renderer/…/worktrees.node.test.ts:29` | `worktreeView` aus den Slots | dieselbe Erwartung über `Object.values(rendererPlugins)`. |
| `main/ipc/plugins/inbox.test.ts:77` | `ownSessions` vor dem Start gleich `[]` | Seit Runde 2 hat das Journal des Tests eine Zeile mit Session; vor dem Start kommt sie über `idle` (`['inbox-session']`), und nach dem Start antwortet die Zustellung mit derselben Menge. |
| `main/ipc/plugins/switch.test.ts:116` | `failures()` sofort `load-failed` | Der Start wirft erst bei der ersten Anfrage, der Schalter gleicht in einer Mikroaufgabe danach ab; dieselbe Erwartung in `vi.waitFor`, dazu `not-running` für die Anfrage und danach kein Kanal mehr. |
| `main/ipc/plugins/switch.test.ts:173` | `built` zweimal (wieder an) | Wieder an baut erst die nächste Anfrage; die Erwartung wartet auf deren Antwort und prüft danach `built` zweimal. |
| `main/ipc/plugins/uses.test.ts:52` | Folge `store`, `reader` beim Start | Vor dem ersten Gebrauch startet keiner (neu: `not.toHaveBeenCalled`); dieselbe Folge nach dem ersten Aufruf. |
| `renderer/…/define.node.test.ts:49` | `@ts-expect-error`: ein Befehl ans Fenster braucht einen Handler | Kein Laufzeit-`expect`. Mit `commands` (Kriterium 2) fiel die Pflicht weg; den Handler baut der Rahmen aus `opens`. |
| `e2e/…/erweiterung-abgestuerzt.e2e.mjs:52-53` | Kommentar und `expect(notice(crashNotice)).toBeVisible({ timeout: 30_000 })` | Wieder da, wörtlich wie in der Basis (Zeile 56 des neuen Stands). Nur der Kommentar sagt jetzt, warum der zweite Start ohne Zutun kommt. |
| `extension-host/run.test.ts:77` | `expect(order).toEqual(['erste', 'zweite'])` | Wiederhergestellt im neuen Fall „was der Kern mit start schickt …“ (Teile mit `start`). Im Fall „ohne Auslöser …“ steht dafür `order` gleich `['zweite']`. |
| `extension-host/run.test.ts:79-80` | `seen()` gleich `['enter erste', 'enter kaputt', 'load-failed kaputt', 'enter zweite']` | Wörtlich wiederhergestellt im neuen Fall mit `start`. Im Fall „ohne Auslöser …“ wird nacheinander gerufen, und die Folge wird exakt geprüft statt mit `arrayContaining`. |
| `extension-host/run.test.ts:93` | `seen()` gleich `['enter basis', 'load-failed basis', 'enter allein']` | Bleibt exakt. Neu ist ein `enter allein` mehr, vor dem Handler des Aufrufs, der `allein` startet. |
| `extension-host/run.test.ts:108` | `seen()` gleich `['enter haengt', 'load-failed haengt', 'enter danach']` | Wieder exakt, ohne `arrayContaining`: zuerst `['enter haengt', 'load-failed haengt']`, nach dem Aufruf an `danach` dazu zweimal `enter danach`. |
| `extension-host/run.test.ts:116-117` | `seen` aus `hosted` und das Warten auf `enter zaehler` | Wieder da, nach den Aufrufen exakt: dreimal `enter zaehler`, einmal vor `activate` und je Aufruf einmal. |
| `extension-host/run.test.ts:142-144` | `andere: {}` im Aufbau und `seen()` gleich `['enter hoerer', 'enter andere']` beim Start | Ohne Auslöser startet `andere` nicht mehr mit dem Host. Jetzt: `seen()` vor dem Ereignis leer. |
| `extension-host/run.test.ts:148` | `seen()` gleich `['enter hoerer', 'enter andere', 'enter hoerer']` | Exakt `['enter hoerer', 'enter hoerer']` (vor `activate`, vor dem Handler). Dazu bekommt der Handler genau das auslösende Ereignis. |

Gezählt mit `git diff -U0 c88b12208 -- tests`: Vor dieser Runde hatte das Diff 25 entfernte Zeilen mit `expect`, darunter der Import der E2E-Spec und das `@ts-expect-error`. Nach Runde 2 sind es 22: die Stellen der Liste ohne die wiederhergestellten (`run.test.ts:77,79`, E2E), dazu `define.node.test.ts:49` und `inbox.test.ts:77`. Jede steht in der Tabelle. Damit ist in `run.test.ts` kein `arrayContaining` über `seen` mehr; das eine verbliebene steht über `replies` und war schon in der Basis.

Prüfungen der Runde (`MINIMAP_TEST_WORKERS=2`): `npm run typecheck` (vier Prüfungen) grün nach den Nachbesserungen unten. Unit `node`/`node-io` über `tests/unit/main/ipc`, `main/app`, `extension-host`, `main/agent-inbox`, `shared/plugins`, `main/page`: 2363 grün, 5 rot. Davon ist `extension-trust.test.ts` bekannt (EPERM symlink). `extension-api-store`, `research-pool` und `mcp-server-mode` hatten Zeitüberschreitungen unter Last und liefen danach einzeln grün. Lint `core-glieder`, `typenpaket`, `zone-der-erweiterungen` grün. oxlint und ESLint auf den geänderten Dateien ohne Befund. E2E: `npm run build:e2e`, dann `node tests/e2e/run.mjs --files=jobs/16-minimap-einstellen/erweiterung-abgestuerzt` grün (1 Fall, 1,6 min; zwei Abstürze 11 s auseinander, ohne Schreiben im Ordner).

`npm run quality:change -- --base c88b12208` (nur dieser Branch) fand Befunde, die schon aus den Phasen vor dieser Runde stammten. Behoben:
- Ungenutzte Typ-Exporte `Activatable`, `GatedEvents`, `UnregisteredReason`, `PluginOpens`, `InPluginOrder`: nicht mehr exportiert.
- Grenzverletzungen von `core-connection.test.ts`: Der Test zog von `tests/unit/main/adapters/electron/` nach `tests/unit/main/ipc/`, weil er den Router und die Seite braucht.
- Komplexität von `startLine` in `measure-start.mjs`: Das Lesen einer Zeile steht jetzt in `valuesIn`.

Auf `9736e0f00` endet `npm run quality:change -- --base c88b12208` mit Exit-Code 0: kein toter Code, keine Grenzverletzung. Noch gemeldet, aber nicht sperrend:
- `setSnapshot` in `src/main/agent-inbox/index.ts`: unverändert, CRAP nur geschätzt. Die Datei bekam einen Export (`inspectSessionIds`); nur über `index.ts` darf die Inbox-Erweiterung in die Zone `agent-inbox`.
- Als Warnung ohne Sperre `visit` und `declares` in `tests/lint/core-glieder.test.ts`.

2026-12-19 (Durchsicht Runde 2, derselbe Subagent und Branch). Kriterien nicht abgehakt.

- **Rückfall `idle` für die Startseite:** Vom Orchestrator nach Review beauftragt; der Nutzer hat entschieden, dass er bleibt (Entscheidung 5). Im Plan von 26 steht eine Notiz: `idle` gehört zum Beitragsmechanismus, und 26 soll „Antwort vor dem Start“ als allgemeine Regel fassen.
- **`PluginUiCommand.opens` wieder da** (Rücknahme aus Runde 1, 32 braucht `opens: { settings: true }` an Befehlen der Oberfläche):
  - `opensProblem` prüft wieder Befehle des Menüs und der Oberfläche; `{ settings: true }` bleibt bis 29 ein Befund.
  - `opensCommands` baut für Befehle der Oberfläche bis 32 keinen Handler (Kommentar).
  - `PluginOpens` bleibt intern; `breaking-changes.md` nennt es als internen Typ in `src/shared/plugins/define.ts`. Ein Export ohne Nutzer wäre ein Befund von fallow.
- **Keine doppelten Ereignisse beim Nachlesen:** `hostEvents` hat `hold`/`release`. Der Host hält Live-Ereignisse ab dem Bereitlegen, startet die Teile mit `start` und liest dann nach (`catchUp` übernimmt das Gehaltene); ohne Cursor gibt `release` es weiter. Prüfweg: `run.test.ts` „nach slow-consumer: was gleich startet …“: b:4 live während `activate`, `since` liefert b:4 und b:5, `heard` genau `['b:4','b:5']`. Ohne `hold` ist der Fall rot (geprüft).
- **`reloaded`:** wird geleert, wenn ein Abgleich keinen neuen Host startet. Prüfweg: `extension-host.test.ts` „Neu laden ohne neuen Code …“. Doku: „Neu laden“ gestrichen (der Weg im Fenster ruft `forget` nicht). Die Ausnahme gilt nur für eine Erweiterung, die nicht fehlschlug: Lief sie, läuft sie weiter, sonst Start beim ersten Gebrauch.
- **`core-glieder`:** Der erste Parameter jeder Funktion unter `idle` zählt als `core`, auch umbenannt oder zerlegt; Probe `idle: { ownSessions: (kern) => kern.ports.pty }` fällt auf.
- **Inbox:** Ein Lesefehler in `idle` geht an `core.log` (wie `knownSessionIds`). `inbox.test.ts` hat ein Journal mit einer Zeile mit Session; die Antwort vor dem Start gleicht der nach dem Start.
- **`run.test.ts`** „was der Kern mit start schickt …“: Nach der Frage nach dem Cursor und einer weiteren Runde kam kein `enter spaeter`.
- **Doku:** `docs/howto/neue-kern-erweiterung.md` nennt die Ausnahme `idle` bei `ownSessions`.

2026-12-21 (Abhaken auf `fa5c27469`, CI-Lauf 50871030690 (Versuch 2, Teil 3/3 nach Zeitüberschreitung in `native-office.test.ts` wiederholt und grün; „CI grün“ grün)): Kriterien 1–4 und 6–8 abgehakt.
- 1: `src/main/ipc/plugins/core-context.ts` (`createExtensionApi` beim ersten Zugriff), `core-activation.ts`; `tests/unit/main/ipc/plugins/core-activation.test.ts` („vor dem ersten Aufruf läuft kein provides …“, „abgeschaltet vor dem ersten Gebrauch baut sie nichts“).
- 2: kein `@unstable` mehr unter `src/`, `packages/`; `docs/breaking-changes.md` Absatz „erweiterungen/19“.
- 3: `tests/unit/extension-host/activation.test.ts` (Auslöser, erst `uses`, Frist).
- 4: `tests/unit/main/ipc/plugins/core-context.test.ts` (`events.on`/`since` im Kern-Haupt-Teil).
- 6: `MainPartsOf`/`RendererPartsOf` ohne Treffer; `tests/unit/shared/plugins/parts-by-id.test.ts` mit `@ts-expect-error` für fehlend, zu viel, doppelt.
- 7: `tests/lint/core-glieder.test.ts` (Projekt `lint` in den Unit-Teilen), Probe-Fälle und Grund je Eintrag.
- 8: `tests/unit/main/ipc/plugins/user-register.test.ts` und `user-extensions-host.test.ts` „schaltet auch den Haupt-Teil ab …“.
- Offen: 5 (Startzeit, Median aus 5 Läufen mit `scripts/measure/measure-start.mjs`), wartet auf eine Messung auf ruhigem Rechner. Ticket bleibt in seiner Spalte.
