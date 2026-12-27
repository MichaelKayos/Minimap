---
stage: verify
---

# 28: Eine neue Datei entsteht ohne den atomaren Weg

**What to build:** Eine neue Datei entsteht ohne den atomaren Weg.

**Type:** bug

**Blocked by:** –

**Status:** ready-for-agent

Plan: [Politur](../../architecture/specs/politur.md), Paket 1.1. Belege im [Review](../../../docs/review/foundation-review-2.md).

## Was passiert

Eine neue Datei entsteht ohne den atomaren Weg. Belege im Review, Abschnitt laut Bezug unten.

## Entwurf

Bezug: Review 3.1. **Was:** `createExclusiveAt` schreibt Text über Temp-Datei, `fsync` und `link()` wie `expect: 'absent'`; `wx` bleibt nur der Rückfall ohne harte Verweise.

## Abnahmekriterien

- [x] Ein Test liest während des Anlegens und sieht die Datei entweder gar nicht oder ganz; er scheitert vor der Änderung.
- [x] Ein Fall in `fixtures/files/` beschreibt das Verhalten; die Konformität läuft gegen den echten Adapter.
- [x] Tickets, `spec.md`, `workflow.json`, Vorlagen und Dateien der Einrichtung gehen über diesen Weg (Aufrufer im Ticket gelistet).

## Comments

- 2026-12-09, angelegt aus dem Plan Politur, Welle 1.
- 2026-12-09, umgesetzt (Kriterien noch nicht abgehakt, Status unverändert):
  - **Roter Test vorher:** `text-files.test.ts`, „legt Text/Bytes ganz oder gar nicht an“: teilt den Schreibvorgang in zwei Hälften und liest dazwischen am Ziel. Vor der Änderung: `2 failed` mit `expected false to be true` (der Leser sah die halbe Datei am Ziel); danach grün.
  - **Änderung:** `createExclusiveAt` (`src/main/adapters/node-files/write.ts`) schreibt in eine Temp-Datei (`wx`, `flush`), legt sie mit `link()` unter dem Zielnamen an (`createFrom`, wie `expect: 'absent'`) und räumt sie weg; `wx` am Ziel bleibt nur der Rückfall ohne harte Verweise (`NO_HARD_LINKS`). `createFrom` nimmt jetzt Text oder Bytes. Neuer Fall in `fixtures/files/conformance-cases.json` (läuft gegen den echten Adapter über `tests/files/conformance.ts`) und ein Test für den Rückfall ohne harte Verweise.
  - **Aufrufer von `createExclusive` (alle gehen damit über den atomaren Weg):** `src/main/workflow/write-ticket.ts` (Ticket und Bilder), `write-spec.ts` (`spec.md`), `write-feature.ts` (Spec eines neuen Features), `repo-config.ts` (`workflow.json`), `templates.ts` (Vorlagen), `src/main/setup/setup.ts` (Dateien der Einrichtung). Daneben `explorer/canvas-file.ts` über `writeText(…, 'absent')`, schon vorher atomar. Rohes `writeFile` außerhalb des Adapters gibt es nur für `operations.jsonl` der Diagnose (keine Datei der Umgebung).
  - **Geprüft:** `npm run typecheck`, `npm run lint`, `vitest run tests/unit/main/adapters/node-files` (129 Tests), `quality:change`, `format`.
- 2026-12-10, Abschluss Welle 1: `npm run check` grün (488 Testdateien, 5431 Tests), `npm run quality:change -- --base origin/feature/new-areas-codebase-quality-session-templates` ohne neuen Befund, `npm run test:e2e` grün (alle vier Stufen), CI auf PR 20 (Stand `82069c59`) grün unter Windows und macOS ([Prüfungen](https://github.com/MichaelKayos/Minimap/actions/runs/48430841464), [Electron E2E](https://github.com/MichaelKayos/Minimap/actions/runs/48430841478); unter macOS im zweiten Lauf, der erste scheiterte am Wackelfall aus terminal/31). Alle Kriterien abgehakt, in die Prüfspalte.
