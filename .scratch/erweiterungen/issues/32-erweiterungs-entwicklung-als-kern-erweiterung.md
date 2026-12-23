---
stage: backlog
---
# 32: Erweiterungs-Entwicklung als Kern-Erweiterung, standardmäßig aus

**What to build:** Der Autoren-Weg wird eine Kern-Erweiterung „Erweiterungs-Entwicklung“, die standardmäßig aus ist. Dazu gehören der Entwicklermodus mit Entwicklungsordner, der MCP-Werkzeugsatz „extensions“, die Session-Vorlage „Neue Erweiterung“ und der Befehl „Neue Erweiterung…“ in der Befehlspalette (aus 21). Wer keine Erweiterungen baut, sieht davon nichts. Lader, Vertrauensfrage und Erweiterungs-Host bleiben Kern. Abgespalten aus dem Review der Erweiterungs-Architektur vom 18. Dezember 2026 (Befund 8).

**Type:** task

**Blocked by:** 19, 22, 26, 35, 37

**Status:** claimed

Plan: [spec.md](../spec.md) (Q7, Q8, Q11, Q17, Q25, Q35, Q36, Nachtrag „Entscheidungen nach dem Review der Pläne“), Tickets [26](26-faehigkeiten-statt-einzel-haken.md), [13](13-autoren-weg-fuer-agenten.md), [17](17-mcp-werkzeuge-fuer-erweiterungen.md), [21](21-neue-erweiterung-in-der-befehlspalette.md) (hier aufgegangen), [37](37-schalter-mit-vorgabe-pluginswitches.md) (Schalter), `docs/erweiterungs-api.md`, Glossar **Entwicklermodus**.

## Entscheidungen

Vom Nutzer am 2026-12-18 abgenommen. Befunde am Code tragen Pfad und Zeile.

1. Befund am Code, was heute zum Autoren-Weg gehört:
   - Haupt: `src/main/ipc/plugins/extension-development.ts`, `extension-tools.ts` (im Ordner des Hosts, nicht in einem Ordner je Erweiterung), `src/main/ipc/routes/extension-development.ts`, `src/main/adapters/extension-tools/`.
   - Geteilt: `src/shared/extension-tools/`, `src/shared/contract/extension-development.ts`.
   - Renderer: `src/renderer/src/stores/extension-development.ts`.
   - Verdrahtung: `routeExtensionDevelopment` in `src/main/ipc/routes/all.ts:286` und `extensionTools` (Zeile 205-206).
   Der Lader kennt den Entwicklermodus direkt: `development.covers` hebt die Vertrauensfrage für den Entwicklungsordner auf (`src/main/ipc/plugins/user-extensions.ts:46, 75, 129, 173, 235`).
2. „Standardmäßig aus“ gibt es noch nicht. Der Schalter ist eine Verbotsliste (`disabledPlugins`, `src/shared/settings.ts:218`), jede Kern-Erweiterung ist also an, bis jemand sie abschaltet.
   Wie wird eine Kern-Erweiterung standardmäßig aus? **Entschieden (Nutzer, 2026-12-18):** (c) ein Zustand je Erweiterung (`pluginSwitches: { <id>: 'on' | 'off' }`), der die Vorgabe aus den Daten nur überschreibt, wenn er gesetzt ist. Es ist ein Schlüssel statt zwei, und eine spätere Änderung der Vorgabe erreicht alle, die nie geschaltet haben. `disabledPlugins` wird beim Lesen übernommen (`docs/breaking-changes.md`). Verworfen: (a) `enabledByDefault: false` mit zweiter Liste `enabledPlugins`; (b) eine Vorgabe für `disabledPlugins` beim ersten Lesen.
   **Entschieden (Nutzer, 2026-12-18), nach dem Review der Pläne:** Der Schalter mit Vorgabe ist ein eigenes Ticket, [37](37-schalter-mit-vorgabe-pluginswitches.md), das vorher landet. 32 erklärt nur in seinen Daten `defaultSwitch: 'off'`.
3. Was wird aus dem eigenen Schalter des Entwicklermodus (`extension-development.set-on`)? **Entschieden (Nutzer, 2026-12-18):** (a) Er fällt weg: Die Erweiterung an heißt Entwicklermodus an, der Entwicklungsordner wird ihre Einstellung. Zwei Schalter für dasselbe verwirren; der Ordner bleibt eng gefasst wie heute. Verworfen: (b) der Schalter als Einstellung der Erweiterung.
4. Die Ausnahme von der Vertrauensfrage („Ordner ohne Vertrauensfrage“) darf nur eine eingebaute Erweiterung anbieten (im Code `origin: 'core'`, `src/shared/plugins/define.ts:22`). Das ist eine benannte Ausnahme von Q8: Eine Nutzer-Erweiterung, die die Vertrauensfrage aufheben könnte, höbe Q7 auf. Bietet eine Nutzer-Erweiterung sie an, weist der Host das ab. Ist die Erweiterung aus, gilt die Vertrauensfrage für jeden Ordner sofort wieder.
   Wie kommt die Ausnahme vom Lader weg? **Entschieden (Nutzer, 2026-12-18):** (a) als Fähigkeit des Kerns `trust-exemption` (Regel „ein Anbieter“, nur für `origin: 'core'`) nach [26](26-faehigkeiten-statt-einzel-haken.md); darum steht 26 unter „Blocked by“. Genau ein Anbieter, und der Kern fragt ihn nach fester Schnittstelle; das ist der Fall, für den 26 Fähigkeiten einführt. Verworfen: (b) ein Beitrag `trustExempt(root, id)` in `MainContributions`, weil das wieder ein Einzel-Haken wäre.
5. Die ID ist `extension-development`. Vertrag (`extension-development.*`), Ereignis `user-extensions.reloaded` und die Datei `userData/extension-development.json` behalten ihre Namen.
6. Ticket [21](21-neue-erweiterung-in-der-befehlspalette.md) („Neue Erweiterung…“ in der Befehlspalette) ist hier aufgegangen. **Entschieden (Nutzer, 2026-12-18):** Der Befehl entsteht in diesem Ticket in den Daten der Erweiterung; seine Kriterien stehen unten.
7. Wer darf `session-tools` anbieten? **Entschieden (Nutzer, 2026-12-18):** `OFFERED_BY: 'core'`. Vorerst bieten nur Kern-Erweiterungen Werkzeugsätze für Sessions an, obwohl alle Methoden asynchron sind und der Weg über den Host (35) technisch ginge. Ob Nutzer-Erweiterungen Sessions einen Werkzeugsatz geben dürfen, ist eine spätere eigene Entscheidung (Q35/Q36). Bietet eine Nutzer-Erweiterung `session-tools` an, ist ihr Manifest `invalid-manifest` mit Pfad `capabilities`.

Die Fragen aus dem Plan sind entschieden, siehe „Entschieden nach dem Review“ am Ende des Plans.

## Abnahmekriterien

- [x] `extension-development` erklärt in ihren Daten `defaultSwitch: 'off'` (Schalter aus [37](37-schalter-mit-vorgabe-pluginswitches.md)) und steht frisch als „aus“. Prüfweg: Unit-Test `tests/unit/shared/plugins/extension-development.test.ts`.
- [ ] `extension-development` steht in den drei Listen und ist nach einer frischen Installation aus. Ohne sie gibt es keinen Abschnitt „Entwicklung“, keine Vorlage „Neue Erweiterung“, keinen Befehl „Neue Erweiterung…“ und keinen Werkzeugsatz „extensions“. Prüfweg: E2E-Journey mit frischem Profil; Grep nach `routeExtensionDevelopment` in `src/main/ipc/routes/all.ts` ohne Treffer.
- [x] Der eigene Schalter des Entwicklermodus ist weg (Entscheidung 3): Erweiterung an heißt Entwicklermodus an, der Entwicklungsordner ist eine Einstellung der Erweiterung, gespeichert in ihrer eigenen Datei `userData/extension-development.json` und gezeigt in ihrem Abschnitt. Prüfweg: Grep nach `set-on` in `src/shared/contract/extension-development.ts` ohne Treffer; Unit-Test, dass der Entwicklungsordner aus dieser Datei kommt.
- [x] Der Lader kennt den Entwicklermodus nicht mehr direkt, sondern fragt die Fähigkeit `trust-exemption` (Entscheidung 4). Abschalten stellt die Vertrauensfrage für den Entwicklungsordner sofort wieder her, ohne Neustart. Prüfweg: Grep nach `ExtensionDevelopment` in `src/main/ipc/plugins/user-extensions.ts` ohne Treffer; `src/shared/capabilities/trust-exemption.ts` erklärt die Fähigkeit, und der Katalog-Test aus 26 kennt sie; Unit-Test mit Fake-Ordner.
- [x] Bietet eine Nutzer-Erweiterung die Ausnahme von der Vertrauensfrage an (`trust-exemption` unter `capabilities`), weist der Host sie ab (Grund aus `FAILURE_REASONS`, beim Manifest `invalid-manifest` mit Pfad `capabilities`), und die Vertrauensfrage gilt für ihren Ordner weiter. Prüfweg: Unit-Test mit einer Probe über `manifestToPlugin`.
- [x] Der Werkzeugsatz beim Start einer Session kommt über die Fähigkeit `session-tools` (Haupt, Regel „viele“, `OFFERED_BY: 'core'`, Entscheidung 7), die dieses Ticket baut; `extension-development` meldet sich als Anbieter an, das Studio folgt in [36](36-design-studio-in-die-erweiterung-umziehen.md). Ohne Anbieter startet eine Session ohne Werkzeugsatz. Prüfweg: Grep nach `extensionTools` in `src/main/ipc/routes/all.ts` und `src/main/sessions/` ohne Treffer; `tests/unit/shared/capabilities/catalog.test.ts` kennt `session-tools`; Unit-Test in `tests/unit/main/sessions/` mit zwei Probe-Anbietern (beide Konfigurationen) und ohne Anbieter (keine).
- [x] Bietet eine Nutzer-Erweiterung `session-tools` an (unter `capabilities`), ist ihr Manifest `invalid-manifest` mit Pfad `capabilities`; `createCapabilities.add` nimmt die Fähigkeit von keiner `id` außerhalb von `order` des Kerns an (Entscheidung 7). Prüfweg: Unit-Tests `tests/unit/shared/plugins/register.test.ts` (Probe über `manifestToPlugin` mit `capabilities: ['session-tools']`) und `tests/unit/main/ipc/plugins/capabilities.test.ts`.
- [x] Nach dem Abschalten bekommen Sessions mit Grant für „extensions“ auf `reload` und `status` den Grund `switched-off` (neu in `EXTENSION_TOOL_REASONS`); neue Grants gibt es nicht. Prüfweg: Unit-Test unter `tests/unit/main/adapters/extension-tools/`.
- [x] „Neue Erweiterung…“ ist in der Befehlspalette zu finden (de und en, Text aus dem Katalog der Erweiterung) und startet denselben Ablauf wie der Eintrag in den Einstellungen: ein Eintrag in `uiCommands` mit `opens: { settings: true }` (Form aus 19), der zur eigenen Zeile in Einstellungen › Erweiterungen springt, sie aufklappt und den Abschnitt fokussiert. *(aus 21, aufgegangen 2026-12-18)* Prüfweg: Komponenten- oder Unit-Test, dass der Befehl in der Palette steht und den Abschnitt öffnet; E2E-Abzweig unten.
- [x] Der Befehl steht im Befehlsregister wie die anderen Befehle. Ist `extension-development` aus, fehlt er in Palette und Kürzel-Übersicht; im abgesicherten Start verhält er sich wie der Eintrag im Abschnitt der Erweiterung. *(aus 21, aufgegangen 2026-12-18)* Prüfweg: Unit-Test für Register und abgesicherten Modus.
- [x] Die Probe „Entfernen“ ([22](22-probe-entfernen-automatisiert.md)) ist für `extension-development` grün; Lader, Vertrauensfrage und Erweiterungs-Host übersetzen ohne sie. Prüfweg: Befehl `npm run probe:remove -- extension-development`; CI-Job.
- [x] Die Erlaubnisliste `ALLOWED` in `tests/lint/core-glieder.test.ts` (aus 19) hat einen Eintrag `extension-development`, der jedes Glied von `core` nennt, das der Haupt-Teil nutzt (etwa `quitting`), mit Begründung; ein Glied ohne Eintrag lässt den Test scheitern. Prüfweg: `npx vitest run --project lint tests/lint/core-glieder.test.ts`.
- [x] `GLOSSARY.md` (**Entwicklermodus**), `docs/erweiterungs-api.md` und `docs/breaking-changes.md` sagen, dass der Autoren-Weg eine Kern-Erweiterung ist, die man einschaltet; `docs/breaking-changes.md` nennt, dass der Entwicklermodus nach dem Update aus ist (einmal einschalten), die Fähigkeit `session-tools` und den Grund `switched-off`. Prüfweg: Grep nach `extension-development` in den drei Dateien und nach `erweiterungen/32` in `docs/breaking-changes.md`.

## Plan

Stand 2026-12-18, Planungs-Subagent, am Code geprüft; Review der Pläne am 2026-12-18 eingearbeitet. Baut auf den Plänen auf:
- **19:** Haupt-Teil mit Kontext `{ api, own, closes, used, core }` (`core` nur nach `ALLOWED`); Start beim ersten Gebrauch über Stellvertreter (`core-activation.ts`); `environmentOpened` löst den Start aus; `mainPlugins`/`rendererPlugins` sind Sätze nach `id`; `RendererPlugin.commands` (Fabriken) fällt weg, ein Befehl öffnet nur mit `opens`. Die Union von `opens` legt 19 fest, mit `{ settings: true }` für dieses Ticket, und `opens` gilt auch für `uiCommands`.
- **22:** `scripts/quality/plugin-removal.json` und `npm run probe:remove -- <id>`.
- **25:** Register `registerPlugins`, `manifestToPlugin`, `pluginProblem`.
- **26:** Katalog `src/shared/capabilities/` (`names.ts` mit `OFFERED_BY`/`userMayOffer`) und Register `createCapabilities(log, order)` mit `add/get/all/standIn`. Laut 26 entsteht das Register in `composeContributions`, vor `schemeParts` (am Code bestätigt: `compose.ts:158` vor `:180`).
- **29:** der Behälter `slots.settingsSections[id]` (ein Behälter für Kern und Nutzer; Kern-Erweiterungen füllen ihn über ihren Renderer-Teil, Nutzer über `userParts` mit `contributes.settingsSection: true`).
- **34:** Testhelfer `startSwitched` in `tests/support/switched-plugins.ts`.
- **35:** Haupt-Fähigkeiten über den Erweiterungs-Host, drei Sperren für Nutzer; danach ist `message-delivery` `OFFERED_BY: 'any'`; asynchrone Methoden machen eine Fähigkeit nicht von selbst `any` (`session-tools` bleibt `core`, Entscheidung 7). Die Fälle mit dem Namen `trust-exemption` überlässt 35 diesem Ticket.
- **37:** `pluginSwitches`, `defaultSwitch` und `switchedOff`; kein Leser von `disabledPlugins` mehr.

**21 ist hier aufgegangen.** Am Code gibt es keinen Befehl in Palette oder Register, nur den Knopf in `ExtensionDeveloper.vue:55`. Dieses Ticket legt den Befehl `new-extension` in den Daten der Erweiterung an (Entscheidung 6, „Entschieden nach dem Review“ 2).

### Befunde am Code über Entscheidung 1 hinaus

- **Session-Start:** Der Kern nutzt den Dienst der Erweiterung. `new-session.ts:139, 389` und `sessions/start-tools.ts` rufen `extensionTools.start`. `RouteDependencies.extensionTools` (`all.ts:205-206`) füllt `extension-host-parts.ts:113-123, 142`. Nach 26 geht so etwas nur über eine Fähigkeit: `session-tools` (unten). Das Studio hat dieselbe Form (`studioTool.start`/`bind`/`cancel`/`wake`) und meldet sich in 36 an.
- **Port der Werkzeuge:** `extensionToolsHost` hängt in `AppParts.extensionHost.tools` (`host-parts.ts:131`). Gehört er der Erweiterung, wird er ein Port in `pluginPorts` (Howto, Schritt 3).
- **MCP-Prozess:** `adapters/mcp-server-process.ts`, `shared/mcp/server-switch.ts` (Art `extensions`) und `shared/claude/claude-cli.ts` (`extensionToolsStartArguments`) kennen den Server „extensions“. Den Typ `ExtensionTarget` aus `shared/extension-tools/tools.ts` lesen `shared/new-session.ts:96`, `contract/new-session.ts` und `renderer/src/sessions/dialog-preset.ts:73`.
- **Oberfläche des Kerns:**
  - `SettingsExtensionsGroup.vue` bindet den Store `extension-development` ein.
  - `SettingsExtensions.vue` bindet `ExtensionDeveloper.vue` ein, mit den Props `withDeveloper`, `developer`, `developerFolder` und `here`.
  - `ExtensionRow.vue:70` zeigt „Neu laden“ nur mit `developer && entry.development`.
  - Einen Behälter „eigener Abschnitt in den Einstellungen“ (Q13, Architektur §5) bringt 29 (`slots.settingsSections`).
- **Texte:** Die Texte stehen im Kern-Katalog unter `extensions.developer.*` (`i18n/de/extensions.ts:~50-90`). Nur `reload` und `reloadOf` braucht der Kern weiter (`ExtensionRow`).
- **Vertrauensfrage sofort zurück:** Das gelingt nicht schon damit, dass `covers` falsch wird.
  - `folders[scope].ready` liefert weiter Bytes (`respond`).
  - `mainParts()` gibt den Haupt-Teil weiter an den Host, bis zum nächsten `list()`.
  - Heute liest erst `setOn → changed()` im Store die Liste neu (`stores/extension-development.ts:38`), und dieser Weg fällt weg.
- **Leser des Schalters:** Mit 37 gelandet; alle lesen `pluginSwitches` über `switchedOff`. Dieses Ticket fügt keinen Leser von `disabledPlugins` hinzu.
- **Fake-API:** `tests/unit/fake-api.ts:131` antwortet auf `extensionDevelopment.state`.

### Festlegungen (aus Ticket, Spec und Hausstil)

- **Vorgabe:** Die Daten von `extension-development` tragen `defaultSwitch: 'off'` (Feld aus 37). Sonst ändert dieses Ticket am Schalter nichts.
- **Fähigkeit `trust-exemption`:**
  - Haupt, Regel „ein Anbieter“, `OFFERED_BY: 'core'` für immer (benannte Ausnahme von Q8).
  - Methode `covers({ id, environment? }) → { value: boolean }`, `sync: true`. Ohne `environment` ist der Ort `userData/extensions/<id>`, sonst `<environment>/.minimap/extensions/<id>`. Den Pfad setzt die Erweiterung mit den Regeln ihrer `platform` zusammen, wie heute `covers(path, ...parts)`; der Lader kennt keine Plattform.
  - Der Lader fragt sie nur über `exemptOf(capabilities, log)` in `src/main/ipc/plugins/trust-exemption.ts` (Zone `plugin-host-main`). **Geschlossen bei Fehlern:** Nur `{ value: true }` hebt die Frage auf; kein Anbieter, `unavailable` oder ein Wurf heißt, die Frage gilt.
- **Fähigkeit `session-tools`** („Entschieden nach dem Review“ 1):
  - Haupt, Regel „viele“, `OFFERED_BY: 'core'` (Entscheidung 7): Vorerst bieten nur Kern-Erweiterungen Werkzeugsätze an. Die Methoden sind trotzdem alle asynchron, damit eine spätere Öffnung für Nutzer über den Host (35) nur die Zeile in `names.ts` ändert (eigene Entscheidung, Q35/Q36).
  - Gebaut in diesem Ticket: `src/shared/capabilities/session-tools.ts`, Name in `names.ts`, Katalog-Eintrag.
  - Methoden `start`, `bind`, `cancel`, `wake` (Skizze unten). Jeder Anbieter gibt alle vier; wer einen Lebensschritt nicht braucht, antwortet `{ value: undefined }`. `extension-development` braucht nur `start` und `wake` (Grant erneuern); `bind`/`cancel` sind für das Studio (36).
  - Der Kern fragt `capabilities.all('session-tools')` in der Folge des Registers: `new-session.ts`, `start-tools.ts`, `sessions/resume.ts` (`wake`) und die Inbox (`wake`, heute `parts.studioTool.wake`, `ipc/plugins/inbox/index.ts:68, 142`; umgestellt erst in 36, wenn das Studio Anbieter wird). Jede Antwort mit `config` wird ein eigenes `--mcp-config`. `unavailable` oder kein Anbieter heißt: dieser Werkzeugsatz fehlt, die Session startet trotzdem.
  - Die Fähigkeit trägt keinen Namen eines Werkzeugsatzes im Kern; den Server nennt der Anbieter in seiner Antwort (`server`).
- **Vierte Sperre (zu den drei aus 35):** `createCapabilities.add(id, name, impl)` nimmt eine Fähigkeit mit `OFFERED_BY: 'core'` nur von einer `id` aus `order` des Kerns an. Sonst gibt es einen Eintrag im Protokoll und ein leeres `Disposable`.
- **Sofort ohne Neustart:**
  - `createCapabilities` bekommt `onChange(name, listener): Disposable`. Es meldet sich, wenn sich der Anbieter von `get(name)` ändert (`add`, Abbau).
  - `extension-host-parts.ts` hört auf `trust-exemption` und ruft dann `userExtensions.exemptionChanged()` und `host.refresh()`.
  - `exemptionChanged` nimmt jede ausgelieferte Erweiterung ohne Frage aus `folders[*].ready` (`Served.exempt`) und erhöht die Generation ihres Ordners. Danach liefert `respond` 404, `mainParts()` hat sie nicht mehr, und eine laufende Lesung schreibt nichts zurück.
  - Die Fenster: Der Store `user-extensions` liest die Liste neu, wenn sich `pluginSwitches` ändert (`watch`).
  - Reihenfolge: `settings.set` und `user-extensions.list` laufen über dieselbe Verbindung. Das Setzen gleicht im Hauptprozess synchron ab (`switch.ts`), also sieht die Liste den neuen Stand.
  - Wählt der Nutzer einen anderen Ordner, ruft die Route `choose-folder` dasselbe (`exemptionChanged`, `refresh`). Der Store liest danach neu wie heute.
- **Eigener Schalter weg (Entscheidung 3):**
  - `extension-development.set-on` fällt; `state` liefert `{ folder?, here }` ohne `on`.
  - `ExtensionDevelopment` verliert `setOn`, `state().on` und die Prüfung „nur solange an“. Läuft die Erweiterung, gilt der Ordner.
  - Der Ordner bleibt in seiner eigenen Datei `userData/extension-development.json` und kommt nur über `choose-folder` (Entscheidung 5, „Entschieden nach dem Review“ 3).
  - Ein gespeichertes `on` wird nicht mehr gelesen („Entschieden nach dem Review“ 4).
- **Abschnitt in den Einstellungen:**
  - Der Renderer-Teil füllt den Behälter `settingsSections` aus 29 (`slots.settingsSections['extension-development']`): eine Komponente unter ihrer Zeile in der Liste der Erweiterungen, unter den Feldern aus dem Schema, sichtbar, solange sie läuft und die Zeile offen ist. 32 baut den Behälter nicht.
  - „Entwicklung“ wird der Abschnitt der Erweiterung, nicht mehr ein fester Block des Kerns.
  - „Neu laden“ in `ExtensionRow` hängt nur noch an der Marke `development`. Die setzt der Lader nur, solange die Fähigkeit sie deckt.
- **Befehl „Neue Erweiterung…“ (aus 21):** Eintrag `new-extension` in `uiCommands` der Daten, mit `opens: { settings: true }`. Er springt zur eigenen Zeile in Einstellungen › Erweiterungen, klappt sie auf und fokussiert den Abschnitt (die Kennung). Er steht in Palette und Übersicht, nicht im Menü. Ist die Erweiterung aus, fehlt er.
- **Werkzeuge nach dem Abschalten (Kriterium 7):**
  - Das Gateway gehört dem Bereich der Erweiterung, als `closes(tools)`.
  - `close()` überschreibt jede Datei eines Grants mit `{ "off": true }` (0600, über `writeConfig`) und schließt die Pipe, **nur wenn die App weiterläuft** (`core.quitting()`, wie `quitting` in `composeContributions`; Glied in `ALLOWED`). Beim Beenden endet der Bereich ebenso (`switchMainPlugins.dispose`), dann bleiben die Dateien, und der MCP-Prozess sagt weiter `app-not-running`. Der Umsetzer prüft am Code, dass `quitting` vor dem Abbau der Routen gesetzt ist.
  - `askApp` liest `off` als Grund `switched-off` („Entschieden nach dem Review“ 5).
  - Die gespeicherten Grants in `extension-tools.json` bleiben (Q23: abschalten, nicht deinstallieren).
  - Neue Grants gibt es nicht, weil ohne die Erweiterung kein Anbieter von `session-tools` eine Datei für „extensions“ liefert.
  - Wieder eingeschaltet schreibt `resume` die Dateien je Ordner neu.
- **Auslöser für `resume` unter 19:** `contributes.environmentOpened(own, root)` ruft `tools.resume(root)`, also nur die Grants dieses Ordners. `environmentOpened` startet die Erweiterung (Tabelle in 19). Ein `resume` aller Grants beim Start der App entfällt.
- **Einschalten:** Das Einschalten holt `environmentOpened` für schon offene Ordner nach (Howto, Regel „Schalter der Liste“), also schreibt `resume(root)` die Adresse der Pipe wieder in die Grants. Das Neulesen des Fensters geht über die Route `user-extensions.list`; sie ruft `host.refresh()` (`routes/user-extensions.ts:45-50`), also startet der Haupt-Teil der Erweiterung im Entwicklungsordner wieder.
- **MCP-Prozess „extensions“ bleibt Kern:**
  - Dazu gehören `src/main/adapters/extension-tools/**`, `src/shared/extension-tools/**`, `mcp-server-process.ts`, `server-switch.ts`, `claude-cli.ts`, das Feld `extension` des Starts und `APP_FILES.extensionDevelopment`/`extensionTools`.
  - Grund: Der Prozess läuft ohne App und ohne Liste, die Namen der Dateien bleiben (Entscheidung 5), und 36 hat dieselbe Lage beim Server „studio“.
  - In `plugin-removal.json` steht keiner davon unter `files`, also braucht keiner ein `except`. Die Grenze nennt ein Satz in der Liste.
  - Ohne die Erweiterung bekommt keine Session den Server: kein Grant, kein Anbieter von `session-tools` für „extensions“, keine Vorlage, die `extension` setzt.

### Typen-Skizze

```ts
// src/shared/capabilities/trust-exemption.ts
export const trustExemption = defineCapability({
  name: 'trust-exemption', rule: 'one',
  main: { methods: { covers: method({ input: v.object({ id: pluginId, environment: v.optional(absolutePathSchema) }), output: v.boolean(), reasons: [], sync: true }) } }
})

// src/shared/capabilities/session-tools.ts (neu in 32; Anbieter: extension-development hier, design-studio in 36)
/** Die Felder des Starts, aus denen ein Anbieter liest, ob sein Werkzeugsatz gilt (heute `extension`; 36 ergänzt die des Studios). */
const sessionStartSchema = v.object({ extension: v.optional(extensionTarget) /* 36: Felder des Studios */ })
const toolConfigSchema = v.object({
  server: v.pipe(v.string(), v.regex(/^[a-z][a-z0-9-]{0,63}$/)),   // Name des MCP-Servers, z. B. `extensions`
  config: v.pipe(v.string(), v.maxLength(4096))                       // Pfad der Datei für `--mcp-config`
})
export const sessionTools = defineCapability({
  name: 'session-tools', rule: 'many',
  main: { methods: {
    /** Beim Start: die Konfiguration dieses Werkzeugsatzes oder `undefined`, wenn er für diese Session nicht gilt. */
    start: method({ input: v.object({ environment: absolutePathSchema, start: sessionStartSchema }), output: v.optional(toolConfigSchema), reasons: [], sync: false }),
    /** Die Session hat ihre Kennung: Grant an sie binden. */
    bind: method({ input: v.object({ environment: absolutePathSchema, sessionId: sessionIdSchema, server: toolConfigSchema.entries.server }), output: v.undefined(), reasons: [], sync: false }),
    /** Der Start scheiterte: vorbereiteten Grant verwerfen. */
    cancel: method({ input: v.object({ environment: absolutePathSchema, server: toolConfigSchema.entries.server }), output: v.undefined(), reasons: [], sync: false }),
    /** Beim Fortsetzen: Grant erneuern, falls die Session einen hatte. */
    wake: method({ input: v.object({ environment: absolutePathSchema, sessionId: sessionIdSchema }), output: v.optional(toolConfigSchema), reasons: [], sync: false })
  } }
})
// names.ts: OFFERED_BY['session-tools'] = 'core' (vorerst nur Kern; Öffnung für Nutzer ist eine eigene Entscheidung, Q35/Q36)

// src/main/ipc/plugins/capabilities.ts (26), neu
onChange(name: CapabilityName, listener: () => void): Disposable

// src/main/ipc/plugins/trust-exemption.ts (neu, Host)
export function exemptOf(capabilities: Pick<Capabilities, 'get'>, log: Pick<Logger, 'error'>): (id: string, environment?: AbsolutePath) => boolean

// src/main/sessions/start-tools.ts
export async function sessionToolsFor(capabilities: Pick<Capabilities, 'all'>, environment: AbsolutePath, start: SessionStart): Promise<readonly ToolConfig[]>

// src/main/ipc/plugins/user-extensions.ts
interface Options { /* … */ exempt?: (id: string, environment?: AbsolutePath) => boolean }     // statt `development`
interface UserExtensions { /* ohne `development` */ exemptionChanged(): void }
```

Die genauen Namen `sessionIdSchema` und `SessionStart` richtet der Umsetzer nach dem Code von `new-session.ts`; die Form (vier Methoden, Regel „viele“, Antwort mit `server` und `config`) steht.

### Dateien

Neu:
- `src/shared/plugins/extension-development/index.ts`: Daten mit folgenden Feldern:
  - `id`, `title`, `defaultSwitch: 'off'`;
  - `contract: { extensionDevelopment }`;
  - `messages`: Teil `extensionDevelopment`;
  - `settings: {}`;
  - `capabilities: ['trust-exemption', 'session-tools']`;
  - `uiCommands`: `new-extension` mit `opens: { settings: true }` (aus 21).
- `src/shared/i18n/{de,en}/extension-development.ts`: Texte aus `extensions.developer.*` außer `reload` und `reloadOf`; neu `title` („Erweiterungs-Entwicklung“ / „Extension development“) und der Titel des Befehls „Neue Erweiterung…“ / „New extension…“; `mode` fällt weg.
- `src/shared/capabilities/trust-exemption.ts`, `session-tools.ts`.
- `src/main/ipc/plugins/extension-development/index.ts`: Haupt-Teil in der Form aus 19:
  - `provides`: Entwicklungsordner und Gateway; `closes(tools)`;
  - `routes`: `extensionDevelopment`;
  - `contributes.environmentOpened`: `resume(root)`;
  - `capabilities`: `trust-exemption` (`covers`) und `session-tools` (`start`, `wake`; `bind`/`cancel` antworten `{ value: undefined }`).
- `src/main/ipc/plugins/trust-exemption.ts`: `exemptOf`.
- `src/renderer/src/plugins/extension-development/index.ts`: Renderer-Teil mit `pages: {}` und dem Eintrag in `settingsSections` (Behälter aus 29).
- `tests/web/plugins/extension-development.ts`: `sample` und `defaults` (aus `fake-api.ts:131`).
- Fixture `fixtures/erweiterungen/manifeste/ungueltig/faehigkeit-nur-kern.json` (`capabilities: ['trust-exemption']`, `main`), wenn 35 sie nicht schon angelegt hat.

Verschoben, in den Ordner der Erweiterung:
- `src/main/ipc/plugins/extension-development.ts` → `extension-development/development.ts`, ohne `on`/`setOn`.
- `src/main/ipc/plugins/extension-tools.ts` → `extension-development/tools-gateway.ts`, mit `resume(environment?)` und `close()`.
- `src/main/ipc/routes/extension-development.ts` → `extension-development/routes.ts`, ohne `setOn`; nach `choose` folgen `exemptionChanged` und `refresh`.
- `src/renderer/src/components/extensions/ExtensionDeveloper.vue` → `components/extension-development/ExtensionDeveloper.vue`, ohne Kästchen. Ist der Abschnitt, Props aus dem Store.
- Store `src/renderer/src/stores/extension-development.ts` bleibt, wo er ist (eigene Datei), ohne `setOn`.

Geändert:
- **Vertrag:** `src/shared/contract/extension-development.ts` ohne `setOn`, `state` ohne `on`. `src/shared/contract/index.ts`: `extensionDevelopment` heraus, kommt über die Daten der Erweiterung.
- **Katalog:** `src/shared/i18n/{de,en}/extensions.ts`: `developer.*` heraus bis auf `reload`/`reloadOf`.
- **Fähigkeiten:**
  - `src/shared/capabilities/names.ts`: `'trust-exemption'` (`OFFERED_BY: 'core'`, Kommentar „für immer, Q7“), `'session-tools'` (`OFFERED_BY: 'core'`, Kommentar „vorerst, Öffnung eigene Entscheidung (Q35/Q36)“).
  - `index.ts`: Katalog-Einträge.
  - `src/main/ipc/plugins/capabilities.ts`: `onChange`, Sperre in `add`.
- **Lader:** `src/main/ipc/plugins/user-extensions.ts`:
  - `development` → `exempt`; `NO_DEVELOPMENT`, `UserExtensions.development` und der Import `ExtensionDevelopment` fallen.
  - `Served.exempt`; `exemptionChanged`.
  - Marke `development` wie heute, aber aus `exempt`.
- **Zusammenbau:**
  - `src/main/app/scheme-parts.ts`: `exempt: exemptOf(capabilities, log)` statt `createExtensionDevelopment`; neuer Parameter `capabilities`.
  - `src/main/app/extension-host-parts.ts`:
    - `createExtensionTools`, `developmentFolder` und `tools.resume()` fallen;
    - `routes.extensionTools` fällt;
    - `onChange('trust-exemption')`.
  - `src/main/app/compose.ts`: `capabilities` an `schemeParts` und `extensionHostParts` (1–2 Zeilen; 35 reicht es an `extensionHostParts` schon).
  - `src/main/app/host-parts.ts`, `app-parts.ts`: `extensionToolsHost` aus `extensionHost.tools` als Port `extensionTools` (Fabrik mit `appFiles`) nach `pluginPorts`. `tests/unit/main/app/compose-fakes.ts` bekommt den Ersatz.
- **Routen:** `src/main/ipc/routes/all.ts`:
  - Import und Zeile `routeExtensionDevelopment` fallen (Z. 88, 286);
  - `extensionTools` fällt aus `RouteDependencies` (Z. 205-206);
  - `'development'` fällt aus `userExtensions`-`Pick` (Z. 107).
- **Session-Start:** `src/main/sessions/new-session.ts`, `start-tools.ts`, `resume.ts`: `sessionToolsFor(capabilities, …)` bzw. `wake` über `capabilities.all('session-tools')` statt `dependencies.extensionTools`. `studioTool` bleibt bis 36 unberührt.
- **Renderer:**
  - `src/renderer/src/stores/user-extensions.ts`: `watch` auf `pluginSwitches` → `load()`.
  - `components/settings/SettingsExtensionsGroup.vue`: ohne Store `extension-development`; reicht `slots.settingsSections` (aus 29).
  - `components/extensions/SettingsExtensions.vue`: ohne `withDeveloper`, `developer`, `developerFolder`, `here` und deren Ereignisse.
  - `ExtensionRow.vue`: ohne `developer`. Abschnitt und Aufklappen ohne Schema-Felder bringt 29.
  - Der Sprung für `opens: { settings: true }` (Zeile aufklappen, Abschnitt fokussieren) kommt aus 19; fehlt dort das Fokussieren des Abschnitts, ergänzt es dieses Ticket in `SettingsExtensions.vue`.
- **Werkzeuge:** `src/shared/extension-tools/tools.ts` und `src/main/adapters/extension-tools/ask-app.ts`: `grantFileSchema` nimmt `{ off: true }` an, Grund `switched-off` in `EXTENSION_TOOL_REASONS`.
- **Drei Listen:** je ein Eintrag (`corePlugins`, `mainPlugins`, `rendererPlugins`) nach `worktrees`.
- **Probe:** `scripts/quality/plugin-removal.json`, Eintrag `extension-development` (Muster siehe Schritt 8).
- **Erlaubnisliste:** `tests/lint/core-glieder.test.ts` (19): Eintrag `extension-development` mit den genutzten Gliedern und Begründung.
- **Tests der Fake-API:** `tests/unit/fake-api.ts`: Z. 131 fällt (kommt aus `tests/web/plugins/extension-development.ts`).
- **Erzeugt:** `packages/extension-api/types/**`, falls `names.ts` im Paket steht (26, Schritt 9).

Gelöscht: nur durch die Verschiebungen. Weg sind `UserExtensions.development`, `extension-development.set-on`, `RouteDependencies.extensionTools` und `ExtensionHostAppParts.tools`.

### Schritte

Den Schalter mit Vorgabe (`pluginSwitches`, `defaultSwitch`, `switchedOff`) bringt 37 vorher; hier gibt es dafür keinen Schritt.

1. **Fähigkeiten und Sperren** (Kriterien 4, 5, 6).
   - `trust-exemption.ts` und `session-tools.ts`, Namen in `names.ts`, Katalog.
   - `onChange` und Sperre 4 in `capabilities.ts`.
   - Die Fälle mit Namen aus 35: Katalog, Manifest, Register mit Spread, `validate_manifest` und Fall (f) in `host-capabilities.test.ts`.
2. **Lader ohne Entwicklermodus** (Kriterium 4).
   - `exempt`, `exemptionChanged`, `exemptOf`.
   - `scheme-parts.ts`, `compose.ts`, `extension-host-parts.ts` mit `onChange`.
   - Der Store `user-extensions` liest neu, wenn sich `pluginSwitches` ändert.
3. **Daten der Erweiterung** (Kriterien 1, 2, 3, 8).
   - `src/shared/plugins/extension-development/` mit `defaultSwitch: 'off'` und `uiCommands.new-extension`, Katalog-Teil, Vertrag ohne `set-on`.
   - `contract/index.ts`.
   - Eintrag in `corePlugins`.
4. **Haupt-Teil** (Kriterien 2, 3, 6, 7, 11).
   - `development.ts` und `tools-gateway.ts` verschieben und vereinfachen (`close`, `resume(root)`).
   - `routes.ts`, `index.ts`, Port `extensionTools` in `pluginPorts`.
   - `all.ts` und `extension-host-parts.ts` entschlacken.
   - `session-tools` anbieten; `new-session.ts`, `start-tools.ts`, `resume.ts` auf `capabilities.all('session-tools')`.
   - `ask-app.ts` mit `switched-off`.
   - Eintrag in `mainPlugins`; Eintrag in `ALLOWED`.
5. **Abschnitt in den Einstellungen** (Kriterium 2): Eintrag in `slots.settingsSections` (29); `SettingsExtensionsGroup.vue`, `SettingsExtensions.vue`, `ExtensionRow.vue` ohne Entwickler-Props.
6. **Renderer-Teil** (Kriterien 2, 3, 8, 9).
   - `ExtensionDeveloper.vue` als Abschnitt, Store ohne `setOn`.
   - Befehl `new-extension` mit `opens: { settings: true }`.
   - Eintrag in `rendererPlugins`.
   - `tests/web/plugins/extension-development.ts`.
7. **Katalog aufräumen:** `extensions.developer` bis auf `reload`/`reloadOf` streichen; fallow meldet Reste.
8. **Probe „Entfernen“** (Kriterium 10).
   - Eintrag in `plugin-removal.json`, `files`:
     - `src/shared/plugins/extension-development/**`, `src/main/ipc/plugins/extension-development/**`, `src/renderer/src/plugins/extension-development/**`;
     - `src/shared/contract/extension-development.ts`, `src/shared/i18n/*/extension-development.ts`, `src/renderer/src/stores/extension-development.ts`, `src/renderer/src/components/extension-development/**`;
     - die eigenen Tests, `tests/web/plugins/extension-development.ts`.
   - Nicht in `files`: die Dateien der Fähigkeiten (`src/shared/capabilities/trust-exemption.ts`, `session-tools.ts`) gehören zum Katalog des Kerns, `trust-exemption.ts` im Host (`exemptOf`) und `start-tools.ts` ebenso.
   - Commit, dann `npm run probe:remove -- extension-development`.
9. **E2E und Doku** (Kriterien 2, 8, 13), siehe unten.

### Tests

| Datei | Projekt | Was |
|---|---|---|
| `tests/unit/shared/plugins/extension-development.test.ts` (neu) | node | aus der Liste, `defaultSwitch: 'off'`, Namen bleiben (`extension-development.*`, Befehls-ID `new-extension` mit `opens: { settings: true }`), Text de/en im eigenen Katalog |
| `tests/unit/shared/capabilities/catalog.test.ts` | node | `trust-exemption` ist `core` und `userMayOffer('trust-exemption') === false`, unabhängig von `sync` (Auftrag aus 35); `session-tools` ist `core` und `userMayOffer('session-tools') === false`, Regel „viele“, alle Methoden asynchron |
| `tests/unit/shared/extension-api/manifest.test.ts`, `tests/unit/main/adapters/extension-tools/offline.test.ts` | node | Kriterium 5: `faehigkeit-nur-kern.json` → `invalid-manifest`, `issues: ['capabilities']`; `validate_manifest` meldet den Pfad |
| `tests/unit/shared/plugins/register.test.ts` | node | Kriterium 5: Probe über `manifestToPlugin` mit Spread `capabilities: ['trust-exemption']` → `invalid-manifest`; ebenso `capabilities: ['session-tools']` → `invalid-manifest` mit Pfad `capabilities` (Entscheidung 7) |
| `tests/unit/main/ipc/plugins/capabilities.test.ts` | node | `onChange` bei `add` und Abbau, nicht bei einem zweiten, zurückstehenden Anbieter; Sperre 4: `add('probe-user', 'trust-exemption', …)` und `add('probe-user', 'session-tools', …)` melden nichts an |
| `tests/unit/main/ipc/plugins/user-extensions-exemption.test.ts` (aus `user-extensions-development.test.ts`) | node | Kriterium 4 mit Fake-Ordner (`fakeFiles`): Probe-Anbieter deckt `.minimap/extensions/probe` → `ready`, Marke `development`, `respond` liefert, `mainParts` hat sie. Anbieter weg, dann `exemptionChanged` → `list()` `untrusted`, `respond` 404, `mainParts` leer. Anbieter gibt `unavailable` oder wirft → Frage gilt. Nutzer-Erweiterung mit `trust-exemption` im Manifest → `failed`/`invalid-manifest`, die zweite im Ordner bleibt `untrusted`. |
| `tests/unit/main/ipc/plugins/extension-development/development.test.ts` (aus `extension-development.test.ts`) | node | Kriterium 3: Der Ordner kommt aus `extension-development.json`, ohne `on`; ein altes `{ on: false, folder }` zählt; die Prüfung „Ordner einer Erweiterung“ bleibt |
| `tests/unit/main/ipc/plugins/extension-development/routes.test.ts` (aus `routes/extension-development.test.ts`) | node | `state` ohne `on`; `choose-folder` ruft `exemptionChanged` und `refresh` |
| `tests/unit/main/ipc/plugins/extension-development/tools-gateway.test.ts` (aus `extension-tools.test.ts`) | node | wie bisher, dazu: `close()` schreibt `{ off: true }` in jede Datei eines Grants, solange die App läuft; beim Beenden (`quitting`) bleiben die Dateien; `resume(root)` nur für Grants von `root` |
| `tests/unit/main/ipc/plugins/extension-development/tools-gateway.integration.test.ts` (aus `tests/unit/main/app/extension-tools-gateway.test.ts`) | node | echter Adapter, Gateway und MCP-Server wie bisher; dazu aus → `switched-off`, Abbau beim Beenden → `app-not-running`, aus und wieder an bei offenem Ordner → die Datei des Grants trägt wieder eine Adresse, `extension_status` antwortet |
| `tests/unit/main/ipc/plugins/extension-development/index.test.ts` (neu) | node | über `startSwitched`: frisch aus → kein Kanal `extension-development.*`, `get('trust-exemption')` `undefined`, `all('session-tools')` leer. `'on'` → beides da, erster `covers` aktiviert. `'off'` → beides weg ohne Neustart, `onChange` kam. |
| `tests/unit/main/adapters/extension-tools/ask-app.test.ts` (neu) bzw. neuer Fall in `server.test.ts` | node | Kriterium 7: Datei des Grants `{ off: true }` → `reload_extension` und `extension_status` liefern `switched-off`; tote Pipe weiter `app-not-running` |
| `tests/unit/main/sessions/session-tools.test.ts` (neu) | node | Kriterium 6: zwei Probe-Anbieter → zwei `--mcp-config`; einer antwortet `undefined` → nur einer; `unavailable` → Session startet ohne ihn; kein Anbieter → keiner; `wake` beim Fortsetzen ruft alle |
| `tests/unit/main/sessions/new-session*.test.ts`, `resume.test.ts` | node | neue Fälle mit einer Probe als Anbieter von `session-tools`, nie mit dem echten Gateway; bestehende Erwartungen bleiben |
| `tests/unit/main/ipc/plugins/extension-development/autoren-weg.test.ts` (aus `plugins/autoren-weg.test.ts`) | node | eigener Test der Erweiterung, mit `pluginSwitches: { 'extension-development': 'on' }`; aus und wieder an → der Haupt-Teil im Entwicklungsordner startet wieder (`refresh` über `list`) |
| `tests/unit/main/app/extension-host-parts.test.ts` | node | Kern-Test: ohne Werkzeuge, mit `onChange` und einer Probe als Anbieter |
| `tests/unit/renderer/src/stores/user-extensions.node.test.ts`, `use-extension-list.node.test.ts` | renderer-node | `extension-development` steht frisch als „aus“; der Store liest bei Änderung von `pluginSwitches` neu |
| `tests/unit/renderer/src/plugins/extension-development.node.test.ts` (neu) | renderer-node | Teil füllt `settingsSections`; Befehl `new-extension` mit `opens: { settings: true }`; fehlt, wenn die Erweiterung aus ist (Kriterium 9) |
| `tests/unit/renderer/src/stores/extension-development.node.test.ts` | renderer-node | ohne `setOn`; `newExtension` unverändert |
| `tests/unit/renderer/src/components/extensions/SettingsExtensions.test.ts`, `settings/SettingsExtensionsGroup.test.ts`, `dialogs/KeyOverviewDialog.test.ts`, `stores/sidebar.test.ts` | dom | Abschnitt nur mit laufender Erweiterung (Slots); „Neu laden“ nur mit Marke; Befehl aus Palette und Übersicht öffnet den Abschnitt, fehlt, solange aus; abgesicherter Start wie im Abschnitt (Kriterien 8, 9) |
| Abzweig in `tests/e2e/jobs/16-minimap-einstellen/erweiterung-abschalten.e2e.mjs` (Use Case 5; Schritte in `job.md` ergänzen). Wird es ein eigener Use Case `erweiterungen-entwickeln.e2e.mjs`, kommt er in `job.md` und in den Katalog in `docs/e2e-teststrategie.md`. | e2e | Kriterium 2, frisches Profil:<br>1. Einstellungen › Erweiterungen: „Erweiterungs-Entwicklung“ steht als „aus“, kein Abschnitt „Entwicklung“, „Neue Erweiterung…“ nicht in der Suche.<br>2. Einschalten: Abschnitt mit „Ordner wählen“, Befehl in der Suche; der Befehl öffnet den Abschnitt.<br>3. Neustart: bleibt an.<br>4. Ausschalten: weg.<br>Grenze: `settings.json`, Routen im Hauptprozess, Menü. |
| `tests/lint/zone-der-erweiterungen.test.ts`, `plugin-removal-list.test.ts`, `feste-texte.test.ts`, `typenpaket.test.ts`, `core-glieder.test.ts` | lint | grün; `core-glieder` mit Eintrag `extension-development` |

Kein neuer Fake außer dem Port `extensionTools` in `compose-fakes.ts`. `tests/e2e/build/main.ts:64` reicht `pluginPorts` schon mit Spread weiter; der Umsetzer prüft, dass der E2E-Bau den Port bekommt.

**Eigene Tests der Erweiterung (in `files` der Probe):** alles unter `tests/unit/{shared,main/ipc,renderer/src}/plugins/extension-development*`, dazu `tests/unit/renderer/src/stores/extension-development.node.test.ts`, `tests/web/plugins/extension-development.ts` und der E2E-Abzweig, falls er in eigener Datei steht. **Tests des Kerns** übersetzen ohne die Erweiterung: `user-extensions-exemption`, `extension-host-parts`, `session-tools`, `new-session*`, `SettingsExtensions*`, `tests/unit/main/adapters/extension-tools/**`, `tests/unit/shared/extension-tools/**`, `server-switch.test.ts`. Sie nutzen Probe-Anbieter und Probe-Slots, nie `ExtensionDeveloper` oder das echte Gateway.

### Prüfbefehle für den Umsetzer

- Typprüfungen, inkrementell wie `npm run typecheck`:
  - `npx tsc --noEmit --incremental --tsBuildInfoFile .tsbuildinfo/node.tsbuildinfo -p tsconfig.node.json`
  - `node --max-old-space-size=4096 node_modules/vue-tsc/bin/vue-tsc.js --noEmit --incremental --tsBuildInfoFile .tsbuildinfo/web.tsbuildinfo -p tsconfig.web.json`
  - `npx tsc --noEmit --incremental --tsBuildInfoFile .tsbuildinfo/e2e.tsbuildinfo -p tests/e2e/tsconfig.e2e.json`
- Tests:
  - `npx vitest run --project node tests/unit/shared/plugins tests/unit/shared/capabilities tests/unit/shared/extension-api tests/unit/main/ipc/plugins tests/unit/main/ipc/routes tests/unit/main/adapters/extension-tools tests/unit/main/app tests/unit/main/menu tests/unit/main/settings tests/unit/main/sessions`
  - `npx vitest run --project renderer-node tests/unit/renderer/src/plugins tests/unit/renderer/src/composables tests/unit/renderer/src/stores tests/unit/renderer/src/extensions`
  - `npx vitest run --project dom tests/unit/renderer/src/components/extensions tests/unit/renderer/src/components/settings tests/unit/renderer/src/components/dialogs`
- Lint: `npx vitest run --project lint tests/lint/zone-der-erweiterungen.test.ts tests/lint/plugin-removal-list.test.ts tests/lint/feste-texte.test.ts tests/lint/typenpaket.test.ts tests/lint/ergebnisformen.test.ts tests/lint/core-glieder.test.ts`, `npx oxlint`, `npm run quality:change`.
- Greps der Kriterien:
  - `routeExtensionDevelopment` in `src/main/ipc/routes/all.ts` (leer);
  - `extensionTools` in `src/main/ipc/routes/all.ts` und `src/main/sessions/` (leer);
  - `set-on` in `src/shared/contract/extension-development.ts` (leer);
  - `ExtensionDevelopment` in `src/main/ipc/plugins/user-extensions.ts` (leer);
  - `extension-development` in `GLOSSARY.md`, `docs/erweiterungs-api.md` und `docs/breaking-changes.md`; `erweiterungen/32` in `docs/breaking-changes.md`.
- Probe: committen, dann `npm run probe:remove -- extension-development` (allein auf dem Rechner, 3–5 min).
- E2E: `npm run build:e2e`, dann `node tests/e2e/run.mjs --files=16` und `node tests/e2e/run.mjs --affected`.

### Doku

- `docs/breaking-changes.md` §Erweiterungs-API, neuer Absatz, Skizze:
  > **Erweiterungs-Entwicklung als Kern-Erweiterung, standardmäßig aus** (erweiterungen/32, Stand <Datum>):
  > - Der Autoren-Weg ist die Kern-Erweiterung `extension-development`: Entwicklungsordner, Werkzeugsatz „extensions“, Vorlage und Befehl „Neue Erweiterung…“. Nach einer frischen Installation ist sie aus (`defaultSwitch: 'off'`, Schalter aus erweiterungen/37).
  > - Weg: `extension-development.set-on` und `on` in `extension-development.state`. Die Erweiterung an heißt Entwicklermodus an.
  > - **Entwicklermodus nach dem Update aus:** Ein gespeichertes `on` in `userData/extension-development.json` gilt nicht mehr. Weg: die Erweiterung einmal einschalten; der Ordner bleibt gespeichert.
  > - Neue Fähigkeit `trust-exemption`, nur für Kern-Erweiterungen. Im Manifest ist sie `invalid-manifest` mit Pfad `capabilities`.
  > - Neue Fähigkeit `session-tools` (Haupt, viele Anbieter, vorerst nur Kern-Erweiterungen; im Manifest `invalid-manifest` mit Pfad `capabilities`): ein Werkzeugsatz beim Start, Binden, Abbrechen und Fortsetzen einer Session. `RouteDependencies.extensionTools` ist weg.
  > - Werkzeuge: neuer Grund `switched-off` für `reload_extension` und `extension_status`, wenn die Erweiterung aus ist.
  > - Weg für bestehende Erweiterungen: keiner. Wer Erweiterungen baut, schaltet „Erweiterungs-Entwicklung“ ein.
- `docs/erweiterungs-api.md`:
  - Z. 149 (Ausnahme): „nur solange die Kern-Erweiterung `extension-development` läuft (Fähigkeit `trust-exemption`, nur Kern)“.
  - Z. 192 (Gateway): `switched-off`.
  - §„Entwicklermodus und Vorlage“ (Z. 195-203) neu: einschalten statt Schalter, Abschnitt der Erweiterung, Befehl „Neue Erweiterung…“, Abschalten stellt die Frage sofort wieder her.
  - Tabelle des Manifests, Zeile `capabilities`: `trust-exemption` nie; `session-tools` vorerst nicht (nur Kern, Öffnung eigene Entscheidung).
- `docs/howto/neue-kern-erweiterung.md`:
  - Abschnitt „Fähigkeiten“ (26): `trust-exemption` als Beispiel einer Fähigkeit nur für den Kern, `session-tools` als Beispiel der Regel „viele“.
  - Renderer-Teil: Beispiel `settingsSections` (Behälter aus 29) und `opens: { settings: true }`.
- `.scratch/erweiterungen/specs/architektur.md`:
  - §5: Zeile „Fähigkeit“ um `trust-exemption` (nur Kern, Q7) und `session-tools` (viele) ergänzen.
  - §10: Gateway und Grants gehören der Kern-Erweiterung `extension-development`; der MCP-Prozess bleibt Kern.
- `GLOSSARY.md` **Entwicklermodus**: „Die Kern-Erweiterung „Erweiterungs-Entwicklung“ (`extension-development`), standardmäßig aus. Ist sie an, gilt ihr **Entwicklungsordner** … Die Ausnahme bietet sie als Fähigkeit `trust-exemption` an, die nur eine Kern-Erweiterung anbieten darf. Im Code `src/main/ipc/plugins/extension-development/`.“ Der Satz „Ein Schalter unter Einstellungen › Erweiterungen › Entwicklung“ fällt.

### Gemeinsame Dateien

- **Angefasst:**
  - `src/main/ipc/routes/all.ts`: Import und Zeile `routeExtensionDevelopment`, `RouteDependencies.extensionTools` (Z. 205-206), `'development'` im `Pick` (Z. 107).
  - `compose.ts`: 1–2 Zeilen (`capabilities` an `schemeParts`/`extensionHostParts`).
  - Die drei Listen: je ein Eintrag nach `worktrees`.
  - `tests/lint/core-glieder.test.ts` (`ALLOWED`, aus 19): ein Eintrag.
  - **Nicht** angefasst: `contributions.ts`, `src/renderer/src/frame/plugin-slots.ts` (Behälter `settingsSections` aus 29), der Schalter (37).
- **Mit 30 und 36 geteilt:**
  - In allen oben genannten Dateien. Die Felder `browser`/`studioTool`/`extensionTools` in `RouteDependencies` stehen in benachbarten Zeilen (201-206), ein Konflikt ist sicher.
  - `host-parts.ts`/`app-parts.ts` (`pluginPorts`), `compose-fakes.ts`.
  - `new-session.ts`/`start-tools.ts`/`resume.ts`: 32 baut `session-tools`; 36 meldet das Studio als Anbieter an und stellt `studioTool` sowie die Inbox (`wake`) darauf um.
  - `mcp-server-process.ts`, `server-switch.ts`, `claude-cli.ts` (wenn 36 die MCP-Arten anders schneidet).
  - `scripts/quality/plugin-removal.json`.
  - `define.ts` (shared, Renderer), Howto, `breaking-changes.md`, `GLOSSARY.md`, Architektur.
  - Folge (Lieferstufen): 32 vor 30 und 36; 36 setzt auf `session-tools`.
- **Mit anderen:**
  - `capabilities.ts`, `names.ts`, `index.ts` mit 26, 27, 35;
  - `user-extensions.ts`, `extension-host-parts.ts` mit 19, 25, 35;
  - `settingsSections` mit 29 (Behälter dort);
  - `pluginSwitches` mit 37 (dort gebaut).

### Risiken

- **Vorgabe nach dem Update:** Wer heute den Entwicklermodus nutzt, findet ihn aus (Eintrag in `breaking-changes.md`). Der gewählte Ordner bleibt gespeichert.
- **Werkzeuge ohne App nach dem Abschalten:** `scaffold_extension`, `validate_manifest`, `build_extension`, `describe_api` und `list_events` laufen im MCP-Prozess weiter, solange eine Session ihn hat. Sie schreiben nur in den Ordner der einen Erweiterung (Q36), und die Vertrauensfrage gilt wieder. Kriterium 7 nennt nur `reload` und `status`.
- **`session-tools` nur für den Kern:** **Entschieden (Nutzer, 2026-12-18):** `OFFERED_BY: 'core'` (Entscheidung 7). Keine Nutzer-Erweiterung gibt Sessions einen MCP-Server; das Risiko, dass eine vertraute Nutzer-Erweiterung über `--mcp-config` Werkzeuge in Sessions bringt, entsteht so nicht. Öffnen für Nutzer ist eine spätere eigene Entscheidung (Q35/Q36), dann mit eigener Abwägung des Risikos.
- **Lazy Start (19):** Ohne geöffneten Ordner startet die Erweiterung erst beim ersten `covers` oder Aufruf. Grants werden erst beim Öffnen ihres Ordners erneuert; vorher antwortet der MCP-Prozess `app-not-running`. So geht es auch heute, bis der Kern läuft.
- **Reihenfolge beim Schalten:** Das Neulesen im Fenster setzt voraus, dass `settings.set` im Hauptprozess synchron abgleicht, bevor `user-extensions.list` ankommt. Ein Test in `user-extensions.node.test.ts` belegt nur das Fenster. Im Hauptprozess deckt es `exemptionChanged` über `onChange` unabhängig davon.
- **Zeilen:** `all.ts` (444) schrumpft, `compose.ts` (498) wächst um höchstens 1 Code-Zeile; vorher `max-lines` gegen `eslint-suppressions.json` prüfen. `ExtensionRow.vue` und `SettingsExtensions.vue` bleiben klein.

### Entschieden nach dem Review (Nutzer, 2026-12-18)

Die offenen Fragen des Plans; der Nutzer hat die Empfehlungen aus dem Review der Pläne übernommen.

1. **Werkzeugsatz beim Start einer Session.** Der Kern (`new-session.ts`) braucht den Dienst `start` der Erweiterung.
   **Entschieden (Nutzer, 2026-12-18):** (b) eine gemeinsame Fähigkeit `session-tools` (Haupt, Regel „viele“, `start`/`bind`/`cancel`/`wake`), gebaut in diesem Ticket. **Entschieden (Nutzer, 2026-12-18):** `OFFERED_BY: 'core'`, vorerst nur Kern-Erweiterungen (Entscheidung 7). `extension-development` meldet sich an; das Studio meldet sich in [36](36-design-studio-in-die-erweiterung-umziehen.md) nur an. Verworfen: (a) eine eigene Fähigkeit `extension-tools` mit einem Anbieter und daneben `studio-tool` (zwei Fähigkeiten für denselben Zweck); (c) ein Beitrag in `MainContributions` (Einzel-Haken, den 26 ausschließt).
2. **„Neue Erweiterung…“ nach 19 ohne Fabriken.** Der Befehl aus 21 zieht in die Daten der Erweiterung.
   **Entschieden (Nutzer, 2026-12-18):** (a) Der Befehl wird ein Eintrag in `uiCommands` (Palette und Übersicht, kein Menü) mit `opens: { settings: true }`; die Union von `opens` und ihre Geltung für `uiCommands` legt 19 fest. Der Befehl springt zur eigenen Zeile in Einstellungen › Erweiterungen, klappt sie auf und fokussiert den Abschnitt. 21 ist hier aufgegangen. Verworfen: (b) eine eigene Seite „Neue Erweiterung“; (c) eine Fabrik als Ausnahme von 19.
3. **Wo der Entwicklungsordner steht (Entscheidung 3 „Einstellung der Erweiterung“).**
   **Entschieden (Nutzer, 2026-12-18):** (a) in einer eigenen Datei: Er bleibt in `userData/extension-development.json` und kommt nur über `choose-folder`; er erscheint im eigenen Abschnitt der Erweiterung. Verworfen: (b) ein Schlüssel im Schema der Erweiterung in `settings.json`; den könnte jeder Renderer-Teil über `settings.set` setzen, und das höbe die Grenze aus Q36 auf.
4. **Gespeichertes `on: true` aus `extension-development.json`.**
   **Entschieden (Nutzer, 2026-12-18):** (a) keine Übernahme: Nach dem Update ist die Erweiterung aus; `docs/breaking-changes.md` sagt „einmal einschalten“ (Q27, vor der Veröffentlichung). Der Ordner bleibt gespeichert. Verworfen: (b) Übernahme beim Start; dann kennte der Kern eine Datei der Erweiterung, und die Probe „Entfernen“ bräuchte eine Ausnahme.
5. **Grund für `reload_extension`/`extension_status` nach dem Abschalten (Kriterium 7).**
   **Entschieden (Nutzer, 2026-12-18):** (a) ein neuer Grund `switched-off` in `EXTENSION_TOOL_REASONS`, mit Eintrag in `breaking-changes.md`. Die Erweiterung schreibt beim Abschalten `{ off: true }` in die Dateien der Grants; das Wort ist dasselbe wie `extension.disabled` mit `switched-off`. Verworfen: (b) `not-granted` (sagt nicht, warum); (c) `app-not-running` (falsch).

### Abweichungen vom Ticket

- **Zweite Fähigkeit:** `session-tools` (Regel „viele“), nötig, weil der Kern beim Start einer Session den Dienst der Erweiterung nutzt. Das Ticket nennt nur `trust-exemption`. Sie dient auch dem Studio (36).
- **Kriterium 3:** Die „Einstellung der Erweiterung“ ist ihr Abschnitt in der Liste, gespeichert wie bisher in `extension-development.json`, kein Schlüssel in `settings.json`. Die Datei behält dabei ihren Namen (Entscheidung 5).
- **Kriterium 2, „keinen Werkzeugsatz“:** Der MCP-Prozess „extensions“ und seine Adapter bleiben Kern (Festlegungen). Ohne die Erweiterung gibt es keinen Grant und keine Datei für `--mcp-config`, also keinen Werkzeugsatz in einer Session.
- **Schalter:** `pluginSwitches` war Teil dieses Tickets und steht jetzt in 37.
- **Über das Ticket hinaus:**
  - `onChange` im Register der Fähigkeiten, `exemptionChanged` im Lader und Sperre 4 in `add`. Ohne sie gälte Kriterium 4 („sofort, ohne Neustart“) erst beim nächsten Lesen.
  - Die Fälle mit dem Namen `trust-exemption`, die 35 an 32 gab.
- **Auslöser für `resume`:** Grants werden je Ordner beim Öffnen erneuert (`environmentOpened`), nicht mehr alle beim Start der App. Das folgt aus dem Start beim ersten Gebrauch (19).

## Comments

2026-12-18: Review der Pläne eingearbeitet (Entscheidungen des Nutzers, siehe `spec.md` Nachtrag). Ticket 21 ist hier aufgegangen; `pluginSwitches` steht in [37](37-schalter-mit-vorgabe-pluginswitches.md).

2026-12-21: Teilweise umgesetzt (Subagent auf PR 289), Ticket bleibt `claimed`. Angehakt sind die Kriterien 1, 3, 4, 5, 8 und 12; offen sind 2, 6, 7, 9, 10, 11 und 13.
- Gebaut: Kern-Erweiterung `extension-development` in den drei Listen (Daten mit `defaultSwitch: 'off'`, `capabilities: ['trust-exemption']`, `uiCommands.new-extension` mit `opens: { settings: true }`, eigener Katalog). Der Haupt-Teil (`src/main/ipc/plugins/extension-development/`: `development.ts`, `routes.ts`, `index.ts`) baut den Entwicklermodus aus `core` und bietet `trust-exemption` an. Der Renderer-Teil füllt `settingsSections` mit `ExtensionDevelopmentSection.vue`, vorher `ExtensionDeveloper.vue`, jetzt ohne Kästchen.
- Fähigkeit `trust-exemption` im Katalog: nur Kern, `covers` und `folder`, beide synchron. Vierte Sperre und `onChange` in `createCapabilities`. Der Lader nimmt `exempt` (`exemptOf`) statt `development` und hat neu `exemptionChanged()`; `extension-host-parts.ts` ruft ihn bei `onChange` und gleicht dann den Host ab. `set-on` und `on` sind weg. Der Store `user-extensions` liest neu, wenn die Erweiterung schaltet.
- „Neue Erweiterung…“ steht in der Suche, solange sie läuft (`search/settings-openers.ts`). Der Befehl klappt die eigene Zeile auf und fokussiert den Abschnitt (`expand` in `SettingsExtensions.vue`, `openExtension` im Store `settings-page`).
- Abweichung bei Kriterium 8 (`switched-off`): Das Gateway bleibt im Kern. Ohne Anbieter von `trust-exemption` antwortet es auf `reload` und `status` mit `switched-off` (`running` in `extension-tools.ts`, Test in `tests/unit/main/app/extension-host-parts.test.ts`). Grant-Dateien mit `{ off: true }` gibt es nicht. Den Ordner bekommt das Gateway über die zweite Methode `folder` der Fähigkeit, weil es noch nicht der Erweiterung gehört.
- Abweichung bei Kriterium 5: Geprüft über das Manifest (`vertrauen-aufheben.json` in `manifest.test.ts`, im Lader `invalid-manifest`) und die Sperre im Register (`user-extensions-exemption.test.ts`), nicht über eine Probe in `register.test.ts`.
- Offen:
  - Fähigkeit `session-tools` mit dem Umzug des Gateways in die Erweiterung (Kriterien 6 und 7). `extensionTools` steht weiter in `all.ts` und `sessions/`, und den Werkzeugsatz „extensions“ gibt es also auch ohne die Erweiterung.
  - E2E mit frischem Profil (Kriterium 2).
  - Komponententest der Suche mit „Neue Erweiterung…“ und der abgesicherte Start (Kriterien 9 und 10).
  - `npm run probe:remove -- extension-development` (Kriterium 11), lief hier nicht. Der Eintrag in `plugin-removal.json` steht.
  - In der Doku fehlt `session-tools` (Kriterium 13); `breaking-changes.md`, `erweiterungs-api.md` und `GLOSSARY.md` nennen den Rest.
  - Die Texte des Abschnitts stehen weiter unter `extensions.developer.*` im Kern-Katalog, nicht im eigenen.
- Lokal grün: `tsc` für node, scripts, e2e und web ohne `.vue`; Vitest `node` (ganz shared, main/ipc, main/app, Werkzeuge, Sessions, Menü), `renderer-node` (plugins, stores, composables, search, extensions), `dom` (extensions, settings, search, frame); Lint-Tests `core-glieder`, `feste-texte`, `zone-der-erweiterungen`, `plugin-removal-list`, `typenpaket`; ESLint und oxlint der geänderten Dateien; `npm run quality:static`. `docs/ereignisse.md` neu erzeugt.
- Nur die CI zeigt: `vue-tsc` für `ExtensionDevelopmentSection.vue`, `SettingsExtensions.vue`, `SettingsExtensionsGroup.vue`, `ExtensionRow.vue`; die geänderte E2E-Eigenschaft `mcp-extensions-ueber-http.e2e.mjs`, die jetzt über `pluginSwitches` einschaltet; die übrigen Projekte.

2026-12-21: Zweiter Teil umgesetzt (Subagent auf PR 289), Ticket bleibt `claimed`. Neu angehakt sind die Kriterien 6, 7, 9, 10 und 13; offen bleiben 2 (E2E mit frischem Profil) und 11 (Probe „Entfernen“).
- Fähigkeit `session-tools` (`src/shared/capabilities/session-tools.ts`, Haupt, viele Anbieter, `OFFERED_BY: 'core'`): `start({ environment, root, start: { studio?, extension? } })` gibt `{ server, config, allowedTools }` oder `undefined`; `bind({ config, sessionId })`, `cancel({ config })` und `wake({ sessionId })` antworten ohne Wert. `config` (der Pfad aus `start`) ist der Schlüssel für `bind` und `cancel`, damit ein Anbieter mit mehreren offenen Starts (das Studio) sie unterscheiden kann. Der Kern fragt `capabilities.all('session-tools')` in `sessionToolsFor` (`src/main/sessions/start-tools.ts`); ein Wurf, `unavailable` oder `undefined` heißt, dieser Satz fehlt. `StartInput.extensionToolsConfig` ist `toolConfigs` geworden, die Schalter baut `sessionToolArguments` in `src/shared/claude/claude-cli.ts` (`--mcp-config <dateien…> --strict-mcp-config --allowedTools …`, bei einem Satz wie bisher). `mcpConfig` des Studios bleibt bis 36 daneben.
- Gateway geteilt: Grants, Pipe, Token und `extension-tools.json` gehören der Erweiterung (`src/main/ipc/plugins/extension-development/tools-gateway.ts`, über `closes`). Die Regeln der Antworten bleiben Kern (`src/main/ipc/plugins/extension-tool-answers.ts`, vorher `extension-tools.ts`), weil der MCP-Endpunkt und die Schleife von Ollama sie ohne Grant fragen (`atEndpoint`). Der Port `extensionTools` steht jetzt in `pluginPorts`; `RouteDependencies` hat statt `extensionTools` die Glieder `extensionToolAnswers` und `quitting` (beide in `ALLOWED` von `core-glieder`). `resume(root)` läuft bei `environmentOpened`, nicht mehr für alle Grants beim Start der App.
- Kriterium 8 jetzt wie geplant: Beim Abschalten schreibt die Erweiterung `{ "off": true }` in jede Datei eines Grants, solange die App weiterläuft (`quitting`), und `askApp` antwortet `switched-off`. Beim Beenden bleiben die Dateien (`app-not-running`). Der Grund ohne Anbieter von `trust-exemption` in den Regeln des Kerns bleibt für den MCP-Endpunkt.
- Kriterium 7: Fixture `werkzeugsatz-fuer-sessions.json` in `manifest.test.ts`, Probe über `manifestToPlugin` in `register.test.ts` (für `trust-exemption` und `session-tools`), Sperre in `capabilities.test.ts`.
- Kriterien 9 und 10: `tests/unit/renderer/src/plugins/extension-development/new-extension.node.test.ts` (Suche de und en mit dem Text des eigenen Katalogs, öffnet die eigene Zeile; aus fehlt er; im Register ohne Kürzel, darum nie in der Übersicht) und ein Fall in `ExtensionDevelopmentSection.test.ts` (der Sprung klappt die Zeile auf und fokussiert den Abschnitt, im normalen wie im abgesicherten Start; der abgesicherte Start hält nur Nutzer-Erweiterungen an).
- Texte des Abschnitts im Katalog der Erweiterung (`extensionDevelopment.section.*`); im Kern-Katalog bleiben `extensions.developer.reload` und `reloadOf`.
- Doku: `session-tools`, `{ off: true }`, geteiltes Gateway in `docs/breaking-changes.md`, `docs/erweiterungs-api.md`, `GLOSSARY.md`, `docs/howto/neue-kern-erweiterung.md`, `specs/architektur.md` §5 und §10.
- Lokal grün: `tsc` für node und e2e; Vitest `node` (shared ganz, main/ipc, main/app, main/sessions, main/autopilot, Werkzeuge: 602 Dateien), `renderer-node` (plugins, search, Store), `dom` (extensions, settings); Lint-Tests `core-glieder`, `typenpaket`, `zone-der-erweiterungen`, `plugin-removal-list`, `feste-texte`; ESLint und oxlint der geänderten Dateien; `npm run quality:static` ohne neuen Befund.
- Nur die CI zeigt: `vue-tsc` (`ExtensionDevelopmentSection.vue` liest jetzt `messages.extensionDevelopment`), die Probe „Entfernen“ (`npm run probe:remove -- extension-development`, lief hier nicht, zu wenig Speicher), die E2E.
- Offen: Kriterium 2 braucht die E2E-Journey mit frischem Profil (Abzweig in `16-minimap-einstellen`); sie ist nicht geschrieben, weil sie hier nicht laufen kann.

2026-12-21 (Abhaken, PR #289): Kriterium 11 (Probe „Entfernen“) angehakt: CI-Lauf 50871030690 (Commit `fa5c27469`, Versuch 2: Unit-Tests 3/3 nach Timeout in `native-office.test.ts` neu und grün; „CI grün“ grün), Job „Probe Entfernen (extension-development)“ grün (alle drei Typprüfungen ohne die Erweiterung). Offen bleibt Kriterium 2: Die E2E-Journey mit frischem Profil (ohne Abschnitt „Entwicklung“, Vorlage, Befehl und Werkzeugsatz) gibt es nicht; unter `tests/e2e/jobs/16-minimap-einstellen/` steht kein solcher Fall. Der Grep nach `routeExtensionDevelopment` in `src/main/ipc/routes/all.ts` ist ohne Treffer.
