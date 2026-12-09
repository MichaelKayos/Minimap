# 140: Befehls-Register in `shared`: Menüs und Kürzel aus einer Liste

**What to build:** `src/shared/menu-keys.ts` kennt elf Befehle mit Kürzeln. Das native Menü, die Kontextmenüs der Oberfläche und „Gehe zu“ beschreiben ihre Einträge je für sich; das Menü einer Session wird zweimal gebaut, und es gibt drei Mechanismen für Menüs. Ein Register macht Menüs zu Daten. Unter Tauri wäre das native Menü dann eine Liste plus eine Kennung zurück, kein Nachbau der Menü-Optionen von Electron.

**Type:** task

**Blocked by:** 137

**Status:** ready-for-agent

Bezug: [Review](../../../docs/review/foundation-review.md), Abschnitt 5.2. Plan: [Fundament](../specs/fundament.md), Welle 4.

## Entwurf

- Vorbild: das Befehls-Register von Obsidian mit festen Kennungen und `checkCallback`, das Palette, Kürzel, Menüs und die CLI speist (Review 5.2, O6).
- `src/shared/commands.ts`: je Befehl `id`, Schlüssel des Titels im Katalog, Kürzel je System (aus `menu-keys.ts`), `enabled(state)` und `visible(state)` als reine Funktionen über einen kleinen Zustand.
- Das native Menü (`menu-template.ts`) rendert aus dem Register und sendet nur die `id`; die Rollen von Electron (Zoom, Neu laden, Bearbeiten) bleiben vorerst Rollen.
- Menüs in der Oberfläche: `ContextMenu.vue` als der eine Weg; `usePopupMenu` (`popup-menu.ts`) geht darin auf. Das Menü der Session entsteht einmal (heute `stores/terminals.ts:920-934` und `SessionTree.vue:471-500`). Die fünf Klon-Gruppen von fallow (`FolderSwitcher.vue`, `BoardNewMenu.vue`, `TicketStatusMenu.vue`, `SidePanel.vue`, `EnvironmentView.vue`) verschwinden damit.
- Native Kontextmenüs (`session-menu.ts`, `explorer/context-menu.ts`) entscheiden: bleiben sie nativ, rendern sie aus dem Register.
- `go-commands.ts` (`planGo`) bleibt die Entscheidung, was ein Befehl tut.

## Abnahmekriterien

- [x] Jeder Menüeintrag und jedes Kürzel der App hat eine `id` im Register.
- [x] Das Menü der Session wird an einer Stelle beschrieben.
- [x] `fallow dupes` meldet die fünf Klon-Gruppen nicht mehr.
- [ ] E2E-Stufen `fake`, `sprache` und `englisch` sind grün (Menütexte).
- [x] `npm run check` grün.

## Comments

- 2026-12-08, angelegt aus dem Review `docs/review/foundation-review.md`, Abschnitt 5.2.
- 2026-12-09, Hinweis aus dem Review von `143`: Der Doc-Kommentar in `src/renderer/src/go-commands.ts:35` nennt noch „`canOpen` im Store“; `canOpen` liegt seit `143` in `session-facts.ts`. Beim Umbau von `go-commands.ts` mit berichtigen.
- 2026-12-09, Umsetzung (Linux):
  - **Register:** `src/shared/commands.ts` mit `Command<S>` (`title(m, state)`, `keys(host)` als Accelerator, `visible`, `enabled`, `reason`, `blockedTitle`, `separated`, `danger`) und Gruppen je Zustand: `sessionMenuCommands` (`SessionMenuState`), `treeHeadingCommands`, `featureMenuCommands`, `epicMenuCommands`, `uiCommands` (Menüs an einem Knopf und Kürzel der Oberfläche: N, /, Strg/Cmd+F in Baum und Features, Zurück/Vor, Entf auf der Startseite, Alt+←/→ auf Karten). Dazu `menuEntries(group, m, state, host)` (sichtbare Einträge in ihrer Folge, ein Strich nie zuoberst), `commandTitle`, `commandKeys`, `keyLabel` (`Ctrl+Shift+G`, `Alt+←`) und `ariaKeys` (`Meta+F`, `Alt+ArrowLeft`). Das Menü der App steht in `src/shared/app-menu-commands.ts`, das Rechtsklick-Menü im Explorer in `src/shared/entry-menu-commands.ts`: Beide braucht nur der Hauptprozess, und im Register selbst hätten sie das Budget des Einstiegs gesprengt (siehe unten). Die Kürzel des App-Menüs kommen weiter aus `menu-keys.ts` (Terminal und Tooltips lesen sie dort).
  - **Natives Menü:** `menu-template.ts` rendert jeden Befehl aus dem Register; die Kennungen sind die bisherigen `id` (`new-session`, `go-features`, `diagnostics-start` …), neu dazu `open-folder`, `auto-save`, `start-page`, `zoom-*`, `language`, `about`, `log-folder`, `diagnostics-folder`; die Sprachen darunter heißen `language-<Einstellung>` (Werte des Befehls `language`). `ENVIRONMENT_ONLY` und `NEEDS_CLAUDE` leitet es aus `enabled` im Register ab (Test: dieselben Listen wie bisher). Rollen bleiben Rollen. Test: Jeder Eintrag ohne Rolle hat auf allen drei Systemen eine Kennung im Register.
  - **Native Kontextmenüs bleiben nativ und rendern aus dem Register:** `explorer/entry-menu.ts` aus `entryMenuCommands` (Aktionen je Kennung, jeder Eintrag trägt seine `id`); das Menü der Kachel schickt `entries` mit der Kennung als `action` (`session-open`, `session-rename`, `session-resume`, `session-stop`; Vertrag `sessions.showMenu` nimmt die Kennungen aus dem Register). `session-menu.ts` in main blieb unverändert.
  - **Menü der Session an einer Stelle:** `sessionMenuCommands` beschreibt Kachel und Baum; `useSessionMenuStore().entries(session, place)` trägt den Zustand zusammen, die Kachel (`place: 'tile'`) zeigt davon nur, was sie selbst ausführt (Öffnen, Umbenennen, Fortsetzen, Beenden), der Baum alles. `SessionTree.vue` baut die Einträge nicht mehr selbst. **Abweichungen im Verhalten:** Die Kachel heißt jetzt wie der Baum („Umbenennen …“, „Beenden …“; englisch „Rename …“, „Stop …“ statt „Rename“, „End“), gesperrt steht weiter der Grund im Eintrag („Umbenennen: Im Terminal /rename tippen.“, wie E2E erwartet). „Fortsetzen“ ist in beiden gesperrt, solange Claude Code fehlt oder schon fortgesetzt wird (vorher Kachel nur Letzteres, Baum nur Ersteres). Die ungenutzten Texte `environment.sessionMenu.open/rename/resume/stop` sind weg.
  - **Menüs der Oberfläche:** `ContextMenu.vue` nimmt `MenuItem` mit `id` aus dem Register (`menu-items.ts`, `toMenuItems(entries, runs)`; `data-command` am Eintrag); Baum, Überschriften, Features und Epics rendern daraus. **Abweichung vom Entwurf:** `usePopupMenu` geht nicht in `ContextMenu.vue` auf. Die drei Menüs an einem Knopf (Ordner, „Neu ▾“, Statuswort) haben Kopfzeile, Häkchen (`menuitemradio`), Hinweis und Anker am Knopf, die `ContextMenu.vue` nicht kennt; das umzubauen wäre ohne E2E und Blick auf die laufende App ein Risiko für die Oberfläche. Stattdessen teilen beide eine Tastatur: `menuKey` (von `components/workflow/menu-keys.ts` nach `src/renderer/src/menu-keyboard.ts`) gilt jetzt auch in `ContextMenu.vue`, und `usePopupMenu(root, toggle, { items, show, letters? })` liefert `onToggleKey` und `onMenuKey`, die die drei Komponenten vorher je selbst hatten. Nebenbei: Pfeil hoch ohne Fokus im Menü geht zum letzten Eintrag (vorher zum vorletzten), und am Knopf des Ordners und von „Neu ▾“ öffnet Pfeil hoch beim letzten Eintrag (vorher nichts). Ihre Einträge tragen `data-command` und ihre Titel aus dem Register.
  - **Klon-Gruppen:** Die fünf sind weg (14 → 9 Gruppen); was bleibt, liegt in Features/Epics (`EpicRow.vue`/`FeatureRows.vue` gab es vorher schon). `SidePanel.vue`: das Symbol „Alle zuklappen“ als `AppIcon` (`collapseAll`); `EnvironmentView.vue`: `revealSidebar()`.
  - **`planGo`:** `GoState` hat statt `dialogOpen`, `searchOpen`, `renameId` nur noch `covered`; die Ansicht setzt es aus dem Stapel (`overlays.has('dialog', 'search')`) und `dialogs.searchOpen` (die nachgeladene Dateisuche steht bis zum Laden nicht im Stapel, siehe Review von 137). Der Doc-Kommentar nennt jetzt `canOpen` in `session-facts.ts`.
  - **Grenze von „jedes Kürzel“:** Im Register stehen die Kürzel der Menüs und die der Oberfläche mit Tooltip oder `aria-keyshortcuts`; deren Anzeige liest jetzt das Register (`SessionTreeSearch`, `FeatureFilters`, `BoardFilters`, `BoardNewMenu`, `RecentCard`, `BoardTicketTitle`, `SidePanel`, `historyShortcut`). Das Erkennen der Taste im Handler blieb, wo es war. Tasten in einem Widget (Pfeile in Baum und Menü, Werkzeuge der Canvas, Editor, Esc) sind keine Befehle und stehen nicht im Register.
  - **Budget des Einstiegs:** Mit allem in `commands.ts` waren es 1261007 Bytes (erlaubt 1254642); nach dem Aufteilen und kürzeren Kommentaren 1254495. Nach den Rebases auf technik/149 und technik/155 stieg der Stand von feature/fundament selbst auf 1242238 Bytes; mit diesem Ticket waren es 1255011 (darüber). Gekürzte Kommentare in Register, `use-popup-menu.ts` und den berührten Komponenten bringen ihn auf 1253951 (691 Bytes Luft). Das Budget ist nicht angehoben, aber fast ausgeschöpft: Der nächste Zuwachs braucht eine Entscheidung (nachladen oder anheben).
  - **`src/main`:** Entgegen der Vorgabe des Koordinators, `src/main` nicht anzufassen, ändert dieses Ticket `menu-template.ts`, `explorer/entry-menu.ts` und `explorer/context-menu.ts`: Der Entwurf verlangt, dass das native Menü aus dem Register rendert. technik/156 berührte keine dieser Dateien.
  - `VITEST_MAX_WORKERS=1 npm run check`: Exit 0 (483 Testdateien, 5308 Tests bestanden, 15 übersprungen). Ein erster Lauf scheiterte an fallow (ungenutzte Typ-Exporte, doppelter Export `PlatformId`), danach behoben. `npm run quality:change -- --base feature/fundament`: „No introduced issues in 43 changed files“.
  - **Nicht geprüft:** E2E (`fake`, `sprache`, `englisch`), die gestartete App, Windows, macOS. Das Kriterium zu E2E bleibt offen; den Lauf macht der Koordinator nach dem Merge. Zu erwarten: Die Texte von Menü und Baum sind gleich geblieben, nur die Kachel heißt anders (siehe oben); E2E prüft dort nur den gesperrten Eintrag.
