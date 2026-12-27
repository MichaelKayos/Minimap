# Spike 33: Autopilot als Erweiterung?

Ergebnis zu [Ticket 33](../issues/33-klaerung-autopilot-als-erweiterung.md), 19. Dezember 2026. Gemessen am Commit `f570e68e4` (Merge von 26, nach 19, 22, 25, 37), Branch `erweiterungen/33-klaerung-autopilot`. Shell: Git Bash unter Windows 11, 22 logische Kerne. Kein Code geändert; die Probe „Entfernen“ lief im Arbeitsordner und wurde mit `git reset --hard HEAD` zurückgenommen.

## Entscheidung (Empfehlung)

**Empfohlen ist (b), aber nur unter zwei Bedingungen. Der Nutzer muss beide annehmen. Lehnt er eine ab, gilt (c).**

Die Messung fällt nicht schlecht aus. Die Kopplung liegt in der Größenordnung der Inbox:

- 13 fremde Dateien importieren Eigenes des Autopiloten.
- Die Probe „Entfernen“ bricht 16 fremde Dateien unter `src/` und 9 fremde Tests (davon 1 E2E). Zum Vergleich: Die Inbox brach vor ihrem Umzug 12 Dateien unter `src/` und 13 Tests.
- Der eigentliche Start ohne Klick ist schon heute ein abgeschlossener Ablauf des Kerns. Er hat eine geschlossene Menge von Gründen und liefert die Kennung der Session (`UnattendedStartOutcome`, `src/shared/autopilot/unattended-start.ts:133`).
- Der Start macht etwa 19 % der Zeilen aus. Er bliebe im Kern; der Rest zöge um (siehe Schnitt).

**Bedingung 1, neue Funktion der API:** Die API v1 bekommt einen Start ohne Klick mit Zustimmung je Ordner (Vorschlag unten: `sessions.startTicket`).
- Nutzer-Erweiterungen bekommen ihn mit denselben Rechten (Q1, Q8).
- Das öffnet Nutzer-Erweiterungen Starts, die ohne Klick schreiben, wenn auch hinter Zustimmung. Das ist eine Produktentscheidung, keine technische.

**Bedingung 2, Oberfläche:**
- Der Dialog „Autopilot“ wird die Seite oder der Einstellungsabschnitt der Erweiterung (Q13, Ticket 29).
- Der Knopf im Kopf von „Sessions“ kommt über einen allgemeinen Behälter, den auch Nutzer bekommen. Sonst braucht (b) zwei neue Einzel-Haken, und E4 fällt.

(a) wird wie entschieden nicht verfolgt.

## M0: Eigentum (F1)

```bash
OWN=(':(glob)src/main/autopilot/**' ':(glob)src/shared/autopilot/**' ':(glob)src/renderer/src/autopilot/**' \
     ':(glob)src/renderer/src/components/autopilot/**' ':(glob)src/renderer/src/components/dialogs/Autopilot*.vue' \
     'src/renderer/src/components/dialogs/autopilot-dialog.css' \
     'src/renderer/src/stores/autopilot.ts' 'src/main/ipc/routes/autopilot.ts' 'src/shared/contract/autopilot.ts' \
     ':(glob)src/shared/i18n/*/autopilot.ts' 'src/main/app/autopilot-parts.ts' 'src/main/app/unattended-start-parts.ts')
git ls-files -- "${OWN[@]}" > own33.txt; wc -l < own33.txt                          # 44 Dateien
wc -l $(cat own33.txt) | tail -1                                                     # 6025 Zeilen
git ls-files src | grep -i autopilot | grep -vxF -f own33.txt                        # 3, alle Inbox
```

- **44 eigene Dateien, 6025 Zeilen.** Gegenüber dem Plan (43) ist `autopilot-dialog.css` dazugekommen; der Plan hatte sie vergessen.
- **Name, aber nicht eigen (3):** `src/main/ports/autopilot-questions.ts`, `src/main/agent-inbox/autopilot-questions.ts` und `src/main/ipc/plugins/inbox/autopilot.ts`. Sie gehören der Inbox. Es sind die Fragen aus Läufen des Autopiloten (siehe F7).
- **Eigen, ohne den Namen:** `src/main/app/unattended-start-parts.ts`, der Zusammenbau des Starts ohne Klick.

## M1–M6: Kopplung (F2)

Das Hilfsskript `edges.mjs` (unten im Anhang) löst relative Importe unter `src/` auf, auch `import('…')`. Aliasimporte (`@…`) haben die eigenen Dateien keine: `git grep -nE "from '@" -- $(cat own33.txt)` liefert nichts.

### M1 Fremd → eigen

```bash
node edges.mjs own33.txt in            # 14 Kanten aus 13 fremden Dateien
git grep -lE "from '[^']*(autopilot|unattended-start-parts)[^']*'" -- src | grep -vxF -f own33.txt | wc -l   # 20
```

Die Zahl 20 aus dem Plan zählt den Namen, nicht das Ziel. 8 der 20 Dateien sind Dateien der Inbox und importieren ihre *eigenen* Dateien `autopilot-questions`. Echt fremd → eigen sind **13 Dateien** (statische Importe 12, dazu `EnvironmentDialogs.vue` mit `import('./AutopilotDialog.vue')`):

| Ort | Datei → importiert | Art |
|---|---|---|
| Haupt | `app/compose.ts` → `autopilot-parts` (`autopilotWiring`) | Zusammenbau |
| Haupt | `app/app-parts.ts` → `autopilot` (`UnattendedStart`, für `exposeUnattendedStart`) | E2E-Einstieg |
| Haupt | `app/tray-parts.ts` → `shared/autopilot/watch` (`AutopilotState`) | Tray |
| Haupt | `ipc/routes/all.ts` → `autopilot` (Typ), `routes/autopilot` (`routeAutopilot`) | Routen |
| shared | `contract/index.ts` → `contract/autopilot` | Vertrag |
| shared | `i18n/de/index.ts`, `i18n/en/index.ts` → Katalog `autopilot` | Katalog |
| shared | `i18n/de/status.ts` → `autopilot/runs` (`RunOutcome`) | Wörter der Läufe |
| shared | `workflow/builtin-templates.ts` → `autopilot/check-red` (`CHECK_RED_LINE`) | Vorlagen `auto-ticket`/`auto-bug-ticket` |
| Renderer | `components/sessions/OverviewTop.vue` → `AutopilotButton.vue` | Knopf |
| Renderer | `components/dialogs/EnvironmentDialogs.vue` → `AutopilotDialog.vue` | Dialog |
| Renderer | `stores/dialogs.ts` → `autopilot/autopilot-dialog` (`AutopilotTab`) | Dialog |
| Renderer | `composables/use-environment-followers.ts` → `stores/autopilot` | Folger |

Ohne Import kennen weitere fremde Dateien den Autopiloten: `ports/app-tray.ts:19, 39` (festes Feld `autopilot`), `adapters/electron/app-tray.ts:66, 101` (`messages().autopilot`), `ports/app-data.ts:42-43` (Dateinamen `autopilot.json`, `autopilot-runs.json`), `use-settings-links.ts:26-27` und `SettingsFolder.vue:21`. Als Obergrenze zählt man alle fremden Dateien, die das Wort enthalten:

```bash
git grep -li 'autopilot\|unattended' -- src | grep -vxF -f own33.txt | wc -l        # 70
```

Die meisten der 70 nennen es nur im Kommentar oder als Text; `isUnattended` (Profile des nativen Chats) ist etwas anderes.

### M2 Eigen → fremd

```bash
node edges.mjs own33.txt               # 192 Kanten, 68 Ziele
node edges.mjs own33.txt out | grep -E -- '-> src/main/(workflow|sessions|git|page|host|ipc)/'
```

- **Ziele nach Ordner:** `shared/workflow` 35, `main/ports` 26, Renderer-Composables 18, `shared/git` 15, `shared/brands` und `shared/session` je 11, Renderer-Stores 11, `shared/util` 10, `path-containment` 9, Rest kleiner.
- **Je eigener Seite verschiedene Ziele:** Haupt 39, Renderer 28, shared 22.

Funktionsordner des Hauptprozesses:

- **Die Zone `src/main/autopilot`** importiert nur `../sessions` einmal (`start-ticket.ts:52`: `lendWriter`, `startNewSession`) und `../workflow` zweimal (`link-started.ts:5`, `start-ticket.ts:55`). Das passt zu `.fallowrc.main.jsonc:124`. Die Zone steht in `.fallowrc.main.jsonc:35-37`; der Renderer hat keine Zone `autopilot`.
- **Die beiden Dateien unter `src/main/app`** importieren dazu `git`, `sessions`, `page/publish`, `page/connection-scope`, `workflow` und `host`.
- **Die Route** importiert `ipc/sender` und `routes/window`.

**Die Kopplung steckt in eingespritzten Teilen, kaum in Importen.** Das bestätigt den Plan: Drei Importe in Funktionsordner, aber 40 eingespritzte Glieder (M4).

### M3 Felder und Stellen

```bash
git grep -n -iE 'autopilot|unattended' -- src/main/ipc/routes/all.ts src/main/app/app-parts.ts src/main/app/compose.ts src/main/app/tray-parts.ts
git grep -c -iE 'autopilot|unattended' -- src/main/ipc/routes/all.ts src/main/app/app-parts.ts src/main/app/compose.ts src/main/app/tray-parts.ts
# all.ts 5, app-parts.ts 3, compose.ts 7, tray-parts.ts 9
```

| Stelle | Ort |
|---|---|
| `RouteDependencies.autopilot` | `all.ts:204`, Aufruf `routeAutopilot` `all.ts:404` |
| `AppParts.exposeUnattendedStart` | `app-parts.ts:107` (nur E2E, `tests/e2e/build/main.ts:78`) |
| `AppParts.pluginPorts.autopilotQuestions` | nur Kommentar `app-parts.ts:87`; Gegenrichtung (Inbox), siehe F7 |
| `autopilot` an `composeContributions` (Tray) | `compose.ts:162` |
| Objekt an `autopilotWiring` | `compose.ts:273-294` |
| `autopilot` in `RouteDependencies` gefüllt | `compose.ts:385` |
| Tray-Wort | `tray-parts.ts:17, 28, 37, 55`; Port `app-tray.ts:19, 39` |

Damit hat **`RouteDependencies` 1 Feld** (`autopilot`) und **`AppParts` 1 Feld** (`exposeUnattendedStart`). **`compose.ts` hat 4 Stellen** (Import, Tray, Wiring, Routen).

### M4 Eingespritzte Glieder (Hauptzahl)

Quelle sind die Typen `AutopilotParts`, `SharedParts`, `AutopilotOwners` (`src/main/app/autopilot-parts.ts`), `UnattendedStartParts` (`unattended-start-parts.ts`), `UnattendedStartDependencies` (`src/main/autopilot/start-ticket.ts:59-97`) mit `NewSessionDependencies` (`src/main/sessions/new-session.ts`) und `ManualWriter`. Dazu kommt, was `compose.ts:275-291` wirklich übergibt. Die Liste ist von Hand bereinigt:

```bash
git grep -nE '^\s+[a-zA-Z]+[?]?[:(]' -- src/main/app/autopilot-parts.ts src/main/app/unattended-start-parts.ts src/main/autopilot/start-ticket.ts src/main/sessions/new-session.ts
sed -n 273,294p src/main/app/compose.ts
```

**Übergeben werden 40 Glieder:** 16 Teile in `SharedParts` und 24 Methoden der Besitzer (Board 3, Sessions 6, native Sessions 2, Worktrees 13). „S“ heißt, der Start braucht das Glied; „W“ heißt, der Wächter braucht es.

| Glied | Für | Gruppe |
|---|---|---|
| `platform` (`id`, `shellVariables`) | S W | Rahmen |
| `cli.startInBackground` | S | Sessions |
| `turnsFor`, `turnSignal`, `reserveTurn` (`automaticTurns`) | S | Sessions (Provider) |
| `data` (`startedSessionId`, `bypassDisclaimerAccepted`, `autoModeHidden`, `settingsVariables`) | S | Sessions |
| `files` (`EnvironmentFiles`) | S W | Workflow |
| `terminals.beginStart` | S | Sessions |
| `appData` | S W | Einstellungen/Daten |
| `appFiles.file` (lokale Vorlagen) | S | Workflow |
| `registry.environmentPages` (`ownerOf`) | S | Rahmen |
| `scopeOf` | W | Rahmen |
| `log` | S W | Rahmen |
| `terminalAllowed` (`policy.automation`) | S | Sessions |
| `nativeFolders` (`reserveAutomaticFolder`) | S | Sessions |
| `changed` (`tray.refresh`) | W | Rahmen |
| `board.read`, `board.watch.onSnapshot` | W | Workflow, Ereignis |
| `board.state` (`writeTicket`) | S | Workflow |
| `sessions.markAutomatic` | S W | Sessions |
| `sessions.sessionIdOfAttachId`, `holdBackground` | S | Sessions |
| `sessions.environmentSessions`, `statusKnown` (über `ticketAvailable` und `sessionsOf`) | S W | Sessions |
| `sessions.onListed` | W | Sessions, Ereignis |
| `nativeSessions.overview.list` | S W | Sessions |
| `nativeSessions.overview.onChanged` | W | Sessions, Ereignis |
| `worktrees.viewsOf`, `hasViews`, `onViewsChanged` | W | Worktrees, Ereignis |
| `worktrees.ticketWorktree` | S W | Worktrees |
| `worktrees.form`, `rootsOf`, `noteUsed`, `locationFolderOf`, `create`, `prepare`, `markPrepared`, `agentWorktreeOf`, `reserveWorktreeShell` | S | Worktrees |

- **Erklärt, aber nicht übergeben:** die optionalen Glieder `literalPrompt`, `canLaunch`, `directTerminalFor`, `createSessionId`, `studioTool`, `extensionTools` und `reserveManual`.
- **Im Zusammenbau aus anderen Gliedern gebaut:** `workflowConfigOf`, `templatesOf`, `language`, `ownerOf`, `autoModeHidden`, `ticketAvailable` und `claimAutomationFolder`.

**Verteilung:**
- **Nur der Start:** 22 von 40 Gliedern (`cli`, 3 Turn-Glieder, `data`, `terminals`, `appFiles`, `registry`, `terminalAllowed`, `nativeFolders`, `board.state`, `sessionIdOfAttachId`, `holdBackground` und 9 Glieder der Worktrees). Darunter sind alle mit Provider, CLI, PTY und dem Anlegen von Worktrees.
- **Nur der Wächter:** 9 (`scopeOf`, `changed`, `board.read`, `board.watch`, `sessions.onListed`, `overview.onChanged`, `viewsOf`, `hasViews`, `onViewsChanged`).
- **Beide:** 9 (`platform`, `files`, `appData`, `log`, `markAutomatic`, `environmentSessions`, `statusKnown`, `overview.list`, `ticketWorktree`).
- Gezählt je Glied, nicht je Zeile der Tabelle.

### M5 Ereignisse (F4)

```bash
git grep -nE 'on(Snapshot|ViewsChanged|Listed|Changed)\(' -- $(cat own33.txt)
git grep -hoE "coreEvent\('[a-z.-]+'" -- src/shared/contract/events
```

Der Wächter hat drei Abos (`autopilot-parts.ts:80-83`; `onListed` bündelt Terminal-Liste und native Chats, Zeile 143-145). Q29 hat 10 Ereignisse: `environment.opened/closed`, `extension.enabled/disabled`, `session.status-changed`, `session.ended`, `terminal.ended`, `ticket.created/moved/changed`.

| Abo | Ereignis in Q29 |
|---|---|
| `board.watch.onSnapshot` (dazu das Fenster für `attach`) | `ticket.*` für den Inhalt und `environment.opened/closed` für die Lebenszeit: abbildbar. |
| `sessions.onListed` und `nativeSessions.overview.onChanged` | Nur teilweise abbildbar. `session.status-changed/ended` melden Wechsel einer laufenden Session (`contract/events/session.ts:10-16`: nur `sessionId` und `status`), aber kein neues Auftauchen einer Session, keinen Ort und keine nativen Chats. Der Wächter liest außerdem bei jeder Liste, gefiltert über einen Fingerabdruck (`session-print.ts`). |
| `worktrees.onViewsChanged` | **Fehlt.** Es gibt kein Ereignis für Worktrees. |

### M6 Tests

```bash
git grep -li autopilot -- tests | cut -d/ -f2 | sort | uniq -c        # e2e 12, fakes 2, lint 2, unit 71
git grep -lE "from '[^']*(autopilot|unattended-start-parts)" -- tests | wc -l    # 47
OWNT='^tests/unit/(main|shared|renderer/src)/autopilot/|^tests/unit/renderer/src/components/(autopilot/|dialogs/Autopilot)|^tests/unit/renderer/src/stores/autopilot|^tests/unit/main/app/(autopilot-|unattended-start)|^tests/unit/main/ipc/routes/autopilot|^tests/unit/shared/contract/autopilot'
git ls-files tests/unit | grep -cE "$OWNT"                                       # 40 eigene
git grep -li autopilot -- tests/unit | grep -vcE "$OWNT"                         # 31 fremde mit dem Wort
```

- **Eigene Tests:** 40. Sie spiegeln die eigenen Dateien, dazu die Helfer `start-ticket-world.ts` und `watcher-world.ts`.
- **Fremde Unit-Tests mit dem Wort:** 31. Davon gehören 3 der Inbox (`agent-inbox/autopilot-questions`, `ipc/plugins/inbox/autopilot`, `ipc/plugins/inbox/resume`).
- **E2E:** 12 Dateien, darunter die Journeys `07-backlog-steuern/tickets-ohne-klick-starten` und `09-agenten-koordinieren/autopilot-fortsetzen`.
- **Lint:** `core-glieder.test.ts` (Inbox: `ports.autopilotQuestions`) und `feste-texte.test.ts`.
- **Fakes:** `autopilot-questions.ts` und `platform.ts`.

## M8: Probe „Entfernen“ (F2)

Die Probe lief in zwei Stufen. Nach jeder Stufe liefen die drei Typprüfungen direkt und nacheinander:

```bash
npx tsc --noEmit -p tsconfig.node.json; npx vue-tsc --noEmit -p tsconfig.web.json; npx tsc --noEmit -p tests/e2e/tsconfig.e2e.json
```

1. **Nur löschen:** `git rm $(cat own33.txt)` und die 40 eigenen Tests (`git ls-files tests/unit | grep -E "$OWNT"`).
   - Fehler in genau den 13 fremden Dateien aus M1 (TS2307).
   - Dazu kamen 335 Folgefehler TS2345 in Renderer-Tests. Sie entstehen, weil `contract` ohne seinen Bereich nicht mehr übersetzt, und verschwinden in Stufe 2.
2. **Einträge in den Sammelstellen entfernen** (`strip.mjs` im Anhang, 14 Dateien): Import und Eintrag in `contract/index.ts`, `i18n/{de,en}/index.ts`, `autopilotRun` in `i18n/{de,en}/status.ts`, `CHECK_RED_LINE` in `builtin-templates.ts`, Feld und Route in `all.ts`, `exposeUnattendedStart` in `app-parts.ts`, Wiring, Tray und Routen in `compose.ts`, `Autopilot` in `tray-parts.ts`, Knopf in `OverviewTop.vue`, Folger, Dialog-Art in `dialogs.ts`, Dialog in `EnvironmentDialogs.vue`.
   - Danach brachen zusätzlich `adapters/electron/app-tray.ts` (`messages().autopilot`) und `composables/use-settings-links.ts` (Dialog-Art `autopilot`).
   - `compose.ts` und `tray-parts.ts` brechen weiter am festen Tray-Feld.

**Ergebnis: 16 fremde Dateien unter `src/`.** Das sind die 13 aus M1, dazu `i18n/en/status.ts` (in Stufe 2 geändert: `en` hat die Form von `de`, also muss `autopilotRun` mit heraus; kein Import, darum nicht in M1), `adapters/electron/app-tray.ts` und `use-settings-links.ts`. `SettingsFolder.vue` ruft `links.autopilot()` und übersetzt nur, weil die Funktion stehen blieb; es wäre die 17.

**Fremde Tests: 9.** Dazu kommen 2 E2E-Journeys als `.mjs`, die keine Typprüfung erfasst.
- `tests/e2e/build/main.ts` (`exposeUnattendedStart`).
- `main/adapters/electron/app-tray.test.ts` und `main/app/tray-parts.test.ts`.
- `main/app/checkout-restart.test.ts` (`autopilot-parts`).
- `main/independent-review/automatic-review.test.ts`, `main/workflow/assignment.test.ts` und `main/workflow/background-checks.test.ts`: Sie nutzen den Helfer `start-ticket-world.ts`. Sie testen den Start und blieben unter (b) im Kern.
- `renderer/.../OverviewTop.test.ts` und `renderer/.../dialogs.key-overview.node.test.ts`.

| | fremd `src/` | fremde Tests |
|---|---|---|
| Inbox vor dem Umzug (spike-02) | 12 | 13 |
| Inbox nach 26 (Kommentar in 26) | 19 | – |
| Systemmonitor (spike-02) | 0 | 2 |
| **Autopilot heute** | **16** | **9 (+2 E2E-Journeys)** |
| Autopilot nach dem Schnitt von (b), geschätzt | 2–3 | 0–2 |

**Schätzung nach dem Schnitt:** Unter (b) bleibt der Start mit seinen Tests im Kern. Tray, Knopf, Dialog, Folger, Katalog, Vertrag und Routen gehen in Behälter oder in die Daten der Erweiterung. Übrig bleiben voraussichtlich `ports/app-data.ts` (Dateinamen, falls nicht nach `data` migriert), die Inbox-Fragen und `start-ticket.ts`, solange es `targetRefusal`/`triggerColumn` aus `shared/autopilot/config.ts` importiert (siehe Schnitt).

## M7: Abbildung je Abhängigkeit (Kriterium 2, F3–F6)

Klassen:
- **v1:** API v1, `src/shared/extension-api/api.ts`.
- **Fähigkeit:** aus 26 (`src/shared/capabilities/names.ts:9`) oder neu.
- **uses:** Dienst einer Kern-Erweiterung.
- **nur `core`:** interner Kontext aus 19, `src/main/ipc/plugins/core-context.ts:34-41`.
- **Start (Kern):** zieht mit dem Start ohne Klick in den Kern und ist nach E1 kein Glied der Erweiterung.
- **nicht abbildbar.**

Keine Abhängigkeit passt auf eine Fähigkeit aus 26 (`message-delivery`, `agent-directory`, `worktree-view`) oder auf `uses`: Fähigkeiten nutzt der *Kern* bei einem Anbieter, hier ist es umgekehrt, und keine Kern-Erweiterung bietet einen Dienst, den der Autopilot braucht (Worktrees siehe unten). Eine neue Fähigkeit wäre nur für die Gegenrichtung denkbar (Inbox-Fragen, Folgeticket 5).

### Sessions

| Abhängigkeit | Klasse | Beleg |
|---|---|---|
| Start ohne Klick: `cli`, Turns des Providers, `data`, `terminals.beginStart`, `terminalAllowed`, `sessionIdOfAttachId`, `holdBackground`, `nativeFolders` (Reservierung), `ownerOf` | **Start (Kern)** | Ohne die neue Funktion **nicht abbildbar**: `SessionsApi.start` (`api.ts:97-106`) öffnet nur den Dialog und liefert `{ asked: true }` ohne Kennung (`routes/extension-api.ts:100-106`). Provider-Port und PTY schließt Q21 aus. |
| `markAutomatic` nach dem Start | Start (Kern) | Heute in `unattendedStartOf` (`unattended-start-parts.ts:55-62`) |
| `markAutomatic` für eine Session, die nach einem Fehlstart auftaucht (Wächter, `watcher.ts:290`) | nur `core`, oder Teil des Starts als „Nachzügler“ | Die API kennt keine Markierung. |
| Liste der Sessions (`environmentSessions`, `statusKnown`, native Chats) | v1 teilweise, Rest nur `core` | `SessionsApi.list` (`api.ts:93`) liefert Terminal-Sessions mit Status-Wort (`routes/extension-api.ts:89-99` über `environmentList`, `src/main/sessions/sessions.ts:322-327`, also `environmentSessions` ohne native Chats; `unavailable` geht dabei verloren). Es fehlen die nativen Chats, der Ort (`cwd`, für Plätze und Zuordnung zum Worktree) und „Status noch unbekannt“ als Ganzes. |
| `onListed`, `onChanged` | v1 teilweise (`session.status-changed/ended`), sonst nur `core` | M5 |

### Workflow und Board

| Abhängigkeit | Klasse | Beleg |
|---|---|---|
| `board.read` (Stand für die Warteschlange) | v1 | `TicketsApi.list` (`api.ts:158`) liest dasselbe `board.read` (`routes/extension-api-parts.ts:26`). Die Erweiterung parst `markdown` selbst, für `sessions:`, `Blocked by` und Kriterien. |
| `board.state`, `writeTicket` (`stage` und `sessions:` in der Kopie im Worktree) | Start (Kern) | `TicketChange` schließt die Verknüpfung mit Sessions aus (`api.ts:139`), und `writeTicket` schreibt nicht in den Worktree. |
| `workflowConfigOf` (Auslöserspalte, Wurzel) | v1 (`files.read` auf `.minimap/workflow.json`) oder nur `core` | Lokale Konfiguration liegt in `AppData`. |
| `templatesOf` (Vorlagen `auto-ticket`, `auto-bug-ticket`) | Start (Kern) | `builtin-templates.ts:82` |
| `CHECK_RED_LINE` | Kern (`shared/workflow`) | Eine Zeile Text der Vorlage; zieht in den Workflow. |

### Worktrees (F5)

| Abhängigkeit | Klasse | Beleg |
|---|---|---|
| `create`, `prepare`, `markPrepared`, `form`, `rootsOf`, `noteUsed`, `locationFolderOf`, `agentWorktreeOf`, `reserveWorktreeShell` | Start (Kern) | Der Autopilot nimmt `Worktrees` aus `../git`, also aus dem Kern (`autopilot-parts.ts:12`). Die Kern-Erweiterung Worktrees bietet keinen Dienst über `uses`; sie meldet nur Routen an (`src/main/ipc/plugins/worktrees/index.ts:1-5`: „Sessions und Autopilot legen Worktrees auch ohne die Erweiterung an“). **Also kein `uses: ['worktrees']`.** |
| `viewsOf`, `hasViews` (Tickets mit Worktree gelten als beansprucht) | nur `core` (`worktrees`, wie bei der Erweiterung Worktrees) | `core-glieder.test.ts` erlaubt `worktrees` heute schon einer Kern-Erweiterung. |
| `onViewsChanged` | nur `core`, oder neues Ereignis `worktree.listed` | M5 |
| `ticketWorktree` (frisches `git worktree list`) | Start (Kern), mitsamt der Frage „aufgeräumt?“ des Wächters | Rohes Git schließt Q21 aus. |

### Einstellungen und Daten (F6)

| Abhängigkeit | Klasse | Beleg |
|---|---|---|
| `autopilot-store` (Einstellungen je Ordner, lokal je Rechner) | v1 `data` (`api.ts:191-196`), nicht `settings` | `settings` je Ordner liegen nach Q18 unter `.minimap/` und damit geteilt. Die Einstellungen des Autopiloten sind bewusst lokal (`shared/autopilot/config.ts`, Kopf). Ein Blob `loadData`/`saveData` mit Schlüssel je Ordner reicht, braucht aber eine Migration von `autopilot.json` (`ports/app-data.ts:42`). |
| `runs-store` (Läufe je Ordner) | v1 `data` | Ebenso, aus `autopilot-runs.json` (`app-data.ts:43`). |
| ohne Fenster (always-on-agents/09) | kein Bedarf | Entschieden am 2026-12-15 (Kommentar in 09, ADR 0025): Ein verborgenes Fenster zählt als offen; ein Ordner ohne Fenster wird nicht beobachtet. `ownerOf` (`start-ticket.ts:90-93, 195`) startet ohne Fenster nichts. `not-open` der API passt also. Der Start ohne Fenster aus dem Plan (F3) ist **keine** Anforderung. |

### Ereignisse

Siehe M5: `ticket.*` und `environment.*` reichen. Für Sessions reicht `session.*` nur teilweise. Für Worktrees fehlt ein Ereignis; nimmt man das Glied `core.worktrees`, braucht es keins.

### Rahmen (Gegenrichtung, F7)

Die Beiträge sind am Code gelesen: `MainContributions` (`src/main/ipc/plugins/contributions.ts:22-44`) und der `RendererPlugin` (`src/renderer/src/plugins/define.ts:24-83`).

| Stelle | Weg | Beleg |
|---|---|---|
| Tray-Wort „Autopilot an/aus/angehalten“ | Beitrag `tray` (Abschnitt). Dafür verliert der Port `AppTray` sein festes Feld `autopilot` (`ports/app-tray.ts:39`, `adapters/electron/app-tray.ts:66, 101`). | `contributions.ts:37` |
| Wächter am Leben, solange ein Fenster offen ist | `environmentOpened` | `contributions.ts:35` |
| Laufende Arbeit beim Beenden | `running`/`closing`, falls gewünscht; heute nicht verdrahtet | `contributions.ts:24-29` |
| Folger (`useAutopilotStore`) | `followers` | `define.ts:34` |
| Verweis „Autopilot-Einstellungen“ in `SettingsFolder.vue` | `folderSettings` | `define.ts:46`. Der Kopf sagt schon „vor Autopilot und Workflow“. |
| **Knopf im Kopf von „Sessions“** (`OverviewTop.vue:106`) | **kein Behälter.** `sessionOverviewItems` sind Hinweise über dem Raster, kein Kopf. Möglich ist ein neuer allgemeiner Behälter „Kopf der Übersicht“, oder das Zustandswort wandert nach `statusItems`. | `define.ts:41, 61` |
| **Dialog „Autopilot“** (`dialogs.ts:54`, `EnvironmentDialogs.vue:41, 139`, `use-settings-links.ts:27`) | **kein Behälter.** `dialogs` sind Rückfragen über dem Dialog. Möglich sind eine Hauptseite (Q13) oder der Einstellungsabschnitt aus 29. | `define.ts:71` |
| Wörter der Läufe `autopilotRun` (`i18n/*/status.ts`) | eigener Katalog | Q19 |
| „automatisch“ an Sessions (`shared/sessions/automatic.ts`, `session-origins.ts`) | bleibt Kern, Teil des Starts | Status als Wort, Q6 |
| Vertrag, Katalog, Routen | Daten und Teile der Erweiterung | wie Systemmonitor und Inbox |
| E2E-Einstieg `exposeUnattendedStart` | bleibt beim Start im Kern | |

**Inbox → Autopilot.**
- Die Inbox hat einen Port `AutopilotQuestionRuns` (`ports/autopilot-questions.ts`) und das erlaubte Glied `ports.autopilotQuestions` (`core-glieder.test.ts:54`).
- **Im Produkt füllt ihn niemand:** `pluginPortsOn` (`src/main/app/host-parts.ts:211-219`) liefert nur `processMetrics`, `systemProcesses`, `inboxJournal`, `inboxHost` und `systemNotice`. Nur der E2E-Einstieg setzt einen Fake (`tests/e2e/build/main.ts:33`).
- `git grep -n "AutopilotQuestionRuns\|questionId\|holding" -- src/main/autopilot src/shared/autopilot src/main/adapters` liefert nichts. Der Autopilot selbst kennt die Fragen nicht.
- Die Richtung „optional → fest“ wäre unter (c) erlaubt. Unter (b) würde sie `uses: ['autopilot']` oder eine Fähigkeit. Heute ist es ein Port ohne Adapter (offene Frage 4).

## Schnitt von (b) (Schritt 5, F3)

**Im Kern bleibt der Start ohne Klick**, als neue Funktion der API:
- **Dateien:** `main/autopilot/start-ticket.ts` (499), `start-files.ts` (89), `link-started.ts` (54), `ticket-turn.ts` (72), `unattended-start.ts` (21), `app/unattended-start-parts.ts` (64), `shared/autopilot/unattended-start.ts` (284), `check-red.ts` (14), dazu `reserveAutomaticFolder` (etwa 18 Zeilen aus `autopilot-parts.ts`).
- **Umfang:** **etwa 1115 Zeilen, 19 % von 6025.**
- **Invarianten:** Er hält sie alle: nie zwei Schreiber (Reservierung, `lendWriter`), Worktree statt Hauptordner, `claude --bg` mit `autopilotPermissionMode` ohne „Alles erlauben“, Ticket nur in der Kopie im Worktree, Markierung „automatisch“.

**Gemessen am Schnitt** (Start-Dateien als eigene Liste `start33.txt`, die übrigen 36 als `ext33.txt`):

```bash
node edges.mjs ext33.txt in | grep -E "^($(paste -sd'|' start33.txt)) ->"    # Start -> Erweiterung: 2 Kanten
node edges.mjs start33.txt in | grep -E "^($(paste -sd'|' ext33.txt)) ->"    # Erweiterung -> Start: 17 Kanten
```

- **Start → Erweiterung (2):** `unattended-start-parts.ts` → `main/autopilot/index.ts` (Sammelexport; zieht mit) und `start-ticket.ts:17` → `shared/autopilot/config.ts` (`triggerColumn`, `targetRefusal`, zusammen etwa 30 Zeilen). Diese beiden Funktionen ziehen mit in den Kern (`shared/workflow`), und die Auslöserspalte kommt als Eingabe `trigger` in die Funktion der API. Dann prüft der Kern nur, was ihm übergeben wird.
- **Erweiterung → Start (17):** Typen und Gründe (`UnattendedStartOutcome`, `UNATTENDED_START_REASONS`, `autopilotPermissionModes`) aus `shared/autopilot/unattended-start.ts` und `check-red.ts`, dazu `watcher.ts`/`start-selection.ts` → `start-ticket.ts` (`TicketStartSettings`). Unter (b) kommen sie aus den Typen der API.
- Mit den 30 Zeilen aus `config.ts` bleibt der Anteil des Kerns bei etwa 19 %.

**In die Erweiterung ziehen**, etwa 4900 Zeilen, 81 %:
- Wächter (`watcher.ts`, `start-selection.ts`), Warteschlange, Plätze und Läufe (`shared/autopilot/queue`, `slots`, `runs`, `watch`, `session-print`, `config`);
- Speicher (`autopilot-store`, `runs-store`, `folder-entries`), Route, Vertrag und Katalog;
- Store, Dialog, Knopf und die Renderer-Module.

**Vorschlag für die Funktion** (API v1.x, Q21 erweitert, ADR nötig):

```ts
// SessionsApi
startTicket(
  environment: string,
  ticket: string,                 // Pfad relativ zur Umgebung
  options: { trigger: string; template?: string; model?: string; effort?: string; permissionMode?: AutopilotPermissionMode }   // ohne 'bypassPermissions'
): Promise<
  | { readonly sessionId: string; readonly worktree: string }
  | Refusal<'not-open' | 'not-allowed' | UnattendedStartReason>   // 'no-window' fällt in 'not-open'
>
```

- **Zustimmung je Ordner:** als Zustand des Kerns je Paar (Erweiterung, Ordner), gespeichert lokal in den App-Daten.
  - Der Nutzer erteilt sie im Ablauf „Neue Session“: Die erste Anfrage ohne Zustimmung öffnet den Dialog mit einer Frage „Erlauben, dass <Erweiterung> in diesem Ordner Tickets ohne Klick startet?“; bis dahin gibt es `not-allowed`.
  - Widerrufen lässt sie sich in den Einstellungen des Ordners.
  - Sie steht als Wort in der Liste der Erweiterungen, etwa „startet ohne Klick“.
- **Gleiche Rechte:** Nutzer-Erweiterungen erreichen die Funktion genauso, im Hauptprozess über den Host (35).
- **Was der Kern prüft:** Typ `task`/`bug`, Auslöserspalte, Worktree. Die Gründe kommen aus `UNATTENDED_START_REASONS` (`shared/autopilot/unattended-start.ts:76-89`); die Menge ist schon geschlossen.
- **Was die Erweiterung entscheidet:** nur *wann* und *welches* Ticket.

## Entscheidungskriterien

| | Ergebnis |
|---|---|
| **E1 Gleiche Rechte** (K.-o.) | **Hält, mit Bedingung 1.** Der Start braucht kein `core`: Alles, was nur der Kern darf (Provider-Turns, PTY, Git, Reservierung, Verknüpfung `sessions:`), liegt *im* Ablauf des Kerns. Die Erweiterung ruft nur `startTicket`. Ohne die neue Funktion für alle bliebe nur `core` für den Start, also (a); dann gilt (c). |
| **E2 Invarianten im Kern** (K.-o.) | **Hält.** Siehe Schnitt; der Start ist heute schon so gebaut (`start-ticket.ts:1-16`). Zwei Wörter brauchen einen neuen Ort: Das Wort „automatisch“ bleibt Kern. Das Tray-Wort des Autopiloten verschwindet mit der Erweiterung; die Zustimmung steht als Wort in der Liste. |
| **E3 Abbildbarkeit** | **Hält.** Nicht abbildbar ist nur, was mit dem Start in den Kern zieht. „Nur `core`“ für den Wächter: `worktrees`, Liste der Sessions mit nativen Chats und Ort, `markAutomatic` für Nachzügler, `scopes`, `registry` und `log`, also etwa 6 Glieder, wenn `workflowConfigOf` über `files` geht und Einstellungen und Läufe nach `data` migrieren. Zum Vergleich hat die Inbox 21 Glieder in `ALLOWED` (`awk '/^  inbox: \[/,/^  \]/' tests/lint/core-glieder.test.ts \| grep -c "member:"`; Systemmonitor 6, Canvas 5, Worktrees 4). |
| **E4 Kein neuer Einzel-Haken** | **Hält nur mit Bedingung 2.** Tray, Folger, Verweis in den Einstellungen und Lebenszeit laufen über vorhandene Beiträge. Knopf und Dialog haben keinen Behälter. Dazu kommt der Port der Inbox-Fragen. Ohne die Bedingung wären das zwei neue Haken für genau eine Erweiterung; das spricht nach E4 gegen (b). |
| **E5 Aufwand und Nutzen** | **Knapp für (b).** Es ziehen 81 % der Zeilen um, und die Probe „Entfernen“ würde von 16 fremden Dateien auf 2 bis 3 fallen. Dazu kommen der Schalter (Q11) und eine Zone im Renderer. Kosten: 4 bis 5 Folgetickets, davon eines mit neuer Funktion der API, ADR und Migration der Daten. Der Nutzen für den Nutzer ist klein: Der Autopilot ist heute schon je Ordner aus, bis man ihn einschaltet. Der Gewinn liegt in der Architektur (Q1, Q8: ein Autopilot ist mit der API baubar). |

## F8: Was gegen (b) spricht

- **Nutzer-Erweiterungen bekämen eine Funktion, die ohne Klick Agenten startet.** Das ist die eigentliche Entscheidung. Die Zustimmung je Ordner und Erweiterung begrenzt sie. Q6 schützt ehrliche, nicht böswillige Erweiterungen; eine böswillige mit Zustimmung kann Agenten im Worktree starten.
- **Der Autopilot wäre die einzige abschaltbare Funktion, die ohne Klick schreibt.** Schaltet man ihn ab, laufen gestartete Sessions weiter. Das ist richtig, aber das Wort im Tray verschwindet.
- **Die Migration von `autopilot.json` und `autopilot-runs.json` nach `data`** muss alte Stände lesen. Sonst geht der Verlauf verloren.
- **Der Dialog wird eine Seite oder ein Abschnitt.** Das ist eine kleine Produktänderung mit Eintrag in `docs/breaking-changes.md`.
- **Kosten** der Folgetickets (unten), während 27, 35 und 38 noch offen sind.

## Folgetickets bei (b), Vorschlag (nicht angelegt)

1. **Start ohne Klick mit Zustimmung je Ordner (API v1.x).**
   - Inhalt: `sessions.startTicket` wie oben, Zustand der Zustimmung je (Erweiterung, Ordner) mit Wort, Frage im Ablauf „Neue Session“, Widerruf in den Einstellungen, ADR zu Q21, Typenpaket, Doku.
   - Blocked by: 35 (Weg über den Host), sonst keines.
   - Grobe Kriterien: Nutzer-Erweiterung und Kern-Erweiterung bekommen dieselben Ergebnisse; ohne Zustimmung `not-allowed`; die Invarianten haben Tests im Kern.
2. **Start des Autopiloten über die neue Funktion.** Der Wächter ruft `startTicket` statt `UnattendedStart`. `unattended-start-parts.ts` und die Start-Dateien werden Teil der Sessions im Kern. Kein Wechsel für den Nutzer.
   - Blocked by: 1.
3. **Behälter für Knopf und Dialog.** Ein allgemeiner Behälter „Kopf der Übersicht“ (oder `statusItems`), dazu der Dialog als Seite oder Einstellungsabschnitt (nach 29).
   - Blocked by: 29.
4. **Autopilot als Kern-Erweiterung.**
   - Inhalt: Daten, Haupt- und Renderer-Teil, Vertrag, Katalog, Zone im Renderer, Tray als Abschnitt (festes Feld aus `AppTray` raus), Migration nach `data`, Eintrag in den drei Listen und in `plugin-removal.json`, Einträge in `core-glieder.test.ts`.
   - Nach dem Howto `docs/howto/neue-kern-erweiterung.md`: `defaultSwitch` (Vorschlag: an), Beispieldaten unter `tests/web/plugins/autopilot/`, „Autopilot öffnen“ als `uiCommands`-Befehl, eigene Dateien in `plugin-removal.json`.
   - Grobes Kriterium: Die Probe „Entfernen“ ist grün.
   - Blocked by: 2, 3.
5. **Fragen aus Läufen des Autopiloten.** Entweder den Port `autopilotQuestions` endlich mit einem Adapter füllen (dann über `uses: ['autopilot']`) oder ihn samt Fake streichen.
   - Blocked by: 4, oder unabhängig, wenn gestrichen.

## Wenn (c): Wortlaut für Q11

> **Q11 Schalter:** Eine Liste der Kern-Erweiterungen mit Ein/Aus, zuerst für klar optionale (Inbox, Canvas, Worktrees). Sessions, Terminal, Explorer, Board, **Autopilot**, Rahmen und Einrichtung tragen Invarianten und bleiben fest. **Der Autopilot bleibt fest, weil er Sessions ohne Klick startet und die API v1 das nicht kann (Q21); ausgeschaltet ist er je Ordner in seinem Dialog.** Abschalten gibt den Bereich der Erweiterung frei, ohne Neustart; Status als Wort.

Stufe 10 der Lieferstufen (`spec.md:84`) bekäme statt „Klärung Autopilot“ den Satz: „Autopilot bleibt fester Kern (33)“.

Auch unter (c) braucht es zwei Schnitte:
- **Inbox:** Der Port `autopilotQuestions` gehört entschieden (Folgeticket 5, oben). Die Richtung optional → fest ist erlaubt, zählt also nicht für (b).
- **Tray:** Das feste Feld `autopilot` in `AppTray` darf bleiben.

## Offene Fragen an den Nutzer

1. Soll die API eine Funktion „Ticket ohne Klick starten“ mit Zustimmung je Ordner und Erweiterung bekommen, die auch Nutzer-Erweiterungen erreichen (Bedingung 1)? Ohne sie gilt (c).
2. Darf der Dialog „Autopilot“ eine Seite oder ein Einstellungsabschnitt werden, und kommt der Knopf über einen allgemeinen Behälter (Bedingung 2)?
3. Lohnt der Umbau, solange 27, 35 und 38 offen sind, oder (c) jetzt und (b) später?
4. Der Port `autopilotQuestions` der Inbox hat im Produkt keinen Adapter. Ist das Absicht (Vorbereitung) oder ein Rest, der gestrichen werden kann?

## Abweichungen vom Plan

- **M0: 44 statt 43 Dateien.** Die CSS des Dialogs ist dazugekommen.
- **M1: 13 statt 20 fremde Dateien.** Die 20 des Plans zählen Inbox-Dateien mit, die ihre eigenen `autopilot-questions` importieren.
- **„Start ohne Fenster“ ist keine Anforderung** (always-on-agents/09, ADR 0025). Für E1 tragen stattdessen Kennung der Session, Verknüpfung `sessions:`, Reservierung und Provider-Turns.
- **M8 lief in zwei Stufen statt mit dem Skript aus 22.** Der Autopilot steht nicht in `corePlugins`, und `plugin-removal.mjs` kennt kein `--files`. Die Probe lief im Arbeitsordner, nicht in einer Kopie; danach folgte `git reset --hard HEAD`.
- **`start-selection.ts` zieht in die Erweiterung.** Der Plan (Schritt 5) nannte es beim Start im Kern; es wählt aber die Warteschlange des Wächters aus (`queueFor`, `selectedSettings`).
- **Lint: 2 Dateien statt 1.** Dazu kommt `feste-texte.test.ts`.
- **Kriterien und Spalte:** Häkchen und Spalte setzt der Orchestrator (Auftrag), nicht diese Notiz.

## Anhang: Skripte

`edges.mjs` (M1, M2):

```js
// Aufruf: node edges.mjs <own33.txt> [in|out]  (im Wurzelordner des Repos)
// Löst relative Importe unter src/ auf und listet Kanten eigen→fremd und fremd→eigen.
import { execSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { posix } from 'node:path'
const own = new Set(readFileSync(process.argv[2], 'utf8').split(/\r?\n/).filter(Boolean))
const files = execSync('git ls-files src', { encoding: 'utf8' }).split('\n').filter((f) => /\.(ts|vue)$/.test(f))
const known = new Set(execSync('git ls-files src', { encoding: 'utf8' }).split('\n'))
const resolve = (from, spec) => {
  const base = posix.normalize(posix.join(posix.dirname(from), spec))
  for (const c of [base, base + '.ts', base + '.vue', base + '/index.ts']) if (known.has(c)) return c
  return null
}
const zone = (f) => {
  const p = f.split('/')
  if (p[1] === 'renderer') return p.slice(0, p[3] === 'components' ? 5 : 4).join('/')
  return p.slice(0, 3).join('/')
}
const out = [], inc = []
for (const f of files) {
  const text = readFileSync(f, 'utf8')
  for (const m of text.matchAll(/(?:from|import)\s*\(?\s*'(\.[^']*)'/g)) {
    const t = resolve(f, m[1]); if (!t) continue
    if (own.has(f) && !own.has(t)) out.push([f, t])
    if (!own.has(f) && own.has(t)) inc.push([f, t])
  }
}
const count = (edges, pick) => { const c = {}; for (const e of edges) c[pick(e)] = (c[pick(e)] ?? 0) + 1; return Object.entries(c).sort((a, b) => b[1] - a[1]) }
const mode = process.argv[3] ?? 'summary'
if (mode === 'out') for (const [f, t] of out) console.log(`${f} -> ${t}`)
else if (mode === 'in') for (const [f, t] of inc) console.log(`${f} -> ${t}`)
else {
  console.log(`eigen->fremd: ${out.length} Kanten, ${new Set(out.map((e) => e[1])).size} Ziele`)
  for (const [z, n] of count(out, (e) => zone(e[1]))) console.log(`  ${n}\t${z}`)
  console.log(`fremd->eigen: ${inc.length} Kanten, ${new Set(inc.map((e) => e[0])).size} fremde Dateien`)
  for (const [z, n] of count(inc, (e) => zone(e[0]))) console.log(`  ${n}\t${z}`)
}
```

Verschiedene Ziele je eigener Seite: `node edges.mjs own33.txt out | awk '{split($1,a,"/"); print a[2]" "$3}' | sort -u | cut -d' ' -f1 | uniq -c`.

`strip.mjs` (M8, Stufe 2; nur auf einem Wegwerf-Stand nach dem Löschen):

```js
import { readFileSync, writeFileSync } from 'node:fs'
const edits = {
  'src/shared/contract/index.ts': [[/^import \{ autopilot \} from '\.\/autopilot'\n/m, ''], [/^  autopilot,\n/m, '']],
  'src/shared/i18n/de/index.ts': [[/^import \{ autopilot \} from '\.\/autopilot'\n/m, ''], [/,?\n  autopilot\n/m, '\n']],
  'src/shared/i18n/en/index.ts': [[/^import \{ autopilot \} from '\.\/autopilot'\n/m, ''], [/^  autopilot,\n/m, '']],
  'src/shared/i18n/de/status.ts': [[/^import type \{ RunOutcome \} from '\.\.\/\.\.\/autopilot\/runs'\n/m, ''], [/  autopilotRun: \{[\s\S]*?\} satisfies Record<RunOutcome, string>,\n/, '']],
  'src/shared/i18n/en/status.ts': [[/  autopilotRun: \{[\s\S]*?\},\n/, '']],
  'src/shared/workflow/builtin-templates.ts': [[/^import \{ CHECK_RED_LINE \} from '\.\.\/autopilot\/check-red'\n/m, "const CHECK_RED_LINE = 'Check rot'\n"]],
  'src/main/ipc/routes/all.ts': [[/^import type \{ Autopilot \} from '\.\.\/\.\.\/autopilot'\n/m, ''], [/^import \{ routeAutopilot \} from '\.\/autopilot'\n/m, ''], [/^  \/\*\* Die Wächter des Autopilots[^\n]*\n  autopilot: Autopilot\n/m, ''], [/^\s*routeAutopilot\(router, parts\.autopilot, registry\),\n/m, '']],
  'src/main/app/app-parts.ts': [[/^import type \{ UnattendedStart \} from '\.\.\/autopilot'\n/m, ''], [/^  \/\*\* Nur für den E2E-Einstieg\. \*\/\n  exposeUnattendedStart\?[^\n]*\n/m, '']],
  'src/main/app/compose.ts': [[/^import \{ autopilotWiring \} from '\.\/autopilot-parts'\n/m, ''], [/, autopilot: \(\) => autopilot/, ''], [/  const \{ autopilot \} = own\(\n    autopilotWiring\([\s\S]*?parts\.exposeUnattendedStart\n    \)\n  \)\n/, ''], [/^      autopilot,\n/m, '']],
  'src/main/app/tray-parts.ts': [[/^import type \{ AutopilotState \} from '\.\.\/\.\.\/shared\/autopilot\/watch'\n/m, ''], [/^type Autopilot = Pick<AutopilotState, 'on' \| 'paused'>/m, 'type Autopilot = never']],
  'src/renderer/src/components/sessions/OverviewTop.vue': [[/^import AutopilotButton[^\n]*\n/m, ''], [/^\s*<AutopilotButton \/>\n/m, '']],
  'src/renderer/src/composables/use-environment-followers.ts': [[/^import \{ useAutopilotStore \}[^\n]*\n/m, ''], [/^\s*useAutopilotStore\(\),\n/m, '']],
  'src/renderer/src/stores/dialogs.ts': [[/^import type \{ AutopilotTab \}[^\n]*\n/m, ''], [/^  \| \{ kind: 'autopilot'; tab\?: AutopilotTab \| undefined \}\n/m, '']],
  'src/renderer/src/components/dialogs/EnvironmentDialogs.vue': [[/^const AutopilotDialog = [^\n]*\n/m, ''], [/^\s*<AutopilotDialog [^\n]*\n/m, '']]
}
for (const [file, list] of Object.entries(edits)) {
  let text = readFileSync(file, 'utf8')
  for (const [from, to] of list) text = text.replace(from, to)
  writeFileSync(file, text)
}
```

Ablauf der Probe:

```bash
git rm -q $(cat own33.txt) $(git ls-files tests/unit | grep -E "$OWNT")
# drei Typprüfungen → Stufe 1
node strip.mjs
# drei Typprüfungen → Stufe 2
grep -ohE '^[^( ]+\.(ts|vue|mts)\(' <ausgaben> | tr -d '(' | sort -u     # Dateien mit Fehlern
git reset --hard HEAD
```
