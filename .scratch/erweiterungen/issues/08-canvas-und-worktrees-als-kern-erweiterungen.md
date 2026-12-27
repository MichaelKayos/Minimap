---
stage: verify
---
# 08: Inbox, Canvas und Worktrees als Kern-Erweiterungen

**What to build:** Macht die Agent Inbox, Canvas und die Worktree-Verwaltung zu abschaltbaren Kern-Erweiterungen, einschließlich der Inhaltsarten der Felder, die sie beitragen. Die Inbox zieht hier um, nicht in 04: Der Spike ([02](02-spike-registries-aus-einer-liste.md)) fand sie zu verflochten, solange die Behälter aus [05](05-routen-und-zusammenbau-je-erweiterung.md) fehlen.

**Type:** task

**Blocked by:** 05, 07, 18

**Status:** ready-for-agent

Plan: [spec.md](../spec.md), [Architektur](../specs/architektur.md).

## Abnahmekriterien

- [x] Alle drei sind über die Liste registriert und in der Einstellungsseite abschaltbar; abgeschaltet erscheinen keine ihrer Seiten, Felder, Befehle oder Texte, und Board und Sessions laufen weiter.
  - Beleg: test · tests/unit/renderer/src/plugins/switched-slots.node.test.ts (Inbox, Worktrees, Canvas ab und an ohne Neustart) grün im Endlauf · 723171939
  - Beleg: test · E2E 16-minimap-einstellen/erweiterung-abschalten (Fake) grün · 6be2c25db
- [x] Inbox: Bereiche `inbox.*` und `inbox-access.*`, Seite (lazy, mit Filter), Befehle (auch `inbox-search`), Ribbon, Seitenleiste, Statusleiste, Suchquellen, Tray, Einstellungen und Texte kommen aus ihrem Eintrag; Kanäle, IDs und Einstellungsschlüssel bleiben; bestehende Unit- und E2E-Tests grün.
  - Beleg: test · tests/unit/main/ipc/plugins/inbox.test.ts, tests/unit/shared/plugins/inbox.test.ts, tests/unit/renderer/src/plugins/inbox.node.test.ts grün im Endlauf · 1a78c9f7d
  - Beleg: test · E2E (Fake) 176/176 · 6be2c25db
- [x] Entfernen des Inbox-Eintrags (und ihrer eigenen Dateien) entfernt Bereich, Routen, Seite, Befehle, Einstellungen, Texte, Ribbon, Seitenleiste, Statusleiste, Suchquellen und Tray, ohne eine fremde Datei unter `src/` zu ändern; Autopilot, Sessions und Beenden laufen weiter und bauen die Inbox nicht mehr auf (Probe im Test oder dokumentierter Lauf; Kriterium aus 02, dort bei der Inbox nicht erfüllt).
  - Beleg: befehl · Probe „Entfernen“ der Inbox: 0 fremde Dateien unter src/; außerhalb scripts/package/inbox-entry.mjs, tests/e2e/build/main.ts und 28 Tests mit Ersatz-Ports der Inbox (Lauf des Schreibers) · fac89da27
- [x] Inhaltsarten der Felder kommen aus `contributes.paneKinds` statt aus festen Schaltern; offene Felder einer abgeschalteten Erweiterung schließen mit einem Hinweis als Wort.
  - Beleg: test · tests/unit/renderer/src/plugins/leaving.node.test.ts; `paneKinds` der Canvas, Felder schließen mit Hinweis `extensions.panesClosed` (src/renderer/src/plugins/index.ts) grün im Endlauf · a85828d3e
- [x] Bestehende Tests grün; `npm run quality:change` ohne neuen Befund.
  - Beleg: befehl · Vitest aller Projekte grün, quality:change --base origin/main ohne Befund · 6be2c25db

## Comments

2026-12-17 (Orchestrator): angepasst an Spike 02 und Entscheidung des Nutzers: Die Inbox wird hier Kern-Erweiterung statt in 04. Blocker 05 (Behälter) und 07 (Schalter) genügen; 04 ist über 05 vorausgesetzt.

Die Worktrees speisen das Board: der Fall testet `provides`/`uses` (Q22).

2026-12-17 (Orchestrator): Blockiert zusätzlich durch 18 (Ribbon, Seitenleiste, Dienst für den Kern). Anleitung aus 05 für den Umzug der Inbox:
- Haupt: `src/main/app/inbox-lifecycle.ts` wird `src/main/ipc/plugins/inbox.ts` mit `provides` (createAppInbox, createInboxBackground, `scope.own`), `contributes` (das heutige Objekt an `contributions.add('inbox', …)`), `routes` (routeInbox, routeInboxAccess, routeInboxArtifacts, routeInboxExchange, routeInboxJobs aus all.ts); `composeInbox` aus compose.ts, Inbox-Felder aus `RouteDependencies` entfernen; `InboxPorts` nach `parts.ports`, Adapter in `pluginPortsOn` (host-parts.ts). Quit-Texte `dialogs.quit.inboxQuit`/`inboxClosing` in den Beitrag, `showInboxAttention`, `knownInboxSessions`/`isInboxSession` allgemein benennen.
- Renderer: Span `inbox-paused` → `statusItems`; `<li>` in SettingsFolder.vue → `folderSettings`; `useInboxStore`/`useInboxDelivery` → `followers`; `chatSource`/`chatTextSource` → `searchSources` (Dateien search/sources/chats.ts, chat-text.ts ziehen mit); `inbox-search` → uiCommands der Inbox mit `overview`, Eintrag aus `corePlaces` streichen; `hasPageFilter` → `pages: { inbox: { filter: true } }`; `use-native-options` (`inboxProfile.efforts`) Texte in den Kern-Katalog; `inbox()`, `openInboxAction`, `openInboxChat` aus use-sidebar-actions in ein Composable der Inbox.
- Tests: Inbox-Antworten aus fake-api.ts nach tests/web/plugins/inbox.ts (`defaults`), aus sample-data.ts als `sample`.

2026-12-17 (Orchestrator): Ergänzung aus 18 für den Umzug der Inbox:
- Daten: `ribbonAreas: { inbox: { title: (m) => m.<eigenerTeil>.area, icon: 'inbox', overview: true, page: 'inbox', before: 'workflows' } }`.
- Aus dem Kern streichen: `'inbox'` in `CORE_RIBBON_AREAS`/`WITH_OVERVIEW` (shared/ribbon-areas.ts), `PAGE_AREAS.inbox`, `AREA_STEPS.inbox`, `ICONS.inbox`, `RULES.inbox`, `AREA_ACTIONS.inbox`, `overviews.inbox`/`actions.inbox()` (use-sidebar-actions), Panel `#sidebar-panel-inbox`/`inboxList`/`focusers.inbox` (SidePanel.vue → `sidebarLists.inbox` mit `focusList()`), `'go-inbox'` in `coreAppMenuCommands` (entsteht aus den Daten neu), `menu.go.inbox` und `sidebar.ribbon.areas.inbox` in den eigenen Katalog, `'inbox'` aus `simplePages`.
- Zähler: `inboxNeeds`/`inboxUnread` aus `CountSources`, `inboxCount` aus `areaCounts`, Inbox-Felder aus `ribbonBadges`; dafür `ribbonCount.inbox`. Das `total` aus `stores/inbox-attention.ts` zieht in einen Store des Kerns (`attentionTotal({ sessions, plugins: slots.counts })`).
- Zustellung: `inboxAgentDelivery` in `contributes`, danach `inboxWriter` aus `RouteDependencies` entfernen.
- Tests: `tests/unit/shared/plugins/ribbon-areas.test.ts` erwartet `pluginRibbonAreas` leer – anpassen.

2026-12-17 (Orchestrator): Hinweis aus 07: Die Behälter des Rahmens (`followers`, `searchSources`, `statusItems`, `folderSettings`, `sidebarLists`, `ribbonCount`, Ribbon-Bereiche, `go-<bereich>`, `uiCommands`) werden nur einmal gelesen und folgen dem Schalter `disabledPlugins` noch nicht; `stoppedCommands` deckt nur das App-Menü ab. Für „Alle drei abschaltbar“ müssen sie dem Zustand aus `use-plugin-states.ts` folgen. Jede Kern-Erweiterung bekommt `title` und, wo sie Einstellungen hat, `settingLabels`.

2026-12-17 (Orchestrator): Teil 1 (Inbox) gebaut in Welle 10, Commits 1a78c9f7d, b95cd4feb, de2846417, 885172571, 9c49edb96, 523e0df32, 5a5d23a80. check:fast: Vitest 9670 grün; tsc, vue-tsc, oxlint einzeln grün; Lint-Tests 162; quality:change und fallow-Grenzen ohne Befund. Neue Behälter: `searchIcon` an Ribbon-Bereichen, `sessionOverviewItems`, `agentProfiles`. Angepasste Erwartungen in Tests, die die Kern-Erweiterungen aufzählen (ribbon-areas, ribbon-probe, plugin-areas, core-entries, slots, SettingsPage, plugin-area). **Probe „Entfernen“ der Inbox nicht erfüllt:** 5 fremde Dateien in src/main (`agent-inbox/delivery-turn.ts`, `handoff.ts`, `jobs.ts`, `mcp-write.ts`, `adapters/electron/inbox-notice.ts`) lesen den Katalog der Inbox; der Domain-Ordner `src/main/agent-inbox` lässt sich nicht mitlöschen, weil Workflows Agentenprofile daraus lesen (`readEditableInboxProfile`, `profileIdSchema`, `AgentProfile`). Frage an den Nutzer: Agentenprofile zum Kern oder zur Inbox. Reste mit Inbox-Namen im Kern: Quit-Texte, `runningInboxTurns`/`knownInboxSessions`, `isInboxSession`, `showInboxAttention`, Inbox-Hintergrund und `inboxCommand` im claude-provider, `readInboxCheckout`, Inbox-Adapter in host-parts. Tote Regel in scripts/lib/e2e-affected.mjs für `frame/SidebarInboxList`.

2026-12-17 (Orchestrator): **Entscheidung des Nutzers:** Agentenprofile gehören zum Kern. Modell (`profileIdSchema`, `AgentProfile`) und Lesen (`readEditableInboxProfile` u. ä.) ziehen in den Kern, denn Workflows und Autopilot nutzen sie auch ohne Inbox. Der Rest von `src/main/agent-inbox` und `src/shared/agent-inbox` zählt zur Inbox und geht beim Entfernen mit; die Texte, die diese Dateien lesen, bleiben im Katalog der Inbox. Danach die Inbox-Namen im Kern allgemein benennen (Quit-Texte, `runningInboxTurns`/`knownInboxSessions`, `isInboxSession`, `showInboxAttention`, Inbox-Adapter in host-parts, soweit sie nicht Ports der Inbox sind) und die Probe „Entfernen“ wiederholen. Als Teil 3 nach Teil 2 gebaut.

2026-12-17 (Orchestrator): Teil 2 gebaut in Welle 11, Commits 723171939, a85828d3e, 7eb54473c, 6206edca3, 5cb1dcc57. Alle Behälter des Rahmens folgen dem Schalter (Store `plugin-slots` je Erweiterung, `switchedFollowers`, `areaRuns`, `stoppedCommands` mit `go-<bereich>`). Canvas ist Kern-Erweiterung mit `paneKinds`; Probe „Entfernen“ der Canvas: 0 fremde Dateien unter src/ (fremde Tests: compose-routen.test.ts, preview.test.ts). check:fast: Vitest 9683 grün, 1 Zeitüberschreitung unter Last (WorkflowConfigDialog, einzeln 20/20); tsc, vue-tsc, oxlint einzeln grün; quality:change ohne neuen Befund; fallow-Grenzen ohne Befund. Offen: Worktrees (Produktentscheidung zum Umfang), Rückfrage vor dem Schließen von Canvas-Feldern mit ungespeicherten Änderungen.

2026-12-17 (Orchestrator): **Entscheidungen des Nutzers:**
1. Die Kern-Erweiterung „Worktrees“ umfasst nur die Verwaltung: Ribbon-Bereich `worktrees` mit Liste, Worktree-Ansicht (`{type:'worktree'}`), Suchquelle `worktrees`, Dialoge Aufräumen/Entfernen/Verwerfen, `go-worktrees`, `worktree-menu-commands`; die Einträge der Verwaltung ziehen aus `git` in einen Bereich `worktrees` mit unveränderten Kanälen. Anlegen von Worktrees für Sessions und Autopilot bleibt Kern; Hinweise im Board kommen als Beitrag. Der Satz „Die Worktrees speisen das Board: der Fall testet provides/uses“ gilt damit als Beitrag, nicht als `uses` des Kerns.
2. Canvas aus: Hat ein offenes Canvas-Feld ungespeicherte Änderungen, kommt vor dem Schließen dieselbe Rückfrage wie bei einer geänderten Datei; bricht man ab, bleibt die Canvas an.
Bau: Teil 3 (Profile in den Kern, Inbox-Namen im Kern allgemein, Rückfrage der Canvas, Probe „Entfernen“ der Inbox wiederholen), Teil 4 (Worktrees).

2026-12-17 (Orchestrator): Teil 3 gebaut in Welle 12, Commits 3314e5428, 6c48f005e, 915090c01, 07fbcb3fe, f21e2cd84, 57b083cd1, 6305ec705, 02b51f5d7, fac89da27, 62423958e. Agentenprofile in `src/shared/agent-profiles/` und `src/main/agent-profiles/`; Inbox-Namen im Kern allgemein (`closing`-Beitrag, `pluginSessions`/`isHiddenSession`, `showPluginAttention`, `backgroundTurns`, `managedMcpCommand`, `readSettledCheckout`, Port `systemNotice`); Rückfrage beim Abschalten der Canvas (nur im schaltenden Fenster); e2e-affected nachgezogen. **Probe „Entfernen“ der Inbox: 0 fremde Dateien unter src/**; außerhalb: `scripts/package/inbox-entry.mjs`, `tests/e2e/build/main.ts`; 28 fremde Tests mit Fake-Ports/Texten der Inbox. check:fast: Vitest 9758 grün; tsc, vue-tsc, oxlint einzeln grün; quality:change und fallow-Grenzen ohne Befund. Reste: verwaltete MCP-Konfiguration im claude-provider bleibt inbox-spezifisch (Server `inbox`, `MINIMAP_INBOX_TURN`).

2026-12-17 (Orchestrator): Teil 4 (Worktrees, nur Verwaltung) gebaut in Welle 13, Commits 328bca8fe, 1d9ed1d76, 3bfab155e, 83e669599, ef925554a, 66e4b0921. Neue Behälter `dialogs`, `ticketHints`, `worktreeView`; Vertragsbereich `worktrees` mit unveränderten Kanälen `git.*`; Anlegen, Vorbereiten, Liste und Diff bleiben Kern; `MenuItem.id` auf `CommandId | string` geweitet. Probe „Entfernen“ der Worktrees: 0 fremde Dateien unter src/. check:fast: Vitest grün nach Fix (9917 + 2648 gezielt); tsc, vue-tsc, oxlint einzeln grün; quality:change und fallow-Grenzen ohne Befund. **Damit ist 08 gebaut (Teile 1–4), Prüfung am Ende.**

2026-12-18 (Orchestrator): Übergabe in die Prüfspalte, 5 von 5 Kriterien abgehakt. Endergebnisse (lokal, Linux, seriell, HEAD 6be2c25db): format, typecheck (mit vue-tsc), oxlint und ESLint (in Teilen) sauber; quality:static sauber; quality:change --base origin/main ohne Befund; Vitest node 10042 (26 übersprungen), node-io 159, dom 4004, renderer-node 2927, ssr 167, clickdummy 44, lint 453; build mit Budget, build:e2e grün; E2E (Fake) 176/176. CI (Hilfszweig ci/erweiterungen-bau): Linux, macOS und ESLint grün; Windows grün, der Test des MCP-Server-Modus nach d705df8a7; letzter CI-Lauf 50238128742 auf 6be2c25db ganz grün (Linux, macOS, Windows mit MCP-Server-Modus, ESLint). Nicht gelaufen (Speicher): `npm run check` mit Coverage in einem Zug und `check:full` (gepackte Fuses). Flakes: preview-watch unter Windows (unverändert), Zeitpunkt der Zustellung der Inbox unter Windows (`delivery.test.ts`, im zweiten Lauf grün). Der Hinweis beim Schließen von Feldern einer abgeschalteten Erweiterung hat keinen eigenen Unit-Test (nur `leaving.node.test.ts` für die Rückfrage). Von Hand prüfen: Canvas mit offenem Feld abschalten (Rückfrage, Hinweis als Wort); Inbox abschalten bei laufendem Turn. Offene P2: Ein hängendes Fenster hält die Rückfrage der Canvas ohne Frist auf. Rest: verwaltete MCP-Konfiguration im claude-provider bleibt inbox-spezifisch.
