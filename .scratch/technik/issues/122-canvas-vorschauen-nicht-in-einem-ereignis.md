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

- [x] Test: 50 Dateien an der Größengrenze ergeben kein Ereignis über der Byte-Grenze.
- [ ] Die Canvas zeigt weiter alle Vorschauen (Komponententest und E2E-Stufe `fake`).
- [x] `npm run check` grün.

## Comments

- 2026-12-08, angelegt aus dem Review `docs/review/foundation-review.md`, Abschnitt 4.8.
- 2026-12-09, umgesetzt: `watchCanvasFiles` meldet je Datei ein Ereignis (`show({ [file]: … })` gleich nach dem Lesen) statt einer Sammlung. Damit hält der Hauptprozess und eine Nachricht höchstens eine Vorschau (bis `PREVIEW_IMAGE_BYTES`, 20 MiB) statt bis zu 1 GiB. Abweichung vom Entwurf: keine Byte-Grenze je Ereignis mit mehreren Dateien (8 MiB), sondern strikt eine Datei je Ereignis; eine einzelne Vorschau kann also über 8 MiB liegen, die Grenze ist die Größe einer Vorschau. Vertrag und Oberfläche bleiben: `canvas.files` trägt weiter `Record<string, CanvasFilePreview>` (jetzt mit einem Eintrag), `CanvasView.vue` führt die Einträge schon je Ereignis zusammen (`{ ...files.value, ...update.files }`), also keine Änderung dort. Neuer Test: 50 Bilder von `PREVIEW_IMAGE_BYTES` ergeben 50 Ereignisse mit je einer Vorschau.
- `npm run check` (`VITEST_MAX_WORKERS=1`, Linux) grün; `npm run quality:change -- --base feature/fundament`: "No issues in 3 changed files".
- Zweites Kriterium bleibt offen: Der bestehende Komponententest (`CanvasView.test.ts`) lief im grünen `check` und deckt das Zusammenführen mehrerer Ereignisse nur mit einem Ereignis ab; E2E-Stufe `fake` nicht gelaufen (die Koordination führt E2E je Welle aus).
- `preview.update` sendet weiter bis zu 20 MiB je Änderung: unverändert, gehört zu `87`.
