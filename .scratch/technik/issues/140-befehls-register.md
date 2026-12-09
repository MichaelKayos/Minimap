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

- [ ] Jeder Menüeintrag und jedes Kürzel der App hat eine `id` im Register.
- [ ] Das Menü der Session wird an einer Stelle beschrieben.
- [ ] `fallow dupes` meldet die fünf Klon-Gruppen nicht mehr.
- [ ] E2E-Stufen `fake`, `sprache` und `englisch` sind grün (Menütexte).
- [ ] `npm run check` grün.

## Comments

- 2026-12-08, angelegt aus dem Review `docs/review/foundation-review.md`, Abschnitt 5.2.
- 2026-12-09, Hinweis aus dem Review von `143`: Der Doc-Kommentar in `src/renderer/src/go-commands.ts:35` nennt noch „`canOpen` im Store“; `canOpen` liegt seit `143` in `session-facts.ts`. Beim Umbau von `go-commands.ts` mit berichtigen.
