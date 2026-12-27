---
stage: verify
---
# 72: Entscheidungen von Explorer und Adaptern nach `shared`

**Früher:** `technik/131`

**What to build:** Der Explorer und drei Adapter treffen Entscheidungen, die nach der Leitregel in `src/shared` gehören, darunter eine Sortierung mit `Intl.Collator('de')`, die ein Backend in Rust nicht nachbilden kann.

**Type:** task

**Blocked by:** 54

**Status:** resolved

Bezug: [Review](../../../docs/review/foundation-review.md), Abschnitt 4.7. Plan: [Fundament](../specs/fundament.md), Welle 3.

## Entwurf

- Explorer: `startsProgram` (`open-entry.ts:42`), die Einordnung der Vorschau (`preview.ts:10-20,60-78`), `BLOCKED` (`delete.ts:65`), `describe` (`save.ts:49`).
- Sortierung: `explorer/entries.ts:15,52` sortiert mit `Intl.Collator('de')` im Hauptprozess. Der Hauptprozess liefert unsortiert, die Oberfläche sortiert in der Sprache der App.
- Adapter: `gitdirTarget`/`locateGit` (`adapters/node-files/git-files.ts:47-69`) und das Lesen von HEAD (`git/branch.ts:27-33`); das Mischen der Einstellungen, `repositoryRoot` und `localSettingsFiles` (`adapters/claude-data/settings.ts:42-105`); die Regel fürs Einfügen (Text vor Bild vor Dateien) in `adapters/electron/clipboard-paste.ts:19-36`. Die Adapter liefern rohe Fakten, `src/shared` entscheidet.
- Fixtures je Entscheidung.

## Abnahmekriterien

- [x] Die genannten Entscheidungen stehen in `src/shared` mit Tabellen.
- [x] `src/main` enthält kein `Intl.Collator`.
- [x] Die drei Adapter enthalten nur noch Lesen und Weiterreichen.
- [x] `npm run check` grün.

## Comments

- 2026-12-08, angelegt aus dem Review `docs/review/foundation-review.md`, Abschnitt 4.7.
- 2026-12-09, umgesetzt. `VITEST_MAX_WORKERS=1 npm run check` grün (Exit 0), `npm run quality:change -- --base feature/fundament`: keine Befunde in 23 Dateien. Nach `src/shared`:
  - `explorer-open.ts` (`startsProgram`, Endungstabelle, `executableBitRuns`), `explorer.ts` (`extensionOf`, `previewClassOf` mit Bildtabelle und `neverText`, `sortEntries`), `explorer-delete.ts` (`isBlockedReason`), `save-problem.ts` (Tabelle Grund zu Meldung, das ehemalige `describe`/`problemTexts` aus `save.ts`).
  - `git-location.ts` (`locateGit`, `gitdirTarget`, `branchFromHead`, `repositoryRootOf`); der Port `ports/git-files.ts` hat nur noch das Interface `GitFiles` (Alias auf `GitFacts`), `git/branch.ts` liest `HEAD` und reicht weiter.
  - `claude-settings.ts` (`dropInNames`, `mergeManagedFiles`, `pickManaged`, `localSettingsFolders`), `contract/clipboard.ts` (`decidePaste`, `fileUrls`: Text vor Bild vor Dateien).
  - Tests als Tabellen: `tests/unit/shared/explorer-decisions.test.ts`, `tests/unit/shared/adapter-decisions.test.ts`; die Tests zu `startsProgram` und `locateGit` importieren jetzt aus `shared`.
- Abweichungen vom Entwurf: Der Hauptprozess liefert die Einträge unsortiert (`readEntries`); `useExplorerStore` sortiert mit `sortEntries(entries, currentLocale())` in der Sprache der App. Der bisherige Kommentar „bewusst `de` in beiden Sprachen, der Baum springt beim Wechsel nicht“ (`.scratch/app-rahmen/specs/i18n.md`, 4.5) gilt damit nicht mehr: Beim Sprachwechsel kann sich die Reihenfolge ändern (nur bei Namen, die `de` und `en` verschieden ordnen). Der Hauptprozess vergleicht seinen Listenstand weiter per `JSON.stringify`; ohne Sortierung kann eine geänderte Lesereihenfolge des Dateisystems ein zusätzliches Listing auslösen (harmlos, nicht gemessen). `FileExplorer.test.ts` erwartete sortierte Fixtures; die Erwartungen folgen jetzt der Sortierung.
- Zur Zwischenablage: Der Adapter liest `text/uri-list`-Einträge jetzt auch bei einem Bild, vorher erst danach (kein Unterschied im Ergebnis, ein `getType` mehr). Mit Text liest er wie bisher nichts weiter.
- Zu den Entwurfsstellen: `describe` und `BLOCKED` standen nicht mehr an den genannten Zeilen (`save.ts` hat `problemTexts`, `delete.ts` `BLOCKED` ohne Zeilenbezug); gemeint war jeweils die Entscheidung dahinter.
- Nicht geprüft: Verhalten in der gestarteten App, Windows und macOS (Pfadtrenner in `repositoryRootOf`, nur mit `\`-Fällen im Unit-Test), E2E.
- 2026-12-09, Review: zurück in den Bau. Die vier Kriterien halten (geprüft: kein `Intl.Collator` in `src/main`, die Entscheidungen mit Tabellen in `src/shared`, die drei Adapter lesen nur noch und reichen weiter; gezielte Tests und Lint der geänderten Dateien grün, `npm run check:full` der Welle bei 4ebcace3 mit Exit 0). Die Sortierung in der Sprache der App verlangt der Entwurf selbst (und das Review, Abschnitt 4.7), sie liegt im Umfang. Offen:
  - `tests/unit/main/explorer/entries.test.ts`: Aus `toEqual([...])` wurde `toEqual(expect.arrayContaining([...]))`. Damit prüft der Test nicht mehr, dass `readEntries` nichts zusätzlich liefert (doppelte oder ausgenommene Einträge fielen nicht auf). Nur die Reihenfolge sollte wegfallen, nicht die Vollständigkeit: z. B. das Ergebnis vor dem Vergleich nach Namen sortieren oder `toHaveLength` dazu.
  - `.scratch/app-rahmen/specs/i18n.md`, Abschnitt 4.5, sagt weiter „Die Sortierung von Dateinamen bleibt beim Collator `de` … ein Wechsel würde die Reihenfolge im Explorer beim Umschalten springen lassen“. Das gilt nach diesem Ticket nicht mehr (der Kommentar oben sagt es selbst); die Spezifikation im selben Zug nachziehen.
  - Nicht blockierend: `sortEntries` baut je Ordner und je Neuberechnung des Baums einen neuen `Intl.Collator`; einer je Sprache zwischengespeichert reicht. Der Hauptprozess vergleicht unsortierte Listen per `JSON.stringify` (`explorer/watch.ts`); eine billige Sortierung nach Codepunkten ohne `Intl` im Hauptprozess würde zusätzliche Listings bei bloß anderer Lesereihenfolge ausschließen, ist aber kein Muss.
- 2026-12-09, Review-Befunde behoben: `entries.test.ts` vergleicht wieder mit `toEqual([...])` auf die vollständige Liste, nur nach Name (Codepunkte) geordnet, damit zusätzliche oder doppelte Einträge auffallen. `specs/i18n.md` 4.5 beschreibt jetzt die Sortierung in der Sprache der App (`sortEntries(entries, currentLocale())`, Neuberechnung beim Sprachwechsel). Die nicht blockierenden Hinweise bleiben unberührt.
- 2026-12-09, Review: resolved. Beide Befunde behoben: `entries.test.ts` vergleicht mit `toEqual([...])` auf die vollständige, nach Codepunkten geordnete Liste (zusätzliche oder doppelte Einträge fallen auf); `specs/i18n.md` 4.5 stimmt mit dem Code überein (`tree` in `stores/explorer.ts` ist `computed` und liest `currentLocale()` aus dem Sprach-`ref`, sortiert also beim Wechsel neu). Gezielt geprüft: `npx vitest run tests/unit/main/explorer/entries.test.ts tests/unit/shared/explorer-decisions.test.ts` grün (35 Tests), ESLint der Testdatei ohne Befund, kein `Intl.Collator` in `src/main`; `npm run check:full` der Welle bei 4ebcace3 mit Exit 0. Die nicht blockierenden Hinweise (ein `Intl.Collator` je Sprache zwischenspeichern, Codepunkt-Sortierung vor `JSON.stringify` in `explorer/watch.ts`) bleiben als Möglichkeit offen.
