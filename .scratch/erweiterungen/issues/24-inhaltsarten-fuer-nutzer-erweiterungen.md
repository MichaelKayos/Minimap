---
stage: verify
---
# 24: Inhaltsarten der Felder für Nutzer-Erweiterungen verdrahten

**What to build:** `contributes.paneKinds` in `extension.json` wird geprüft, bewirkt aber nichts. Künftig öffnet eine Nutzer-Erweiterung Dateien ihrer Endungen in einer eigenen Ansicht im Feld, wie die Canvas. Abgespalten aus dem Review der Erweiterungs-Architektur vom 18. Dezember 2026 (Befund 2).

**Type:** task

**Blocked by:** 19, 25, 26, 37

**Status:** claimed

Plan: [spec.md](../spec.md) (Q8, Q13, Q15, Q17), [Architektur](../specs/architektur.md) §5 (Behälter „Inhaltsart eines Felds“), `src/shared/extension-api/manifest.ts:115-126`, `src/shared/extension-api/api.ts:240-259` (`ExtensionModule`), Vorbild Canvas: `src/shared/plugins/canvas/index.ts:20`, `src/renderer/src/plugins/canvas/index.ts:12`, `src/renderer/src/frame/plugin-slots.ts:11-16` (`PaneKindView`).

## Entscheidungen

Vom Nutzer am 2026-12-18 abgenommen. Befunde am Code tragen Pfad und Zeile.

1. Befund am Code: Das Schema prüft `contributes.paneKinds` (Endungen `^\.[a-z0-9]{1,16}$`). Gelesen wird es nur in `titlesOf` (`manifest.ts:144-155`). `ExtensionModule` hat kein Feld für die Ansicht. `paneKindOf` (`src/shared/plugins/registry.ts:262`) und der Store `plugin-slots` kennen nur Kern-Erweiterungen.
2. Verdrahten oder streichen? **Entschieden (Nutzer, 2026-12-18):** (a) verdrahten, nach [25](25-ein-beschreiber-fuer-kern-und-nutzer.md). `ExtensionModule.paneKinds` bringt je Art aus dem Manifest eine Vue-Komponente (Props `path`, `pane`, `active`, `context`) und einen Satz für den Hinweis aus dem eigenen Katalog. Das Feld lädt das Bündel beim ersten Öffnen einer passenden Datei (Q17). Läuft die Erweiterung nicht, zeigt es die Datei als Text. Q8 und Q13 sprechen dafür: Nutzer erreichen, was der Kern nutzt, und die Inhaltsart ist ein Behälter des Plans. Mit einem Beschreiber für beide ist das fast nur die Ansicht im `ExtensionModule`; vor 25 wäre es ein dritter Sonderweg neben `paneKindOf` und dem Store. Daraus folgen `Blocked by: 25` und Lieferstufe 10 (mit 28 und 29). Verworfen: (b) streichen, auch als Zwischenschritt bis 25; bis dieses Ticket fertig ist, bleibt das Feld geprüft und wirkungslos.
3. Was gilt, wenn zwei Erweiterungen dieselbe Endung beanspruchen? Heute gewinnt die erste der Liste (`registry.ts:259-260`). **Entschieden (Nutzer, 2026-12-18):** (a) die erste in der Folge Kern → Nutzerdaten → Ordner (Q16). Kern-Endungen sind reserviert wie Kern-IDs (Q16), ein Konflikt unter Nutzer-Erweiterungen steht als Wort in der Liste der Erweiterungen. Verworfen: (b) die zweite startet nicht, (c) der Nutzer wählt je Endung.

## Abnahmekriterien

- [x] Eine Nutzer-Erweiterung mit `contributes.paneKinds.<art>.files` und `paneKinds.<art>` im Renderer-Bündel zeigt eine passende Datei im Feld in ihrer Ansicht. Das Bündel lädt erst beim Öffnen der Datei. Prüfweg: Komponenten-Test mit Probe-Erweiterung aus `fixtures/erweiterungen/`; E2E-Journey nach `docs/howto/e2e-journey.md`.
- [x] Ist die Erweiterung aus, fehlgeschlagen oder nicht vertraut, zeigt das Feld die Datei als Text. Geht sie während des Öffnens aus, schließt das Feld mit dem Hinweis als Wort wie bei der Canvas. Prüfweg: Unit-Test im Projekt `renderer-node` für die Auswahl der Ansicht.
- [x] Eine Endung, die eine Kern-Erweiterung belegt, macht das Manifest ungültig. Bei zwei Nutzer-Erweiterungen gilt die frühere in der Folge Nutzerdaten → Ordner (Entscheidung 3); der Eintrag der späteren in der Liste der Erweiterungen nennt den Konflikt als Wort aus dem Katalog. Prüfweg: Unit-Test in `tests/unit/shared/extension-api/`; Text im Katalog de und en (Lint `feste-texte`).
- [x] Fehlt im Bündel die Ansicht zu einer Art aus dem Manifest, steht die Erweiterung als `load-failed`, und die Datei öffnet als Text. Prüfweg: Unit-Test.
- [x] `docs/erweiterungs-api.md`, die Vorlage unter `packages/extension-api/template/` und `docs/breaking-changes.md` nennen das Feld. Prüfweg: Grep nach `paneKinds` in allen dreien.

## Plan

Stand 2026-12-18, Planungs-Subagent, am Code geprüft; Review der Pläne am 2026-12-18 eingearbeitet. Folge der Umsetzung (spec.md, Lieferstufen): 25 → 37 → 19 → 26 → 27 ∥ 33 → 35 → 28 → 29 → **24**. 24 kommt also nach 28 und 29. Der Plan baut auf dem Stand nach diesen Tickets auf:
- aus 25: `manifestToPlugin`, Register `registerPlugins`, Store `plugin-register` mit `plugins`, `states`, `running`, `failed`, dazu `userParts` im Store `plugin-slots` und `paneKindView` über das Register;
- aus 37: `pluginSwitches` mit Vorgabe; wer wissen will, ob eine Erweiterung aus ist, fragt `switchedOff`, nicht mehr `disabledPlugins`;
- aus 19: `rendererPlugins` als Satz nach `id`;
- aus 26: die **eine Naht** `userSlotsOf(manifest, module)` in `src/renderer/src/extensions/user-slots.ts`, die den Eintrag einer Nutzer-Erweiterung für `userParts` baut; `requires` (was das Bündel bringen muss) leitet sie aus dem Manifest ab; `lazy.ts` hat einen allgemeinen Zugriff `part(kind, name)`; dazu `ExtensionModule.capabilities`, Stellvertreter `user-capabilities.ts` und der Zustand `standing-by`;
- aus 28 und 29: `userSlotsOf` trägt schon `statusItems` (28) sowie `sidebarLists`, `ribbonCount` und `settingsSections` (29); 29 hat `requires` um Listen und Abschnitt erweitert.

Jedes Ticket ergänzt `userSlotsOf` um sein Feld und überschreibt nichts. Wo eine Zeilenangabe unten von diesem Stand abweicht, gilt der Stand nach 29.

### Befunde am Code, die den Plan tragen

- `paneKindOf(corePlugins, …)` steht an drei Stellen:
  - `stores/plugin-slots.ts:62`, das 25 auf das Register umstellt;
  - `plugins/index.ts:58` (`closePages`);
  - `plugins/leaving.ts:20` (`panesOfPlugin`).

  Die letzten beiden kennen nach 25 noch keine Nutzer-Erweiterung.
- `closePages` läuft nur über `usePluginScopes(rendererPlugins, …)`. Geht eine Nutzer-Erweiterung aus, schließt heute kein Feld.
- `FilePreview.vue:215-223` hängt `ownView.component` mit `path`, `pane` und `active` ein und hört auf `mode` und `close`. Die Prop `context` bringt die Hülle aus Schritt 4, darum ändert sich `FilePreview.vue` nicht.
- `fileKindOf` (`preview/file-view.ts`) setzt `editable = false`, sobald eine eigene Ansicht da ist. So schreibt nie der Texteditor neben der Ansicht in dieselbe Datei; das gilt für Nutzer ohne Änderung.
- `componentOf` (`use-pane-kind-view.ts:10-18`) merkt sich die Komponente je `load`. Ein neuer Stand der Erweiterung braucht darum einen neuen `load` (Neu laden, aus und wieder an); sonst bliebe das alte Modul mit einem abgeschalteten Kontextobjekt.
- `PaneKindView.banner` gibt einen nackten Text ohne `lang`. Ein Text einer Nutzer-Erweiterung, der auf Englisch zurückfällt, braucht `lang` (25, Entscheidung 5).
- Das Schema lässt jede Endung `^\.[a-z0-9]{1,16}$` zu, auch `.md` und `.html`. Mit einer eigenen Ansicht wären in `fileKindOf` `isCanvas` und `isMarkdown` zugleich wahr. Darum sind `.md`, `.markdown`, `.html` und `.htm` reserviert (Offen 1, entschieden).
- `readManifest` ist rein und kennt den Kern nicht. Reservierte IDs prüft `resolveOne` (`discover.ts:115`) mit `Rules.reserved` aus `scheme-parts.ts:40`. Dort gehören auch die reservierten Endungen hin.

### Ursache → Ergebnis

| Ursache | Feld mit Datei der Art |
|---|---|
| Schalter aus (`pluginSwitches`, gelesen über `switchedOff` aus 37) | vorher Rückfrage bei Ungespeichertem (`leaving.ts`), dann schließt es mit „X ist aus: Felder geschlossen“ (`extensions.panesClosed`), wie die Canvas |
| was sie nutzt (`uses`) geht aus, „braucht X“ | schließt mit demselben Hinweis |
| Bündel lädt nicht, Ansicht fehlt, Absturz (`markFailed`: `load-failed`, `crashed`, `too-slow`) | bleibt offen, zeigt die Datei als Text |
| Vertrauen zurückgenommen, abgesicherter Start, nie vertraut | bleibt offen bzw. öffnet als Text (nicht im Register) |
| Neu laden im Entwicklermodus | die Ansicht hängt mit dem neuen Bündel neu ein |
| eine frühere Nutzer-Erweiterung mit derselben Endung läuft | die Datei zeigt deren Ansicht; die spätere nennt den Konflikt (Schritt 7) |

### Dateien

Neu:
- `src/shared/extension-api/pane-kinds.ts`, ohne Node und Vue:
  - `PANE_VIEW_MODES` (`satisfies readonly PaneViewMode[]`);
  - `missingPaneKinds(manifest, module): string[]` liefert die Arten aus `contributes.paneKinds` ohne `component` im Bündel oder mit einem `notice`, der nicht in `messages.en` steht.
- `src/renderer/src/extensions/user-pane-kinds.ts`: Stellvertreter wie `user-capabilities.ts` (26). Er gibt je Art eines laufenden Manifests einen `PaneKindView`:
  - `load` holt `paneKind(art)` aus dem gestarteten Bündel und gibt eine Hülle (Schritt 4);
  - `banner` gibt den Text des `notice` mit `lang`.
- `fixtures/erweiterungen/ansicht-probe/`: `extension.json` (`id: ansicht-probe`, `renderer`, `contributes.paneKinds.zaehlung.files: ['.count']`, Katalog en/de mit `notice`) und `dist/renderer.js`, fertiges ESM mit `import { defineComponent, h } from 'vue'`. Die Komponente zeigt `path` und die erste Zeile der Datei über `context.api.files.read`. Dazu `LIESMICH.txt` wie bei `absturz-probe`.
- `tests/e2e/jobs/04-projektdateien-lesen-und-aendern/eigene-ansicht-einer-erweiterung.e2e.mjs`.
- Tests siehe unten.

Geändert:
- `src/shared/extension-api/api.ts`:
  - `PaneViewMode`, ein Typ aus Literalen;
  - `ExtensionPaneKind { component: object; notice: string }` mit Kopf: Props `path`, `pane`, `active`, `context`; meldet `mode` (`PaneViewMode`) und `close`; `notice` ist ein Schlüssel des eigenen Katalogs;
  - `ExtensionModule.paneKinds?: Readonly<Record<string, ExtensionPaneKind>>` (nur Renderer-Teil).
- `src/shared/extension-api/lazy.ts`:
  - `moduleSchema` bekommt `paneKinds` (`component` Objekt oder Funktion, `notice` Text);
  - der allgemeine Zugriff `part(kind, name)` aus 26 bekommt die Art `'paneKind'` und gibt `{ component, notice, context } | Refused<'load-failed' | 'unknown-part' | 'disposed'>`; keine eigene Ladefunktion je Art;
  - die Prüfung `requires` (aus 26, erweitert in 29) bekommt `paneKinds`: Fehlt zu einer Art des Manifests die Ansicht oder steht `notice` nicht in `messages.en` (`missingPaneKinds`), ist das Bündel `load-failed`, mit einer Zeile im Protokoll, die nur die Art nennt. Keine eigene Option `accepts`.
- `src/shared/extension-api/discover.ts`:
  - `Rules.reservedFiles: readonly string[]`;
  - `resolveOne` gibt `failed('invalid-manifest', manifest)`, wenn eine Endung aus `contributes.paneKinds` reserviert ist: die Endungen der Kern-Erweiterungen (heute `.canvas`) und die eingebauten `.md`, `.markdown`, `.html`, `.htm` (Offen 1, entschieden). Diese vier stehen als Konstante `BUILT_IN_VIEW_FILES` in `src/shared/explorer.ts` neben `isMarkdownName` und `isHtmlFile` (Z. 69, 80), die sie nutzen.
- `src/shared/plugins/registry.ts`:
  - `paneKindFiles(list)`: alle Endungen der Liste;
  - `paneKindConflicts(list)`: je Erweiterung die Endungen, die eine frühere der Liste schon belegt (`ReadonlyMap<id, readonly string[]>`);
  - Der Kopf von `paneKindOf` nennt die Regel aus Offen 2: Es gilt die frühere unter den **laufenden** Erweiterungen.
- `src/shared/plugins/manifest-to-plugin.ts` (25): bildet `contributes.paneKinds` auf `paneKinds` ab. Die Endungen gehen durch einen Typwächter auf `` `.${string}` `` (Regex des Schemas), ohne Cast.
- `src/main/app/scheme-parts.ts` und `src/main/ipc/plugins/user-extensions.ts` (`Options`, `scanBoth`): `reservedFiles` durchreichen, je eine Zeile; dazu `BUILT_IN_VIEW_FILES`.
- `src/renderer/src/frame/plugin-slots.ts`: `PaneKindView.banner` gibt `{ text: string; lang?: Language }`.
- `src/renderer/src/plugins/canvas/index.ts`: `banner: (mode) => ({ text: m().canvas[mode] })`.
- `src/renderer/src/preview/file-view.ts`:
  - `ViewMode` wird `PaneViewMode` aus `shared/extension-api/api.ts`, als Alias, damit die Leser bleiben;
  - `ownView.banner` mit der neuen Form; `canvasBanner` trägt `{ text, lang }`.
- `src/renderer/src/components/preview/FilePreviewNotices.vue`: Prop `canvasBanner: { text: string; lang?: Language } | undefined`, `<p :lang="canvasBanner.lang">`.
- `src/renderer/src/extensions/user-slots.ts` (Naht aus 26): `userSlotsOf(manifest, module)` bekommt das Feld `paneKinds: userPaneKinds(…)` dazu; die Felder aus 26, 28 und 29 bleiben, wie sie sind. `requires` leitet `paneKinds` aus `contributes.paneKinds` ab. Name je Art mit `nameIn(plugin, art)`, nie von Hand (Grep-Kriterium aus 25).
- `src/renderer/src/stores/user-extensions.ts` bzw. die Datei, in die 29 die Zugriffe auf Teile des Bündels ausgelagert hat (`src/renderer/src/stores/user-extension-parts.ts`):
  - neu `paneKind(id, art)` über `withStarted` und `part('paneKind', art)`; `load-failed` setzt wie heute `markFailed`;
  - Die Ansichten werden je Instanz von `Started` gemerkt (`WeakMap<Started, …>`). Nach Neu laden oder aus und wieder an entsteht ein neues `Started` und damit ein neuer `load`.
  - **Zeilen:** Kommt `user-extensions.ts` mit 24 über etwa 380 Zeilen (ESLint `max-lines` 400), zieht 24 seine Zugriffe nach `stores/user-extension-parts.ts`; gibt es die Datei aus 29 noch nicht, legt 24 sie an.
- `src/renderer/src/stores/plugin-slots.ts` (Stand nach 25): `paneKindView` fragt `paneKindOf` über die laufenden Erweiterungen des Registers (Offen 2, entschieden: die frühere unter den laufenden).
- `src/renderer/src/plugins/index.ts`:
  - `closePages` holt das Schließen der Felder in eine Hilfe `closePaneKindPanes(id, name)`;
  - neuer Beobachter auf `register.running` für Nutzer-Erweiterungen (`origin: 'user'`). Fällt eine heraus und steht danach als `off` oder `needs` (nicht `failed`), schließen ihre Felder mit dem Hinweis. Den Namen gibt `plugin.title?.(plugin.messages[sprache])`.
  - Gezählt wird nach der Folge von vor dem Abschalten, sonst fände `paneKindOf` die eben abgeschaltete nicht mehr.
- `src/renderer/src/plugins/leaving.ts`: `panesOfPlugin` fragt `paneKindOf` über `register.plugins` statt `corePlugins`.
- `src/renderer/src/extensions/extension-view.ts`: `ExtensionEntry.endingsTaken?: readonly string[]`.
- `src/renderer/src/extensions/user-entries.ts`: `EntryInput.endingsTaken?` (frei, aus `paneKindConflicts` des Registers) geht in den Eintrag.
- `src/renderer/src/components/extensions/ExtensionRow.vue`: Nach dem Zustandswort steht `· <Wort>` als weiterer Teil von `status`, der Zustand bleibt `on`.
- `src/shared/i18n/de/extensions.ts`, `en/extensions.ts`: `endingsTaken: (endings: string) => \`${endings} vergeben\``, englisch `` `${endings} taken` ``. In der Liste steht dann „an · .count vergeben“.
- `packages/extension-api/template/`:
  - `extension.json` mit `contributes.paneKinds.zaehlung.files: ['.count']` und `notice` im Katalog en/de;
  - `src/renderer.ts` mit `paneKinds: { zaehlung: { component: CountView, notice: 'countUnreadable' } }`.
- Erzeugt: `packages/extension-api/types/**`.
- `tests/e2e/jobs/04-projektdateien-lesen-und-aendern/job.md`: neuer Use Case.

Gelöscht: nichts.

### Schritte

1. **Daten und Register** (Kriterium 3, Teil 1).
   - `manifestToPlugin` bildet `paneKinds` ab; neuer Fall in `manifest-to-plugin.test.ts` (25 legt zu `paneKinds` keine Erwartung an).
   - `paneKindFiles` und `paneKindConflicts` in `registry.ts`.
2. **Reservierte Endungen** (Kriterium 3, Teil 2).
   - `Rules.reservedFiles` in `discover.ts`;
   - `BUILT_IN_VIEW_FILES` in `src/shared/explorer.ts`;
   - im Hauptprozess `paneKindFiles(corePlugins)` und `BUILT_IN_VIEW_FILES`, über `scheme-parts.ts` und `user-extensions.ts`.
3. **Bündel** (Kriterien 1, 4).
   - `api.ts` (`ExtensionPaneKind`, `PaneViewMode`, `ExtensionModule.paneKinds`), `pane-kinds.ts` (`missingPaneKinds`, `PANE_VIEW_MODES`);
   - `lazy.ts`: Art `'paneKind'` in `part(kind, name)`, `paneKinds` in `requires`.

   Die Prüfung läuft beim Laden des Bündels, nicht erst beim ersten Öffnen. Fehlt eine Ansicht, ist die ganze Erweiterung `load-failed`, auch wenn zuerst ein Befehl lief. Das verlangt Kriterium 4 („steht als `load-failed`“). `unknown-part` bleibt nur für eine Art, die nicht im Manifest steht.
4. **Stellvertreter im Fenster** (Kriterien 1, 2, 4). `user-pane-kinds.ts`:
   - `load` gibt nie eine Ablehnung zurück. Bei `reason` gibt er eine Komponente, die beim Einhängen `mode: 'unavailable'` meldet; Text zeigt dann `fileViewOf`, und der Store hat bei `load-failed` schon `markFailed` gesetzt.
   - Sonst gibt `load` eine Hülle (`defineComponent` + `h`). Sie reicht `path`, `pane` und `active` durch, setzt `context`, gibt `close` weiter und gibt `mode` nur weiter, wenn `v.is(v.picklist(PANE_VIEW_MODES), mode)`, denn das sind fremde Daten.
   - `banner` liest den `notice` des geladenen Moduls über `textIn(plugin.messages[sprache], notice)` (25) und gibt `{ text, lang }`.
   - Store: `paneKind`; in `userSlotsOf` das Feld `paneKinds`.
5. **Auswahl der Ansicht** (Kriterium 2): `paneKindView` nach Offen 2 (die frühere unter den laufenden). Die Form von `banner` mit `lang` ändert `frame/plugin-slots.ts`, die Canvas, `file-view.ts` und `FilePreviewNotices.vue`.
6. **Schließen und Rückfrage** (Kriterium 2):
   - `closePaneKindPanes` und der Beobachter in `plugins/index.ts`;
   - `leaving.ts` über das Register;
   - Tabelle „Ursache → Ergebnis“ oben.
7. **Konflikt als Wort** (Kriterium 3, Teil 3):
   - `paneKindConflicts` über die laufenden in der Folge des Registers (Offen 2);
   - `endingsTaken` im Eintrag, in `ExtensionRow.vue` und im Katalog de/en.
8. **Vorlage, Fixture, Typen** (Kriterien 1, 5):
   - Vorlage und `fixtures/erweiterungen/ansicht-probe/`;
   - `MINIMAP_API_TYPES=write npx vitest run --project lint tests/lint/typenpaket.test.ts`. Die Erlaubnisliste aus 34 braucht `pane-kinds.ts` nur, wenn `api.ts` daraus importiert; der Plan hält `PaneViewMode` darum in `api.ts`.
9. **E2E** (Kriterium 1): Journey in Job 04 nach `docs/howto/e2e-journey.md`, siehe Tests.
10. **Doku** (Kriterium 5), siehe unten.

### Tests

| Datei | Projekt | Was |
|---|---|---|
| `tests/unit/shared/extension-api/discover.test.ts` | node | Kriterium 3: Ein Manifest mit `paneKinds` auf `.canvas` (Regel `reservedFiles: ['.canvas']`) → `failed`/`invalid-manifest` mit Manifest; `.count` bleibt `ready`. Ebenso `.md`, `.markdown`, `.html` und `.htm` (Offen 1). |
| `tests/unit/shared/plugins/registry.test.ts` | node | `paneKindFiles(corePlugins)` enthält `.canvas`. `paneKindConflicts` mit zwei Nutzer-Proben (`userProbe` aus 25) mit `.count`: die spätere nennt `.count`, die frühere nichts. Offen 2 (b): Ist die frühere nicht in der Liste der laufenden, gibt es keinen Konflikt, und `paneKindOf` liefert die spätere. |
| `tests/unit/shared/plugins/manifest-to-plugin.test.ts` (aus 25) | node | `vollstaendig.json`: `paneKinds.zaehlung.files` ist `['.count']`; `paneKindOf([p], 'a.count')` → `{ plugin: 'ticket-zaehler', kind: 'ticket-zaehler.zaehlung' }`. |
| `tests/unit/shared/extension-api/pane-kinds.test.ts` (neu) | node | Kriterium 4: `missingPaneKinds` mit vollständigem Modul leer; ohne `component` oder mit unbekanntem `notice` die Art. |
| `tests/unit/shared/extension-api/lazy.test.ts` | node | `part('paneKind', …)` lädt einmal und gibt Komponente, `notice` und dasselbe Kontextobjekt wie `page`; unbekannt → `unknown-part`; abgeschaltet → `disposed`; `requires.paneKinds` nicht erfüllt → `load-failed`, auch für `run`. |
| `tests/unit/renderer/src/extensions/user-pane-kinds.node.test.ts` (neu) | renderer-node | Kriterium 2, Auswahl der Ansicht, mit `ansicht-probe` über `manifestToPlugin`: Läuft sie, gibt `paneKindView('a.count')` eine Ansicht. Aus (`setEnabled(false)`), fehlgeschlagen (`markFailed`) und nicht im Register (nicht vertraut) → `undefined`. Kriterium 4: Modul ohne `paneKinds` → nach `load` steht sie als `load-failed`, danach `undefined`. Derselbe `load` bei unverändertem `Started`, ein neuer nach `reload`. |
| `tests/unit/renderer/src/plugins/leaving.node.test.ts` | renderer-node | Neuer Fall: Ein Feld mit `a.count` einer laufenden Nutzer-Erweiterung gehört zu ihr (`panesOfPlugin`). |
| `tests/unit/renderer/src/plugins/pane-kinds-closing.node.test.ts` (neu) | renderer-node | Kriterium 2: Schalter aus → Feld zu, Hinweis „Ansicht-Probe ist aus: Felder geschlossen“. `markFailed` → Feld bleibt, `paneKindView` ist `undefined`. Kern-Fall der Canvas unverändert. |
| `tests/unit/renderer/src/composables/use-extension-list.node.test.ts` | renderer-node | Kriterium 3: Zwei Nutzer-Erweiterungen mit `.count` (Nutzerdaten, Ordner): die aus dem Ordner bleibt `on` und hat `endingsTaken: ['.count']`. |
| `tests/unit/renderer/src/components/extensions/SettingsExtensions.test.ts` | dom | Das Wort „an · .count vergeben“ in der Zeile. |
| `tests/unit/renderer/src/components/preview/FilePreview.extension-view.test.ts` (neu) | dom | Kriterium 1 mit `fixtures/erweiterungen/ansicht-probe/`: `loadBundle` gemockt wie in `ExtensionPage.test.ts`, mit `import('@fixtures/…/dist/renderer.js')`. Vor dem Öffnen von `stand.count` kein Aufruf von `loadBundle`; danach die Ansicht mit `path` und `context`; meldet sie `invalidAtStart`, steht der `notice` mit `lang` über dem Quelltext. Zweiter Fall: Bündel ohne Ansicht → Text im Feld, Erweiterung `load-failed`. |
| `tests/unit/renderer/src/composables/use-file-views.node.test.ts`, `tests/unit/renderer/src/preview/file-view.node.test.ts` | renderer-node | `banner` in der neuen Form `{ text, lang }`. |
| `tests/unit/main/adapters/extension-tools/*.test.ts`, `tests/unit/main/ipc/plugins/autoren-weg.test.ts` | node | lesen die Vorlage; grün mit `paneKinds`. |
| `tests/lint/typenpaket.test.ts` | lint | neu geschrieben, danach grün. |
| E2E `jobs/04-projektdateien-lesen-und-aendern/eigene-ansicht-einer-erweiterung.e2e.mjs` (neu) | e2e | Use Case „Eine Datei in der Ansicht einer Erweiterung lesen“. Ausgangslage: `ansicht-probe` aus der Fixture in `profile/extensions/`, `stand.count` in Nordlicht (in `ausgangslage.mjs`; `afterEach` räumt beides). Schritte: Nordlicht öffnen; `stand.count` in den Dateien öffnen → die Ansicht der Probe zeigt die erste Zeile. Einstellungen › Erweiterungen, Ansicht-Probe abhaken → das Feld ist zu, der Hinweis „Ansicht-Probe ist aus: Felder geschlossen“. Erneut `stand.count` öffnen → Text. Anhaken, öffnen → wieder die Ansicht. `job.md` nennt die Journey. |

Kein neuer Fake. Kein neuer Lint-Test; `feste-texte` deckt den neuen Text im Katalog.

### Prüfbefehle für den Umsetzer

- Typprüfungen wie in 25: `npx tsc --noEmit --incremental --tsBuildInfoFile .tsbuildinfo/node.tsbuildinfo -p tsconfig.node.json`, `node --max-old-space-size=4096 node_modules/vue-tsc/bin/vue-tsc.js --noEmit --incremental --tsBuildInfoFile .tsbuildinfo/web.tsbuildinfo -p tsconfig.web.json`, `npx tsc --noEmit --incremental --tsBuildInfoFile .tsbuildinfo/e2e.tsbuildinfo -p tests/e2e/tsconfig.e2e.json`. Die Flags vorher mit `scripts/quality/typecheck.mjs` abgleichen.
- `npx vitest run --project node tests/unit/shared/extension-api tests/unit/shared/plugins tests/unit/main/adapters/extension-tools tests/unit/main/ipc/plugins/autoren-weg.test.ts tests/unit/main/ipc/plugins/user-extensions.test.ts`
- `npx vitest run --project renderer-node tests/unit/renderer/src/extensions tests/unit/renderer/src/plugins tests/unit/renderer/src/composables tests/unit/renderer/src/stores tests/unit/renderer/src/preview`
- `npx vitest run --project dom tests/unit/renderer/src/components/preview tests/unit/renderer/src/components/extensions`
- `npx vitest run --project lint tests/lint/feste-texte.test.ts tests/lint/typenpaket.test.ts tests/lint/zone-der-erweiterungen.test.ts`, dazu `npx oxlint`, `npm run quality:change`
- Grep: `rg paneKinds docs/erweiterungs-api.md docs/breaking-changes.md packages/extension-api/template`; `rg "paneKindOf\(corePlugins" src` ohne Treffer.
- E2E: `npm run build:e2e`, dann `node tests/e2e/run.mjs --files=04` und `node tests/e2e/run.mjs --affected`.

### Doku

- `docs/breaking-changes.md`, §Erweiterungs-API, Skizze:
  > **Inhaltsarten der Felder für Nutzer-Erweiterungen** (erweiterungen/24, Stand <Datum>):
  > - `contributes.paneKinds` wirkt jetzt. Das Bündel gibt je Art `paneKinds: { <art>: { component, notice } }`. Die Komponente bekommt `path`, `pane`, `active` und `context` und meldet `mode` (`PaneViewMode`) und `close`; `notice` ist ein Schlüssel des eigenen Katalogs.
  > - Fehlt zu einer Art des Manifests die Ansicht oder steht `notice` nicht in `messages.en`, ist das Bündel `load-failed`.
  > - Endungen der Kern-Erweiterungen (heute `.canvas`) und die eingebauten `.md`, `.markdown`, `.html`, `.htm` machen das Manifest ungültig (`invalid-manifest`).
  > - Bei zwei Nutzer-Erweiterungen gilt die frühere unter den laufenden (Nutzerdaten vor Ordner); die spätere läuft weiter und nennt in der Liste „<endung> vergeben“. Ist die frühere aus, gilt die spätere.
  > - Neu und frei: `ExtensionModule.paneKinds`, `ExtensionPaneKind`, `PaneViewMode`, die Art `'paneKind'` in `LazyExtension.part`. Intern: `PaneKindView.banner` gibt `{ text, lang? }`.
  > - Weg für bestehende Erweiterungen: Wer `contributes.paneKinds` schon im Manifest hat, liefert die Ansicht im Bündel nach oder streicht das Feld; sonst lädt das Bündel nicht mehr.
- `docs/erweiterungs-api.md`:
  - Tabellenzeile `contributes.paneKinds`: Endungen klein mit Punkt, reservierte, frühere gewinnt;
  - neuer Absatz nach den Seiten (Z. 79): Ansicht im Feld, Props, `mode`-Werte mit Wirkung (`invalidAtStart`/`tooLarge`: Quelltext mit `notice`; `unavailable`: Text), `close`, Laden beim ersten Öffnen, Text, wenn sie nicht läuft, „schreibt allein“ (kein Texteditor daneben);
  - Gründe: `invalid-manifest` nennt die reservierte Endung.
- `docs/howto/neue-kern-erweiterung.md`, Punkt `paneKinds` (Z. 16): ein Satz, dass Endungen des Kerns für Nutzer reserviert sind und eine neue Endung des Kerns ein Eintrag in `breaking-changes.md` ist, weil sie bestehende Nutzer-Erweiterungen ungültig machen kann. In Z. 21 `banner` mit `{ text }`.
- `.scratch/erweiterungen/specs/architektur.md` §5, Zeile „Inhaltsart eines Felds“: „Endungen im Manifest, Ansicht im Bündel (`paneKinds`), lädt beim ersten Öffnen; Endungen des Kerns reserviert; bei zwei Nutzer-Erweiterungen die frühere (erweiterungen/24)“. „Ansage und Speicherschlüssel“ bleibt als offen stehen (Offen 3, entschieden: nicht in 24).
- `docs/architecture.md`, Absatz zu den Behältern (Z. 132): Halbsatz, dass Nutzer-Erweiterungen Inhaltsarten über `userParts` (Feld `paneKinds` aus `userSlotsOf`) und `user-pane-kinds.ts` bringen.
- `GLOSSARY.md`: kein neuer Begriff. „Inhaltsart“ steht dort nicht als Eintrag; anlegen nur, wenn der Umsetzer ihn ohnehin braucht.

### Gemeinsame Dateien

- Nicht angefasst: `src/main/ipc/routes/all.ts`, `compose.ts`, `src/main/ipc/plugins/contributions.ts` und die drei Listen `corePlugins`, `mainPlugins`, `rendererPlugins`.
- Angefasst:
  - `src/renderer/src/frame/plugin-slots.ts`, nur `PaneKindView.banner`; 26 ändert dort andere Felder.
  - `src/renderer/src/plugins/index.ts` (`closePages`, nach 19 und 26).
- Geteilt mit den Vorgängern 28 und 29 und dem Stand aus 25/26 (alle vor 24 gemergt):
  - `src/renderer/src/extensions/user-slots.ts` (`userSlotsOf`, 24 ergänzt nur `paneKinds`);
  - `src/renderer/src/stores/user-extensions.ts` und `stores/user-extension-parts.ts`;
  - `src/shared/extension-api/lazy.ts` (`part`, `requires`) und `api.ts` (`ExtensionModule`);
  - `src/shared/plugins/manifest-to-plugin.ts`, `src/shared/extension-api/manifest.ts` (nur gelesen);
  - `src/renderer/src/extensions/extension-view.ts` und `ExtensionRow.vue` (26: `standing-by`);
  - der Katalog `extensions.ts`, `docs/breaking-changes.md`, `docs/erweiterungs-api.md`, `packages/extension-api/types/**`, Architektur §5.

  Die Naht ist festgelegt (26): Jedes Feld in `userParts` kommt über `userSlotsOf`, mit einem eigenen Stellvertreter unter `src/renderer/src/extensions/` (24: `user-pane-kinds.ts`). Im Store steht je Feld höchstens eine Zeile.

### Risiken

- **Remount:** Die Ansichten werden je `Started` gemerkt. Schaltet eine andere Erweiterung, bleibt `Started` gleich, und die Ansicht hängt nicht neu ein. Das belegt der Test „derselbe `load`“.
- **Zeilen:** `user-extensions.ts` liegt nach 25, 26, 28 und 29 nahe 400; 24 bringt etwa 10 dazu. Darum gehört `paneKind` in `stores/user-extension-parts.ts` (aus 29), nicht in den Store selbst. `lazy.ts` hat etwa 180, `registry.ts` etwa 345, `file-view.ts` bleibt bei 265. Alles unter 400.
- **`validate_manifest`** prüft reservierte Endungen nicht, wie heute die reservierten IDs: Das MCP-Werkzeug nennt das Manifest gültig, die App nicht. Steht in `erweiterungs-api.md`.
- **E2E-Bündel:** Die Fixture importiert `vue` bloß. Das biegt der Host um (`hosting.ts`); im Komponententest löst Vitest es selbst auf. Lädt das Bündel im E2E nicht, zuerst die Umleitung prüfen.

### Offen (Nutzer): Entschieden am 2026-12-18

1. **Endungen mit eigener Darstellung im Kern** (`.md`, `.markdown`, `.html`, `.htm`): Darf eine Nutzer-Erweiterung sie belegen?
   - (a) Nein, sie sind reserviert wie `.canvas` (`invalid-manifest`). Tickets, Board und Vorschau bleiben beim Kern; mit einer eigenen Ansicht wäre jede Markdown-Datei nicht mehr im Texteditor schreibbar.
   - (b) Ja, die Ansicht der Erweiterung gewinnt, Markdown öffnet dann nie mehr im Editor.
   - (c) Ja, aber nur über einen Umschalter „als Text“.
   - **Empfehlung (a).** Mit Q8 verträgt sich das: Auch der Kern belegt diese Endungen mit keiner Erweiterung. Reserviert ist die Liste aus `isMarkdownName` und `isHtmlFile` (`src/shared/explorer.ts:69, 80`) als Konstante dort.
   - **Entschieden (Nutzer, 2026-12-18):** (a). `.md`, `.markdown`, `.html` und `.htm` sind reserviert (`BUILT_IN_VIEW_FILES`).
2. **„Die frühere gilt“ unter welchen?** Das Register aus 25 hält bereite, auch abgeschaltete Erweiterungen.
   - (a) Fest: die frühere der Liste, auch wenn sie aus ist. Dann zeigt die Datei Text, bis die frühere entfernt ist.
   - (b) Unter den laufenden: Ist die frühere aus, gilt die spätere, und ihr Wort „vergeben“ verschwindet.
   - **Empfehlung (b).** So gilt auch die Regel „ein Anbieter“ der Fähigkeiten aus 26 („Ist der erste aus, gilt der zweite“), und Abschalten ist der Weg, die andere zu wählen; Entscheidung 3 (c) war eine Wahl je Endung in den Einstellungen. Folge: Beim Schließen zählt die Folge von vor dem Abschalten (Schritt 6).
   - **Entschieden (Nutzer, 2026-12-18):** (b). Es gilt die frühere unter den laufenden.
3. **Architektur §5 „Ansage und Speicherschlüssel erklärt“** für Inhaltsarten: Schon die Canvas erklärt keins von beiden.
   - (a) Nicht in 24; die Zeile in §5 bleibt dafür offen.
   - (b) In 24: `ariaLabel` (Katalogschlüssel) im Manifest und ein eigener Schlüssel für den Zustand des Felds.
   - **Empfehlung (a).** Das Kriterium nennt beides nicht, und es betrifft den Umbau der Inhaltsarten für Kern und Nutzer zugleich.
   - **Entschieden (Nutzer, 2026-12-18):** (a).

### Abweichungen vom Ticket

- Den Hinweis bringt das Bündel als **Schlüssel** des eigenen Katalogs (`notice`), nicht als fertigen Text: Das Bündel kennt die Sprache des Fensters nicht (`ExtensionApi` hat keine), der Host löst den Text mit `lang` auf. Ein Satz für beide Fälle (`invalidAtStart`, `tooLarge`); die Canvas behält zwei.
- Die Prüfung „Ansicht fehlt“ macht die Erweiterung schon beim Laden des Bündels `load-failed`, nicht erst beim Öffnen einer Datei.
- Ein Fehlschlag schließt das Feld nicht, er zeigt Text. Nur Abschalten und „braucht X“ schließen mit Hinweis (Tabelle oben). Das trennt Kriterium 2 (schließt beim Ausgehen) von Kriterium 4 (Text bei `load-failed`).
- `PaneKindView.banner` bekommt `lang`; das berührt die Canvas, `file-view.ts` und `FilePreviewNotices.vue`, ändert aber nichts, was man sieht.

## Comments

2026-12-18: Review der Pläne eingearbeitet (Entscheidungen des Nutzers, siehe spec.md Nachtrag): Blocked by 19, 25, 26, 37; Offen 1–3 entschieden; Naht `userSlotsOf` aus 26 statt eigenem Eintrag; `part(kind, name)` und `requires` statt `paneKind`/`accepts`; Auslagerung nach `stores/user-extension-parts.ts`.

2026-12-21, Umsetzer (Branch `erw/lane-b` für PR #289): umgesetzt nach Plan, mit diesen Abweichungen.
- Umgesetzt: `ExtensionModule.paneKinds`, `ExtensionPaneKind`, `PaneViewMode` (`api.ts`); `src/shared/extension-api/pane-kinds.ts` (`missingPaneKinds`, `bundledPaneKind`, `isPaneViewMode`); in `lazy.ts` die Art `'paneKinds'` in `part` und die Option `requires` (fehlt etwas, ist das Bündel `load-failed`, im Protokoll nur die Art); `Rules.reservedFiles` in `discover.ts` mit `BUILT_IN_VIEW_FILES` (`src/shared/explorer.ts`) und `paneKindFiles(corePlugins)`, durchgereicht über `scheme-parts.ts` und `user-extensions.ts`; `manifestToPlugin` bildet `paneKinds` ab; `paneKindFiles`, `paneKindConflicts` in `registry.ts`; Stellvertreter `src/renderer/src/extensions/user-pane-kinds.ts` über die Naht `userSlotOf` (Feld `paneKinds`); die Hülle mit Vue (`extensionPaneShell`) in `composables/use-pane-kind-view.ts`; `paneKindView` wählt die frühere unter den laufenden; Schließen über `composables/use-closing-pane-kinds.ts` (Kern über `closePages`, Nutzer über das Register), `leaving.ts` über das Register; `PaneKindView.banner` gibt `{ text, lang? }` (Canvas, `file-view.ts`, `FilePreviewNotices.vue` mit `lang`); „an · .count vergeben“ (`endingsTaken`, `withEndingsTaken` in `useExtensionList`, `ExtensionRow.vue`, Katalog de/en); Probe `fixtures/erweiterungen/ansicht-probe/`; Vorlage und Typenpaket; Doku (`docs/erweiterungs-api.md`, `docs/breaking-changes.md`, Rezept, `docs/architecture.md`, Architektur §5); E2E-Journey Job 04 Use Case 7.
- Abweichungen vom Plan:
  - Die Hülle der Ansicht baut ein Composable-Modul (`extensionPaneShell`), nicht `user-pane-kinds.ts`: Reine Module unter `extensions/` importieren Vue nicht (ESLint `allowedModules.vue`). Der Store gibt sie als `wrap` hinein.
  - Kein `WeakMap<Started, …>`: Die Ansichten hängen am Teil in `userParts`, und der Store wirft den Teil bei Neu laden, Aus und Fehlschlag weg; ein neuer Teil bringt einen neuen `load` (Test „derselbe Lader … nach Neu laden ein neuer“). Keine Datei `stores/user-extension-parts.ts`: Der Store bleibt unter 400 Code-Zeilen.
  - `componentOf` (`use-pane-kind-view.ts`) nimmt `default` jetzt ausdrücklich: `defineAsyncComponent` packt ein schlichtes `{ default }` nicht aus, nur ein Modul.
  - Die Liste der Nutzer-Erweiterungen lädt jetzt beim Öffnen der Umgebung (`EnvironmentStatusBar.vue`, neben `listen` und `loadMode`), nicht erst mit Einstellungen oder Suche; sonst stünden die Inhaltsarten (und die Fähigkeiten aus 26) beim Öffnen einer Datei nicht da. Steht in `docs/breaking-changes.md`.
  - Die Art in `part` heißt `'paneKinds'` (der Name des Felds im Modul, wie `'capabilities'`), nicht `'paneKind'`.
  - Die E2E-Journey prüft den Hinweis „Ansicht-Probe ist aus: Felder geschlossen“ nicht: Die Einstellungen verdecken die Felder (die Anordnung ist geparkt), `closePaneKindPanes` sieht wie bei der Canvas nur gezeigte Felder. Den Hinweis prüft `tests/unit/renderer/src/plugins/pane-kinds-closing.node.test.ts`.
- Prüfungen lokal: `tsc -p tsconfig.node.json` und `tsc -p tests/e2e/tsconfig.e2e.json` ohne Fehler; die geänderten Renderer-Dateien und Tests mit `tsc` gegen `tsconfig.web.json` und einem Ersatz für `*.vue` ohne Fehler (nur fehlende globale Deklarationen der Umgebung); `vue-tsc` lief nicht (Speicher). Vitest `node`, `renderer-node`, `dom` (`tests/unit/shared/extension-api`, `tests/unit/shared/plugins`, `tests/unit/renderer/src/{extensions,plugins,composables,stores,preview}`, `components/{preview,extensions,frame,settings}`): 3005 grün; `node`/`node-io` `tests/unit/main/ipc/plugins`, `tests/unit/main/adapters/extension-tools` und die Leser der Vorlage: 481 grün; `lint` (`feste-texte`, `typenpaket` nach neu Schreiben, `zone-der-erweiterungen`, `core-glieder`, `e2e-selektoren`, `fixtures-ort` u. a.): grün; `oxlint`, `eslint` auf den geänderten Dateien ohne Befund; `npm run quality:change -- --base abe4cc3e0`: keine neuen Befunde (`htmlViewOf` in `file-view.ts` ist ein geerbter Schätzwert ohne Coverage, die Funktion ist unverändert).
- Kriterien 2 bis 5 sind lokal über ihren Prüfweg geprüft; der grüne CI-Lauf steht aus. Offen ist Kriterium 1: Komponenten-Test grün, die E2E-Journey `jobs/04-projektdateien-lesen-und-aendern/eigene-ansicht-einer-erweiterung.e2e.mjs` lief lokal nicht (kein E2E auf diesem Rechner); das beweist erst die CI. Darum bleibt das Ticket in seiner Spalte.

2026-12-21 (Abhaken auf `fa5c27469`, CI-Lauf 50871030690 (Versuch 2, Teil 3/3 nach Zeitüberschreitung in `native-office.test.ts` wiederholt und grün; „CI grün“ grün)): Kriterium 1 abgehakt, alle Kriterien erfüllt, Ticket in die Prüfspalte. Belege: `tests/unit/renderer/src/components/preview/FilePreview.extension-view.test.ts` („das Bündel lädt erst beim Öffnen …“) mit `fixtures/erweiterungen/ansicht-probe/`; Journey `tests/e2e/jobs/04-projektdateien-lesen-und-aendern/eigene-ansicht-einer-erweiterung.e2e.mjs` grün im Job „E2E (Linux) / Electron (2/3)“. Kriterien 2–5 bestätigt der grüne Lauf.
