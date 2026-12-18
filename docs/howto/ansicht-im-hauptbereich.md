# Ansicht im Hauptbereich

Der Hauptbereich zeigt genau eine `View` (user-interface/02); geändert wird sie nur über `navigate` im Store `src/renderer/src/stores/view.ts` (user-interface/10). Zurück und Vor merken sich jeden Wechsel von selbst. Dieses Rezept gilt für eine **Seite** statt des Rasters, wie das Archiv. Ein neuer Inhalt eines Feldes (neben Session und Datei) ist ein eigener Umbau und hier nicht beschrieben.

Vorhandene Stelle als Vorbild: die Liste „Archiv“ (`{ kind: 'archive' }`, Komponente `src/renderer/src/components/sessions/ArchiveList.vue`).

Gehört die Seite zu einer Kern-Erweiterung, steht sie in ihren Daten und ihrem Renderer-Teil statt hier: Rezept [Neue Kern-Erweiterung](neue-kern-erweiterung.md) (erweiterungen/03).

## Dateien in dieser Reihenfolge

1. `src/renderer/src/frame/pages.ts`: der Name in `simplePages`. Damit gibt es die Ansicht `{ kind: '…' }` (`View`), das Ereignis `{ type: 'page', kind }` (`ViewEvent`) und `page` im Store. Braucht die Seite eine Bedingung, wann Zurück und Vor sie noch zeigen dürfen (wie das Board): ein Eintrag in `resolvers` derselben Datei.
2. `src/renderer/src/components/frame/MainPages.vue`: die Komponente in der Tabelle `components`. Die Überschrift `h1` bekommt beim Erscheinen den Fokus, das Ereignis `back` führt zurück ins Raster; beides macht `MainPages.vue` für jede Seite ohne Angaben.
3. Komponente der Seite, etwa `src/renderer/src/components/sessions/ArchiveList.vue`; Überschrift als `h1`, Ereignis `back`.
4. Auslöser: ein Knopf, der `{ type: 'page', kind }` an `navigate` gibt; im Raster über das Ereignis `list` von `src/renderer/src/components/sessions/OverviewTop.vue`, das `src/renderer/src/components/sessions/SessionOverview.vue` schon ausführt.
5. Texte: `src/shared/i18n/de/environment.ts` und `src/shared/i18n/en/environment.ts` (Bereich passend wählen).

`EnvironmentView.vue`, `stores/view.ts`, `frame/main-view.ts`, `frame/view-history.ts` und `composables/use-view-history.ts` bleiben unberührt.

## Mit Eintrag unter „Gehe zu“

Zusätzlich das Rezept [Menübefehl mit Kürzel](menuebefehl-mit-kuerzel.md), Weg „Gehe zu“: `src/shared/app-menu-commands.ts`, `src/shared/i18n/de/menu.ts`, `src/shared/i18n/en/menu.ts`, `src/renderer/src/frame/go-commands.ts`; eine neue Art von Plan führt `goTo` in `src/renderer/src/composables/use-go-commands.ts` aus (app-rahmen/49, app-rahmen/51).

## Tests

- `tests/unit/renderer/src/frame/pages.node.test.ts` (Register, Bedingung für Zurück und Vor), `tests/unit/renderer/src/frame/main-view.node.test.ts` (Übergänge), `tests/unit/renderer/src/stores/view.navigate.node.test.ts` (Wächter, Eintritt und Austritt).
- Komponente unter `tests/unit/renderer/src/components/` mit `mountWithApp` aus `tests/unit/mount.ts`.

Dateien ohne Tests, nachgezählt am 10. Dezember 2026 (user-interface/10): 3 Pflicht (Schritte 1 bis 3), 4 mit eigenem Auslöser, 6 mit Texten (de und en sind zwei Dateien); eine Bedingung für Zurück und Vor kostet keine Datei mehr. Vorher (user-interface/02, nach den Feldern): 5 Pflicht, 8 mit Auslöser und Texten, 9 mit Bedingung in `use-view-history.ts`. Mit „Gehe zu“ kommen die vier Dateien des Menübefehls dazu (7 Pflicht), mit einer neuen Art von Plan `goTo` in `src/renderer/src/composables/use-go-commands.ts` (8), dazu die Liste in `tests/unit/main/menu/app-menu-items.test.ts`.
