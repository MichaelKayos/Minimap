# 169: Electron aus der Hülle in die Adapter; Kontextmenüs über einen Port

**What to build:** Electron aus der Hülle in die Adapter; Kontextmenüs über einen Port.

**Type:** task

**Blocked by:** [technik/168](168-compose-ohne-adapter.md)

**Status:** ready-for-agent

Plan: [Politur](../../technik/specs/politur.md), Paket 2.5, Größe L, Modell `opus`. Belege im [Review](../../../docs/review/foundation-review-2.md).

## Entwurf

Bezug: Review 5.2. **Was:** `windows.ts`, `attention-window.ts`, `menu.ts`, `window-state-store.ts` und der Teil von `diagnostics.ts`, der aufzeichnet, ziehen nach `adapters/electron/`. Ein Port `MenuHost.popup(page, einträge) → id` für Kontextmenüs; Funktionen bauen kein `Menu` mehr. `AppShell` bekommt `preferredLanguages()` und `workAreas()`. `MenuActions` und seine Eins-zu-eins-Zuordnung entfallen mit Paket 3.1.

## Abnahmekriterien

- [ ] Keine Datei außerhalb von `adapters/`, `app/` und `ipc/` importiert `electron`, auch nicht als Typ.
- [ ] `eslint-suppressions.json` hat höchstens sechs Einträge; jeder ist im Ticket begründet.
- [ ] Session-Menü und Eintrags-Menü sind Daten; ein Unit-Test prüft sie ohne Electron.

## Comments

- 2026-12-10, angelegt aus dem Plan Politur, Welle 2.
- 2026-12-10, umgesetzt (Branch `pol/technik-169`), Kriterien nicht abgehakt:
  - **Änderung.** Drei neue Ports: `ports/app-windows.ts` (`WindowHost`, `AppWindow`: Fenster nach der `id` ihrer Seite, `open`, `all`, `focused`, `ofPage`, `zoom`, `setDock`), `ports/menu-host.ts` (`MenuHost.popup(page, einträge) → Kennung`, dazu `setAppMenu`, `setEnabled`, `setChecked`, `popupAppMenu`; `MenuActions` und `MenuState` stehen jetzt dort, die Eins-zu-eins-Zuordnung bleibt bis Paket 3.1) und `ports/diagnostics.ts`. `AppShell` hat `workAreas()`, `ShellHost` hat `openFolder()` (legt den Ordner an; vorher `mkdir` in `menu.ts`). Nach `adapters/electron/` zogen, was Electron braucht: `windows.ts` (BrowserWindow, Rahmen, Schutz, Laden), `menus.ts` und `menu-template.ts` (vorher `menu/menu-template.ts`), `diagnostics.ts` und `diagnostics-prune.ts` (vorher `diagnostics/`, als Ganzes: Die Datei zeichnet nur auf), `title-bar.ts`, `app-page.ts`, `page-guards.ts` (`mayNavigate`, `denyWindowOpen`), `attention-dot.ts` (Punkt in der Taskleiste). In `windows/` bleibt, was die App mit ihren Fenstern tut (`windows.ts`, `attention-window.ts`, `window-state-store.ts`) über die Ports, ohne Electron. Session-Menü (`sessionMenuEntries`) und Eintrags-Menü (`entryMenuItems`) sind Daten (`PopupEntry`); `showSessionMenu` und `showEntryMenu` fragen `MenuHost.popup` und handeln nach der Kennung. `ipc/sender.ts` beschreibt `AppIpcEvent` selbst statt `IpcMainEvent` zu importieren. Nebenbei `commandNames` und `bypassDisclaimerArguments` aus dem CLI-Adapter nach `shared/claude/claude-cli.ts` (reine Werte), damit `claude-check.ts` und `new-session.ts` keinen Adapter mehr als Wert importieren.
  - **Abweichung vom Plan.** „Ziehen nach `adapters/electron/`“ heißt hier: der Electron-Teil zieht um, die Entscheidungen bleiben Funktionen. Ganz umziehen könnten `windows.ts`, `attention-window.ts` und `menu.ts` nicht, denn ein Adapter darf nur Ports und `shared` importieren (fallow), und sie brauchen `quit/leave`, `page/publish`, `page/page-health` und die Register. `window-state-store.ts` bleibt mit `AppShell.workAreas()` ohne Electron in `windows/`. `AppParts.windows` und `AppParts.menu` behalten ihre Form (Fake im Test des Zusammenbaus); neu sind `AppParts.menus` und `AppParts.diagnostics`.
  - **Zahlen.** Dateien mit `electron`-Import im Hauptprozess außerhalb von `adapters/`, `app/` und `ipc/`: vorher 9 (`windows/windows.ts`, `windows/attention-window.ts`, `windows/window-state-store.ts`, `menu/menu.ts`, `menu/menu-template.ts`, `menu/session-menu.ts`, `explorer/context-menu.ts`, `explorer/entry-menu.ts`, `diagnostics/diagnostics.ts`), nachher 0; dazu in `ipc/` vorher 1 (`sender.ts`, als Typ), nachher 0. Außerhalb des Hauptprozesses bleibt nur `src/preload/index.ts` (erlaubt). `eslint-suppressions.json`: vorher 19 Dateien mit 22 Unterdrückungen, nachher 6 Dateien mit 7; Deckel in `tests/lint/unterdrueckungen.test.ts` auf 6 und 7 gesenkt.
  - **Verbliebene Unterdrückungen, je mit Grund.** (1) `adapters/node-pty/win32/pty.ts`, `electron` (`utilityProcess`): Der PTY-Helfer unter Windows läuft als Hilfsprozess von Electron; das ist die Grenze des Adapters selbst, kein Fehler der Schichten. (2) `terminal/terminals.ts`, Adapter als Wert (`attachCommand` aus `adapters/claude-cli`): Terminals gehören zu Paket 2.6 (`SessionAccess`), das parallel läuft. (3) `sessions/index.ts` und (4) `sessions/session-list.ts`, Adapter als Wert (`pathPlatform` aus `adapters/platform`): ebenfalls Paket 2.6; der Weg ist `pathPlatformFor(platform.id)` aus `shared`. (5) `environment/open-environment.ts`, zweimal `node:fs` (`access`, `realpath`, `stat`): braucht eine Methode am Datei-Port für Ordner außerhalb einer Umgebung; nicht Teil dieses Pakets. (6) `diagnostics/logger.ts`, `node:fs`: Das Protokoll schreibt synchron in seine Datei, auch bei `uncaughtException`; ein Port dafür muss synchron bleiben und gehört in ein eigenes Paket.
  - **Geprüft.** `npm run typecheck`, `npm run lint` (mit `--prune-suppressions`), `npm run check:fast`, `npx vitest run --project node tests/unit/main tests/unit/shared/claude` (147 Dateien grün), Lint-Tests `grenzen`, `unterdrueckungen`, `luecken-der-regeln`, `zustand-auf-modulebene`, `pfade-im-buendel`, `npm run build`, `npm run budget`, `npm run quality:change -- --base feature/fundament` (keine neuen Befunde). Neue Tests ohne Electron: `tests/unit/main/menu/session-menu.test.ts`, `tests/unit/main/explorer/entry-menu.test.ts` (Daten), `tests/unit/main/menu/menu.test.ts` (Fake `MenuHost`); mit nachgebautem Electron `tests/unit/main/adapters/electron/menus.test.ts`. Der Test `grenzen.test.ts` erlaubt `WebContents`, `BrowserWindow`, `BaseWindow` nur noch in `app/` und `adapters/electron/`.
  - **Nicht geprüft.** Kontextmenüs, App-Menü, ☰-Menü, Zoom, Blinken, Plakette und Fensterlage von Hand in der laufenden App; kein `npm run check`, keine E2E (Regel der Welle). Nicht unter Windows und nicht unter macOS (Dock, Punkt in der Taskleiste, `utilityProcess`). Offen ist auch, ob Electron bei einem Kontextmenü ohne Wahl je etwas meldet: `popup` lässt das Versprechen dann offen (siehe `ports/menu-host.ts`).
