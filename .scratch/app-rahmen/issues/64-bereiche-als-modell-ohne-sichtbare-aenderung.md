---
stage: verify
references:
  - .scratch/app-rahmen/specs/seitenleiste.md
  - .scratch/app-rahmen/prototype/seitenleiste/README.md
---

# 64: Bereiche als Modell, ohne sichtbare Änderung

**What to build:** Aus den vier Reitern der Seitenleiste (`SidebarTab`) werden die acht Bereiche des Ribbons als ein Modell in `src/shared`, mit „Gehe zu“-Befehl je Bereich. Gemerkte Reiter gelten ohne Verlust weiter; für den Nutzer ändert sich noch nichts.

**Type:** task

**Status:** ready-for-agent

## Ausgangslage

Plan: [`specs/seitenleiste.md`](../specs/seitenleiste.md), Entscheidungen 2, 14 und 16. Stand 2026-12-14:

- `SIDEBAR_TABS = ['explorer', 'sessions', 'worktrees', 'studio']` und `SidebarTab` stehen in `src/shared/contract/app.ts`. Verbraucher: `src/shared/settings.ts` (`sidebarTabs: perFolder(v.picklist(SIDEBAR_TABS))`), `stores/sidebar.ts` (`tabOf`, `setTab`, ohne gemerkten Wert `explorer`), `components/frame/SidePanel.vue` (`TABS`, `show`, `focusTree`, Tastatur im Umschalter), `composables/use-sidebar-drawer.ts` (`showSidebarTab`), `composables/use-go-commands.ts` und `frame/go-commands.ts` (`{ do: 'sidebarTab'; tab: 'explorer' | 'sessions' }`).
- Ein ungültiger Wert in `sidebarTabs` fällt beim Lesen still auf die Vorgabe zurück (F-091); eine Versionsmigration gibt es nicht. `docs/howto/gespeicherte-einstellung.md`: Schlüssel sind stabil, kein `v.transform`.
- „Gehe zu“ steht im Befehls-Register `src/shared/app-menu-commands.ts`: `go-features` (Mod+Shift+F), `go-explorer` (Mod+Shift+E), `go-sessions` (Mod+Shift+S). `GoCommand` entsteht aus den Schlüsseln von `menu.go` im Katalog (`src/shared/i18n/de/menu.ts`, `en/menu.ts`); `go(…)` verlangt heute ein Kürzel. Die Suche merkt sich Befehls-IDs als Text (F-107), sie dürfen sich nicht ändern.
- Inbox, Workflows, Worktrees, Studio und Workspace haben keinen Befehl unter „Gehe zu“ (F-065). Die Seiten öffnen heute über `use-sidebar-actions.ts` (`workspace`, `allSessions`, `features`, `workflows`, `inbox`).
- Im Glossar meint **Bereich** die Ordner unter `.scratch/`, mit _Avoid_ für jede andere Bedeutung (`GLOSSARY.md`, Eintrag **Feature**). Einen Eintrag **Ribbon** gibt es nicht.

## Was gebaut wird

1. **Modell in `src/shared`:** eine Liste der Bereiche in der Reihenfolge des Ribbons, mit IDs, die die alten Werte behalten: `workspace`, `sessions`, `features`, `inbox`, `workflows`, `explorer` (Dateien), `worktrees`, `studio`. Je Bereich, ob er eine Übersichtsseite im Hauptbereich hat (Workspace, Sessions, Feature Backlog, Inbox, Workflows, Studio) und welchen „Gehe zu“-Befehl. `SidebarTab` geht darin auf oder wird ein Alias, bis 65 den Umschalter abbaut.
2. **Gemerkter Bereich:** `sidebarTabs` bleibt der Schlüssel; das Schema nimmt alle acht Werte an. Alte Werte bleiben gültig und bedeuten dasselbe (`sessions`, der frühere Reiter „Work“, ist der Bereich Sessions; `studio` der Bereich Studio). Die Vorgabe bleibt in diesem Ticket `explorer`.
3. **Befehle:** `go-explorer`, `go-sessions` und `go-features` behalten ID und Kürzel; Mod+Shift+A (`go-nextNeedsYou`) und Mod+Shift+G (`go-backToGrid`) bleiben ebenso. Neu unter „Gehe zu“, ohne Kürzel: Workspace, Inbox, Workflows, Worktrees, Studio (Katalog de und en). Sie bekommen auch später keins (Entscheidung 16); erreichbar sind sie über „Gehe zu“ und die Suche, die die Befehle des Registers findet. `go(…)` lässt dafür ein Kürzel weg. `planGo` wählt den Bereich statt `tab: 'explorer' | 'sessions'`; bis 65 zeigen die neuen Befehle die Seite des Bereichs (Workspace, Inbox, Workflows, Studio) oder den Reiter (Worktrees, Studio).
4. **Glossar:** Eintrag **Ribbon** mit seinen Einträgen; der Doppelsinn von „Bereich“ ist aufgelöst (entweder ein eigenes Wort für die Einträge im Ribbon oder eine angepasste _Avoid_-Zeile bei **Feature**), Skill `domain-modeling`.

## Abnahmekriterien

- [x] Ein Modul in `src/shared` nennt die acht Bereiche in der Reihenfolge des Ribbons mit Übersichtsseite und Befehl; Unit-Test für Reihenfolge und Zuordnung
- [x] `settings.json` mit `sidebarTabs` je Ordner auf `explorer`, `sessions`, `worktrees` und `studio` liest sich unverändert (Unit-Test mit `fixtures/app-settings/settings-2026-12.json` oder einer neuen Fixture), die neuen Werte werden angenommen, ein fremder Wert fällt nur für seinen Ordner auf die Vorgabe (Unit-Test in `tests/unit/shared/settings.test.ts`)
- [x] Der Schlüssel `sidebarTabs` und die Befehls-IDs `go-explorer`, `go-sessions`, `go-features` bestehen unverändert; Mod+Shift+E, S und F tun dasselbe wie vorher (Unit-Test in `tests/unit/renderer/src/frame/go-commands.test.ts`)
- [x] „Gehe zu“ hat je einen Eintrag für Workspace, Inbox, Workflows, Worktrees und Studio, ohne Kürzel, mit Titel in de und en; der Hauptprozess baut das Menü daraus (bestehende Tests des Menüs grün)
- [x] Die Suche findet die fünf neuen Befehle unter ihrem Titel (Unit-Test der Quelle `search/sources/actions.ts`)
- [x] Sichtbar ändert sich nichts außer den neuen Einträgen unter „Gehe zu“: `SidePanel.test.ts`, `sidebar.test.ts`, `EnvironmentView.*.test.ts` und die E2E mit `sidebarTab(…)` (`tests/e2e/fake/support/shared.mjs`) bleiben grün
- [x] `GLOSSARY.md` hat einen Eintrag **Ribbon**, und „Bereich“ ist eindeutig
- [x] `npm run check` und `npm run quality:change` grün

## Comments
- 2026-12-14: gebaut in Welle 1 auf `feature/app-rahmen-seitenleiste` (3550d72ec, dd3abeb36), Prüfung am Ende. Offen bis zum Schluss: E2E mit `sidebarTab(…)`, `npm run check` und `quality:change`.
- 2026-12-14: Prüfung des Ganzen auf `feature/app-rahmen-seitenleiste` (nach Zusammenführen der Basis `feature/native-agent-sessions`): CI 49323744454/49323750121 grün (Typprüfung, ESLint, Unit-Tests, fallow mit Abdeckung, E2E fake/real/sprache auf Windows und macOS); `npm run quality:change -- --base origin/feature/native-agent-sessions` ohne neuen Fund. Drei Reviews (Spezifikation, Zusammenspiel, Standards), P0/P1 behoben. Von Hand prüfen: Bildschirm gegen Clickdummy Variante D, schmales Fenster, Tastaturwege.
