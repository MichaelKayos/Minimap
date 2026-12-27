# Stand im Code: Hauptbereich, Workspaces, Navigation (2026-12-20)

Lesekarte für den Plan „Tabs im Hauptbereich“, erstellt aus dem Checkout `8aac74c63`. Pfade relativ zur Wurzel.

## Ansichten

- `View` (`src/renderer/src/frame/view-history.ts:177-194`): `grid`, einfache Seiten (`archive|ended|studio|settings`, Plugin-Seiten wie Inbox, `<id>.<page>`; `pages.ts:16-27`), `review`, `costs`, `workflows`, `worktree`, `workContext`, `features`, `board`, `open{layout, via?}` (der Workspace), `detail{layout, via?, under?}` (Detailansicht, mit `under` Overlay), `starting`.
- `Frame` (`main-view.ts:296-301`): `{view, parked?, maximized?, paneCount}`. Es gibt höchstens **eine** Anordnung, gezeigt oder hinter einer Seite behalten (`parked`, `stores/view.ts:84-92`).
- Ein Weg: `navigate()` (`view-transitions.ts:79-125`) reduziert Schritte, fragt Wächter für abgehende Felder, `commit()` (`stores/view.ts:122-138`).
- Darstellung (`EnvironmentView.vue:161-179`): Raster, genau eine Seite (`MainPages.vue`), Start, `LayoutArea` (bleibt hinter einer Seite montiert, `inert`).

## Verlauf

- Eintrag = `View` (+ `reading`), höchstens 50, je Fenster im Speicher, nicht gespeichert; beim Wechsel der Umgebung geleert (`stores/view-history.ts:125-135`).
- Nur Wechsel des aktiven Feldes ersetzt den Eintrag; Workspace-Wahl setzt den Verlauf zurück (`workspace-library.ts:153`).
- Wiederherstellen mit `adoptIds` (`layout.ts:560`): vorhandene Felder behalten ihre ID.

## Workspaces

- Aktuelle Anordnung: `layouts.json`, je Umgebungspfad, `StoredLayout{root, active, durable?}` (`src/shared/contract/stored-layout.ts:24-44`), gedrosselt 500 ms.
- Gespeicherte Ansichten, Entwurf, aktive ID je Ordner, Vorlagen global: `workspace-library.json` (`src/main/windows/workspace-library.ts:8-19`, `src/shared/contract/workspace-library.ts`).
- Wechsel: `select(id)` → `switchWorkspace` → Plan mit `adoptIds` → Wächter → Commit; die aktive Ansicht merkt sich jede Änderung selbst (`stores/workspace-library.ts`).
- Umschalter `WorkspaceSwitcher.vue`, Mod+Shift+L; Liste in der Seitenleiste `SidebarWorkspaceList.vue`.

## Detailansicht gegen Feld

- Klick auf Kachel, Explorer, Session-Baum: **Detailansicht** (`use-item-detail.ts`, `FileExplorer.vue:69`), die Anordnung wird behalten (`openDetail`, `main-view.ts:347-358`). Weicht von `specs/felder.md` („Öffnen“) ab, das ein neues Feld vorsah; der Clickdummy gespeicherte-anordnungen (Entscheidung 4) hat das geändert.
- Teilen aus der Detailansicht macht sie zum Workspace (`arrangeFromDetail`, `main-view.ts:404`).

## Ribbon

- Klick auf einen anderen Bereich öffnet seine Übersicht im Hauptbereich (`use-ribbon-areas.ts:48-74`), Workspace → `library.openActive()`. Die Seitenleiste folgt dem Hauptbereich (`AppRibbon.vue:103-115`, `ribbon.ts:62-80`). Gewählter Bereich je Ordner in `sidebarTabs`.

## Terminals

- Jedes xterm einmal in `EnvironmentTerminals.vue`, per Teleport an genau ein Ziel (`targetOf`): rechte Seitenleiste, sonst Feld der **gezeigten** Anordnung (`paneOfTerminal`, `stores/view.ts:272-274`), sonst Kachel. Jedes Terminal-Feld hält eine WebGL-Fläche.
- Folge für Tabs: Hintergrund-Tabs können nicht einfach montiert bleiben; eine Session braucht genau ein Zuhause über alle Tabs.

## Kürzel

- Belegt: Ctrl+W (Fenster schließen), Mod+Shift+W (Feld schließen), Ctrl+Shift+T (neues Terminal), Alt+←/→ bzw. Cmd+[ ] (Zurück/Vor), Mod+Alt+Pfeil (Nachbarfeld), Mod+Shift+R/F/E/S/A/G/L/D/U/M/P/Y/N, Mod+N/P/S/K/F/0/, Mod+F6–F8 (`src/shared/commands.ts`, `src/shared/app-menu-commands.ts`).
- Frei in der App: Ctrl+Tab, Ctrl+1..9, Ctrl+T, Ctrl+PageUp/PageDown, Alt+Ziffer. Achtung: Ctrl+Taste ohne Shift geht im Terminal an die CLI (`terminal-keys.ts:121-128`); ein Tab-Kürzel braucht ein Abfangen wie `switchesPane`.

## „Keine Tabs“

- `issues/01-fenster-layout.md:52,63` (Variante „drei Spalten mit Tabs“ verworfen), `issues/36…:26`, `specs/felder.md:33,172`, `GLOSSARY.md` (Anordnung). Begründung nur: Raster und Wechsel-Kästchen decken mehrere Sessions ab. DESIGN.md: „no toolbars, tab strips or extra panels for their own sake“.
