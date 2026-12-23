---
stage: verify
---
# 30: Design-Studio vorbereiten: Gäste und Chat-Vorschau im Kern, Kanten lösen

**What to build:** Die Chat-Vorschau samt Gast-Motor zieht aus `src/main/browser/` in eine eigene Zone des Kerns, die Haupt-Dateien der Assistenten ziehen aus der Zone `studio`, und der Host bekommt die Behälter `pageAside` und `ribbonAreas.<bereich>.add`, die das Studio danach füllt. Für Nutzer ändert sich nichts; den Umzug des Studios in die Liste der Kern-Erweiterungen baut [36](36-design-studio-in-die-erweiterung-umziehen.md). Abgespalten aus dem Review der Erweiterungs-Architektur vom 18. Dezember 2026 (Befund 8), geteilt nach dem Review der Pläne vom 18. Dezember 2026.

**Type:** task

**Blocked by:** 19, 22, 26, 34

**Status:** claimed

Plan: [spec.md](../spec.md) (Q2, Q11, Q17, Q26, Nachtrag „Entscheidungen nach dem Review der Pläne“), [Architektur](../specs/architektur.md) §3, `docs/howto/neue-kern-erweiterung.md`, Bereich `.scratch/design-studio/`. Fortsetzung: [36](36-design-studio-in-die-erweiterung-umziehen.md), danach [31](31-studio-assistenten-als-kern-erweiterung.md).

## Entscheidungen

Vom Nutzer am 2026-12-18 abgenommen. Befunde am Code tragen Pfad und Zeile.

1. Befund am Code, was heute zum Studio gehört:
   - Routen in `src/main/ipc/routes/all.ts`: `routeBrowser` (Zeile 426), `routeStudio` (427-431), `routeStudioNotes` (432), `routeStudioHandoffs` (433-439), `routeStudioCheck` (440). Dazu die Felder `browser` und `studioTool` in `RouteDependencies` (Zeile 201-204).
   - Zusammenbau: `createAppStudio` in `src/main/app/compose.ts:143-144`, `src/main/app/studio-parts.ts`, `browser-sources.ts`, `studio-tool-parts.ts`.
   - fallow-Zonen `studio` und `browser` (`.fallowrc.main.jsonc:33, 69`).
   - Renderer: `components/studio/`, `components/browser/StudioView.vue`, Ribbon-Bereich `studio` (`src/renderer/src/frame/ribbon.ts:47`).
   Zusammen etwa 190 Dateien unter `src/` mit „studio“ oder „browser“ im Pfad.
2. Kopplung, die der Umzug lösen muss: Die Chat-Vorschau der nativen Sessions (`createChatPreview` aus `src/main/browser`, `src/main/app/native-lifecycle.ts:17, 29`) bekommt `guests` vom Studio (`compose.ts:144`). Die Vorschau gehört zu den Sessions (fester Kern, Q11). Sie bleibt im Kern, und das Studio nutzt sie, nicht umgekehrt. `createChatPreview` liegt aber in der Zone `browser`, die mit dem Studio umzieht.
   Wie kommt die Vorschau aus der Zone `browser`? **Entschieden (Nutzer, 2026-12-18):** (a) Sie zieht vorher aus `src/main/browser/` in eine eigene Zone des Kerns (etwa `chat-preview`), und die Gäste (`guests`) stellt der Kern; das Studio nutzt sie. Ein Ordner, der halb Kern und halb Erweiterung ist, hält die Probe „Entfernen“ nicht sauber; eine eigene Zone macht die Grenze prüfbar. Verworfen: (b) die Zone `browser` am selben Ort in Vorschau und Browser-Tabs teilen.
3. Gehören Interviews, Personas, Ideen und Recherche-Pool zum Studio? Sie liegen schon unter `src/main/studio/` (`interview-*.ts`, `persona-*.ts`, `ideation.ts`, `research-pool.ts`) und als Reiter in `components/studio/` (`StudioInterview.vue`, `StudioPersonas.vue`, `StudioIdeas.vue`, `StudioResearch.vue`). **Entschieden (Nutzer, 2026-12-18):** (b) eigene Kern-Erweiterung [31](31-studio-assistenten-als-kern-erweiterung.md) mit `uses: ['design-studio']`. Das Studio ist schon groß, und die Assistenten brauchen einen Agentenanbieter (`assistantProvider`). Verworfen: (a) Umzug in diesem Ticket; (c) eine Erweiterung ohne Studio, weil die Assistenten ohne Studio keinen Ort haben.
4. Ist das Studio standardmäßig an? Q11 nennt es weder als klar optional noch als festen Kern. **Entschieden (Nutzer, 2026-12-18):** an, abschaltbar. Ein anderer Standard ist eine Produktfrage. (Gebaut in 36.)
5. Wie bekommt das Studio Reiter von anderen Erweiterungen (31: Interviews, Personas, Ideen, Recherche)? Heute bindet `StudioPanel.vue` sie fest ein (`StudioPanel.vue:22-23, 126`). **Entschieden (Nutzer, 2026-12-18), nach dem Review der Pläne:** über eine Fähigkeit mit der Regel „viele“ im Namensraum der Erweiterung, `design-studio.tabs` (Renderer, `OFFERED_BY: 'any'`). Sie steht im Katalog des Kerns, und nur der Renderer-Teil des Studios liest sie. So können auch Nutzer-Erweiterungen Reiter beitragen (Q8); ein Dienst des Studios über `uses` erreichte Renderer-Teile von Nutzern nicht. Verworfen: ein allgemeiner Weg `containers`/`offers` im Host; ein allgemeiner Behälter des Kerns für Reiter in Seiten von Erweiterungen (zu früh für einen Fall); feste Reiter im Studio (ließe leere Reiter stehen). Gebaut in [36](36-design-studio-in-die-erweiterung-umziehen.md), Schnittstelle dort. **Entschieden (Nutzer, 2026-12-18):** Nur Kern-Erweiterungen erklären Fähigkeiten im eigenen Namensraum; Nutzer-Erweiterungen bieten sie an (Reiter beitragen), erklären aber keine eigenen; das Erklären durch Nutzer klärt [38](38-glieder-von-core-in-die-api-heben.md).
6. Die ID ist `design-studio`. Kanäle, Befehls-IDs und Einstellungsschlüssel bleiben (Regel „Namen“ im Howto, `docs/breaking-changes.md`).
7. Ein Ticket oder zwei? **Entschieden (Nutzer, 2026-12-18):** zwei. Dieses Ticket hat die Schritte 1 bis 3 des ursprünglichen Plans (Gäste und Chat-Vorschau im Kern, Assistenten aus der Zone `studio`, Behälter ohne Anbieter), ohne sichtbare Änderung. Die Schritte 4 bis 9 (Studio in die Liste, Reiter, Abschalten, Probe, Messung, Doku) baut [36](36-design-studio-in-die-erweiterung-umziehen.md). Verworfen: ein Ticket mit Phasen-Commits.
8. `routeBrowser`, der Vertrag `browser.*` und der Katalog `browser` bleiben Kern, weil die Chat-Vorschau sie nutzt.

## Abnahmekriterien

- [x] Die Chat-Vorschau liegt in einer eigenen Zone des Kerns, nicht mehr unter `src/main/browser/`, und die Gäste stellt der Kern (Entscheidung 2). Prüfweg: Grep nach `createChatPreview` unter `src/main/browser/` ohne Treffer; die neue Zone steht in `.fallowrc.main.jsonc`, und `npm run quality:change` ist ohne Befund.
- [x] Die Chat-Vorschau der nativen Sessions läuft ohne das Studio: Gäste ohne Registrierung des Studios öffnen Chat-Tabs und nehmen auf; Studio-Tabs öffnen nur nach `register(…)`, und `dispose` schließt nur sie. Prüfweg: Unit-Test für `native-lifecycle` mit Gästen ohne Registrierung; Unit-Test `tests/unit/main/chat-preview/preview-guests.test.ts`. (Die E2E-Journey mit abgeschaltetem Studio gehört zu 36.)
- [x] Die Haupt-Dateien der Assistenten liegen in `src/main/studio-assistants/` (eigene Zone `studio-assistants`), `STUDIO_FOLDER` in `src/shared/studio/folder.ts`, ihre Texte unter dem Katalogschlüssel `studioAssistants`. Die Zone `studio` enthält keine Datei der Assistenten mehr. Prüfweg: Grep nach `interview-|persona-|ideation|research-pool` unter `src/main/studio/` ohne Treffer; `npm run quality:change` ohne Befund.
- [x] `assembly` erlaubt `browser` nicht mehr, dafür `chat-preview` und `studio-assistants`. Prüfweg: Grep nach `"browser"` in der `allow`-Liste von `assembly` in `.fallowrc.main.jsonc` ohne Treffer.
- [x] Der Host hat die Behälter `pageAside` (rechte Seitenleiste zu einer eigenen Seite einer Erweiterung) und `ribbonAreas.<bereich>.add` (ein „+“ in der Kopfzeile eines Bereichs). Beide sind mit einer Probe-Erweiterung belegt; das Studio füllt sie erst in 36. Prüfweg: Komponenten-Tests `tests/unit/renderer/src/components/frame/plugin-area.test.ts` („+“ mit `add`) und `plugin-page-aside.test.ts` (neu, Seitenleiste mit Probe an und aus).
- [x] Für Nutzer ändert sich nichts. Prüfweg: `npm run test:e2e:kern` und `node tests/e2e/run.mjs --files=03,17` grün.

## Plan

Stand 2026-12-18, Planungs-Subagent, am Code geprüft; nach dem Review der Pläne auf die Schritte 1 bis 3 gekürzt (Entscheidung 7). Baut auf diesen Plänen auf:
- 19: Haupt-Teil mit Kontext `{ api, own, closes, used, core }` (`core` intern, begrenzt durch die Erlaubnisliste `ALLOWED` in `tests/lint/core-glieder.test.ts`), `mainPlugins` und `rendererPlugins` als Sätze nach `id`;
- 22: `scripts/quality/plugin-removal.json`, `npm run probe:remove`;
- 26: Fähigkeiten und `ticketHints` mit `TicketRef` (hier noch nicht genutzt, erst in 36);
- 34: `startSwitched`.

Was dieses Ticket **nicht** baut: das Studio in der Liste, die Fähigkeiten `visual-check`, `session-tools` (aus 32) und `design-studio.tabs`, Seitennamen als `string` und alles Abschalten. Das steht in [36](36-design-studio-in-die-erweiterung-umziehen.md). Solange gilt: Das Studio ist weiter fester Teil des Zusammenbaus (`createAppStudio` in `compose.ts`), nur auf den Gästen des Kerns.

### Befunde am Code, die den Plan tragen

- **Die Chat-Vorschau braucht fast den ganzen Ordner `src/main/browser/`, nicht nur `createChatPreview`.**
  - `chat-preview.ts:115` baut `previewGuests` (`preview-guests.ts:112`), und das baut `createBrowserStudio` (`studio.ts`) mit `check-run`, `captures`, `marking` und `sources`.
  - Ohne `shared` läuft `createChatPreview` schon heute mit eigenen Gästen nur für Chats (`chat-preview.ts:116`, ohne `registered`).
  - Studio-eigen sind nur drei Dinge: `registered` (Quellen der Prototypen, dauerhafte Aufnahmen), die gemerkten Tabs (`studio.ts:396-409`, `APP_FILES.browserTabs`) und die Tabs der Art `studio`.
  - Im Fenster nutzt `NativePreview.vue` `GuestSurface`, `GuestProblem`, `BrowserNavBar` und `BrowserModeBar`, die Stores `browser-tabs` und `browser-marking` sowie die Kanäle `browser.capture|reportBounds|freeze|hide|thaw` (`use-guest-*.ts`, `stores/native-preview.ts:35`). Der Bereich `browser.*` und `routeBrowser` bleiben darum Kern (Entscheidung 8).
  - Die Wächter `guardEveryPage`/`guardPreviewFrames` mit `browser.isGuest` (`compose.ts:400-402`) gehören zu den Gästen und bleiben Kern.
- **Die Assistenten hängen mitten im Studio.** Ihre Haupt-Dateien liegen in der Zone `studio`, und `routes/{interviews,ideation,personas,research-pool}.ts` importieren `../../studio`. Sie brauchen aus dem Studio nur `STUDIO_FOLDER` (`studio/read.ts`).
- **Rahmen ohne Behälter**, den 36 schließt und für den hier die Behälter entstehen:
  - `RightSidebarContent.vue:15-20, 140` (`StudioSidebarTabs`, `StudioSidebarCard`) → `pageAside`;
  - das „+“ in der Kopfzeile (`sidebar-heading-actions.ts:83`, `SidePanel.vue:113, 202`; das Howto sagt bisher: Kopfzeilen von Erweiterungen haben keine Aktionen) → `ribbonAreas.<bereich>.add`.
- **`stores/browser-tabs.ts:27, 160`** importiert den Store `interviews` und springt fest zur Seite `studio`.

### Schnitt

| Teil | Wohin | Zone |
|---|---|---|
| `src/main/browser/*` (Gast-Motor und Chat-Vorschau) | `src/main/chat-preview/` (Kern); `createBrowserStudio`/`BrowserStudio` → `createGuestTabs`/`GuestTabs` | neu `chat-preview` (erlaubt `page`, `terminal`), `browser` fällt weg |
| Bau der Gäste (`previewGuests`, `browserHost`) | `src/main/app/guest-parts.ts` (Kern) | `assembly` |
| `routeBrowser`, Vertrag `browser.*`, Katalog `browser` | bleiben Kern | – |
| Assistenten (`interview-*`, `persona-*`, `personas`, `ideation`, `idea-files`, `research-pool`) | `src/main/studio-assistants/` (Kern bis 31) | neu `studio-assistants` (erlaubt `providers`) |
| `STUDIO_FOLDER` | `src/shared/studio/folder.ts` | shared |
| Texte der Assistenten (`studio-interview.ts`, `studio-personas.ts`, `studio-insight.ts`, `studio.interview/ideas/pool`) | neuer Kern-Schlüssel `studioAssistants` (bis 31) | – |
| `src/main/studio/` ohne Assistenten, `studio-parts.ts`, `studio-tool-parts.ts`, Studio-Teil von `browser-sources.ts` | bleiben bis 36, bauen auf `createGuests` | `studio` |

### Dateien

Neu:
- `src/main/chat-preview/` (verschoben aus `src/main/browser/`, alle Dateien samt `index.ts`).
- `src/main/studio-assistants/` (verschoben, mit `index.ts`).
- `src/main/app/guest-parts.ts`.
- `src/shared/studio/folder.ts`.
- `src/renderer/src/components/frame/PluginPageAside.vue` (Hülle des Behälters `pageAside`, Name nach Inventur).
- Tests siehe unten.

Geändert:
- **Haupt:**
  - `src/main/ipc/routes/all.ts`: Das Feld `browser` in `RouteDependencies` wird `guests: GuestTabs`; `routeBrowser` bekommt `guests.tabs`. Die Studio-Routen bleiben bis 36.
  - `src/main/app/compose.ts`: `createGuests` aus `guest-parts.ts` vor `createAppStudio`; `createAppStudio` meldet seine Quellen über `guests.register(…)` an. Die Wächter fragen `guests.isGuest`.
  - `src/main/app/native-lifecycle.ts`: `nativePreview(…, guests)` mit den Gästen des Kerns.
  - `src/main/app/studio-parts.ts`, `browser-sources.ts`: Importe aus `chat-preview`; Registrierung statt Bau der Gäste.
  - `src/main/chat-preview/preview-guests.ts`: `register({ resolve, captureStore, stored }) → Disposable`.
  - `src/main/ipc/routes/{browser,native,interviews,ideation,personas,research-pool}.ts`: Importe.
- **Renderer:**
  - `plugins/define.ts`: `pageAside` (je Seite der Erweiterung eine Komponente mit `load`), `ribbonAreas.<bereich>.add: { title }` in den Daten (`shared/plugins/define.ts`).
  - `frame/plugin-slots.ts`, `stores/plugin-slots.ts`: `pageAside`.
  - `components/frame/RightSidebarContent.vue`: zeigt `pageAside` der laufenden Seite einer Erweiterung; die festen Studio-Zweige bleiben bis 36.
  - `components/frame/SidePanel.vue`, `frame/sidebar-heading-actions.ts`: „+“ für Bereiche von Erweiterungen mit `add` über `showAddMenu(opener)` und `addMenu` der Liste; die Zeile `studio` bleibt bis 36.
  - `stores/browser-tabs.ts`: ohne `useInterviewsStore` und ohne festen Sprung zur Seite `studio`; ein Haken `onStudioTab` meldet das Studio an (schließt offene Reiter, öffnet die Seite). Angemeldet wird er bis 36 vom Store des Studios.
- **Shared:** `shared/plugins/define.ts` (`ribbonAreas.<bereich>.add`), `i18n/{de,en}/index.ts` und die Katalogdateien der Assistenten (`studioAssistants`).
- **Konfiguration und Tests:**
  - `.fallowrc.main.jsonc`: Zonen `chat-preview` und `studio-assistants`, `browser` weg; `assembly` erlaubt beide neuen.
  - `tests/unit/main/app/compose-fakes.ts`, `tests/e2e/build/main.ts`: Gäste des Kerns.
  - Spiegel der verschobenen Tests: `tests/unit/main/browser/` → `chat-preview/`, die Assistenten aus `tests/unit/main/studio/` nach `studio-assistants/`.

Gelöscht:
- `src/main/browser/` (verschoben).

### Schritte

Jede Phase endet grün (Typprüfungen und gezielte Tests) und ist ein eigener Commit.

1. **Kern-Zone `chat-preview`** (Kriterien 1, 2, 4).
   - Ordner verschieben, Namen nach der Tabelle oben.
   - `createGuests` in `guest-parts.ts` baut die Gäste ohne `registered`. `nativePreview(…, guests)`, und `routeBrowser` bekommt `guests.tabs`.
   - `preview-guests.ts` bekommt `register(…)`. Ohne Registrierung öffnet ein Studio-Tab nicht (`blocked`), und `save` schreibt `APP_FILES.browserTabs` nicht; `dispose` schließt alle Tabs der Art `studio` und fällt auf `blocked` und `noStoredTabs()` zurück.
   - `createAppStudio` meldet sich mit `register(…)` an; das Verhalten der App bleibt gleich.
   - Zone `chat-preview` anlegen, `browser` streichen.
   - Fenster: `stores/browser-tabs.ts` mit `onStudioTab` statt Import des Stores `interviews`.
2. **Assistenten aus der Zone `studio`** (Kriterien 3, 4; Anschluss 31).
   - Dateien nach `src/main/studio-assistants/`, `STUDIO_FOLDER` nach shared, Zone `studio-assistants`.
   - Katalog unter `studioAssistants`.
   - Die Dateien der Assistenten im Fenster bleiben, wo sie sind; ihre Reiter wandern in 36 nach `builtInTabs` und in 31 in die Erweiterung.
3. **Behälter ohne Anbieter** (Kriterium 5).
   - `pageAside`: rechte Seitenleiste zu einer eigenen Seite einer Erweiterung, Komponente mit `load`, Hülle im Rahmen. Läuft die Seite nicht, zeigt der Rahmen seine Vorgabe.
   - `ribbonAreas.<bereich>.add: { title }`: Die Liste bietet `showAddMenu(opener)` und `addMenu`; `SidePanel` ruft das für Bereiche von Erweiterungen mit `add`.
   - Beides mit einer Probe-Erweiterung in den Tests belegt; die festen Studio-Zweige bleiben bis 36.
   - `npm run test:e2e:kern` und Jobs 03 und 17 laufen als Nachweis „keine sichtbare Änderung“ (Kriterium 6).

### Tests

| Datei | Projekt | Was |
|---|---|---|
| `tests/unit/main/chat-preview/*` (verschoben aus `browser/`) | node | unverändert grün |
| `tests/unit/main/chat-preview/preview-guests.test.ts` (neu) | node | Kriterium 2: Ohne `register` öffnet ein Studio-Tab nicht (`blocked`), Chat-Tabs öffnen, `save` schreibt nicht. `register` öffnet Studio-Tabs, `dispose` schließt nur sie. |
| `tests/unit/main/app/native-lifecycle.test.ts` | node | Kriterium 2: Vorschau mit Gästen ohne Registrierung öffnet und nimmt auf. |
| `tests/unit/main/studio-assistants/*` (verschoben aus `tests/unit/main/studio/`) | node | unverändert grün |
| `tests/unit/main/ipc/routes/coverage.test.ts`, `tests/unit/main/app/compose*.test.ts` | node | grün mit den Gästen des Kerns |
| `tests/unit/renderer/src/components/frame/plugin-area.test.ts` | dom | Kriterium 5: „+“ der Kopfzeile für einen Bereich einer Probe mit `add` |
| `tests/unit/renderer/src/components/frame/plugin-page-aside.test.ts` (neu) | dom | Kriterium 5: rechte Seitenleiste der Probe-Seite, nach `setEnabled(probe, false)` die Vorgabe des Rahmens, ohne Neustart |
| `tests/unit/renderer/src/stores/browser-tabs.node.test.ts` | renderer-node | `onStudioTab` statt fester Sprung; ohne Anmeldung kein Sprung |
| `tests/lint/zone-der-erweiterungen.test.ts`, `feste-texte.test.ts`, `richtungen.test.ts` | lint | neue Zonen, Texte nur im Katalog |

### Prüfbefehle für den Umsetzer

- Typprüfungen:
  - `npx tsc --noEmit --incremental --tsBuildInfoFile .tsbuildinfo/node.tsbuildinfo -p tsconfig.node.json`
  - `node --max-old-space-size=4096 node_modules/vue-tsc/bin/vue-tsc.js --noEmit --incremental --tsBuildInfoFile .tsbuildinfo/web.tsbuildinfo -p tsconfig.web.json`
  - `npx tsc --noEmit --incremental --tsBuildInfoFile .tsbuildinfo/e2e.tsbuildinfo -p tests/e2e/tsconfig.e2e.json`
- Tests:
  - `npx vitest run --project node tests/unit/main/chat-preview tests/unit/main/studio tests/unit/main/studio-assistants tests/unit/main/ipc tests/unit/main/app`
  - `npx vitest run --project renderer-node tests/unit/renderer/src/plugins tests/unit/renderer/src/stores tests/unit/renderer/src/frame`
  - `npx vitest run --project dom tests/unit/renderer/src/components/frame tests/unit/renderer/src/components/studio tests/unit/renderer/src/components/browser`
- Lint: `npx vitest run --project lint tests/lint/zone-der-erweiterungen.test.ts tests/lint/feste-texte.test.ts tests/lint/richtungen.test.ts`, `npx oxlint`, `npm run quality:change`.
- Greps der Kriterien:
  - `createChatPreview` unter `src/main/browser/` (Ordner fehlt);
  - `interview-|persona-|ideation|research-pool` unter `src/main/studio/` (leer);
  - `"browser"` in `allow` von `assembly` (leer).
- E2E: `npm run build:e2e`, dann `npm run test:e2e:kern` und `node tests/e2e/run.mjs --files=03,17`.
- `npm run live`: Chat-Vorschau, Studio mit Browser-Tabs, Kopfzeile und rechte Seitenleiste wie vorher.

### Doku

- `docs/breaking-changes.md`, §Erweiterungs-API, Skizze:
  > **Behälter `pageAside` und „+“ in der Kopfzeile** (erweiterungen/30, Stand <Datum>):
  > - Neu im Host: `pageAside` (rechte Seitenleiste zu einer eigenen Seite) und `ribbonAreas.<bereich>.add` (Kopfzeile mit „+“).
  > - Die Chat-Vorschau und die Gäste liegen im Kern (`src/main/chat-preview/`); Kanäle `browser.*` bleiben.
  > - Weg für bestehende Erweiterungen: keiner, es kommt nur hinzu.
- `docs/howto/neue-kern-erweiterung.md`: `pageAside` und „+“ in der Kopfzeile in die Liste der Behälter; der Satz „Kopfzeilen … haben keine Aktionen“ wird ersetzt.
- `docs/architecture.md`:
  - Zeile 125: `src/main/browser/sources.ts` wird `src/main/chat-preview/sources.ts`; die Gäste gehören zum Kern.
  - Zeilen 190-198 (Ideen, Recherche): die Pfade `studio/ideation.ts`, `idea-files.ts` und `research-pool.ts` zeigen nach `src/main/studio-assistants/`.
- `.scratch/erweiterungen/specs/architektur.md` §5: Behälter „rechte Seitenleiste einer Seite“ (`pageAside`) und „+“ in der Kopfzeile.
- `GLOSSARY.md`, **Studio**: Satz „Die Gastseiten der Chat-Vorschau gehören zum Kern.“

### Gemeinsame Dateien

- **Angefasst:**
  - `src/main/ipc/routes/all.ts` (`browser` → `guests`);
  - `src/main/app/compose.ts` (Gäste, Wächter);
  - `src/renderer/src/frame/plugin-slots.ts`, `renderer/src/plugins/define.ts` und `shared/plugins/define.ts` (`pageAside`, `add`).
- **Weiter geteilt:**
  - `shared/plugins/define.ts` und `renderer/src/plugins/define.ts` mit 19, 25, 26, 28, 29, 36;
  - `frame/*` mit 29 und 36;
  - `.fallowrc.main.jsonc` mit 27, 31, 36;
  - `compose-fakes.ts` mit 19, 32, 36;
  - Doku mit allen.

### Risiken

- **Umfang:** viele Umzüge (Ordner `browser`, Assistenten). Die Phasen müssen einzeln grün sein, sonst ist der Diff nicht prüfbar.
- **Chat-Vorschau im E2E:** Es gibt keine Journey dafür (nur `tests/e2e/real/browser-host.e2e.mjs`). Die Journey mit abgeschaltetem Studio kommt in 36; hier reichen Unit-Tests.
- **Behälter ohne Anbieter:** `pageAside` und `add` haben bis 36 nur die Probe als Nutzer. Meldet fallow sie als ungenutzt, gilt die Probe in den Tests als Nutzer; sonst kommt der Behälter mit 36.
- **Zeilen:** `preview-guests.ts` (264) wächst um `register`; `compose.ts` (498) bleibt etwa gleich.

### Offen (Nutzer): Entschieden am 2026-12-18

Die Fragen des Plans sind entschieden; die Antworten stehen bei den Entscheidungen oben oder in 36.

1. **Prüfspalte ohne Studio.** **Entschieden (Nutzer, 2026-12-18):** (a) als Fähigkeit, neutral benannt `visual-check` (Renderer, ein Anbieter, `OFFERED_BY: 'any'`). Gebaut in 36.
2. **Assistenten während 30.** **Entschieden (Nutzer, 2026-12-18):** (a) 30 schneidet die Haupt-Dateien und Texte heraus (Schritt 2); die Reiter (`builtInTabs`) und die Seiten- und Bereichsnamen als `string` kommen mit 36.
3. **Werkzeugsatz je Session.** **Entschieden (Nutzer, 2026-12-18):** (b) eine Fähigkeit `session-tools` (Haupt, Regel „viele“), gebaut in 32; das Studio meldet sich in 36 nur als Anbieter an. Keine Fähigkeit `studio-tool`. **Entschieden (Nutzer, 2026-12-18):** `session-tools` ist `OFFERED_BY: 'core'`, vorerst nur für Kern-Erweiterungen; die Öffnung für Nutzer ist eine spätere eigene Entscheidung (Q35/Q36).
4. **Wie trägt 31 Reiter bei?** **Entschieden (Nutzer, 2026-12-18):** über die Fähigkeit `design-studio.tabs` (Entscheidung 5); kein Weg `containers`/`offers`.
5. **Ein Ticket oder zwei?** **Entschieden (Nutzer, 2026-12-18):** (b) zwei, siehe Entscheidung 7.

### Abweichungen vom Ticket

- **Teilung:** Die Kriterien zu Liste, Abschalten, Grants, Probe, Reitern, Startzeit und Zone `studio` stehen in [36](36-design-studio-in-die-erweiterung-umziehen.md). Vom ursprünglichen Kriterium 3 („Chat-Vorschau ohne Studio“) steht hier der Unit-Teil, die E2E-Journey mit abgeschaltetem Studio in 36.
- **Kriterium 2 alt (jetzt 1):** Mit der Vorschau zieht der ganze Gast-Motor in die Zone `chat-preview`. Die Zone `browser` gibt es danach nicht mehr; das Studio liefert nur `register(…)`.
- **Neue Behälter, die das Ticket nicht nennt:** `pageAside` und `ribbonAreas.add`. Ohne sie bliebe in 36 eine Kante vom Rahmen zum Studio.

## Comments

2026-12-18: Review der Pläne eingearbeitet (Entscheidungen des Nutzers, siehe spec.md Nachtrag). Schritte 4–9 nach [36](36-design-studio-in-die-erweiterung-umziehen.md).

2026-12-21 (Umsetzung, Lauf PR #289): Alle drei Schritte in einem Commit.
- **Schritt 1:** `src/main/browser/` ist `src/main/chat-preview/` (Zone `chat-preview`, erlaubt `page` und `terminal`; Zone `browser` gestrichen, `assembly` und `git-plugin` erlauben `chat-preview`). `createBrowserStudio`/`BrowserStudio` heißen `createGuestTabs`/`GuestTabs`. Die Gäste baut der Kern (`src/main/app/guest-parts.ts`, `createGuests`) vor dem Studio; `browserHost` steht in `AppParts`, nicht mehr in `StudioAppParts`. `previewGuests` hat `register({ resolve, captureStore }) → Disposable`: Ohne Anmeldung öffnen nur Chat-Tabs, Studio-Tabs sind `blocked-origin`, `restore` gibt keine Tabs und `save` schreibt `APP_FILES.browserTabs` nicht; `dispose` der Anmeldung schließt nur die Tabs der Art `studio` (`closeStudioTabs`). `browserTabsOf` meldet das Studio an. Fenster: `stores/browser-tabs.ts` kennt den Store `interviews` nicht mehr; der Haken `onStudioTab` (Interview zu, Seite Studio) meldet der Store `studio` an.
- **Schritt 2:** Interviews, Personas, Ideen und Recherche-Pool liegen in `src/main/studio-assistants/` (Zone `studio-assistants`, erlaubt nur `providers`). `STUDIO_FOLDER` steht in `src/shared/studio/folder.ts`. Zwei Kanten waren zu lösen: Die Prüfung des Token-Blocks der Ideation liegt jetzt bei den Assistenten (`idea-design.ts`, Form `IdeaDesignSystem` in `src/shared/studio/idea-design.ts`), das Lesen des Designsystems bleibt im Studio (`ideaDesignSystem`); `chosenLinkFor` bekommt den Hash der Leitlinien als Funktion, die Route gibt `ideaGuidanceHash`. Texte unter `studioAssistants` (de/en `studio-assistants.ts`), alle Zugriffe umgestellt (auch die Clickdummys unter `.scratch/design-systems/prototype/`).
- **Schritt 3:** `ribbonAreas.<bereich>.add: { title }` (Daten) gibt ein „+“ in der Kopfzeile, das `showAddMenu(opener)` der Liste ruft und ihr `addMenu` liest; `pageAside: { <seite>: { component } | { load } }` (Renderer-Teil) steht in der rechten Seitenleiste statt der Vorgabe, solange die Seite gezeigt wird und die Erweiterung läuft. Beide belegt mit der Ribbon-Probe (`tests/support/ribbon-probe*.ts`): `plugin-area.test.ts` („+“ öffnet das Menü), `plugin-page-aside.test.ts` (neu, an, aus und wieder an ohne Neustart).
- **Abweichung:** Das Feld `browser` in `RouteDependencies` heißt weiter `browser` (der Plan nannte `guests`); umbenennen hätte alle Studio-Routen berührt, ohne die Grenze zu ändern. Das bleibt für 36.
- **Geprüft lokal:** `tsc` für Node und E2E grün; Renderer-`.ts` mit `tsc` und einem Shim für `.vue` ohne Befund (vue-tsc läuft hier nicht, zu wenig Speicher); Vitest für chat-preview, studio, studio-assistants, ipc, app, shared/i18n, shared/plugins, die Renderer-Stores, frame, studio- und browser-Komponenten, Clickdummy und SSR grün (zuletzt 807 Tests nach den letzten Änderungen); die betroffenen Lint-Tests (17 Dateien) grün; oxlint und ESLint der geänderten Dateien ohne Befund; `npm run quality:change -- --base 304f73c01` ohne Befund; Zyklen und Grenzen beider fallow-Dateien ohne Befund. `npm run quality:static` meldet nur Befunde, die schon vorher da waren (`ticketChange`, `ReturnSources`, doppelte Exporte `SettingValue`/`TicketChange`, `vue-eslint-parser`).
- **Nur die CI zeigt:** vue-tsc über die `.vue`-Dateien (Umbenennung der Katalogschlüssel in den Vorlagen, `SidePanel.vue`, `SidebarHeading.vue`, `RightSidebarContent.vue`) und Kriterium 6 (`npm run test:e2e:kern`, Jobs 03 und 17), das hier nicht lief. Darum bleibt das Ticket in der Spalte, bis der Lauf grün ist.

2026-12-21 (Abhaken, PR #289): Kriterium 6 angehakt: CI-Lauf 50871030690 (Commit `fa5c27469`, Versuch 2: Unit-Tests 3/3 nach Timeout in `native-office.test.ts` neu und grün; „CI grün“ grün), „E2E (Linux) / Electron (1/3–3/3)“ liefen die ganze Suite (Schritt „betroffene Specs“ übersprungen), darin `03-mit-einer-session-arbeiten` und `17-produkte-im-studio-entwickeln`, alle bestanden (54, 73, 73). Alle Kriterien angehakt, `stage: verify`.
