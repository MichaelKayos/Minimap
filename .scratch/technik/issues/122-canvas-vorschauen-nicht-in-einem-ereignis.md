# 122: Vorschauen der Canvas nicht mehr in einem Ereignis

**What to build:** `canvas.files` sammelt bis zu 50 Vorschauen von je bis zu 20 MiB in ein Ereignis: im schlimmsten Fall rund 1 GiB, im Hauptprozess gehalten und beim Senden kopiert. Bis Bilder über ein eigenes Schema kommen (`87`), begrenzt dieses Ticket die Größe.

**Type:** task

**Status:** ready-for-agent

Bezug: [Review](../../../docs/review/foundation-review.md), Abschnitt 4.8. Plan: [Fundament](../specs/fundament.md), Welle 2.

## Entwurf

- `src/main/explorer/canvas-watch.ts:113-121`, `src/shared/contract/canvas.ts:17`, `src/shared/explorer.ts:30`.
- Ein Ereignis je Datei, oder eine Byte-Grenze je Ereignis (Vorschlag 8 MiB) mit mehreren Ereignissen. Die Oberfläche setzt den Stand je Datei.
- `preview.update` sendet bei jeder Änderung bis zu 20 MiB neu (`explorer/preview.ts:63-64`): unverändert, gehört zu `87`.

## Abnahmekriterien

- [ ] Test: 50 Dateien an der Größengrenze ergeben kein Ereignis über der Byte-Grenze.
- [ ] Die Canvas zeigt weiter alle Vorschauen (Komponententest und E2E-Stufe `fake`).
- [ ] `npm run check` grün.

## Comments

- 2026-12-08, angelegt aus dem Review `docs/review/foundation-review.md`, Abschnitt 4.8.
