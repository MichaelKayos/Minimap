---
stage: verify
---
# 28: Menü, Kürzel und Statuswort für Nutzer-Erweiterungen

**What to build:** Befehle einer Nutzer-Erweiterung stehen nicht nur in der Suche. Sie stehen auch im App-Menü, tragen Tastenkürzel und erscheinen in der Übersicht der Kürzel, erklärt im Manifest. Dazu bekommt jede Nutzer-Erweiterung einen Eintrag in der Statusleiste: ein Wort aus ihrem Katalog. Erster Teil der Behälter für Nutzer-Erweiterungen, abgespalten aus dem Review der Erweiterungs-Architektur vom 18. Dezember 2026 (Befund 3); der zweite Teil ist [29](29-ribbon-seitenleiste-und-einstellungsabschnitt-fuer-nutzer-erweiterungen.md).

**Type:** task

**Blocked by:** 19, 25, 26, 37

**Status:** claimed

Plan: [spec.md](../spec.md) (Q8, Q13, Q17, Q19, Q24, Q27), [Architektur](../specs/architektur.md) §5 (Behälter „Befehl“ und „Statuseintrag“), `src/shared/extension-api/manifest.ts:102-127`, `src/shared/plugins/define.ts:25-43` (`PluginMenuCommand`), `src/shared/plugins/registry.ts` (`menuCommandsOf`, `overviewPlacesOf`, `inMenuOrder`), `src/renderer/src/components/frame/EnvironmentStatusBar.vue`.

## Entscheidungen

Vom Nutzer am 2026-12-18 abgenommen. Befunde am Code tragen Pfad und Zeile.

1. Befund am Code: Ein Befehl im Manifest hat nur `title` (`manifest.ts:104`). Der Store zeigt Befehle und Seiten nur in der Suche (`actions`, `src/renderer/src/stores/user-extensions.ts:234-252`). Die Statusleiste kennt von Nutzer-Erweiterungen nur das Wort des abgesicherten Starts (`EnvironmentStatusBar.vue:82`). Ticket 18 hat die Behälter für Ribbon und Seitenleiste nur für Kern-Erweiterungen gebaut (Daten `ribbonAreas`, Renderer `sidebarLists`, `ribbonCount`).
2. Teilung von „Behälter für Nutzer-Erweiterungen“ in zwei Tickets: 28 hat Daten im Manifest und eine kleine Funktion der API, ohne Vue-Komponenten des Bündels. 29 setzt Komponenten des Bündels in Behälter, die erst beim ersten Gebrauch laden. So lässt sich 28 ohne die Fragen zum Laden von Komponenten abnehmen.
3. Abweichung vom Schnitt des Reviews: Menü, Kürzel und Statuswort sind Beiträge, die sich addieren; keine Fähigkeit ist betroffen. Nach dem Review der Pläne (2026-12-18) wartet 28 trotzdem auf 19, 26 und 37: die gemeinsame Registerfunktion des Hauptprozesses (19), die Naht `userSlotsOf` (26) und `pluginSwitches` (37).
4. Ein Befehl im Manifest bekommt die Felder von `PluginMenuCommand`, die Daten sind: `keys` (`KeySpec`), `menu` (`AppSubmenu`: `file`, `view`, `go`, `diagnostics`, `help`), `section`, `before`, `overview: { area, before? }`. `enabled` und `window` sind Code und bleiben weg. Die ID bleibt `<id>.<befehl>`, stabil für die CLI (Q24). Ausführen lädt das Bündel beim ersten Mal (Q17, `lazyExtension`).
5. Was gilt, wenn ein Kürzel einer Nutzer-Erweiterung mit einem des Kerns oder einer anderen Erweiterung kollidiert? **Entschieden (Nutzer, 2026-12-18):** (a) Der Kern gewinnt, dann die frühere Erweiterung in der Folge Nutzerdaten → Ordner (Q16). Das Kürzel der späteren gilt nicht, und ihr Eintrag in der Liste der Erweiterungen nennt das als Wort. Verworfen: (b) ein ungültiges Manifest, weil es eine Erweiterung kaputt machte, sobald der Kern ein Kürzel dazu nimmt; (c) Umbelegen durch den Nutzer.
6. Statuswort: Das Manifest erklärt `contributes.status: { words: ['<schlüssel>', …] }`, Schlüssel aus dem eigenen Katalog. Die API v1 bekommt `status.set(word | undefined)` für Haupt- und Renderer-Teil. Ein Eintrag je Erweiterung, ohne Farbe, ohne Klickziel außer der Liste der Erweiterungen (Q13). Vor dem ersten Gebrauch steht kein Wort (Q17).
7. Darf das Statuswort einer Erweiterung den Code beim Start der App laden, damit das Wort von Anfang an stimmt? **Entschieden (Nutzer, 2026-12-18):** (a) nein, Q17 gilt. Wer ein Wort ab Start braucht, ist ein Fall für einen späteren Auslöser über Ereignisse (Ticket 19, lazy Aktivierung). Verworfen: (b) `activation: 'startup'` im Manifest.

## Abnahmekriterien

- [x] Das Manifest nimmt `keys`, `menu`, `section`, `before` und `overview` je Befehl an; ein unbekanntes `before` oder `menu` liefert `invalid-manifest` mit Pfad. Prüfweg: Unit-Test in `tests/unit/shared/extension-api/manifest.test.ts`; `validate_manifest` meldet dieselben Pfade.
- [x] Ein Befehl mit `menu` steht im App-Menü an seinem Platz, mit Titel aus dem eigenen Katalog in der Sprache der App (Englisch als Rückfall, Q19). Abgeschaltet oder nicht vertraut fehlt er, ohne Neustart. Prüfweg: Unit-Test über `menuCommandsOf`/`inMenuOrder` mit einer Probe über `manifestToPlugin`; E2E-Journey für Menü und Abschalten.
- [x] Ein Befehl mit `keys` löst über das Kürzel aus und lädt das Bündel beim ersten Mal. Er steht in der Übersicht der Kürzel unter `overview.area`. Kollisionen folgen Entscheidung 5; das Wort für das nicht geltende Kürzel steht im Katalog de und en. Prüfweg: Unit-Test im Projekt `renderer-node` für Kollision und Übersicht; Lint `feste-texte`; Komponenten-Test für das Auslösen.
- [x] `status.set` setzt das Wort der Erweiterung in der Statusleiste, mit Text aus dem eigenen Katalog. Ein Wort, das das Manifest nicht unter `contributes.status.words` nennt, ist `unknown-word`. Abschalten nimmt den Eintrag weg. Vor dem ersten Gebrauch steht kein Wort, und kein Statuswort lädt das Bündel beim Start (Entscheidung 7). Prüfweg: Unit-Test der API in `tests/unit/shared/extension-api/`; Komponenten-Test von `EnvironmentStatusBar.vue`.
- [x] Die Statusleiste zeigt höchstens ein Wort je Erweiterung, ohne eigene Farbe; Screenreader lesen es mit `lang` der Sprache, in der es steht. Prüfweg: Komponenten-Test, der Klasse und `lang` prüft.
- [x] `docs/erweiterungs-api.md`, die Vorlage unter `packages/extension-api/template/`, die Typen des Pakets und `docs/breaking-changes.md` nennen die neuen Felder und `status.set`. Prüfweg: Grep nach `status.set` und `keys` in diesen Dateien; `tests/lint/typenpaket.test.ts` grün.

## Plan

Stand 2026-12-18, Planungs-Subagent, am Code geprüft; Review der Pläne am 2026-12-18 eingearbeitet. Folge der Umsetzung (spec.md, Lieferstufen): 25 → 37 → 19 → 26 → 27 ∥ 33 → 35 → **28** → 29 → 24. 28 baut also auf dem Stand nach diesen Tickets auf:
- aus 25: `manifestToPlugin`, `textIn`, `registerPlugins`, `namesOf`, `ownerOf`, Store `plugin-register.ts`;
- aus 37: `pluginSwitches` mit Vorgabe und `switchedOff` als einziger Leser des Schalters (`disabledPlugins` gibt es nicht mehr);
- aus 19: Aktivierung im Host beim ersten Gebrauch, `activation.events` und die gemeinsame Registerfunktion des Hauptprozesses aus 19 (mit `name-conflict`, Schritt 7 dort); 28 baut kein eigenes Register;
- aus 26: die **eine Naht** `userSlotsOf(manifest, module)` in `src/renderer/src/extensions/user-slots.ts` und der allgemeine Zugriff `part(kind, name)` in `lazy.ts`. 28 ergänzt `userSlotsOf` um das Feld `statusItems`.

29 und 24 kommen danach und ergänzen dieselbe Naht; die Abgrenzung steht unter „Gemeinsame Dateien“.

### Befunde am Code

- **Das App-Menü ist statisch.**
  - `appMenuCommands`, `windowCommandIds` und `runnableCommandIds` sind Konstanten (`src/shared/app-menu-commands.ts`). `menuTemplate` läuft nur über sie (`adapters/electron/menu-template.ts:27,94`). `app.commandRequested` ist eine Picklist darüber (`contract/app.ts:188`).
  - Das native Menü gilt für die ganze App (`Menu.setApplicationMenu`, `menus.ts:45`). Erweiterungen aus einem Ordner gibt es aber je Fenster.
  - Ohne `window` (Entscheidung 4) fiele ein Befehl in `actions.run` (`menu/menu.ts:207`), und dort hat er keinen Handler. Nutzer-Befehle brauchen einen dritten Weg zum Fenster.
- **`inMenuOrder` wirft** bei unbekanntem `before` (`registry.ts:300`). Für Nutzer muss `readManifest` das vorher als Pfad melden.
- **Kürzel lesen statische Register.**
  - `useKeys` liest nur `uiCommands`. `buildKeyOverview` liest nur `commandPlaces` und `registry` (`key-overview.ts:149,214`). `menuLettersWithCtrlShift` schützt nur Kürzel des Kerns vor dem Terminal.
  - Vorbild für „das Fenster fängt, das Menü zeigt nur“: `new-terminal` mit `registerAccelerator: false` (`menu-template.ts:61`).
- **Was der Hauptprozess weiß.**
  - Er kennt die Manifeste der letzten Lesung je Ordner (`UserExtensions.keyOf/manifestOf/readyManifests`), dazu Vertrauen, abgesicherten Start, die Schalter (`pluginSwitches`, nach 37) und die Fehlschläge des Hosts (`failures`).
  - Einen `load-failed` des Bündels im Fenster (`markFailed` im Store) kennt er nicht.
- **Die API entsteht aus dem Vertrag.**
  - Der Haupt-Teil erreicht den Kern nur über Einträge mit `clients: ['extension-host']`. Der Host meldet je Instanz mit `key` (`extension-host.enter/failed`).
  - `createExtensionApi` hat Hooks je Seite (`call`, `runOwn`, `client.ts:46-64`). Daran hängt `status`.
  - `describe_api` liest `src/shared/extension-tools/api-surface.ts`.

### Grundentscheidungen (aus Spec, Ticket und Hausstil)

- **Abbildung in `manifestToPlugin`** (Entscheidung 4, Architektur „Namen“):
  - Ein Befehl **mit** `menu` wird `menuCommands[n] = { title, keys?, menu, section, before?, overview?, window: true, enabled: inEnvironment }`.
  - Ein Befehl **ohne** `menu` wird `uiCommands[n] = { title, keys?, overview?, scope: 'window' }`. `scope` setzt `manifestToPlugin`.
  - Jeder Befehl steht in genau einem der beiden. `namesOf` (25) hält beide in einem Namensraum.
  - `section` ist frei (Muster wie `cliName`). Ohne Angabe gilt `ext-<id>`: Die Befehle einer Erweiterung stehen zusammen, mit Strich davor.
- **Regeln im Manifest**, jede mit Pfad `contributes.commands.<n>.<feld>`:
  - `menu` ist eine Picklist `file|view|go|diagnostics|help`.
  - `before` und `section` gehen nur mit `menu`. `before` muss eine ID aus `appMenuCommands` im **selben** Untermenü sein.
  - `keys` ist `string | { darwin, other }`, bis 40 Zeichen: Zusatztasten aus `Mod|Control|Command|Alt|Shift`, dazu eine Taste (Buchstabe, Ziffer, `F1`–`F24`, Pfeile, Satzzeichen nach Electron). Eine Zusatztaste aus `Mod`, `Control`, `Command` oder `Alt` ist Pflicht; nur `F1`–`F24` dürfen allein oder mit `Shift` stehen (Offen 2, entschieden). Ein ungültiges Kürzel erreicht so nie den Menübau von Electron.
  - Mit `keys` ist `overview` Pflicht, wie beim Kern (`define.ts:40`).
  - `overview.area` ist eine Picklist `overviewAreas`. `overview.before` muss ein nicht ausgelassener Platz aus `commandPlaces` in derselben `area` sein.
  - Je Wort `contributes.status.words.<n>` muss ein Schlüssel in `messages.en` stehen.
- **Plätze prüfen.**
  - Neue Datei `src/shared/extension-api/manifest-places.ts` mit `placeIssues(manifest): string[]`. Sie importiert `appMenuCommands` und `commandPlaces`. `crossIssues` in `manifest.ts` ruft sie.
  - Kein Kreis (geprüft): `manifest.ts` importiert in `shared` nur `extension-tools/catalog.ts`, und das importiert niemand aus `shared`. Den Host erreicht `app-menu-commands` schon heute über `contract/extension-api.ts`.
  - `validate_manifest` (online und `adapters/extension-tools/offline.ts`) geht über `readManifest` und meldet dieselben Pfade.
- **Ein Weg für Kürzel.**
  - Jedes Kürzel einer Nutzer-Erweiterung fängt das Fenster im Erfassen ab (`useWindowKey` mit `capture`), also vor dem Terminal. Das Menü zeigt es nur, mit `registerAccelerator: false`. So löst es nie doppelt aus.
  - Es gilt im Fenster einer Umgebung. Befehle im Menü sind auf der Startseite aus (`enabled: inEnvironment`, wie `ENVIRONMENT_ONLY`).
- **Kollisionen (Entscheidung 5): eine reine Funktion** `src/shared/plugins/user-keys.ts`, je System über `acceleratorOf` und eine Normalform (Zusatztasten sortiert, Taste groß).
  - `coreAccelerators(host)`:
    - alle `keys` aus `appMenuCommands`, `uiCommands`, `paneMenuCommands`, `sessionMenuCommands`, `gitCommitMenuCommands` und `keyCatalog` (mit `hosts`);
    - dazu `RESERVED_KEYS`: Rollen von Electron ohne Eintrag (`Mod+C/X/V/A/Z`, `Mod+Shift+Z`, `Mod+Y`, `Mod+M`, `Command+H`, `Command+Alt+H`, `F11`, `Control+Command+F`, `Mod+R`, `Mod+Alt+Shift+R`, `Mod+Alt+I`, `F12`, `Alt+F4`);
    - außer unter macOS jedes `Control+<Buchstabe>` ohne Umschalt und Alt, denn das gehört dem Terminal (Kopf von `app-menu-commands.ts`).
  - `userKeys(host, running)` liefert `{ applied, taken }`:
    - `running`: die laufenden Nutzer-`Plugin` in der Folge des Registers (Nutzerdaten → Ordner, Q16);
    - `applied`: die geltende Taste je `<id>.<befehl>`;
    - `taken`: je Erweiterung die nicht geltenden, mit `by: 'core' | <id>`.
  - Eine abgeschaltete Erweiterung sperrt keine Taste. Die Funktion wirft nie.
  - Hauptprozess (Menü), Fenster (Auslösen, Übersicht) und Liste (Wort) rufen dieselbe Funktion, darum entscheiden sie gleich.
- **Das Menü baut der Hauptprozess aus den Manifesten des Fensters vorn** (Offen 1, entschieden). Q17: Daten, kein Code, keine neue Leitung vom Fenster.
  - Neu `src/main/menu/user-menu.ts`: `createUserMenu({ extensions, failures, settings, host })` mit `commands(page, language)` und `onChanged`.
  - Für das Fenster vorn liest es die bereiten Manifeste (neu `UserExtensions.shownManifests(environment?)`: Nutzerdaten, dann vertrauter Ordner). Wechselt der Fokus, baut es neu (siehe „Neubau“).
  - Das Register kommt aus der gemeinsamen Registerfunktion des Hauptprozesses aus 19 (`registerPlugins(corePlugins, …manifestToPlugin)` mit `name-conflict`); 28 ruft sie, statt ein eigenes zu bauen. Darauf `switchedOrder(…)` mit `switchedOff` (37) und den Fehlschlägen des Hosts.
  - Ein Eintrag ist `{ id, label, accelerator?, menu, section, before? }`. Der Titel kommt aus dem eigenen Katalog in der Sprache der App, Englisch als Rückfall (`textIn`); die Taste nur aus `applied`.
- **Folge im Menü.**
  - Neu `menuOrder(coreIds, user)` in `app-menu-commands.ts`: wie `inMenuOrder`, aber ohne Wurf. Mit `before` steht ein Eintrag vor seinem Eintrag, sonst am Ende des Untermenüs.
  - Ein unbekanntes `before` verhindert `readManifest`; käme es doch, steht der Eintrag am Ende.
- **Auslösen.**
  - Neu `MenuActions.toUser(context, id)`. Es schickt das neue Ereignis `app.user-command-requested` (`<id>.<befehl>`, Muster, `maxLength(140)`) an das Fenster, in dem gewählt wurde.
  - Das Fenster findet den Besitzer mit `ownerOf` (25) und ruft `store.run(id, befehl)`. Beim ersten Mal lädt das Bündel (`lazyExtension`).
  - Die Suche ruft wie heute direkt im Fenster; `actions` nimmt jetzt auch Befehle mit `menu`.
- **Neubau ohne Neustart.**
  - `installMenu` vergleicht die Signatur der Nutzer-Einträge (IDs, Titel, Tasten, Plätze) mit dem letzten Bau und baut nur bei einem Unterschied neu.
  - Anlässe:
    - Fokus (`browser-window-focus`, schon da);
    - Schalter (`pluginSwitches`, 37);
    - Sprache (schon da);
    - Lesung, Vertrauen und Zurücknehmen der Liste (neu `UserExtensions.onChanged` am Ende von `list`, `trust`, `revokeTrust` und `release`);
    - Fehlschlag (`notify`) und Neuladen (`reloaded`) in `extension-host-parts.ts`.
- **Statuswort (Entscheidungen 6 und 7).**
  - **API:** `status.set(word: string | undefined): Promise<{ readonly set: true } | Refusal<'unknown-word' | 'not-running'>>`.
    - Der Client prüft gegen `statusWords` (neue Option, aus dem Manifest) und gibt `unknown-word` sofort zurück.
    - Ohne Hook `setStatus` gilt `not-running`.
  - **Renderer-Teil:** Der Store hält das Wort im Fenster dieses Bündels (`words` je `id`). Jedes Fenster hat sein eigenes Bündel.
  - **Haupt-Teil:**
    - Neue Nachricht `extension-host.status` `{ key, word: string | null }`, nur `extension-host`.
    - Die Aufsicht prüft das Wort gegen das Manifest der laufenden Instanz (`parts()`). Sie merkt es je `key` (neu `src/main/ipc/plugins/extension-status.ts`) und meldet es mit dem neuen Ereignis `user-extensions.status` `{ key, word | null }`.
    - Das Fenster nimmt nur das Wort der eigenen Instanz (`instanceKeyOf`, wie `onDisabled`).
    - Ein Fenster, das später öffnet, liest es aus `user-extensions.list` (neues freies Feld `status`).
  - **Ein Eintrag je Erweiterung:** Es gilt das zuletzt gesetzte Wort.
  - **Weg ist es:**
    - im Fenster, wenn sie nicht mehr läuft (`watch(running)`) oder neu lädt;
    - in der Aufsicht, wenn die Instanz endet (abgeschaltet, abgestürzt, Ordner zu, neu geladen). Dann meldet sie `null`.
  - **Anzeige:**
    - Ein Knopf je Erweiterung ohne eigene Farbe, mit `lang` des Textes, neben dem Wort des abgesicherten Starts.
    - Er öffnet die Seite Einstellungen bei der Gruppe „Erweiterungen“ (Sprung über den Store `settings-page`; Q13: kein anderes Ziel).
    - Die Statusleiste liest nur den Store. Kein Wort lädt ein Bündel.
  - **Bewusste Teilung:** Der Eintrag der Statusleiste geht nicht über den Behälter `statusItems` (Komponenten aus `userParts`), sondern über den Store, weil ein Statuswort Daten ist (Wort aus dem Katalog) und auch vom Haupt-Teil kommt. In `userSlotsOf` steht für 28 das Feld `statusItems` dennoch: eine Hülle des Hosts, die das Wort aus dem Store zeigt, damit die Statusleiste Kern und Nutzer an einer Stelle liest. Die Teilung „Wort über den Store, Platz über den Behälter“ nennt architektur.md §5 (Doku).

### Dateien

Neu:
- `src/shared/plugins/user-keys.ts`: `RESERVED_KEYS`, `normalAccelerator`, `coreAccelerators`, `userKeys`.
- `src/shared/extension-api/manifest-places.ts`: `placeIssues`.
- `src/main/menu/user-menu.ts`: `createUserMenu`, `UserMenuEntry`.
- `src/main/ipc/plugins/extension-status.ts`: Wörter der Haupt-Teile je `key` (`set`, `clear`, `wordOf`); die Aufsicht hält sie.
- `src/renderer/src/extensions/user-keys.ts`: aus den laufenden `Plugin` des Stores die Kürzel zum Auslösen und `AddedKey[]` für die Übersicht.
- `src/renderer/src/extensions/status-words.ts`: rein; `{ id, text, lang }[]` in der Folge des Registers.
- `src/renderer/src/stores/user-extension-status.ts`, falls `user-extensions.ts` mit 28 über etwa 380 Zeilen käme (ESLint `max-lines` 400): `words`, `setStatus`, `onStatus` und `statusWords(language)` ziehen dorthin; der Store behält eine Zeile, die sie einbindet.
- `src/renderer/src/composables/use-user-extension-keys.ts`: Kürzel im Erfassen, `matchesKeys`, dann `store.run`.
- Fixtures:
  - `fixtures/erweiterungen/manifeste/ungueltig/`: `befehl-menue-unbekannt.json`, `befehl-vor-unbekannt.json`, `befehl-vor-ohne-menue.json`, `befehl-kuerzel-ohne-uebersicht.json`, `befehl-kuerzel-ohne-zusatztaste.json`, `befehl-uebersicht-vor-unbekannt.json` und `status-wort-fehlt-im-katalog.json`.
  - `fixtures/erweiterungen/menue-probe/` mit `extension.json` und `dist/renderer.js` als fertigem ESM. Befehl `zaehlen` mit `menu: 'view'`, `keys: 'Mod+Alt+K'` und `overview`; Statuswort `gezaehlt`.
- `tests/e2e/jobs/16-minimap-einstellen/erweiterung-im-menue.e2e.mjs`.

Geändert:
- `src/shared/extension-api/manifest.ts`: Felder je Befehl; `contributes.status`; `crossIssues` ruft `placeIssues` und prüft die Wörter. `titlesOf` lässt `status` aus, weil es keine `{ title }`-Einträge hat.
- `src/shared/plugins/manifest-to-plugin.ts` (25): Abbildung oben, dazu die Statuswörter am `UserPlugin`.
- `src/shared/app-menu-commands.ts`: `menuOrder`.
- Vertrag:
  - `src/shared/contract/app.ts`: `userCommandRequested`.
  - `src/shared/contract/extension-host.ts`: `status`.
  - `src/shared/contract/user-extensions.ts`: Ereignis `status`, Feld `status` in der Liste.
- `src/shared/extension-api/api.ts`: `StatusApi`, `ExtensionApi.status`.
- `src/shared/extension-api/client.ts` (331 Zeilen): `statusWords`, `setStatus` und `status.set`. Braucht es mehr als etwa 20 Zeilen, kommt das nach `status-api.ts`.
- `src/shared/extension-tools/api-surface.ts`: Bereich `status`.
- `src/shared/key-overview.ts`: `OverviewContext.added?` (`{ id, area, before?, title, lang, keys }`), an `before` in seinem Bereich, sonst am Ende; `OverviewRow.lang?`.
- Menü im Hauptprozess:
  - `src/main/menu/menu.ts`: `MenuParts.userCommands?`, Signatur, `toUser`.
  - `src/main/ports/menu-host.ts`: `MenuState.user`, `MenuActions.toUser`.
  - `src/main/adapters/electron/menu-template.ts`: `sectionsOf` über `menuOrder`; Nutzer-Einträge mit `registerAccelerator: false`, Klick → `toUser`.
- Hauptprozess, Erweiterungen:
  - `src/main/ipc/plugins/user-extensions.ts`: `shownManifests`, `onChanged`.
  - `src/main/ipc/plugins/extension-host.ts` (304 Zeilen): `status(key, word)`, `statusOf(key)`, leeren beim Ende einer Instanz.
  - `src/main/ipc/routes/extension-host.ts`: Handler `status`; der `Pick` bekommt `'status'`.
  - `src/main/ipc/routes/user-extensions.ts`: `status` je Eintrag der Liste; `HostRoutes` bekommt `'statusOf'`.
  - `src/main/app/extension-host-parts.ts`: baut `createUserMenu`, sendet `user-extensions.status` und gibt `userMenu` zurück.
  - `src/main/app/compose.ts`: eine Zeile, `userCommands: hostProcess.userMenu` in `parts.menu({…})`.
- `src/extension-host/run.ts`: `statusWords` und `setStatus` (`area.status({ key, word })`) an `createExtensionApi`.
- Fenster:
  - `src/renderer/src/extensions/user-slots.ts` (Naht aus 26): `userSlotsOf(manifest, module)` bekommt das Feld `statusItems` (Hülle, die das Wort aus dem Store zeigt); die übrigen Felder bleiben.
  - `src/renderer/src/stores/user-extensions.ts` (oder `user-extension-status.ts`, siehe oben):
    - `words`, `setStatus` in `apiOf`;
    - `onStatus` in `listen`;
    - `statusWords(language)`, `keyed`, `takenOf(id)`;
    - `actions` mit Menü-Befehlen.
  - `src/renderer/src/menus/window-commands.ts` (Hörer von `onCommandRequested`): `onUserCommandRequested` → `store.run`.
  - `components/frame/EnvironmentStatusBar.vue`: die Wörter.
  - `components/frame/EnvironmentView.vue`: `useUserExtensionKeys()`.
  - `components/dialogs/KeyOverviewDialog.vue`: `added` und `:lang`.
  - Liste der Erweiterungen:
    - `extensions/extension-view.ts`: `ExtensionEntry.keysTaken?: readonly string[]`, beschriftet mit `overviewKeyLabel`.
    - `extensions/user-entries.ts`: frei `EntryInput.taken?`; die Signatur bleibt.
    - `components/extensions/ExtensionRow.vue`: ein Wort je nicht geltendem Kürzel.
- `src/shared/i18n/{de,en}/extensions.ts`:
  - `keyTaken: (keys) => …`: „Kürzel {keys} vergeben“ / „shortcut {keys} taken“;
  - `statusWordLabel: (name) => …`: Name des Knopfs, „Erweiterung {name}“ / „Extension {name}“. Er erklärt nichts.
- Fixture `fixtures/erweiterungen/manifeste/gueltig/vollstaendig.json`: Befehl mit `menu`, `keys` und `overview`; dazu `contributes.status`.
- Vorlage:
  - `packages/extension-api/template/extension.json`: `zaehlen` mit `menu: 'view'`, `keys: 'Mod+Alt+T'` und `overview: { area: 'general' }`, dazu `contributes.status.words: ['counted']` (Texte en/de).
  - `template/src/renderer.ts`: ruft nach dem Zählen `api.status.set('counted')`.
- Erzeugt: `packages/extension-api/types/**`. `tests/e2e/jobs/16-minimap-einstellen/job.md`: neuer Use Case.

Gelöscht: nichts.

### Schritte

1. **Manifest** (Kriterium 1):
   - Schema und `placeIssues`.
   - Fixtures.
   - Tests mit den Pfaden.
2. **`manifestToPlugin`** (Kriterium 2): Abbildung, `scope`, Abschnitt `ext-<id>`, `window`, `enabled`. Probe über `userProbe` (25) mit `menuCommandsOf`/`overviewPlacesOf` und `menuOrder`.
3. **`user-keys.ts`** (Kriterium 3).
4. **`status` in API und Vertrag** (Kriterium 4):
   - `api.ts`, `client.ts`, `api-surface.ts`;
   - drei Einträge im Vertrag;
   - `extension-status.ts` in der Aufsicht, Routen, `run.ts`.
5. **Menü im Hauptprozess** (Kriterium 2):
   - `menuOrder`, `userCommandRequested`;
   - `shownManifests`/`onChanged`, `user-menu.ts`;
   - Port, Vorlage, `menu.ts`;
   - Verdrahtung in `extension-host-parts.ts`, eine Zeile in `compose.ts`.
6. **Fenster** (Kriterien 2–5):
   - Store, Kürzel in `EnvironmentView.vue`, Hörer des Menüs;
   - Feld `statusItems` in `userSlotsOf`; Statusleiste, Übersicht, Liste;
   - Katalog de/en.
7. **Vorlage, Typen, Doku** (Kriterium 6): `MINIMAP_API_TYPES=write`, den Test der Vorlage grün halten.
8. **E2E** (Kriterium 2): `menue-probe` in den Nutzerdaten, dann:
   - „Ansicht › Zählen“ steht im Menü und löst aus, und das Bündel lädt;
   - „gezählt“ steht in der Statusleiste;
   - die Zeile steht in der Übersicht der Kürzel;
   - nach dem Abschalten in der Liste fehlen Eintrag und Wort, ohne Neustart.

### Tests

| Datei | Projekt | Was |
|---|---|---|
| `tests/unit/shared/extension-api/manifest.test.ts` | node | gültig mit allen neuen Feldern; je neue ungültige Datei genau ihr Pfad (`contributes.commands.<n>.menu`, `….before`, `….keys`, `….overview`, `….overview.before`, `contributes.status.words.0`) |
| `tests/unit/shared/extension-api/manifest-places.test.ts` (neu) | node | `before` in anderem Untermenü, `overview.before` in anderem Bereich oder ausgelassen (`pane-split-right`) |
| `tests/unit/shared/plugins/manifest-to-plugin.test.ts` (25) | node | mit `menu` → `menuCommands` (`window`, Vorgabe `ext-<id>`), ohne → `uiCommands` mit `scope: 'window'`, nie beides |
| `tests/unit/shared/plugins/user-keys.test.ts` (neu) | node | Kern gewinnt (Register, Katalog, Rolle, `Control+R` außer macOS), dann die frühere (Nutzerdaten → Ordner); abgeschaltete sperrt nicht; `{ darwin, other }`; Normalform; kein Wurf |
| `tests/unit/shared/app-menu-commands.test.ts` | node | `menuOrder`: vor `before`, ohne am Ende, unbekannt am Ende |
| `tests/unit/shared/key-overview.test.ts` | node | `added` am Platz mit `lang`; ohne `added` unverändert |
| `tests/unit/shared/extension-api/client.test.ts` | node | `status.set`: bekannt → Hook, unbekannt → `unknown-word`, ohne Hook → `not-running`, `undefined` löscht |
| Test von `describe_api`/`api-surface` (vorhandene Datei unter `tests/unit/shared/extension-tools/`) | node | Bereich `status` vollständig |
| `tests/unit/main/menu/user-menu.test.ts` (neu) | node | Titel de mit Rückfall en; es fehlen: abgeschaltet (`pluginSwitches`), nicht vertraut, `name-conflict` (aus der gemeinsamen Registerfunktion aus 19), Fehlschlag des Hosts; Taste nur aus `applied`; `onChanged`; zwei Fenster mit verschiedenen Ordnern: es gelten die Befehle des Fensters vorn |
| `tests/unit/main/menu/menu.test.ts` | node | Neubau nur bei anderer Signatur; `toUser` → `app.user-command-requested` an die Seite; Startseite: aus |
| `tests/unit/main/adapters/electron/menu-template.test.ts` | node | Platz, eigener Abschnitt mit Strich, `registerAccelerator: false`, Klick → `toUser` |
| `tests/unit/main/ipc/plugins/extension-host.test.ts` | node | `status` gemerkt und gemeldet, unbekannt still weg, Ende der Instanz → `null` |
| Test von `user-extensions.ts` unter `tests/unit/main/ipc/plugins/` | wie heute | `shownManifests` (Nutzerdaten, dann vertrauter Ordner), `onChanged` |
| `tests/unit/extension-host/run.test.ts` | node | `api.status.set` → `extension-host.status` mit `key` |
| `tests/unit/renderer/src/extensions/user-keys.node.test.ts` (neu) | renderer-node | Kollision und Übersicht (Kriterium 3) |
| `tests/unit/renderer/src/extensions/status-words.node.test.ts` (neu) | renderer-node | ein Wort je Erweiterung, `lang` mit Rückfall en, nicht laufend fehlt |
| `tests/unit/renderer/src/composables/use-user-extension-keys.test.ts` (neu) | dom | Kürzel → `run`, lädt beim ersten Mal (Fake-Bündel), auch aus einem Terminal-Element; nicht geltendes Kürzel tut nichts |
| `tests/unit/renderer/src/components/frame/EnvironmentStatusBar.test.ts` | dom | Knopf ohne Farbklasse, `lang`, Klick → Gruppe „Erweiterungen“; kein Wort → kein Knopf; Abschalten nimmt ihn weg |
| `tests/unit/renderer/src/components/dialogs/KeyOverviewDialog.test.ts` | dom | Zeile der Nutzer-Erweiterung mit `lang` |
| `tests/unit/renderer/src/components/settings/SettingsExtensionsGroup.test.ts` | dom | „Kürzel … vergeben“ beim späteren Eintrag |
| `tests/lint/feste-texte.test.ts`, `typenpaket.test.ts`, `zone-der-erweiterungen.test.ts` | lint | grün |
| `tests/e2e/jobs/16-minimap-einstellen/erweiterung-im-menue.e2e.mjs` (neu) | E2E | Schritt 8 |

Kein neuer Fake: Menü, Einstellungen und `UserExtensions` laufen über die Fakes, die `menu.test.ts` und die Tests des Laders heute nutzen.

### Prüfbefehle für den Umsetzer

- Typprüfungen (inkrementell wie `npm run typecheck`):
  - `npx tsc --noEmit --incremental --tsBuildInfoFile .tsbuildinfo/node.tsbuildinfo -p tsconfig.node.json`
  - `node --max-old-space-size=4096 node_modules/vue-tsc/bin/vue-tsc.js --noEmit --incremental --tsBuildInfoFile .tsbuildinfo/web.tsbuildinfo -p tsconfig.web.json`
  - `npx tsc --noEmit --incremental --tsBuildInfoFile .tsbuildinfo/e2e.tsbuildinfo -p tests/e2e/tsconfig.e2e.json`
- Tests:
  - `npx vitest run --project node tests/unit/shared/extension-api tests/unit/shared/plugins tests/unit/shared/app-menu-commands.test.ts tests/unit/shared/key-overview.test.ts tests/unit/shared/extension-tools tests/unit/main/menu tests/unit/main/adapters/electron/menu-template.test.ts tests/unit/main/ipc/plugins tests/unit/extension-host`
  - `npx vitest run --project renderer-node tests/unit/renderer/src/extensions tests/unit/renderer/src/stores`
  - `npx vitest run --project dom tests/unit/renderer/src/components/frame tests/unit/renderer/src/components/dialogs tests/unit/renderer/src/components/settings tests/unit/renderer/src/composables`
- Lint:
  - `npx vitest run --project lint tests/lint/feste-texte.test.ts tests/lint/typenpaket.test.ts tests/lint/zone-der-erweiterungen.test.ts`
  - `npx oxlint`
  - `npm run quality:change`: Kreise, tote Exporte, Komplexität von `placeIssues` und `userKeys`.
- Erzeugtes: `MINIMAP_API_TYPES=write npx vitest run --project lint tests/lint/typenpaket.test.ts`.
- Grep (Kriterium 6): `status.set` und `keys` in `docs/erweiterungs-api.md`, `packages/extension-api/template/`, `packages/extension-api/types/` und `docs/breaking-changes.md`.
- Grep: `disabledPlugins` in den Dateien dieses Tickets ohne Treffer (Leser gehen über `switchedOff`, 37).
- E2E: `npm run build:e2e`, dann `node tests/e2e/run.mjs --files=16` und `--affected`.
- Live: `npm run live` mit der `menue-probe` im Live-Profil; Menü, Statusleiste und schmale Breite ansehen.

### Doku

- `docs/breaking-changes.md`, §Erweiterungs-API, Skizze:
  > **Menü, Kürzel und Statuswort für Nutzer-Erweiterungen** (erweiterungen/28, Stand <Datum>):
  > - `contributes.commands.<befehl>` nimmt neue Felder:
  >   - `menu` (`file|view|go|diagnostics|help`) und `section`;
  >   - `before` (ID eines Befehls des App-Menüs im selben Untermenü);
  >   - `keys` (Accelerator mit Zusatztaste `Mod`, `Control`, `Command` oder `Alt`, nur Funktionstasten auch ohne; oder `{ darwin, other }`);
  >   - `overview: { area, before? }`, Pflicht mit `keys`.
  > - Ein unbekanntes `menu`, `before` oder `overview.before` ist `invalid-manifest` mit Pfad.
  > - Ein Kürzel, das der Kern oder eine frühere Erweiterung (Nutzerdaten vor Ordner) hat, gilt nicht; die Liste der Erweiterungen nennt es.
  > - Neu sind `contributes.status.words` und `status.set(word | undefined)` in der API v1 für beide Teile, mit den Gründen `unknown-word` und `not-running`.
  > - Neu im Vertrag:
  >   - `app.user-command-requested`;
  >   - `extension-host.status` (nur Host);
  >   - `user-extensions.status`;
  >   - freies Feld `status` in `user-extensions.list`.
  > - IDs `<id>.<befehl>` bleiben (Q24). Weg für bestehende Erweiterungen: keiner nötig, alle Felder sind frei.
- `docs/erweiterungs-api.md`:
  - Tabelle „Bereiche“: Zeile `status`.
  - Tabelle „Manifest“: `contributes.commands` mit den neuen Feldern, neue Zeile `contributes.status`.
  - Z. 128: Befehle stehen auch im Menü und tragen Kürzel; die Regel der Kollision; das Statuswort.
  - Z. 187 (`describe_api`): `status` in der Aufzählung.
- `.scratch/erweiterungen/specs/architektur.md` §5: Zeilen „Befehl“ und „Statuseintrag“ mit Verweis auf 28, dazu ein Satz: Das Menü baut der Hauptprozess aus den Manifesten des Fensters vorn. Bei „Statuseintrag“ als **bewusste Teilung** benannt: Das Wort einer Nutzer-Erweiterung kommt über den Store (`status.set`, auch vom Haupt-Teil), der Platz in der Statusleiste über `statusItems` aus `userSlotsOf`; Kern-Erweiterungen tragen Komponenten bei.
- `GLOSSARY.md`: neuer Eintrag **Statuswort**.
  > Ein Wort einer Erweiterung in der Statusleiste einer Umgebung, aus ihrem Katalog (`contributes.status.words`), gesetzt mit `status.set`. Höchstens eins je Erweiterung, ohne eigene Farbe, erst nach dem ersten Gebrauch.
- `docs/architecture.md`, Punkt „Nutzer-Erweiterungen laden“: ein Satz zu `menu/user-menu.ts`.
- `docs/howto/neue-kern-erweiterung.md`: keine Änderung, für den Kern bleibt alles.

### Gemeinsame Dateien

- **Aus der Liste der Anweisung:**
  - `src/main/app/compose.ts`: **eine Zeile**.
  - `src/main/ipc/routes/all.ts`: nicht angefasst. Die Typen folgen über `Parameters<typeof routeExtensionHost>[1]` und `HostRoutes`.
  - Nicht angefasst: `src/main/ipc/plugins/contributions.ts`, `src/renderer/src/frame/plugin-slots.ts`, `corePlugins`, `mainPlugins` und `rendererPlugins`. Das Wort kommt aus dem Store; in `userParts` steht nur die Hülle `statusItems` (bewusste Teilung, siehe Statuswort).
- **Naht `userSlotsOf`** (`src/renderer/src/extensions/user-slots.ts`, gelegt in 26): 28 ergänzt `statusItems`, 29 danach `sidebarLists`, `ribbonCount` und `settingsSections`, 24 `paneKinds`. Keiner überschreibt ein Feld eines anderen.
- **Mit 29** (fest: **28 vor 29**):
  - **Das dynamische Menü.** „Gehe zu“ `<id>.go-<bereich>` (29, Entscheidung 7) braucht den Weg aus 28: `user-menu.ts`, `menuOrder`, `MenuState.user`, `toUser`, `app.user-command-requested`. 28 baut den Mechanismus, 29 fügt in `createUserMenu` nur Einträge hinzu. Plant 29 einen eigenen Weg, gibt es zwei.
  - `manifest.ts` (`crossIssues`, `titlesOf`): 28 hat `commands`/`status`, 29 hat `ribbonAreas`.
  - `manifest-to-plugin.ts` und sein Test.
  - `api.ts`: 28 `ExtensionApi.status`; 29 `ExtensionModule.sidebarLists`/`ribbonCount`/`settingsSection`.
  - Store `user-extensions.ts`: Zeilenbudget gemeinsam. 28 lagert Statuswörter nach `stores/user-extension-status.ts` aus, sobald der Store über etwa 380 Zeilen käme; 29 und 24 lagern ihre Zugriffe nach `stores/user-extension-parts.ts` aus.
  - `user-entries.ts`, `extension-view.ts`, `ExtensionRow.vue`/`SettingsExtensionsGroup.vue`: 28 `keysTaken`, 29 `settingsSection`.
  - `i18n/{de,en}/extensions.ts`.
  - `vollstaendig.json`, `manifest.test.ts`.
  - Vorlage, `packages/extension-api/types/**` (nach dem zweiten Merge neu schreiben), `docs/erweiterungs-api.md`, `docs/breaking-changes.md`, Architektur §5.
  - `job.md` von Job 16.
  - `registry.ts`: 29 ändert `go-` in `stoppedCommands`/`iconsOf`, 28 liest dort nur.
- **Mit 19** (vor 28 gemergt):
  - `manifest.ts` (`activation`);
  - `src/extension-host/run.ts`: 28 nur zwei Optionen an `createExtensionApi`;
  - `extension-host-parts.ts` und die gemeinsame Registerfunktion des Hauptprozesses aus 19: `user-menu.ts` ruft sie.
- **Mit 24** (nach 28 und 29): `manifest.ts` (`paneKinds`). Dort gilt dieselbe Regel „Kern gewinnt, dann die frühere“ für Endungen (24 plant sie in `registry.ts`); `user-keys.ts` gilt nur für Tasten.

### Risiken

- **`load-failed` im Fenster:** Der Hauptprozess weiß davon nichts. Der Eintrag bleibt im Menü, bis das Fenster neu liest, und ein Klick tut nichts (`not-running`). Die Liste zeigt „fehlgeschlagen“.
- **Neubau beim Fokuswechsel** zwischen Ordnern mit verschiedenen Nutzer-Befehlen. Die Signatur hält das selten.
- **Normalform der Tasten:** Ein Fehler ließe Kollisionen durch. Der Test deckt Groß/klein, Reihenfolge und `Mod` je System ab.
- **Zeilen:**
  - `menu.ts` 271 + ~30, `extension-host.ts` 304 + ~20, `client.ts` 331 + ~15.
  - Store nach 25/26 ~290; mit 28 und 29 nahe 400, darum die Auslagerungen (`user-extension-status.ts` hier, `user-extension-parts.ts` in 29).
- **Kreis über `manifest-places.ts`:** geprüft, keiner; `quality:change` bestätigt es.

### Offen (Nutzer): Entschieden am 2026-12-18

1. **Welche Nutzer-Befehle zeigt das eine App-Menü?**
   - (a) Die des Fensters vorn: Nutzerdaten und sein vertrauter Ordner. Neubau beim Fokuswechsel.
   - (b) Nur aus den Nutzerdaten, in allen Fenstern gleich. Befehle aus einem Ordner nur in Suche und Kürzel.
   - (c) Die Vereinigung aller Fenster, mit Ein/Aus je Fenster vorn. Bei gleicher `id` in zwei Ordnern unklar.
   - **Empfehlung (a).** Kriterium 2 lässt „nicht vertraut fehlt“ nur für Ordner-Erweiterungen gelten, also zählen sie. (a) zeigt genau, was im Fenster läuft.
   - **Entschieden (Nutzer, 2026-12-18):** (a) das Menü des Fensters vorn, Neubau beim Fokuswechsel.
2. **Dürfen Kürzel ohne Zusatztaste sein (`N`, `/`)?**
   - (a) Nein: `Mod`, `Control`, `Command` oder `Alt` ist Pflicht, oder eine Funktionstaste. Das Kürzel gilt im ganzen Fenster und feuerte sonst beim Tippen in Feldern und im Terminal.
   - (b) Ja, aber außerhalb von Eingabefeldern und Terminal. Dafür bräuchte es Bereiche für Nutzer, die es nicht gibt.
   - **Empfehlung (a).**
   - **Entschieden (Nutzer, 2026-12-18):** (a) Zusatztaste Pflicht, außer bei Funktionstasten.

### Abweichungen vom Ticket

- **Kriterium 4:**
  - Neben `tests/unit/shared/extension-api/` gibt es Tests der Aufsicht und des Hosts, weil das Wort eines Haupt-Teils über `extension-host.status` geht.
  - „Vor dem ersten Gebrauch kein Wort“ gilt auch für Haupt-Teile, weil 19 vor 28 landet.
- **Neu und nicht im Ticket:**
  - `overview` ist Pflicht mit `keys`, wie im Kern.
  - Eine Zusatztaste ist Pflicht, außer bei Funktionstasten (Offen 2).
  - `section` hat die Vorgabe `ext-<id>`.
  - Befehle im Menü sind auf der Startseite aus.
- **Statuswort:**
  - Es ist ein Knopf zur Gruppe „Erweiterungen“ (Q13).
  - Das Wort des Renderer-Teils gilt je Fenster, das des Haupt-Teils in allen Fenstern der Instanz; es gilt das zuletzt gesetzte.

## Comments

2026-12-18: Review der Pläne eingearbeitet (Entscheidungen des Nutzers, siehe spec.md Nachtrag): Blocked by 19, 25, 26, 37; Offen 1 und 2 entschieden; gemeinsame Registerfunktion aus 19 statt eigenem Register; Feld `statusItems` in `userSlotsOf` (26); Statuswort über den Store als bewusste Teilung in architektur.md §5; `pluginSwitches` statt `disabledPlugins`; Auslagerung nach `stores/user-extension-status.ts`.

2026-12-21: Umgesetzt (Commit siehe `git log`, Nachricht „erweiterungen/28: …“).
- Manifest: je Befehl `keys`, `menu`, `section`, `before`, `overview`; `contributes.status.words`. Prüfung der Plätze in `src/shared/extension-api/manifest-places.ts` (`placeIssues`, `validUserKeys`), Pfade wie `contributes.commands.<befehl>.before`; `validate_manifest` liest mit demselben `readManifest`. Fixtures: `gueltig/mit-menue.json` und die sieben ungültigen aus dem Plan. Abweichung: `vollstaendig.json` bleibt unverändert (bestehende Erwartungen an ihre Befehle); die neuen Felder trägt `mit-menue.json`.
- `manifestToPlugin`: mit `menu` ein Befehl des App-Menüs (`window: true`, Abschnitt `ext-<id>`, nur im Fenster einer Umgebung), sonst `uiCommands`. Kürzel: `userKeys` in `src/shared/plugins/user-keys.ts` (Kern mit Befehlen, Katalog, Rollen des Menüs und unter Windows/Linux Strg+Buchstabe fürs Terminal, dann die frühere).
- Hauptprozess: `src/main/ipc/plugins/user-menu.ts` baut die Einträge für das Fenster vorn aus `shownManifests` (Nutzerdaten, dann vertrauter Ordner) mit derselben Registerfunktion wie der Host (`registerUserExtensions`), ohne abgeschaltete und vom Host abgeschaltete; `menu.ts` baut nur bei anderer Signatur neu (Fokus, Lesung, Schalter, Fehlschlag, Neuladen); `menu-template.ts` setzt sie mit `menuOrder` an ihren Platz, die Taste nur gezeigt (`registerAccelerator: false`), Klick als `app.user-command-requested`. Statuswort des Haupt-Teils: `extension-host.status` → `src/main/ipc/plugins/extension-status.ts` → `user-extensions.status`, beim Öffnen über das Feld `status` der Liste.
- Fenster: Store `user-extension-status` (Wörter), `user-extensions.ts` mit `keyParts`, `statusWords`, Menü-Befehlen in `actions` und `keysTaken` in der Liste; `useUserKeys` in `use-keys.ts` und `useUserExtensionCommands` (in `EnvironmentView.vue`) lösen Kürzel und Menü aus; Statusleiste (Knopf ohne Farbe, `lang`, Hinweis „Erweiterung {name}“, führt zu den Einstellungen bei „Erweiterungen“), Übersicht der Kürzel (`added`, `lang`), `ExtensionRow.vue` („Kürzel … vergeben“). Abweichung: Das Feld `statusItems` in `userSlotOf` fehlt; die Statusleiste liest die Wörter direkt aus dem Store (Teilung in architektur.md §5 genannt).
- Docs: `docs/erweiterungs-api.md` (Bereich `status`, Manifest-Tabelle, Abschnitt „Menü, Kürzel und Statuswort“), `docs/breaking-changes.md`, Vorlage (`extension.json` mit `menu`, `keys: 'Mod+Alt+T'`, `overview`, `contributes.status`; `renderer.ts` ruft `api.status.set('counted')`), Typen neu erzeugt (`api.d.ts`), GLOSSARY „Statuswort“, `docs/architecture.md`, architektur.md §5.
- Lokal grün: `tsc -p tsconfig.node.json`; `tsc -p tsconfig.web.json` ohne Befunde in geänderten `.ts`-Dateien (`.vue` prüft nur `vue-tsc`); `vitest` `node`/`node-io` über `tests/unit/main`, `shared`, `extension-host`, `packages` (12773 Tests), `renderer-node`/`dom` über Stores, Erweiterungen, Rahmen, Dialoge, Einstellungen, Composables (2460); `lint` `feste-texte`, `tasten-aus-dem-register`, `fenster-tasten`, `zone-der-erweiterungen`, `typenpaket`; ESLint/oxlint auf den geänderten Dateien; `quality:static` grün, `quality:change` ohne neuen Befund aus diesem Ticket. Keine `expect(`-Zeile entfernt oder geändert.
- Offen: Kriterium 2 braucht die E2E-Journey für Menü und Abschalten (`tests/e2e/jobs/16-minimap-einstellen/`, Fixture `menue-probe`); sie ist nicht geschrieben, weil E2E auf diesem Rechner nicht läuft. Nur CI beweist `vue-tsc` für die geänderten `.vue`-Dateien. Ungeprüft live: Verhalten von `registerAccelerator: false` unter macOS (Taste nur im Fenster, nicht bei offenem Menü). Darum bleibt das Ticket in seiner Spalte.

2026-12-21: Kriterium 2 angehakt (Subagent auf PR 289). Neue E2E-Journey `tests/e2e/jobs/16-minimap-einstellen/nutzer-erweiterung-beitraege.e2e.mjs` (Job 16, Use Case 11 in `job.md`): eine Nutzer-Erweiterung in den Nutzerdaten mit Befehl im Menü, Ribbon-Bereich mit Liste und Statuswort. Der Befehl über das Menü setzt das Statuswort, „Gehe zu“ wählt den Bereich und zeigt die Liste aus dem Bündel; abgehakt fehlen ohne Neustart beide Menüeinträge, der Bereich und das Statuswort. Lokal grün mit `node tests/e2e/run.mjs --files=jobs/16-minimap-einstellen/nutzer-erweiterung-beitraege` (Stufe `fake`, 1 von 1). Rot sah sie, solange das Manifest ungültig war (Bereich ohne `overview`): Dann fehlten Menüeinträge und Bereich. „Nicht vertraut“ prüfen nur die Unit-Tests, die Journey nicht. Die CI muss den Lauf auf Linux und nachts auf macOS und Windows bestätigen. Alle Kriterien sind angehakt; das Ticket geht in die Prüfspalte.
