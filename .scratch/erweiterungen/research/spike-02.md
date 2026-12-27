# Spike 02: Registries aus einer Liste von Kern-Erweiterungen

Ergebnis zu [Ticket 02](../issues/02-spike-registries-aus-einer-liste.md), 17. Dezember 2026. Code auf dem Branch `feature/erweiterungen-02` (Commits `d5c5c9ddc`, `0c1fd5f24`, `d9518f03a`, `fb2816a2a`). Der Branch wird nicht gemergt.

## Entscheidung

**Der Plan aus der [Architektur](../specs/architektur.md) hält, mit den Abweichungen unten.** Vertrag, Routen, Seiten, Befehle des App-Menüs, Einstellungen und Texte lassen sich aus einer statischen Liste ableiten. Keine der geprüften Kontrollen ging verloren. Die Typprüfung dauert gleich lang. Der Rückfall der Research (Registries je Rezept, Gerüst-Skill statt Host) ist nicht nötig.

Eine Einschränkung bleibt: **Bei der Inbox ist das Kriterium „Entfernen“ nicht erfüllt.** Die Inbox lässt sich über die Liste anmelden. Wer sie aus der Liste nimmt, muss aber noch 12 fremde Dateien unter `src/` und 13 fremde Tests ändern. Außerdem startet der Zusammenbau ihre Dienste weiter. Ursache ist nicht die Ableitung, sondern die Verflechtung der Inbox mit Ribbon, Seitenleiste, Statusleiste, Suchquellen, Tray, Sessions, Autopilot und Beenden. Beim Systemmonitor gelingt das Entfernen ohne fremde Datei unter `src/`.

## Was gebaut ist

- `src/shared/plugins/define.ts`: `definePlugin` (Daten, ohne Node und Vue), dazu die Ableitungen `contractOf`, `messagesOf`, `settingsOf`, `menuCommandsOf`, `overviewPlacesOf` und `pagesOf`. Die Liste steht in `src/shared/plugins/index.ts` (`corePlugins`).
- `src/main/ipc/plugins/define.ts`: `defineMainPlugin`. `routes(router, parts)` liefert je Bereich des Vertrags ein `Disposable`. Liste: `mainPlugins`, die `routeAll` aufruft.
- `src/renderer/src/plugins/define.ts`: `defineRendererPlugin` mit Seiten (`component` oder `load`), Handler-Fabriken für Fenster-Befehle und Symbolen der Suche. Liste: `rendererPlugins`.
- Aus den Listen lesen: `contract` (`src/shared/contract/index.ts`), die Kataloge `de` und `en`, `SETTINGS`, `appMenuCommands`, `commandPlaces`, `SimplePage`/`PageKind`, `hasPageFilter`, die Komponenten in `MainPages.vue`, die Befehle in `EnvironmentView.vue` und die Symbole in `search/sources/actions.ts`.
- **Inbox:** 5 Bereiche des Vertrags, 5 Routen, 9 Teile des Katalogs, die Seite `inbox` (lazy, mit Filter).
- **Systemmonitor (zweiter Bereich):** Bereich `monitor`, Route, Seite `monitor` (gleich geladen, will `hidden`), Befehl `system-monitor` mit Kürzel, Platz im Menü (`before`), Platz in der Übersicht und Symbol, Katalog. Sein Haupt-Teil baut den Dienst selbst; der Zusammenbau gibt nur die Ports `processMetrics` und `systemProcesses` weiter.

## Gemeinsame Dateien je Bereich

| | Dateien |
|---|---|
| Einmalig, Umbau auf Ableitung | 11: `contract/index.ts`, `i18n/de/index.ts`, `i18n/en/index.ts`, `settings.ts`, `app-menu-commands.ts`, `key-overview.ts`, `frame/pages.ts`, `MainPages.vue`, `EnvironmentView.vue`, `search/sources/actions.ts`, `ipc/routes/all.ts` |
| Ein neuer Bereich danach | **3**: die drei Listen (shared, Haupt, Renderer). Ziel war 1. Die Prozessgrenze erzwingt drei; `satisfies` lässt einen fehlenden Teil beim Übersetzen scheitern. Braucht sein Haupt-Teil einen Port, den `RouteDependencies` noch nicht hat, kommen `all.ts` und `compose.ts` dazu. |
| Umzug Systemmonitor | 3 Listen, dazu `i18n/de/menu.ts` und `i18n/en/menu.ts` (Menütext in den eigenen Katalog), `use-sidebar-actions.ts` (allgemeines `openPage` statt `systemMonitor`), `all.ts` und `compose.ts` (Ports statt Dienst) |
| Umzug Inbox | 3 Listen; sonst nur Entnahmen aus den Dateien des einmaligen Umbaus |

**Probe „Eintrag entfernen“:** Der Eintrag ist aus allen drei Listen genommen, dazu die eigenen Dateien des Bereichs. Danach folgt die Typprüfung, gegengeprüft mit `tsc` und `vue-tsc` direkt.

- **Systemmonitor:** keine fremde Datei unter `src/`. Unter `tests/` fallen zwei Dateien auf: `tests/web/sample-data.ts` (Sammelstelle der Beispieldaten) und `tests/unit/main/diagnostics/request-context.test.ts` (nutzt den Monitor als Beispiel). Router-, Vertrags-, Katalog-, Übersichts- und App-Tests bleiben grün (118 Dateien, 847 Tests).
- **Inbox, nur aus den Listen genommen:** 143 Dateien mit Fehlern, davon 118 eigene. Fremd unter `src/`: `shared/commands.ts` (`inbox-search`), `adapters/electron/app-tray.ts`, `frame/ribbon.ts`, `frame/ribbon-counts.ts`, `SidebarInboxList.vue`, `EnvironmentStatusBar.vue`, `SettingsFolder.vue`, `use-sidebar-actions.ts`, `use-environment-search-sources.ts`, `use-native-options.ts`, `search/sources/chats.ts`, `search/sources/chat-text.ts`. Fremd unter `tests/`: `tests/unit/fake-api.ts` und 12 weitere. Der Hauptprozess übersetzt weiter: Zusammenbau, Autopilot, Beenden und Tray (23 Dateien unter `src/main/app`, `quit`, `sessions` und `windows`) bauen die Inbox weiter auf.

## Typprüfung

`npm run typecheck`, kalt (`.tsbuildinfo/` gelöscht), je zweimal, dieselbe Maschine (8 Kerne, 7,7 GB, die Dev-App lief):

| | Lauf 1 | Lauf 2 | vue-tsc | tsc Haupt | Speicher (max.) |
|---|---|---|---|---|---|
| vorher (`8876cef8e`) | 36,8 s | 38,4 s | 36,7 / 38,1 s | 23,1 / 24,2 s | 2,78 / 2,86 GB |
| nachher (`0c1fd5f24`) | 36,7 s | 38,2 s | 36,6 / 37,9 s | 23,1 / 24,2 s | 2,82 / 2,78 GB |

`tsc -p tsconfig.node.json --extendedDiagnostics`: 503.231 → 505.284 Typen (+0,4 %), 1.393.475 → 1.400.297 Instanziierungen (+0,5 %), Check 13,89 → 13,99 s. Kein messbarer Unterschied.

## Prüfungen, die erhalten blieben

| Prüfung | Beleg |
|---|---|
| `router.area` vollständig | Unverändert in den Routen. Probe: Ein Handler fehlt in `routeMonitor`, und `tsc` meldet TS2345. Neu: Ein Bereich fehlt in der Rückgabe von `routes`, und `tsc` meldet TS2322. |
| Jeder Eintrag hat genau einen Handler | `tests/unit/main/ipc/routes/coverage.test.ts` unverändert und grün, weil `routeAll` die Haupt-Teile ruft. Grün auch nach dem Entfernen des Monitors. |
| `ContractApi`, `MinimapApi`, Fake-API | `contract` bleibt ein Objekt, die Schleifen sind unverändert. Die Tests der Inbox-Komponenten gegen die Fake-API sind grün (dom: 90 Dateien, 653 Tests). |
| `checkOutgoing` | Unverändert im Router; die Inbox-Routen laufen über ihn (`inbox*.test.ts`, `monitor.test.ts` grün) |
| Komponenten-Lint (`reads`) | `eslint.config.js` lädt `contract` aus `index.ts`, die Bereiche der Erweiterungen sind darin. `komponenten-ohne-schreiben.test.ts` ist grün, ESLint auf `components/agent-inbox`, `system-monitor` und `frame` ebenso. |
| Katalog de/en per Typ | `messages.en` hat den Typ von `de`. Probe: Fehlt ein Schlüssel in `en`, meldet `tsc` TS2322. `feste-texte.test.ts` ist grün. |
| Fehlender Teil je Prozess | Fehlt ein Teil in `rendererPlugins` oder `mainPlugins`, melden `tsc` und `vue-tsc` TS1360. Fehlt eine Seite im Renderer-Teil, meldet `vue-tsc` TS2561. |
| Folge im App-Menü | `menu-template.test.ts` fand beim ersten Stand, dass der Systemmonitor ans Ende von „Diagnose“ rutschte (7 Fälle). Behoben mit `before`, ohne den Test zu ändern; grün. |
| Übersicht der Kürzel vollständig | Der Typ `CommandPlaces` verlangt `overview` für Befehle mit Taste. `key-overview.test.ts` ist grün. |
| Import-Zyklen | `fallow architecture --cycles`: keine. Die Typ-Zyklen über `Messages` sind vermieden, weil der Titel nur den eigenen Katalog liest. |
| Grenzen Hauptprozess | `fallow … --config .fallowrc.main.jsonc` ist grün |
| **Grenzen Oberfläche** | **3 Verletzungen**: `renderer/src/plugins/*` importiert Komponenten und ein Composable. Nicht behoben, weil dafür die Regeln geändert werden müssten (siehe Abweichung 3). |

Gelaufen sind: `npm run typecheck`, `oxlint`, ESLint auf allen geänderten Dateien, vitest gezielt (node und renderer-node: `main/ipc`, `main/app`, `shared`, `renderer/src/frame`, `search`; dom: `components/frame`, `agent-inbox`, `system-monitor`, `composables`, `search`; lint: `grenzen`, `komponenten-ohne-schreiben`, `schichten-der-oberflaeche`, `feste-texte`, `ordner-des-hauptprozesses`, `tasten-aus-dem-register`, `kein-zustand-auf-modulebene`, `richtungen`, `luecken-der-regeln`), fallow `architecture` und `dead-code`. `check:fast` gegen `feature/erweiterungen`: siehe Nachtrag. **Nicht gelaufen**, weil die Regeln des Laufs es verbieten: `npm run check` (Coverage, CRAP, Budget, Build), die übrigen Lint-Tests, E2E und `npm run live`. Kein Test und keine Regel wurde geändert. Neu ist nur `tests/unit/shared/plugins/define.test.ts`.

## Abweichungen von §2 und §3 für die Tickets 03 bis 05

1. **Drei Listen statt einer.** `corePlugins` (shared), `mainPlugins` und `rendererPlugins` folgen derselben Reihenfolge, jede mit `satisfies MainPartsOf<CorePlugins>` bzw. `RendererPartsOf<CorePlugins>`. Die Haupt- und Renderer-Teile können sich nicht gegenseitig importieren.
2. **Haupt-Teile unter `src/main/ipc/plugins/`, nicht unter `src/main/plugins/`.** Sie melden Routen an und bauen ihre Dienste; als Funktionsordner dürften sie `ipc` nicht importieren und hätten keine fallow-Zone. `routeAll` ruft sie auf, damit der Coverage-Test unverändert bleibt.
3. **Neue fallow-Zone `renderer-plugins`.** Sie darf `components`, `composables`, `stores`, `app`, `renderer` und `shared` importieren und wird nur aus `components/frame` importiert. Reine Module dürfen sie dann nicht importieren. Darum gehören die Symbole der Befehle in den shared-Teil, und `SearchIcon` muss nach `src/shared`. Das ESLint-Verbot für `vue` in reinen Modulen bleibt; der Renderer-Teil typisiert Komponenten als `object`.
4. **`routes(router, parts) → { [Bereich]: Disposable }` statt `start(api, scope) → { handlers }`.** So bleiben die vorhandenen `route…`-Funktionen erhalten. Ein Handler-Objekt je Bereich wäre strenger; das ist die Form für API v1 (Ticket 05). `Parts` nennt, was der Teil braucht, und `routeAll` prüft das beim Übersetzen. Der Haupt-Teil baut seine Dienste aus Ports (Systemmonitor) und ist damit eine Vorstufe von `api`.
5. **Kern-Erweiterungen behalten ihre Bereiche und Kanäle** (`inbox.*`, `inbox-access.*`, `monitor.*`). `ext.<id>.*` gilt nur für Nutzer-Erweiterungen; eine Umbenennung bräche CLI, Manifest, E2E und `docs/breaking-changes.md`. Dasselbe gilt für die IDs der Befehle (`system-monitor`, nicht `system-monitor.open`) und für gespeicherte Einstellungen: Kern-Schlüssel nicht umbenennen, sonst braucht es eine Migration.
6. **Titel eines Befehls lesen den eigenen Katalog** (`title: (m) => m.systemMonitor.menu`), nicht `Messages`. Damit gibt es keinen Typ-Zyklus Katalog → Liste → Befehl → Katalog. Der Menütext zieht mit in den Katalog der Erweiterung.
7. **Seiten tragen Angaben**: `filter` (Strg+F nimmt der Filter der Seite) und `hidden` (die Seite will wissen, ob sie verdeckt ist). Sie können gleich geladen werden (`component`) oder erst beim Öffnen (`load`). Der Systemmonitor muss gleich geladen bleiben, weil sonst der Fokus auf die Überschrift fehlt.
8. **Behälter, die der Spike nicht abdeckt**, aber die Inbox braucht: `uiCommands` (`inbox-search`), Ribbon-Bereiche (`go-inbox`, `ribbon.ts`, `STORED_RIBBON_AREAS`), Listen der Seitenleiste, Statusleiste, Suchquellen, Tray, Follower in `useEnvironmentFollowers` (Inbox-Store) und Beispieldaten in `tests/web/`. Sie gehören vor die Inbox in die Reihenfolge von §3.
9. **Folge ist Teil des Registers.** Menü und Übersicht der Kürzel lesen die Reihenfolge der Schlüssel. Ein Befehl einer Erweiterung braucht darum einen Platz (`before: '<Befehl des Kerns>'`). Der Typ ist nur `string`, denn der Typ der Kern-IDs hinge über die Titel an `Messages` und damit an der Liste (TS2456, Zyklus). Eine unbekannte ID lässt `inMenuOrder` beim Start scheitern. Offen ist die Übersicht der Kürzel: Dort steht `system-monitor` jetzt als erste Zeile von „Allgemein“ statt nach `key-overview`, und kein Test fängt das. Ticket 04 braucht dort denselben Platz.
10. **Disjunktheit**: Zur Laufzeit prüft `merged` nur Erweiterung gegen Erweiterung (`plugin-duplicate:<art>:<name>`). Kern gegen Erweiterung prüft nichts, weil der Spread still überschreibt. Auch per Typ prüft nichts, weil der Schnitt die Typen verschmilzt. Ticket 03 braucht `Disjoint<Kern, Erweiterungen>` als Typprüfung.
11. **`PagesOf` muss distributiv sein**: `keyof` einer Vereinigung liefert nur gemeinsame Schlüssel und war bei zwei Erweiterungen leer. Derselbe Fall droht bei jedem `keyof L[number][…]`.
12. **Erste Kern-Erweiterung neu wählen:** Statt der Inbox ein Bereich ohne Querbezüge (Systemmonitor, Studio, Workflow-Bibliothek). Die Inbox kommt nach `uses`/`provides` und den Behältern aus Punkt 8.

## Risiken

- **Abschalten ist nicht Entfernen.** Eine statische Liste entfernt einen Bereich nur zusammen mit seinen Dateien; sonst übersetzt sein eigener Code nicht mehr. Abschalten zur Laufzeit (Q11) braucht den Eintrag in der Liste und einen Schalter im Host. Was der Spike für „Entfernen“ zählt, sagt nur, wie dicht ein Bereich verflochten ist.
- **Verflechtung im Hauptprozess.** Die Inbox hängt an Autopilot, Sessions, Beenden und Tray; `uses`/`provides` (Q22) ist der eigentliche Umbau, nicht die Registries.
- **Wachstum der Schnitt-Typen.** Bei 2 Erweiterungen +0,5 % Instanziierungen. Bei 20 und mehr ist das nicht gemessen; vor Ticket 05 mit allen Kandidaten nachmessen.
- **ESLint lädt `contract` über `runnerImport`** und hängt damit an `plugins/` und den Katalogen. Das läuft, aber jeder Import mit Node oder Vue in `src/shared/plugins/` bräche die Konfiguration.
- **Ausgabe von `npm run typecheck` bei vielen Fehlern:** In der Probe zeigte der Lauf über `parallel-steps` deutlich weniger vue-tsc-Fehler als `vue-tsc` direkt (Inbox-Probe: etwa 40 gegen 136 Dateien). Zählungen darum immer direkt gegenprüfen.
- Nicht geprüft: Budget des Einstiegs (Build), CRAP und Komplexität (Coverage), E2E.

## Nachtrag: check:fast

`NODE_ENV=test MINIMAP_TEST_WORKERS=1 npm run check:fast -- feature/erweiterungen` auf `d9518f03a`. Die betroffenen Tests liefen 551 s; einzige Fehler waren die 7 Fälle in `menu-template.test.ts` (Folge im Menü, behoben in `fb2816a2a`). Danach sind die Datei, `tests/unit/main/menu`, `tests/unit/shared` und `tests/unit/main/ipc` grün (235 Dateien, 3200 Tests). vue-tsc und oxlint scheiterten im Lauf an zu wenig Speicher, weil sie neben vitest liefen (vue-tsc ohne Exit-Code). Einzeln laufen beide grün, auch auf `fb2816a2a`. fallow `dead-code` meldet außer den 3 Grenzverletzungen nur Befunde in Dateien, die dieser Branch nicht berührt (`stores/drag.ts`, `stores/editing.ts`, `vue-eslint-parser`).
