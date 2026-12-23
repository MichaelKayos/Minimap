---
stage: verify
---
# 29: Ribbon-Bereich, Liste der Seitenleiste und Einstellungsabschnitt für Nutzer-Erweiterungen

**What to build:** Eine Nutzer-Erweiterung erklärt im Manifest einen Ribbon-Bereich mit Liste in der Seitenleiste und einen eigenen Abschnitt in den Einstellungen. Ihr Renderer-Bündel bringt die Komponenten dafür, geladen beim ersten Gebrauch. Zweiter Teil der Behälter für Nutzer-Erweiterungen, abgespalten aus dem Review der Erweiterungs-Architektur vom 18. Dezember 2026 (Befund 3); der erste Teil ist [28](28-befehle-menue-kuerzel-und-statuswort-fuer-nutzer-erweiterungen.md).

**Type:** task

**Blocked by:** 25, 26, 28, 37

**Status:** claimed

Plan: [spec.md](../spec.md) (Q8, Q13, Q14, Q17, Q18), [Architektur](../specs/architektur.md) §5, Ticket [18](18-behaelter-fuer-ribbon-und-seitenleiste.md) (Behälter für Kern-Erweiterungen), `src/shared/plugins/define.ts:66-88` (`PluginRibbonArea`), `src/renderer/src/plugins/define.ts:54-68` (`folderSettings`, `sidebarLists`, `ribbonCount`), `src/shared/extension-api/api.ts:240-259` (`ExtensionModule`), `src/renderer/src/extensions/user-entries.ts:166-178`.

## Entscheidungen

Vom Nutzer am 2026-12-18 abgenommen. Befunde am Code tragen Pfad und Zeile.

1. Befund am Code: Ribbon-Bereiche, Listen und Zähler gibt es seit 18, aber nur in `definePlugin` und `defineRendererPlugin`. Einstellungen einer Nutzer-Erweiterung stehen schon in der Liste der Erweiterungen, als Felder aus dem Schema des Manifests (`user-entries.ts:166-178`, Q18). Es fehlt der eigene Abschnitt mit eigener Komponente (Q13, Architektur §5). Der Kern hat dafür `folderSettings` (`src/renderer/src/plugins/define.ts:58`).
2. Abweichung vom Schnitt des Reviews: Ribbon, Liste und Abschnitt sind Beiträge, die sich addieren, keine Fähigkeiten. Nach dem Review der Pläne (2026-12-18) wartet 29 trotzdem auf 26 (Naht `userSlotsOf`), 28 (Menü für „Gehe zu“) und 37 (`pluginSwitches`).
3. Das Manifest erklärt `contributes.ribbonAreas.<bereich>` mit den Daten von `PluginRibbonArea`: `title`, `icon`, `before`, `overview`, `page`, `focus`. Das Bündel bringt `sidebarLists.<bereich>` (Komponente mit `focusList()`), optional `ribbonCount.<bereich>` und `settingsSection` (Komponente). Komponenten bekommen das Kontextobjekt als Prop `context` wie Seiten (`ExtensionModule.pages`).
4. Woher kommt das Symbol eines Ribbon-Bereichs? **Entschieden (Nutzer, 2026-12-18):** (a) aus der geschlossenen Menge `RibbonIcon` (`src/shared/search-icon.ts:34`). Das hält das Ribbon ruhig und einheitlich. Verworfen: (b) eine eigene SVG-Datei, weil sie Regeln für Größe, Farbe und CSP bräuchte.
5. Lädt ein Zähler im Ribbon das Bündel beim Start der App? **Entschieden (Nutzer, 2026-12-18):** (a) nein: Bis zum ersten Gebrauch zeigt der Bereich keinen Zähler (Q17), wie bei Statuswort und Aktivierung in 28 und 19. Verworfen: (b) Laden beim Start, wenn `ribbonCount` im Manifest angekündigt ist.
6. Gespeicherte Bereiche einer entfernten Nutzer-Erweiterung (`sidebarTabs`, `ribbonOrder`) fallen still auf die Vorgabe zurück, wie in 18 für Kern-Erweiterungen.
7. Wie heißt der Befehl „Gehe zu“ eines Ribbon-Bereichs einer Nutzer-Erweiterung? Heute baut der Kern `go-${nameIn(plugin, id)}` (`src/shared/plugins/registry.ts:199`), für Nutzer also `go-<id>.<bereich>`. **Entschieden (Nutzer, 2026-12-18):** (a) `<id>.go-<bereich>`: Wie jeder Befehl einer Nutzer-Erweiterung beginnt er mit `<id>.` (Q24), die CLI findet ihn im Namensraum der Erweiterung. Kern-Bereiche behalten `go-<bereich>`. `stoppedCommands` und `iconsOf` bilden den Namen für Nutzer über `nameIn(plugin, 'go-' + bereich)`. Verworfen: (b) `go-<id>.<bereich>` als Abweichung von Q24.

## Abnahmekriterien

- [x] Das Manifest nimmt `contributes.ribbonAreas` an; ein `page`, das keine eigene Seite ist, ein unbekanntes `before` oder ein Symbol außerhalb von `RibbonIcon` liefert `invalid-manifest` mit Pfad. Prüfweg: Unit-Test in `tests/unit/shared/extension-api/manifest.test.ts`.
- [x] Ein Ribbon-Bereich einer laufenden Nutzer-Erweiterung steht im Ribbon an seinem Platz, mit Befehl nach Entscheidung 7 unter „Gehe zu“. Beim ersten Öffnen lädt seine Liste aus dem Bündel in der Seitenleiste. Abgeschaltet verschwindet er ohne Neustart. Prüfweg: Komponenten-Test nach Vorbild `tests/unit/renderer/src/components/frame/plugin-area.test.ts` mit einer Probe über `manifestToPlugin`; E2E-Journey.
- [x] Fehlt im Bündel die Liste zu einem Bereich aus dem Manifest, steht die Erweiterung als `load-failed`, und der Bereich verschwindet. Prüfweg: Unit-Test.
- [x] Ein Zähler erscheint erst, wenn der Code läuft (Entscheidung 5), und zählt in die Summe der Titelzeile wie die des Kerns. Prüfweg: Unit-Test im Projekt `renderer-node` für `ribbon-counts`.
- [x] `settingsSection` erscheint in der Liste der Erweiterungen unter dem Eintrag der Erweiterung, unter den Feldern aus dem Schema, und lädt beim Aufklappen. Prüfweg: Komponenten-Test der Liste der Erweiterungen.
- [x] Gespeicherte Bereiche einer entfernten Nutzer-Erweiterung fallen still auf die Vorgabe zurück. Prüfweg: Unit-Test in `tests/unit/shared/settings.test.ts`.
- [x] `docs/erweiterungs-api.md`, die Vorlage, die Typen des Pakets und `docs/breaking-changes.md` nennen die neuen Felder. Prüfweg: Grep nach `ribbonAreas` und `settingsSection` in diesen Dateien; `tests/lint/typenpaket.test.ts` grün.

## Plan

Stand 2026-12-18, Planungs-Subagent, am Code geprüft; Review der Pläne am 2026-12-18 eingearbeitet. Folge der Umsetzung (spec.md, Lieferstufen): 25 → 37 → 19 → 26 → 27 ∥ 33 → 35 → 28 → **29** → 24 → 32. 29 baut auf dem Stand nach diesen Tickets auf:
- aus 25: `manifestToPlugin` (`UserPlugin`, `textIn`, `LocalText`), Register `registerPlugins`/`namesOf`, Store `plugin-register` mit `connectUsers`, `userParts` im Store `plugin-slots`, `pagesOf` mit `nameIn`, `ownerOf`;
- aus 37: `pluginSwitches` und `switchedOff` statt `disabledPlugins`;
- aus 19: Q17 im Fenster, ein Bündel lädt beim ersten Gebrauch über `lazyExtension`; am Hauptprozess ändert 29 nichts außer über die Naht aus 28;
- aus 26: die **eine Naht** `userSlotsOf(manifest, module)` in `src/renderer/src/extensions/user-slots.ts`, `requires` aus dem Manifest abgeleitet, und der allgemeine Zugriff `part(kind, name)` in `lazy.ts`;
- aus 28: das Feld `statusItems` in `userSlotsOf`, `user-menu.ts`, `menuOrder`, `toUser` und `app.user-command-requested`.

29 legt keine eigene Naht an; es ergänzt `userSlotsOf` um `sidebarLists`, `ribbonCount` und `settingsSections` und überschreibt nichts. 24 kommt danach und ergänzt `paneKinds`.

### Befunde am Code, die den Plan tragen

- **Die Bereiche sind heute statisch.** `RIBBON_AREAS`, `ribbonAreas`, `pluginRibbonAreas`, `pluginRibbonArea`, `areaRuns` und `isRibbonArea` (`src/shared/ribbon-areas.ts`) entstehen beim Import aus `corePlugins`. Ebenso statisch sind `PAGE_AREAS` (`frame/ribbon.ts:46`) und `goCommands` (`frame/go-commands.ts:115`), und der Typ `RibbonArea` ist eine feste Vereinigung. Der Test der Kern-Probe muss darum `@src/shared/plugins` mocken (`plugin-area.test.ts:14`). Nutzer-Bereiche brauchen eine Quelle zur Laufzeit: das Register aus 25.
- **Die Einstellungen werfen Nutzer-Bereiche weg.** `ribbonOrder`/`ribbonHidden` sind `v.picklist(RIBBON_AREAS)` mit `maxLength(RIBBON_AREAS.length)`, `sidebarTabs` ist `v.picklist(STORED_RIBBON_AREAS)` (`src/shared/settings.ts:48, 161`). Ein Wert `<id>.<bereich>` fiele bei jedem Lesen weg, auch bei installierter Erweiterung. `settings.setEntry` über den Vertrag wiese ihn ab. Das Schema kann die installierten Erweiterungen nicht kennen (es gilt auch im Hauptprozess).
- **`areaRuns` hält einen unbekannten Bereich für einen des Kerns** (`plugin === undefined → true`). Ein gemerkter Bereich einer entfernten Nutzer-Erweiterung bliebe so gewählt (`stores/sidebar.ts:100-101`).
- **`ribbonAreasOf` gibt `page` ohne Namensraum** (`registry.ts:245`). Nach 25 heißen Seiten von Nutzern `<id>.<seite>`. Übersicht (`pluginOverview`), `headingLink` und `PAGE_AREAS` gingen sonst ins Leere.
- **Titel:** `areaName` ruft `title(m())` mit dem Katalog des Kerns (`frame/ribbon.ts:28`). Für eine Nutzer-Erweiterung muss er den eigenen Katalog in der Sprache lesen (`plugin.messages[sprache]`, 25) und `lang` tragen (Q19).
- **„Gehe zu“ im App-Menü** entsteht im Hauptprozess aus dem statischen `appMenuCommands` (`pluginGoCommands`, `app-menu-commands.ts:254`; `menu.ts`, `app-menu-items.ts`). Wie Befehle von Nutzern überhaupt ins App-Menü und zum Fenster kommen, baut 28. 29 liefert dafür die Ableitung `goCommandsOf` und den Handler im Fenster; den Eintrag im Menü trägt die Naht aus 28.
- **Ohne Code weiß der Host nichts vom Abschnitt.** `ExtensionRow.vue` zeigt den Knopf „Einstellungen“ nur bei `entry.settings?.length`. Ein `settingsSection` nur im Bündel bliebe ohne Knopf, oder das Bündel müsste beim Öffnen der Liste laden (gegen Q17). Darum kündigt das Manifest ihn an (Offen 1, entschieden: `contributes.settingsSection: true`).
- **Zähler:** `PluginAreaCount.word` ist im Kern ein fertiger Text. Q6 („Status immer als Wort aus dem Katalog“) verlangt für Nutzer einen Schlüssel des eigenen Katalogs, wie das Statuswort in 28. `started` im Store ist eine einfache `Map`; ein Zähler braucht ein reaktives Zeichen „Bündel geladen“.
- **Laufzeit-Listen:** `RibbonIcon` ist nur ein Typ (`search-icon.ts:34`), `SearchIcon` ebenso. Für `v.picklist` braucht es eine Liste zur Laufzeit. `CORE_RIBBON_AREAS` liegt in `ribbon-areas.ts`, das `corePlugins` importiert; `manifest.ts` (auch im MCP-Server `validate_manifest` und im Erweiterungs-Host) soll das nicht mitziehen.

### Grundentscheidungen (aus Code, Spec und Kriterien, ohne Nutzerfrage)

- **Manifest** (Entscheidungen 3, 4): `contributes.ribbonAreas.<bereich>` ist eine Variante nach `overview`, wie `PluginRibbonArea`:
  - `{ title, icon, before?, focus?, overview: true, page }`
  - oder `{ title, icon, before?, focus?, overview: false }`
  - `icon` ist ein Wert aus `RIBBON_ICONS`. `before` ist ein Bereich des Kerns (`CORE_RIBBON_AREAS`) **oder** ein Bereich einer Kern-Erweiterung (`pluginRibbonAreas` des Kerns, etwa `inbox` oder, nach 30/36, `studio`); Bereiche von Nutzer-Erweiterungen sind nicht erlaubt. Das Manifest prüft gegen eine Liste zur Laufzeit ohne Import von `corePlugins` (`CORE_PLUGIN_RIBBON_AREAS` in `src/shared/core-ribbon-areas.ts`, die ein Unit-Test mit `pluginRibbonAreas` gleich hält). `inRibbonOrder` bekommt dafür die Folge: erst Kern-Erweiterungen einordnen, dann Nutzer-Bereiche. Ist der genannte Bereich aus, steht der Nutzer-Bereich an seinem Platz in der Folge, als wäre er da.
  - höchstens 10 Bereiche je Erweiterung.
  - Kein `searchIcon`: Entscheidung 3 nennt es nicht.
- **Prüfungen über Felder hinweg** (`crossIssues`), je mit Pfad:
  - `contributes.ribbonAreas.<b>.page`, wenn die Seite nicht unter `contributes.pages` steht;
  - `contributes.commands.go-<b>`, wenn ein Befehl so heißt wie der Befehl „Gehe zu“ eines eigenen Bereichs. Beide hießen sonst `<id>.go-<b>`.
  - Fehlende Titel deckt `titlesOf` schon ab: Es läuft über alle Arten unter `contributes`. Es bekommt eine Wache mit `isRecord` für `settingsSection: true`, das kein Satz ist.
- **Name von „Gehe zu“** (Entscheidung 7):
  - Eine Funktion `goCommandOf(plugin, bereich)` in `src/shared/plugins/define.ts` neben `nameIn`. Für den Kern gibt sie `go-<bereich>`, für Nutzer `nameIn(plugin, 'go-' + bereich)`.
  - `PluginAreaInfo` bekommt `command`.
  - Nutzer sind `stoppedCommands`, `iconsOf`, `namesOf` (25), `ribbonAreasOf`, `pluginGoCommands` und `ribbon-entries.ts` (statt `` `go-${id}` ``).
- **Bereiche zur Laufzeit ohne globalen Zustand.**
  - Die reinen Funktionen in `ribbon-areas.ts` und `frame/` bekommen die Bereiche der Nutzer als letzten Parameter `users: readonly PluginAreaInfo[] = []`. Betroffen: `pluginRibbonArea`, `areaRuns`, `isRibbonArea`, `hasOverview`, `areaName`, `areaOfPage`, `areaStep`/`planGo`, `iconOf`, `headingLink`, `orderedAreas`, `isCustomised`.
  - Mit der Vorgabe `[]` bleiben alle Aufrufe des Kerns und ihre Tests, wie sie sind.
  - Die Bereiche liefert der Store `plugin-register` als `userAreas`. Das sind `ribbonAreasOf` der eingetragenen Nutzer-Erweiterungen, auch abgeschalteter: So behält ein Bereich seinen Platz, wie beim Kern.
  - Composables und Komponenten reichen sie weiter.
  - Der Typ wird `RibbonArea = CoreRibbonArea | PluginRibbonArea | UserRibbonArea` mit `` UserRibbonArea = `${string}.${string}` ``.
  - `areaRuns` gibt für einen Bereich, den es nicht gibt, `false`. Dann fällt der gewählte Bereich auf Workspace.
- **Gemerkte Bereiche** (Entscheidung 6):
  - Das Schema nimmt Bereiche des Kerns und der Kern-Erweiterungen weiter als `picklist`. Dazu nimmt es jeden Wert in der Form `<id>.<bereich>` (`USER_AREA`, zwei `CLI_NAME` mit Punkt).
  - `maxLength` wird `RIBBON_AREAS.length + 100`.
  - Was es zur Laufzeit nicht gibt, fällt beim **Gebrauch** still auf die Vorgabe: `sidebar.ts` über `areaRuns`, `orderedAreas`/`isCustomised` über die bekannten Bereiche. Gespeichert bleibt es, wie bei einer abgeschalteten Kern-Erweiterung.
  - Fremde Werte ohne diese Form fallen beim Lesen weg wie heute (`settings.test.ts:137` bleibt grün).
- **Der Zähler (Entscheidung 5, Q6, Q19):**
  - Das Bündel gibt `ribbonCount.<b>(context) → { needs?, count?, word? }`, mit `word` als Schlüssel des eigenen Katalogs.
  - Der Store liest das Ergebnis mit Valibot: ganze Zahlen ≥ 0, `word` in `messages.en`. Den Text liefert `textIn(plugin.messages[sprache], word)` samt `lang`.
  - `AreaCount` bekommt `lang?`; `RibbonButton.vue` setzt es am Wort (Name des Knopfs), so liest ein Vorleser ein englisches Rückfallwort englisch. Der Kern setzt `lang` nicht (Sprache des Fensters).
  - Wirft die Funktion oder passt das Ergebnis nicht, gibt es keinen Zähler. Einmal je Erweiterung steht das im Protokoll (`api.logger.warn`).
  - Ein Eintrag in `ribbonCounts` entsteht erst, wenn das Bündel geladen ist (Zeichen `loaded`). Davor zeigt der Bereich keinen Zähler und zählt nicht in die Summe.
- **Liste und Abschnitt als Hüllen des Hosts**, wie `ExtensionPage.vue`:
  - `ExtensionSidebarList.vue` (Prop `name`) lädt beim Einhängen über den Store, zeigt die Komponente des Bündels mit Prop `context` und reicht `focusList()` weiter.
  - Lädt sie nicht, steht ein Wort mit `stateWord`.
  - In `userParts` steht je Bereich eine Hülle mit festem Namen (`markRaw(defineComponent(…h(ExtensionSidebarList, { name })))`), über das Feld `sidebarLists` aus `userSlotsOf`. So bleiben `sidebarLists` in `PluginSlots` und `SidePanel.vue` unberührt.
- **Ein Behälter für eigene Abschnitte in den Einstellungen** (Offen 1, entschieden; 32 nutzt ihn):
  - `PluginSlots` bekommt `settingsSections: Readonly<Record<string, object>>`, Schlüssel ist die `id` der Erweiterung, Wert die Komponente des Abschnitts (Prop `context` bei Nutzern). `mergeSlots` in `src/renderer/src/frame/plugin-slots.ts` führt die Einträge zusammen wie `sidebarLists`; je `id` höchstens einer.
  - Kern-Erweiterungen füllen ihn über ihren Renderer-Teil (`defineRendererPlugin({ …, settingsSections: { '<id>': Komponente } })`, nur der eigene Schlüssel; die Typprüfung erzwingt das). Erster Nutzer im Kern ist `extension-development` (32).
  - Nutzer-Erweiterungen füllen ihn über ihren Eintrag in `userParts`: `userSlotsOf` gibt `settingsSections: { [id]: Hülle }` (`ExtensionSettingsSection.vue`, lädt beim Einhängen), wenn das Manifest `contributes.settingsSection: true` sagt.
  - Das Flag im Manifest sagt nur **vor dem Laden**, dass der Knopf „Einstellungen“ erscheint; die Komponente bringt das Bündel (`ExtensionModule.settingsSection`).
  - Die Liste der Erweiterungen liest für jede Zeile `slots.settingsSections[id]`, für Kern und Nutzer gleich; der Knopf erscheint bei `settings?.length || slots.settingsSections[id]`.
- **„Fehlt im Bündel ein Teil, ist es `load-failed`“** steht an einer Stelle. Die Prüfung `requires` aus 26 (aus dem Manifest abgeleitet, nicht von Hand) prüft nach dem Laden und vor `activate`; 29 ergänzt:
  - `requires.sidebarLists`: die Bereiche aus dem Manifest;
  - `requires.settingsSection`: das Flag `contributes.settingsSection`.
  - Dazu die Option `onReady` an `lazyExtension`.
  - Fehlt etwas, ist das Bündel nicht geladen, wie ein Modul ohne `default`. Das gilt gleich, ob Befehl, Seite, Liste oder Abschnitt zuerst lädt.
  - `withStarted` setzt danach wie heute `markFailed`. Die Erweiterung läuft nicht mehr, ihr Bereich verschwindet (`areaRuns`, `active` in `plugin-slots`).
  - Für den Host im Hauptprozess bleiben beide Optionen leer.

### Dateien

Neu:
- `src/shared/core-ribbon-areas.ts`: `CORE_RIBBON_AREAS` und `CORE_PLUGIN_RIBBON_AREAS` (Bereiche der Kern-Erweiterungen, für `before`) ohne Import; `ribbon-areas.ts` gibt sie weiter aus. So zieht `manifest.ts` nicht `corePlugins` mit.
- `src/renderer/src/components/extensions/ExtensionSidebarList.vue`: Hülle der Liste (Fokus, Wort bei Fehlschlag).
- `src/renderer/src/components/extensions/ExtensionSettingsSection.vue`: Hülle des Abschnitts, lädt beim Einhängen, also beim Aufklappen.
- `src/renderer/src/extensions/user-counts.ts`: `readCount(plugin, raw, language)` mit Valibot, gibt `{ needs?, count?, word?, lang? }`.
- `src/renderer/src/stores/user-extension-parts.ts`, falls `user-extensions.ts` mit 29 über etwa 380 Zeilen käme (ESLint `max-lines` 400): `loaded`, `sidebarList(name)` und `settingsSection(id)` über `withStarted`. 24 legt `paneKind` später ebenfalls hierhin.
- `fixtures/erweiterungen/manifeste/gueltig/mit-ribbon.json`: Bereich `liste` mit Übersicht `uebersicht`, Bereich `stapel` ohne Übersicht, `before: 'workflows'`, `focus`, `settingsSection: true`, de und en.
- `fixtures/erweiterungen/manifeste/ungueltig/`:
  - `ribbon-seite-fremd.json` → `contributes.ribbonAreas.liste.page`
  - `ribbon-before-unbekannt.json` → `….before`
  - `ribbon-symbol.json` → `….icon`
  - `ribbon-go-befehl.json` → `contributes.commands.go-liste`
  - `ribbon-uebersicht-ohne-seite.json` → `….page`
- `tests/e2e/jobs/16-minimap-einstellen/nutzer-erweiterung-im-ribbon.e2e.mjs` (Journey, siehe Tests).

Geändert:
- `src/shared/search-icon.ts`: `SEARCH_ICONS` und `RIBBON_ICONS` als `as const`-Listen; die Typen leiten sich daraus ab, gleiche Werte.
- `src/shared/extension-api/manifest.ts`: `contributes.ribbonAreas`, `contributes.settingsSection: v.optional(v.literal(true))` (Offen 1, entschieden), die Vorgabe von `contributes` mit `ribbonAreas: {}`, `crossIssues` und `titlesOf` wie oben.
- `src/shared/extension-api/api.ts`: In `ExtensionModule` kommen hinzu:
  - `sidebarLists?: Record<string, object>`, die Komponente bietet `focusList()`;
  - `ribbonCount?: Record<string, (context) => UserAreaCount>`, mit `UserAreaCount = { needs?: number; count?: number; word?: string }`;
  - `settingsSection?: object`.
  - Jeder Kopf sagt: Prop `context`, Laden beim ersten Gebrauch.
- `src/shared/extension-api/lazy.ts`:
  - `moduleSchema` um die drei Teile;
  - `requires` (aus 26) um `sidebarLists` und `settingsSection`, dazu die Option `onReady`;
  - der allgemeine Zugriff `part(kind, name)` aus 26 bekommt die Arten `'sidebarList'` und `'settingsSection'` → `{ component, context } | Refused<'load-failed' | 'unknown-part' | 'disposed'>`; keine eigene Funktion `component`;
  - neu `count(area): unknown`, synchron, `undefined` vor dem Laden; was es wirft, fängt es und gibt `undefined`.
  - Dazu eine `errorName`-Zeile im Protokoll.
- `src/shared/plugins/define.ts`: `goCommandOf`; der Kopf von `PluginRibbonArea` nennt Nutzer (`<id>.go-<bereich>`).
- `src/shared/plugins/manifest-to-plugin.ts` (aus 25): `ribbonAreas` aus `contributes.ribbonAreas`, `title: (m) => textIn(m, key)?.text ?? bereich`.
- `src/shared/plugins/registry.ts`:
  - `ribbonAreasOf` mit `page: nameIn(plugin, page)` und `command: goCommandOf(...)`;
  - `stoppedCommands`/`iconsOf` über `goCommandOf`;
  - neu `goCommandsOf(list)`: je Bereich `{ title, menu: 'go', section: 'areas', window: true, before }`, für die Naht aus 28.
- `src/shared/plugins/register.ts` (aus 25): `namesOf` nimmt `command:` über `goCommandOf`.
- `src/shared/ribbon-areas.ts`:
  - `USER_AREA` (Regex) und `UserRibbonArea`;
  - `inRibbonOrder` ordnet `before` auch auf Bereiche von Kern-Erweiterungen;
  - Parameter `users` an `pluginRibbonArea`, `areaRuns`, `isRibbonArea`;
  - neu `ribbonOrderWith(users)` = `inRibbonOrder(CORE_RIBBON_AREAS, [...pluginRibbonAreas, ...users])`;
  - `areaRuns` gibt für Unbekanntes `false`.
- `src/shared/settings.ts`: `ribbonAreaList` und `sidebarTabs` mit `v.union([v.picklist(…), v.pipe(v.string(), v.regex(USER_AREA))])` und der neuen Grenze.
- `src/shared/app-menu-commands.ts`: `pluginGoCommands` über `goCommandOf`; `goPlace` als `goPlaceOf(before)` exportiert, damit 28 einen Nutzer-Bereich einordnet.
- `src/renderer/src/frame/`: `ribbon.ts`, `ribbon-order.ts`, `ribbon-entries.ts`, `go-commands.ts`, `sidebar-heading.ts` mit Parameter `users`.
  - `areaName` liest bei Nutzern den eigenen Katalog und gibt `lang`.
  - `RibbonEntry`, `AreaCount` (Zähler) und die Kopfzeile bekommen `lang?`, `RibbonButton.vue` und `SidebarHeading.vue` binden es.
  - `goHandlers` bleibt für den Kern; neu `planGo` für einen `UserRibbonArea`.
- `src/renderer/src/composables/`: In `use-ribbon-layout.ts`, `use-ribbon-areas.ts`, `use-sidebar-actions.ts` (`pluginOverview` mit `page` aus `userAreas`, Seite `<id>.<seite>` über `isUserPage`), `use-go-commands.ts` (neu `goToArea(area)` für die Naht aus 28) und `use-ribbon-counts.ts` (unverändert, liest `slots.counts`) reichen sie `userAreas` weiter.
- `src/renderer/src/stores/sidebar.ts`: `areaRuns(…, userAreas)`.
- `src/renderer/src/stores/plugin-register.ts` (aus 25): `userAreas = ribbonAreasOf(users)`.
- `src/renderer/src/extensions/user-slots.ts` (Naht aus 26): `userSlotsOf(manifest, module)` bekommt die Felder `sidebarLists` (gebundene Hüllen), `ribbonCount` (erst nach `loaded`, über `readCount`) und `settingsSections` (`{ [id]: Hülle }` bei `contributes.settingsSection: true`); `statusItems` aus 28 und die Felder aus 26 bleiben.
- `src/renderer/src/frame/plugin-slots.ts`: `PluginSlots.settingsSections` und `mergeSlots` (der eine Behälter für eigene Abschnitte, siehe Grundentscheidungen).
- `src/renderer/src/plugins/define.ts`: `settingsSections` im Renderer-Teil einer Kern-Erweiterung, nur mit dem eigenen Schlüssel.
- `src/renderer/src/stores/user-extensions.ts` (bzw. `user-extension-parts.ts`, siehe Neu):
  - `startedOf` gibt `onReady` mit; `requires` kommt aus `userSlotsOf`;
  - `loaded` als `shallowRef<ReadonlySet<string>>`;
  - neu `sidebarList(name)` und `settingsSection(id)` über `withStarted` und `part(kind, name)`;
  - `watch` schreibt `slots.userParts` wie in 26 über `userSlotsOf`.
  - Etwa +35 Zeilen; über etwa 380 Zeilen zieht der Teil nach `user-extension-parts.ts`.
- `src/renderer/src/extensions/extension-view.ts`: `ExtensionEntry.section?: true`.
- `src/renderer/src/extensions/user-entries.ts`: `section` aus `contributes.settingsSection`.
- `src/renderer/src/components/extensions/ExtensionRow.vue`: Der Knopf erscheint bei `settings?.length || section || slots.settingsSections[id]`; unter den Feldern steht die Komponente aus `slots.settingsSections[id]`, wenn offen (bei Nutzern die Hülle `ExtensionSettingsSection.vue`).
- `src/renderer/src/components/frame/SidePanel.vue`: Nur `isCoreRibbonArea` bleibt; die Hülle kommt über `slots.sidebarLists` wie bei der Inbox. Im besten Fall ändert sich nichts.
- `src/shared/i18n/de/extensions.ts`, `en/extensions.ts`: nichts Neues, die Hüllen nehmen `stateWord`. Braucht die Hülle der Liste ein „lädt …“, kommt es als `extensions.loading` dazu.
- `packages/extension-api/index.d.ts` und `types/**` (erzeugt), `packages/extension-api/template/extension.json` und `src/renderer.ts`:
  - die Vorlage bekommt einen Bereich `tickets` mit Liste und Zähler (`needs` aus `openTickets`) und `settingsSection: true` mit einem Abschnitt;
  - `src/count.ts` bleibt.
- `tests/e2e/jobs/16-minimap-einstellen/job.md`, `ausgangslage.mjs`: neue Journey unter Use Case 5; `ausgangslage.mjs` räumt `userData/extensions/notiz-stapel/` und `pluginSwitches` ab.

Gelöscht: nichts.

### Schritte

1. **Laufzeit-Listen und Manifest** (Kriterium 1).
   - `SEARCH_ICONS`/`RIBBON_ICONS` und `core-ribbon-areas.ts` anlegen.
   - Schema, `titlesOf` und `crossIssues` in `manifest.ts`.
   - Fixtures `mit-ribbon.json` und die fünf ungültigen.
2. **Beschreiber** (Kriterien 1, 2).
   - `goCommandOf`; `manifestToPlugin` mit `ribbonAreas`.
   - `ribbonAreasOf` mit Namensraum für `page` und mit `command`; `stoppedCommands`, `iconsOf`, `namesOf` und `pluginGoCommands` über `goCommandOf`; `goCommandsOf`.
   - Die Tests aus 25, die Ribbon-Bereiche per Spread auf die Manifest-Probe setzen (`ribbon-areas.test.ts`, `slots.node.test.ts`), nehmen jetzt `userProbe(mit-ribbon.json)`.
3. **Gemerkte Bereiche** (Kriterium 6): Schema in `settings.ts`, `areaRuns` mit `false` für Unbekanntes, `sidebar.ts`, `orderedAreas`/`isCustomised` mit `users`.
4. **Bereiche zur Laufzeit im Rahmen** (Kriterium 2): `userAreas` im Store `plugin-register`, der Parameter `users` durch `ribbon-areas.ts`, `frame/` und die Composables, `lang` an Knopf und Kopfzeile. Danach zeigt das Ribbon den Bereich aus dem Manifest, ohne Code der Erweiterung.
5. **Bündel-Teile und Laden** (Kriterien 2, 3, 4):
   - `api.ts` und `lazy.ts` (`requires`, `onReady`, Arten in `part`, `count`);
   - Store mit `loaded`, `sidebarList`, `settingsSection`;
   - `userSlotsOf` mit Hüllen und Zähler, `user-counts.ts`;
   - `ExtensionSidebarList.vue`.
   - Fehlt die Liste: `load-failed` → `markFailed` → der Bereich verschwindet.
6. **Eigener Abschnitt** (Kriterium 5): Behälter `settingsSections` in `PluginSlots`/`mergeSlots` und im Renderer-Teil des Kerns; Feld `settingsSections` in `userSlotsOf`; `section` in `user-entries.ts` und `extension-view.ts`, `ExtensionRow.vue`, `ExtensionSettingsSection.vue`.
7. **„Gehe zu“** (Kriterium 2, Entscheidung 7).
   - Im Fenster: `goToArea` in `use-go-commands.ts`; `planGo` kennt `UserRibbonArea` über `isRibbonArea(…, users)`.
   - Ins App-Menü und in den Verteiler der Fensterbefehle kommen die Einträge aus `goCommandsOf(users)` über die Naht aus 28 (vor 29 gemergt): die Quelle der Menübefehle von Nutzern im Hauptprozess (`user-menu.ts`) und der Verteiler für `<id>.<befehl>` im Fenster. Für `<id>.go-<b>` ruft der Verteiler `goToArea` statt `run` des Bündels.
8. **Vorlage, Typenpaket, Doku** (Kriterium 7). `MINIMAP_API_TYPES=write npx vitest run --project lint tests/lint/typenpaket.test.ts`.
9. **E2E-Journey** (Kriterium 2) nach `docs/howto/e2e-journey.md`.

### Tests

| Datei | Projekt | Was |
|---|---|---|
| `tests/unit/shared/extension-api/manifest.test.ts` | node | `mit-ribbon.json` gültig; die fünf ungültigen mit genau ihrem Pfad (Kriterium 1); `settingsSection: false` ungültig |
| `tests/unit/shared/plugins/manifest-to-plugin.test.ts` (aus 25) | node | `mit-ribbon.json`: `ribbonAreas` mit Titel je Sprache, `checkPlugin` grün |
| `tests/unit/shared/plugins/ribbon-areas.test.ts` | node | Probe aus dem Manifest. `ribbonAreasOf` gibt `id` `notiz-stapel.liste`, `page` `notiz-stapel.uebersicht` und `command` `notiz-stapel.go-liste`; `ribbonOrderWith` setzt `liste` vor `workflows`, `stapel` ans Ende; ein Bereich mit `before: 'inbox'` steht vor der Inbox, auch wenn sie aus ist. `CORE_PLUGIN_RIBBON_AREAS` gleicht `pluginRibbonAreas` |
| `tests/unit/shared/plugins/registry.test.ts` | node | `stoppedCommands` mit abgeschalteter Nutzer-Probe enthält `notiz-stapel.go-liste`, nicht `go-notiz-stapel.liste`; `goCommandsOf` mit `menu: 'go'`, `section: 'areas'` und Titel |
| `tests/unit/shared/plugins/register.test.ts` (aus 25) | node | Eine Nutzer-Probe, deren Bereich einen Namen schon belegt, steht mit `name-conflict` |
| `tests/unit/shared/settings.test.ts` | node | Kriterium 6, Teil Schema: `sidebarTabs: { '/a': 'weg.liste' }` und `ribbonOrder: ['studio', 'weg.liste']` bleiben gelesen, `'fremd'` fällt weg wie bisher, `'a.b.c'` und `'Weg.liste'` fallen weg |
| `tests/unit/renderer/src/frame/ribbon-order.node.test.ts`, `ribbon.node.test.ts`, `go-commands.node.test.ts` | renderer-node | Kriterium 6, Teil Gebrauch: `orderedAreas(['weg.liste', 'studio'], [])` lässt `weg.liste` aus; `areaRuns('weg.liste', …)` ist `false`; `areaOfPage` und `hasOverview` mit `users`; `planGo` mit `UserRibbonArea` |
| `tests/unit/renderer/src/stores/sidebar.test.ts` | dom | Ein gemerktes `weg.liste` zeigt Workspace |
| `tests/unit/renderer/src/frame/ribbon-counts.node.test.ts` | renderer-node | Kriterium 4: `attentionTotal`/`ribbonBadges` mit `notiz-stapel.liste: { needs: 2 }` zählt mit; ohne Eintrag (vor dem Laden) nicht; `lang` des Zählers kommt am Eintrag an |
| `tests/unit/renderer/src/extensions/user-slots.node.test.ts` (Datei aus 26, neue Fälle) und `user-counts.node.test.ts` (neu) | renderer-node | Vor `loaded` kein Zähler. Danach `needs` und `word` als Text der Sprache, mit `lang` (englischer Rückfall → `lang: 'en'`). Ein Wort außerhalb des Katalogs, eine negative Zahl oder eine Funktion, die wirft, ergeben keinen Zähler, ohne Wurf. Die Hülle der Liste trägt den Namen `<id>.<b>`. `settingsSections` nur mit Flag; die Felder aus 26 und 28 bleiben |
| `tests/unit/shared/extension-api/lazy.test.ts` (bestehend, neue Fälle) | node | `requires.sidebarLists: ['liste']` und ein Modul ohne `sidebarLists.liste` → `run`, `page` und `part` geben `load-failed`, `activate` lief nicht. `part('settingsSection')` gibt die Komponente mit `context`. `count` ist vor dem Laden `undefined` und fängt einen Wurf |
| `tests/unit/renderer/src/components/frame/user-plugin-area.test.ts` (neu, nach Vorbild `plugin-area.test.ts`, ohne `vi.doMock`) | dom | Kriterium 2: Die Probe aus `mit-ribbon.json` wird über `connectUsers` eingetragen, das Bündel ist ein Fake von `loadBundle`. Der Knopf steht vor „Workflows“, ohne dass das Bündel lädt. Ein Klick lädt, die Liste steht unter der Kopfzeile mit dem Titel aus dem Katalog, `focusList` greift. Abschalten nimmt Knopf und Liste weg, ohne Neustart. Ein Bündel ohne `sidebarLists.liste` → Zustand `load-failed`, der Knopf verschwindet (Kriterium 3). Ein Zähler erscheint erst nach dem Laden, und die Titelzeile zählt ihn |
| `tests/unit/renderer/src/components/extensions/SettingsExtensions.test.ts` | dom | Kriterium 5: Eintrag mit `section: true` und Feldern. „Einstellungen“ klappt auf, die Felder stehen vor dem Abschnitt, und das Bündel lädt erst jetzt (Fake zählt Aufrufe). Ohne Felder steht der Knopf trotzdem. Eine Kern-Probe mit `settingsSections` im Renderer-Teil zeigt ihren Abschnitt an derselben Stelle |
| `tests/unit/renderer/src/frame/plugin-slots.node.test.ts` (oder die Datei, die `mergeSlots` heute prüft) | renderer-node | `settingsSections` zweier Teile werden zusammengeführt, je `id` einer |
| `tests/unit/renderer/src/extensions/user-entries.node.test.ts` | renderer-node | `section: true` aus dem Manifest; ohne Flag kein Feld, bestehende Erwartungen bleiben |
| `tests/unit/packages/extension-api.test.ts` | node | Vorlage: `extension.json` liest sich gültig mit `ribbonAreas`/`settingsSection` |
| `tests/lint/typenpaket.test.ts` | lint | neu geschrieben, grün |
| `tests/e2e/jobs/16-minimap-einstellen/nutzer-erweiterung-im-ribbon.e2e.mjs` (neu) | E2E fake | Use Case 5. Eine Erweiterung `notiz-stapel` liegt in den Nutzerdaten des Profils (Manifest und `dist/renderer.js` wie in `erweiterungen-vertrauen.e2e.mjs`). Die Schritte: 1. Nordlicht öffnen → „Notizen“ im Ribbon vor „Workflows“. 2. Klick → die Liste aus dem Bündel steht in der Seitenleiste. 3. „Gehe zu → Notizen“ im Menü (`host.menu`, nach 28) wählt den Bereich. 4. Einstellungen › Erweiterungen, Schalter aus → der Knopf ist weg, ohne Neustart. 5. Wieder an → er ist zurück. Aufräumen in `ausgangslage.mjs` |

Kein neuer Fake unter `tests/fakes/`: `loadBundle` wird im Test über `vi.mock('@src/renderer/src/extensions/load-bundle')` ersetzt. Die Hilfe `userProbe` aus 25 liegt in `tests/support/user-probe.ts`.

Die Tests aus 25, die Ribbon-Bereiche per Spread auf die Manifest-Probe setzen (Schritt 2), behalten ihre Erwartungen; nur die Probe darüber wechselt auf `userProbe(mit-ribbon.json)`.

### Prüfbefehle für den Umsetzer

- Typprüfungen, inkrementell wie `npm run typecheck`:
  - `npx tsc --noEmit --incremental --tsBuildInfoFile .tsbuildinfo/node.tsbuildinfo -p tsconfig.node.json`
  - `node --max-old-space-size=4096 node_modules/vue-tsc/bin/vue-tsc.js --noEmit --incremental --tsBuildInfoFile .tsbuildinfo/web.tsbuildinfo -p tsconfig.web.json`
  - `npx tsc --noEmit --incremental --tsBuildInfoFile .tsbuildinfo/e2e.tsbuildinfo -p tests/e2e/tsconfig.e2e.json`
- Tests:
  - `npx vitest run --project node tests/unit/shared/extension-api tests/unit/shared/plugins tests/unit/shared/settings.test.ts tests/unit/packages`
  - `npx vitest run --project renderer-node tests/unit/renderer/src/frame tests/unit/renderer/src/stores tests/unit/renderer/src/extensions tests/unit/renderer/src/composables tests/unit/renderer/src/plugins`
  - `npx vitest run --project dom tests/unit/renderer/src/components/frame tests/unit/renderer/src/components/extensions tests/unit/renderer/src/components/settings`
- Lint: `npx vitest run --project lint tests/lint/typenpaket.test.ts tests/lint/zone-der-erweiterungen.test.ts tests/lint/feste-texte.test.ts`, `npx oxlint`, `npm run quality:change` (tote Exporte, Kreise: `manifest.ts` darf `ribbon-areas.ts` nicht importieren, nur `core-ribbon-areas.ts`).
- Greps:
  - `disabledPlugins` in den Dateien dieses Tickets ohne Treffer (37);
  - `ribbonAreas` und `settingsSection` in `docs/erweiterungs-api.md`, `docs/breaking-changes.md`, `packages/extension-api/template/`, `packages/extension-api/index.d.ts`;
  - `` `go-${ `` in `src/renderer/src/frame/ribbon-entries.ts` (leer).
- E2E: `npm run build:e2e`, dann `node tests/e2e/run.mjs --files=jobs/16-minimap-einstellen` und `node tests/e2e/run.mjs --affected`.
- `npm run live -- …`: Ribbon mit Nutzer-Bereich schmal und breit, Kopfzeile, Zähler nach dem Laden (`docs/howto/live-pruefung.md`), mit eigenem Profil.

### Doku

- `docs/breaking-changes.md`, §Erweiterungs-API, neuer Absatz, Skizze:
  > **Ribbon-Bereich, Liste der Seitenleiste und eigener Abschnitt für Nutzer-Erweiterungen** (erweiterungen/29, Stand <Datum>):
  > - `extension.json` nimmt `contributes.ribbonAreas.<bereich>` an: `{ title, icon, before?, focus?, overview, page? }`. `icon` stammt aus `RIBBON_ICONS`, `before` ist ein Bereich des Kerns oder einer Kern-Erweiterung, und `page` ist eine eigene Seite, Pflicht mit `overview: true`. Dazu kommt `contributes.settingsSection: true`. Ein Befehl `go-<bereich>` neben einem eigenen Bereich ist ungültig.
  > - Das Bündel bringt `sidebarLists.<bereich>` (Komponente mit `focusList()`, Prop `context`), optional `ribbonCount.<bereich>(context) → { needs?, count?, word? }` (`word` ein Schlüssel des eigenen Katalogs) und `settingsSection` (Komponente, Prop `context`). Fehlt ein Teil, den das Manifest nennt, ist das Bündel `load-failed`.
  > - Ein Zähler erscheint erst, wenn das Bündel geladen ist; sein Wort trägt `lang`. „Gehe zu“ eines Bereichs heißt `<id>.go-<bereich>`; Bereiche des Kerns behalten `go-<bereich>`.
  > - Gemerkte Bereiche (`sidebarTabs`, `ribbonOrder`, `ribbonHidden`) nehmen Werte `<id>.<bereich>` an. Fehlt die Erweiterung, gilt beim Gebrauch die Vorgabe; der Wert bleibt gespeichert.
  > - Neu und frei: `goCommandOf`, `goCommandsOf`, `RIBBON_ICONS`, `SEARCH_ICONS`; `lazyExtension` mit `onReady`, `count` und den Arten `sidebarList`/`settingsSection` in `part`. Intern: der Behälter `settingsSections` (Schlüssel `id`) für Kern und Nutzer.
  > - Weg für bestehende Erweiterungen: keiner nötig, alle Felder sind neu und optional.
- `docs/erweiterungs-api.md`:
  - Tabelle des Manifests: Zeilen `contributes.ribbonAreas` und `contributes.settingsSection`.
  - Abschnitt „Erst erklären, dann starten“: ein Absatz zu Liste, Zähler (erst nach dem Laden) und Abschnitt (lädt beim Aufklappen), mit Prop `context` wie bei Seiten.
  - Bei `commands.run`: `<id>.go-<bereich>`.
- `docs/howto/neue-kern-erweiterung.md` §„Ribbon-Bereich …“ (Z. 35):
  - Satz: Nutzer-Erweiterungen erklären Bereiche im Manifest (`contributes.ribbonAreas`, `manifestToPlugin`), ihr „Gehe zu“ heißt `<id>.go-<bereich>` (`goCommandOf`).
  - Den Satz „fällt beim Lesen still weg“ anpassen: Für Bereiche von Nutzern gilt die Vorgabe beim Gebrauch.
  - Tests: `user-plugin-area.test.ts` als Vorbild ohne `vi.doMock`.
- `docs/architecture.md`, Punkt „Nutzer-Erweiterungen laden“ (Z. 130): Halbsatz zu Ribbon-Bereichen, Listen und Abschnitt (Felder in `userSlotsOf`, Hüllen `ExtensionSidebarList.vue`, `ExtensionSettingsSection.vue`, Behälter `settingsSections`).
- `.scratch/erweiterungen/specs/architektur.md` §5: Bei „Seitenleisten-Reiter“ steht als Regel „Reihenfolge legt der Host fest; `before` vor Bereichen des Kerns und der Kern-Erweiterungen; Zähler erst nach dem ersten Gebrauch, mit `lang`“. Bei „Einstellungen“: „ein Behälter `settingsSections[id]` für Kern und Nutzer; Nutzer kündigen den Abschnitt im Manifest an (`contributes.settingsSection: true`), er lädt beim Aufklappen“.
- `GLOSSARY.md` **Ribbon**: Den Satz „Eingeklappt tragen Workspace … und Inbox die Zahl …“ ergänzen um „und Bereiche von Erweiterungen mit Zähler“. Sonst keine neuen Begriffe.

### Gemeinsame Dateien

- Nicht angefasst:
  - `src/main/ipc/routes/all.ts`, `compose.ts`, `src/main/ipc/plugins/contributions.ts`;
  - die Listen `corePlugins`, `mainPlugins`, `rendererPlugins`.
  - 29 ändert nichts am Hauptprozess außer `settings.ts` (shared) und, über die Naht aus 28, der Quelle der Menübefehle.
- Angefasst, aber nur um ein Feld: `src/renderer/src/frame/plugin-slots.ts` (`settingsSections`) und `src/renderer/src/plugins/define.ts`. 32 nutzt den Behälter danach für `extension-development` und baut keinen zweiten.
- Mit 28 geteilt (fest: **28 vor 29**):
  - `src/shared/extension-api/manifest.ts` (andere Felder: 28 `commands.*`, `status`; 29 `ribbonAreas`, `settingsSection`) und `crossIssues`;
  - `src/shared/extension-api/api.ts` (28 `status.set` in `ExtensionApi`, 29 `ExtensionModule`), `lazy.ts`;
  - `src/shared/plugins/manifest-to-plugin.ts`, `registry.ts` (`stoppedCommands`, `iconsOf`), `register.ts` (`namesOf`), `app-menu-commands.ts`;
  - `src/renderer/src/stores/user-extensions.ts`, `stores/plugin-slots.ts` (`userParts`). Die **eine** Naht ist `userSlotsOf` in `src/renderer/src/extensions/user-slots.ts`, gelegt in 26; 28 hat `statusItems` ergänzt, 29 ergänzt seine drei Felder, 24 danach `paneKinds`.
  - `extensions/extension-view.ts` (`ExtensionEntry`: 28 ein Wort zum Kürzel, 29 `section`), `user-entries.ts`, `ExtensionRow.vue`;
  - der Verteiler der Fensterbefehle von Nutzern und die Quelle der Menübefehle im Hauptprozess (aus 28): 29 hängt `goCommandsOf` an;
  - Aufrufer von `stoppedCommands`: `use-search-sources.ts`, `KeyOverviewDialog.vue`, `menu.ts`, `app-menu-items.ts`;
  - Doku und Erzeugtes: `docs/erweiterungs-api.md`, `docs/breaking-changes.md`, Vorlage `packages/extension-api/template/**`, `packages/extension-api/index.d.ts` und `types/**`, Architektur §5;
  - Tests: `manifest.test.ts`, `manifest-to-plugin.test.ts`, `registry.test.ts`, `tests/e2e/jobs/16-minimap-einstellen/job.md` und `ausgangslage.mjs`. Neue Fixtures legt 29 als eigene Dateien an (`mit-ribbon.json`), `vollstaendig.json` bleibt 28.
- Mit 24 (Inhaltsarten, nach 29): `manifest.ts`, `manifest-to-plugin.ts`, `user-extensions.ts`/`user-extension-parts.ts`, `user-slots.ts`, `lazy.ts` (24 bringt Ansichten der Felder). Andere Felder, dieselben Dateien.
- Mit 32 (nach 29): 32 füllt `settingsSections['extension-development']` über seinen Renderer-Teil.

### Risiken

- **Breite des Umbaus im Rahmen.** Der Parameter `users` geht durch etwa 12 Funktionen und 6 Composables. Die Vorgabe `[]` hält die Tests des Kerns unverändert. Ein vergessener Aufrufer zeigt einen Nutzer-Bereich ohne Symbol oder Übersicht; das fangen der Komponententest und `npm run live`.
- **Typ `RibbonArea` mit Vorlage `${string}.${string}`.** `Record<CoreRibbonArea, …>` bleibt genau. Wo `RibbonArea` als Schlüssel eines vollständigen Satzes steht, wird er weit; Prüfung mit `vue-tsc`.
- **Fremder Code in einer `computed`.** Ein Zähler, der langsam rechnet oder Stores ändert, trifft das Ribbon. `count` fängt Würfe; Laufzeit wird nicht begrenzt. Das steht in der Doku.
- **Zeilen:** `user-extensions.ts` liegt nach 25, 26 und 28 nahe 350; mit 29 käme es über 380. Darum ziehen die Zugriffe auf Teile des Bündels nach `stores/user-extension-parts.ts`, der Aufbau der Felder liegt in `userSlotsOf`, `readCount` in `user-counts.ts`. `ribbon-areas.ts` 107 → etwa 140, `registry.ts` nach 25 etwa 330 → 345. Unter 400.

### Offen (Nutzer): Entschieden am 2026-12-18

1. **Woher weiß der Host vor dem Laden, dass es einen eigenen Abschnitt gibt?** Entscheidung 3 nennt `settingsSection` nur im Bündel. Q17 verlangt, dass der Beitrag ohne Code dasteht („lädt beim Aufklappen“).
   - (a) Das Manifest kündigt ihn an mit `contributes.settingsSection: true`. Der Knopf „Einstellungen“ erscheint dann auch ohne Felder. Fehlt die Komponente im Bündel, ist das `load-failed`, wie bei einer fehlenden Liste (Kriterium 3).
   - (b) Jede Erweiterung mit `renderer` bekommt den Knopf. Beim Aufklappen lädt das Bündel, und ohne Abschnitt steht nur ein Wort. Das ist ein Knopf ohne Inhalt bei vielen Erweiterungen.
   - (c) Das Bündel lädt beim Öffnen der Liste der Erweiterungen. Das widerspricht Q17.
   - **Empfehlung (a).** Abweichung von Entscheidung 3 nur um ein Flag; der Grep in Kriterium 7 findet `settingsSection` dann auch im Manifest.
   - **Entschieden (Nutzer, 2026-12-18):** (a) `contributes.settingsSection: true`. Die Komponente landet in dem einen Behälter `slots.settingsSections[id]`, den 29 anlegt und 32 nutzt.

### Abweichungen vom Ticket

- **Kriterium 6:** Das Schema in `settings.ts` lässt `<id>.<bereich>` stehen. Es kann nicht wissen, welche Nutzer-Erweiterungen installiert sind, und sonst wäre ein Bereich nie gemerkt. Still auf die Vorgabe fällt der Wert beim Gebrauch: `sidebar.ts`, `orderedAreas`. Der Prüfweg teilt sich darum:
  - `tests/unit/shared/settings.test.ts` belegt, dass die Form gelesen wird und fremde Formen wegfallen;
  - die Tests des Rahmens und des Stores `sidebar` belegen die Vorgabe.
  - Ein gespeicherter Wert einer entfernten Erweiterung bleibt in `settings.json`, wie heute bei einer abgeschalteten Kern-Erweiterung.
- **Entscheidung 3:** dazu `contributes.settingsSection` im Manifest (Offen 1) und der Behälter `settingsSections` für Kern und Nutzer. Der Wert `word` des Zählers ist ein Schlüssel des Katalogs, kein Text (Q6), mit `lang` (Q19).
- **Kriterium 2, „unter ‚Gehe zu‘“:** im App-Menü über die Naht aus 28. 29 liefert `goCommandsOf`, `goCommandOf` und `goToArea`.
- **Kriterium 3:** Nicht nur eine fehlende Liste, auch ein fehlender Abschnitt ist `load-failed`. Geprüft wird an einer Stelle in `lazyExtension`, gleich, welcher Gebrauch zuerst lädt.
- **`before`** vor Bereichen des Kerns und der Kern-Erweiterungen (Review der Pläne, 2026-12-18), damit ein Nutzer-Bereich auch vor `studio` stehen kann, das mit 30/36 eine Kern-Erweiterung wird. Dafür ändert sich `inRibbonOrder`.

## Comments

2026-12-18: Review der Pläne eingearbeitet (Entscheidungen des Nutzers, siehe spec.md Nachtrag): Blocked by 25, 26, 28, 37; Offen 1 entschieden (`contributes.settingsSection: true`); ein Behälter `settingsSections[id]` für Kern und Nutzer, angelegt hier, genutzt in 32; Naht `userSlotsOf` aus 26 statt eigener Naht; `part(kind, name)` statt `component`; `before` auch vor Bereichen von Kern-Erweiterungen; Zähler mit `lang`; `pluginSwitches` statt `disabledPlugins`; Auslagerung nach `stores/user-extension-parts.ts`.

2026-12-21: Umgesetzt (Subagent auf PR 289). Kriterien 1 und 3 bis 7 lokal geprüft und angehakt; Kriterium 2 hat den Komponenten-Test (`tests/unit/renderer/src/components/frame/user-plugin-area.test.ts`: Platz vor Workflows, Liste lädt erst beim Öffnen unter der Kopfzeile, Fokus, Zähler erst danach und in der Titelzeile, abgeschaltet weg ohne Neustart, fehlende Liste `load-failed`) und „Gehe zu“ im App-Menü (`user-menu.test.ts`), die E2E-Journey fehlt noch, darum bleibt es offen.
- Lokal grün: `tsc` für `tsconfig.node.json`, `tsconfig.scripts.json`, `tests/e2e/tsconfig.e2e.json` und für `tsconfig.web.json` ohne `.vue` (nur vorbestehende Befunde ohne Vue); Vitest `node` (shared, packages, `user-menu`), `renderer-node` (ganz `tests/unit/renderer`), `dom` (frame, extensions, settings, stores); Lint-Tests `core-glieder`, `feste-texte`, `typenpaket`, `zone-der-erweiterungen`; ESLint und oxlint der geänderten Dateien; `npm run quality:static`. Typen neu geschrieben (`api.d.ts`).
- Nur die CI zeigt: `vue-tsc` (lief hier nicht, zu wenig Speicher) für `ExtensionRow.vue`, `RibbonButton.vue`, `AppRibbon.vue`, `SidebarHeading.vue`, `SettingsRibbonRows.vue`, `EnvironmentView.vue`; die übrigen Vitest-Projekte und Coverage/CRAP.
- Abweichungen vom Plan: Die Hüllen von Liste und Abschnitt sind Render-Funktionen in `stores/user-extension-parts.ts` statt `.vue`-Dateien (Zonenregel: Stores importieren keine Komponenten). Die Hülle der Liste lädt, sobald ihr Bereich gewählt ist (SidePanel hält alle Listen mit `v-show`). Statt `goCommandsOf` im Register baut `user-menu.ts` die Einträge „Gehe zu“ (`goEntriesOf`) aus `ribbonAreasOf`; im Fenster nimmt `planUserGo` (`frame/go-commands.ts`) den Befehl. Gemerkte Bereiche einer fehlenden Erweiterung bleiben in `settings.json` (Schema nimmt `<id>.<bereich>` an) und fallen beim Gebrauch weg (`orderedAreas`, `areaRuns`).

2026-12-21: Kriterium 2 angehakt (Subagent auf PR 289). Neue E2E-Journey `tests/e2e/jobs/16-minimap-einstellen/nutzer-erweiterung-beitraege.e2e.mjs` (Job 16, Use Case 11 in `job.md`): eine Nutzer-Erweiterung in den Nutzerdaten mit Befehl im Menü, Ribbon-Bereich mit Liste und Statuswort. Der Befehl über das Menü setzt das Statuswort, „Gehe zu“ wählt den Bereich und zeigt die Liste aus dem Bündel; abgehakt fehlen ohne Neustart beide Menüeinträge, der Bereich und das Statuswort. Lokal grün mit `node tests/e2e/run.mjs --files=jobs/16-minimap-einstellen/nutzer-erweiterung-beitraege` (Stufe `fake`, 1 von 1). Rot sah sie, solange das Manifest ungültig war (Bereich ohne `overview`): Dann fehlten Menüeinträge und Bereich. „Nicht vertraut“ prüfen nur die Unit-Tests, die Journey nicht. Die CI muss den Lauf auf Linux und nachts auf macOS und Windows bestätigen. Alle Kriterien sind angehakt; das Ticket geht in die Prüfspalte.
