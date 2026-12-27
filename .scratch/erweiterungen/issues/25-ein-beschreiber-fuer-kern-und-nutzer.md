---
stage: verify
---
# 25: Ein Beschreiber für Kern- und Nutzer-Erweiterungen

**What to build:** Kern- und Nutzer-Erweiterungen gehen durch dieselbe Beschreibung (`Plugin`), dieselbe Liste, denselben Schalter und denselben Store der Behälter. Ein Manifest wird mit `manifestToPlugin` zu einem `Plugin` mit `origin: 'user'`. Der Zweig `origin: 'user'` in `definePlugin`, den heute nur Tests nutzen, wird so der Weg der Nutzer-Erweiterungen. Abgespalten aus dem Review der Erweiterungs-Architektur vom 18. Dezember 2026 (Befund 1, Widerspruch zu Q1 und Q8).

**Type:** task

**Blocked by:** 23, 34

**Status:** ready-for-agent

Plan: [spec.md](../spec.md) (Q1, Q8, Q10, Q11, Q16, Q19, Q24), [Architektur](../specs/architektur.md) §2 (letzter Absatz: „`extension.json` trägt die Daten von `definePlugin`“), `src/shared/plugins/define.ts`, `src/shared/plugins/registry.ts`, `src/shared/plugins/order.ts`, `src/shared/extension-api/manifest.ts`, `src/renderer/src/stores/user-extensions.ts`, `src/renderer/src/extensions/user-entries.ts`, `src/renderer/src/stores/plugin-slots.ts`.

## Entscheidungen

Vom Nutzer am 2026-12-18 abgenommen. Befunde am Code tragen Pfad und Zeile.

1. Befund am Code: Es gibt zwei Systeme.
   - Kern: `definePlugin` (`src/shared/plugins/define.ts:167`), `defineMainPlugin` mit `parts` (`src/main/ipc/plugins/define.ts:79`), `defineRendererPlugin` (`src/renderer/src/plugins/define.ts:102`) mit 12 Behältern im Store `plugin-slots` (`PluginSlots`, `src/renderer/src/frame/plugin-slots.ts:31-53`), dazu Seiten und Befehle des Fensters.
   - Nutzer: `extension.json` (`ExtensionManifest`), `ExtensionModule` und `ExtensionApi` (`src/shared/extension-api/api.ts`) mit Seiten und Befehlen. Die Befehle erscheinen nur in der Suche (`actions`, `user-extensions.ts:234-252`).
   - `origin: 'user'` mit `nameIn`/`NameIn` und der Prüfung `ext.<id>.` in `checkPlugin` (`define.ts:189-215`) nutzen nur Tests: `tests/unit/shared/plugins/registry.test.ts:56`, `ribbon-areas.test.ts:61`, `tests/unit/renderer/src/plugins/slots.node.test.ts:68`.
   - Die Regel für Namen steht doppelt: `nameIn` im Kern, von Hand `${id}.${name}` und `split('.')` im Store (`user-extensions.ts:220, 226, 241, 246`).
   - Der Schalter steht schon in einer Einstellung für beide (`disabledPlugins`), die Zustände aber getrennt: `usePluginStates` für den Kern, `userRunning` für Nutzer.
2. Der Beschreiber ist `Plugin` aus `src/shared/plugins/define.ts`. Statische Typen (Register, `PagesOf`, `Disjoint`) gelten weiter nur für `corePlugins`; Nutzer-Erweiterungen kommen zur Laufzeit dazu, mit `Plugin` als breitem Typ und der Prüfung `plugin-duplicate` beim Laden.
3. `manifestToPlugin(manifest)` ist eine reine Funktion ohne Node und Vue. Sie bildet ab:
   - `contributes.pages` auf `pages`;
   - `settings` (`SettingSpec`) auf Valibot-Schemas mit `settingSchemaOf`;
   - `uses` auf `uses`, `messages` auf den eigenen Katalog;
   - `contract` auf `{}`: Den Vertrag `ext.<id>.*` bringt weiter das Bündel (`ExtensionModule.contract`, erweiterungen/12), und `checkPlugin` prüft seine Kanäle beim Start des Haupt-Teils.
4. Worauf bildet `contributes.commands` ab? `PluginMenuCommand` verlangt `menu` und `section` (`src/shared/plugins/define.ts:30-31`), und `menuCommandsOf` füllt das App-Menü. Befehle im Manifest haben nur `title` und stehen heute nur in der Suche. **Entschieden (Nutzer, 2026-12-18):** (a) auf `uiCommands` (`PluginUiCommand`, `define.ts:49-56`: Titel, optional Kürzel und Platz in der Übersicht, kein Menü); die Suche liest sie von dort. Für Nutzer bleibt alles, wie es war, und [28](28-befehle-menue-kuerzel-und-statuswort-fuer-nutzer-erweiterungen.md) braucht für Menü und Kürzel dann nur Felder im Manifest: Mit `menu` wird ein Befehl zu `menuCommands`, sonst bleibt er in `uiCommands`. Verworfen: (b) `menuCommands` mit optionalem `menu`, (c) eine dritte Art nur für die Suche.
5. Wie wird der Katalog einer Nutzer-Erweiterung zu `messages: { de, en }`? `PluginSpec` verlangt beide Sprachen, das Manifest nur `en` (Q19). **Entschieden (Nutzer, 2026-12-18):** (a) `de` fällt Text für Text auf `en` zurück, und jeder Text trägt seine Sprache für `lang` (wie heute `localized`, `src/renderer/src/extensions/extension-view.ts`). Die Ableitungen bleiben gleich, und Q19 hält. Verworfen: (b) ein fehlendes `de` für `origin: 'user'` in `PluginSpec`.
6. Was 25 nicht baut: neue Behälter für Nutzer (Ribbon, Seitenleiste, Statuswort, eigener Abschnitt, Menü, Kürzel). Die kommen in [28](28-befehle-menue-kuerzel-und-statuswort-fuer-nutzer-erweiterungen.md) und [29](29-ribbon-seitenleiste-und-einstellungsabschnitt-fuer-nutzer-erweiterungen.md). Inhaltsarten kommen in [24](24-inhaltsarten-fuer-nutzer-erweiterungen.md). 25 schafft den einen Weg, über den sie kommen.

## Abnahmekriterien

- [x] `manifestToPlugin` macht aus jedem gültigen Manifest ein `Plugin` mit `origin: 'user'`, das `checkPlugin` besteht; Befehle (als `uiCommands`, Entscheidung 4), Seiten, Einstellungen, `uses` und Katalog (`de` mit Rückfall auf `en` und `lang` je Text, Entscheidung 5) stimmen mit dem Manifest überein. Prüfweg: Unit-Test `tests/unit/shared/plugins/manifest-to-plugin.test.ts` mit den Manifesten aus `fixtures/erweiterungen/`.
- [x] Ein Laufzeit-Register hält Kern- und Nutzer-Erweiterungen in einer Liste und leitet Zustände (`switchedOrder`), Befehle, Seiten und Einstellungen für beide mit denselben Funktionen aus `registry.ts` ab. Trägt eine Nutzer-Erweiterung einen Namen (Befehl, Seite, Einstellung, Bereich), den schon der Kern oder eine andere Erweiterung trägt, ist das ein Ergebnis, kein Wurf: Nur diese Erweiterung steht als fehlgeschlagen mit einem Grund aus `FAILURE_REASONS` (`src/shared/plugins/failure.ts`, neuer Grund `name-conflict`), die übrigen laufen. Die Kern-Liste darf beim Laden weiter werfen (`plugin-duplicate`): Dort ist eine Kollision ein Programmierfehler, den Typprüfung und Tests finden. `userRunning` und die getrennte Rechnung in `usePluginStates` gibt es nicht mehr. Prüfweg: Grep nach `userRunning` in `src/` ohne Treffer; Unit-Test für eine Nutzer-Erweiterung, die eine Kern-Erweiterung in `uses` nennt und als „braucht X“ steht, wenn diese aus ist; Unit-Test mit einer Nutzer-Erweiterung, deren Name schon im Register steht, und einer zweiten ohne Kollision: die erste steht mit `name-conflict`, die zweite läuft, nichts wirft.
- [x] `<id>.<name>` entsteht nur in `nameIn`; der Store der Nutzer-Erweiterungen baut und zerlegt keine Namen von Hand. Prüfweg: Grep nach `` `${id}.${ `` und `split('.')` in `src/renderer/src/stores/user-extensions.ts` ohne Treffer.
- [x] Die Tests mit `origin: 'user'` in `registry.test.ts`, `ribbon-areas.test.ts` und `slots.node.test.ts` bauen ihre Probe über `manifestToPlugin` statt über `definePlugin`. Das gilt auch für `registry.test.ts:155` (`{ ...settingTwin, origin: 'user' }`): Die Probe kommt aus einem Manifest, und der Schlüssel heißt weiter `other.autoSave`. `definePlugin` nimmt kein `origin` mehr an. Prüfweg: Grep nach `origin: 'user'` in `src/shared/plugins/define.ts` (außer im Typ `PluginOrigin`) und in den drei Tests ohne Treffer; Typtest mit `@ts-expect-error` für `definePlugin({ …, origin: 'user' })`; `registry.test.ts` erwartet weiter `other.autoSave`.
- [x] Der Store `plugin-slots` nimmt Teile von Nutzer-Erweiterungen in derselben Form wie die des Kerns (`slotsByPlugin`) und folgt für beide demselben Schalter. Prüfweg: Unit-Test im Projekt `renderer-node` mit einer Probe-Erweiterung je Herkunft, die an- und abgeschaltet wird.
- [x] Für Nutzer bleibt alles, wie es war: Befehle und Seiten in der Suche mit denselben Titeln und IDs, Liste der Erweiterungen, Einstellungen, Vertrauensfrage, abgesicherter Start. Ausnahme ist der Schalter der Liste, der Nutzer-Erweiterungen jetzt wirklich ausschaltet (Fehlerbehebung, Eintrag in `docs/breaking-changes.md`). In Testdateien, die es auf der Basis schon gibt, wird keine `expect(`-Zeile entfernt oder geändert; neue Fälle und Dateien liegen, wo `src/` sie spiegelt. Prüfweg: die Tests unter `tests/unit/renderer/src/extensions/` und `tests/unit/renderer/src/stores/` grün; `git diff <base> -U0 --diff-filter=MD -- tests/unit/renderer/src/extensions tests/unit/renderer/src/stores | grep -E '^-[^-].*\bexpect\('` ohne Treffer; `node tests/e2e/run.mjs --affected` grün.
- [x] `GLOSSARY.md` (Einträge **Erweiterung** und **Kern-Erweiterung**), `docs/howto/neue-kern-erweiterung.md` §Regeln „Namen“, `docs/architecture.md` und `docs/breaking-changes.md` beschreiben den einen Beschreiber. Prüfweg: Grep nach `manifestToPlugin` in allen vier.

## Plan

Stand 2026-12-18, Planungs-Subagent; Review der Pläne eingearbeitet am 2026-12-18. Baut auf den Plänen von 23 und 34 auf (beide blockieren). Aus 23: `corePlugins` geht durch `checkedPlugins`, die Ableitungen in `registry.ts` prüfen nicht mehr, und `vollstaendig.json` hat kein `provides`. Was 25 bewusst nicht ändert, steht unter „Grenzen“.

### Grundentscheidungen (aus Code und Kriterien, ohne Nutzerfrage)

- **Beschreiber und Darstellung.**
  - `Plugin` ist der Beschreiber für Register, Namen, Zustände, Befehle, Seiten, Einstellungsschemas, `uses` und Katalog.
  - Was die Liste darüber hinaus zeigt, liest sie weiter aus `LoadedExtension.manifest`: Art, Grenzen, `scope` und Optionen einer Einstellung (`fieldOf`), Name als `Localized`, Version, Teile, Vertrauen, Entwicklermodus.
  - Grund: Aus `settingSchemaOf` lassen sich Art, Grenzen und `scope` nicht zurücklesen, und `userEntries(list, { disabled, core, values, language })` steht in `user-entries.node.test.ts:101` auf einer `expect`-Zeile. Nach der Testregel (Kriterium 6) bleibt eine bestehende `expect`-Zeile unverändert.
- **Katalog einer Nutzer-Erweiterung (Entscheidung 5).**
  - `messages.en[key] = { text, lang: 'en' }`.
  - `messages.de[key]` nimmt den deutschen Text, sonst den englischen, je mit seinem `lang`. Typ `LocalText { text: string; lang: Language }`.
  - Schlüssel nur aus `en`; ein Schlüssel, den es nur in `de` gibt, fällt weg (Q19: `en` ist Pflicht).
  - Ein Titel liest immer den **eigenen** Katalog der Erweiterung in der Sprache (`plugin.messages[sprache]`). Das gilt für den Kern schon heute: Sein eigener Teil steht im eigenen Katalog unter demselben Pfad.
  - Kataloge von Nutzer-Erweiterungen gehen nie in `messagesOf`, ihr Vertrag nie in `contractOf`. Beides sind statische Register des Kerns. So treffen flache Schlüssel wie `name` keinen Teil des Kerns.
- **Seiten bekommen Namensräume.** `pagesOf`, `pageOptions` und `PagesOf` gehen über `nameIn` bzw. `NameIn`, wie Befehle und Einstellungen. Für den Kern ist das die Identität, `frame/pages.ts` bleibt gleich. Ohne diese Änderung würfen zwei Manifeste mit der Seite `overview` in `merged`.
- **Prüfung beim Hinzufügen gibt ein Ergebnis.**
  - `define.ts` bekommt `pluginProblem(plugin): string | undefined` mit der Kennung, die heute geworfen wird.
  - `checkPlugin` wirft weiter, auf `pluginProblem` gebaut; Aufrufer bleibt `checkedPlugins` aus 23.
  - Das Register fragt bei Nutzer-Erweiterungen `pluginProblem`. Eine Kennung dort ergibt `invalid-manifest`; für `manifestToPlugin` kommt das nie vor, das belegt der Test.
  - Danach folgt die Namensprüfung und danach erst eine Ableitung. `merged` sieht nie eine kollidierende Nutzer-Erweiterung.
- **Wann `name-conflict` eintreten kann.**
  - Nutzer-Namen sind `<id>.<name>`, IDs haben keinen Punkt (`cliName`), der Lader macht IDs eindeutig (Vorrang Nutzerdaten, `reserved-id`). Zwei Nutzer-Erweiterungen kollidieren darum nie.
  - Ein Name des Kerns trifft nur dann, wenn er einen Punkt trägt (etwa ein Schlüssel `zaehler.grenze` einer Kern-Erweiterung). Heute trägt kein Name des Kerns einen.
  - Die Regel ist also eine Abwehr. Der Pflichttest baut den Fall mit einer Kern-Probe, deren Einstellung `zaehler.grenze` heißt. Dazu zählt als Konflikt eine Nutzer-Erweiterung mit der `id` einer schon eingetragenen.
- **Ort des Registers im Fenster.**
  - Neuer Pinia-Store `stores/plugin-register.ts`. Er kennt die Nutzer-Erweiterungen nur über eine Quelle, die der Store `user-extensions` anmeldet (`connectUsers(() => readonly Plugin[])`), und importiert ihn nicht.
  - Grund: `user-extensions` ruft in seinem Setup `usePluginStates()`. Ein `watch(running)` dort wertet sofort aus, ein Import zurück gäbe einen Kreis.
  - `usePluginStates()` bleibt als dünne Fassade über diesem Store, mit derselben Schnittstelle (`states`, `failures`, `running`, `setEnabled`). Die Aufrufer und die Tests in `stores/` (`plugin-failures.node.test.ts`) bleiben unberührt.
- **Hauptprozess bleibt.** `hostOrder` (`src/main/ipc/plugins/host-order.ts`) und `core: () => switchedOrder(corePlugins, …)` (`app/extension-host-parts.ts:106`) ändern sich nicht. `name-conflict` im Hauptprozess baut [19](19-kern-erweiterungen-auf-api-v1-und-start-beim-ersten-gebrauch.md) mit einer gemeinsamen Funktion, die 28 nutzt (Offen 1, entschieden). `registerPlugins` aus diesem Ticket ist dafür die Grundlage: rein, ohne Node und Vue, unter `src/shared/plugins/`.

### Dateien

Neu:
- `src/shared/plugins/manifest-to-plugin.ts`: `manifestToPlugin`, `LocalText`, `textIn(m, key): LocalText | undefined` (liest mit Valibot `v.is`, kein Cast).
- `src/shared/plugins/register.ts`: `registerPlugins(core, users) → { plugins, failed: ReadonlyMap<id, FailureReason> }` und `namesOf(plugin)`.
- `src/renderer/src/stores/plugin-register.ts`: Store mit Register, `switchedOrder`, `states`, `running`, `failed`, `setEnabled`, `connectUsers`.
- `tests/support/user-probe.ts`: `userProbe(json)` liest das Manifest mit `readManifest` und gibt `manifestToPlugin(...)` zurück; ein ungültiges wirft im Test.
- Tests siehe unten.

Geändert:
- `src/shared/plugins/define.ts`:
  - `definePlugin` ohne Typparameter `O`, `spec: Omit<PluginSpec<…, 'core', …>, 'origin'>`, Rückgabe mit `'core'`.
  - `pluginProblem` neu, `checkPlugin` darauf gebaut.
  - Die Köpfe von `origin`, `nameIn` und `settings` sagen: Nutzer-Erweiterungen kommen nur über `manifestToPlugin`.
- `src/shared/plugins/registry.ts`:
  - `pagesOf`, `pageOptions` und `PagesOf` mit `nameIn` bzw. `NameIn`.
  - Neu `ownerOf(list, part: 'pages' | 'uiCommands', name) → { plugin, own } | undefined`, die Umkehrung von `nameIn` durch Vergleich, nie durch Zerlegen.
- `src/shared/plugins/failure.ts`: `'name-conflict'` am Ende von `FAILURE_REASONS`; der Kopf erklärt ihn (setzt das Register im Fenster, erweiterungen/25).
- `src/shared/i18n/de/extensions.ts`, `en/extensions.ts`: `reasons['name-conflict']`: „Name schon vergeben“ / „name already taken“.
- `src/renderer/src/composables/use-plugin-states.ts`: Fassade über `usePluginRegisterStore`.
- `src/renderer/src/stores/user-extensions.ts`:
  - `described` (jede mit gültigem Manifest → `manifestToPlugin`).
  - `ready` (davon die mit `state.kind === 'ready'`) wird mit `connectUsers` angemeldet.
  - `running` = `register.running` geschnitten mit den IDs der Liste.
  - `shown` = Liste mit `register.failed` als `{ kind: 'failed', reason }`, für `entries`, `failureOf` und `startedOf`.
  - `actions`, `page`, `pageTitle` über die Ableitungen und `ownerOf` (siehe Schritt 5).
  - Weg sind `userRunning`, `switches().core` aus `usePluginStates`, `split('.')` und `` `${id}.${name}` ``.
- `src/renderer/src/extensions/user-entries.ts`:
  - `userRunning` fällt weg.
  - `orderOf` baut die Knoten aus `manifestToPlugin` der bereiten (über `registerPlugins([], …)`) und ruft wie bisher `switchedOrder([...core, ...plugins], disabled)`.
  - Neu und frei in `EntryInput`: `failed?: ReadonlyMap<string, FailureReason>` (Name-Konflikte aus dem Register).
  - Die Signatur bleibt, also bleiben die Testaufrufe.
- `src/renderer/src/stores/plugin-slots.ts`:
  - neben `parts` (Kern, schreibbar wie heute; Tests setzen es) neu `userParts` in derselben Form (`slotsByPlugin`);
  - `active` = `[...parts, ...userParts]` gefiltert nach `running` aus dem Register;
  - `paneKindView` liest `paneKindOf(register.plugins, …)` statt `corePlugins`.
  - Bis 28/29 füllt niemand in `src/` `userParts`; das belegt der Test.
- `src/renderer/src/composables/use-search-sources.ts`: Die Aktion trägt `plugin` und `own` aus dem Store; `id.slice(…indexOf('.'))` fällt weg.
- `src/renderer/src/components/extensions/ExtensionPage.vue`: `store.failureOf(props.page.slice(…))` → `store.pageFailure(props.page)` (neu im Store, über `ownerOf`).
- Tests: siehe unten. Doku: siehe unten. Erzeugt: `docs/ereignisse.md`, `packages/extension-api/types/**`.

Gelöscht: nichts als Datei.

### Schritte

1. **`define.ts`** (Kriterium 4):
   - `pluginProblem` und `checkPlugin` wie oben.
   - `definePlugin` ohne Typparameter `O`, der Parameter mit festem `origin?: 'core'`. Dann scheitert `definePlugin({ ...other, origin: 'user' })` an `'user'` gegen `'core'`, auch mit Spread; eine Prüfung auf überzählige Felder greift bei Spreads oft nicht. Rückfälle, wenn die Typprüfung anders entscheidet: `Omit<…, 'origin'>`, dann `origin?: never`. Letzteres bricht bestehende Spreads wie `definePlugin({ ...ribbonProbe, id: 'twin' })`, weil deren Typ `origin?: 'core'` trägt.
   - `checkPlugin` bleibt exportiert (Tests und `checkedPlugins`); meldet fallow ihn als unbenutzt, gehen die Tests über `checkedPlugins`, und der Export fällt.
   - Grep: `origin: 'user'` steht in `define.ts` nur noch im Typ `PluginOrigin` und in `nameIn`. Der Vergleich in `nameIn` ist `=== 'user'`; der Grep zielt auf Objektliterale.
2. **`manifest-to-plugin.ts`** (Kriterium 1). `manifestToPlugin(manifest): UserPlugin`, mit `UserPlugin = Plugin & { readonly origin: 'user' }`; das Literal bleibt, sonst zeigt `NameIn` den blanken Schlüssel.
   - `id`, `origin: 'user'`, `contract: {}` (Entscheidung 3), `menuCommands: {}`.
   - `title: (m) => textIn(m, 'name')?.text ?? manifest.name`.
   - `uiCommands`: je Befehl `{ title: (m) => textIn(m, key)?.text ?? name }`, ohne `keys`, `scope` und `overview` (Entscheidung 4).
   - `pages`: je Seite `{ filter?, hidden? }`, nur gesetzte Felder.
   - `settings`: je Schlüssel `settingSchemaOf(spec)`.
   - `settingLabels`: Titel, bei `choice` `{ title, options: { wert: wert } }`, wie heute in der Liste.
   - `uses: manifest.uses`; `messages` wie oben.
   - Nicht abgebildet: `contributes.paneKinds` (kommt mit 24; bis dahin zeigte `paneKindOf` sonst auf eine Ansicht, die es nicht gibt), `events` (bleiben beim Manifest und beim Host, Q32), `renderer`/`main` (Einstiege, Sache des Laders) und `version`/`minAppVersion`.
   - Die Datei importiert `../extension-api/manifest` und `type Language` aus `../i18n`, ohne Node und Vue. Kein Kreis: Weder `index.ts` noch der Vertrag importieren sie.
3. **`registry.ts`**: `pagesOf`/`pageOptions`/`PagesOf` mit Namensraum und `ownerOf` (Kriterien 2, 3).
4. **`register.ts`** und **`failure.ts`** (Kriterium 2).
   - `namesOf(plugin)` nimmt die Ableitungen aus `registry.ts` je Erweiterung einzeln:
     - `contract:` ← `Object.keys(contractOf([p]))`
     - `setting:` ← `settingsOf([p])`
     - `command:` ← Befehle aus `menuCommandsOf([p])` und `uiCommandsOf([p])`, ein gemeinsamer Raum
     - `page:` ← `pagesOf([p])`
     - `ribbon-area:` ← `ribbonAreasOf([p])`, dazu `command:go-<bereich>`
     - `pane-kind:` ← mit `nameIn`
   - `registerPlugins(core, users)`:
     - Der Kern gilt als geprüft (`checkedPlugins`, 23).
     - Je Nutzer-Erweiterung in Folge: `pluginProblem` → `invalid-manifest`; `id` oder ein Name schon vergeben → `name-conflict`; sonst eintragen.
     - Wirft nie. Ergebnis `{ plugins: [...core, ...eingetragene], failed }`.
   - `'name-conflict'` in `FAILURE_REASONS` und im Katalog.
5. **Fenster** (Kriterien 2, 3, 5, 6).
   - `stores/plugin-register.ts`: `register = registerPlugins(corePlugins, source())`, `order = switchedOrder(register.plugins, [...disabledPlugins, ...coreFailures.keys()])`. Nicht bereite (nicht vertraut, abgesicherter Start, fehlgeschlagen) stehen nicht im Register. Wer sie nutzt, steht wie heute als „braucht X“.
   - `use-plugin-states.ts` wird zur Fassade.
   - `user-extensions.ts` wie unter Dateien. Dazu:
     - `actions(language)`: je laufender Erweiterung `Object.entries(uiCommandsOf([p]))` mit `title(p.messages[language])` und `pagesOf([p])`.
     - Seitentitel und `pageTitle(name, language)`: `ownerOf(described, 'pages', name)`. Der Titel-Schlüssel kommt aus dem Manifest, der Text mit `lang` aus `textIn(p.messages[language], key)`. Ohne Treffer `{ text: name, lang: 'en' }` wie heute.
     - `page(name)` über `ownerOf(ready, 'pages', name)`, sonst `not-running`.
     - `run(id, command)` bleibt; `ExtensionAction` bekommt `plugin` und `own`.
   - `user-entries.ts`: `failed` aus dem Register; die Folge über `registerPlugins` und `switchedOrder`.
   - `plugin-slots.ts` mit `userParts`; `use-search-sources.ts` und `ExtensionPage.vue` ohne Zerlegen von Hand.
   - Danach Grep nach `userRunning` in `src/` und nach `` `${id}.${ `` und `split('.')` im Store: keine Treffer.
   - `entries(language)` übergibt `userEntries` weiter `core`: die IDs aus `register.running`, die zu `corePlugins` gehören. Dazu `failed: register.failed`.
   - Befund am Code: `use-extension-list.toggle(id, false)` fragt erst `app.mayDisablePlugin` und schaltet dann nur, wenn `running.value.has(id)`. `running` kennt heute nur Kern-IDs, darum schaltet der Schalter der Liste eine Nutzer-Erweiterung heute nie aus. `mayDisable` (`src/main/ipc/plugins/switch-off.ts`) sagt für eine fremde ID ja, und `SettingsExtensionsGroup.vue` ruft für jeden Eintrag dasselbe `toggle`. Mit dem einen Register geht sie aus. Neuer Fall in `use-extension-list.node.test.ts`; siehe Abweichungen.
6. **Tests umbauen und neu** (Kriterien 1–6), siehe unten.
7. **Erzeugtes neu schreiben**:
   - `MINIMAP_EVENTS_DOC=write npx vitest run --project node tests/unit/main/ipc/event-catalog-doc.test.ts`: `OFF_REASONS` in `extension.disabled` hat jetzt `name-conflict`.
   - `MINIMAP_API_TYPES=write npx vitest run --project lint tests/lint/typenpaket.test.ts`.
8. **Doku** (Kriterium 7).

### Tests

| Datei | Projekt | Was |
|---|---|---|
| `tests/unit/shared/plugins/manifest-to-plugin.test.ts` (neu) | node | Je Manifest aus `fixtures/erweiterungen/manifeste/gueltig/`: `checkPlugin` wirft nicht, `pluginProblem` ist leer, `origin: 'user'`. Bei `vollstaendig.json`: `uiCommands`-Schlüssel und Titel je Sprache (`Tickets zählen` / `Count tickets`), Seiten mit `filter`, `settingsOf([p])` mit `ticket-zaehler.grenze` usw. samt Vorgaben (`v.getDefaults`), `uses`, `de` mit eigenem Text und `lang: 'de'`. `nur-englisch.json`: `de` fällt auf `en` zurück mit `lang: 'en'`. `nur-daten.json`: leer, `title` gleich `name`. Zu `paneKinds` keine Erwartung (bildet 24 ab; so braucht 24 keine Ausnahme von der Testregel). |
| `tests/unit/shared/plugins/register.test.ts` (neu) | node | Eine Kern-Probe mit Einstellung `zaehler.grenze` und zwei Nutzer-Proben `zaehler` (Einstellung `grenze`) und `andere`: `zaehler` → `name-conflict`, `andere` eingetragen, nichts wirft. Eine Nutzer-Probe mit der `id` einer Kern-Probe → `name-conflict`. Ein Plugin mit Kanal außerhalb `ext.<id>.` (Spread auf eine Manifest-Probe) → `invalid-manifest`. `namesOf` je Art. |
| `tests/unit/shared/plugins/registry.test.ts` | node | `userProbe` aus `tests/support/user-probe.ts` (Manifest `probe` mit Befehl `open`, Einstellung `enabled`). Die Fälle mit `menuCommandsOf`, `overviewPlacesOf` und `iconsOf` für Nutzer ziehen auf `uiCommandsOf` (`probe.open`), denn ein Manifest kennt weder Menü noch Symbol (Entscheidung 4). Der Kanal-Fall nimmt `{ ...userProbe, contract: { probe: { ping } } }` und `checkedPlugins`. Z. 155: `settingTwin` als Manifest-Probe `other` mit Einstellung `autoSave`, Erwartung unverändert `other.autoSave`. Neu: `@ts-expect-error` für `definePlugin({ ...other, origin: 'user' })`; `pagesOf([userProbe])` → `probe.<seite>`; `ownerOf` hin und zurück. |
| `tests/unit/shared/plugins/ribbon-areas.test.ts` | node | `user` = `{ ...userProbe('fremd'), pages: ribbonProbe.pages, ribbonAreas: ribbonProbe.ribbonAreas }`. Ribbon-Bereiche kommen mit 29 ins Manifest, bis dahin per Spread. Erwartung `fremd.probe` bleibt. |
| `tests/unit/renderer/src/plugins/slots.node.test.ts` | renderer-node | dieselbe Probe für `defineRendererPlugin`; Erwartung `fremd.probe` bleibt. |
| `tests/unit/renderer/src/plugins/switched-slots.node.test.ts` | renderer-node | Neuer Fall (Kriterium 5): eine Kern-Probe in `parts` und eine Nutzer-Probe in `userParts`, je mit `statusItems`. Die Nutzer-Probe wird über `connectUsers` eingetragen. Beide sind da; `setEnabled(<id>, false)` nimmt je genau die eine weg, `true` bringt sie wieder. |
| `tests/unit/renderer/src/stores/plugin-register.node.test.ts` (neu, spiegelt `stores/plugin-register.ts`) | renderer-node | Neu (Kriterium 2): Eine Nutzer-Probe mit `uses: ['inbox']` steht nach `setEnabled('inbox', false)` als `needs` mit `inbox`, und `running` hat sie nicht. Eine Nutzer-Probe mit Namenskonflikt steht in `failed`, eine zweite läuft. |
| `tests/unit/renderer/src/composables/use-extension-list.node.test.ts` | renderer-node | Neuer Fall (Befund Schritt 5): `toggle('zaehler', false)` fragt `mayDisablePlugin` und schreibt danach `zaehler` in `disabledPlugins`. |
| `tests/unit/renderer/src/components/extensions/ExtensionPage.test.ts` | dom | bleibt grün; nur anpassen, wenn er `failureOf` ersetzt. |
| `tests/unit/renderer/src/extensions/*`, `tests/unit/renderer/src/stores/*` (bestehende Dateien) | renderer-node | Testregel (Kriterium 6): keine bestehende `expect(`-Zeile entfernt oder geändert; neue Fälle dürfen dazukommen. |
| `tests/unit/main/ipc/event-catalog-doc.test.ts`, `tests/lint/typenpaket.test.ts` | node, lint | neu geschrieben (Schritt 7), danach grün. |

Kein neuer Fake und kein neuer Lint-Test. Die Hilfe `tests/support/user-probe.ts` liegt bei `ribbon-probe.ts`.

### Prüfbefehle für den Umsetzer

- Typprüfungen, inkrementell wie `npm run typecheck`:
  - `npx tsc --noEmit --incremental --tsBuildInfoFile .tsbuildinfo/node.tsbuildinfo -p tsconfig.node.json`
  - `node --max-old-space-size=4096 node_modules/vue-tsc/bin/vue-tsc.js --noEmit --incremental --tsBuildInfoFile .tsbuildinfo/web.tsbuildinfo -p tsconfig.web.json`
  - `npx tsc --noEmit --incremental --tsBuildInfoFile .tsbuildinfo/e2e.tsbuildinfo -p tests/e2e/tsconfig.e2e.json`
- Tests:
  - `npx vitest run --project node tests/unit/shared/plugins tests/unit/shared/extension-api tests/unit/shared/settings tests/unit/shared/i18n tests/unit/main/ipc/event-catalog-doc.test.ts tests/unit/main/ipc/plugins`
  - `npx vitest run --project renderer-node tests/unit/renderer/src/plugins tests/unit/renderer/src/composables tests/unit/renderer/src/extensions tests/unit/renderer/src/stores tests/unit/renderer/src/frame`
  - `npx vitest run --project dom tests/unit/renderer/src/components/extensions tests/unit/renderer/src/components/frame`
- Lint: `npx vitest run --project lint tests/lint/zone-der-erweiterungen.test.ts tests/lint/typenpaket.test.ts tests/lint/feste-texte.test.ts` (falls vorhanden), dazu `npx oxlint` und `npm run quality:change` (fallow: tote Exporte wie `checkPlugin`, Grenzen, Kreise).
- Greps der Kriterien:
  - `userRunning` in `src/`
  - `` `${id}.${ `` und `split('.')` in `src/renderer/src/stores/user-extensions.ts`
  - `origin: 'user'` in `src/shared/plugins/define.ts` und den drei Tests
  - `manifestToPlugin` in den vier Dokumenten
  - Testregel: `git diff <base> -U0 --diff-filter=MD -- tests/unit/renderer/src/extensions tests/unit/renderer/src/stores | grep -E '^-[^-].*\bexpect\('` ohne Treffer
- E2E: `npm run build:e2e`, dann `node tests/e2e/run.mjs --affected`.

### Doku

- `docs/breaking-changes.md`, §Erweiterungs-API, neuer Absatz, Skizze:
  > **Ein Beschreiber für Kern- und Nutzer-Erweiterungen; neuer Grund `name-conflict`** (erweiterungen/25, Stand 18. Dezember 2026):
  > - Ein Manifest wird im Fenster mit `manifestToPlugin` (`src/shared/plugins/manifest-to-plugin.ts`) zu einem `Plugin` mit `origin: 'user'` und kommt mit den Kern-Erweiterungen in ein Register (`registerPlugins`). Abbildung: Befehle als `uiCommands`, Seiten, Einstellungen als Schemas, `uses`, Katalog mit `de`-Rückfall auf `en` und `lang` je Text.
  > - `definePlugin` nimmt kein `origin` mehr; Nutzer-Erweiterungen entstehen nur aus dem Manifest.
  > - Seiten heißen im Register jetzt auch in `pagesOf`/`pageOptions` `<id>.<seite>` (für den Kern unverändert).
  > - Neu in `FAILURE_REASONS` ist `name-conflict`: Eine Nutzer-Erweiterung, deren Name (Befehl, Seite, Einstellung, Bereich) oder `id` schon im Register steht, steht in der Liste des Fensters als fehlgeschlagen, die übrigen laufen. Die Schemas von `extension.disabled` (`reason`) und `user-extensions.list` (`state.reason`) lassen den Wert damit zu. Setzen tut ihn bis [19](19-kern-erweiterungen-auf-api-v1-und-start-beim-ersten-gebrauch.md) nur das Fenster; bis dahin tragen `user-extensions.list`, `extension.disabled` und `extension_status` ihn nie. 19 setzt ihn auch im Hauptprozess und passt diesen Satz an.
  > - **Fehlerbehebung:** Der Schalter der Liste schaltet jetzt auch Nutzer-Erweiterungen aus. Bisher blieb eine Nutzer-Erweiterung an, weil das Fenster nur laufende Kern-Erweiterungen kannte. Weg: Wer eine Nutzer-Erweiterung in der Liste ausgeschaltet hat (`disabledPlugins`), findet sie nach dem Update aus und schaltet sie bei Bedarf wieder ein.
  > - Neu und frei: `pluginProblem`, `ownerOf`.
  > - Weg für bestehende Erweiterungen: keiner nötig; IDs von Befehlen und Seiten, Titel und Einstellungen bleiben. Leser von `extension.disabled` behandeln einen unbekannten `reason` wie jeden anderen Fehlschlag.
- `docs/howto/neue-kern-erweiterung.md` §Regeln „Namen“: Satz ergänzen. „Nutzer-Erweiterungen entstehen nur aus `extension.json` über `manifestToPlugin` (`origin: 'user'`); `definePlugin` ist allein für den Kern. Ein Name des Kerns mit Punkt kann einen Namen `<id>.<name>` treffen; darum tragen Namen des Kerns keinen Punkt, und eine Nutzer-Erweiterung, die doch trifft, steht mit `name-conflict`.“ Unter „Disjunktheit“ ein Halbsatz: Kern gegen Nutzer prüft das Register beim Hinzufügen, als Ergebnis.
- `docs/architecture.md`: Im Punkt „Erweiterungs-Host“ (Z. 127) bzw. „Nutzer-Erweiterungen laden“ (Z. 130) ein Satz: Das Fenster trägt Nutzer-Erweiterungen über `manifestToPlugin` in dasselbe Register ein (`registerPlugins`, Store `plugin-register`, Fassade `usePluginStates`). Zustände, Befehle und Seiten leiten sich für beide mit `registry.ts` ab. In der Zeile `src/shared/plugins/` der Tabelle (Z. 35) kommen `manifest-to-plugin.ts` und `register.ts` dazu.
- `GLOSSARY.md`:
  - **Erweiterung**: Der Satz „eine aus den Nutzerdaten … heißt `Extension`“ wird zu: Beide heißen im Register `Plugin`; eine Nutzer-Erweiterung entsteht aus `ExtensionManifest` mit `manifestToPlugin` (`origin: 'user'`), ihr Bündel bleibt `defineExtension` mit der API v1.
  - **Kern-Erweiterung**: „`Plugin` aus `definePlugin` (nur Kern)“.
- `docs/erweiterungs-api.md`:
  - Z. 125, die Gründe: `name-conflict` dazu.
  - Z. 128: „Befehle und Seiten … aus dem Register (`manifestToPlugin`)“.
- `.scratch/erweiterungen/specs/architektur.md`:
  - §2, letzter Absatz: „… trägt die Daten von `definePlugin`; `manifestToPlugin` macht daraus dasselbe `Plugin` (erweiterungen/25)“.
  - §4: `name-conflict` in die Gründe. 34 stellt §4 auf `FAILURE_REASONS` um, siehe Gemeinsame Dateien.
- Erzeugt: `docs/ereignisse.md`, `packages/extension-api/types/` (Schritt 7).

### Gemeinsame Dateien

- Nicht angefasst:
  - `src/main/ipc/routes/all.ts`, `compose.ts`, `src/main/ipc/plugins/contributions.ts`, `src/renderer/src/frame/plugin-slots.ts`
  - die drei Listen `corePlugins`, `mainPlugins` und `rendererPlugins`; `providePluginSlots` schreibt weiter `parts`.
- Geteilt mit Nachbartickets:
  - `src/shared/plugins/define.ts`, `registry.ts`, `tests/unit/shared/plugins/registry.test.ts`, `ribbon-areas.test.ts`: nach 23 (blockiert); 23 schreibt dieselben Zeilen der Tests um.
  - `docs/breaking-changes.md`, `docs/erweiterungs-api.md`, Architektur §2 (letzter Absatz, derselbe Satz): mit 23, nacheinander.
  - `docs/architecture.md`: mit 22 (neue Zeile der Tabelle „Richtung → Werkzeug“), anderer Abschnitt.
  - `src/shared/plugins/failure.ts`, `architektur.md` §4, `packages/extension-api/types/**`, `docs/breaking-changes.md`: mit 34, das vorher landet (Blocked by). 25 ergänzt §4 um `name-conflict` und schreibt die Typen neu.
  - `docs/howto/neue-kern-erweiterung.md`: mit 22 und 23, verschiedene Abschnitte.
  - `src/renderer/src/stores/plugin-slots.ts`, `stores/user-extensions.ts`, `manifest-to-plugin.ts`: Grundlage für 26, 24, 28 und 29, die danach kommen. Die eine Naht `userSlotsOf(manifest, module)` für `userParts` legt 26 fest; 25 legt nur `userParts` an.
  - `src/shared/plugins/register.ts`: 19 baut darauf die gemeinsame Funktion für `name-conflict` im Hauptprozess.
  - `disabledPlugins` bleibt hier richtig: Den Zustand `pluginSwitches` bringt [37](37-schalter-mit-vorgabe-pluginswitches.md) nach diesem Ticket.

### Risiken

- **Typen mit breiter `id`:** `settingsOf([userProbe])` hat Schlüssel `${string}.${string}`. `toHaveProperty('probe.enabled')` sollte halten, und `Disjoint` gegen `SETTINGS` bleibt leer, solange Schlüssel des Kerns keinen Punkt tragen. Belegt wird das mit den drei Typprüfungen. Rückfall: In Typtests `manifestToPlugin` mit einer generischen `const`-ID (`UserPlugin<'probe'>`) aufrufen.
- **Zwei Rechnungen derselben Folge:** Store (`running`) und Liste (`userEntries`) rufen beide `registerPlugins` + `switchedOrder`, weil die Signatur von `userEntries` fest ist. Das Ergebnis ist gleich gebaut, aber doppelt gerechnet. Der Test in `use-plugin-states.node.test.ts` vergleicht beide einmal.
- **Hauptprozess:** Steht eine Nutzer-Erweiterung im Fenster mit `name-conflict`, startet ihr Haupt-Teil im Host trotzdem, bis 19 landet. Heute ist das nicht erreichbar (siehe Grundentscheidungen); Offen 1 ist entschieden.
- **Verhalten beim Abschalten von Nutzer-Erweiterungen** ändert sich womöglich (Schritt 5, Beobachtung): erst prüfen, dann als Befund festhalten.
- **Zeilen:** `user-extensions.ts` hat 276 Zeilen und bleibt etwa gleich (Namen von Hand fallen, Register kommt). `registry.ts` hat 310, dazu etwa 20. Unter 400.

### Offen (Nutzer): Entschieden am 2026-12-18

1. **Soll der Erweiterungs-Host im Hauptprozess `name-conflict` kennen?**
   - (a) Ja, schon jetzt: Der Lader im Hauptprozess baut dasselbe Register (`registerPlugins(corePlugins, …)`) und lässt `hostOrder` nur eingetragene starten. Das berührt `app/extension-host-parts.ts`, `host-order.ts` und ihre Tests.
   - (b) Nein, mit 19/35: Dort zieht der Hauptprozess ohnehin auf die API v1 und den Host um. Bis dahin ist der Fall unerreichbar.
   - **Entschieden (Nutzer, 2026-12-18):** in [19](19-kern-erweiterungen-auf-api-v1-und-start-beim-ersten-gebrauch.md), nicht hier und nicht in 35. 19 baut eine gemeinsame Funktion für das Register im Hauptprozess mit `name-conflict` (auf `registerPlugins` aus diesem Ticket), lässt `hostOrder` nur eingetragene starten und trägt den Grund in `user-extensions.list`, `extension.disabled` und `extension_status`; 28 nutzt dieselbe Funktion. Bis 19 steht `name-conflict` nur im Fenster. 25 schreibt in den Kopf von `host-order.ts` einen Satz mit Verweis auf 19. Verworfen: (a) hier; (b) in 35.

Abweichungen vom Ticket:
- Die Liste liest Darstellungsdaten (Art und Grenzen der Einstellungen, Name als `Localized`, Version) weiter aus dem Manifest, nicht aus `Plugin`. Das fordert Kriterium 6.
- Die Tests der Nutzer-Probe mit Menü, Symbol, Übersicht und Ribbon prüfen jetzt `uiCommands`, bzw. setzen Ribbon-Bereiche per Spread auf die Manifest-Probe, bis 28/29 sie ins Manifest bringen.
- Beim Hinzufügen ruft das Register `pluginProblem` statt `checkPlugin` (Plan 23 sah `checkPlugin` vor). Die Prüfung ist dieselbe, gibt aber ein Ergebnis statt eines Wurfs. `checkPlugin` bleibt für den Kern (`checkedPlugins`).
- Kriterium 6 („für Nutzer bleibt alles“) gilt mit einer Ausnahme: Der Schalter der Liste schaltet eine Nutzer-Erweiterung jetzt wirklich aus. Bisher tat er nichts (Befund Schritt 5). Das ist eine Fehlerbehebung, eingetragen in `docs/breaking-changes.md` (Entscheidung des Nutzers, 2026-12-18); das Kriterium nennt sie.

## Comments

2026-12-18: Review der Pläne eingearbeitet (Entscheidungen des Nutzers, siehe spec.md Nachtrag).

2026-12-18, Umsetzer (Branch `erweiterungen/25-ein-beschreiber`): umgesetzt nach Plan, in drei Code-Commits und einem Doku-Commit.
- Umgesetzt: `manifestToPlugin` (`src/shared/plugins/manifest-to-plugin.ts`, mit `textIn`, `LocalText`, `UserPlugin`), `pluginProblem` (`checkPlugin` bleibt intern, `checkedPlugins` wirft weiter), `definePlugin` nur mit `origin: 'core'`, Seiten mit Namensraum (`pagesOf`, `pageOptions`, `PagesOf`) und `ownerOf`, `registerPlugins`/`namesOf` (`src/shared/plugins/register.ts`), Grund `name-conflict` (Katalog, Architektur §4, `docs/ereignisse.md` und Typenpaket neu erzeugt), Store `plugin-register` mit `connectUsers`, `usePluginStates` als Fassade, `user-extensions` über Register und `ownerOf` (neu `pageFailure`), `user-entries` ohne `userRunning`, `plugin-slots` mit `userParts`, Suche und `ExtensionPage.vue` ohne Zerlegen, Satz zu 19 im Kopf von `host-order.ts`, Doku (`GLOSSARY.md`, Rezept, `docs/architecture.md`, `docs/breaking-changes.md`, `docs/erweiterungs-api.md`).
- Abweichungen vom Plan:
  - Benannte Abweichung: Testhilfe `userRunning` in `user-entries.node.test.ts:12-21`. Der Test ruft in zwei `expect`-Zeilen (90/91) `userRunning`; damit es aus `src/` geht und die Zeilen unverändert bleiben, ist es dort eine Hilfe im Test (über `userEntries`). Geändert sind nur Import und Hilfe.
  - `core-entries.node.test.ts` hatte eine vierte Probe mit `origin: 'user'` über `definePlugin` (vom Plan nicht genannt); sie kommt jetzt aus einem Manifest, ohne `title` (die `expect`-Zeilen bleiben).
  - `registry.test.ts`: Die Nutzer-Probe kommt aus einem Manifest; Menü und Vertrag per Spread, damit die bestehenden `expect`-Zeilen bleiben. Geändert ist nur die im Kriterium genannte Zeile `other.autoSave`. Der Typtest mit `@ts-expect-error` für `definePlugin({ …, origin: 'user' })` steht mit echtem Literal in einer eigenen Datei `tests/unit/shared/plugins/define.test.ts`; Kriterium 4 nennt diese Datei als Ort des Typtests, der Grep über die drei Tests bleibt leer.
  - Ribbon-Bereiche für die Nutzer-Probe kommen als `ribbonParts` aus `tests/support/ribbon-probe.ts` (ein Spread von `ribbonProbe.ribbonAreas` ist wegen des optionalen Felds unter `exactOptionalPropertyTypes` nicht zuweisbar).
  - Der Test zu Kriterium 5 liegt neu in `tests/unit/renderer/src/stores/plugin-slots.node.test.ts` (spiegelt den Store), nicht in `plugins/switched-slots.node.test.ts`.
  - `userEntries` bekommt kein neues Feld `failed`: Der Store übergibt die Liste mit dem Grund des Registers schon im Zustand (`shown`).
  - `running` im Store `user-extensions` zählt nur bereite, die das Register eintrug: Eine Nutzer-Erweiterung mit der `id` einer Kern-Erweiterung lief sonst mit dieser „mit“. Neuer Fall in `user-extensions.node.test.ts`.
- Prüfungen: `tsc -p tsconfig.node.json`, `vue-tsc -p tsconfig.web.json`, `tsc -p tests/e2e/tsconfig.e2e.json` ohne Fehler; Vitest `node` (`tests/unit/shared`, `tests/unit/main/ipc`: 4704 grün, 1 rot: `extension-trust.test.ts` „Verweise im Ordner…“, auf der Basis schon rot, EPERM symlink), `renderer-node` (plugins, composables, extensions, stores, frame: 1122 grün), `ssr` und `clickdummy` (211 grün), weitere Leser (`SettingsExtensionsGroup`, `extension-host-parts`, `packages/extension-api`: grün), `dom` (components/extensions, frame, search: 452 grün), `lint` (`zone-der-erweiterungen`, `typenpaket`, `feste-texte`: grün); `oxlint` und `eslint` auf den geänderten Dateien ohne Befund; Greps der Kriterien 2–4 und die Testregel (`git diff 519c6cba8 … tests/unit/renderer/src/extensions tests/unit/renderer/src/stores`) ohne Treffer.
- `npm run quality:change -- --base 519c6cba8`: keine Befunde (ohne Coverage, CRAP geschätzt).
- `mayDisable` (`src/main/ipc/plugins/switch-off.ts`) sagt für eine ID außerhalb von `corePlugins` ja (keine Felder ihrer Inhaltsarten, keine laufende Arbeit); die Fehlerbehebung hält.
- Nachtrag nach dem Review (2026-12-19):
  - Vergleichstest „Zwei Rechnungen derselben Folge“ in `tests/unit/renderer/src/stores/plugin-register.node.test.ts` (spiegelt den Store): Kern-Erweiterung im Hauptprozess fehlgeschlagen, Nutzer-Erweiterung nennt sie in `uses`; Store-`running` und Folge in `userEntries` stimmen überein.
  - `page(name)` reicht wie auf der Basis an das Bündel weiter: Eine Seite, die das Manifest nicht nennt, ergibt `unknown-page`, nicht `not-running`. Die Erweiterung findet `nameIn(plugin, '')` als Präfix, ohne Zerlegen von Hand. Neuer Fall in `user-extensions.node.test.ts`.
  - `docs/breaking-changes.md`: Der Weg der Fehlerbehebung sagt jetzt, dass nichts zu übernehmen ist.
  - Hinweise für Nachfolger, nicht umgesetzt: 26 sollte `userParts` auch über `register.failed` filtern (eine Erweiterung mit `name-conflict` darf nichts beitragen; heute leistet das `running`). 29: „Gehe zu“ heißt in `namesOf` `command:go-<id>.<bereich>`, die Spec will `<id>.go-<bereich>`; beim Umstellen `namesOf` und `stoppedCommands` mitziehen. `ribbonAreasOf` (über `namesOf` in `registerPlugins`) wirft nicht, `inRibbonOrder` aber bei unbekanntem `before`; für Nutzer-Bereiche muss das ein Ergebnis werden, sonst wirft der Weg aus dem Manifest.
- Nicht geprüft: `npm run check`, E2E (`run.mjs --affected --list` wählt gegen `main` die ganze erste Stufe; nicht gelaufen), die Live-App.

- 2026-12-21, Abhaken: Kriterien 1–7 angehakt, `stage: verify`. Belege auf fa5c27469: `tests/unit/shared/plugins/manifest-to-plugin.test.ts` (Fixtures `fixtures/erweiterungen/manifeste/gueltig/`), `register.test.ts` und `plugin-register.node.test.ts` („braucht X“, `name-conflict`), Grep nach `userRunning` in `src/` und nach Namensbau in `user-extensions.ts` ohne Treffer, `@ts-expect-error` in `define.test.ts`, `plugin-slots.node.test.ts` mit Probe je Herkunft; im Merge von 25 (9780ff4c1) keine `expect(`-Zeile entfernt; `manifestToPlugin` in allen vier Dokumenten. CI-Lauf 50871030690 (Versuch 2): Unit-Tests 1–3/3, Coverage und fallow, CI grün und E2E (Linux) grün. Offen: nichts.
