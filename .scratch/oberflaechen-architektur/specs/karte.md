# Karte: Oberflächen-Architektur

Stand: 2026-12-18, `origin/main` auf `6b987b634`; die Teile aus PR #49, „Schulden und Reibung“ und die Stellen im Text nachgeführt auf den gemergten Stand `94b02eb4a` (Aufbau und Kennzahlen bleiben auf `6b987b634`). Beschreibt den Ist-Zustand. Grundlage: `docs/architecture.md` (Abschnitte „Oberfläche“, „Ordnerregel der Oberfläche“, „Was wohin gehört“, „Ladeschritte je Fenster“, „Clickdummy-Werkbank“), `.fallowrc.jsonc`, `eslint.config.js` und der Code unter `src/renderer/src/`.

## Verantwortung

Die Oberfläche tut:

- Sie zeigt ein Fenster: Startseite oder Umgebung, darüber die Titelzeile, darunter Raster, Felder, Seiten, Seitenleisten und Dialoge.
- Sie hält den Zustand des Fensters: was der Hauptbereich zeigt (`View`, Felder, Verlauf), offene Overlays, Entwürfe, Auswahl.
- Sie folgt dem Hauptprozess über Ereignisse und ändert Daten nur über Stores, die `api.*` rufen.
- Sie entscheidet über Darstellung, Text (aus dem Katalog), Tasten und Fokus.
- Sie lädt in sichtbaren Schritten (Schrittliste) und misst sie in der User-Timing-Spur.

Die Oberfläche tut nicht:

- Kein Node, kein Electron, keine Host-APIs, kein `localStorage`. Alles geht über `window.minimap` (`src/renderer/src/app/api.ts`).
- Keine Entscheidung über die Daten selbst (Ticket, Session, Datei): die liegt in `src/shared/`.
- Kein Schreiben ins Dateisystem, kein PTY, kein Git. Das tut der Hauptprozess.

## Aufbau

| Ordner | Dateien | Zeilen | Inhalt |
|---|---|---|---|
| `src/renderer/src/main.ts`, `App.vue` | 2 | 149 | Einstieg: Sprache, Fehlerbericht, Schrift, Pinia, Wurzel mit Titelzeile, Startseite oder Umgebung, fensterweite Dialoge. |
| `app/` | 2 | 13 | `api.ts`: einziger Zugriff auf `window.minimap`; `shortcut.ts`: Kürzel des Systems. |
| `stores/` | 116 | 16.781 | Pinia, eine Datei je Store: Zustand, ändernde `api.*`-Aufrufe, `follow()` für Ereignisse. |
| `composables/` | 236 | 21.799 | `use…` und `create…` mit `vue`: Zustand, Beobachter, Lebenszyklus, DOM-Ereignisse; flach, ohne Unterordner. |
| `components/` | 799 `.vue`, 39 `.css` | 90.593 | Nur Komponenten, je Bereich ein Ordner; `ui/` (9 Bausteine ohne Store), `dialogs/` (fensterweite Dialoge). |
| `frame/` | 41 | 4.287 | Rahmen: `View` und Reducer (`main-view.ts`), Felder (`layout.ts`), Übergänge (`view-transitions.ts`), Verlauf, Seiten (`pages.ts`), Ribbon, Seitenleiste. |
| `sessions/` | 63 | 6.854 | Sessions: Liste, Baum, Raster, Status, Start-Schritte, neue Session; dazu die Logik der Worktrees (`worktree-*.ts`). |
| `preview/` | 66 | 4.838 | Vorschau und Editor: Markdown, Diagramme, Hervorhebung (im Worker), Tabellen, Speichern. |
| `workflow/` | 31 | 3.354 | Board: Tickets, Features, Epics, Vorlagen, Statuswörter. |
| `search/` | 23 | 1.938 | Suche der App: Reiter, Präfixe, Quellen hinter `SearchSource`, Dateisuche im Worker. |
| `terminal/` | 23 | 1.744 | xterm: Aussehen, Tasten, Links, Folgen der Terminal-Kennung. |
| `canvas/` | 19 | 1.253 | Canvas: Verbinden, Ziehen, Stile, Geometrie (Vue Flow, ADR 0009). |
| `explorer/` | 8 | 1.058 | Dateibaum: Einträge, Symbole, Tasten, Ziehen, Schutz beim Bearbeiten. |
| `workflows/`, `git-bar/`, `agent-inbox/` | 10, 14, 13 | 963, 932, 906 | Workflow-Bibliothek (BPMN), Git-Leiste, Agent-Inbox. |
| `autopilot/`, `studio/`, `browser/`, `system-monitor/`, `setup/`, `settings/`, `start/` | 3–5 je | 51–690 | Kleine Bereiche mit je einer Seite oder einem Dialog. |
| `plugins/`, `extensions/` (seit PR #49) | – | – | Renderer-Teile der Kern-Erweiterungen je Ordner `<id>/` (`canvas`, `inbox`, `system-monitor`, `worktrees`) mit Host `define.ts`; Liste und Seite der Erweiterungen. |
| `errors/`, `menus/`, `util/` | 2, 7, 7 | 110, 242, 212 | Bereichslose reine Module: Fehler lesbar machen, Menüs und Tastatur, kleine Helfer. |
| `styles/`, `styles.css` | 11 | 1.874 | Design-System: Tokens, Grundlagen, Knöpfe, Felder, Dialoge, Seiten, Hilfsklassen. |
| `assets/` | 12 | – | Schriften (Inter, Source Serif 4, Cascadia Mono). |
| `scripts/clickdummy/` | 14 | 945 | Werkbank für Clickdummies: Kit, Panel „Prototyp“, Dev-Server, statischer Bau. |

Summe unter `src/renderer/src/`: 1.555 Dateien (`.ts`, `.vue`, `.css`), 162.313 Zeilen.

```mermaid
flowchart TD
  html[index.html] --> main[main.ts]
  main --> App[App.vue]
  App --> Start[components/start/StartPage]
  App -->|nachgeladen| Env[components/frame/EnvironmentView]
  Env --> Pages[components/frame/MainPages]
  Env --> Areas[components/&lt;bereich&gt;]
  Areas --> Comp[composables/]
  Areas --> Stores[stores/]
  Comp --> Stores
  Stores --> Pure[reine Module je Bereich<br/>frame, sessions, workflow, preview …]
  Comp --> Pure
  Areas --> Pure
  Stores --> Api[app/api.ts]
  Comp --> Api
  Areas -->|nur lesende Einträge| Api
  Api --> Preload[(window.minimap<br/>Preload)]
  Pure --> Lang[composables/use-i18n.ts]
  Pure --> Shared[src/shared]
  Stores --> Shared
  Lang --> Catalog[src/shared/i18n]
  Styles[styles/ + tokens.css] -.-> Areas
  Kit[scripts/clickdummy] -.->|importiert| Areas
```

## Schnittstellen

Was der Baustein anbietet:

- Das Fenster selbst, geladen über `src/renderer/index.html` (CSP im `<meta>`, gleich `APP_CONTENT_SECURITY_POLICY` in `src/main/adapters/electron/app-protocol.ts`).
- Für die Werkbank: alle Komponenten und Stores als Bausteine; die Grenze ist einseitig (`src/` kennt `scripts/clickdummy/` nicht, ESLint `allowedModules.clickdummy`).
- Für E2E und Diagnose: `data-*`-Attribute (etwa `data-claude` in `App.vue:96`), die Spur `minimap.start.<Schritt>` (`composables/use-load-plan.ts:31`) und der Live-Bereich `#live-region` (`App.vue:123`).

Wovon er abhängt:

- `window.minimap` vom Typ `MinimapApi` (`src/shared/contract/index.ts`), nur über `src/renderer/src/app/api.ts:8`. In Tests tauscht Vitest das Modul gegen die Fake-API (`tests/unit/fake-api.ts`).
- `src/shared/`: Typen, Marken (`src/shared/brands.ts`), Entscheidungen, Befehlsregister (`src/shared/commands.ts`, `src/shared/app-menu-commands.ts`), Einstellungen (`src/shared/settings.ts`), `followValue` (`src/shared/contract/follow-value.ts:21`).
- Der Katalog `src/shared/i18n/de/` und `en/` (98 Dateien je Sprache, beide im Einstieg; Nachladen ist verworfen, performance/04).
- Bibliotheken: Vue 3.5, Pinia, Valibot, xterm.js, Vue Flow, Shiki und Markdown im Worker.

## Datenfluss und Abläufe

**1. Ein Fenster startet**

```
index.html
└─ main.ts
   ├─ followLanguage(api)                         composables/use-follow-language.ts:10
   ├─ sendErrorsTo(api.app.reportError), reportUncaught(window)
   └─ createApp(App).use(createPinia()).mount('#app')
      └─ App.vue
         ├─ useFollowers([startup, settings, Hinweise, Beenden, Befehle])   App.vue:61
         ├─ useWindowStart()                                                composables/use-window-start.ts:8
         │  ├─ settings.initialRead()        Schritt „settings“
         │  └─ environments.load()           Schritt „environment“ (wiederholbar)
         └─ appView(environment)  →  StartPage | EnvironmentView (defineAsyncComponent)
            └─ EnvironmentView.vue
               ├─ useEnvironmentFollowers(…)        composables/use-environment-followers.ts:40
               └─ useEnvironmentLifecycle(…)        composables/use-environment-lifecycle.ts:38
                  └─ useProjectStart(restoreShells)  composables/use-project-start.ts:12
                     view → shells → sessions → workspace → files (je Schritt done | limited)
```

**2. Der Hauptbereich wechselt** (ein Klick öffnet eine Datei neben dem aktiven Feld)

```
Komponente
└─ useViewStore().open(content)                          stores/view.ts:349
   └─ navigate([unpark, open])                           frame/view-transitions.ts:79
      ├─ list.reduce(advance, frameNow())                frame/main-view.ts:516  (reiner Reducer)
      ├─ guards.confirmPage / hasUnsaved / confirm       stores/leave-guards.ts
      └─ commit(planned)                                 stores/view.ts:123
         ├─ view, parked, maximized setzen
         └─ onNavigated-Zuhörer: stores/terminals.ts:203, stores/workflow-navigation.ts:145,
            stores/right-sidebar.ts:193, stores/worktree-files.ts:52, stores/layout-memory.ts:133,
            Verlauf composables/use-view-history.ts:172
```

**3. Ein Ereignis des Hauptprozesses erreicht die Ansicht**

```
EnvironmentView → useEnvironmentFollowers → useFollowers(liste)     composables/use-followers.ts:24
└─ store.follow() = followOnce(() => [ … ])                         composables/use-followers.ts:40
   └─ followValue(api.sessions.onChanged, api.sessions.list, accept) stores/sessions.ts:147
      └─ shallowRef im Store  →  computed in der Komponente  →  Vorlage
Abbau der Umgebung: Scope endet → jede Anmeldung meldet sich ab (architecture/100)
```

## Regeln und Leitplanken

| Regel | Werkzeug | Beleg |
|---|---|---|
| Schichten: Store und Composable ohne Komponente; reines Modul ohne Store, Komponente und Composable außer der Sprache; Komponente nur `.vue`; API-Zugang ohne Store; niemand importiert den Einstieg | fallow-Zonen `renderer-*` und je Kern-Erweiterung `core-plugin-renderer/<id>` (Zonen `.fallowrc.jsonc:182-209`, Regeln `:253-360`) | `tests/lint/richtungen.test.ts` |
| Reine Module ohne `vue` und `pinia`; ein `.ts` unter `components/` gilt als reines Modul | ESLint `allowedModules.vue` | `tests/lint/schichten-der-oberflaeche.test.ts` |
| Komponenten und Composables rufen nur lesende Einträge (`reads: true`) | ESLint `allowedCalls.componentApi` (`eslint.config.js:379`), aus dem Vertrag erzeugt | `tests/lint/komponenten-ohne-schreiben.test.ts` |
| Keine Host-APIs, kein `localStorage`, Zuhörer an `window`/`document` nur über `useDomEvent`/`useWindowKey`, `target="_blank"` verboten | ESLint `allowedCalls` | `tests/lint/grenzen.test.ts`, `speicher-der-oberflaeche.test.ts`, `fenster-tasten.test.ts` |
| Kürzel nur über `useKeys` und das Register; eigene Tasten nur in `ownWindowKeys` (`eslint.config.js:55`) | ESLint | `tests/lint/tasten-aus-dem-register.test.ts`, `fenster-tasten.test.ts` |
| Offener Dialog nur aus dem Stapel (`stores/overlays.ts`), nicht aus dem DOM | ESLint `dialogQuery` | `tests/lint/offene-dialoge.test.ts` |
| Text nur aus dem Katalog | Lint-Test | `tests/lint/feste-texte.test.ts` |
| Feste Farben und Schriften nur in `styles/tokens.css`; keine Schrift unter 12 px | Lint-Test | `tests/lint/gestaltung.test.ts` |
| Keine festen Inline-Stile aus Skript | ESLint, Lint-Test | `tests/lint/feste-inline-stile.test.ts` |
| `v-html` nur für abgesichertes HTML | Lint-Test | `tests/lint/v-html-abgesichert.test.ts` |
| Logik nicht in `.vue`: kein `switch`, Skriptblock höchstens 150 Zeilen | ESLint `vue/max-lines-per-block` (`eslint.config.js:731`) | `tests/lint/logik-neben-komponenten.test.ts` |
| Höchstens 400 Codezeilen je Datei unter `src/` | ESLint `max-lines` (`eslint.config.js:688`) | – |
| Tests ersetzen `app/api` nicht mit `vi.mock` | ESLint `allowedCalls.fakeApiMock` | `tests/lint/fake-api-ohne-mock.test.ts` |
| `src/` importiert nie die Werkbank | ESLint `allowedModules.clickdummy` | `tests/lint/grenze-der-werkbank.test.ts` |
| Größe des Einstiegs (872.912 Bytes, Toleranz 10 %) | `npm run budget` (`scripts/quality/entry-budget.json`) | `tests/unit/scripts/entry-budget.test.ts` |
| Folgen nur in einem Scope, Abmelden mit ihm | Konvention, `followOnce` und `useFollowers` | `tests/unit/renderer/src/composables/` |

## Erweiterungspunkte

- Neue Seite im Hauptbereich: Name in `simplePages` (`frame/pages.ts:16`), Komponente in `components/frame/MainPages.vue`, Auslöser mit `navigate`; die Seite einer Kern-Erweiterung meldet ihr Teil unter `plugins/<id>/` an (`pagesOf(corePlugins)`). Rezept [Ansicht im Hauptbereich](../../../docs/howto/ansicht-im-hauptbereich.md).
- Neuer Dialog: über `stores/dialogs.ts` und `ModalDialog.vue`. Rezept [Dialog](../../../docs/howto/dialog.md).
- Neuer Befehl mit Kürzel: Register in `src/shared/commands.ts`, Handler über `useKeys`. Rezepte [Menübefehl mit Kürzel](../../../docs/howto/menuebefehl-mit-kuerzel.md), [Kürzel in der Übersicht](../../../docs/howto/kuerzel-in-der-uebersicht.md).
- Neue gemerkte Einstellung: Eintrag in `SETTINGS`, gelesen über `useSettingsStore`. Rezept [Gespeicherte Einstellung](../../../docs/howto/gespeicherte-einstellung.md).
- Neues Feld am Ticket: Rezept [Feld am Ticket](../../../docs/howto/feld-am-ticket.md).
- Neue Quelle der Suche: `SearchSource` unter `search/sources/`, registriert in `composables/use-search-sources.ts`.
- Neuer Store, der dem Hauptprozess folgt: `follow = followOnce(…)` und Eintrag in `App.vue` oder `composables/use-environment-followers.ts`. Rezept [Beobachtetes Ding](../../../docs/howto/beobachtetes-ding.md) für die Seite des Hauptprozesses.
- Neue Datei: Ort nach der [Ordnerregel der Oberfläche](../../../docs/architecture.md#ordnerregel-der-oberfläche).
- Neuer Entwurf: Clickdummy unter `.scratch/<bereich>/prototype/<thema>/`. Rezept [Clickdummy](../../../docs/howto/clickdummy.md). Prüfen in der echten App: [Live-Prüfung](../../../docs/howto/live-pruefung.md).

## Kennzahlen

- 1.555 Dateien, 162.313 Zeilen unter `src/renderer/src/` (ohne `scripts/clickdummy/`).
- 799 Komponenten, 116 Stores, 236 Composables, 348 reine Module (`.ts` außerhalb von `stores/`, `composables/`, `components/`, `app/`).
- Größte Dateien (Zeilen gesamt, in Klammern ungefähr Codezeilen): `frame/main-view.ts` 609 (400), `stores/terminals.ts` 596 (396), `frame/layout.ts` 587 (389), `stores/view.ts` 575 (383), `sessions/start-steps.ts` 538, `stores/shells.ts` 524 (354), `stores/new-session.ts` 512 (379), `stores/workflow-writes.ts` 495 (381), `composables/use-canvas-document.ts` 485 (385). Sieben Dateien liegen weniger als 20 Codezeilen unter der Grenze von 400.
- Breiteste Stores: `stores/view.ts` gibt 72 Mitglieder zurück und wird von 83 Dateien unter `src/` und 124 Testdateien importiert; `stores/terminals.ts` 44 Mitglieder, 37 Importeure; `stores/workflow-state.ts` 87 Importeure.
- Meistgeänderte Datei seit 2026-10-18: `stores/terminals.ts` mit 116 Commits.
- `api` importieren 86 Komponenten, 72 Composables, 86 Stores und 3 reine Module (`menus/window-commands.ts`, `workflow/workflow-images.ts`, `workflow/handoff-chat.ts`).
- Tests unter `tests/unit/renderer/`: 870 Dateien, davon 347 `*.node.test.ts`, 383 unter `components/`, 31 `*.ssr.test.ts`.
- Gespiegelte Tests (Datei mit demselben Namen unter `tests/unit/renderer/src/`): reine Bereichsmodule fast vollständig (`frame` 38 von 41, `terminal` 22 von 23, `canvas` 18 von 19, `sessions` 54 von 62); lückenhaft bei `preview` (34 von 66), `stores` (61 von 116), `composables` (85 von 236), `components` (239 von 799). Ohne Spiegel sind etwa `stores/studio-ideas.ts` (267 Zeilen), `stores/entry-menu.ts` (245), `stores/personas.ts` (243), `stores/right-sidebar.ts` (234). Die Lücken bei Komponenten und Stores verfolgen die Tickets unter `testing/` (siehe unten).
- Gestaltung: 26.278 Zeilen `<style>` in `.vue` gegen 1.874 Zeilen unter `styles/`; 147 Variablen in `tokens.css`; keine feste Farbe in `.vue`.

## Schulden und Reibung

- `src/renderer/src/stores/view.ts:490`: Der Store gibt 72 Mitglieder zurück (Ansicht, Felder, Teiler, Maximieren, Behalten, Sprünge zur Zeile, Datei-Öffnen, Randzonen). Jede Änderung am Rahmen berührt eine Datei, die 85 Dateien und 128 Tests importieren; mit 383 Codezeilen ist kaum Platz. → Ticket 02.
- `src/renderer/src/stores/terminals.ts:342-441`: Platzieren von Sessions in Feldern (`open`, `openSessionAt`, `replaceWithSession`, `openSessionInto`, `openSessionBeside`, `closePane`, `switchSession`) steht neben Anhängen, Aufbau und Wiederaufnehmen. Die Datei ist die meistgeänderte der Oberfläche und liegt 4 Zeilen unter der Grenze. → Ticket 03.
- `src/renderer/src/frame/main-view.ts:548-609`: Elf Abfragen an `Content` und `View` (`terminalOf` bis `fileOf`) stehen hinter dem Reducer. Die Datei steht genau an der Grenze von 400 Codezeilen; der nächste Schritt im Reducer scheitert an `max-lines`. → Ticket 04.
- `docs/architecture.md:70-88`: Die Tabelle der Bereiche nennt `agent-inbox`, `browser` und `workflows` nicht, obwohl es die Ordner unter `src/renderer/src/` und `components/` gibt; seit PR #49 fehlt auch `components/worktrees/` (`extensions` steht drin, `plugins/` in der Ordnertabelle `:46`). Wer eine Datei einordnet, findet ihren Bereich nicht in der Regel. → Ticket 05.
- `DESIGN.md:78-84` gegen `src/renderer/src/styles/tokens.css:163-166`: DESIGN.md nennt eine Abstandsskala (`xs` 4 px bis `xl` 24 px), `tokens.css` hat dafür keine Variablen. In `.vue` stehen 1.577 feste px-Werte für `padding`, `margin` und `gap` (häufig 8, 6, 4, 12, 10 px), nur 9 über `var(--…)`; `tests/lint/gestaltung.test.ts:17-18` prüft nur Farben und Schriften. → Ticket 06.
- `src/renderer/src/explorer/file-drag.ts:13`, `:65-66`, `:83`, `:95`: Fünf Marken der letzten Züge liegen als `let` auf Modulebene, für Dateien, Sessions, Shells, Felder und neue Karten. Der Bereich `explorer` passt nur zum ersten: Im Explorer nutzt nur `explorer/explorer-pointer.ts:87` das Modul, die übrigen 16 Nutzer sind Ablagen und Quellen des Rahmens (5 Komponenten unter `components/frame/`, `composables/use-pane-handle.ts`, `use-picker-choice.ts`, `use-session-tree-drag.ts` …), und `stores/drag.ts:4` hält den Zustand des Ziehens daneben. → Ticket 07.
- `src/renderer/src/components/sessions/` (26 Dateien `Worktree*`/`worktree-*.css`) und `src/renderer/src/sessions/worktree-*.ts` (8 Dateien): Die Ansicht der Worktrees hat keinen eigenen Bereich. `components/sessions/` ist mit 190 Einträgen der größte Komponentenordner. PR #49 hat `components/worktrees/` (4 Komponenten) und `plugins/worktrees/index.ts` angelegt, aber nichts aus `sessions` umgezogen; die Ansicht der Worktrees liegt jetzt in drei Ordnern. → Ticket 08.
- `src/renderer/src/composables/use-load-plan.ts:16`: Die Datei heißt `use-…`, exportiert aber `loadPlan`, ein reaktives Modell, das nach der Ordnerregel `create…` hieße; der Typ `Step` (`:5`) mischt Fenster, Projekt und `recent` der Startseite (`components/start/StartPage.vue:33`). Kleine Reibung beim Lesen, kein eigenes Ticket.
- `src/renderer/src/app/api.ts:3-4`: Der Kommentar verweist auf „Arbeitspaket 5.1“ für `provide`/`inject`; im Plan Politur ist 5.1 etwas anderes. Der Verweis führt ins Leere (siehe Offene Fragen).
- `src/renderer/src/components/preview/FilePreview.vue:80` und `composables/use-canvas-sync.ts:37`: Ein ganzer Bereich der API (`api.preview`, `api.canvas`) geht als Wert in ein Composable; der Typ engt ihn mit `Pick` auf lesende Einträge ein, die Lint-Regel `componentApi` sieht aber nur den Ausdruck `api.x.y`. Heute ohne Schaden, die Regel hat dort eine Lücke.
- `src/renderer/src/composables/`: 246 Dateien in einem Ordner ohne Unterordner; die Bereiche erkennt man nur am Präfix (`use-session-*` 16, `use-native-*` 17, `use-canvas-*` 12). Siehe Offene Fragen.
- 27 Beobachter mit `flush: 'sync'` (einer neu mit PR #49 in `composables/use-native-mail.ts`), etwa `stores/git-bar.ts:40`, `stores/personas.ts:46`, `composables/use-overlay.ts:29`. Jeder läuft mitten in der Änderung, die ihn auslöst; die Gründe stehen nicht überall daneben.

## Was PR #49 gebracht hat (gemergt in `94b02eb4a`)

- Neu: `plugins/` (`define.ts`, `index.ts`, `leaving.ts`, je Kern-Erweiterung `canvas/`, `inbox/`, `system-monitor/`, `worktrees/`), `extensions/`, `components/extensions/`, `components/worktrees/` (4 Komponenten); Stores `user-extensions`, `extension-trust`, `extension-development`, `native-extensions`, `plugin-slots`, `plugin-failures`, `worktree-management`; `frame/plugin-slots.ts`, `composables/use-plugin-scopes.ts`, `use-plugin-states.ts`.
- Seiten kommen auch aus Kern-Erweiterungen: `simplePages` in `frame/pages.ts:16` nimmt `pagesOf(corePlugins)` auf; Inbox und Systemmonitor stehen nicht mehr fest in der Liste. Die Bereichsordner (`agent-inbox/`, `canvas/`, `system-monitor/`) bleiben, das Teil unter `plugins/<id>/` meldet nur ihre Beiträge an.
- Die Ordnerregel kennt die Zonen `core-plugin-renderer/<id>` und `renderer-plugins` (`.fallowrc.jsonc:200-206`); `docs/architecture.md` nennt `src/renderer/src/plugins/` in der Ordnertabelle (`:46`) und `extensions` in der Tabelle der Bereiche (`:85`).
- Geändert: `composables/use-followers.ts`, `use-environment-followers.ts`, `frame/view-transitions.ts`, `components/preview/FilePreview.vue`, `stores/worktree-files.ts`. `stores/view.ts`, `stores/terminals.ts`, `frame/main-view.ts`, `explorer/file-drag.ts` und `styles/` hat PR #49 nicht geändert.

## Laufende Änderungen

- Plan [Clickdummy-Werkbank](../../user-interface/specs/clickdummy-werkbank.md): user-interface/19–21 offen (gleicher Start wie die App, Panel, Aktionen).
- Viele Umbauten aus dem Plan [Politur](../../architecture/specs/politur.md) stehen in der Prüfspalte (siehe unten): Navigation an einer Stelle, Overlays, Befehle aus dem Register, Besitz über Vues Scope, Ordnerregel.

## Bestehende Tickets zu diesem Baustein

Stand 18. Dezember 2026, nach der Konsolidierung ins Epic „Software Design“ (Zuordnung in [software-design.tsv](../../../docs/agents/scratch-migration/software-design.tsv)). Offen heißt: Status nicht `resolved`, `archived` oder `wontfix`; die Prüfspalte ist `stage: verify`. Der Status hinter jedem Ticket ist der Stand beim Erfassen der Karte.

### Umgezogen

Offene Tickets, die jetzt in diesem Baustein stehen.

- `oberflaechen-architektur/09` — Canvas-Logik aus den Komponenten herausziehen und prüfen — ready-for-agent, 1 Kriterium offen (E2E kürzen) — passt, weil es Logik aus `.vue` in reine Module zieht. (früher `architecture/104`)
- `oberflaechen-architektur/10` — Tote CSS-Klasse `.top` in EnvironmentView — needs-triage — passt, weil es das Design-System und `EnvironmentView.vue` betrifft. (früher `user-interface/11`)
- `oberflaechen-architektur/11` — `stores/workflow.ts` nach Aufgabe teilen — ready-for-agent, 1 Kriterium offen (keine Store-Datei über 500 Zeilen) — passt, weil das offene Kriterium heute an `stores/terminals.ts`, `stores/view.ts` und `stores/shells.ts` hängt; Tickets 02 und 03 lösen es mit. (früher `workflow-board/55`)

### Bei Nachbarbausteinen

Berühren diesen Baustein, stehen aber in einem Nachbarbaustein.

- `testarchitektur/49` — Terminal-Logik aus `TerminalPane.vue` herausziehen und prüfen — needs-triage, 1 Kriterium offen (optional) — passt, weil es Logik aus einer Komponente zieht.

### In der Prüfspalte (bleibt)

Umgesetzt, warten auf die Abnahme; sie bleiben in ihrem Bereich, bis sie geschlossen sind.

- `architecture/100` — Besitz in der Oberfläche über Vues Scope — ready-for-agent, verify — passt, weil es `useFollowers`/`followOnce` und das Abmelden mit dem Scope der Ansicht eingeführt hat.
- `architecture/109` — Ordnerregel der Oberfläche aufschreiben und anwenden — ready-for-agent, verify — passt, weil es die Ordnerregel und die Zonen `renderer-*` festlegt.
- `architecture/79` — Schreibende Aufrufe in Komponenten hinter Stores — ready-for-agent, verify — passt, weil es die Regel `componentApi` betrifft.
- `architecture/18` — Lint: keine Host-APIs in der Oberfläche — ready-for-agent, verify — passt, weil es eine Leitplanke der Oberfläche ist.
- `architecture/17` — Rückfrage in der App statt `window.confirm` beim Verlassen einer Canvas — ready-for-agent, verify — passt, weil es die Wächter beim Verlassen (`stores/leave-guards.ts`) betrifft.
- `architecture/97` — `terminals.ts` teilen; `followWorkflow` nach `workflow/`; `write-queue.ts` umbenennen — ready-for-agent, verify — passt, weil es den ersten Schnitt des Terminals-Stores gemacht hat; Ticket 03 setzt dort an.
- `architecture/76` — Entscheidung: Ordnerumzug nach `features/` — ready-for-agent (entschieden: kein Umzug), verify — passt, weil es die Ordnung der Oberfläche festlegt.
- `architecture/106` — Ordnerstruktur aufräumen — ready-for-agent, verify — passt, weil es `components/` nach Bereichen geteilt hat.
- `user-interface/10` — Navigation an einer Stelle; Ansichten aus einem Register — ready-for-agent, verify — passt, weil es `navigate` und `frame/pages.ts` gebaut hat.
- `user-interface/13` — Keine festen Inline-Stile in der Oberfläche — ready-for-agent, verify — passt, weil es eine Leitplanke der Gestaltung ist.
- `user-interface/14` bis `user-interface/18` — Clickdummy-Werkbank: Gerüst, Panel, statischer Build, Pilot, Skill — needs-triage, verify — passen, weil die Werkbank Teil des Bausteins ist.
- `app-rahmen/46` — Anordnung als Modell, ohne sichtbare Änderung — ready-for-agent, verify — passt, weil es `frame/layout.ts` als Modell eingeführt hat.
- `app-rahmen/49` — Befehle ausführen und Tasten aus dem Register — ready-for-agent, verify — passt, weil es `useKeys` und das Register betrifft.
- `app-rahmen/50` — Ein Schema für Einstellungen — ready-for-agent, verify — passt, weil es `useSettingsStore` betrifft.
- `app-rahmen/51` — `EnvironmentView.vue` entlasten — ready-for-agent, verify — passt, weil es die Wurzel der Umgebung zerlegt hat.
- `app-rahmen/52` — Overlays: ein Zustand für den offenen Dialog; eine Rückfrage — ready-for-agent, verify — passt, weil es `stores/overlays.ts` und `stores/dialogs.ts` betrifft.
- `app-rahmen/64` — Bereiche als Modell, ohne sichtbare Änderung — ready-for-agent, verify — passt, weil es das Modell der Bereiche im Ribbon betrifft.
- `terminal/79` — `TerminalView` und ein Store für alle Terminals — ready-for-agent, verify, 2 Kriterien offen — passt, weil es die Terminals in der Oberfläche ordnet.
- `quality/17` — Duplikate in Vue-Komponenten auflösen — ready-for-agent, verify — passt, weil es Komponenten betrifft.
- `quality/20` — Komplexität im Workflow-Board senken — ready-for-agent, verify — passt, weil es Board-Komponenten betrifft.
- `security/10` — `v-html` nur für abgesichertes HTML — ready-for-agent, verify — passt, weil es eine Leitplanke der Oberfläche ist.

### Bleibt im Fachbereich

Produktfunktionen bleiben in ihrem Fachbereich. Technische Tickets bleiben, wenn sie zu einem Plan oder PR #49 gehören, gerade gebaut werden oder nicht eindeutig zu einem Baustein gehören; der Grund steht dahinter.

- `user-interface/19` — Clickdummy-Werkbank: Knopf „Prototyp“ verdeckt nichts — needs-triage — passt, weil es die Werkbank betrifft. Bleibt: Teil des Plans „Clickdummy-Werkbank“ (user-interface/14 bis 21).
- `user-interface/20` — Clickdummy-Werkbank: gleicher Start wie die App — needs-triage — passt, weil es den Start in `main.ts` mit dem Kit teilen will. Bleibt: Teil des Plans „Clickdummy-Werkbank“ (user-interface/14 bis 21).
- `user-interface/21` — Clickdummy-Werkbank: eigene Aktionen im Panel — needs-triage — passt, weil es die Werkbank betrifft. Bleibt: Teil des Plans „Clickdummy-Werkbank“ (user-interface/14 bis 21).
- `app-rahmen/54` — Nativen Session-Menürückruf an seinen Fensterbereich binden — ready-for-agent, build, 1 Kriterium offen — passt, weil es den Besitz eines Rückrufs im Fenster betrifft. Bleibt: steht in der Spalte „Bauen“.
- `performance/04` — Einstieg: Ansichten und zweite Sprache nachladen — ready-for-agent, 1 Kriterium offen (Startzeit) — passt, weil es den Einstieg der Oberfläche betrifft. Bleibt: mehrere Karten nennen es.
- `quality/21` — Komplexität in Explorer und Canvas senken — ready-for-agent, 1 Kriterium offen — passt, weil es Komponenten der Oberfläche betrifft. Bleibt: mehrere Karten nennen es.

### Hinweise

Nicht hier, sondern bei `testarchitektur`: die Komponententests `testarchitektur/40` bis `testarchitektur/48`, `testing/89`, `testing/96` und `testing/102`, obwohl sie die Oberfläche prüfen.

## Offene Fragen

- Bleibt `composables/` flach, oder bekommt es Unterordner je Bereich wie die reinen Module? architecture/76 hat einen Umzug nach `features/` verworfen; über Unterordner in `composables/` und `stores/` sagt die Ordnerregel nichts.
- Ist `provide`/`inject` für `api` noch geplant (`app/api.ts:3`)? Heute tauscht Vitest das Modul; die Werkbank nutzt einen falschen Transport. Wenn nicht, gehört der Kommentar weg.
- Wie viele der 27 `flush: 'sync'`-Beobachter sind nötig? Eine Sichtung bräuchte je Fall einen Test, der ohne `sync` scheitert.
- Beantwortet durch PR #49: Inbox, Canvas und Systemmonitor bleiben Bereiche der Oberfläche; `plugins/<id>/` hält nur ihre Anmeldung (Seite, Beiträge zu den Behältern). Offen bleibt, ob die Tabelle der Bereiche (Ticket 05) `plugins/` erwähnt.
