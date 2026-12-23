---
stage: verify
---
# 23: Eine Prüfung je Erweiterung und kein `provides` im Manifest

**What to build:** Zwei Mängel der Plugin-API beheben, die [25](25-ein-beschreiber-fuer-kern-und-nutzer.md) braucht: `checkPlugin` läuft einmal beim Eintrag in das Register statt in vier Ableitungen erneut, und das Manifest verliert das Feld `provides`, das niemand liest. Den Rest aus Befund 7 baut [34](34-aufraeumen-startfunktion-gruende-typenpaket.md). Abgespalten aus dem Review der Erweiterungs-Architektur vom 18. Dezember 2026 (Befund 7).

**Type:** task

**Status:** ready-for-agent

Plan: [spec.md](../spec.md) (Q15, Q22, Q27), [Architektur](../specs/architektur.md) §2, `docs/breaking-changes.md` §Erweiterungs-API.

## Entscheidungen

Vom Nutzer am 2026-12-18 abgenommen. Befunde am Code tragen Pfad und Zeile.

1. **`checkPlugin`** (`src/shared/plugins/define.ts:201`) läuft in 4 von 9 Ableitungen erneut: `contractOf`, `menuCommandsOf`, `uiCommandsOf` und `ribbonAreasOf` (`src/shared/plugins/registry.ts:140, 174, 208, 233`). Die übrigen prüfen nicht. Künftig prüft es einmal beim Eintrag in das Register: Kern-Erweiterungen beim Laden der Liste, Nutzer-Erweiterungen beim Hinzufügen (25). Die Ableitungen setzen eine geprüfte Liste voraus.
2. **`provides` im Manifest** (`src/shared/extension-api/manifest.ts:128`) liest niemand. Die Daten der Kern-Erweiterungen sagen ausdrücklich, dass es dort kein `provides` braucht (`src/shared/plugins/define.ts:139-144`); den Dienst nennt die `id`. Gestrichen wird nur das Feld im Manifest. `provides` der Haupt-Teile (`src/main/ipc/plugins/define.ts:65`, die Funktion, die den Dienst baut) bleibt, und Q22 bleibt wörtlich: „`provides`/`uses`“ meint dort Dienst und Nutzung, nicht zwei Felder im Manifest. Architektur §2 und `docs/erweiterungs-api.md` sagen das. Fähigkeiten bekommen ein eigenes Feld `capabilities` ([26](26-faehigkeiten-statt-einzel-haken.md), Entscheidung 2); `provides` kehrt nicht in das Manifest zurück.
3. Ein Manifest mit `provides` ist danach ungültig (`invalid-manifest`, Pfad `provides`), damit kein Autor sich auf ein Feld verlässt, das nichts tut. In 09 steht dazu ein Hinweis unter `## Comments`.

## Abnahmekriterien

- [x] `checkPlugin` läuft einmal beim Eintrag in das Register: Kern beim Laden der Liste, Nutzer beim Hinzufügen. Keine Ableitung in `registry.ts` ruft es. Prüfweg: Grep nach `checkPlugin` in `src/shared/plugins/registry.ts` ohne Treffer; `tests/unit/shared/plugins/registry.test.ts` prüft eine ungültige ID beim Eintrag in das Register.
- [x] `provides` steht nicht mehr im Schema des Manifests; ein Manifest mit dem Feld liefert `invalid-manifest` mit Pfad `provides`, und `validate_manifest` meldet denselben Pfad. Prüfweg: Unit-Test in `tests/unit/shared/extension-api/manifest.test.ts`.
- [x] Architektur §2 zeigt in `definePlugin` kein `provides` in den Daten mehr, und `docs/erweiterungs-api.md` nennt `provides` nicht als Feld des Manifests. Prüfweg: Grep nach `provides: \[\]` in `.scratch/erweiterungen/specs/architektur.md` ohne Treffer; Grep nach `"provides"` in `docs/erweiterungs-api.md` und `packages/extension-api/template/extension.json` ohne Treffer.
- [x] `docs/breaking-changes.md` nennt das gestrichene Feld mit Datum und Weg für bestehende Erweiterungen (Q27). Prüfweg: Grep nach „erweiterungen/23“ in `docs/breaking-changes.md`.

## Plan

Kein „Blocked by“; 25 baut auf diesem Plan auf (Prüfung beim Eintrag, Manifest ohne `provides`).

**Dateien**

- Geändert, Code:
  - `src/shared/plugins/define.ts`: neu `checkedPlugins`; Kopf von `checkPlugin` sagt „beim Eintrag in das Register“ statt „beim Start“.
  - `src/shared/plugins/registry.ts`: vier `list.forEach(checkPlugin)` und der Import fallen weg; der Kopfkommentar sagt, dass die Ableitungen eine geprüfte Liste voraussetzen.
  - `src/shared/plugins/index.ts`: `corePlugins` geht durch `checkedPlugins`.
  - `src/shared/extension-api/manifest.ts`: Feld `provides` aus `manifestSchema` gestrichen, Prüfung gestrichener Felder in `readManifest`, Kopfkommentar Z. 4 ohne `provides`.
- Geändert, Tests und Fixtures:
  - `tests/unit/shared/plugins/registry.test.ts`
  - `tests/unit/shared/plugins/containers.test.ts`
  - `tests/unit/shared/plugins/ribbon-areas.test.ts`
  - `tests/unit/shared/extension-api/manifest.test.ts`
  - `tests/unit/main/ipc/plugins/extension-tools.test.ts` (Z. 25 `provides: []` raus)
  - `tests/unit/main/adapters/extension-tools/server.test.ts`
  - `fixtures/erweiterungen/manifeste/gueltig/vollstaendig.json` (Z. 13 `"provides"` raus)
- Neu: `fixtures/erweiterungen/manifeste/ungueltig/bietet-dienst.json`, ein sonst gültiges Manifest mit `"provides": ["zaehlung"]`.
- Geändert, Doku: `docs/breaking-changes.md`, `docs/erweiterungs-api.md`, `.scratch/erweiterungen/specs/architektur.md`, `docs/howto/neue-kern-erweiterung.md` (ein Satz).
- Gelöscht: nichts.

**Schritte**

1. **Prüfung beim Eintrag** (Kriterium 1).
   - In `define.ts` unter `checkPlugin`:
     ```ts
     export function checkedPlugins<const L extends readonly Plugin[]>(list: L): L {
       list.forEach(checkPlugin)
       return list
     }
     ```
     Der Kommentar dazu: Eintrag in das Register. Kern-Erweiterungen gehen beim Laden der Liste durch `checkedPlugins`, eine Nutzer-Erweiterung beim Hinzufügen durch `checkPlugin` (Aufrufer kommt mit 25). Die Funktion wirft weiter Kennungen (`plugin-id:`, `plugin-command-id:`, `plugin-channel:`): ein Programmierfehler wie `plugin-duplicate`, kein Ergebnis. Einen Fehler der Nutzer-Erweiterung als Ergebnis baut 25 (`name-conflict`).
   - In `index.ts`:
     ```ts
     export const corePlugins = checkedPlugins([…] as const satisfies readonly Plugin[])
     ```
     Der Tupeltyp muss bleiben, `CorePlugins`, `PagesOf`, `Disjoint` und die `satisfies` von `mainPlugins`/`rendererPlugins` hängen daran. Belegt wird das mit den drei Typprüfungen.
   - In `registry.ts` die vier Aufrufe (`contractOf`, `menuCommandsOf`, `uiCommandsOf`, `ribbonAreasOf`) und `checkPlugin` aus dem Import streichen. `contractOf` wird wieder ein Pfeil-Ausdruck wie `messagesOf`.
   - Danach Grep nach `checkPlugin` in `registry.ts`: kein Treffer, auch nicht in Kommentaren.
2. **Tests der Prüfung umziehen** (Kriterium 1).
   - `registry.test.ts` Z. 99–109: `plugin-channel`, `plugin-id`, `plugin-command-id` werden über `checkedPlugins([...])` geprüft statt über `contractOf`/`menuCommandsOf`. Dazu kommt eine Zeile, dass eine Ableitung eine ungeprüfte Liste nicht mehr prüft (`expect(() => contractOf([{ ...other, id: 'Andere Probe' }])).not.toThrow()`). Eine weitere Zeile prüft, dass `checkedPlugins(corePlugins)` dieselbe Liste zurückgibt (`toBe`).
   - `containers.test.ts:65` und `ribbon-areas.test.ts:76`: gleiche Erwartung, Aufruf `checkedPlugins([...])` statt `uiCommandsOf`/`ribbonAreasOf`.
3. **`provides` aus dem Manifest** (Kriterium 2).
   - `v.object` verwirft unbekannte Schlüssel still. Das Streichen allein ließe ein Manifest mit `provides` also gültig.
   - Darum in `manifest.ts`:
     ```ts
     /** Felder, die das Manifest nicht mehr hat (Q27): ungültig statt still übergangen. */
     const REMOVED_FIELDS = ['provides'] as const
     ```
   - In `readManifest` werden die Stellen auf dem rohen JSON gesammelt (`isRecord(json) && Object.hasOwn(json, field)`) und mit den Stellen des Schemas zusammengeführt. Es gibt ein `invalid-manifest` mit allen Stellen, auch wenn das Schema sonst passt. Ohne Cast, mit `isRecord` aus `src/shared/util/as-object.ts`.
   - `ExtensionManifest` verliert `provides` von selbst. Es gibt keine Leser in `src/` (Grep geprüft).
   - `validate_manifest` liest über `manifestIn` und `readManifest` (`src/main/adapters/extension-tools/offline.ts:135`) und meldet darum denselben Pfad, ohne Änderung im Adapter.
   - `manifest.ts` hat 224 Zeilen, die Grenze ist kein Thema.
4. **Fixtures und Tests des Manifests** (Kriterium 2).
   - Neues Fixture `ungueltig/bietet-dienst.json`. In `manifest.test.ts` kommt es in `invalid` (Import) und in `failing` mit Pfad `provides`.
   - `vollstaendig.json` ohne `provides`.
   - `manifest.test.ts:110` ohne `provides: []`; dazu `expect(read.manifest).not.toHaveProperty('provides')`.
   - `extension-tools.test.ts:25` ohne `provides: []`. Sonst scheitert der Cast `as ExtensionManifest` an der Typprüfung.
   - `server.test.ts` („zeigt die Stellen eines ungültigen Manifests“): eine zweite Runde schreibt `{ ...manifest, provides: [] }` und erwartet
     ```ts
     refused: `refused: invalid-manifest\n${JSON.stringify({ issues: ['provides'] })}`
     ```
5. **Doku** (Kriterien 3, 4), siehe unten.

**Tests**

| Datei | Projekt | Was |
|---|---|---|
| `tests/unit/shared/plugins/registry.test.ts` | node | ungültige ID, Befehls-ID, Kanal beim Eintrag; Ableitung prüft nicht mehr; `corePlugins` unverändert |
| `tests/unit/shared/plugins/containers.test.ts` | node | `plugin-command-id` über `checkedPlugins` |
| `tests/unit/shared/plugins/ribbon-areas.test.ts` | node | ebenso |
| `tests/unit/shared/extension-api/manifest.test.ts` | node | `bietet-dienst.json` → `provides`; gültige ohne `provides` |
| `tests/unit/main/ipc/plugins/extension-tools.test.ts` | node | nur die Probe angepasst |
| `tests/unit/main/adapters/extension-tools/server.test.ts` | node-io | `validate_manifest` meldet `provides` |

Kein neuer Fake, kein Lint-Test.

**Prüfbefehle für den Umsetzer**

- Typprüfungen, inkrementell wie `npm run typecheck`:
  - `npx tsc --noEmit --incremental --tsBuildInfoFile .tsbuildinfo/node.tsbuildinfo -p tsconfig.node.json`
  - `node --max-old-space-size=4096 node_modules/vue-tsc/bin/vue-tsc.js --noEmit --incremental --tsBuildInfoFile .tsbuildinfo/web.tsbuildinfo -p tsconfig.web.json`
  - `npx tsc --noEmit --incremental --tsBuildInfoFile .tsbuildinfo/e2e.tsbuildinfo -p tests/e2e/tsconfig.e2e.json`
- Gezielte Tests:
  - `npx vitest run --project node tests/unit/shared/plugins tests/unit/shared/extension-api/manifest.test.ts tests/unit/main/ipc/plugins/extension-tools.test.ts tests/unit/shared/contract tests/unit/shared/ribbon-areas`, dazu die Registertests, die `corePlugins` laden.
  - `npx vitest run --project node-io tests/unit/main/adapters/extension-tools/server.test.ts`
  - `npx vitest run --project renderer-node tests/unit/renderer/src/plugins`
- Lint: `npx vitest run --project lint tests/lint/zone-der-erweiterungen.test.ts`.
- `npx oxlint` und `npm run quality:change` gegen tote Exporte.
- Greps der Kriterien:
  - `checkPlugin` in `src/shared/plugins/registry.ts`
  - `provides: \[\]` in `.scratch/erweiterungen/specs/architektur.md`
  - `"provides"` in `docs/erweiterungs-api.md` und `packages/extension-api/template/extension.json`
  - `erweiterungen/23` in `docs/breaking-changes.md`

**Doku**

- `docs/breaking-changes.md`, §Erweiterungs-API, neuer Absatz am Ende, Skizze:
  > **`provides` nicht mehr im Manifest; Prüfung der Erweiterungen beim Eintrag** (erweiterungen/23, Stand 18. Dezember 2026): Das Feld `provides` in `extension.json` las niemand; es ist gestrichen, und ein Manifest, das es noch trägt, ist ungültig (`invalid-manifest`, Stelle `provides`, auch bei `validate_manifest`). Den Dienst einer Erweiterung nennt ihre `id`; `uses` bleibt. `provides/uses` in Q22 meint Dienst und Nutzung; `provides(parts, used, scope)` im Haupt-Teil der Kern-Erweiterungen bleibt. Fähigkeiten bekommen ein eigenes Feld `capabilities` (erweiterungen/26). Weg für bestehende Erweiterungen: die Zeile `provides` aus `extension.json` löschen, sonst nichts. Für Kern-Erweiterungen: `checkPlugin` (IDs für die CLI, Kanäle `ext.<id>.`) läuft einmal beim Eintrag in das Register (`checkedPlugins` um `corePlugins`), nicht mehr in `contractOf`, `menuCommandsOf`, `uiCommandsOf` und `ribbonAreasOf`; eine Liste an diesen vorbei gilt als ungeprüft.
  
  Der Eintrag zu 09 bleibt, wie er ist (Geschichte).
- `docs/erweiterungs-api.md:94`: Die Zeile wird zu `| uses | nein | Erweiterungen, deren Dienst diese nutzt (Q22); den Dienst nennt die id; sich selbst nutzen ist ungültig |`. Unter der Tabelle steht ein Satz: „Ein Feld `provides` gibt es nicht (erweiterungen/23): `provides`/`uses` in Q22 meint Dienst und Nutzung, nicht zwei Felder; ein Manifest mit `provides` ist ungültig.“ Dieser Satz nennt `provides` ohne Anführungszeichen, damit der Grep nach `"provides"` leer bleibt.
- `.scratch/erweiterungen/specs/architektur.md:42`: `provides: [], uses: [],` wird zu `uses: [],  // genutzte Erweiterungen (Q22); was sie bietet, baut der Haupt-Teil (provides), den Dienst nennt die id`. Unter Z. 68 („`extension.json` trägt die Daten von `definePlugin`“) folgt der Zusatz: „ohne `provides`; Q22 meint Dienst (Haupt-Teil) und Nutzung (`uses`)“. Z. 81 bleibt, sie meint den Haupt-Teil.
- `docs/howto/neue-kern-erweiterung.md`, Schritt 2 (Eintrag in `corePlugins`): Halbsatz „die Liste geht durch `checkedPlugins`, das IDs und Kanäle einmal beim Laden prüft“.
- `GLOSSARY.md`: keine Änderung (kein Eintrag nennt `provides` oder `checkPlugin`). `spec.md` hat den Nachtrag schon (Z. 105).

**Gemeinsame Dateien**

- Angefasst wird nur `src/shared/plugins/index.ts`: Der Aufruf `checkedPlugins(...)` umschließt die Liste `corePlugins`, Einträge und Folge bleiben gleich. Wer parallel eine Kern-Erweiterung einträgt (30–32), stößt hier auf einen leichten Konflikt.
- Nicht angefasst: `routes/all.ts`, `compose.ts`, `contributions.ts`, `plugin-slots.ts`, `mainPlugins`, `rendererPlugins`.
- Weitere Berührung: `registry.ts` und `define.ts` ändert auch 25 (nacheinander, 25 ist blockiert).

**Risiken**

- `checkedPlugins` wirft jetzt beim Import von `src/shared/plugins/index.ts` in jedem Prozess (Haupt, Fenster, Erweiterungs-Host). Vorher warf es beim ersten Ableiten, das ebenfalls beim Laden lief (`contract`, `pluginRibbonAreas`). Praktisch ändert sich also nichts. Die Typprüfung und `registry.test.ts` fangen den Fall ab.
- Bis 25 ruft in `src/` nur `define.ts` selbst `checkPlugin`. Meldet fallow den Export als unbenutzt, verliert `checkPlugin` den Export, und die Tests gehen über `checkedPlugins`; 25 exportiert ihn wieder.
- Eine bestehende Nutzer-Erweiterung mit `provides` lädt nicht mehr und steht mit `invalid-manifest` in der Liste. Das ist gewollt (Entscheidung 3), der Weg steht in `breaking-changes.md`. Im Repo trägt nur `vollstaendig.json` das Feld; die Vorlage `packages/extension-api/template/extension.json` und die erzeugten Typen unter `packages/extension-api/types/` tragen es nicht.
- Verworfen: `v.strictObject` für das ganze Manifest. Damit wäre jedes unbekannte Feld ungültig, ein Bruch weit über Entscheidung 3 hinaus. Ebenso verworfen: `provides: v.optional(v.never())`, denn damit stünde das Feld weiter im Schema und im Typ.

**Abweichungen vom Ticket**

- „Nutzer beim Hinzufügen“: 23 liefert die Prüfung (`checkPlugin`, `checkedPlugins`), den Aufruf beim Hinzufügen baut 25. Heute werden Nutzer-Erweiterungen noch nicht als `Plugin` eingetragen. Der Teil des Kriteriums gilt hier darum nur als vorbereitet; 25 belegt ihn mit `manifest-to-plugin.test.ts`.
- Der Test der ungültigen ID steht in `registry.test.ts`, wie verlangt, ruft aber `checkedPlugins` aus `define.ts`. Eine Funktion in `registry.ts` dürfte `checkPlugin` wegen des Greps nicht nennen.

**Offen (Nutzer):** keine.

## Comments

2026-12-18 (Umsetzer): umgesetzt nach Plan, Branch `erweiterungen/23-eine-pruefung-b` (der Name ohne `-b` war in einem anderen Worktree belegt). `checkedPlugins` in `src/shared/plugins/define.ts` umschließt `corePlugins`; die vier Ableitungen in `registry.ts` prüfen nicht mehr. `provides` ist aus `manifestSchema` gestrichen, `REMOVED_FIELDS` in `readManifest` macht ein Manifest mit dem Feld ungültig (Stelle `provides`, ohne Cast, mit `isRecord`). Doku: `docs/breaking-changes.md`, `docs/erweiterungs-api.md`, Architektur §2, Rezept Schritt 2; Hinweis in 09 ergänzt.

Abweichungen: `checkPlugin` ist nicht mehr exportiert (fallow meldete den Export als unbenutzt, wie unter Risiken vorgesehen); 25 exportiert ihn wieder. „Nutzer beim Hinzufügen“ ist nur vorbereitet, den Aufruf baut 25 (siehe Plan).

Prüfungen (Windows, `MINIMAP_TEST_WORKERS=2`): `vue-tsc` (web) und `tsc` (e2e) sauber; `tsc` (node) sauber bis auf `tests/unit/shared/**/*.property.test.ts` (`fast-check` fehlt im verlinkten `node_modules`, Umgebung, nicht berührt). Vitest node `tests/unit/shared/plugins`, `shared/extension-api`, `shared/contract`, `shared/ribbon-areas`, `main/ipc/plugins`: grün bis auf `extension-trust` (EPERM bei `symlink` unter Windows) und `autoren-weg` (`dependencies-missing` beim Bau); node-io `server.test.ts`: neue Runde `provides` grün, „baut sie“ scheitert mit `dependencies-missing` (dieselbe Umgebungsursache). renderer-node `tests/unit/renderer/src/plugins` grün; Lint `zone-der-erweiterungen` grün; oxlint, oxfmt sauber. `quality:change` gegen `erweiterungen/architektur-nachschaerfen`: der tote Export ist behoben; es bleibt ein geschätzter CRAP-Befund für `checkPlugin` (unveränderte Funktion, ohne Coverage-Datei geschätzt). Nicht geprüft: `npm run check`, E2E.

2026-12-21 (Abhaken auf `fa5c27469`, CI-Lauf 50871030690 (Versuch 2, Teil 3/3 nach Zeitüberschreitung in `native-office.test.ts` wiederholt und grün; „CI grün“ grün)): alle vier Kriterien abgehakt, Ticket in die Prüfspalte.
- 1: Grep `checkPlugin` in `src/shared/plugins/registry.ts` ohne Treffer; `tests/unit/shared/plugins/registry.test.ts` „IDs taugen für die CLI: sonst scheitert der Eintrag in das Register“; Nutzer beim Hinzufügen: `tests/unit/main/ipc/plugins/user-register.test.ts` (`invalid-manifest`).
- 2: `tests/unit/shared/extension-api/manifest.test.ts` (`bietet-dienst.json` → Stelle `provides`), `validate_manifest` in `tests/unit/main/adapters/extension-tools/server.test.ts`.
- 3 und 4: Greps wie im Prüfweg (`provides: []` in `architektur.md`, `"provides"` in Doku und Vorlage ohne Treffer; „erweiterungen/23“ in `docs/breaking-changes.md`).
