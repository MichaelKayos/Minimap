# Menübefehl mit Kürzel

Das native Menü baut der Hauptprozess aus dem Befehls-Register in `src/shared` (user-interface/05, app-rahmen/49). Ein Eintrag in `appMenuCommands` (`src/shared/app-menu-commands.ts`) nennt Titel, Kürzel, Untermenü (`menu`), Abschnitt (`section`, zwischen zwei Abschnitten ein Strich), wann er wählbar ist (`enabled`, `visible`) und wer ihn ausführt: Mit `window: true` geht er als Ereignis `app.commandRequested` an das Fenster, in dem gewählt wurde; sonst führt ihn der Hauptprozess aus seiner Tabelle in `src/main/menu/menu.ts` aus. Die Vorlage für Electron (`src/main/adapters/electron/menu-template.ts`, Port `MenuHost` in `src/main/ports/menu-host.ts`) setzt jeden Eintrag von selbst in sein Untermenü; sie ordnet nichts einzeln zu. Die Kennung ist die `id` im nativen Menü und bleibt nach der Auslieferung gleich (Kopf von `src/shared/commands.ts`).

Beispiele: „Datei suchen“ (`file-search`, ans Fenster, ausgeführt in `src/renderer/src/stores/dialogs.ts`); „Gehe zu → Explorer“ (`go-explorer`, über `planGo`); „Ordner öffnen …“ (`open-folder`, im Hauptprozess).

Gehört der Befehl zu einer Kern-Erweiterung, steht er mit Platz (`before`) in ihren Daten statt hier: Rezept [Neue Kern-Erweiterung](neue-kern-erweiterung.md) (erweiterungen/03).

## Tasten

Eine Schreibweise: Accelerator von Electron, `Mod` ist Cmd unter macOS und Strg sonst (`'Mod+Shift+G'`). Unterscheiden sich die Systeme mehr, je System: `{ darwin: 'Command+O', other: 'Control+Shift+O' }`. Unter Windows und Linux Strg+Umschalt, wo Strg allein `claude` gehört (Kommentar oben in `src/shared/app-menu-commands.ts`); `menuLettersWithCtrlShift` gibt diese Buchstaben dem Terminal, ohne dass man etwas einträgt; ebenso `menuFunctionKeys` eine Funktionstaste ohne Zusatztaste (F1 für die Übersicht der Tastenkürzel), die xterm.js sonst als Escape-Folge an `claude` schickte. Strg+/ meiden: Das Terminal schickt dafür Strg+_, in Claude Code „Rückgängig“. `scope: 'app'` für Kürzel des App-Menüs. Tooltips nehmen das Kürzel aus `shortcutsFor(host).command(kennung)` in `src/renderer/src/menus/shortcuts.ts`.

## Weg ans Fenster (`window: true`), in dieser Reihenfolge

1. Register: Eintrag in `appMenuCommands` in `src/shared/app-menu-commands.ts` mit `title`, `keys`, `scope: 'app'`, `enabled` (etwa `inEnvironment`), `menu`, `section` und `window: true`. Das Ereignis und seine Prüfung (`v.picklist(windowCommandIds)` in `src/shared/contract/app.ts`) leiten sich daraus ab.
2. Titel: `src/shared/i18n/de/menu.ts` und `src/shared/i18n/en/menu.ts`.
3. Handler: wo der Befehl ausgeführt wird, `followCommands({ 'kennung': () => … })` aus `src/renderer/src/menus/window-commands.ts`, im Store in `follow()` (Vorbild `src/renderer/src/stores/dialogs.ts`) oder in der Komponente mit Abmelden (Vorbild `src/renderer/src/components/setup/ProjectSetup.vue`).

Für „Gehe zu“ (`menu: 'go'`) statt 1 und 3: `go('name', abschnitt, tasten)` im Register (Titel unter `menu.go`); `planGo` in `src/renderer/src/frame/go-commands.ts` meldet beim Übersetzen, was fehlt. Nur eine neue Art von Plan braucht dazu `goTo` in `src/renderer/src/composables/use-go-commands.ts`.

## Weg im Hauptprozess (ohne `window`)

1. und 2. wie oben, ohne `window`. 3. Handler in der Tabelle `commands` in `src/main/menu/menu.ts`; sie ist vollständig getypt (`Required<Handlers<MainCommandId, MenuContext>>`), ein fehlender Handler scheitert beim Übersetzen. Ein Eintrag mit Häkchen oder Untermenü bekommt dazu seine Angaben in `extras` in `src/main/adapters/electron/menu-template.ts`.

## Übersicht der Tastenkürzel

Ein Befehl mit Taste braucht einen Platz in der Übersicht: Eintrag in `commandPlaces` in `src/shared/key-overview.ts` (Rezept [Kürzel in der Übersicht](kuerzel-in-der-uebersicht.md)); sonst scheitern Typprüfung oder Test.

## Tests

- `tests/unit/shared/commands.test.ts`: Kürzel je System, jede Taste trifft ihren Befehl, keine zwei Befehle eines Bereichs teilen eine Taste, kein Kürzel der Oberfläche nimmt eine Taste des App-Menüs.
- `tests/unit/main/adapters/electron/menu-template.test.ts` (Eintrag, Kürzel, gesperrt ohne Umgebung; wer ihn ausführt) und `tests/unit/main/menu/app-menu-items.test.ts` (was `menu.ts` nachschaltet; feste Liste der Einträge mit `inEnvironment`).
- „Gehe zu“: `tests/unit/renderer/src/frame/go-commands.node.test.ts`. Im Test der Oberfläche: `api.emit('app.commandRequested', 'kennung')`.
- E2E: Eintrag über den Treiber klicken, `host.menu.clickId('kennung')` (`tests/e2e/support/driver.mjs`).

## Kürzel der Oberfläche (ohne Menüeintrag)

Ein Kürzel, das nur im Fenster gilt (etwa Strg+Umschalt+L für den Wechsel des Workspace): Eintrag in `uiCommands` in `src/shared/commands.ts` mit `keys` und `scope`, Titel im Katalog, und der Handler in `useKeys({ 'kennung': ({ target }) => … })` (`src/renderer/src/composables/use-keys.ts`). Der Handler prüft die Taste nicht selbst (Lint, `tests/lint/tasten-aus-dem-register.test.ts`); `false` heißt „nehme ich gerade nicht“. `useWindowKey` mit eigener Prüfung der Taste bleibt den Eingabefeldern in `ownWindowKeys` (`eslint.config.js`).

Dateien: vor app-rahmen/49 8 im Quelltext („Gehe zu“) bzw. 9 (eigenes Ereignis), dazu 1 Test mit fester Liste. Nachgezählt nach app-rahmen/49: **4** im Quelltext auf jedem Weg (Register, Titel zweifach, Handler; „Gehe zu“ mit einer neuen Art von Plan 5), dazu wie bisher 1 Test mit fester Liste (`app-menu-items.test.ts`, nur mit `inEnvironment`).
