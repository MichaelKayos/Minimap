# 04: Grenze für `vi.mock` innerer Module

**What to build:** Entscheiden und festhalten, ob `vi.mock` innerer Module (unter `src/`) eine Ratsche bekommt wie `.ssr.test.ts`, welche Ziele erlaubt bleiben (etwa `electron`, Worker, xterm) und wie der Abbau geschnitten wird.

**Type:** grilling

**Blocked by:** 03

**Status:** needs-triage

## Befund

- Heute 218 Aufrufe von `vi.mock(` in 143 Testdateien; `docs/review/foundation-review-2.md:196` zählte 132 in 78 Dateien. Die Zahl wächst.
- Gesperrt ist nur `app/api` (`tests/lint/fake-api-ohne-mock.test.ts`); `.ssr.test.ts` hat eine Ratsche (`tests/lint/ssr-tests-fallen-nur.test.ts`).
- Häufige Ziele nach `report-error`: `@src/renderer/src/preview/renderer` (25, Worker der Vorschau), `electron` (21), `WorkflowView.vue` (11), `use-terminal-font` (9).
- Warum es stört: Ein Mock eines inneren Moduls koppelt den Test an den Pfad und an die Form des Moduls; Umbauten in anderen Bausteinen brechen Tests, die ihr Verhalten nicht betrifft.

## Abnahmekriterien

- [ ] Die Entscheidung steht unter `## Comments`: Ratsche ja oder nein, erlaubte Ziele, Zahl als Ausgangsstand mit Datum.
  - Prüfung: standard · Entscheidung mit Begründung vorhanden · manual
- [ ] Für den gewählten Weg sind Folgetickets in diesem Bereich angelegt, je eines für einen Lint-Test und für die größten Gruppen des Abbaus.
  - Prüfung: standard · Tickets vorhanden und verlinkt · manual

## Comments
