# Menübefehl mit Kürzel

Das native Menü baut der Hauptprozess aus dem Befehls-Register in `src/shared` (technik/140, Commit acf8dffc). Er führt den Befehl nicht selbst aus, sondern meldet ihn dem Fenster vorn als Ereignis. Was ein Befehl tut, steht in `src/main/menu/menu.ts`; die Einträge für Electron baut der Adapter `src/main/adapters/electron/menu-template.ts` hinter dem Port `MenuHost` (`src/main/ports/menu-host.ts`, technik/169).

Beispiele: „Gehe zu → Explorer“ und „Gehe zu → Sessions“ mit Strg+Umschalt+E/S (Commit e557e9b1, sessions/42, vor dem Register; heutige Dateien unten); „Datei suchen“ mit eigenem Ereignis `search.requested` (vorhandene Stelle).

## Gemeinsam, in dieser Reihenfolge

1. Kürzel: `src/shared/menu-keys.ts`, Name in `MenuCommand`, Taste in `CONTROL` (Windows, Linux) und unter `darwin`. Unter Windows und Linux Strg+Umschalt, wo Strg allein `claude` gehört (Kommentar oben in der Datei).
2. Titel: `src/shared/i18n/de/menu.ts` und `src/shared/i18n/en/menu.ts`.
3. Register: Eintrag in `appMenuCommands` in `src/shared/app-menu-commands.ts` mit `title`, `keys: menuKey('…')` und `enabled` (etwa `inEnvironment`). Die Kennung ist die `id` im nativen Menü.
4. Liste in `tests/unit/main/menu/app-menu-items.test.ts`: Der Fall „leitet die Einträge für Umgebung und Claude Code … ab“ nennt jede Kennung mit `enabled: inEnvironment`.

Tooltips mit Kürzel nehmen es aus `shortcutsFor` in `src/renderer/src/shell/shortcuts.ts`; dort ist nichts zu ändern.

## Weg „Gehe zu“ (Ereignis `go.requested` gibt es schon)

5. `src/shared/contract/go.ts`: Name in `GoCommand` und in `goCommands`. Kein neuer Eintrag im Vertrag, kein Zähler.
6. `src/main/adapters/electron/menu-template.ts`: `...goItem('…')` im Untermenü `go`.
7. `src/renderer/src/shell/go-commands.ts`: was `planGo` für den Befehl plant.
8. `src/renderer/src/components/frame/EnvironmentView.vue`: den Plan in `goTo` ausführen.

## Weg mit eigenem Ereignis (wie „Datei suchen“)

5. Vertrag: `requested: event('bereich.requested', nothing)` in der Datei des Bereichs, etwa `src/shared/contract/search.ts`.
6. `src/main/ports/menu-host.ts`: Feld in `MenuActions`; `src/main/adapters/electron/menu-template.ts`: `...item('kennung', onPage(actions.name))` im Untermenü.
7. `src/main/menu/menu.ts`: in `buildMenu` die Aktion `name: (page) => request(page, bereich.requested)`.
8. Oberfläche: `api.bereich.onRequested(…)` im Store, etwa `follow()` in `src/renderer/src/stores/dialogs.ts`.
9. Feld im Objekt `actions` in `tests/unit/main/adapters/electron/menu-template.test.ts`. (Den Zähler im Manifest-Test gibt es seit technik/172 nicht mehr.)

## Tests

- `tests/unit/shared/menu-keys.test.ts` (Kürzel je System), `tests/unit/main/adapters/electron/menu-template.test.ts` (Eintrag, Kürzel, gesperrt ohne Umgebung), `tests/unit/main/menu/app-menu-items.test.ts` (was `menu.ts` nachschaltet).
- „Gehe zu“: `tests/unit/renderer/src/shell/go-commands.test.ts`.
- E2E: Eintrag über den Treiber klicken, `host.menu.clickId('kennung')` (`tests/e2e/support/driver.mjs`).

Dateien: Weg „Gehe zu“ 8 im Quelltext, dazu 1 Test mit fester Liste. Eigenes Ereignis 9 im Quelltext (Schritte 1 bis 3 und 5 bis 8, Texte zweifach, `MenuActions` und Vorlage getrennt seit technik/169, bis Paket 3.1), dazu 1 Testdatei mit fester Liste (Menü); vor technik/172 kam der Zähler des Vertrags dazu.
