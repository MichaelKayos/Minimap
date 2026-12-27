---
stage: verify
---

# 09: Inbox-Fläche in die Gruppe umziehen

**What to build:** Der Abschnitt „MCP und Verbindungen“ der Inbox-Einstellungen (`InboxConnections.vue`) zieht als zugeklappter Abschnitt *Ohne laufende App (stdio)* in die Gruppe „MCP-Server“; die Inbox-Einstellungen behalten einen Verweis dorthin.

**Type:** task

**Blocked by:** 07

**Status:** ready-for-agent

Plan: [spec.md](../spec.md), Q12, Q14, Q19.

## Abnahmekriterien

- [x] `InboxConnections.vue` steht als Abschnitt *Ohne laufende App (stdio)* zuletzt in der Gruppe „MCP-Server“, ab Werk zugeklappt; Kopieren und Prüfen (`src/main/ipc/routes/inbox-access.ts`) arbeiten wie bisher.
  - Prüfung: standard · Bestehende Tests von `InboxConnections` und `inbox-access` bleiben grün; Komponententest für zugeklappt · manual
  - Beleg: test · tests/unit/renderer/src/components/mcp-server/SettingsMcpServer.test.ts „steht zuletzt und ist ab Werk zugeklappt; „Anzeigen“ zeigt die Beiträge, „Ausblenden“ klappt zu“ und „ohne Beitrag (die Inbox ist aus) fehlt der Abschnitt“; tests/unit/renderer/src/components/settings/SettingsMcpServerGroup.test.ts „zeigt die Beiträge der Erweiterungen zuletzt, zugeklappt; geht die Erweiterung aus, fehlt der Abschnitt“; tests/unit/renderer/src/plugins/switched-slots.node.test.ts (`stdioSettings` 1 → 0 mit dem Schalter); die Tests von `InboxConnections` in InboxProjectSetup.test.ts (Kopieren, Prüfen) grün, dazu „zeigt nur die MCP-Konfiguration; die Liste „Zugriffe“ bleibt in den Inbox-Einstellungen“; tests/unit/main/ipc/routes unberührt. Bilder `inbox-aus-*`, `inbox-stdio-*`, `inbox-stdio-lang-en-*`, `inbox-stdio-inbox-aus-*` (1280/700 px, gebauter Clickdummy).
- [x] Der Abschnitt `mcp` in `InboxSettings.vue` zeigt statt der Fläche einen Verweis, der die Seite Einstellungen bei der Gruppe „MCP-Server“ öffnet.
  - Prüfung: standard · Komponententest des Verweises · manual
  - Beleg: test · tests/unit/renderer/src/components/agent-inbox/InboxSettings.test.ts „statt der MCP-Konfiguration ein Verweis auf die Gruppe „MCP-Server“; die Liste „Zugriffe“ bleibt (Q28)“ und „der Verweis öffnet die Seite Einstellungen bei der Gruppe „MCP-Server““ (Seite `settings`, Sprung `mcp-server`). Bilder `inbox-inbox-verweis-*` und `inbox-weg-nach-verweis-1280` (Klick im gebauten Clickdummy: Fokus auf `settings-mcp-server-heading`).
- [x] Der stdio-Eintrag (`inbox --environment <ordner>`) bleibt nur zum Kopieren; er wird nie in eine Projektdatei geschrieben (Q12).
  - Prüfung: review · Review: kein Schreibweg für stdio-Einträge · manual
  - Beleg: review · `configuration` in src/main/ipc/routes/inbox-access.ts gibt den Eintrag nur als Text zurück; `InboxConnections.vue` kopiert ihn über `api.clipboard.writeText` und ruft sonst nur `inboxAccess.configuration`; der einzige Schreiber in Projektdateien (src/main/mcp-endpoint/project/, `mcp-json.ts`) baut nur `type: 'http'`-Einträge.
- [x] E2E-Journeys der Inbox, die die Fläche benutzen, folgen dem neuen Ort.
  - Prüfung: standard · Betroffene Journeys grün · manual
  - Beleg: review · Keine Journey benutzt die Fläche (Suche in tests/e2e und tests/web nach „MCP-Konfiguration“, „Konfiguration kopieren“, „Verbindung prüfen“, „MCP und Verbindungen“, `data-section=mcp`, `inboxAccess`: kein Treffer); nichts zu ändern, `tsc -p tests/e2e/tsconfig.e2e.json` grün.

## Comments

- 2026-12-18: Clickdummy abgenommen (02). Nur die MCP-Konfiguration (Kopieren, Prüfen) zieht um, die Liste „Zugriffe“ bleibt in den Inbox-Einstellungen (Q28). `InboxConnections.vue` rendert heute immer `InboxCommunicationSettings connections-only` mit und braucht eine Trennung.
- 2026-12-18: Gebaut im Lauf mcp-server, Prüfung am Ende. Commits d5518532b, 678e8b372, 4662747cd und der Ticket-Commit. Über die Grenze der Erweiterung: neuer Behälter `stdioSettings` im Renderer-Teil (`plugins/define.ts`, `frame/plugin-slots.ts`, Store `plugin-slots`); die Inbox trägt `InboxConnections.vue` bei (`plugins/inbox/index.ts`), `SettingsMcpServerGroup.vue` reicht die Beiträge der laufenden Erweiterungen an `SettingsMcpServer.vue`, der Abschnitt selbst ist `McpStdio.vue`. Kein Kern-Teil importiert die Inbox; geht sie aus, fehlt der Abschnitt ohne Neustart. `InboxConnections.vue` zeigt nur noch die MCP-Konfiguration (Überschrift jetzt `h4` unter dem `h3` des Abschnitts); die Liste „Zugriffe“ (mit der Herkunft „HTTP“ aus 05) bleibt unter „MCP und Verbindungen“ der Inbox-Einstellungen, darüber der Verweis „Zu den Einstellungen „MCP-Server““ (Q28). Clickdummy: Teleport und `texte.ts` weg (Texte im Katalog `mcpServer.sections.stdio`, `mcpServer.stdio`, `inbox.view.mcpSettings`), neu Zustand `#inbox-verweis` und Randfall `&inbox-aus`. Geprüft: Unit-Tests der Änderung und tests/unit/renderer/src/{components/settings,components/mcp-server,components/agent-inbox,components/frame,plugins,stores,composables}, tests/unit/shared/i18n, Projekt `clickdummy` (alle grün); `vue-tsc -p tsconfig.web.json` (mit Prototyp), `tsc -p tsconfig.node.json`, `tsc -p tests/e2e/tsconfig.e2e.json`; oxlint, ESLint, oxfmt auf den berührten Dateien; Lint-Tests feste-texte, gestaltung, grenze-der-werkbank, grenzen, kein-zustand-auf-modulebene, komponenten-ohne-schreiben, zone-der-erweiterungen; `npm run quality:change` ohne eingeführten Befund (übrig nur `agent-inbox/mcp.ts` aus 05). Bilder 1280/700 px aus dem gebauten Clickdummy ohne Seitenfehler. `npm run check`, E2E und `npm run live` nicht gelaufen (Speicher). Offen zur Prüfung: Der Abschnitt fehlt ganz, wenn keine Erweiterung etwas beiträgt (Inbox aus), statt es zu sagen; die Überschrift „MCP-Konfiguration“ wirkt kräftiger als die des Abschnitts darüber (wie im abgenommenen Clickdummy).
- 2026-12-18, Schlussprüfung vor der Übergabe (HEAD 21631e299, eine Schreiberin, seriell, NODE_ENV=test, MINIMAP_TEST_WORKERS=1): format:check, Typprüfung (node, web, e2e, scripts), oxlint, ESLint über alle Ordner (src, tests, scripts, packages, Wurzel), quality:static und quality:change ohne Befund; Vitest node 897 Dateien/10349 Tests (27 übersprungen), node-io 16/192, dom 509/4071, renderer-node 369/2935, ssr 31/167, clickdummy 5/44, lint 40/460; build, budget und build:e2e grün; E2E Stufe fake 180 von 182 im Lauf, die zwei Fehlschläge (jobs/02 ueber-den-session-baum, jobs/08 worktree-im-blick, beide ohne Bezug zum MCP-Endpunkt; parallel lief die Typprüfung einer anderen Session, der Speicher fiel auf 1,2 GB) einzeln wiederholt grün: Flakes. Live-Prüfung der Gruppe „MCP-Server“ (npm run live, eigenes Profil) bei 1280 und 700 px: kein Zustandswort abgeschnitten. Coverage (`npm test`) lokal nicht gemessen (Speicher), misst die CI. Main ist 119 Commits weiter; ein Merge hätte einen Konflikt in tests/e2e/run.mjs (PR #108), nicht gemergt. Von Hand zu prüfen: echte Clients (Claude Code, Codex, Gemini CLI) gegen den Endpunkt unter Windows und macOS; die Freigabe-Rückfrage von Claude Code für `.mcp.json`; der Hinweis zu `PWD` unter Windows (PowerShell, cmd); „Token erneuern“ mit zwei offenen Fenstern; Ablauf der Leerlauf-Frist nach 30 min. In die Prüfspalte (`stage: verify`), Status unverändert.
