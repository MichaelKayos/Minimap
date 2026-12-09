---
stage: build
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

- [ ] Laufzeiten vorher und nachher (allein und unter Last) stehen unter `## Comments`.
- [ ] `oberflaeche-links.test.ts` und `speicher-der-oberflaeche.test.ts` bauen ESLint einmal je Datei und linten alle Dateien in einem Aufruf; kein Zeitlimit wurde erhöht.
- [ ] Die Ursache der Hook-Zeitlimits in `session-names` und `workflow-notices` steht unter `## Comments`.
- [ ] Fünf Läufe von `npm run check` hintereinander mit `VITEST_MAX_WORKERS=1` neben einem zweiten laufenden `npm run check` sind grün.
- [ ] `npm run check` grün.

## Comments

- 2026-12-09, angelegt aus Welle 3 von `fundament` (Zeitlimits in den Läufen der Umsetzungen von 125, 131, 132 und 134; jeweils beim nächsten Lauf grün).
