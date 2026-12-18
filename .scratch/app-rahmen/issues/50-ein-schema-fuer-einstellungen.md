---
stage: verify
---
# 50: Ein Schema für Einstellungen

**What to build:** Ein Schema für Einstellungen.

**Type:** task

**Blocked by:** –

**Status:** ready-for-agent

Plan: [Politur](../../architecture/specs/politur.md), Paket 4.2, Größe M, Modell `opus`. Belege im [Review](../../../docs/review/foundation-review-2.md).

## Entwurf

Bezug: Ausblick 3.2; Review 6, 8.2, 4. **Was:** Eine Liste in `src/shared`: Schlüssel, Typ, Vorgabe, Valibot-Schema. Ein getyptes `get`/`set` im Hauptprozess, ein Ereignis „geändert“, ein Store in der Oberfläche. Ersetzt die acht Module mit `APP_FILES.settings` (`ipc/routes/setup.ts`, `explorer/auto-save.ts`, `workflow/preferences.ts`, `workflow/backlog-sections.ts`, drei unter `sidebar/`, `i18n/index.ts`) und die Tripel im Vertrag. Geprüft wird beim Lesen nach dem Muster aus 2.12. Schlüssel sind stabil. Dazu eine kurze Liste `docs/breaking-changes.md` für Befehls-IDs, Schlüssel und Formate auf der Platte. Kein Dialog für Einstellungen.

## Abnahmekriterien

- [x] Eine neue Einstellung braucht zwei bis drei Dateien (im Rezept nachgezählt).
- [x] Vorhandene `settings.json` werden unverändert gelesen (Test mit einer Datei des heutigen Stands).
- [x] Ein Wert außerhalb des Schemas fällt auf die Vorgabe und steht im Protokoll.

## Comments

- 2026-12-10, angelegt aus dem Plan Politur, Welle 4. Zahlen auf `1d08ee9e` (nach dem Merge der Felder) nachgezählt, siehe Spalte „Nach Welle 3“ der Messlatte.
- 2026-12-10, umgesetzt (Branch `pol/app-rahmen-50`, Basis `3a9044b1`). Kriterien nicht abgehakt, Spalte nicht geändert.
  - **Gezählt vorher** (auf `3a9044b1`): 8 Module schrieben `settings.json` selbst (`ipc/routes/setup.ts`, `explorer/auto-save.ts`, `workflow/preferences.ts`, `workflow/backlog-sections.ts`, `sidebar/sidebar-width.ts`, `sidebar/sidebar-collapsed.ts`, `sidebar/sidebar-tabs.ts`, `i18n/index.ts`). Eine neue Einstellung brauchte 8 Dateien ohne Tests, 9 mit Normalform in `src/shared` (nachgezählt an `sidebarWidth`: Vertrag, Modul, Einstiegsdatei `sidebar/index.ts`, `compose.ts`, `RouteDependencies`, Route, Store, Komponente). Das Rezept nannte 7 bzw. 8, der Plan 6 bis 7: Beide zählten die Einstiegsdatei aus architecture/108 nicht.
  - **Änderung:** Liste `SETTINGS` in `src/shared/settings.ts` (13 Schlüssel, Schema mit Vorgabe, Lesen mit `readSettings`); Vertrag `src/shared/contract/settings.ts` (`all`, `set`, `changed`) ersetzt die Tripel `app.sidebarWidth/…Collapsed/…Tabs`, `preview.autoSave`, `workflow.preferences`, `workflow.backlogCollapsed` (14 Einträge weg, 3 neu); `createSettings` in `src/main/settings/` (neuer Ordner mit Zone in `.fallowrc.main.jsonc`, ersetzt den Ordner `sidebar`) mit `get`, `set`, `change`, `onSet`; Store `src/renderer/src/stores/settings.ts`, den `sidebar`, `backlog-sections`, `editing` und `workflow` nutzen. Sprache, Menü und Einrichtung lesen und setzen über `settings`. `BoardPreferences` und `normalizeSidebarWidth` entfallen. Dazu `docs/breaking-changes.md` und das Rezept neu.
  - **Gezählt nachher:** 1 Modul schreibt `settings.json` (`src/main/settings/settings.ts`; `grep APP_FILES.settings src` trifft nur dort). Eine neue Einstellung: 2 Dateien (Eintrag in `SETTINGS`, ein Nutzer), 3 mit Oberfläche und Hauptprozess oder einem Store des Bereichs; im Rezept `docs/howto/gespeicherte-einstellung.md` und in `docs/howto/README.md` nachgetragen.
  - Kriterium 1 (zwei bis drei Dateien): erfüllt, Beleg Rezept, Abschnitt „Dateien in dieser Reihenfolge“.
  - Kriterium 2 (vorhandene `settings.json` unverändert gelesen): erfüllt, Fixture `fixtures/app-settings/settings-2026-12.json` (jeder Schlüssel des heutigen Stands), Test „liest eine settings.json des heutigen Stands unverändert, ohne Eintrag im Protokoll“ in `tests/unit/main/settings/settings.test.ts`; Schreiben lässt alle anderen, auch fremde Schlüssel stehen (Test daneben).
  - Kriterium 3 (Wert außerhalb des Schemas → Vorgabe und Protokoll): erfüllt, `log.info('settings.invalid', { keys })`, Test „ein Wert außerhalb des Schemas fällt auf die Vorgabe …“.
  - **Geprüft:** `npm run typecheck`, oxlint, ESLint auf den geänderten Dateien (der volle `npm run lint` wurde vom Speicher abgebrochen), Unit-Tests `node` (tests/unit/main, shared, support: 2722 grün), `dom` und `ssr` vollständig (2903 grün), Lint-Tests `ordner-des-hauptprozesses`, `unterdrueckungen`, `komponenten-ohne-schreiben`, `ergebnisformen`, `fixtures-ort`, `npm run build`, `npm run budget`, `npm run quality:change -- --base feature/fundament` (keine neuen Befunde). **Nicht geprüft:** `npm run check`, E2E (die Fälle 04, 20, 22 und `sprache/gemerkt` lesen `settings.json` mit denselben Schlüsseln, sollten also unverändert gehen).
  - **Abweichungen und Entscheidungen:** (1) Listen und Objekte je Ordner (`sidebarTabs`, `backlogCollapsed`, `setup…`) behalten beim Lesen ihre gültigen Einträge wie bisher; nur ein Wert, der als Ganzes nicht passt, fällt auf die Vorgabe und kommt ins Protokoll. (2) `sidebarWidth` außerhalb 200 bis 480 wurde bisher geklemmt, jetzt gilt die Vorgabe (die App schrieb nie andere Werte). (3) Die Oberfläche schickt bei Objekten je Ordner den ganzen Wert (`set('sidebarTabs', {...})`), nicht mehr nur den Eintrag; setzen zwei Fenster im selben Augenblick verschiedene Ordner, gewinnt das letzte. (4) Das Schema der Änderung (`settingChange`) wird aus der Liste gebaut und mit einem Cast typisiert statt mit `schemaOf`; `tests/unit/shared/contract/settings.test.ts` prüft jeden Schlüssel. (5) `stores/workflow.ts` nur an den Stellen der Einstellungen des Boards geändert (`openOnly`, `layout`, `sessionChoice` als `computed` aus dem Store der Einstellungen, `setOpenOnly`, `setLayout`, `rememberSessionChoice`, `follow`).
- 2026-12-10, Ende Welle 4: `npm run check` grün (534 Testdateien, 6010 Tests), `test:e2e` grün, `quality:change` gegen PR 20 ohne neuen Befund, Standards- und Spec-Review durch, CI auf PR 20 grün (`49afee36`, Windows und macOS). In die Prüfspalte.
