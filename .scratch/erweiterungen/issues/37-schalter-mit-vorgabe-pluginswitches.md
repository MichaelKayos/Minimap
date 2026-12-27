---
stage: verify
---
# 37: Schalter der Kern-Erweiterungen mit Vorgabe (`pluginSwitches`)

**What to build:** Der Schalter je Erweiterung wird ein Zustand `pluginSwitches: { <id>: 'on' | 'off' }`, der eine Vorgabe aus den Daten (`defaultSwitch`) nur überschreibt, wenn er gesetzt ist. Eine Funktion `switchedOff` ersetzt jeden Leser von `disabledPlugins`; ein gespeichertes `disabledPlugins` wird beim Lesen übernommen. Herausgelöst aus [32](32-erweiterungs-entwicklung-als-kern-erweiterung.md) nach dem Review der Pläne vom 18. Dezember 2026.

**Type:** task

**Blocked by:** 25, 34

**Status:** ready-for-agent

Plan: [spec.md](../spec.md) (Q11, Q27, Nachtrag „Entscheidungen nach dem Review der Pläne“), [Architektur](../specs/architektur.md) §3, `docs/howto/neue-kern-erweiterung.md` (Regel „Schalter der Liste“). Landet vor 19, 24, 28, 29 und 32 (Lieferstufen in `spec.md`); danach liest kein Ticket mehr `disabledPlugins`.

## Entscheidungen

Vom Nutzer am 2026-12-18 abgenommen (Entscheidung 2 aus 32, Herauslösung nach dem Review der Pläne).

1. „Standardmäßig aus“ gibt es noch nicht. Der Schalter ist eine Verbotsliste (`disabledPlugins`, `src/shared/settings.ts:218`), jede Kern-Erweiterung ist also an, bis jemand sie abschaltet. **Entschieden (Nutzer, 2026-12-18):** (c) ein Zustand je Erweiterung (`pluginSwitches: { <id>: 'on' | 'off' }`), der die Vorgabe aus den Daten nur überschreibt, wenn er gesetzt ist. Es ist ein Schlüssel statt zwei, und eine spätere Änderung der Vorgabe erreicht alle, die nie geschaltet haben. `disabledPlugins` wird beim Lesen übernommen (`docs/breaking-changes.md`). Verworfen: (a) `enabledByDefault: false` mit zweiter Liste `enabledPlugins`; (b) eine Vorgabe für `disabledPlugins` beim ersten Lesen.
2. **Entschieden (Nutzer, 2026-12-18):** Der Schalter ist ein eigenes Ticket, nicht Teil von 32. Er landet nach 25 (Register) und 34 (`startSwitched`), vor allen Tickets, die den Schalter lesen (19, 24, 28, 29, 32). Welche Stellen `disabledPlugins` lesen, bestimmt ein Grep über `src/`, `tests/` und `scripts/` beim Umsetzen, nicht eine Liste im Plan.
3. Die Vorgabe `defaultSwitch` steht nur in den Daten des Kerns (`definePlugin`). Nutzer-Erweiterungen haben keine Vorgabe und sind ohne Schalter an; `manifestToPlugin` setzt das Feld nie.
4. In diesem Ticket erklärt noch keine Kern-Erweiterung `defaultSwitch: 'off'`. Das tut zuerst `extension-development` in [32](32-erweiterungs-entwicklung-als-kern-erweiterung.md); das Design-Studio (30) ist an und braucht kein Feld.

## Abnahmekriterien

- [x] Eine Kern-Erweiterung kann in ihren Daten `defaultSwitch: 'off'` erklären. Der Schalter ist `pluginSwitches: { <id>: 'on' | 'off' }` und überschreibt die Vorgabe nur, wenn er gesetzt ist (Entscheidung 1); ein Schalten schreibt immer ausdrücklich `'on'` oder `'off'`. Prüfweg: Unit-Tests in `tests/unit/shared/settings.test.ts` und `tests/unit/shared/plugins/order.test.ts` (auch: geänderte Vorgabe erreicht einen nie gesetzten Schalter, ein gesetzter bleibt).
- [x] Gespeicherte `disabledPlugins` werden beim Lesen übernommen und gelten weiter: jede gültige `id` wird `'off'`, solange `pluginSwitches` für sie nichts sagt; ein ausdrücklicher Eintrag gewinnt, auch nach erneutem Lesen. Der alte Schlüssel bleibt in der Datei. Prüfweg: Unit-Test in `tests/unit/shared/settings.test.ts`; `fixtures/app-settings/settings-2026-12.json` bleibt lesbar.
- [x] Jeder Leser des Schalters geht über `switchedOff` (`src/shared/plugins/order.ts`). Prüfweg: `grep -rn disabledPlugins src/ tests/ scripts/` findet nur `legacySwitches` in `src/shared/settings.ts`, seinen Kommentar und seinen Test. Maßgeblich ist der Grep beim Umsetzen, nicht die Liste unter „Befunde“.
- [x] Für Nutzer und Kern verhält sich der Schalter wie vorher: An- und Abschalten ohne Neustart, Liste der Erweiterungen, Menü, Kürzel-Übersicht, Suche, Ereignisse `extension.enabled`/`extension.disabled`, Erweiterungs-Host. Prüfweg: `npm run test:e2e:kern` grün.
- [x] `docs/breaking-changes.md`, `docs/architecture.md`, `docs/howto/neue-kern-erweiterung.md` und Architektur §3 nennen `pluginSwitches` mit Vorgabe aus `defaultSwitch`. Prüfweg: Grep nach `pluginSwitches` in den vier Dateien; Grep nach `erweiterungen/37` in `docs/breaking-changes.md`.

## Plan

Stand 2026-12-18, aus dem Plan von 32 herausgelöst (Planungs-Subagent, am Code geprüft). Baut auf:
- **25:** Register `registerPlugins`, Store `plugin-register` mit `switchedOrder(register.plugins, …)`; der Schalter der Liste schaltet Nutzer-Erweiterungen wirklich aus.
- **34:** Testhelfer `startSwitched` in `tests/support/switched-plugins.ts` (legt Einstellungen mit `disabledPlugins: []` an).

### Befunde am Code (Stand 2026-12-18, nicht maßgeblich)

Zur Orientierung, nicht als Liste der Arbeit; maßgeblich ist der Grep aus Kriterium 3.
- Haupt: `switch.ts:47, 83`, `extension-host-parts.ts:103, 106, 126`, `extension-switch-events.ts:48, 61`, `routes/extension-events.ts:35`, `menu/menu.ts:103, 256`.
- Renderer: `use-plugin-states.ts:29, 36-37`, `KeyOverviewDialog.vue:35`, `use-search-sources.ts:82`, `stores/plugin-failures.ts:34`, `stores/user-extensions.ts:91` (nach 25 `stores/plugin-register.ts`).
- Dazu 16 Testdateien, `tests/support/switched-plugins.ts` (34) und `tests/e2e/jobs/16-minimap-einstellen/ausgangslage.mjs:18`.

### Festlegungen

- **Vorgabe in den Daten:** `PluginSpec.defaultSwitch?: 'on' | 'off'` (ohne Angabe `'on'`), nur in `definePlugin`. `manifestToPlugin` setzt es nie, Nutzer-Erweiterungen sind ohne Schalter an.
- **`pluginSwitches`:** `Record<id, 'on' | 'off'>` in `settings.json`, gilt für Kern und Nutzer wie bisher `disabledPlugins`.
  - Die aus-Liste rechnet eine Funktion: `switchedOff(list, switches)` in `src/shared/plugins/order.ts`. Sie liefert jede `id` mit `'off'` und jede Erweiterung der Liste mit `defaultSwitch: 'off'` ohne `'on'`. Nutzer-IDs ohne Eintrag in der Liste zählen nur mit ausdrücklichem `'off'`.
  - Alle Leser gehen über sie und behalten `switchedOrder(list, aus)`.
  - Ein Schalten schreibt immer ausdrücklich `'on'` oder `'off'`: `use-plugin-states.ts` schreibt `{ ...switches, [id]: on ? 'on' : 'off' }`.
  - `onSet`-Vergleiche im Hauptprozess (`switch.ts`, `extension-host-parts.ts`, Menü, Ereignisse) vergleichen auf `'pluginSwitches'`.
- **Übernahme von `disabledPlugins`:**
  - `disabledPlugins` fällt aus `SETTINGS`.
  - `readSettings` liest einen gespeicherten `disabledPlugins` (`legacySwitches`) und macht jede gültige `id` zu `'off'`, wenn `pluginSwitches` für sie nichts sagt. Ein ausdrücklicher Eintrag gewinnt.
  - Der alte Schlüssel bleibt unberührt in der Datei („Unbekannte Schlüssel bleiben“). So bleibt eine Erweiterung, die einmal aus war und eingeschaltet wurde, auch nach erneutem Lesen an.

### Typen-Skizze

```ts
// src/shared/plugins/define.ts (PluginSpec)
/** Ohne Angabe an. Nur Kern; `pluginSwitches` überschreibt (erweiterungen/37). */
readonly defaultSwitch?: 'on' | 'off'

// src/shared/plugins/order.ts
export type PluginSwitches = Readonly<Record<string, 'on' | 'off'>>
/** Die abgeschalteten: ausdrücklich `off`, dazu Vorgabe `off` ohne ausdrückliches `on`. */
export function switchedOff(list: readonly Pick<Plugin, 'id' | 'defaultSwitch'>[], switches: PluginSwitches): string[]

// src/shared/settings.ts
pluginSwitches: v.optional(v.pipe(v.record(pluginId, v.picklist(['on', 'off'])), /* höchstens 200 */), () => ({}))
// readSettings: legacySwitches(stored) vor dem Lesen von `pluginSwitches` (ausdrücklich gewinnt)
```

### Dateien

Geändert:
- `src/shared/plugins/define.ts`: `defaultSwitch`.
- `src/shared/plugins/order.ts`: `switchedOff`, `PluginSwitches`.
- `src/shared/settings.ts`: `pluginSwitches`, `disabledPlugins` heraus, `legacySwitches` in `readSettings`.
- Jede Datei, die der Grep nach `disabledPlugins` unter `src/` findet: über `switchedOff(corePlugins bzw. Register, settings.pluginSwitches)`.
- `tests/support/switched-plugins.ts` (34): `pluginSwitches: {}`; `dispose()` eines Eintrags schreibt `'off'`.
- Jede Testdatei und jedes Skript, die der Grep unter `tests/` und `scripts/` findet; `tests/e2e/jobs/16-minimap-einstellen/ausgangslage.mjs`: `pluginSwitches: {}` statt `disabledPlugins: []`.

Neu: keine Datei außer Testfällen.

### Schritte

1. `defaultSwitch`, `switchedOff`, `pluginSwitches` mit `legacySwitches` (Kriterien 1, 2), mit Tests.
2. `grep -rn disabledPlugins src/` und jeden Treffer umstellen, Haupt und Renderer, auch das Register (25) und die `onSet`-Vergleiche.
3. Dasselbe für `tests/` und `scripts/`, auch `tests/support/switched-plugins.ts` (34) und die E2E-Ausgangslage.
4. Grep aus Kriterium 3 wiederholen; Treffer nur in `legacySwitches`, Kommentar und Test.
5. Doku (Kriterium 5).

### Tests

| Datei | Projekt | Was |
|---|---|---|
| `tests/unit/shared/settings.test.ts` | node | `pluginSwitches` leer → Vorgabe; gespeichertes `disabledPlugins: ['inbox']` → `inbox` `off`; zusätzlich `pluginSwitches: { inbox: 'on' }` → an (ausdrücklich gewinnt, auch nach erneutem Lesen); ungültige `id` fällt still weg; `fixtures/app-settings/settings-2026-12.json` bleibt lesbar. |
| `tests/unit/shared/plugins/order.test.ts` | node | `switchedOff` mit Probe `defaultSwitch: 'off'`: nie gesetzt → aus; `'on'` → an. Vorgabe der Probe auf `'on'` geändert → ein nie gesetzter Schalter folgt, ein gesetzter `'off'` bleibt. Nutzer-IDs ohne Eintrag in der Liste: nur ausdrücklich `'off'`. |
| `tests/unit/main/ipc/plugins/switch.test.ts` | node | neuer Fall: Probe mit `defaultSwitch: 'off'` startet nicht, bis `'on'` gesetzt ist |
| `tests/unit/renderer/src/composables/use-plugin-states.node.test.ts` | renderer-node | neuer Fall: Schalten schreibt ausdrücklich `'on'`/`'off'`; eine Probe mit Vorgabe aus steht frisch als „aus“ |
| alle übrigen Treffer des Greps | wie bisher | nur die Vorbereitung auf `pluginSwitches`; keine `expect(`-Zeile geändert außer den zeilengenau unter `## Comments` (2026-12-19, Nachtrag) genannten, die der Grep aus Kriterium 3 erzwingt |
| `tests/unit/shared/plugins/manifest-to-plugin.test.ts` | node | neuer Fall: `manifestToPlugin` setzt nie `defaultSwitch` (Entscheidung 3) |

### Prüfbefehle für den Umsetzer

- Typprüfungen wie in `npm run check:fast`.
- `npx vitest run --project node tests/unit/shared/settings.test.ts tests/unit/shared/plugins tests/unit/main/ipc/plugins tests/unit/main/ipc/routes tests/unit/main/app tests/unit/main/menu tests/unit/main/settings`
- `npx vitest run --project renderer-node tests/unit/renderer/src/composables tests/unit/renderer/src/stores tests/unit/renderer/src/extensions`
- `npx vitest run --project dom tests/unit/renderer/src/components/extensions tests/unit/renderer/src/components/settings tests/unit/renderer/src/components/dialogs`
- `grep -rn disabledPlugins src/ tests/ scripts/` (nur `legacySwitches`, Kommentar, Test).
- E2E: `npm run build:e2e`, dann `node tests/e2e/run.mjs --files=16` und `npm run test:e2e:kern`.

### Doku

- `docs/breaking-changes.md` §Schlüssel der Einstellungen: „`disabledPlugins` wird `pluginSwitches` (erweiterungen/37). Ein gespeichertes `disabledPlugins` liest der Kern weiter als `off` je `id`, solange `pluginSwitches` für sie nichts sagt; der alte Schlüssel bleibt in der Datei. Neu in den Daten einer Kern-Erweiterung: `defaultSwitch`.“
- `docs/architecture.md` (heute Z. 118, 127, 129): `disabledPlugins` → `pluginSwitches` (mit Vorgabe aus `defaultSwitch`).
- `docs/howto/neue-kern-erweiterung.md`: Schritt 1 `defaultSwitch`; Regel „Schalter der Liste“ (Z. 53) `pluginSwitches` statt `disabledPlugins`.
- `.scratch/erweiterungen/specs/architektur.md` §3, Zeile Schalter: `pluginSwitches` mit Vorgabe aus den Daten.

### Gemeinsame Dateien

- `src/shared/settings.ts`, `order.ts`, `define.ts` (shared): mit 19, 26 und 32.
- Die Leser des Schalters mit 25 (`plugin-register`) und 34 (`switched-plugins.ts`); beide sind vorher gelandet.
- Später landende Tickets (19, 24, 28, 29, 30, 31, 32, 36) lesen und schreiben nur `pluginSwitches` über `switchedOff`.

### Risiken

- **Breite Änderung:** Viele Dateien ändern sich um eine Zeile. Früh landen, damit die folgenden Tickets auf `pluginSwitches` aufbauen.
- **Reihenfolge beim Schalten:** `settings.set` gleicht im Hauptprozess synchron ab (`switch.ts`); daran ändert sich nichts.

## Comments

2026-12-18: Herausgelöst aus [32](32-erweiterungs-entwicklung-als-kern-erweiterung.md) nach dem Review der Pläne (Entscheidungen des Nutzers, siehe `spec.md` Nachtrag). Der Plan stammt aus 32 (Entscheidung 2, Festlegungen, Typen, Tests zu Kriterium 1).

2026-12-19 (Umsetzer): Umgesetzt auf `erweiterungen/37-plugin-switches`.
- `defaultSwitch` in `PluginSpec` (nur Kern, `manifestToPlugin` setzt es nicht), `PluginSwitches` und `switchedOff` in `order.ts`.
- `pluginSwitches` ersetzt `disabledPlugins` in `SETTINGS` (höchstens 200 Einträge). `legacySwitches` in `readSettings` liest ein altes `disabledPlugins` mit dem alten Listenschema und `salvage`, legt `pluginSwitches` darüber (ausdrücklich gewinnt) und lässt den alten Schlüssel in der Datei.
- Alle Leser gehen über `switchedOff`: `switch.ts`, `extension-host-parts.ts`, `extension-switch-events.ts`, `routes/extension-events.ts`, `menu.ts`, `plugin-register.ts`, `user-extensions.ts`, `KeyOverviewDialog.vue` und `use-search-sources.ts`. Leser ohne eigene Liste nehmen `corePlugins`, das Register nimmt `register.plugins`. `onSet` vergleicht auf `'pluginSwitches'`. `setEnabled` schreibt immer `'on'` oder `'off'`. Der Store `plugin-failures` beobachtet nur, ob sich `pluginSwitches` ändert, und liest keinen Zustand.
- Tests: `switchesOff(ids)` in `tests/support/switched-plugins.ts` übersetzt eine Liste in den Schalter. `startSwitched` rechnet die Vorgabe mit, sein `dispose()` schreibt `'off'`. Die E2E-Ausgangslage setzt `pluginSwitches: {}`.
- Neue Fälle:
  - `order.test.ts`: 4 Fälle.
  - `shared/settings.test.ts`: 2 Fälle, Übernahme und „ausdrücklich gewinnt“.
  - `main/settings/settings.test.ts`: Rundlauf. Der alte Schlüssel bleibt, `'on'` bleibt nach erneutem Lesen.
  - `switch.test.ts`: Vorgabe aus startet erst mit `'on'`.
  - `use-plugin-states.node.test.ts`: frisch „aus“, Schalten schreibt `'on'`/`'off'`.
- Abweichung von der Testregel: Kriterium 3 verlangt, dass der Grep auf `tests/` nichts findet. Darum sind bestehende `expect(`-Zeilen geändert, keine entfernt; jede prüft dasselbe in der neuen Form (Wieder-an ist `{ id: 'on' }`, nicht `{}`):
  - `SettingsExtensionsGroup.test.ts`: 2 Zeilen (Aus und Wieder-an).
  - `use-extension-list.node.test.ts`: 5 Stellen (Aus-Ein-Folge, `zaehler`, `probe`, leerer Schalter nach Abbrechen, Wieder-an).
  - `use-plugin-states.node.test.ts`: 3 Zeilen.
  - `plugin-register.node.test.ts`: 1 Zeile.
  - `shared/settings.test.ts`: Vorgaben und der Fall „fremde Kennung fällt weg“. Ein `disabledPlugins`, das keine Liste ist, zählt nicht mehr in `invalid`, weil es kein Schlüssel von `SETTINGS` ist.
  - `main/settings/settings.test.ts`: Vorgaben, `pluginSwitches: {}`.
- Abweichung vom Plan: Architektur §3 hatte keine Zeile „Schalter“, sie ist neu. Zusätzlich angepasst: `docs/ereignisse.md` und `docs/erweiterungs-api.md`, die `disabledPlugins` nannten.
- Prüfungen (2026-12-19):
  - `tsc -p tsconfig.node.json`: grün.
  - `vue-tsc -p tsconfig.web.json`: grün (Exit 0).
  - `tsc -p tests/e2e/tsconfig.e2e.json`: grün (Exit 0).
  - `oxlint` und `oxfmt --check` der geänderten Dateien: grün.
  - vitest `node` über `tests/unit/shared`, `main/settings`, `main/menu`, `main/ipc/plugins`, `main/ipc/routes` und `main/app`: grün bis auf den bekannten Fall `extension-trust.test.ts` („Verweise im Ordner…“, EPERM symlink, schon auf der Basis rot).
  - vitest `renderer-node` und `dom` über `composables`, `stores`, `extensions` und `components/{extensions,settings,dialogs}`: 232 Dateien, 1667 Tests grün.
- Nicht geprüft:
  - `npm run check`, also ESLint-Regeln (`tests/lint`), fallow und Abdeckung. Neu importiert wird `corePlugins` in `extension-switch-events.ts` und `routes/extension-events.ts`.
  - E2E (`test:e2e:kern`, `--files=16`). Kriterium 4 ist darum ungeprüft.

2026-12-19 (Umsetzer, Nachtrag nach Review): Ausnahmen der Testregel zeilengenau, Stand des Branchs. Jede Zeile prüft dasselbe in der neuen Form, keine ist entfernt.
- `tests/unit/main/settings/settings.test.ts:66`: Zeile im mehrzeiligen `expect(fresh().all()).toEqual({` ab Z. 36, `disabledPlugins: []` → `pluginSwitches: {}`.
- `tests/unit/shared/settings.test.ts:57`: Zeile im mehrzeiligen `expect(settingDefaults()).toEqual({` ab Z. 8, `disabledPlugins: []` → `pluginSwitches: {}`.
- `tests/unit/shared/settings.test.ts:71`: `values.disabledPlugins` → `values.pluginSwitches`, `['system-monitor', 'inbox']` → `{ 'system-monitor': 'off', inbox: 'off' }`.
- `tests/unit/shared/settings.test.ts:73-74`, im mehrzeiligen `expect(readSettings({ disabledPlugins: 'system-monitor' })).toMatchObject({` ab Z. 72:
  - `values: { pluginSwitches: {} }`.
  - Abschwächung `invalid: ['disabledPlugins']` → `invalid: []`. Ein `disabledPlugins`, das keine Liste ist, steht nicht mehr in `invalid`, weil `disabledPlugins` kein Schlüssel von `SETTINGS` mehr ist; `legacySwitches` lässt ihn still fallen.
- `tests/unit/renderer/src/components/settings/SettingsExtensionsGroup.test.ts:51` (aus) und `:55` (wieder an): Schlüssel `pluginSwitches`, Werte `{ 'system-monitor': 'off' }` und `{ 'system-monitor': 'on' }`. Dazu ohne `expect(`, aber mit geprüftem Zustand: `:64` (`api.emit`, `{ 'system-monitor': 'on' }`), `:61` und `:71` (Ausgangslage `pluginSwitches: { 'system-monitor': 'off' }`).
- `tests/unit/renderer/src/composables/use-extension-list.node.test.ts`:
  - `:64-65`: Zeilen im mehrzeiligen `expect(api.settings.set.mock.calls…).toEqual([` ab Z. 63, Werte `{ probe: 'off' }` und `{ probe: 'on' }`.
  - `:130`: `{ zaehler: 'off' }`.
  - `:139`: `{ probe: 'off' }`.
  - `:146`: `values.pluginSwitches` ist `{}`.
  - `:153`: `{ probe: 'on' }`.
- `tests/unit/renderer/src/composables/use-plugin-states.node.test.ts`:
  - `:37`: `{ 'system-monitor': 'off' }`.
  - `:41`: `values.pluginSwitches` ist `{ 'system-monitor': 'on' }`.
  - `:48`: `{ weg: 'off', 'system-monitor': 'off' }`.
  - Der Testname „Einschalten nimmt sie wieder heraus“ heißt jetzt „Einschalten schreibt ausdrücklich „an““.
- `tests/unit/renderer/src/stores/plugin-register.node.test.ts:45`: `values.pluginSwitches` ist `{ zaehler: 'off' }`.

Ebenfalls nach dem Review:
- `readSettings` legt die ausdrücklichen Einträge zuerst an und füllt mit alten nur bis zur Grenze von 200 auf; so gewinnt „ausdrücklich“ auch am Rand. Testfall in `tests/unit/shared/settings.test.ts`.
- Neuer Fall in `manifest-to-plugin.test.ts`: kein `defaultSwitch` aus dem Manifest.

- 2026-12-21, Abhaken: Kriterien 1–5 angehakt, `stage: verify`. Belege auf fa5c27469: `tests/unit/shared/plugins/order.test.ts` („geänderte Vorgabe erreicht …“) und `tests/unit/shared/settings.test.ts` (Übernahme von `disabledPlugins`, ausdrücklicher Eintrag gewinnt), `tests/unit/main/settings/settings.test.ts` (alter Schlüssel bleibt in der Datei, `fixtures/app-settings/settings-2026-12.json`); `pluginSwitches` in den vier Dokumenten, `erweiterungen/37` in `docs/breaking-changes.md`. CI-Lauf 50871030690 (Versuch 2): Unit-Tests, CI grün und E2E (Linux) grün. Hinweis zu Kriterium 3: Beim Merge von 37 (c88b12208) traf der Grep nur `legacySwitches`, Kommentar und Test; auf HEAD trifft er zusätzlich den Kommentar `src/shared/plugins/define.ts:217`, der aus main kam (architecture/130) und die Einstellung nicht liest. Offen: nichts.
