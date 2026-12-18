---
stage: verify
---
# 26: `null` statt `undefined` in Vertragswerten

**Früher:** `technik/58`

**What to build:** Vier Werte des Vertrags sind auf oberster Ebene `T | undefined`. Sie werden `T | null`, und ein Typtest verbietet oberstes `undefined` in Ausgaben und Ereignissen. JSON kennt kein `undefined`; ein anderes Backend liefert dort `null`.

**Type:** task

**Status:** ready-for-agent

Bezug: [Review](../../../docs/review/tauri-readiness.md), Abschnitt A6. Plan: [Tauri-Bereitschaft](../specs/tauri-readiness.md).

## Entwurf

- Betroffen: `contract/app.ts:49` (Breite der Seitenleiste), `contract/git.ts:11` (ein Ereignis), `contract/preview.ts:28`, `contract/workflow.ts:174`, jeweils mit den Stellen, die den Wert erzeugen.
- Verbraucher: `stores/sidebar.ts:35` (`stored !== undefined` ließe `null` in `clamp`), dazu alle Vergleiche mit `undefined` an diesen Werten.
- Typtest in `src/shared/contract/values.test.ts`: ein abgebildeter Typ über `contract` sammelt die Einträge, deren Ausgabe oder Ereigniswert `undefined` enthält (ohne `void`), und erwartet `never`.

## Dateien

- `src/shared/contract/app.ts`, `git.ts`, `preview.ts`, `workflow.ts`, `values.test.ts`
- `src/main/sidebar-width.ts`, `src/main/ipc/routes/git.ts`, `preview.ts`, `workflow.ts`
- `src/renderer/src/stores/sidebar.ts` und die Verbraucher der anderen drei Werte

## Risiken

- Strenge Vergleiche `=== undefined`, die der Typcheck über `?.` nicht sieht.

## Abnahmekriterien

- [x] Der Typtest scheitert, sobald ein Eintrag wieder `| undefined` bekommt.
- [x] Unit-Test für `stores/sidebar.ts`: `null` führt zur Standardbreite.
- [x] `npm run check` grün.

## Comments

Umgesetzt an den Grenzen: Die Routen und `showGitBranch` übersetzen `undefined` aus den inneren Funktionen (`sidebarWidth()`, `openEntry`, `resolveRoot`, `watchGitBranch`) mit `?? null`; die inneren Funktionen und `normalizeSidebarWidth` bleiben bei `undefined`. Verbraucher: `stores/sidebar.ts`, `EnvironmentStatusBar.vue` (`ref<string | null>`), `WorkflowConfigDialog.vue` (wandelt `null` für `checkedRoot` zurück in `undefined`; `config-dialog.ts` unverändert).
- Der Typtest scheitert, wie geprüft, sobald `app.sidebarWidth` wieder `| undefined` hat (`tsc`-Fehler in `values.test.ts`); er wirkt beim Typecheck, nicht zur Laufzeit von vitest.
- Das Kriterium „null führt zur Standardbreite“ deckt der bestehende Test „nimmt ohne gemerkte Breite (null) die Voreinstellung“ in `stores/sidebar.test.ts`, dessen Fake jetzt `null` liefert.
- E2E nicht gelaufen; die E2E-Specs nennen keinen dieser Werte (nur `settings.json`).
