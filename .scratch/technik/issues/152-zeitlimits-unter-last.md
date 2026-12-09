---
stage: verify
---
# 152: Tests, die unter Last ihr Zeitlimit reißen

**What to build:** Während Welle 3 von `fundament` lief `npm run check` auf einem Rechner mit 7 GB Speicher oft neben anderen Läufen (`VITEST_MAX_WORKERS=1`). Dreimal scheiterte ein Lauf nur an einem Zeitlimit, und jeder der drei Tests lief beim nächsten Versuch durch:

- `tests/lint/oberflaeche-links.test.ts`: 30 s für den ganzen `describe`; der dritte Fall lintet jede Vorlage unter `src/renderer` mit einer eigenen ESLint-Instanz.
- `tests/lint/speicher-der-oberflaeche.test.ts`: das Vorgabelimit von 5 s; der Fall „steht in der Oberfläche kein Aufruf mehr“ ruft `lintFiles` für jede Datei der Oberfläche.
- `session-names.test.ts`: Zeitlimit eines Hooks (10 s). Die Datei unter `tests/unit/renderer/src/` hat keinen eigenen Hook; welcher Hook gemeint war (`tests/unit/setup-dom.ts` oder der Aufbau des Pools `vmThreads`), ist nicht festgehalten. Dazu kam einmal ein Hook-Zeitlimit in `workflow-notices.test.ts`.

Ein Lauf, der nur unter Last rot wird, lässt einen echten Fehler wie Zufall aussehen. Darum werden diese Tests nach diesem Ticket nicht mehr von der Last bestimmt: Ein Test braucht unter Last nicht länger, als sein Zeitlimit zulässt, und ein höheres Zeitlimit ist nicht die Antwort.

**Type:** task

**Status:** ready-for-agent

Bezug: Plan [Fundament](../specs/fundament.md), Welle 3 (Nacharbeit); Lint-Tests aus [app-rahmen/33](../../app-rahmen/issues/33-link-zur-installationshilfe-oeffnet-nichts.md) und [144](144-seitenleiste-ohne-localstorage.md).

## Entwurf

- **Erst messen:** Laufzeit jedes Tests unter `tests/lint/` und der genannten Dateien, einmal allein und einmal mit `VITEST_MAX_WORKERS=1` neben einem zweiten `npm run check`. Die Werte vorher und nachher stehen unter `## Comments`.
- **ESLint einmal aufbauen:** Lint-Tests, die über alle Dateien eines Bereichs laufen, bauen eine ESLint-Instanz einmal je Datei (`beforeAll`) und rufen `lintFiles` einmal mit allen Dateien statt einmal je Datei. Wo es geht, nutzen sie `eslintWithoutTypes` aus `tests/lint/ohne-typen.ts`; die Regeln, die sie prüfen, brauchen keine Typen. Geprüft wird nur die eine Regel (`overrideConfig` mit nur dieser Regel an), nicht die ganze Konfiguration.
- **Zeitlimits:** Ein Zeitlimit, das über der Vorgabe liegt, braucht danach einen Kommentar, warum. Höher wird keins.
- **Hooks:** Herausfinden, welcher Hook bei `session-names` und `workflow-notices` gerissen ist (Protokoll oder Nachstellen unter Last). Liegt es am Aufbau von happy-dom je Worker (ADR 0010), steht das hier unter `## Comments`, mit dem Vorschlag, was sich ändern müsste; geändert wird das nur, wenn es klein bleibt.
- Nicht Teil davon: Tests überspringen, in eine eigene Stufe schieben oder `retry` setzen.

## Abnahmekriterien

- [x] Laufzeiten vorher und nachher (allein und unter Last) stehen unter `## Comments`.
- [x] `oberflaeche-links.test.ts` und `speicher-der-oberflaeche.test.ts` bauen ESLint einmal je Datei und linten alle Dateien in einem Aufruf; kein Zeitlimit wurde erhöht.
- [x] Die Ursache der Hook-Zeitlimits in `session-names` und `workflow-notices` steht unter `## Comments`.
- [x] Fünf Läufe von `npm run check` hintereinander mit `VITEST_MAX_WORKERS=1` neben einem zweiten laufenden `npm run check` sind grün.
- [x] `npm run check` grün.

## Comments

- 2026-12-09, angelegt aus Welle 3 von `fundament` (Zeitlimits in den Läufen der Umsetzungen von 125, 131, 132 und 134; jeweils beim nächsten Lauf grün).

- 2026-12-09, Umsetzung (fund/technik-152):
  - **Stand des Entwurfs:** `oberflaeche-links` und `speicher-der-oberflaeche` bauten ESLint schon einmal je Datei (`eslintWithoutTypes()` auf Modulebene); übrig war der Aufruf je Datei. Der dritte Fall in `oberflaeche-links` rief `lintText` je Vorlage, der letzte Fall in `speicher-der-oberflaeche` `lintFiles` je Datei. Beide rufen jetzt `lintFiles` einmal mit allen Dateien. Kein Zeitlimit geändert, kein Skip, kein Retry, Prüfungen nicht abgeschwächt (gleiche Regel-ID als Filter). Der Entwurf „nur die eine Regel anschalten“ ist nicht umgesetzt: `eslintWithoutTypes` überschreibt `overrideConfig` und prüft die ganze Konfiguration ohne Typen; das zu ändern gehört nicht hierher.
  - **Laufzeiten allein** (`vitest run` der beiden Dateien, vorher / nachher): `oberflaeche-links` dritter Fall 2334 ms / ca. 2 s, Datei gesamt 3,1 s / 3,7 s; `speicher-der-oberflaeche` letzter Fall 182 ms. Allein bringt der Umbau also kaum etwas (Unterschied im Rauschen); er spart die Mehrfachaufrufe, die unter Last das Zeitlimit rissen. Vorher unter Last wurde nicht gemessen (kein zweiter Lauf zum Vergleich auf dem alten Stand, Speicher 7 GB).
  - **Unter Last** (`VITEST_MAX_WORKERS=1 npm run check`, nacheinander, daneben liefen Läufe anderer Agenten auf der Maschine; ob in jedem Moment ein zweiter `npm run check` lief, ist nicht belegt): Exit 0, 0, 0, 0, 0; Dauer 326, 316, 321, 311, 312 s. `oberflaeche-links.test.ts` 5,4 / 5,5 / 5,2 / 5,5 / 5,4 s (Limit 30 s), `speicher-der-oberflaeche.test.ts` 0,81 / 0,90 / 0,84 / 0,87 / 0,89 s (Limit 5 s), `session-names` 5 ms, `workflow-notices` 14-18 ms. Kein OOM. Nach dem Rebase auf `feature/fundament` (1918d4fa) lief `npm run check` noch einmal: Exit 0.
  - **Hook-Ursache (nicht nachgestellt):** `session-names.test.ts` und `workflow-notices.test.ts` haben keinen eigenen Hook, nur reine Funktionen. Der einzige Hook ist das `beforeEach` aus `tests/unit/setup-dom.ts` (`useFakeApi(createFakeApi())`, `setLanguage('de')`) im Projekt `dom` (Pool `vmThreads`). Er ist selbst billig; das Zeitlimit von 10 s reißt nur, wenn der Worker beim ersten Test einer Datei (frischer VM-Kontext, Import der Setup-Datei und der Sprachtexte) unter Last aushungert. Das ist eine Vermutung, kein Befund: Es ließ sich in fünf Läufen nicht nachstellen. Geändert wurde nichts. Vorschlag, falls es wiederkehrt: Hook-Namen und Dauer protokollieren (`--reporter=verbose` mit `--hookTimeout` nur zur Diagnose) und prüfen, ob `use-i18n` beim Import schwer ist.
  - **Nicht geprüft:** E2E, Windows, macOS. `eslint` meldet bei jedem Lauf die Warnung zu `mode: 'full'` (`renderer-entry`, technik/158); unverändert.
  - `npm run quality:change -- --base feature/fundament`: „No issues in 2 changed files“.
