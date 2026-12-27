# 36: Design-Studio in die Erweiterung umziehen

**What to build:** Das Design-Studio (Studio-Seite, Studio-Tabs, Notizen, Übergaben, Prüftab und MCP-Server „studio“) wird die abschaltbare Kern-Erweiterung `design-studio`, standardmäßig an. Seine Routen, Dienste und Beiträge kommen aus der Liste statt aus `routeAll` und `compose.ts`; Prüfspalte, Werkzeugsatz und Reiter laufen über Fähigkeiten. Zweiter Teil von [30](30-design-studio-als-kern-erweiterung.md) (dort Schritte 4 bis 9), geteilt nach dem Review der Pläne vom 18. Dezember 2026.

**Type:** task

**Blocked by:** 30, 32

**Status:** ready-for-agent

Plan: [spec.md](../spec.md) (Q2, Q8, Q11, Q17, Q22, Q26, Nachtrag „Entscheidungen nach dem Review der Pläne“), [Architektur](../specs/architektur.md) §3 und §5, [30](30-design-studio-als-kern-erweiterung.md) (Entscheidungen und Vorarbeit), `docs/howto/neue-kern-erweiterung.md`, Bereich `.scratch/design-studio/`. Danach: [31](31-studio-assistenten-als-kern-erweiterung.md).

## Entscheidungen

Vom Nutzer am 2026-12-18 abgenommen (aus 30 übernommen und nach dem Review der Pläne ergänzt). Befunde am Code tragen Pfad und Zeile.

1. Die ID ist `design-studio`. Kanäle, Befehls-IDs und Einstellungsschlüssel bleiben (Regel „Namen“ im Howto, `docs/breaking-changes.md`). `routeBrowser`, der Vertrag `browser.*` und der Katalog `browser` bleiben Kern (30, Entscheidung 8).
2. Das Studio ist standardmäßig an und abschaltbar (30, Entscheidung 4). Der Schalter ist `pluginSwitches` aus [37](37-schalter-mit-vorgabe-pluginswitches.md): Ohne Vorgabe in den Daten ist eine Kern-Erweiterung an; das Studio braucht kein eigenes Feld.
3. Prüfspalte ohne Studio (Bildvergleich und Wiederholprüfung nutzen Prüftab und `studioCheck`). **Entschieden (Nutzer, 2026-12-18):** eine Renderer-Fähigkeit mit neutralem Namen `visual-check` (ein Anbieter, `OFFERED_BY: 'any'`; Methoden `approval()`, `resolve(source)`, `activate(tabId)`), angeboten vom Studio. Ohne Anbieter zeigt die Prüfspalte `unavailable` ohne Bildvergleich. Der Kern kennt keinen Anbieter, wie bei 26 und 27. Verworfen: der Name `check-tab`; die Prüfspalte fragt, ob die Seite `studio` läuft; Bildvergleich und Wiederholprüfung ganz ins Studio.
4. Werkzeugsatz je Session (heute `studioTool.start`/`bind`/`cancel`/`wake`). **Entschieden (Nutzer, 2026-12-18):** eine gemeinsame Haupt-Fähigkeit `session-tools` mit der Regel „viele“ für „studio“ und „extensions“. Gebaut wird sie in [32](32-erweiterungs-entwicklung-als-kern-erweiterung.md) samt den Lesern im Kern (`new-session.ts`, `sessions/resume.ts`, Inbox `wake`); dieses Ticket meldet das Studio nur als Anbieter an. **Entschieden (Nutzer, 2026-12-18):** `session-tools` ist `OFFERED_BY: 'core'`; vorerst bieten nur Kern-Erweiterungen Werkzeugsätze für Sessions an, die Öffnung für Nutzer ist eine spätere eigene Entscheidung (Q35/Q36). Verworfen: eine eigene Fähigkeit `studio-tool`; ein Beitrag in `MainContributions` (Einzel-Haken nach 26).
5. Reiter des Studios von anderen Erweiterungen. **Entschieden (Nutzer, 2026-12-18):** eine Fähigkeit mit der Regel „viele“ im Namensraum der Erweiterung, `design-studio.tabs` (Renderer, `OFFERED_BY: 'any'`). Die Datei der Fähigkeit steht im Katalog des Kerns (`src/shared/capabilities/design-studio-tabs.ts`), damit die Probe „Entfernen“ von `design-studio` sie stehen lässt; lesen darf sie nur der Renderer-Teil des Studios (`capabilities.all('design-studio.tabs')`). Nutzer-Erweiterungen bieten sie wie jede Renderer-Fähigkeit über `userParts` an (26), so bleibt der Weg Nutzern offen (Q8). Ein Dienst des Studios über `uses` erreichte Renderer-Teile von Nutzern nicht. Verworfen: der allgemeine Weg `containers`/`offers`/`offersTo` im Host; ein allgemeiner Reiter-Behälter des Kerns; feste Reiter im Studio.
   **Entschieden (Nutzer, 2026-12-18):** Nur Kern-Erweiterungen erklären Fähigkeiten im eigenen Namensraum (wie `design-studio.tabs`, erklärt im Katalog des Kerns). Nutzer-Erweiterungen dürfen solche Fähigkeiten anbieten (etwa einen Reiter beitragen), aber keine eigenen erklären. Ob und wie Nutzer eigene Fähigkeiten erklären, klärt Folgeticket [38](38-glieder-von-core-in-die-api-heben.md).
6. Glieder von `core`: Der Haupt-Teil des Studios nutzt nur die Glieder von `core`, die in der Erlaubnisliste `ALLOWED` (`tests/lint/core-glieder.test.ts`, aus 19) für `design-studio` stehen, jedes mit Grund. Neue Glieder nur mit Eintrag und Begründung. Das Heben in die API folgt in [38](38-glieder-von-core-in-die-api-heben.md).

## Abnahmekriterien

- [x] `design-studio` steht in den drei Listen der Kern-Erweiterungen und ist nach einer frischen Installation an (Entscheidung 2). `routeAll` und `compose.ts` nennen keine Route und keinen Dienst des Studios mehr; `routeBrowser` bleibt Kern. Prüfweg: Grep nach `routeStudio`, `createAppStudio` und `studioTool` in `src/main/ipc/routes/all.ts` und `src/main/app/compose.ts` ohne Treffer; Unit-Test `tests/unit/shared/plugins/design-studio.test.ts`.
- [x] Die Chat-Vorschau der nativen Sessions läuft mit abgeschaltetem Studio wie vorher. Prüfweg: E2E-Journey der Chat-Vorschau mit abgeschaltetem Studio.
- [x] Abschalten ohne Neustart: Seite, Ribbon-Bereich, Studio-Tabs und MCP-Server „studio“ enden. Laufende Übergaben fragen vor dem Abschalten wie die Züge der Inbox (`runningWorkOf`). Prüfweg: Unit-Test mit `switchMainPlugins`; E2E-Journey „Studio aus und wieder an“.
- [x] Sessions, die den Werkzeugsatz „studio“ hatten, bekommen nach dem Abschalten keinen neuen Grant; `--minimap-mcp-server=studio` antwortet mit einem Grund aus geschlossener Menge. Das Studio bietet `session-tools` an (Entscheidung 4); ohne das Studio liefert `capabilities.all('session-tools')` keinen Eintrag des Studios. Prüfweg: Unit-Test unter `tests/unit/main/adapters/`; Unit-Test `tests/unit/main/ipc/plugins/design-studio.test.ts`.
- [x] Die Prüfspalte fragt `visual-check` (Entscheidung 3); ohne Anbieter steht `unavailable` ohne Bildvergleich, und es gibt keinen Aufruf von `api.studioCheck`. Prüfweg: Unit-Tests `tests/unit/renderer/src/stores/visual-review.node.test.ts` und `composables/use-repeat-checks`; `tests/unit/shared/capabilities/catalog.test.ts` (`visual-check` mit `OFFERED_BY: 'any'`).
- [ ] Die Probe „Entfernen“ ([22](22-probe-entfernen-automatisiert.md)) ist für `design-studio` grün. Prüfweg: Befehl `npm run probe:remove -- design-studio`; CI-Job.
- [x] Die Reiter des Studios folgen Entscheidung 5: Eine Probe-Erweiterung, die `design-studio.tabs` anbietet, trägt einen Reiter bei, der mit ihr kommt und geht; ohne sie fehlt er, ohne Neustart. Dasselbe gilt für eine Nutzer-Erweiterung aus `fixtures/erweiterungen/` mit `capabilities: ['design-studio.tabs']` (anbieten ja, eigene Fähigkeiten erklären nein; Entscheidung 5). Prüfweg: Komponenten-Test von `StudioPanel.vue` mit Kern-Probe und Nutzer-Probe an und aus.
- [ ] Startzeit der App mit Studio an ist nicht schlechter als vorher, und der Code des Studios lädt erst beim ersten Gebrauch (Q17): Median aus 5 Läufen der Zeile `start` im Protokoll (performance/03) vorher und nachher, höchstens +5 %, gemessen mit `scripts/measure/measure-start.mjs` (19). Werte im Kommentar.
- [x] `assembly` erlaubt `studio` nicht mehr direkt (`browser` fiel in 30); der Code liegt in den Zonen der Erweiterung (`core-plugin-*/design-studio`) oder in Zonen, die nur sie importiert. Prüfweg: Grep nach `"studio"` und `"browser"` in der `allow`-Liste von `assembly` in `.fallowrc.main.jsonc` ohne Treffer; `npm run quality:change` ohne Befund.
- [x] Der Haupt-Teil nutzt nur Glieder von `core`, die `ALLOWED` für `design-studio` mit Grund nennt (Entscheidung 6). Prüfweg: `npx vitest run --project lint tests/lint/core-glieder.test.ts` grün.

## Plan

Stand 2026-12-18, aus dem Plan von 30 (Schritte 4 bis 9) nach dem Review der Pläne. Baut auf:
- 30: Gäste und Chat-Vorschau im Kern (`src/main/chat-preview/`, `guests.register(…)`), Assistenten in `src/main/studio-assistants/` mit Katalog `studioAssistants`, Behälter `pageAside` und `ribbonAreas.<bereich>.add`, Haken `onStudioTab` im Store `browser-tabs`;
- 19: Haupt-Teil mit Kontext `{ api, own, closes, used, core }`, `core` begrenzt durch `ALLOWED`, Start beim ersten Gebrauch (`core-activation.ts`), Sätze nach `id`, `opens` statt Fabriken, Messweg `scripts/measure/measure-start.mjs`;
- 22: `scripts/quality/plugin-removal.json`, `npm run probe:remove`, transitive Entfernung über `uses`;
- 26: Fähigkeiten (`src/shared/capabilities/`, `createCapabilities`, Store `capabilities`, Stellvertreter `user-capabilities.ts`), `ticketHints` mit `TicketRef`;
- 32: Fähigkeit `session-tools` (Haupt, Regel „viele“) mit ihren Lesern im Kern;
- 34: `startSwitched`;
- 37: `pluginSwitches` mit Vorgabe.

### Befunde am Code, die den Plan tragen

- **Kanten vom Kern zum Studio:**
  - `sessionActions(…, { wake: studioTool.wake })` (`compose.ts:266`); `studioTool.start` in `sessions/new-session.ts:387`; die Inbox nimmt `parts.studioTool.wake` (`ipc/plugins/inbox/index.ts:68, 142`). 32 baut `session-tools` und stellt nur den Werkzeugsatz „extensions“ um; diese drei Stellen des Studios stellt 36 auf `capabilities.all('session-tools')` um (Schritt „`session-tools`“).
  - Prüfspalte: `stores/visual-review.ts:85, 169` (`api.studioCheck.show`, `api.studio.resolveSource`, Store `studio-check`), `composables/use-repeat-checks.ts:17, 96` (Prüftab im Store `browser-tabs`) und `components/workflow/ReviewCheckActions.vue`.
  - Board: `TicketFooter.vue:62, 96` („Im Studio öffnen“).
  - Rahmen, für den 30 die Behälter gebaut hat: `RightSidebarContent.vue:15-20, 140` → `pageAside`; „+“ in der Kopfzeile (`sidebar-heading-actions.ts:83`, `SidePanel.vue:113, 202`) → `ribbonAreas.studio.add`.
  - Rahmen mit Behälter:
    - `SidePanel.vue:36, 203` → `sidebarLists`;
    - `EnvironmentDialogs.vue:32-33` → `dialogs`;
    - `use-environment-followers.ts:20-24, 93-101` → `followers`;
    - `use-ribbon-counts.ts:32` und `ribbon-counts.ts:108` → `ribbonCount`;
    - Ribbon-Bereich `studio` aus `CORE_RIBBON_AREAS`/`WITH_OVERVIEW` (`shared/ribbon-areas.ts:23, 67`), `ribbon.ts:47`, `ribbon-entries.ts:17`, `go-commands.ts:42`, `sidebar-heading.ts:52` und `go-studio` (`app-menu-commands.ts:190`, `search/sources/actions.ts:86`) → `ribbonAreas`;
    - Seite `studio` (`frame/pages.ts:16, 85`, `MainPages.vue:40, 77`) → `pages`;
    - `studio-escape` (`commands.ts:331`, `key-overview.ts:138`) → `uiCommands`;
    - `commands.ts:21` importiert die Typen aus `studio-menu-commands.ts`.
- **Assistenten im Fenster:** `TitleBar.vue:27, 185`, `FeatureBacklogHeader.vue:5, 61` importieren den Store `interviews`, und der öffnet die Seite `studio` (`stores/interviews.ts:72`). Ohne Schnitt bleibt `assembly → studio` (Kriterium 9), und die Probe (Kriterium 6) bricht im Kern.
- **Laufende Arbeit:** Die Warteschlange der Übergaben entsteht in `routeStudioHandoffs` (`routes/studio-handoffs.ts:58-138`). Für `running()`/`closing` zieht sie nach `provides`.
- **MCP:** Endet der Pipe-Server, antwortet `server-run.ts:45, 91` mit `gateway-gone` bzw. `gateway-unreachable`; beide stehen schon in `STUDIO_REFUSALS`. `dispose` des Werkzeugs (`studio/tool.ts:268-272`) schließt den Listener (`adapters/studio-tool/host.ts:141`). Ob dabei offene Grants widerrufen werden und ob der Pipe nach dem Wiedereinschalten neu bindet, beim Umsetzen bestätigen.
- **`uses` im Haupt-Teil zwingt keinen Import:** `defineMainPlugin` hat `uses?: U` optional (`ipc/plugins/define.ts:57-60, 78-82`). 31 nennt `uses: ['design-studio']` in den Daten, ohne den Haupt-Teil des Studios zu importieren.
- **Fallow:** `src/main/ipc/plugins/<id>/**` fällt in `.fallowrc.main.jsonc` unter `assembly`. Kriterium 9 braucht für den Haupt-Teil eine eigene Zone vor `assembly`.

### Schnitt

| Teil | Wohin | Zone |
|---|---|---|
| `src/main/studio/` ohne Assistenten (30) | bleibt | `studio`, nur der Haupt-Teil importiert es |
| `routes/studio*.ts`, `app/studio-parts.ts`, `app/studio-tool-parts.ts`, der Studio-Teil von `app/browser-sources.ts` | `src/main/ipc/plugins/design-studio/` | `core-plugin-main/design-studio`; in `.fallowrc.main.jsonc` neu `design-studio` |
| Vertrag `studio`, `studioNotes`, `studioHandoffs`, `studioCheck` | Daten der Erweiterung (`contract`) | – |
| Katalog `studio` | Teil der Erweiterung | – |
| Renderer: `components/studio/` (ohne Assistenten), `components/browser/{StudioView,StudioComparison,StudioDraftActions,NoteMarkers,CompareBar,BrowserTabBar,BrowserViewportDialog,AreaDialog,ElementListDialog}.vue` (die letzten vier nach Inventur), Stores `studio*`, `visual-review`-Teil des Prüftabs | Eigentum der Erweiterung, eingehängt nur über ihren Renderer-Teil | – |
| Fähigkeiten `visual-check` und `design-studio.tabs` | Katalog des Kerns `src/shared/capabilities/` | shared |

### Schnittstelle der Fähigkeit `design-studio.tabs` (Anschluss für 31)

```ts
// src/shared/capabilities/design-studio-tabs.ts – im Katalog des Kerns, Name im Namensraum der Erweiterung
const tabIdSchema = v.pipe(v.string(), v.regex(/^[a-z][a-z0-9-]{0,63}$/))          // je Anbieter eindeutig
const componentSchema = v.custom<object>(isRecord)                                     // Vue-Komponente, nur im Fenster
const loadSchema = v.object({ load: v.custom<() => Promise<{ default: object }>>((x) => typeof x === 'function') })
export const studioTabSchema = v.object({
  id: tabIdSchema,
  entry: v.optional(componentSchema),   // über den Prototypen (Knopf, Liste; heute Interviews, Ideen, Recherche)
  panel: v.optional(loadSchema),        // nimmt die Seitenleiste ein (Ideen, Recherche)
  stage: v.optional(loadSchema)         // nimmt die Bühne der Seite ein (Interview)
})
export const designStudioTabs = defineCapability({
  name: 'design-studio.tabs', rule: 'many',
  renderer: { methods: {
    /** Die Reiter dieses Anbieters; ein Anbieter darf mehrere haben (31: vier). */
    tabs: method({ input: v.undefined(), output: v.array(studioTabSchema), reasons: [], sync: true }),
    /** Ist der Reiter offen? Liest Stores, wie `ribbonCount`. */
    open: method({ input: tabIdSchema, output: v.boolean(), reasons: [], sync: true }),
    /** Schließt den Reiter; das Studio ruft es, wenn ein Browser-Tab aktiv wird oder der Anbieter ausgeht. */
    close: method({ input: tabIdSchema, output: v.undefined(), reasons: [], sync: true })
  } }
})
// names.ts: 'design-studio.tabs' in CAPABILITY_NAMES, OFFERED_BY 'any'
```

- **Lauf:** Das Studio liest `[...builtInTabs, ...capabilities.all('design-studio.tabs').flatMap(tabsOf)]`, wobei `tabsOf` ein `unavailable` (Bündel einer Nutzer-Erweiterung noch nicht geladen) als „keine Reiter“ liest. Geht ein Anbieter aus, fällt er aus dem Store `capabilities`; ist einer seiner Reiter offen, ruft das Studio vorher `close(id)`.
- **Nutzer:** `capabilities: ['design-studio.tabs']` im Manifest, die Umsetzung in `ExtensionModule.capabilities` des Renderer-Bündels; der Stellvertreter aus 26 (`user-capabilities.ts`) lädt beim ersten Aufruf von `tabs()`. `checkedImpl` prüft die Antwort mit `studioTabSchema`.
- **Mit 31:** Die vier Assistenten stehen hier als `builtInTabs` (Form `StudioTab` = `v.InferOutput<typeof studioTabSchema>` plus `open`/`close`) im Renderer-Teil des Studios. 31 verschiebt sie wörtlich in die Umsetzung von `design-studio.tabs` im eigenen Teil, ohne die Fähigkeit umzubauen.
- **Haupt-Seite:** 31 braucht keinen Dienst des Studios. `provided` bleibt intern (Werkzeug, Übergaben, Registrierung der Gäste), und `uses` sorgt nur für Startfolge und „braucht Design-Studio“.

### Dateien

Neu:
- `src/shared/plugins/design-studio/index.ts`.
- `src/main/ipc/plugins/design-studio/index.ts`, `parts.ts` (aus `studio-parts.ts` und `studio-tool-parts.ts`), `sources.ts` (Studio-Teil von `browser-sources.ts`), `routes.ts`, `notes.ts`, `handoffs.ts`, `check.ts` (aus den vier `routes/studio*.ts`), `session-tools.ts` (Umsetzung von `session-tools` für „studio“).
- `src/renderer/src/plugins/design-studio/index.ts`, `tabs.ts` (`builtInTabs`), `visual-check.ts` (Umsetzung der Fähigkeit).
- `src/shared/capabilities/visual-check.ts`, `design-studio-tabs.ts`.
- `fixtures/erweiterungen/manifeste/gueltig/mit-studio-reiter.json` und ein Bündel mit einem Reiter (Kriterium 7).
- `tests/web/plugins/design-studio/` (Beispieldaten aus `tests/unit/fake-api.ts` und `tests/web`).

Geändert:
- **Listen:** `src/shared/plugins/index.ts`, `src/main/ipc/plugins/index.ts`, `src/renderer/src/plugins/index.ts`.
- **Haupt:**
  - `src/main/ipc/routes/all.ts`: Importe 8, 9, 63, 77-80 und das Feld `studioTool` (201-204) fallen; `studioFiles` und 427-440 fallen; `routeBrowser` bleibt.
  - `src/main/app/compose.ts`: `createAppStudio` (143-144) fällt, `...studio` (388) fällt; `sessionActions(…, { wake: studioTool.wake })` (266) fällt, `wake` kommt aus `capabilities.all('session-tools')` (Fähigkeit aus 32).
  - `src/main/sessions/new-session.ts` (387, `studioTool.start`) und `src/main/ipc/plugins/inbox/index.ts` (68, 142, `parts.studioTool.wake`): über `capabilities.all('session-tools')`.
  - `src/main/app/native-lifecycle.ts`, `app-parts.ts`, `host-parts.ts`: `captureStore` und `studioTool` gehen nach `pluginPorts`, `browserHost` bleibt Kern.
  - `src/shared/capabilities/{names,index}.ts`: `visual-check` und `design-studio.tabs`, beide `OFFERED_BY: 'any'`.
  - `tests/lint/core-glieder.test.ts`: Einträge in `ALLOWED` für `design-studio` (Entscheidung 6).
- **Renderer:**
  - `plugins/define.ts`: Seiten- und Bereichsnamen der Erweiterungen als `string` an `navigatePluginPage`.
  - Store `view`: `navigatePluginPage(name: string)`; `sidebar.setArea` nimmt einen Bereich als `string`. Beide prüfen zur Laufzeit gegen die laufenden Erweiterungen und geben sonst `false`.
  - `frame/*`: Bereich `studio` aus dem Kern streichen; `components/frame/{SidePanel,RightSidebarContent,MainPages,TitleBar}.vue` (feste Studio-Zweige weg); `components/dialogs/EnvironmentDialogs.vue`; `components/workflow/{TicketFooter,FeatureBacklogHeader,ReviewCheckActions}.vue`.
  - `composables/{use-environment-followers,use-ribbon-counts,use-repeat-checks}.ts`, `stores/{browser-tabs,visual-review,interviews}.ts`.
- **Shared:** `shared/ribbon-areas.ts`, `app-menu-commands.ts`, `commands.ts`, `key-overview.ts`, `contract/index.ts`, `i18n/{de,en}/index.ts`.
- **Konfiguration und Tests:**
  - `.fallowrc.main.jsonc`;
  - `scripts/quality/plugin-removal.json`;
  - `tests/unit/main/app/compose-fakes.ts`, `tests/e2e/build/main.ts`.

Gelöscht:
- `src/main/app/{studio-parts,studio-tool-parts}.ts` (verschoben), `src/main/ipc/routes/studio{,-notes,-handoffs,-check}.ts` (verschoben);
- `browser-sources.ts` (geteilt);
- die Zeile `studio` in `sidebar-heading-actions.ts`.

### Schritte

Jede Phase endet grün (Typprüfungen und gezielte Tests) und ist ein eigener Commit.

1. **Seiten und Bereiche als Namen** (Vorarbeit Kriterium 6; aus 30, Offen 2).
   - Der Kern nennt keine Seite und keinen Bereich der Erweiterung als Literal-Typ. Sonst bricht die Probe, weil `studio` ohne Erweiterung kein `PageKind`/`RibbonArea` ist.
   - Darum nimmt der Store `view` `navigatePluginPage(name: string)` und `sidebar.setArea` einen Bereich als `string`. Beide prüfen zur Laufzeit und geben sonst `false`.
   - `stores/interviews.ts:72, 77` nutzt das. `TitleBar.vue` und `FeatureBacklogHeader.vue` zeigen den Knopf „Interview“ nur mit `pluginPageRuns('studio')`; 31 nimmt die Knöpfe dort ganz heraus.
2. **Kanten des Kerns über Fähigkeiten** (Kriterien 4, 5).
   - `visual-check` (Entscheidung 3): `visual-review.ts` und `use-repeat-checks.ts` fragen `capabilities.get('visual-check')`. Ohne Anbieter steht der Zustand `unavailable`, den `backgroundStatus` schon kennt, und der Bildvergleich fehlt.
   - `session-tools` (Entscheidung 4): Die Umsetzung für „studio“ (`start({ environment, root }) → { config, key }`, `bind`, `cancel`, `wake`, alle asynchron, in der Form, die 32 festlegt) zieht in den Haupt-Teil. Ohne das Studio bleibt eine Session auf dem Dateiweg, wie heute ohne `host.server`.
   - „Im Studio öffnen“ wird ein `ticketHints`-Beitrag am Ort `details` (`TicketRef.feature`, 26).
   - Die rechte Seitenleiste des Studios wird `pageAside.studio`, das „+“ `ribbonAreas.studio.add` (Behälter aus 30).
   - `studio-menu-commands.ts` zieht in die Daten der Erweiterung; `commands.ts` verliert den Import.
3. **Erweiterung in den drei Listen** (Kriterien 1, 3, 10).
   - Daten `design-studio`: `title`, `contract` (vier Bereiche), `messages`, `ribbonAreas.studio` (`overview: true`, `page: 'studio'`, `focus: true`, `icon`, `searchIcon: 'code'`, `add`), `pages.studio` (`hidden: true`), `uiCommands['studio-escape']`, `capabilities: ['session-tools', 'visual-check']`. `uses` bleibt leer.
   - Haupt-Teil in der Form von 19:
     - `provides(context)` baut Quellen, `core.guests.register(…)`, Werkzeug und Prüftab-Freigaben (Ports `studioTool`, `captureStore` aus `core.ports`), die Warteschlange der Übergaben und die Notizen. Jedes genutzte Glied von `core` steht mit Grund in `ALLOWED`.
     - `routes` meldet die vier Bereiche an.
     - `contributes` liefert `running` (Übergaben in Zustellung) und `closing(count)` aus dem eigenen Katalog; `capabilities` liefert `session-tools`.
   - Vor dem Start (Q17, Tabelle wie in 19):

     | Weg | vor dem Start |
     |---|---|
     | `browser.restore`, `browser.openTab` einer Studio-Quelle | Beim Einschalten meldet das Studio einen Stellvertreter an: `guests.register(standIn)`, wie `capabilities.standIn` in 26. Der erste Aufruf aktiviert. |
     | `browser.save` ohne Registrierung | `false`, schreibt `APP_FILES.browserTabs` nicht; gemerkte Tabs gehen nicht verloren (30) |
     | `session-tools.start`/`bind`/`cancel` des Studios | Stellvertreter aktiviert (der Start kommt aus der Studio-Seite) |
     | `session-tools.wake` des Studios (jedes Fortsetzen) | Stellvertreter aktiviert einmal. Rückfall nur mit Rückmeldung: `wake` liest vorher nur `APP_FILES.studioTool` (Risiken). |
     | `running`, `closing` | neutral: 0, nichts (ohne Start keine Übergabe) |
     | Bereiche `studio.*` usw. | Stellvertreter-Routen aus 19 |
     - `own` beendet das Werkzeug: Der Pipe-Server schließt, und die Grants werden widerrufen.
   - Renderer-Teil: `pages.studio` (`load` → `StudioView.vue`), `sidebarLists.studio` (asynchron), `ribbonCount.studio`, `followers` (Stores des Studios), `dialogs` (zuordnen, Dev-Adresse), `ticketHints`, `pageAside.studio`, `capabilities['visual-check']`.
   - `all.ts` und `compose.ts` ohne Studio.
4. **Reiter über `design-studio.tabs`** (Kriterium 7): Fähigkeit wie oben. `StudioPanel.vue` und `StudioView.vue` lesen die Reiter, die Assistenten stehen in `builtInTabs`. Fixture einer Nutzer-Erweiterung mit einem Reiter.
5. **Abschalten und Grants** (Kriterien 3 und 4).
   - Die Rückfrage geht über `runningWorkOf` wie bei der Inbox.
   - Abgeschaltet: Die Gäste schließen die Studio-Tabs, der Store `browser-tabs` lässt Tabs ohne `chat` fallen, solange das Studio nicht läuft, die Seite schließt zum Raster (Host), und Ribbon und Liste fallen über `areaRuns`.
   - `capabilities.all('session-tools')` hat keinen Eintrag des Studios: `wake` gibt keinen Grant, ein neuer Start keine Datei für `--mcp-config`.
6. **Zonen und Probe** (Kriterien 6 und 9).
   - `.fallowrc.main.jsonc`: neue Zone `design-studio` (`src/main/ipc/plugins/design-studio/**`) vor `assembly`.
     - Ihre `allow`-Liste kommt aus den echten Importen der verschobenen Dateien, heute `studio`, `chat-preview`, `sessions`, `terminal`, `page` und `host`.
     - Dazu eine Zone `plugin-host` für den Host der Haupt-Teile (`src/main/ipc/plugins/*.ts` ohne `index.ts`, `ipc/sender.ts`). `design-studio` darf sie nutzen; `plugin-host` erlaubt `design-studio` nicht, sonst entstünde ein Kreis (Regel 2 im Kopf der Datei).
     - Die Liste `plugins/index.ts` bleibt in `assembly`, und `assembly` erlaubt `design-studio`. Die genaue Liste bestätigt der Umsetzer mit `npm run quality:change`.
   - `assembly`: ohne `studio`.
   - Eintrag `design-studio` in `plugin-removal.json`: die drei Ordner, `src/main/studio/**`, Studio-Teile von `src/shared/studio/**` und `src/shared/i18n/*/studio.ts`, `components/studio/**` ohne Assistenten, die Studio-Komponenten unter `components/browser/`, `stores/studio*`, eigene Tests.
   - `except` mit Begründung: was Chat-Vorschau oder Prüfspalte lesen (`ids.ts`, `reanchor.ts`, `studio-refusal.ts` für den MCP-Prozess …). Die Dateien der Fähigkeiten (`visual-check.ts`, `design-studio-tabs.ts`) stehen im Katalog des Kerns, nicht in `files`.
   - Die Probe von Hand iterieren, bis sie grün ist.
7. **Messung** (Kriterium 8), siehe Messweg.
8. **Doku**, siehe unten.

### Messweg Startzeit (Kriterium 8)

Wie im Plan von 19 (`scripts/measure/measure-start.mjs`), nur mit diesen Abweichungen:
- Bau „vorher“ ist der Merge-Stand vor dem ersten Commit von 30 (so zählt die Vorarbeit mit), Bau „nachher“ der Stand nach Schritt 6; Ausgabe nach `artifacts/start-36/`.
- Frisches Profil, also Studio an nach der Vorgabe. Bestanden mit Median `usable` nachher ≤ 1,05 × vorher.
- Rohwerte, alle vier Abschnitte, Rechner und Last kommen in den Kommentar.
- „Lädt erst beim ersten Gebrauch“ belegen zwei Dinge:
  - Ein Unit-Test zeigt, dass `provides` vor dem ersten Aufruf von `studio.*` nicht lief (19, `core-activation`).
  - Der Bau hat `StudioView` und `StudioPanel` nicht im Einstiegs-Chunk (`npm run budget`).

### Tests

| Datei | Projekt | Was |
|---|---|---|
| `tests/unit/main/ipc/plugins/design-studio.test.ts` (neu) | node | Kriterien 3, 4 und 8: Vor dem ersten `studio.read` lief `provides` nicht. Mit `startSwitched`/`switchMainPlugins` ab: Bereiche weg, `register` freigegeben, Pipe-Server zu, kein Eintrag des Studios in `capabilities.all('session-tools')`. `running` zählt Übergaben in Zustellung, `runningWorkOf('design-studio')` fragt. |
| `tests/unit/main/adapters/studio-tool/server-run.test.ts` (neu) | node | Kriterium 4: Gateway geschlossen → `gateway-unreachable`, abgebrochen → `gateway-gone`. |
| `tests/unit/main/studio/tool.test.ts` | node | Kriterium 4: Nach `dispose` gibt `wake` keinen Grant, `start` gibt `undefined`. |
| `tests/unit/main/sessions/new-session.test.ts`, `resume.test.ts` | node | mit dem Studio als Anbieter von `session-tools` die Datei für `--mcp-config`; ohne bleibt die Session auf dem Dateiweg |
| `tests/unit/main/chat-preview/preview-guests.test.ts` | node | Der Stellvertreter des Studios aktiviert beim ersten `restore`. |
| `tests/unit/main/ipc/plugins/inbox.test.ts` | node | `wake` über `session-tools` mit dem Studio als Anbieter |
| `tests/unit/renderer/src/stores/view.node.test.ts` | renderer-node | `navigatePluginPage` und `setArea` mit einem Namen ohne laufende Erweiterung → `false` |
| `tests/unit/main/ipc/routes/coverage.test.ts`, `tests/unit/main/app/compose*.test.ts` | node | grün mit der Liste |
| `tests/unit/shared/plugins/design-studio.test.ts` (neu) | node | Kriterium 1: in `corePlugins`; nach frischem Lesen der Einstellungen an (`pluginSwitches` aus 37). Alte Namen bleiben (Kanäle, `go-studio`, `studio-escape`, Bereich `studio`). |
| `tests/unit/shared/capabilities/catalog.test.ts` | node | Kriterium 5 und 7: `visual-check` und `design-studio.tabs` im Katalog, beide `OFFERED_BY: 'any'`, `design-studio.tabs` mit `rule: 'many'` |
| `tests/unit/shared/extension-api/manifest.test.ts` | node | `mit-studio-reiter.json` ist gültig |
| `tests/unit/renderer/src/plugins/design-studio.node.test.ts` (neu) | renderer-node | Seite mit `load`, Liste asynchron, Zähler, `pageAside`, `ribbonAreas.studio.add` |
| `tests/unit/renderer/src/components/studio/StudioPanel.test.ts` (neu oder erweitert) | dom | Kriterium 7: Kern-Probe und Nutzer-Probe bieten `design-studio.tabs` an. Ihr Eintrag steht an, fehlt ohne Neustart nach `setEnabled(probe, false)`; offen schließt er dabei (`close`). |
| `tests/unit/renderer/src/stores/visual-review.node.test.ts`, `composables/use-repeat-checks` | renderer-node | Kriterium 5: Ohne Anbieter `visual-check` → `unavailable`, kein Aufruf von `api.studioCheck` |
| `tests/lint/zone-der-erweiterungen.test.ts`, `plugin-removal-list.test.ts`, `feste-texte.test.ts`, `richtungen.test.ts`, `core-glieder.test.ts` | lint | neue Zonen, Liste, Einträge in `ALLOWED` |
| `tests/e2e/jobs/16-minimap-einstellen/studio-aus-und-an.e2e.mjs` (neu) | e2e | Kriterium 3: abschalten, Ribbon und Seite weg, Rückfrage bei laufender Übergabe, wieder an |
| `tests/e2e/jobs/03-mit-einer-session-arbeiten/chat-vorschau-ohne-studio.e2e.mjs` (neu, vorher `docs/e2e-teststrategie.md` lesen) | e2e | Kriterium 2 |

### Prüfbefehle für den Umsetzer

- Typprüfungen:
  - `npx tsc --noEmit --incremental --tsBuildInfoFile .tsbuildinfo/node.tsbuildinfo -p tsconfig.node.json`
  - `node --max-old-space-size=4096 node_modules/vue-tsc/bin/vue-tsc.js --noEmit --incremental --tsBuildInfoFile .tsbuildinfo/web.tsbuildinfo -p tsconfig.web.json`
  - `npx tsc --noEmit --incremental --tsBuildInfoFile .tsbuildinfo/e2e.tsbuildinfo -p tests/e2e/tsconfig.e2e.json`
- Tests:
  - `npx vitest run --project node tests/unit/main/chat-preview tests/unit/main/studio tests/unit/main/ipc tests/unit/main/app tests/unit/main/sessions tests/unit/main/adapters/studio-tool tests/unit/shared/plugins tests/unit/shared/capabilities tests/unit/shared/extension-api`
  - `npx vitest run --project renderer-node tests/unit/renderer/src/plugins tests/unit/renderer/src/stores tests/unit/renderer/src/composables tests/unit/renderer/src/frame`
  - `npx vitest run --project dom tests/unit/renderer/src/components/studio tests/unit/renderer/src/components/browser tests/unit/renderer/src/components/frame tests/unit/renderer/src/components/sessions tests/unit/renderer/src/components/workflow`
- Lint: `npx vitest run --project lint tests/lint/zone-der-erweiterungen.test.ts tests/lint/plugin-removal-list.test.ts tests/lint/feste-texte.test.ts tests/lint/core-glieder.test.ts`, `npx oxlint`, `npm run quality:change`.
- Greps der Kriterien:
  - `routeStudio|createAppStudio|studioTool` in `all.ts` und `compose.ts` (leer);
  - `"studio"|"browser"` in `allow` von `assembly` (leer).
- `npm run probe:remove -- design-studio`, allein auf dem Rechner.
- `node scripts/measure/measure-start.mjs --out=<vorher> --out=<nachher> --runs=5` (Messweg).
- E2E: `npm run build:e2e`, dann `node tests/e2e/run.mjs --files=16,03,17` (Job 17 ganz, er deckt das Studio ab).
- `npm run live`: Studio aus/an, Kopfzeile mit „+“, rechte Seitenleiste, Chat-Vorschau ohne Studio.

### Doku

- `docs/breaking-changes.md`, §Erweiterungs-API, Skizze:
  > **Design-Studio als Kern-Erweiterung** (erweiterungen/36, Stand <Datum>):
  > - Das Studio ist die Kern-Erweiterung `design-studio`, an nach der Vorgabe, abschaltbar. Kanäle (`studio.*`, `studio-notes.*`, `studio-handoffs.*`, `studio-check.*`, `browser.*`), Befehls-IDs (`go-studio`, `studio-escape`, `studio-*` der Kontextmenüs), der Ribbon-Bereich `studio`, `APP_FILES` (`studio.json`, `studio-handoffs.json`, `studio-tool.json`, `browserTabs`) und die Art `--minimap-mcp-server=studio` bleiben.
  > - Abgeschaltet: Der Server „studio“ antwortet mit `gateway-unreachable`, und es gibt keinen neuen Grant. Gemerkte Tabs bleiben auf der Platte.
  > - Neu: die Fähigkeiten `visual-check` (Prüfspalte) und `design-studio.tabs` (Reiter des Studios, auch für Nutzer-Erweiterungen); das Studio bietet `session-tools` (32) an. `studioTool` fällt aus `RouteDependencies`.
  > - Weg für bestehende Erweiterungen: keiner, es kommt nur hinzu.
- `docs/howto/neue-kern-erweiterung.md`: Vorbilder um das Studio ergänzen (`pageAside`, „+“ in der Kopfzeile, eine Fähigkeit im Namensraum der Erweiterung für Beiträge anderer Erweiterungen).
- `docs/erweiterungs-api.md`: `design-studio.tabs` als Renderer-Fähigkeit für Nutzer, mit der Form aus der Schnittstelle oben.
- `docs/architecture.md`: Zeile 80 (Bereich `studio`): Kern-Erweiterung `design-studio`, Teile unter `src/*/plugins/design-studio/`.
- `.scratch/erweiterungen/specs/architektur.md`: §3 mit einer Zeile „Studio aus `routeAll`/`compose.ts` → Liste; Gäste bleiben Kern“; §5 mit „Beitrag an eine andere Erweiterung über eine Fähigkeit in ihrem Namensraum (`design-studio.tabs`)“.
- `GLOSSARY.md`:
  - **Studio**: Satz „Kern-Erweiterung `design-studio`, abschaltbar; die Gastseiten der Chat-Vorschau gehören zum Kern“ (der zweite Halbsatz steht seit 30).
  - **Kern-Erweiterung**: Beispiel ergänzen.

### Gemeinsame Dateien

- **Angefasst:**
  - `src/main/ipc/routes/all.ts` (etwa 25 Zeilen weg);
  - `src/main/app/compose.ts` (`createAppStudio`, `...studio`);
  - `src/main/ipc/plugins/contributions.ts`: nicht angefasst (der Werkzeugsatz geht über `session-tools`);
  - alle drei Listen (je ein Eintrag; auf die Sätze nach `id` aus 19);
  - `tests/lint/core-glieder.test.ts` (Einträge `design-studio`).
- **Weiter geteilt:**
  - `shared/plugins/define.ts` und `renderer/src/plugins/define.ts` mit 19, 25, 26, 28, 29, 30;
  - `shared/capabilities/*` mit 26, 27, 32;
  - `ribbon-areas.ts` und `frame/*` mit 29 und 30;
  - `.fallowrc.main.jsonc`, `plugin-removal.json` und `inbox/index.ts` mit 27 und 31;
  - `app-parts.ts`/`host-parts.ts`/`compose-fakes.ts` mit 19, 30 und 32;
  - Doku mit allen.

### Risiken

- **Umfang:** etwa 150 Dateien nach der Vorarbeit in 30. Die Phasen müssen einzeln grün sein.
- **Inventur:** Die Grenze im Fenster (`use-studio-draft`, `browser-marking`, `AreaDialog`, `ElementListDialog`, Texte `t.studio.*` in Kern-Komponenten) steht erst nach einem Lauf der Probe fest. Schritt 6 iteriert, Befunde kommen in den Kommentar.
- **Chat-Vorschau im E2E:** Die neue Journey braucht womöglich einen Fake-Gast; Aufwand und Ort richten sich nach `docs/e2e-teststrategie.md`.
- **Start:** Folger des Studios (`studio.read`, `browser.restore`) beim Öffnen eines Ordners lösen den Haupt-Teil aus. Die Messung auf der Startseite trifft das nicht; der erste Ordner wird etwas langsamer.
- **Zeilen:** `all.ts` (444) und `compose.ts` (498) schrumpfen.
- **Fähigkeit im Namensraum einer Erweiterung:** `design-studio.tabs` steht im Katalog des Kerns, obwohl nur das Studio sie liest. **Entschieden (Nutzer, 2026-12-18):** Nur Kern-Erweiterungen erklären Fähigkeiten im eigenen Namensraum; Nutzer-Erweiterungen bieten sie an, erklären aber keine eigenen (Entscheidung 5). Das Erklären durch Nutzer (Q8) klärt Folgeticket [38](38-glieder-von-core-in-die-api-heben.md).
- **Optionale Komponenten:** 26 kennt Komponenten einer Fähigkeit nur als Pflicht (`components`). Darum stehen die Komponenten der Reiter in den Daten von `tabs()` (`studioTabSchema`) statt in `components`.
- **`wake` aktiviert das Studio** beim ersten Fortsetzen irgendeiner Session. Das kostet einmal `provides`. Ist das messbar teuer, liest `wake` vor dem Stellvertreter nur `APP_FILES.studioTool`.

### Abweichungen vom Ticket

- **Kriterium 1:** `routeBrowser` bleibt in `routeAll`, weil die Chat-Vorschau den Bereich `browser.*` nutzt. Der Grep gilt für `routeStudio`, `createAppStudio` und `studioTool`.
- **Kriterium 3:** „Studio-Tabs enden“ heißt: Die Tabs der Art `studio` enden. Chat-Tabs der Vorschau bleiben.
- **Neue Fähigkeiten, die das ursprüngliche Ticket 30 nicht nennt:** `visual-check` und `design-studio.tabs`; `session-tools` kommt aus 32. Ohne sie bleibt eine Kante vom Kern zum Studio.
- **„Im Studio öffnen“** steht als Hinweis am Ticket (Ort `details`) statt im Fuß. Im Fenster mit `npm run live` prüfen.

## Comments

2026-12-18: Aus 30 abgespalten (Schritte 4–9 des Plans), Review der Pläne eingearbeitet (Entscheidungen des Nutzers, siehe spec.md Nachtrag).

2026-12-21 (Lauf PR #289, Subagent): Erster Teilschritt aus Schritt 2 („`session-tools`“), kein Kriterium angehakt; das Ticket bleibt offen.
- Das Studio-Werkzeug ist ein Anbieter von `session-tools` (`studioSessionTools`, `src/main/studio/session-tools.ts`): `start` nur mit `start.studio`, `bind`/`cancel` finden den offenen Start an seiner Datei, `wake` gibt das neue Token. Der Sonderweg `StartInput.mcpConfig` und `studioStartArguments` fällt; die Schalter baut `sessionToolArguments` aus `STUDIO_ALLOWED_TOOLS`, Zeichen für Zeichen wie vorher (Tests `new-session.studio-tool.test.ts`, `claude-cli.test.ts`).
- Die drei Leser im Kern fragen nur noch das Register: Start (`StartToolParts.sessionTools`), Fortsetzen (`wake: studio.sessionTools.wake` in `compose.ts`) und Inbox (`core.sessionTools`, `wakeSessionTools`; `ALLOWED` nennt `sessionTools` statt `studioTool`).
- Weil das Studio noch keine Kern-Erweiterung ist (die vierte Sperre des Registers lässt `session-tools` nur aus Kern-IDs zu), stellt `createAppStudio` es mit `sessionToolsWith` vor die Anbieter des Registers. Schritt 3 ersetzt das durch `capabilities: { 'session-tools': … }` im Haupt-Teil und `sessionTools: capabilities` in `compose.ts`; dann bekommt eine Session nach dem Abschalten keinen Grant mehr (Kriterium 4).
- Lokal grün: `tsc` für node und e2e, Vitest `node` (sessions, studio, ipc, app, autopilot, local-agent, shared/claude, shared/studio: 333 Dateien), Lint-Tests `core-glieder` und `typenpaket`, ESLint der geänderten Dateien, `quality:static` ohne neuen Befund.
- Offen: Schritte 1 und 3 bis 8 und der Rest von 2 (`visual-check`, `ticketHints`, `pageAside`, `studio-menu-commands`), `RouteDependencies.browser` → `guests` (aus 30).

2026-12-21 (Lauf PR #289, Subagent, zweiter Teil): Schritt 3 im Hauptprozess, `running`/`closing`, Ende des Werkzeugs und `visual-check` aus Schritt 2; kein Kriterium angehakt, das Ticket bleibt offen.
- **Kern-Erweiterung `design-studio`** in den drei Listen, ohne Vorgabe an (`src/shared/plugins/design-studio/`, Titel `studio.title`, `events: []`, `capabilities: ['session-tools', 'visual-check']`). Vertrag (`studio`, `studioNotes`, `studioHandoffs`, `studioCheck`, `studioDesignSystems`) und Katalog `studio` kommen aus den Daten, nicht mehr aus `contract/index.ts` und `i18n/*/index.ts`; die Namen bleiben.
- **Haupt-Teil** `src/main/ipc/plugins/design-studio/` (`index.ts`, `routes.ts` aus `routes/studio-areas.ts`, `sources.ts` aus `app/browser-sources.ts`, `tool.ts` aus `app/studio-tool-parts.ts`; `app/studio-parts.ts` gelöscht). `provides` meldet Quellen und Ablage bei den Gästen an (`guests.register`), baut das Werkzeug mit den Prüftab-Freigaben und bietet es Ollama an (`localTools.offerStudio`, Platz in `app/offered.ts`); alles endet mit der Erweiterung. Start beim ersten Gebrauch; `environmentOpened` startet ihn, damit gemerkte Studio-Tabs ihre Quellen haben, bevor das Fenster sie wiederherstellt (Ersatz für den Stellvertreter `guests.register(standIn)` aus dem Plan). Die Route-Dateien `routes/studio*.ts` bleiben vorerst unter `src/main/ipc/routes/` (Schritt 6 verschiebt oder listet sie).
- **`session-tools`:** `sessionToolsWith` fällt; `RouteDependencies.sessionTools` ist das Register (`capabilities`), `wireSessions` nimmt `sessionTools` und baut `wake` (`sessionToolsWaker`). Grep der Kriterien: `routeStudio|createAppStudio|studioTool` in `all.ts` und `compose.ts` ohne Treffer.
- **Umbenannt/verschoben:** `RouteDependencies.browser` → `guests` (`PreviewGuests`, `routeBrowser(router, parts.guests.studio, …)` bleibt in `routeAll`), `studioTool` fällt aus `RouteDependencies`, `AppParts.captureStore`/`studioTool` → `pluginPorts`. `ALLOWED` nennt 17 Glieder für `design-studio`.
- **Laufende Arbeit:** Die Warteschlange zählt Aufträge, die angelegt werden, warten oder getippt werden (`running`, wie `pending`); `contributes.running`/`closing` (`studio.handoff.closing`). Damit fragt auch das Beenden der App nach wartenden Aufträgen (vorher nicht), wie bei der Inbox.
- **Ende des Werkzeugs:** `dispose` widerruft die Grants dieses Laufs; danach geben `start` und `wake` keinen Grant mehr (Test in `tests/unit/main/studio/tool.test.ts`). Die Dateien bleiben, ein wieder eingeschaltetes Studio weckt mit neuem Token.
- **`visual-check`** (`src/shared/capabilities/visual-check.ts`, Renderer, `rule: 'one'`, `OFFERED_BY: 'any'`): Methoden `approval` (frisch), `current` (synchron, reaktiv; zusätzlich zum Plan, damit der Bildvergleich bei Ende der Freigabe abbricht), `resolve`, `activate`. Angeboten vom Renderer-Teil des Studios; `visual-review.ts` und `use-repeat-checks.ts` fragen nur sie. Ohne Anbieter fehlt „Entwurf vergleichen“ (`visual.available`), die Prüfung steht `unavailable` (neuer Text `workflow.review.visual.unavailable`). Die Schemas kommen vorerst aus `contract/studio.ts` und `contract/studio-check.ts` (jetzt exportiert); für die Probe „Entfernen“ müssen sie nach `src/shared/studio/` oder in `except`.
- Lokal grün: `tsc` node und e2e, Renderer-`.ts` mit `tsc` und Schalter für `.vue` (vue-tsc nur in CI); Vitest `node` (shared, main/app, sessions, studio, chat-preview, ipc), `renderer-node` (plugins, stores, composables, extensions, frame, search), `dom` (workflow, stores, browser, extensions, settings, studio), `ssr`; Lint-Tests `core-glieder`, `plugin-removal-list`, `zone-der-erweiterungen`, `feste-texte`, `typenpaket`; ESLint der geänderten Dateien; `quality:static` ohne neuen Befund. Rot und nicht aus diesem Ticket: `extension-development.test.ts` (Katalog hat `section`), `ereignisse-der-erweiterungen` für `extension-development`, `kanalklassen`, `zustandsquellen`.
- Offen: Schritt 1 (Seiten und Bereiche als Namen), Rest von 2 (`ticketHints` „Im Studio öffnen“, `pageAside.studio`, `ribbonAreas.studio.add`, `studio-menu-commands.ts`), Renderer-Teil von 3 (Seite, Ribbon-Bereich, Liste, Folger, Dialoge aus dem Rahmen), 4 (`design-studio.tabs`), Rest von 5 (Studio-Tabs schließen beim Abschalten im Fenster), 6 (Zonen, Probe), 7 (Messung), 8 (Doku außer `breaking-changes.md` und `erweiterungs-api.md`), E2E-Journeys.

2026-12-21 (Lauf PR #289, Subagent, dritter Teil): Schritt 1, Rest von 2, Renderer-Teil von 3 (ohne rechte Seitenleiste), Doku; kein Kriterium angehakt, das Ticket bleibt offen.
- **Schritt 1:** Seite `studio` (`hidden`) und Ribbon-Bereich `studio` (Übersicht, Fokus, `add`, `searchIcon: 'code'`) stehen in den Daten von `design-studio`; der Kern nennt sie nicht mehr (`CORE_RIBBON_AREAS`, `WITH_OVERVIEW`, `simplePages`, `go-studio`, Symbole, Kopfzeile, Gehe zu, Zähler, `SidePanel.vue`, `MainPages.vue`). Damit die Folge im Ribbon, unter „Gehe zu“ und in der Liste der Erweiterungen bleibt, steht das Studio in `corePlugins` nach Git, vor dem Systemmonitor (beide Bereiche ohne `before`; `CORE_PLUGIN_RIBBON_AREAS` nennt `studio`, Nutzer-Bereiche dürfen weiter davor stehen). `navigatePluginPage(name)` (Store `view`) und `sidebar.setArea(folder, name)` nehmen Namen und geben `false`, wenn die Erweiterung nicht läuft; `pluginPageRuns` in `frame/pages.ts`. Der Store `interviews` öffnet das Studio so, die Knöpfe „Interview“ in `TitleBar.vue` und `FeatureBacklogHeader.vue` stehen nur mit `interviews.available`. Tests `view.plugin-page.node.test.ts`, `sidebar.test.ts`.
- **Rest von Schritt 2:** „Im Studio öffnen“ ist ein `ticketHints`-Beitrag (`TicketStudioHint.vue`, nur `place: 'details'`; Abweichung im Plan: steht in der Kopfzeile der Details statt im Fuß, live nicht geprüft). `studio-escape` ist ein Befehl der Oberfläche in den Daten (Texte `studio.leaveMode`, `studio.area`); `studio-menu-commands.ts` liegt als `src/shared/studio/menu-commands.ts` (die Zone `renderer-components` darf `core-plugin-shared/design-studio` nicht importieren), `CommandId` nennt die IDs nicht mehr. `pageAside.studio` ist **offen**: Die Leiste im Studio mischt sich mit der Vorgabe (Session-Kopf, Lesesicht, `StudioSidebarCard`, Rückmeldungen und Designsystem statt der Vorgabe); ein Umzug ohne `vue-tsc` und `npm run live` war zu riskant.
- **Renderer-Teil von Schritt 3:** Seite und Liste mit `load` (`sidebarLists` nimmt jetzt `{ load }`, der Verweis geht an die geladene Liste), Zähler `studio`, `followers` (die sechs Stores des Studios; Browser-Tabs und Markieren bleiben Kern), `dialogs` (`StudioDialogs.vue` aus `EnvironmentDialogs.vue`). Test `tests/unit/renderer/src/plugins/design-studio.node.test.ts` (alle Beiträge folgen dem Schalter ohne Neustart).
- **Einstiegsbudget:** Der Vertrag des Studios steht seit dem zweiten Teil in den Daten und damit im Einstieg (etwa 17 KB, Messung je Modul gegen e077e7f0f); `eagerBytes` 874600 → 896000, gemessen 985105 Bytes. Der Zweig des PR hat 879700; beim Zusammenführen neu messen. `StudioView` und `StudioPanel` sind eigene Teile.
- **Doku:** `GLOSSARY.md` (Studio, Kern-Erweiterung), `docs/architecture.md` (Bereich `studio`), Howto (Vorbild Studio, „Seiten und Bereiche beim Namen“), `docs/breaking-changes.md` (dritter Schritt).
- Lokal grün: `tsc` node und e2e, Renderer-`.ts` mit `tsc` und Schalter für `.vue`; Vitest `node` (shared, main/menu, main/ipc/plugins), `renderer-node` (ganz), `dom` (ganz); Lint-Tests `core-glieder`, `feste-texte`, `typenpaket` (Typenpaket neu erzeugt), `zone-der-erweiterungen`, `plugin-removal-list` (Folge der Liste); ESLint der geänderten Dateien; `quality:static` ohne Befund; `npm run budget` nach `electron-vite build`. Rot und nicht aus diesem Ticket: `extension-development.test.ts` (Katalog mit `section`).
- Offen: `pageAside.studio`; Schritt 4 (`design-studio.tabs` mit Fixture), Rest von 5 (Studio-Tabs schließen im Fenster beim Abschalten), 6 (fallow-Zone `design-studio` und `plugin-host`, `assembly` ohne `studio`, vollständiger Eintrag in `plugin-removal.json`, Schemas von `visual-check` aus den Vertragsdateien), 7 (Startzeit, braucht echte App-Läufe), E2E-Journeys „Studio aus und wieder an“ und „Chat-Vorschau ohne Studio“, `docs/erweiterungs-api.md` für `design-studio.tabs`.

2026-12-21 (Lauf PR #289, Subagent, vierter Teil): `pageAside.studio`, Schritt 4, Rest von 5, Schritt 6 zum Teil, Budget, eine E2E-Journey; angehakt nach lokalen Läufen die Kriterien 1, 7, 9 und 10 (CI muss sie auf dem Kopf des PR bestätigen). Das Ticket bleibt offen.
- **`pageAside.studio`** (fc163788a): `StudioPageAside.vue` (Reiter, Vorgabe des Rahmens als Slot mit `shown`, ohne Session die Karte des Tabs) kommt aus dem Renderer-Teil, erst beim Zeigen geladen. `RightSidebarContent.vue` kennt kein Studio mehr; jede `pageAside` bekommt die Vorgabe als Slot und `occupied`. Live nicht geprüft (kein `npm run live` auf diesem Rechner).
- **`design-studio.tabs`** (27d2f07e0): Fähigkeit im Katalog des Kerns (Renderer, `rule: 'many'`, `OFFERED_BY: 'any'`, `tabs`/`open`/`close`, Teile `entry`, `panel`, `stage`). Die Komponenten des Studios lesen sie über `useStudioTabs` (`src/renderer/src/composables/use-studio-tabs.ts`); die eigenen Reiter (Assistenten) stehen als `builtInTabs` in `StudioPanel.vue` (Einstieg `StudioAssistantEntries.vue`, Recherche, Ideen) und `StudioView.vue` (Bühne des Interviews), weil die Zone `renderer-components` den Renderer-Teil nicht importieren darf und ein eigener Anbieter im Renderer-Teil die Komponenten in den Einstieg zöge. Geht ein Anbieter aus, schließt sein offener Reiter; ein Browser-Tab schließt Reiter auf der Bühne (`closeProvidedStages`). Fixture `mit-studio-reiter.json`, Test `StudioPanel.tabs.test.ts` (Kern- und Nutzer-Probe an und aus), Doku `docs/erweiterungs-api.md`, `breaking-changes.md`.
- **Rest von 5** (4f05ec998): Geht das Studio aus, fallen seine Tabs aus dem Store `browser-tabs` und ihre Gäste schließen; Chat-Tabs bleiben, nichts wird gemerkt; wieder an liest `restore` neu (Test `browser-tabs.studio-off.test.ts`). Der Sprung beim Öffnen eines Tabs geht über `navigatePluginPage`.
- **Schritt 6** (cf2900486): `routes/studio*.ts` liegen unter `src/main/ipc/plugins/design-studio/` (Tests mit). `.fallowrc.main.jsonc`: Zonen `design-studio`, `plugin-host` (`plugins/[!i]*.ts`, `sender.ts`, `router.ts`, `frame-server.ts`, `routes/window.ts`) und `ideation-routes`; `assembly` ohne `studio`. Die Schemas von `visual-check` stehen in `src/shared/studio/visual-check-schemas.ts`. `plugin-removal.json` nennt die eigenen Dateien im Fenster (statisch über Importe bestimmt: `components/studio/**`, sieben unter `components/browser/`, acht Stores, sieben unter `renderer/src/studio/`, vier Kataloge, `menu-commands.ts`) und ihre Tests; fünf fremde Tests stehen in `except` mit `followUp: 36`.
- **Probe „Entfernen“ offen:** `src/main/studio/**` und die Verträge bleiben Kern, weil `routes/ideation.ts` (Assistenten) `ideaDesignSystem` aus dem Studio liest (31: `uses: ['design-studio']`). Ein Lauf von `tsc -p tsconfig.node.json` in einer Wegwerf-Kopie ohne das Studio fand: `src/shared/entry-menu-commands.ts:64` (`entry-studio` liest `m.studio`), `src/shared/extension-api/guards.ts:95` und `client.ts:217` (`go-studio` als `RunnableCommandId` der API), `tests/unit/shared/ribbon-areas.test.ts` und die Tests unter `tests/unit/main/studio/`, `tests/unit/shared/studio/` (Katalog `studio`). `vue-tsc` lief nicht (Rechner).
- **Budget** (0de710604): gemessen 950241 Bytes (vorher 985105), `eagerBytes` zurück auf 874600 wie `main`. Der Vertrag des Studios bleibt im Einstieg, weil `createApi` den Zugang beim Start aus allen Verträgen baut.
- **E2E** (928846f7d): Journey „Studio aus und wieder an“ in Job 16 (`studio-aus-und-an.e2e.mjs`), lokal grün. Ohne Rückfrage bei laufender Übergabe und ohne MCP-Server (Kriterium 3 bleibt offen).
- Lokal grün: `tsc` node und e2e, Renderer-`.ts` mit `tsc` und Schalter für `.vue`; Vitest `dom` (studio, browser, frame, stores), `renderer-node` (ganz), `node` (shared, main/ipc); Lint-Tests `zone-der-erweiterungen`, `plugin-removal-list`, `core-glieder`, `feste-texte`, `ordner-des-hauptprozesses`, `typenpaket`; ESLint der geänderten Dateien; `quality:static` und `quality:change` ohne Befund; `npm run budget` nach `electron-vite build`.
- Offen: Kriterium 2 (Journey „Chat-Vorschau ohne Studio“), 3 (Rückfrage und MCP im E2E), 4 (`tests/unit/main/adapters/studio-tool/server-run.test.ts` für `gateway-unreachable`/`gateway-gone` fehlt), 5 (Test für `use-repeat-checks` fehlt), 6 (Probe), 8 (Startzeit, braucht echte App-Läufe; nicht gemessen).

2026-12-21 (Lauf PR #289, Subagent, fünfter Teil): Tests zu den Kriterien 2 bis 5; angehakt nach lokalen Läufen 2, 3, 4 und 5 (CI muss sie auf dem Kopf des PR bestätigen). Das Ticket bleibt offen.
- **Kriterium 2** (Commit „Chat-Vorschau ohne Studio“): Journey „Mit abgeschaltetem Design-Studio lädt die App-Vorschau eines Chats die lokale Seite“ in Job 16 (`chat-vorschau-ohne-studio.e2e.mjs`, `job.md`): Schalter aus in `settings.json`, Neustart mit dem Ersatz für Ollama, Chat mit `qwen3:1.7b`, „Weitere Aktionen › App-Vorschau“, Adresse eines HTTP-Servers der Journey; der Gast lädt die Seite (Titel über `host.browser.run`). Ohne Dateifreigabe: Auf diesem Rechner steht Nordlicht im Dialog „Neue Session“ als „Belegt“, auch für die vorhandene Journey `03-mit-einer-session-arbeiten/mit-ollama-arbeiten.e2e.mjs`, die lokal am selben Schritt rot ist (nicht aus diesem Ticket; in CI prüfen). Rot sehen nicht gemacht (die Vorschau hängt an keiner einzelnen Zeile des Studios).
- **Kriterium 3** (414dfe03b): Journey „Wartet ein Auftrag, fragt das Abschalten vorher; „Abbrechen“ lässt das Studio an“ in `studio-aus-und-an.e2e.mjs`: Prototyp von außen, Rückmeldung und Auftrag an die beschäftigte Session „Dateiliste überarbeiten“ über `window.minimap.studioNotes.create` und `studioHandoffs.send` (der Weg über Gast und Notiz gehört zu Job 17), dann die Rückfrage „1 Auftrag des Studios wird nicht zugestellt. Design-Studio abschalten?“, „Abbrechen“, „Design-Studio abschalten“. Rot gesehen: mit `running: () => 0` scheitert der Schritt „Rückfrage wie beim Beenden“. Das Ende des MCP-Servers „studio“ prüft der Unit-Test mit `switchMainPlugins` (`tests/unit/main/ipc/plugins/design-studio.test.ts`: nach dem Abschalten lauscht niemand an der Pipe; rot ohne `listener.dispose()` in `studio/tool.ts`), nicht das E2E: Eine Session mit dem Werkzeugsatz „studio“ startet nur das Studio selbst über `--mcp-config`, das die Ersatz-CLI nicht nachbildet. Seite, Ribbon und Tabs: Journey „Studio aus und wieder an“, `tests/unit/renderer/src/plugins/design-studio.node.test.ts`, `browser-tabs.studio-off.test.ts`.
- **Kriterium 4** (a2632ed79): `tests/unit/main/adapters/studio-tool/server-run.test.ts` mit echtem Adapter, echter Pipe und echtem Werkzeug: Nach `dispose` (Abschalten) bekommt ein laufender `runStudioServer` `gateway-gone`, ein neuer mit derselben Datei `gateway-unreachable`, `start` gibt keinen Grant, `wake` keinen neuen (`resultWay` → Datei); ohne Pipe `gateway-unreachable`, ohne Token `no-token`; beide Gründe in `STUDIO_REFUSALS`. Rot gesehen wie oben. Kein Anbieter des Studios in `capabilities.all('session-tools')` nach dem Abschalten: `tests/unit/main/ipc/plugins/design-studio.test.ts`.
- **Kriterium 5** (db65c9a2a): `tests/unit/renderer/src/composables/use-repeat-checks.node.test.ts`: ohne Anbieter `unavailable` ohne `studio-check.show`; mit Anbieter fremde Freigabe `denied`, passende Freigabe mit offenem Prüftab zeigt das Studio den Tab (`activate`); abgeschaltet ohne Neustart wieder `unavailable`. Dazu bestehend `visual-review.node.test.ts` und `catalog.test.ts`.
- **Kriterium 6** (Probe „Entfernen“) bleibt offen und gehört nicht zu diesem Teil: `src/main/studio/**` und die Verträge bleiben Kern, solange `routes/ideation.ts` das Studio liest; das löst 31 (Assistenten als eigene Kern-Erweiterung).
- **Kriterium 8** (Startzeit) bleibt offen: braucht echte App-Läufe mit `scripts/measure/measure-start.mjs` (5 Läufe vorher und nachher), auf diesem Rechner nicht gemessen.
- Lokal grün: Vitest `node` (`server-run.test.ts`, `design-studio.test.ts`), `renderer-node` (`use-repeat-checks.node.test.ts`); `tsc -p tsconfig.node.json` und `-p tests/e2e/tsconfig.e2e.json`; ESLint der neuen und geänderten Dateien; E2E `--files` für beide Journeys in Job 16 (nach `npm run build:e2e`). `vue-tsc` lief nicht (Rechner); die Typen von `use-repeat-checks.node.test.ts` prüft erst CI.
- 2026-12-21 (Koordination): Der Test aus Kriterium 4 liegt jetzt unter `tests/unit/main/studio/tool-server-run.test.ts`; unter `tests/unit/main/adapters/` verletzte sein Import von `src/main/studio` die Zone `test-adapters` (fallow).

2026-12-21 (Abhaken, PR #289): CI-Lauf 50871030690 (Commit `fa5c27469`, Versuch 2: Unit-Tests 3/3 nach Timeout in `native-office.test.ts` neu und grün; „CI grün“ grün). Neu angehakt: keins. Offen:
- Kriterium 6 (Probe „Entfernen“ für `design-studio`): Job „Probe Entfernen (design-studio)“ rot, auch im Versuch 2 (u. a. `src/shared/entry-menu-commands.ts(64,37)`: Eigenschaft `studio` fehlt im Katalog; `src/shared/extension-api/client.ts(217,54)` und `guards.ts(95,3)`: `go-studio` ist kein `RunnableCommandId`).
- Kriterium 8 (Startzeit ±5 % mit `scripts/measure/measure-start.mjs`, Studio lädt beim ersten Gebrauch): wartet auf die Messung von Hand, keine Werte im Ticket.
