---
stage: backlog
---
# 31: Assistenten des Studios als Kern-Erweiterung

**What to build:** Interviews, Personas, Ideen und Recherche-Pool werden eine abschaltbare Kern-Erweiterung, die das Design-Studio nutzt (`uses: ['design-studio']`). Ihre Routen kommen aus der Liste statt aus `routeAll`. Abgespalten aus dem Review der Erweiterungs-Architektur vom 18. Dezember 2026 (Befund 8).

**Type:** task

**Blocked by:** 22, 30, 36

**Status:** ready-for-agent

Plan: [spec.md](../spec.md) (Q2, Q11, Q17, Q22, Nachtrag „Entscheidungen nach dem Review der Pläne“, Punkt 5 und 9), [Architektur](../specs/architektur.md) §3, [30](30-design-studio-als-kern-erweiterung.md) (Entscheidung 3), [36](36-design-studio-in-die-erweiterung-umziehen.md) (Entscheidung 5, Schnittstelle `design-studio.tabs`), `docs/howto/neue-kern-erweiterung.md`.

## Entscheidungen

Vom Nutzer am 2026-12-18 abgenommen. Befunde am Code tragen Pfad und Zeile.

1. Befund am Code: Die Assistenten sind kein eigener Bereich neben dem Studio, sondern Teil davon.
   - Haupt: `src/main/studio/interview-store.ts`, `interview-turn.ts`, `persona-*.ts`, `personas.ts`, `ideation.ts`, `research-pool.ts`.
   - Renderer: Reiter in `src/renderer/src/components/studio/` (`StudioInterview.vue`, `StudioPersonas.vue`, `StudioIdeas.vue`, `StudioResearch.vue`), Stores `interviews.ts`, `personas.ts`, `studio-ideas.ts`, `research-pool.ts`.
   - Routen in `src/main/ipc/routes/all.ts:360-363`: `routeInterviews`, `routeIdeation`, `routePersonas`, `routeResearchPool`. Die beiden ersten teilen `assistants` (Zeile 273: `assistantProvider`, Registry, Dateien, Dialog, Bereich, `lease`) mit `routeWorkflowAssistant` (Zeile 359).
   Darum wartet dieses Ticket, abweichend vom Schnitt des Reviews, auf 30 und 36; 19, 22, 26, 32 und 37 kommen über sie mit. Die Reiter trägt es über die Fähigkeit `design-studio.tabs` aus [36](36-design-studio-in-die-erweiterung-umziehen.md) (Entscheidung 5) bei.
2. Nimmt das Ticket den Workflow-Assistenten (`routeWorkflowAssistant`) mit? **Entschieden (Nutzer, 2026-12-18):** nein: Er bleibt im Kern und gehört ausdrücklich nicht zum Umfang dieses Tickets. Er lebt im Editor der Workflows (`src/renderer/src/components/workflows/assistant/WorkflowAssistant.vue`, Store `workflow-assistant.ts`), nicht im Studio; mit dem Studio abgeschaltet hätte er sonst keinen Grund zu fehlen. Der gemeinsame Teil `assistants` wird ein Dienst des Kerns, den beide nutzen. Ob er später eine eigene Kern-Erweiterung neben dem Workflow-Editor wird (c), ist offen und hat kein Ticket. Verworfen: (a) als Teil dieser Erweiterung.
3. Wie viele Erweiterungen sind es? **Entschieden (Nutzer, 2026-12-18):** (a) eine: „Assistenten des Studios“ (`studio-assistants`). Personas lesen Belege aus Interviews und Recherche (`PersonaSources.vue`, `persona-evidence.ts`); vier Erweiterungen hätten Abhängigkeiten im Kreis oder fast im Kreis. Verworfen: (b) je Reiter eine.
4. Kanäle, Befehls-IDs und Einstellungsschlüssel bleiben (Regel „Namen“ im Howto).
5. Knöpfe „Interview“ in Titelzeile und Kopf des Feature Backlogs (Kern; sie importieren den Store `interviews` und rufen nur `interviews.open()`, ohne Bezug zu einem Ticket oder Feature). **Entschieden (Nutzer, 2026-12-18):** keine neuen Behälter `titleBarItems`/`backlogActions`; der Einstieg läuft über `ticketHints` oder `pageAside`. **Entschieden (Nutzer, 2026-12-18):** Die Knöpfe in Titelzeile und Kopf des Feature Backlogs entfallen; der Einstieg ist nur der Reiter „Interview“ im Studio. Begründung aus dem Einarbeiten: Die Knöpfe hängen an keinem Ticket, also passt `ticketHints` nicht, und `pageAside` ist die rechte Seitenleiste einer eigenen Seite einer Erweiterung, nicht Titelzeile oder Kopf des Backlogs. Der Einstieg steht darum im Studio, als Eintrag (`entry`) des Reiters „Interview“ über `design-studio.tabs`. Das ist eine kleine Änderung für Nutzer (zwei Abkürzungen weniger) und steht in `docs/breaking-changes.md`. Die `expect(`-Zeile `FeatureList.test.ts:148` fällt mit dem Knopf und ist die zeilengenaue Ausnahme der Testregel (Nachtrag der Spec, Punkt 9). Verworfen: zwei Behälter des Kerns `titleBarItems` und `backlogActions`; eine Renderer-Fähigkeit `interview-start`.
6. Glieder von `core`: Der Haupt-Teil nutzt nur die Glieder von `core`, die in der Erlaubnisliste `ALLOWED` (`tests/lint/core-glieder.test.ts`, aus 19) für `studio-assistants` stehen, jedes mit Grund (erwartet: `assistants`, `appData`, `files`, `registry`). Neue Glieder nur mit Eintrag und Begründung; das Heben in die API folgt in [38](38-glieder-von-core-in-die-api-heben.md).

## Abnahmekriterien

- [x] `studio-assistants` steht in den drei Listen mit `uses: ['design-studio']`; `routeAll` ruft `routeInterviews`, `routeIdeation`, `routePersonas` und `routeResearchPool` nicht mehr. Prüfweg: Grep in `src/main/ipc/routes/all.ts` ohne Treffer.
- [x] Ist das Studio aus, steht `studio-assistants` als „braucht Design-Studio“; ihre Reiter fehlen, ohne Neustart. Die Reiter kommen über `design-studio.tabs` (`capabilities: ['design-studio.tabs']` in den Daten). Prüfweg: Unit-Test mit `switchedOrder`; Komponenten-Test des Studio-Panels ohne die Reiter.
- [x] Der Workflow-Assistent bleibt im Kern (Entscheidung 2): `routeAll` ruft weiter `routeWorkflowAssistant`, und `assistants` ist ein Dienst des Kerns, den der Workflow-Assistent und `studio-assistants` nutzen. Mit abgeschalteten Assistenten oder abgeschaltetem Studio läuft er wie vorher. Prüfweg: Grep nach `routeWorkflowAssistant` in `src/main/ipc/routes/all.ts` mit Treffer; die bestehenden Tests des Workflow-Assistenten grün, ohne entfernte oder geänderte `expect(`-Zeile (`git diff <base> -U0 --diff-filter=MD -- tests/unit/main/ipc/routes | grep -E '^-[^-].*\bexpect\('` ohne Treffer).
- [x] Laufende Züge eines Interviews fragen vor dem Abschalten (`runningWorkOf`) und enden danach. Prüfweg: Unit-Test.
- [ ] Die Probe „Entfernen“ ([22](22-probe-entfernen-automatisiert.md)) ist für `studio-assistants` grün und lässt Studio und Workflow-Assistent übersetzbar; `npm run probe:remove -- design-studio` bleibt grün (mit `studio-assistants` über die transitive Entfernung aus 22). Prüfweg: Befehle `npm run probe:remove -- studio-assistants` und `-- design-studio`; CI-Job.
- [x] Titelzeile und Kopf des Feature Backlogs importieren nichts aus den Assistenten (Entscheidung 5). Prüfweg: Grep nach `stores/interviews` und `studio-assistants` in `components/frame/TitleBar.vue` und `components/workflow/FeatureBacklogHeader.vue` ohne Treffer.
- [ ] Die Knöpfe „Interview“ in Titelzeile und Kopf des Feature Backlogs entfallen; ein Interview beginnt nur über den Reiter „Interview“ im Studio (Entscheidung 5). `docs/breaking-changes.md` nennt den Wegfall. In bestehenden Testdateien wird keine `expect(`-Zeile entfernt oder geändert, außer der zeilengenauen Ausnahme `tests/unit/renderer/src/components/workflow/FeatureList.test.ts:148` (`data-ideate-backlog`). Prüfweg: Komponenten-Tests ohne Knopf „Interview“; Grep nach „Interview“ in `docs/breaking-changes.md`; `git diff <base> -U0 --diff-filter=MD -- tests | grep -E '^-[^-].*\bexpect\('` trifft nur diese Zeile.
- [x] Der Haupt-Teil nutzt nur Glieder von `core`, die `ALLOWED` für `studio-assistants` mit Grund nennt (Entscheidung 6). Prüfweg: `npx vitest run --project lint tests/lint/core-glieder.test.ts` grün.
- [x] `docs/howto/neue-kern-erweiterung.md` nennt die Erweiterung als Beispiel für `uses` auf eine andere Kern-Erweiterung. Prüfweg: Grep nach `studio-assistants` im Howto.

## Plan

Stand 2026-12-18, Planungs-Subagent, am Code geprüft (Stand vor 30); nach dem Review der Pläne auf 30/36 und die Entscheidungen des Nutzers angepasst. Geschrieben gegen den Baum **nach 36**; Zeilennummern des Tickets gelten vor 30, darum stehen hier Namen. Baut auf:
- 19: Haupt-Teil mit Kontext `{ api, own, closes, used, core }`, `core` = bisherige `parts`, begrenzt durch `ALLOWED` in `tests/lint/core-glieder.test.ts`; Start beim ersten Gebrauch (`core-activation.ts`); Beiträge vor dem Start neutral (`running` 0); `mainPlugins`/`rendererPlugins` als Sätze nach `id`.
- 22: `scripts/quality/plugin-removal.json` (`files`, `except`), `npm run probe:remove -- <id>`, Lint `plugin-removal-list.test.ts` (keine Datei in zwei IDs) und die transitive Entfernung über `uses` (mit einer Erweiterung fallen alle, die sie über `uses` nutzen; Ausgabe „mit: …“). Dieses Ticket ändert das Skript nicht, nur `plugin-removal.json`.
- 26: Fähigkeiten, Renderer-Teile bieten sie mit `capabilities` an.
- 30: Haupt-Dateien der Assistenten liegen in `src/main/studio-assistants/` (Zone `studio-assistants`, von `assembly` erlaubt), `STUDIO_FOLDER` in `src/shared/studio/folder.ts`, Texte unter dem Kern-Schlüssel `studioAssistants`.
- 36:
  - Die vier Reiter stehen als `builtInTabs` im Renderer-Teil von `design-studio`, in der Form von `design-studio.tabs` (`tabs()` mit `id`, `entry`, `panel`, `stage`; `open(id)`, `close(id)`).
  - `navigatePluginPage(name)` und `sidebar.setArea(string)` prüfen zur Laufzeit.
  - Die Knöpfe „Interview“ in Titelzeile und Backlog hängen an `pluginPageRuns('studio')`.
  - Prüfspalte über `visual-check`, Werkzeugsatz über `session-tools` (32).
- 37: Schalter `pluginSwitches` mit Vorgabe; Tests schreiben `pluginSwitches`, nicht `disabledPlugins`.

### Befunde am Code, die den Plan tragen

- **Haupt.**
  - Die vier Routen (`routes/{interviews,ideation,personas,research-pool}.ts`) brauchen aus dem Kern nur `assistants` (`provider`, `registry`, `files`, `dialog`, `scopeOf`, `lease`), `appData`, `files` und `registry`.
  - `assistants` entsteht in `routeAll` erst *nach* `switchMainPlugins`. Ein Haupt-Teil bekommt es heute also nicht.
  - Vom Studio brauchen sie nichts: `uses` im Haupt-Teil bleibt leer, `uses: ['design-studio']` steht nur in den Daten (36, Befund „`uses` im Haupt-Teil zwingt keinen Import“).
- **Laufende Arbeit.**
  - Interviews: `jobs()` in `routes/interviews.ts` ist je Fenster (`WindowPart`); `running` zählt dort, `dispose` bricht ab.
  - Ideen: `createGrants()` in `routes/ideation.ts` mit `running: Set<Task>` je Freigabe, ebenfalls je Fenster.
  - Einen Zähler über alle Fenster gibt es nicht.
- **Fenster, Richtung Assistenten → Studio** (erlaubt, weil `uses`): `stores/studio-ideas.ts` importiert `useStudioStore` (`openFile`) des Studios und `useBrowserTabsStore` (Kern). `InterviewActorPicker.vue` und `InterviewDraft.vue` importieren `components/studio/studio-dialog.css` des Studios.
- **Fenster, Richtung Kern/Studio → Assistenten** (bricht die Probe für `studio-assistants`):
  - `StudioPanel.vue` und `StudioView.vue` lesen nach 36 nur noch `design-studio.tabs` und `builtInTabs`. Prüfen: `interviews.visible` in `StudioView.vue` (Bühne, Vergleich, Taste `studio-escape`, leerer Zustand) und der Knopf „Ideen“ der leeren Bühne. Deckt `design-studio.tabs` sie nicht ab, ist das ein Befund an 36 (Risiken), kein Umbau hier.
  - `TitleBar.vue` und `FeatureBacklogHeader.vue` importieren auch nach 36 den Store `interviews` und lesen `t.studioAssistants…`. Beide Knöpfe rufen nur `interviews.open()` (`TitleBar.vue:188`, `FeatureBacklogHeader.vue:61`), ohne Ticket oder Feature; sie entfallen (Entscheidung 5).
  - `stores/browser-tabs.ts` löst 30 (`onStudioTab`).
- **Keine Beispieldaten** der vier Bereiche in `tests/unit/fake-api.ts` oder `tests/web/`; Fake nur `tests/fakes/studio-idea.ts`.
- **Kein Leser außerhalb** der Assistenten für die Verträge `interviews`, `ideation`, `personas`, `research-pool` (Grep). `AppData` (Port) bleibt Kern.

### Probe „Entfernen“ für `design-studio` ab 31

Ohne die transitive Entfernung bräche `npm run probe:remove -- design-studio`, weil `stores/studio-ideas.ts` den Store `studio` importiert. Über die Fähigkeit `design-studio.tabs` gibt es keinen Typ-Import mehr, sie steht im Katalog des Kerns. Die transitive Entfernung über `uses` baut [22](22-probe-entfernen-automatisiert.md): `npm run probe:remove -- design-studio` entfernt `studio-assistants` mit und meldet `design-studio (mit: studio-assistants)`. Das entspricht der Laufzeit: Ohne Studio steht `studio-assistants` als „braucht Design-Studio“ und startet nicht. Die Probe für `studio-assistants` allein bleibt der Beweis, dass Studio und Workflow-Assistent ohne sie übersetzen (Kriterium 5).

### Schnitt

| Teil | Wohin |
|---|---|
| `routes/{interviews,ideation,personas,research-pool}.ts` | `src/main/ipc/plugins/studio-assistants/` (wie Canvas: Routen im Teil) |
| `assistants` (Typ und Bau) | Kern: `src/main/ipc/routes/assistants.ts` (`interface Assistants`, `assistantsOf(parts)`); `routeAll` baut es **vor** `switchMainPlugins` und gibt es in `pluginParts` |
| `src/main/studio-assistants/**` (aus 30) | bleibt; Zone `studio-assistants` erlaubt nur noch der Haupt-Teil |
| Verträge `interviews`, `ideation`, `personas`, `researchPool` | aus `contract/index.ts` in `contract` der Daten; Dateien bleiben unter `src/shared/contract/` |
| Katalog `studioAssistants` | aus `i18n/{de,en}/index.ts` in `messages` der Daten |
| Komponenten der Assistenten (`Interview*`, `Persona*`, `Research*`, `StudioIdea*`, `Studio{Interview,Personas,Ideas,Research}`, `FeedbackTransfer`, `studio-ideas.css`, `studio-interview.css`) | `components/studio-assistants/` |
| Stores `interviews`, `personas`, `research-pool`, `studio-ideas`; `renderer/src/studio/interview.ts` | `stores/studio-assistants/`, `renderer/src/studio-assistants/interview.ts` |
| `studio-dialog.css` (von beiden genutzt) | in den Kern (`src/renderer/src/styles/`), keine Kopie (fallow meldet Duplikate) |
| `builtInTabs` (36) | wörtlich in die Umsetzung von `design-studio.tabs` im Renderer-Teil von `studio-assistants` |
| Knöpfe „Interview“ in `TitleBar.vue` und `FeatureBacklogHeader.vue` | entfallen; der Einstieg ist der `entry` des Reiters „Interview“ im Studio (Entscheidung 5) |

Die Umzüge in eigene Ordner halten die Muster in `plugin-removal.json` schlicht. Sonst träfe `components/studio/**` bzw. `stores/studio*` von `design-studio` die Dateien der Assistenten (zwei IDs).

### Dateien

Neu:
- `src/shared/plugins/studio-assistants/index.ts`: Daten mit `id: 'studio-assistants'`, `title` (eigener Katalog), `uses: ['design-studio']`, `capabilities: ['design-studio.tabs']`, `contract` (vier Bereiche), `messages`, `settings: {}`, `menuCommands: {}`, `pages: {}`.
- `src/main/ipc/plugins/studio-assistants/index.ts`, `interviews.ts`, `ideation.ts`, `personas.ts`, `research-pool.ts`, `turns.ts` (Zähler laufender Züge über alle Fenster).
- `src/main/ipc/routes/assistants.ts`.
- `src/renderer/src/plugins/studio-assistants/index.ts`, `tabs.ts` (Umsetzung von `design-studio.tabs` aus `builtInTabs`).
- Katalog: `studioAssistants.closing(count)` und `studioAssistants.title` in `src/shared/i18n/{de,en}/` (Dateien aus 30).
- Tests siehe unten.

Geändert:
- **Listen:** `src/shared/plugins/index.ts`, `src/main/ipc/plugins/index.ts`, `src/renderer/src/plugins/index.ts`, je ein Eintrag nach `design-studio`.
- **Haupt:**
  - `src/main/ipc/routes/all.ts`: vier Importe und Aufrufe weg; `assistants` vor `switchMainPlugins`, in `pluginParts`.
  - `routes/workflow-assistant.ts`: `Parts` = `Assistants`.
- **Shared:** `src/shared/contract/index.ts` (vier Bereiche weg), `src/shared/i18n/{de,en}/index.ts` (`studioAssistants` weg).
- **Renderer:**
  - `plugins/design-studio/tabs.ts`: `builtInTabs` leer oder weg.
  - `components/frame/TitleBar.vue`, `components/workflow/FeatureBacklogHeader.vue`: Knopf „Interview“ und Import des Stores `interviews` weg (Entscheidung 5).
  - Importpfade der verschobenen Dateien.
- **Probe, Zonen, Erlaubnisliste:**
  - `scripts/quality/plugin-removal.json`: Eintrag `studio-assistants`; Muster von `design-studio` ohne die Assistenten.
  - `.fallowrc.main.jsonc`: neue Zone `studio-assistants-plugin` (`src/main/ipc/plugins/studio-assistants/**`) vor `assembly`; `allow` aus den echten Importen (erwartet `studio-assistants`, `providers`, `terminal`, `page`, `host`, `plugin-host` aus 36). `assembly` erlaubt sie statt `studio-assistants`.
  - `tests/lint/core-glieder.test.ts`: Einträge in `ALLOWED` für `studio-assistants` (Entscheidung 6).
- **Tests:** verschobene Tests mirroren (siehe unten); `tests/fakes/studio-idea.ts` bleibt, steht in `files`.

Gelöscht: `src/main/ipc/routes/{interviews,ideation,personas,research-pool}.ts` (verschoben).

### Schritte

Jede Phase endet grün (drei Typprüfungen, gezielte Tests) und ist ein eigener Commit.

1. **Kern-Dienst `assistants`** (Kriterium 3).
   - `routes/assistants.ts` mit `Assistants` und `assistantsOf`.
   - `routeAll` baut es vor `switchMainPlugins`, gibt es in `pluginParts` (`core.assistants` nach 19) und an `routeWorkflowAssistant`.
   - Die Tests des Workflow-Assistenten bleiben unverändert.
2. **Umzug in eigene Ordner** (Vorarbeit Kriterium 5): Komponenten, Stores, `studio/interview.ts`, `studio-dialog.css` in den Kern. Nur Pfade, kein Verhalten.
3. **Daten und Haupt-Teil** (Kriterien 1, 4, 7).
   - Daten wie oben; `contract/index.ts` und Katalog-Index ohne die Assistenten.
   - Haupt-Teil:
     - `routes(router, context, own)` meldet die vier Bereiche mit `core.assistants`, `core.appData`, `core.files`, `core.registry` an; jedes Glied mit Grund in `ALLOWED`.
     - `provides` baut `turns`: Jeder Interview-Zug und jede laufende Teilaufgabe der Ideen trägt sich ein und aus. `own` bricht beim Abschalten alle ab.
     - `contributes.running = () => turns.count()`, `closing(count) = messages().studioAssistants.closing(count)`.
   - Vor dem ersten Gebrauch `running` 0 (19).
   - `all.ts` ohne die vier Routen.
4. **Renderer-Teil und Reiter** (Kriterium 2).
   - `capabilities: { 'design-studio.tabs': studioAssistantTabs }` mit den Einträgen aus `builtInTabs`, wörtlich. Das Studio liest `capabilities.all('design-studio.tabs')`.
   - Geht `studio-assistants` aus, schließt das Studio offene Reiter mit `close(id)` (36).
5. **Titelzeile und Backlog** (Kriterium 6; Entscheidung 5): Knöpfe „Interview“ und Imports des Stores `interviews` in `TitleBar.vue` und `FeatureBacklogHeader.vue` entfernen; der Einstieg ist der `entry` des Reiters „Interview“ im Studio. Die Journey `tests/e2e/jobs/17-produkte-im-studio-entwickeln/interview-fuehren.e2e.mjs` klickt heute den Knopf der Titelleiste (`titleBarButton`, Zeile 13 und 43); sie öffnet stattdessen das Studio und klickt den gleichnamigen Knopf der Seitenleiste, den sie in Zeile 45 schon prüft. Nur Klickschritte ändern sich, keine `expect(`-Zeile.
6. **Probe** (Kriterium 5).
   - `plugin-removal.json`: Eintrag `studio-assistants`:
     - `files`: die drei Ordner, `src/main/studio-assistants/**`, die vier Verträge, Katalogdateien `studioAssistants`, `components/studio-assistants/**`, `stores/studio-assistants/**`, `renderer/src/studio-assistants/**`, `tests/fakes/studio-idea.ts`, eigene Tests.
     - Muster von `design-studio` nachziehen.
   - `npm run probe:remove -- studio-assistants` und `-- design-studio` von Hand, bis grün.
7. **Zonen**: `.fallowrc.main.jsonc` wie oben; `npm run quality:change`.
8. **Doku**, siehe unten (Kriterium 8).

### Tests


| Datei | Projekt | Was |
|---|---|---|
| `tests/unit/shared/plugins/studio-assistants.test.ts` (neu) | node | Kriterien 1, 2: in `corePlugins` nach `design-studio`, `uses` = `['design-studio']`, `capabilities` = `['design-studio.tabs']`; alte Kanäle (`interviews.*`, `ideation.*`, `personas.*`, `research-pool.*`); `switchedOrder(corePlugins, …)` mit `pluginSwitches: { 'design-studio': 'off' }` → `studio-assistants` mit `needs: ['design-studio']`; nach frischem Lesen der Einstellungen an |
| `tests/unit/main/ipc/plugins/studio-assistants/{interviews,ideation,personas,research-pool}.test.ts` | node | verschoben aus `tests/unit/main/ipc/routes/`, Erwartungen gleich |
| `tests/unit/main/ipc/plugins/studio-assistants.test.ts` (neu) | node | Kriterium 4 mit `startSwitched`: Vor dem ersten Gebrauch `running` 0; ein laufender Interview-Zug (Fake-Provider mit offenem Promise) → `runningWorkOf('studio-assistants')` gibt den Text `closing(1)`; Abschalten → das Signal des Zugs ist abgebrochen, die Antwort `cancelled`, `running` 0. Dasselbe für eine laufende Teilaufgabe der Ideen. |
| `tests/unit/main/ipc/routes/workflow-assistant.test.ts` | node | unverändert grün (Kriterium 3) |
| `tests/unit/main/ipc/routes/all-routes.ts` und die Tests darauf, `coverage.test.ts`, `tests/unit/main/app/compose*.test.ts` | node | grün; dazu ein Fall: mit `pluginSwitches: { 'design-studio': 'off' }` bzw. `{ 'studio-assistants': 'off' }` antwortet `workflowAssistant.ask` wie vorher (Kriterium 3) |
| `tests/unit/renderer/src/plugins/studio-assistants.node.test.ts` (neu) | renderer-node | `design-studio.tabs`: `tabs()` mit eindeutigen `id`; Komponenten mit `load` (nicht im Einstiegs-Chunk) |
| `tests/unit/renderer/src/components/studio/StudioPanel.test.ts` | dom | Kriterium 2: mit `studio-assistants` an die Einträge Interview, Ideen, Recherche; nach `setEnabled('studio-assistants', false)` ohne sie, ohne Neustart; ein offener Reiter schließt |
| `tests/unit/renderer/src/components/studio-assistants/*.test.ts` | dom | verschoben aus `components/studio/` (`StudioInterview`, `StudioIdeas`, `StudioPersonas`, `StudioResearch`), mit `mountWithApp` und gefülltem Store `capabilities` |
| `tests/unit/renderer/src/components/frame/TitleBar*.test.ts`, `components/workflow/FeatureBacklogHeader*.test.ts` | dom | neuer Fall: kein Knopf „Interview“ (Kriterium 6) |
| `tests/unit/renderer/src/components/workflow/FeatureList.test.ts` | dom | Zeile 148 (`expect(wrapper.get('[data-ideate-backlog]')…)`) fällt mit dem Knopf, als zeilengenaue Ausnahme der Testregel (entschieden 2026-12-18); Zeile 149 verliert den Selektor `:not([data-ideate-backlog])` nicht, er trifft dann nichts. Sonst keine Änderung. |
| `tests/lint/plugin-removal-list.test.ts` | lint | grün mit beiden Einträgen; keine Datei in zwei IDs |
| `tests/lint/zone-der-erweiterungen.test.ts`, `feste-texte.test.ts`, `richtungen.test.ts`, `core-glieder.test.ts` | lint | neue Zone, Texte nur im Katalog, Einträge in `ALLOWED` |

Keine neue E2E-Journey; kein Kriterium verlangt sie. Job 17 (`17-produkte-im-studio-entwickeln`) läuft als Nachweis, dass Interviews, Ideen, Recherche und Personas wie vorher gehen.

### Prüfbefehle für den Umsetzer

- Typprüfungen (wie 36):
  - `npx tsc --noEmit --incremental --tsBuildInfoFile .tsbuildinfo/node.tsbuildinfo -p tsconfig.node.json`
  - `node --max-old-space-size=4096 node_modules/vue-tsc/bin/vue-tsc.js --noEmit --incremental --tsBuildInfoFile .tsbuildinfo/web.tsbuildinfo -p tsconfig.web.json`
  - `npx tsc --noEmit --incremental --tsBuildInfoFile .tsbuildinfo/e2e.tsbuildinfo -p tests/e2e/tsconfig.e2e.json`
- Tests:
  - `npx vitest run --project node tests/unit/main/ipc tests/unit/main/app tests/unit/main/studio-assistants tests/unit/shared/plugins tests/unit/shared/capabilities`
  - `npx vitest run --project renderer-node tests/unit/renderer/src/plugins tests/unit/renderer/src/stores`
  - `npx vitest run --project dom tests/unit/renderer/src/components/studio tests/unit/renderer/src/components/studio-assistants tests/unit/renderer/src/components/frame tests/unit/renderer/src/components/workflow`
- Lint: `npx vitest run --project lint tests/lint/zone-der-erweiterungen.test.ts tests/lint/plugin-removal-list.test.ts tests/lint/feste-texte.test.ts tests/lint/richtungen.test.ts tests/lint/core-glieder.test.ts`, `npx oxlint`, `npm run quality:change`.
- Greps der Kriterien:
  - `routeInterviews|routeIdeation|routePersonas|routeResearchPool` in `src/main/ipc/routes/all.ts` (leer);
  - `routeWorkflowAssistant` dort (Treffer);
  - `stores/interviews|studio-assistants` in `TitleBar.vue` und `FeatureBacklogHeader.vue` (leer);
  - `studio-assistants` in `docs/howto/neue-kern-erweiterung.md` (Treffer).
- `npm run probe:remove -- studio-assistants`, dann `-- design-studio`, nacheinander, allein auf dem Rechner (Ausgabe in den Kommentar).
- E2E: `npm run build:e2e`, dann `node tests/e2e/run.mjs --files=17`.
- `npm run live`: Assistenten aus und an (Reiter im Studio), Studio aus (Assistenten „braucht Design-Studio“), Workflow-Assistent mit beiden aus; Titelzeile und Backlog ohne Knopf „Interview“.

### Doku

- `docs/breaking-changes.md`, §Erweiterungs-API, Skizze:
  > **Assistenten des Studios als Kern-Erweiterung** (erweiterungen/31, Stand <Datum>):
  > - Interviews, Personas, Ideen und Recherche-Pool sind die Kern-Erweiterung `studio-assistants` mit `uses: ['design-studio']`, an nach der Vorgabe, abschaltbar. Ohne Studio steht sie als „braucht Design-Studio“.
  > - Kanäle (`interviews.*`, `ideation.*`, `personas.*`, `research-pool.*`), Dateien unter `APP_FILES` und die Formate unter `.minimap/studio/` bleiben.
  > - Der Workflow-Assistent bleibt Kern. `assistants` ist ein Dienst des Kerns für ihn und für die Erweiterung.
  > - Die Knöpfe „Interview“ in Titelzeile und Kopf des Feature Backlogs entfallen; ein Interview beginnt im Studio.
  > - Weg für bestehende Erweiterungen: keiner.
- `docs/howto/neue-kern-erweiterung.md`:
  - Unter `uses`: Beispiel `studio-assistants` → `design-studio`, Beitrag über die Fähigkeit `design-studio.tabs` im Namensraum der genutzten Erweiterung, ohne Import ihres Haupt-Teils.
- `docs/architecture.md`: Pfade der Routen von Ideen und Recherche (Zeilen 190-198, nach 30 `src/main/studio-assistants/`) um den Haupt-Teil `src/main/ipc/plugins/studio-assistants/` ergänzen.
- `.scratch/erweiterungen/specs/architektur.md` §3: Zeile „Assistenten des Studios → Liste, `uses: ['design-studio']`; Workflow-Assistent bleibt Kern“.
- `docs/erweiterungs-api.md`: kein Eintrag (`design-studio.tabs` beschreibt 36).
- `GLOSSARY.md`, **Studio**: Satz „Interviews, Personas, Ideen und Recherche-Pool sind die Kern-Erweiterung `studio-assistants`, die das Studio nutzt.“

### Gemeinsame Dateien

- **Angefasst:**
  - `src/main/ipc/routes/all.ts` (vier Routen weg, `assistants` vor die Erweiterungen);
  - die drei Listen (je ein Eintrag);
  - `components/frame/TitleBar.vue`, `components/workflow/FeatureBacklogHeader.vue` (Knöpfe weg);
  - `tests/lint/core-glieder.test.ts` (Einträge `studio-assistants`).
- **Nicht angefasst:** `compose.ts` (`assistantProvider` kommt schon in `parts`), `src/main/ipc/plugins/contributions.ts` (`running`/`closing` gibt es), `src/renderer/src/frame/plugin-slots.ts` (kein neuer Behälter), `scripts/lib/plugin-removal*.mjs` (transitive Entfernung aus 22).
- **Weiter geteilt:**
  - `.fallowrc.main.jsonc` und `plugin-removal.json` mit 22, 27, 32, 36;
  - `renderer/src/plugins/design-studio/tabs.ts` mit 36;
  - `contract/index.ts`, `i18n/*/index.ts` mit 32, 36;
  - Doku mit allen.

### Risiken

- **`design-studio.tabs` reicht vielleicht nicht:** Knopf „Ideen“ der leeren Bühne, `studio-escape` und der Vergleich unter offenem Interview (`StudioView.vue`) müssen nach 36 über die Fähigkeit laufen. Fehlt das in 36, bricht hier die Probe. Dann in 36s Fähigkeit nachziehen (etwa ein Feld für die leere Bühne) als Befund im Kommentar, nicht still umbauen.
- **Dauer der Probe:** `design-studio` entfernt nun zwei Erweiterungen. Der Lauf wird kaum länger (Typprüfung), die Aussage aber schwächer; die Einzelprobe von `studio-assistants` gleicht das aus.
- **Umzug in Ordner:** viele Pfade in Tests, Clickdummies (`.scratch/design-studio/prototype/`) und E2E-Selektoren; Selektoren (`data-ideate-*`, `data-idea-open`) bleiben, außer `data-ideate-backlog` mit dem Knopf.
- **Knöpfe in Titelzeile und Backlog:** Ihr Wegfall ist eine kleine Änderung für Nutzer (Entscheidung 5). Eine `expect(`-Zeile fällt mit ihm (`FeatureList.test.ts:148`, erlaubte zeilengenaue Ausnahme der Testregel).
- **`studio-ideas` hängt am Store des Studios:** erlaubt durch `uses` und die transitive Entfernung der Probe, aber ohne Lint-Regel. Eine spätere Regel „Renderer-Dateien einer Erweiterung importieren nur aus `uses`“ wäre ein eigenes Ticket.
- **Zähler über Fenster:** Schließt ein Fenster, enden seine Züge schon heute (`WindowPart`); `turns` muss sich dabei austragen, sonst bleibt `running` > 0.

### Offen (Nutzer): Entschieden am 2026-12-18

1. **Knöpfe „Interview“ in Titelzeile und Feature Backlog.** **Entschieden (Nutzer, 2026-12-18):** keine Behälter `titleBarItems`/`backlogActions`; Einstieg über `ticketHints` oder `pageAside`. Keiner der beiden Behälter passt. **Entschieden (Nutzer, 2026-12-18):** Die Knöpfe in Titelzeile und Kopf des Feature Backlogs entfallen; Einstieg nur über den Reiter „Interview“ im Studio (Entscheidung 5). Eintrag in `docs/breaking-changes.md` (Abschnitt „Doku“ des Plans); `FeatureList.test.ts:148` ist zeilengenau erlaubte Ausnahme der Testregel. Status zurück auf `ready-for-agent`. Verworfen: (a) zwei Behälter des Kerns; (b) Renderer-Fähigkeit `interview-start`.

### Abweichungen vom Ticket

- **Kriterium 4:** Neben den Zügen der Interviews zählen auch laufende Teilaufgaben der Ideen (Agentenzug, endet ebenso beim Abschalten).
- **Kriterium 5:** Die transitive Entfernung über `uses` kommt aus 22; hier wird nur `plugin-removal.json` gepflegt.
- **Neu, im Ticket nicht genannt:**
  - Umzug der Komponenten und Stores in eigene Ordner;
  - `studio-dialog.css` in den Kern;
  - Kern-Datei `routes/assistants.ts`;
  - Wegfall der Knöpfe „Interview“ in Titelzeile und Backlog (Entscheidung 5).

## Comments

2026-12-18: Review der Pläne eingearbeitet (Entscheidungen des Nutzers, siehe spec.md Nachtrag).

2026-12-21: Umgesetzt (Subagent, Zweig `erw/lane-b`, Commits `erweiterungen/31: …`), noch nicht gepusht; der grüne CI-Lauf fehlt. Angehakt ist, was lokal belegt ist:
- Kriterium 1: `studio-assistants` in `corePlugins`, `mainPlugins`, `rendererPlugins`; Grep nach den vier Routen in `src/main/ipc/routes/all.ts` ohne Treffer.
- Kriterium 2: `tests/unit/shared/plugins/studio-assistants.test.ts` (`switchedOrder`, „braucht Design-Studio“), `tests/unit/renderer/src/components/studio-assistants/StudioPanel.assistants.test.ts` (Einstieg und Reiter gehen und kommen ohne Neustart, ein offener schließt), `tests/unit/renderer/src/plugins/studio-assistants.node.test.ts`.
- Kriterium 3: `routeWorkflowAssistant(router, assistants)` bleibt in `routeAll`; `assistants` ist der Kern-Dienst `src/main/ipc/routes/assistants.ts`. Der Prüfweg mit `-- tests/unit/main/ipc/routes` zählt die vier umgezogenen Testdateien als gelöscht (die Umbenennung reicht über den Pfad hinaus); mit `git diff -M <base> -U0 --diff-filter=MD -- tests` sind sie Umzüge, und in den Tests des Workflow-Assistenten fehlt keine `expect(`-Zeile.
- Kriterium 4: `tests/unit/main/ipc/plugins/studio-assistants.test.ts` (Zug eines Interviews und einer Idee: `running` 1, `closing`, nach dem Abschalten abgebrochen).
- Kriterium 6: Grep in `TitleBar.vue` und `FeatureBacklogHeader.vue` ohne Treffer.
- Kriterium 8: `npx vitest run --project lint tests/lint/core-glieder.test.ts` grün.
- Kriterium 9: Howto nennt `studio-assistants` als Beispiel für `uses`.
Lokal außerdem: tsc für Haupt und E2E, Renderer-tsc mit Platzhalter für `.vue` (vue-tsc läuft hier nicht), Projekte `node`, `dom`, `renderer-node`, `ssr`, `clickdummy` (8739 Tests), Lint-Tests core-glieder, zone-der-erweiterungen, ereignisse, typenpaket, plugin-removal-list, feste-texte, `quality:static`, `quality:change`, `build` und `budget` grün. Die E2E-Fake-Stufe lief einmal ganz: 196 bestanden, gescheitert nur `jobs/16-minimap-einstellen/studio-aus-und-an.e2e.mjs` (prüfte den entfallenen Knopf in der Titelleiste; angepasst, prüft „Idee ausarbeiten“ jetzt in der Seitenleiste des Studios); danach `studio-aus-und-an` und `interview-fuehren` einzeln grün.

Offen:
- Kriterium 5 (Probe „Entfernen“): braucht `vue-tsc`, lief hier nicht; die CI muss `npm run probe:remove -- studio-assistants` und `-- design-studio` zeigen.
- Kriterium 7: Der Knopf ist weg und `docs/breaking-changes.md` nennt den Wegfall, aber der Prüfweg trifft mehr als die erlaubte Zeile: `tests/unit/renderer/src/components/frame/TitleBar.test.ts` (alte Zeile 50, `data-ideate-global`) steht so auf `main` und prüfte genau den entfallenen Knopf; ein neuer Test prüft, dass er fehlt. Dazu zwei Zeilen `interviews.available` in `view.plugin-page.node.test.ts` (neu in diesem PR, nicht auf `main`). Das Kriterium widerspricht sich für die Titelleiste; zur Entscheidung im Review.

Abweichungen vom Plan:
- `studio-dialog.css` bleibt beim Studio (`components/studio/`); die Assistenten nutzen es über `uses`.
- Den Hash der Leitlinien einer Fassung (`ideaGuidanceHash`) importiert das Studio nicht mehr: Die Assistenten bieten ihn über `used['design-studio'].ideaGuidance.offer` an (`src/main/ipc/plugins/design-studio/guidance.ts`); ohne sie gilt `null`. Haupt-Teile importieren einander nach den Zonen nicht, darum liest der Haupt-Teil `used` mit Laufzeitprüfung statt `uses: { 'design-studio': … }`.
- `design-studio.tabs` hat den neuen optionalen Teil `start` (Knopf auf der leeren Bühne, hier „Ideen ausarbeiten“), damit die Studio-Seite die Ideen nicht mehr kennt.
- Recherche: `close` (Browser-Tab, Abschalten) behält den Entwurf, „Zurück“ verwirft ihn (`pool.close()` nach `emit('back')`), wie vorher.
- `useStudioTabs()` liest nur noch angebotene Reiter; Teile laden nur über `load` bzw. als asynchrone Komponente (`lazyTabComponent`), Tests laden sie vorab (`tests/support/studio-tabs.ts`).

2026-12-21 (Abhaken, PR #289): CI-Lauf 50871030690 (Commit `fa5c27469`, Versuch 2: Unit-Tests 3/3 nach Timeout in `native-office.test.ts` neu und grün; „CI grün“ grün). Neu angehakt: keins. Offen:
- Kriterium 5: „Probe Entfernen (studio-assistants)“ grün, aber „Probe Entfernen (design-studio)“ rot (auch im Versuch 2; u. a. `src/shared/entry-menu-commands.ts(64,37)`: `studio` fehlt im Katalog, `src/shared/extension-api/guards.ts(95,3)`: `go-studio`). Das Kriterium verlangt beide grün.
- Kriterium 7: Widerspruch im Ticket (Testregel erlaubt nur `FeatureList.test.ts:148`, die Titelleiste brauchte die `expect`-Zeile in `TitleBar.test.ts` auf `main`); bleibt offen zur Entscheidung im Review.
