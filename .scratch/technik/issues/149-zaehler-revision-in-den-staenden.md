---
stage: build
---
# 149: Zähler `revision` in den Ständen von Sessions, Board und Explorer

**What to build:** `126` hat `followValue` gebaut: erst anmelden, dann fragen, eine Antwort nach einem Ereignis wird verworfen. Die Option `revision` lässt `followValue` zudem nur Stände annehmen, die neuer sind als der zuletzt angenommene; getestet ist das nur am Helfer. Die Stände, die als Ganzes kommen, tragen den Zähler noch nicht: Sessions (`sessions.changed`, ein bloßes `Session[]`), Board (`workflow.snapshot`) und Explorer-Ordner (`explorer.listing`). Ein älterer Stand, der nach einem neueren ankommt, überschreibt ihn darum weiter. Dieses Ticket gibt ihnen den Zähler und nutzt ihn im Renderer.

**Type:** task

**Status:** ready-for-agent

Bezug: [126](126-follow-value-und-stand-zaehler.md), Kommentar "Abweichung vom Entwurf"; [Review](../../../docs/review/foundation-review.md), Abschnitt 4.4. Plan: [Fundament](../specs/fundament.md), Welle 3 (Nacharbeit).

## Entwurf

- **Vertrag:** Die drei Stände bekommen `revision: number` (ganzzahlig, wächst je Quelle streng). Sessions werden dafür ein Objekt `{ revision, sessions }` statt `Session[]`; Board und Explorer-Ordner bekommen ein Feld daneben. Die Schemas in `src/shared/contract/sessions.ts`, `workflow.ts` und `explorer.ts` (seit `125` Valibot) und das Manifest ziehen mit; die Anfrage, die den Anfangswert liefert, trägt denselben Zähler.
- **Hauptprozess:** Jede Quelle zählt selbst hoch, wenn sie einen neuen Stand veröffentlicht: Sessions-Liste (`src/main/sessions/`), Board je Fenster (`src/main/workflow/watch.ts`), Explorer je beobachtetem Ordner (`src/main/explorer/watch.ts`). Der Zähler ist kein Zustand auf Modulebene, sondern hängt am Objekt, das `compose` baut (Regel aus `124`, Lint-Test `tests/lint/zustand-auf-modulebene.test.ts`).
- **Renderer:** `stores/sessions.ts`, die Board-Stelle in `stores/workflow.ts` und der Explorer-Store geben `followValue` die Option `revision`. Der Explorer folgt heute ohne `followValue`; falls er dafür umgestellt werden muss, gehört das dazu.
- **Fakes:** `tests/support/fake-transport.ts`, `tests/web/sample-data.ts` und `tests/e2e`-Fixtures liefern den Zähler mit.

## Abnahmekriterien

- [ ] Sessions, Board und Explorer-Ordner tragen `revision` im Vertrag; Schemas und Manifest sind angepasst.
- [ ] Je Quelle ein Test im Hauptprozess: aufeinanderfolgende Stände haben steigende `revision`.
- [ ] Je Store ein Test: ein Stand mit älterer `revision`, der nach einem neueren ankommt, ändert nichts.
- [ ] `tests/lint/zustand-auf-modulebene.test.ts` zählt nicht mehr als vorher.
- [ ] E2E-Stufe `fake` ist grün.
- [ ] `npm run check` grün.

## Comments

- 2026-12-09, angelegt aus der Nacharbeit zu `126` (der Zähler fehlt in den Nutzlasten).
