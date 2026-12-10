# Architektur im Überblick

Stand: 10. Dezember 2026 (Branch feature/fundament, nach codebase-quality/80). Beschreibt den Ist-Zustand, nicht das Zielbild. Gründe: [ADR 0015](adr/0015-hauptprozess-als-duenne-schicht.md) (dünner Hauptprozess, Ports), [ADR 0014](adr/0014-ausgaben-und-ereignisse-als-schemas.md) (Vertrag als Schemas), [ADR 0010](adr/0010-komponententests-mit-happy-dom.md) (Logik außerhalb der Komponente; wo sie liegt, sagt die [Ordnerregel der Oberfläche](#ordnerregel-der-oberfläche)). Rezepte für häufige Änderungen: [docs/howto/](howto/README.md). Begriffe: [GLOSSARY.md](../GLOSSARY.md), Abschnitt „Für Entwickler“.

Kein Umzug in Ordner `features`: Die Ordner bleiben, wie sie sind (Entscheidung in `.scratch/technik/issues/135-entscheidung-ordnerumzug-features.md`).

## Schichten und Ordner

Drei Prozesse: Hauptprozess (Node und Electron), Preload, Oberfläche (Vue 3 und Pinia). `src/shared` läuft in beiden und ohne Electron. Die Spalte „Darf importieren“ nennt die Zonen aus `.fallowrc.jsonc`.

**Hauptprozess** (`src/main/`)

| Ordner | Was hinein gehört | Darf importieren |
|---|---|---|
| `src/main/index.ts` | Einstieg: `compose(hostParts(), hostShell)` | alles (Zone app) |
| `src/main/app/` | Zusammenbau `src/main/app/compose.ts` (Teile `AppParts`: Plattform, Dateien, Wächter, CLI, PTY, App-Daten, Fenster, Menüs, Aufzeichnung; importiert keinen Adapter, technik/168; gibt ein `Disposable` zurück), echte Teile `src/main/app/host-parts.ts` (`hostParts(platform)`, der E2E-Einstieg ersetzt die Plattform), Lebenszyklus von Fenster und Beenden. Was der Zusammenbau anmeldet, geht über `own()` in die eine Liste `src/main/app/lifecycle.ts`; Abbau und Schritte beim Beenden entstehen daraus (technik/163); die Bereiche der Fenster sind Kinder dieser Liste (technik/177) | alles |
| `src/main/ports/` | Schnittstellen zu Fremdem oder Langsamem (Dateien, PTY, Claude CLI, Electron …; Fenster `src/main/ports/app-windows.ts`, Menüs `src/main/ports/menu-host.ts`, Aufzeichnung `src/main/ports/diagnostics.ts`, technik/169). Nur Daten, `Uint8Array`, Rückrufe, `Disposable` (einmal definiert in `src/main/ports/disposable.ts`) | shared |
| `src/main/adapters/` | Umsetzung je Port, ein Ordner je Bibliothek, etwa `src/main/adapters/electron/`, `src/main/adapters/node-files/`, `src/main/adapters/node-pty/`, `src/main/adapters/chokidar/` | ports, shared |
| `src/main/ipc/` | `src/main/ipc/router.ts` (prüft Absender und Eingabe), Routen je Bereich des Vertrags in `src/main/ipc/routes/` mit `router.area(bereich, { … })` (ein fehlender Handler scheitert beim Übersetzen), gesammelt in `src/main/ipc/routes/all.ts` | main, ports, shared |
| `src/main/lifecycle/` | `disposeAll` in `src/main/lifecycle/index.ts`: gibt viele frei, das Jüngste zuerst; fängt je Eintrag und protokolliert. Dort auch `Scope`, das eine Besitz-Primitiv (`own`, `disown`, `dispose`, Kind mit `parent`); die Liste der App und `WindowScope` erben davon (technik/177) | wie Funktionen |
| `src/main/page/` | Was der Hauptprozess von einer Seite weiß: `src/main/page/publish.ts` (`publish` an eine Seite, `broadcaster` an alle), `src/main/page/window-scope.ts` (Bereich je Fenster), `src/main/page/window-notice.ts` (Hinweis im Fenster, sonst Dialog des Systems), `src/main/page/page-guards.ts` (Schutz jeder Seite bei `web-contents-created`: keine Navigation, kein neues Fenster, kein `webview`), `src/main/page/page-health.ts` (Rückfrage bei Absturz, hängender Seite und gescheitertem Laden). Keine Funktion: ohne Einstiegsdatei, jede Datei darf importiert werden | wie Funktionen; von den Funktionen nur `diagnostics` und `lifecycle` |
| Funktionen: alle übrigen Ordner, etwa `src/main/sessions/`, `src/main/explorer/`, `src/main/workflow/`, `src/main/settings/`, `src/main/menu/`, `src/main/windows/` (auch `src/main/lifecycle/`) | Lesen, Schreiben, Beobachten, Starten über Ports; Zustand als Objekt aus einer Funktion `create…`, die der Zusammenbau aufruft. Jede Funktion hat die Einstiegsdatei `index.ts`: Sie exportiert nur, was andere Ordner brauchen; andere Ordner, auch app, ipc und page, importieren nur sie (codebase-quality/77). Tests dürfen ins Innere | ports, shared, page; Adapter nur als Typ; nichts aus `src/main/ipc/`; andere Funktionen nur nach der Ordnung in `.fallowrc.main.jsonc` (ohne Kreis) |

**Preload und shared**

| Ordner | Was hinein gehört | Darf importieren |
|---|---|---|
| `src/preload/` | `src/preload/index.ts` legt `window.minimap` an: `createApi(transport)` aus `src/shared/contract/client.ts`. Nichts je Kanal | shared |
| `src/shared/contract/` | Der Vertrag: je Bereich eine Datei, gesammelt in `src/shared/contract/index.ts`; Bausteine in `src/shared/contract/define.ts`. `MinimapApi`, `createApi` und die Fake-API entstehen in einer Schleife daraus (technik/172) | nur shared |
| `src/shared/` (übrig) | Typen und Entscheidungen als reine Funktionen; Katalog `src/shared/i18n/de/` und `src/shared/i18n/en/`; Befehls-Register mit Kürzeln `src/shared/commands.ts` (`matchesKeys`, `execute`) und `src/shared/app-menu-commands.ts` | nur shared |

**Oberfläche** (`src/renderer/src/`)

| Ordner | Was hinein gehört | Darf importieren |
|---|---|---|
| `src/renderer/src/main.ts`, `src/renderer/src/App.vue` | Einstieg; niemand importiert die Datei `src/renderer/src/main.ts` (Zone renderer-entry, nur `index.html` lädt sie) | alles der Oberfläche außer dem Einstieg |
| `src/renderer/src/app/` | `src/renderer/src/app/api.ts`: einziger Zugriff auf `window.minimap` | reine Module, shared |
| `src/renderer/src/stores/` | Pinia: Zustand, `api.*`-Aufrufe, die Daten ändern, `follow()` für Ereignisse (mit `followOnce`; gerufen nur aus der Liste `useFollowers` in `App` bzw. in `src/renderer/src/composables/use-environment-followers.ts`, das `EnvironmentView` aufruft; deren Scope beim Abbau alles abmeldet, technik/179) | app, composables, reine Module, shared; keine Komponente |
| `src/renderer/src/composables/` | TypeScript mit `vue`, das weder Komponente noch Store ist: `use-…` für Komponenten, etwa `src/renderer/src/composables/use-overlay.ts`, und reaktive Modelle aus `create…`, etwa `createEditModel` | app, stores, reine Module, shared; keine Komponente |
| `src/renderer/src/components/` | nur `.vue` (und ihr CSS), je Bereich, dazu `ui/`, `dialogs/`; `api.*` nur nach Erlaubnisliste | app, stores, composables, reine Module, shared |
| reine Module: je Bereich ein Ordner (siehe [Ordnerregel der Oberfläche](#ordnerregel-der-oberfläche)) | TypeScript ohne `vue`, `pinia` und Store: Entscheidungen der Oberfläche | app, andere reine Module, shared; aus `composables/` nur die Sprache `src/renderer/src/composables/use-i18n.ts` |

### Ordnerregel der Oberfläche

Jede Datei unter `src/renderer/src/` findet ihren Ordner mit zwei Fragen, in dieser Reihenfolge (codebase-quality/80). Es entscheidet, was die Datei ist und wofür sie gebaut ist, nicht wer sie heute benutzt.

**1. Was ist die Datei?**

| Sie ist … | Ordner |
|---|---|
| eine Komponente (`.vue`) | `components/…`, weiter mit Frage 2 |
| ein Store (`defineStore` von Pinia) | `stores/`, eine Datei je Store |
| TypeScript, das `vue` braucht (`ref`, `computed`, `watch`, Lebenszyklus, `inject`), aber keine Komponente und kein Store: ein Composable `use…` oder ein reaktives Modell `create…`; auch wenn es Stores benutzt | `composables/`, Dateiname `use-….ts` |
| der Zugang zu `window.minimap` | `app/` |
| TypeScript ohne `vue` und `pinia` (auch Worker `*.worker.ts`): ein reines Modul | Ordner seines Bereichs, weiter mit Frage 2 |
| eine Entscheidung über die Daten selbst (Ticket, Session, Datei), die nichts von der Oberfläche weiß: kein DOM, kein Text aus `m()`, keine Ansicht, keine Taste, kein Knopf; der Hauptprozess könnte sie ebenso brauchen | nicht hier: `src/shared/`. Was die Oberfläche anzeigt oder anbietet (welche Aktion, welcher Status als Wort), bleibt im Bereich |

Unter `components/` liegt kein TypeScript, nur `.vue` und ihr CSS. `assets/` (Schriften) und `styles/` (gemeinsames CSS) halten keinen Code. Die Logik einer Komponente ist ein reines Modul im Ordner ihres Bereichs oder, wenn sie `vue` braucht, ein Composable.

**2. Zu welchem Bereich gehört sie?** Ein Bereich hat zwei Ordner mit demselben Namen: `components/<bereich>/` für seine Komponenten und `<bereich>/` für seine reinen Module. Der Bereich ist der, für den die Datei gebaut ist; was sie nur benutzt (Text, Fehler, Formate, Menüs, andere Bereiche), zählt nicht. So liegen eine Komponente und ihre Logik im selben Bereich.

| Bereich | Wofür |
|---|---|
| `canvas` | Canvas-Dateien (`.canvas`) ansehen und bearbeiten |
| `explorer` | der Dateibaum: Einträge, Symbole, Tasten, Ziehen, Schutz beim Bearbeiten |
| `search` | Suche nach Dateien und Ordnern (mit Worker) |
| `preview` | Vorschau und Editor einer Datei: Markdown, Diagramme, Hervorhebung, Speichern |
| `sessions` | Sessions: Liste, Baum, Raster und Kacheln, Status, Leseansicht, neue Session, Aufbau einer Session bis zum ersten Bild |
| `terminal` | das Terminal einer Session (xterm): Tasten, Größe, Links, Einfügen, Aussehen |
| `workflow` | das Board: Tickets, Features, Epics, Vorlagen, Einstellungen des Boards |
| `setup` | „Projekt einrichten“ |
| `start` | die Startseite: zuletzt geöffnete Umgebungen, Ordner wechseln |
| `frame` | der Rahmen des Fensters: was Fenster und Hauptbereich zeigen, Verlauf mit Zurück und Vor, „Gehe zu“, Titelzeile, Seitenleiste, Teiler, Hinweise des Hauptprozesses ans Fenster |

Drei Ordner reiner Module haben keine Komponenten, weil alle Bereiche sie benutzen: `errors/` (Fehler lesbar machen und ins Protokoll melden), `menus/` (Einträge und Tastatur der Menüs, Kürzel je System), `util/` (kleine Helfer ohne Bereich: Formate in der Sprache der App, „nur die letzte Antwort zählt“, Messung). Ein neuer Helfer kommt nur nach `util/`, wenn er zu keinem Bereich gehört.

Zwei Ordner für Komponenten haben keine reinen Module; für sie gilt Frage 2 nicht:

- `components/ui/`: Bausteine, die mehrere Bereiche benutzen und die keinen Store kennen, etwa Symbol, Ladehinweis, Fehlerdetails, Kontextmenü, der Rahmen eines modalen Dialogs. Ein Baustein liegt hier, auch wenn seine Logik in einem Ordner ohne Komponenten liegt (Kontextmenü: `menus/`).
- `components/dialogs/`: Dialoge, die das Fenster als Ganzes öffnet (aus `src/renderer/src/App.vue` oder über `src/renderer/src/stores/dialogs.ts`), etwa „Neue Session“, „Umbenennen“, „Beenden?“. Ein Dialog, den nur ein Bereich öffnet, liegt in dessen Ordner (Board: `components/workflow/`).

**Warum reine Module die Sprache importieren dürfen:** `m()` und `currentLocale()` aus `src/renderer/src/composables/use-i18n.ts` lesen die Sprache, die die Oberfläche einmal hält. Ein reines Modul, das Text baut, ruft sie auf, statt jeden Text als Parameter zu bekommen; aufgerufen in einem `computed` oder einer Vorlage folgt der Text so jedem Wechsel. Das Modul selbst legt keinen reaktiven Zustand an. Jedes andere Composable bleibt reinen Modulen verboten; braucht eines nur einen Typ daraus, gehört der Typ in das reine Modul.

**Geprüft:** fallow (`.fallowrc.jsonc`) und ESLint (`allowedModules.vue` in `eslint.config.js`) nach demselben Modell: Komponente ist nur `components/**/*.vue`; TypeScript außerhalb von `stores/`, `composables/` und dem Einstieg ist ein reines Modul (ESLint: ohne `vue` und `pinia`; fallow: ohne Store, Komponente und Composable außer der Sprache, Zone `renderer-language`). Ein `.ts` unter `components/` gilt darum als reines Modul.

## Was wohin gehört

- **Entscheidung** (was geschieht, welcher Wert, welcher Text): reine Funktion in `src/shared`. Zeit kommt als Parameter; kein Dateisystem, kein Node, kein Electron.
- **Zugang zu einer Session** (wer anhängen, fortsetzen, beenden, umbenennen darf, wer worauf wartet): `nextAccess` in `src/shared/sessions/session-access.ts` mit dem Lebenszyklus der Terminals im Zustand, Fälle in `fixtures/session-access/cases.json`; ausgeführt vom Objekt aus `createTerminals` (`src/main/terminal/terminals.ts`), das der Zusammenbau einmal baut (sessions/48). Regeln: `src/main/sessions/CLAUDE.md`.
- **Zugang zum System**: Port in `src/main/ports/`, Adapter in `src/main/adapters/`, eingesetzt im Zusammenbau. Den Wächter (`FileWatcher`) gibt es einmal, als `AppParts.watcher` (technik/167). Electron steht nur in `src/main/adapters/electron/` und `src/main/app/`: Fenster über `WindowHost`, Menüs über `MenuHost`, Bildschirme und Sprachen über `AppShell` (technik/169).
- **Kontextmenü**: Einträge als Daten (`PopupEntry` in `src/main/ports/menu-host.ts`, etwa `entryMenuItems` in `src/main/explorer/entry-menu.ts`); `MenuHost.popup(page, einträge)` gibt die Kennung der Wahl, was sie tut, entscheidet die Funktion.
- **Etwas beobachten und den Stand schicken**: `follow` (mit dem Wächter) oder `poll` (mit Nachsehen) aus `src/shared/util/follow.ts`, keine eigene Schleife; Rezept [Neues beobachtetes Ding](howto/beobachtetes-ding.md). Kein Zustand auf Modulebene im Hauptprozess außerhalb der Adapter: kein `let`, kein `new Map`/`new Set`/`new WindowPart`, kein Setter (`provide…`, `init…`). Was sich ein Teil merkt, steht in einer Fabrikfunktion (`createX`), die `compose` einmal aufruft und über `AppParts` oder Parameter weiterreicht (Muster `createTerminals`, `createLeave`, `createQuit`, `createBoard`); so teilen zwei Aufrufe von `compose` nichts.
- **Textdatei der Umgebung ändern oder anlegen**: ein Aufruf `files.update(environment, entry, change, { expect?, create? })` (Port `src/main/ports/environment-files.ts`, technik/166): lesen, gegen den Stand der Oberfläche prüfen (`expect`), rechnen, schreiben; bei einer Änderung von außen mit dem neuen Stand von vorn. `writeText` ruft nur der Adapter. Für Tickets ist der Helfer `writeTicket` in `src/main/workflow/write-ticket.ts`; die Schreiber im Board machen aus dem Ergebnis mit `writeOutcome` (`src/main/workflow/entries.ts`) ihr Ergebnis im Vertrag. `serially` (`src/main/workflow/board.ts`) nur für die Vergabe von Nummern.
- **Pfade und IDs als Marken** (technik/185): `EntryPath` (ein Eintrag, relativ zur Umgebung) und `AbsolutePath` (ein voller Pfad, wie das System ihn liefert, ohne eigene Schreibweise) in `src/shared/brands.ts`. Der Datei-Port nimmt nur sie; ein voller Pfad als Eintrag scheitert beim Übersetzen. Eine Marke entsteht im Vertrag (`entry`, `filledEntry` in `src/shared/contract/values.ts` mit `v.brand`), an den Rändern der Ports (`resolve`, `checkReference`, `relativePath`, Öffnen der Umgebung) oder über `entryPath`/`absolutePath`; ein `as` für eine Marke nur in diesen Funktionen. `AttachId` entsteht über `attachIdFrom` (`src/shared/claude/claude-cli.ts`). `SessionId` gibt es als Typ, die Sessions führen ihre ID aber noch als `string`.
- **Verkehr zwischen Oberfläche und Hauptprozess**: nur über den Vertrag: `request` (Ergebnis), `message` (ohne Warten), `event` (vom Hauptprozess). Wann Anfrage, wann Nachricht: Kommentar oben in `src/shared/contract/define.ts`.
- **Text der Oberfläche**: im Katalog, deutsch und englisch ([ADR 0005](adr/0005-eigener-katalog-statt-vue-i18n.md)). Logs bleiben deutsch.
- **Ändern aus der Oberfläche**: im Store. Komponenten rufen nur Einträge, die der Vertrag als lesend markiert (`reads: true`, technik/172); Ereignisse (`on…`) und `api.host` immer.
- **Aussehen (CSS)**: Was mehrere Ansichten teilen, steht im Design-System unter `src/renderer/src/styles/` (`src/renderer/src/styles.css` sammelt die Module, `main.ts` lädt es zuerst; jedes Modul sagt oben, was es enthält). In einer `.vue` steht nur, was diese Komponente allein betrifft, als `<style scoped>`. Teilen sich nur die Teile einer Ansicht Regeln, liegen sie in einer `.css` neben ihnen, die die Elternkomponente importiert (etwa `src/renderer/src/components/workflow/ticket-sections.css`); so laden sie weiter erst mit der Ansicht. Allgemeine Namen (`.field`, `.hint`) stehen global nur unter einer Klasse des Rahmens (`.form-dialog .field`), Grundregeln für Elemente in `:where()`. Feste Farben und Schriften nur in `src/renderer/src/styles/tokens.css` (`tests/lint/gestaltung.test.ts`). Prüfen und aufräumen: Skill `design-system-audit`.
- **Sicherheit der Seite (CSP)**: Die Direktiven stehen in `APP_CONTENT_SECURITY_POLICY` (`src/main/adapters/electron/app-protocol.ts`, Kopfzeile von `app://`) und gleich im `<meta>` von `src/renderer/index.html`; `style-src` behält `'unsafe-inline'`, weil xterm.js `<style>`-Elemente und Shiki und Pele `style`-Attribute im eingefügten HTML brauchen (technik/189), daher schützt gegen eingeschleustes CSS allein das Maskieren in der Vorschau (codebase-quality/88).
- **Logik einer Komponente**: in ein reines Modul im Ordner ihres Bereichs oder, wenn sie `vue` braucht, in ein Composable; nicht in die `.vue` und nicht als `.ts` unter `components/` ([Ordnerregel der Oberfläche](#ordnerregel-der-oberfläche)).
- **Befehle und Kürzel**: Titel, Taste und Abschnitt stehen im Register (`src/shared/commands.ts`, App-Menü `src/shared/app-menu-commands.ts`); was ein Befehl tut, steht in einer Tabelle von Handlern je Gruppe, Menü und Taste rufen sie über `execute` (app-rahmen/49). Befehle des App-Menüs mit `window: true` kommen als `app.commandRequested` ans Fenster (`followCommands` in `src/renderer/src/menus/window-commands.ts`); Kürzel der Oberfläche über `useKeys` (`src/renderer/src/composables/use-keys.ts`). Rezept [Menübefehl mit Kürzel](howto/menuebefehl-mit-kuerzel.md).
- **Tasten am Fenster**: `useWindowKey` aus `src/renderer/src/composables/use-window-key.ts`, für Befehle über `useKeys`; eigene Prüfung der Taste nur in den Eingabefeldern aus `ownWindowKeys` (`eslint.config.js`). Overlays melden sich im Stapel an (`src/renderer/src/stores/overlays.ts`); `src/renderer/src/components/ui/ModalDialog.vue` tut das selbst, der offene Dialog aus `dialogs.open` schon, sobald er gesetzt ist. Ob ein Dialog offen ist, fragt die Oberfläche den Stapel, nicht das DOM (Lint `dialogQuery`, app-rahmen/52). Jeder andere Zuhörer an `window` oder `document` und jedes `setInterval`: `useDomEvent` und `useInterval` aus `src/renderer/src/composables/use-dom-event.ts`; sie melden sich mit dem Scope ihres Besitzers ab (technik/179).
- **Was der Hauptbereich zeigt**: eine `View` im Store `src/renderer/src/stores/view.ts`, geändert nur über `navigate(schritte, { ask })` (technik/178): Erst rechnet der Reducer (`advance` in `src/renderer/src/frame/main-view.ts`, auch Zurück zum Raster, „Anordnung öffnen“ und Zurück/Vor), dann fragen die Wächter (`src/renderer/src/stores/leave-guards.ts`), falls ein Feld mit ungespeicherter Datei oder Canvas geht, dann steht der neue Stand, und zuletzt laufen Eintritt und Austritt der anderen Stores über `onNavigated` (Terminals: Terminal anlegen, Meldungen verwerfen; Board: Feature wählen, aufräumen; Verlauf: Eintrag festhalten). Mehrere Schritte in einem Aufruf sind ein Wechsel und ein Eintrag im Verlauf. Wege, die von selbst geschehen (gelöschte Datei, beendete Session, `/clear`), gehen mit `ask: false`. Der Store gibt `view` und `parked` nur zum Lesen heraus; das prüft die Typprüfung. Die Seiten statt des Rasters (Archiv, Beendete, Features, Board) stehen im Register `src/renderer/src/frame/pages.ts` (wann Zurück und Vor sie noch zeigen) und `src/renderer/src/components/frame/MainPages.vue` (ihre Komponente); Rezept [Ansicht im Hauptbereich](howto/ansicht-im-hauptbereich.md).
  - **Zum Verlauf gehört**, was eine Ansicht dauerhaft ausmacht: welche Seite, welches Board und Epic, welche Felder mit welchem Inhalt, wie sie geteilt sind und welches aktiv ist (`viewKey`, `historyView` in `src/renderer/src/frame/view-history.ts`). **Nicht dazu gehört**, was nur die Oberfläche des Augenblicks ist: Scrollen, Schreibmarke und Auswahl im Editor oder Terminal, die Anteile der Teiler (der Schritt `reshape` geht durch denselben Stand, ist aber kein Weg im Verlauf), das vergrößerte Feld, die behaltene Anordnung hinter dem Raster.
- **Gemerkter Zustand der Oberfläche**: über `api.*` in die App-Daten, nie `localStorage`. Eine Einstellung der App ist ein Eintrag in `SETTINGS` (`src/shared/settings.ts`), gelesen und gesetzt über `useSettingsStore` bzw. `settings.get`/`settings.set` (app-rahmen/50, Rezept [Gespeicherte Einstellung](howto/gespeicherte-einstellung.md)).

## Richtung → Werkzeug

Jede Regel hat genau ein Werkzeug (codebase-quality/75). **fallow** (`boundaries` in `.fallowrc.jsonc`) besitzt die Richtungen zwischen den Zonen: wer welche Datei importiert. Die Unit-Tests unter `tests/unit/` liegen in Spiegelzonen (`test-main`, `test-shared` …) und erben die Richtungen ihres Ordners. **ESLint** (`eslint.config.js`) besitzt die Listen erlaubter Module und Aufrufe: `allowedModules` (Modul → erlaubte Globs, für `no-restricted-imports` und `import()`) und `allowedCalls` (für `no-restricted-syntax`, `no-restricted-properties` und `no-restricted-globals`); daraus entsteht je Ort ein Block. Eine Richtung im Hauptprozess bleibt bei ESLint, weil ihre Ratsche in `eslint-suppressions.json` je Datei zählt, was eine Zone nicht kann: Adapter nur als Typ. Die Ordner des Hauptprozesses untereinander prüft ein zweiter Lauf von fallow mit `.fallowrc.main.jsonc` (erbt alles von `.fallowrc.jsonc`, nur die Zonen sind andere): je Funktion eine Zone mit der Einstiegsdatei (`publicFiles`) und eine feste Ordnung ohne Kreis. Eigene Datei, weil `publicFiles` sonst auch die Spiegelzonen der Unit-Tests träfe; dort haben Tests keine Zone.

| Regel | Werkzeug | Test |
|---|---|---|
| shared importiert nichts aus main, preload, Oberfläche | fallow | `tests/lint/richtungen.test.ts` |
| ports nur shared; adapters nur ports und shared | fallow | `tests/lint/richtungen.test.ts` |
| Nur app und ipc importieren aus `src/main/ipc/`; nur der Einstieg kennt app | fallow | `tests/lint/richtungen.test.ts` |
| Preload und Oberfläche importieren nichts aus `src/main/` | fallow | `tests/lint/richtungen.test.ts` |
| Schichten der Oberfläche: Store und Composable ohne Komponente, reines Modul ohne Store, Komponente und Composable außer der Sprache (Zone `renderer-language`), Komponente nur `.vue`, API-Zugang ohne Store, niemand importiert den Einstieg | fallow | `tests/lint/richtungen.test.ts` |
| `src/` importiert nichts aus `tests/`; Unit-Tests wie ihr Ordner | fallow | `tests/lint/richtungen.test.ts` |
| Funktionen importieren Adapter nur als Typ | ESLint (`allowedModules.adapters`), Ratsche | `tests/lint/grenzen.test.ts`, `tests/lint/unterdrueckungen.test.ts` |
| Funktionen im Hauptprozess nur über ihre Einstiegsdatei `index.ts`; Ordner ohne Kreis; ein neuer Ordner braucht eine Zone | fallow (`.fallowrc.main.jsonc`) | `tests/lint/ordner-des-hauptprozesses.test.ts` |
| Board und Einrichtung importieren nichts aus dem Explorer | fallow (`.fallowrc.main.jsonc`) | `tests/lint/ordner-des-hauptprozesses.test.ts` |
| `electron` nur in `src/main/app/`, `src/main/adapters/electron/` und `src/preload/`; einzige Ausnahme der PTY-Helfer unter Windows (technik/169) | ESLint (`allowedModules.electron`), Ratsche | `tests/lint/grenzen.test.ts`, `tests/lint/luecken-der-regeln.test.ts` |
| Node-Module nicht in shared, ports und Oberfläche; `node:fs`, `node:child_process` nur in adapters und app; Board und Einrichtung nur über den Port `environmentFiles` | ESLint (`node`, `fs`, `childProcess`) | `tests/lint/grenzen.test.ts`, `tests/lint/luecken-der-regeln.test.ts` |
| `node-pty`, `chokidar`, Agent SDK, Claude-Dateien, Plattform-Objekt nur in ihrem Adapter bzw. im Zusammenbau | ESLint (`allowedModules`) | `tests/lint/grenzen.test.ts`, `tests/lint/luecken-der-regeln.test.ts` |
| Den chokidar-Adapter importiert nur der Zusammenbau, Typen alle | ESLint (`allowedModules.fileWatcher`) | `tests/lint/grenzen.test.ts` |
| Reine Module der Oberfläche ohne `vue`, `pinia`; ein `.ts` unter `components/` gilt als reines Modul | ESLint (`allowedModules.vue`) | `tests/lint/schichten-der-oberflaeche.test.ts` |
| `ipcMain`, `app.getPath` und Verwandte nur im Zusammenbau (und ipc bzw. der Hülle der App) | ESLint (`allowedCalls`) | `tests/lint/grenzen.test.ts`, `tests/lint/luecken-der-regeln.test.ts` |
| `process.platform` nur in der Auswahl der Plattform | ESLint (`allowedCalls.platform`) | `tests/lint/grenzen.test.ts` |
| Komponente ändert nichts am Backend | ESLint (`allowedCalls.componentApi`, liest `reads` aus dem Vertrag) | `tests/lint/komponenten-ohne-schreiben.test.ts` |
| Jede Anfrage und Nachricht hat einen Handler | Typprüfung (`router.area`) | `tests/unit/main/ipc/routes/coverage.test.ts` (jeder Bereich in `routeAll`) |
| Oberfläche ohne Host-APIs, `localStorage`, eigene Zuhörer an `window`/`document` und `setInterval` außerhalb der Helfer, `target="_blank"` | ESLint (`allowedCalls`, `target` eigener Block) | `tests/lint/grenzen.test.ts`, `tests/lint/speicher-der-oberflaeche.test.ts`, `tests/lint/fenster-tasten.test.ts` |
| Kürzel von Befehlen aus dem Register: kein Handler in `useKeys` prüft die Taste, `useWindowKey` nur in benannten Eingabefeldern | ESLint (`allowedCalls.ownWindowKeys`, `allowedCalls.commandKeyRead`) | `tests/lint/tasten-aus-dem-register.test.ts` |
| E2E-Fälle greifen nur über den Treiber in den Hauptprozess | ESLint | – |
| Tests der Oberfläche ersetzen `app/api` nicht mit `vi.mock` | ESLint (`allowedCalls.fakeApiMock`) | `tests/lint/fake-api-ohne-mock.test.ts` |
| Kein Zustand auf Modulebene im Hauptprozess (`let`, `new Map`, `new Set`, `new WindowPart`), kein `provide…`/`init…`; Adapter ausgenommen | ESLint (`allowedCalls.moduleState`, `allowedCalls.moduleSetter`) | `tests/lint/kein-zustand-auf-modulebene.test.ts`; zwei Aufrufe von `compose` teilen nichts: `tests/unit/main/app/compose.test.ts` |
| Text der Oberfläche aus dem Katalog | Test | `tests/lint/feste-texte.test.ts` |
| Fixtures unter `fixtures/`, Unit-Tests unter `tests/unit/` | Test | `tests/lint/fixtures-ort.test.ts`, `tests/lint/unterdrueckungen.test.ts` |
| Toter Code, Import-Zyklen | fallow, blockiert | – |
| Budget des Einstiegs | `npm run budget` nach `npm run build` | `tests/unit/scripts/entry-budget.test.ts` |

`npm run quality` (`scripts/quality/quality.mjs`) blockiert bei totem Code, Zyklen und Grenzen (beide Läufe); bei Komplexität und CRAP blockiert es gegen einen Deckel als Zahl (`MAX_HEALTH_FINDINGS` in `scripts/quality/quality.mjs`, Funktionen über einer Schwelle, gemessen mit der Coverage aus `npm test`; mehr scheitert, weniger meldet, die Zahl zu senken (kein Fehler, die Coverage ist je System verschieden); ohne gemessene Coverage wird lokal nicht geprüft, mit `CI=true` scheitert der Lauf; codebase-quality/62, 91); Duplikate berichtet es nur (bis codebase-quality/06). `npm run quality:change` blockiert jeden neuen Befund gegenüber der Basis und danach jeden Befund des Laufs mit `.fallowrc.main.jsonc`.

Zeilen je Datei: ESLint warnt bei mehr als 400 Codezeilen je Datei unter `src/` und 450 unter `tests/` (`max-lines` ohne Leer- und Kommentarzeilen, codebase-quality/85; `eslint.config.js` ist ausgenommen). Die Zahl der Dateien darüber ist ein Deckel als Zahl (`MAX_LONG_FILES` in `scripts/quality/quality.mjs`, Urteil in `scripts/lib/max-lines-ceiling.mjs`, codebase-quality/89): mehr scheitert in `npm run quality`, weniger meldet, die Zahl zu senken; gezählt wird aus dem Bericht des letzten `npm run lint` (`reports/eslint-max-lines.json`, vom Formatter `scripts/quality/lint-formatter.mjs`, damit ESLint nicht zweimal läuft; fehlt der Bericht, wird lokal nicht geprüft, mit `CI=true` scheitert der Lauf; codebase-quality/91). Jede Änderung an einer Datei über der Grenze teilt sie mit. Nur als Hinweis, ohne Sperre: Mutationstests mit Stryker laufen nur von Hand: `npm run test:mutation -- --mutate "src/shared/workflow/**/*.ts"` (`stryker.config.mjs`, Vitest über `vitest.mutation.config.ts` ohne die Lint-Tests; Bericht unter `reports/mutation/`; nicht in `check` und nicht in der CI, codebase-quality/86).

Vor dem Verschieben einer Datei: `eslint-suppressions.json` zählt je Datei; ein Umzug einer Datei mit Ausnahme bricht die Ratsche. Die Lint-Tests nennen keine echten Dateien unter `src/` (codebase-quality/74).

## Fehler und Ergebnisse

Das Muster (Paket 2.12, technik/173): Ein Ergebnis trägt den Wert (Aktionen: `{ ok: true, … }`) oder einen `reason` aus einer geschlossenen Menge von Zeichenketten (Ports: `Refused<R>`; Aktionen an Sessions: `{ ok: false, failure }`), nie einen freien Text. Eine Ausnahme ist nur für das, was nicht vorkommen darf (`Failed` bis zu `ipcError`). Neue Stellen folgen dem Muster, vorhandene bei Berührung; die alten `*Result`-Formen (siehe unten) werden nicht auf einen Schlag umgebaut.

Gespeicherte und fremde Dateien (Einstellungen, Fensterzustand, zuletzt geöffnete Umgebungen, Auswahl für neue Sessions) liest man mit Valibot-Schemas statt mit Casts: ungültige Teile fallen auf Vorgabewerte (`orUndefined` in `src/shared/util/lenient.ts` für „ungültig gilt als nicht gesetzt“), nie auf einen Absturz. „Ist ein Objekt“ beantwortet nur `isRecord` in `src/shared/util/as-object.ts` (`asObject` macht daraus ein leeres Objekt).

- Ports liefern Gründe statt Ausnahmen: `Refused<R>` mit `reason` aus `FileReason` (Liste in `src/shared/file-problem.ts`, Bedeutung an `src/main/ports/environment-files.ts`), etwa `ReadTextResult = TextVersion | Refused<…>`. Prüfen mit `'reason' in result`. Beim Schreiben im Board übersetzt nur `writeOutcome` aus `FileReason` (`changed`, `exists`, `refused`, sonst `failed` mit `FileProblem`); daneben Canvas (`src/main/explorer/canvas-file.ts`) und Editor (`saveProblemText`, Meldung als Text).
- Über den Vertrag geht ein Dateifehler als Daten, `{ kind: 'failed', reason, entry }` (`FileProblem`, Schema `fileProblemFields` in `src/shared/contract/values.ts`), nie als Text wie `"locked: <pfad>"` und nie als Meldung des Systems. Die Oberfläche übersetzt ihn an einer Stelle: `fileProblemText` in `src/shared/file-problem.ts`, in der Oberfläche `fileProblemMessage` (`src/renderer/src/errors/readable-error.ts`). Seit technik/164.
- Aktionen an Sessions liefern `{ ok: true, … }` oder `{ ok: false, failure }` mit `Failure` aus `src/shared/failure.ts` (`kind: FailureKind`, `message`).
- Intern im Hauptprozess ist `Failure | undefined` erlaubt, für einen Schritt, der nur gelingt (`undefined`) oder mit einer Art scheitert, etwa `closeTerminal` in `src/main/terminal/terminals.ts` oder die Schritte in `src/main/rename/index.ts`. Nach außen, als Ergebnis einer Aktion und über den Vertrag, wird daraus `{ ok, failure }`.
- Wirft ein Handler, macht `src/main/ipc/router.ts` daraus mit `ipcError` einen markierten Fehler; die Oberfläche liest ihn mit `remoteFailure`. Ein `Failed` trägt seine Art, alles andere wird `unexpected`; diesen protokolliert der Router. Die Oberfläche zeigt für `unexpected` einen allgemeinen Satz und den rohen Text nur unter „Details“ (`readableError`). Wer aus einem Fehler ein `Failure` braucht, nimmt `failureFrom` (in der Oberfläche `readableFailure`): Es behält die Art.
- Daneben gibt es weitere `*Result`-Typen mit eigener Form (Review `docs/review/foundation-review-2.md`, Abschnitt 7); `tests/lint/ergebnisformen.test.ts` nennt sie mit Namen, die Liste darf nur schrumpfen.

## Tests

- Unit-Tests: `tests/unit/` spiegelt `src/` (`tests/unit/main/`, `tests/unit/renderer/src/`, `tests/unit/shared/`). Vier Vitest-Projekte in `vitest.config.ts`: node, lint (Regeltests unter `tests/lint/`), dom (happy-dom, Fake-API statt `src/renderer/src/app/api.ts`), ssr (Dateien `*.ssr.test.ts`).
- Leistungsverträge: Dateien `*.performance.test.ts` neben dem Test des Moduls zählen Vorgänge (Sendungen, Abfragen, Zeitgeber) mit falscher Uhr (`vi.useFakeTimers`) und messen nie Zeit; die Zahl im Test ist der Stand von heute, eine Änderung daran ist eine bewusste Entscheidung. Heute: `tests/unit/main/explorer/preview-watch.performance.test.ts` (technik/167), `tests/unit/main/sessions/sessions.performance.test.ts` (sessions/49), `tests/unit/shared/terminal/terminal-output.performance.test.ts` (terminal/53). Das Projekt `node` nimmt sie über `tests/**/*.test.ts` von selbst mit.
- Hilfen: `tests/unit/mount.ts` (`mountWithApp`), `tests/unit/fake-api.ts` (Antworten mit `answer(eintrag, fn)`, gegen den Vertrag geprüft), `tests/support/route-harness.ts` (Routen auf dem echten Router), `tests/unit/builders.ts`, `tests/unit/fake-window.ts`; Ersatzteile für Ports in `tests/fakes/`; Konformitätssuiten in `tests/files/`, `tests/file-watcher/`, `tests/pty/`. Ein Ersatz besteht dieselbe Suite wie der Adapter, für die Methoden, die er anbietet (`memoryFiles`: `tests/unit/main/adapters/node-files/conformance.fake.test.ts`).
- Sprachneutrale Fixtures für eine zweite Implementierung: `fixtures/`, ein Ordner je Bereich. Daten des E2E-Beispielprojekts: `tests/e2e/fixtures/`.
- Was der Hauptprozess schickt (Ergebnisse, Ereignisse), prüft `checkOutgoing` (`src/main/page/outgoing.ts`) je nach Build: In Vitest wirft eine Abweichung, im Entwicklungs- und E2E-Build steht sie im Protokoll, und im E2E-Lauf lässt sie die Stufe scheitern; im ausgelieferten Build wird nicht geprüft (technik/171).
- E2E unter `tests/e2e/`, siehe [electron-testing.md](electron-testing.md). PTY-Suite (`*.pty.test.ts`) mit `vitest.pty.config.ts`.
