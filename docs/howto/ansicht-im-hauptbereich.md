# Ansicht im Hauptbereich

Der Hauptbereich zeigt genau eine `View` (technik/136, Commit df0c62e2). Zurück und Vor merken sich jede `View` von selbst.

Vorhandene Stelle als Vorbild: die Liste „Archiv“ (`{ kind: 'archive' }`, Komponente `src/renderer/src/components/sessions/ArchiveList.vue`). Sie kam mit Commit 0f115b3f (Ticket 37), damals noch ohne `View`; die Dateien unten sind der heutige Weg.

## Dateien in dieser Reihenfolge

1. `src/renderer/src/frame/view-history.ts`: Fall im Typ `View`, etwa `| { kind: 'archive' }`.
2. `src/renderer/src/frame/main-view.ts`: Ereignis in `ViewEvent` (oder ein vorhandenes wie `{ type: 'list'; kind }` erweitern) und der Fall in `next`.
3. `src/renderer/src/stores/view.ts`: ein `computed`, das sagt, ob die Ansicht zu sehen ist (Vorbild `list`), und im `return` des Stores.
4. Komponente der Ansicht, etwa `src/renderer/src/components/sessions/ArchiveList.vue`; Überschrift als `h1`, Ereignis `back`.
5. `src/renderer/src/components/frame/EnvironmentView.vue`, vier Stellen (Vorbild `list`):
   - Import und Einbau im Template neben `ArchiveList`, mit `v-if` auf den Store und `v-show="!fullscreen"`;
   - `overviewHidden` und `place`: die Übersicht ausblenden, solange die Ansicht steht;
   - eine Funktion zum Öffnen (Vorbild `showSessionList`: `workflow.close()`, dann `mainView.dispatch(…)`) und `leaveList`/`backToGrid` für den Rückweg;
   - Fokus auf die Überschrift (Vorbild `watch(list, …)`).
6. Auslöser, etwa ein Knopf mit Ereignis in `src/renderer/src/components/sessions/OverviewTop.vue`.
7. Texte: `src/shared/i18n/de/environment.ts` und `src/shared/i18n/en/environment.ts` (Bereich passend wählen).

Braucht die Ansicht eine Bedingung, wann Zurück und Vor sie noch zeigen dürfen (wie Board oder Datei): `resolves` in `src/renderer/src/composables/use-view-history.ts`.

## Mit Eintrag unter „Gehe zu“

Zusätzlich das Rezept [Menübefehl mit Kürzel](menuebefehl-mit-kuerzel.md), Weg „Gehe zu“: `src/shared/menu-keys.ts`, `src/shared/app-menu-commands.ts`, `src/shared/i18n/de/menu.ts`, `src/shared/i18n/en/menu.ts`, `src/shared/contract/go.ts`, `src/main/adapters/electron/menu-template.ts`, `src/renderer/src/frame/go-commands.ts`; ausgeführt wird der Plan in `src/renderer/src/components/frame/EnvironmentView.vue` (`goTo`).

## Tests

- `tests/unit/renderer/src/frame/main-view.test.ts` (Übergänge), `tests/unit/renderer/src/frame/view-history.test.ts`, `tests/unit/renderer/src/stores/view.test.ts`.
- Komponente unter `tests/unit/renderer/src/components/` mit `mountWithApp` aus `tests/unit/mount.ts`.

Dateien ohne Tests: 5 (Schritte 1 bis 5) bis 8 (mit eigenem Auslöser und Texten). Mit „Gehe zu“ 12 bis 15 (die fünf Pflichtdateien, sieben für den Menübefehl, Auslöser und Texte je nach Fall), dazu die Liste in `tests/unit/main/menu/app-menu-items.test.ts`.
