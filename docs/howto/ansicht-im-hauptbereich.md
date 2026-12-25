# Ansicht im Hauptbereich

Der Hauptbereich zeigt genau eine `View` (user-interface/02); geändert wird sie nur über `navigate` im Store `src/renderer/src/stores/view.ts` (user-interface/10). Tabs, Felder und das Öffnen von Dateien haben eigene Stores daneben: `view-tabs.ts`, `view-panes.ts` und `view-open.ts` (oberflaechen-architektur/02). Zurück und Vor merken sich jeden Wechsel von selbst. Dieses Rezept gilt für eine **Seite** statt des Rasters, wie das Archiv. Ein neuer Inhalt eines Feldes (neben Session und Datei) ist ein eigener Umbau und hier nicht beschrieben.

Vorhandene Stelle als Vorbild: die Liste „Archiv“ (`{ kind: 'archive' }`, Komponente `src/renderer/src/components/sessions/ArchiveList.vue`).

Gehört die Seite zu einer Kern-Erweiterung, steht sie in ihren Daten und ihrem Renderer-Teil statt hier: Rezept [Neue Kern-Erweiterung](neue-kern-erweiterung.md) (erweiterungen/03).

## Dateien in dieser Reihenfolge

1. `src/renderer/src/frame/pages.ts`: der Name in `simplePages`. Damit gibt es die Ansicht `{ kind: '…' }` (`View`), das Ereignis `{ type: 'page', kind }` (`ViewEvent`) und `page` im Store. Braucht die Seite eine Bedingung, wann Zurück und Vor sie noch zeigen dürfen (wie das Board): ein Eintrag in `resolvers` derselben Datei.
2. `src/renderer/src/components/frame/MainPages.vue`: die Komponente in der Tabelle `components`. Die Überschrift `h1` bekommt beim Erscheinen den Fokus, das Ereignis `back` führt zurück ins Raster; beides macht `MainPages.vue` für jede Seite ohne Angaben.
3. Komponente der Seite, etwa `src/renderer/src/components/sessions/ArchiveList.vue`; Überschrift als `h1`, Ereignis `back`.
4. Auslöser: ein Knopf, der `{ type: 'page', kind }` an `navigate` gibt; im Raster über das Ereignis `list` von `src/renderer/src/components/sessions/OverviewTop.vue`, das `src/renderer/src/components/sessions/SessionOverview.vue` schon ausführt.
5. Texte: `src/shared/i18n/de/environment.ts` und `src/shared/i18n/en/environment.ts` (Bereich passend wählen).

`EnvironmentView.vue`, `stores/view.ts` und die Stores daneben, `frame/main-view.ts`, `frame/view-history.ts` und `composables/use-view-history.ts` bleiben unberührt (für eine Seite mit Angaben siehe unten).

## Seite mit Angaben

Eine Seite, deren Ansicht Angaben trägt, statt nur `{ kind }`: Vorbild sind die Kostenseiten (`{ kind: 'costs', scope? }`, kosten/06, 07; ohne `scope` die Übersicht, sonst Epic, Feature, Ticket, Session oder „Ohne Ticket“). Statt Schritt 1 und zusätzlich zu den Schritten 2 bis 5 ändern sich:

1. `src/renderer/src/frame/pages.ts`: der Name in `PageKind` und `isPage` statt in `simplePages`, der Typ der Angaben (`CostScope`) und das Feld in `PageView`. Was Zurück und Vor prüfen müssen, ob es die Seite noch gibt, steht als Frage in `PageFacts` (`ticketExists`, `sessionExists`) und als Eintrag in `resolvers` (`costs` mit `COST_SCOPES`). `headingFocusKey` nimmt die Angaben in den Schlüssel, damit die Überschrift auch beim Wechsel zwischen zwei Seiten derselben Art den Fokus bekommt. Lädt der Code der Seite erst beim Öffnen, meldet sie ihre Überschrift mit `usePageHeading` (`src/renderer/src/composables/use-page-heading.ts`, in `CostsHead.vue`); den Fokus setzt nur `MainPages.vue`.
2. `src/renderer/src/frame/main-view.ts`: das Ereignis mit den Angaben in `ViewEvent` (`{ type: 'costs'; scope? }`), sein Typ in `PageEvent` und seine Zeile in `PAGE_VIEWS`, die daraus die Ansicht baut.
3. `src/renderer/src/frame/view-history.ts`: die Ansicht mit ihren Angaben im Typ `View`; so merkt der Verlauf sie samt Angaben.
4. `src/renderer/src/composables/use-view-history.ts`: die Antworten auf die neuen Fragen in `PageFacts`, aus den Stores (`board.tickets`, `costs.data`); fehlt der Stand noch, gilt die Seite.
5. `src/renderer/src/stores/view-history.ts`: nur lesen. `previous` nennt die Ansicht, zu der Zurück führt; der Zurück-Link der Seite benennt sie damit (`src/renderer/src/costs/back-link.ts`), ohne Verlauf führt er eine Ebene hinauf.

Tests wie oben, dazu der Weg über mehrere Seiten mit Alt+← und dem Fokus auf der Überschrift in `tests/unit/renderer/src/components/frame/EnvironmentView.history.test.ts`.

## Mit Eintrag unter „Gehe zu“

Zusätzlich das Rezept [Menübefehl mit Kürzel](menuebefehl-mit-kuerzel.md), Weg „Gehe zu“: `src/shared/app-menu-commands.ts`, `src/shared/i18n/de/menu.ts`, `src/shared/i18n/en/menu.ts`, `src/renderer/src/frame/go-commands.ts`; eine neue Art von Plan führt `goTo` in `src/renderer/src/composables/use-go-commands.ts` aus (app-rahmen/49, app-rahmen/51).

## Tests

- `tests/unit/renderer/src/frame/pages.node.test.ts` (Register, Bedingung für Zurück und Vor), `tests/unit/renderer/src/frame/main-view.node.test.ts` (Übergänge), `tests/unit/renderer/src/stores/view.navigate.node.test.ts` (Wächter, Eintritt und Austritt).
- Komponente unter `tests/unit/renderer/src/components/` mit `mountWithApp` aus `tests/unit/mount.ts`.

Dateien ohne Tests, nachgezählt am 10. Dezember 2026 (user-interface/10): 3 Pflicht (Schritte 1 bis 3), 4 mit eigenem Auslöser, 6 mit Texten (de und en sind zwei Dateien); eine Bedingung für Zurück und Vor kostet keine Datei mehr. Vorher (user-interface/02, nach den Feldern): 5 Pflicht, 8 mit Auslöser und Texten, 9 mit Bedingung in `use-view-history.ts`. Mit „Gehe zu“ kommen die vier Dateien des Menübefehls dazu (7 Pflicht), mit einer neuen Art von Plan `goTo` in `src/renderer/src/composables/use-go-commands.ts` (8), dazu die Liste in `tests/unit/main/menu/app-menu-items.test.ts`.
