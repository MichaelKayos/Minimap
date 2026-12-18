---
stage: verify
---
# 63: Vorschauen der Canvas nicht mehr in einem Ereignis

**Früher:** `technik/122`

**What to build:** `canvas.files` sammelt bis zu 50 Vorschauen von je bis zu 20 MiB in ein Ereignis: im schlimmsten Fall rund 1 GiB, im Hauptprozess gehalten und beim Senden kopiert. Bis Bilder über ein eigenes Schema kommen (`48`), begrenzt dieses Ticket die Größe.

**Type:** task

**Status:** resolved

Bezug: [Review](../../../docs/review/foundation-review.md), Abschnitt 4.8. Plan: [Fundament](../specs/fundament.md), Welle 2.

## Entwurf

- `src/main/explorer/canvas-watch.ts:113-121`, `src/shared/contract/canvas.ts:17`, `src/shared/explorer.ts:30`.
- Ein Ereignis je Datei, oder eine Byte-Grenze je Ereignis (Vorschlag 8 MiB) mit mehreren Ereignissen. Die Oberfläche setzt den Stand je Datei.
- `preview.update` sendet bei jeder Änderung bis zu 20 MiB neu (`explorer/preview.ts:63-64`): unverändert, gehört zu `48`.

## Abnahmekriterien

- [x] Test: 50 Dateien an der Größengrenze ergeben kein Ereignis über der Byte-Grenze.
- [x] Die Canvas zeigt weiter alle Vorschauen (Komponententest und E2E-Stufe `fake`).
- [x] `npm run check` grün.

## Comments

- 2026-12-08, angelegt aus dem Review `docs/review/foundation-review.md`, Abschnitt 4.8.
- 2026-12-09, umgesetzt: `watchCanvasFiles` meldet je Datei ein Ereignis (`show({ [file]: … })` gleich nach dem Lesen) statt einer Sammlung. Damit hält der Hauptprozess und eine Nachricht höchstens eine Vorschau (bis `PREVIEW_IMAGE_BYTES`, 20 MiB) statt bis zu 1 GiB. Abweichung vom Entwurf: keine Byte-Grenze je Ereignis mit mehreren Dateien (8 MiB), sondern strikt eine Datei je Ereignis; eine einzelne Vorschau kann also über 8 MiB liegen, die Grenze ist die Größe einer Vorschau. Vertrag und Oberfläche bleiben: `canvas.files` trägt weiter `Record<string, CanvasFilePreview>` (jetzt mit einem Eintrag), `CanvasView.vue` führt die Einträge schon je Ereignis zusammen (`{ ...files.value, ...update.files }`), also keine Änderung dort. Neuer Test: 50 Bilder von `PREVIEW_IMAGE_BYTES` ergeben 50 Ereignisse mit je einer Vorschau.
- `npm run check` (`VITEST_MAX_WORKERS=1`, Linux) grün; `npm run quality:change -- --base feature/fundament`: "No issues in 3 changed files".
- Zweites Kriterium bleibt offen: Der bestehende Komponententest (`CanvasView.test.ts`) lief im grünen `check` und deckt das Zusammenführen mehrerer Ereignisse nur mit einem Ereignis ab; E2E-Stufe `fake` nicht gelaufen (die Koordination führt E2E je Welle aus).
- `preview.update` sendet weiter bis zu 20 MiB je Änderung: unverändert, gehört zu `48`.
- 2026-12-09, Review: Die Umsetzung im Hauptprozess hält. `watchCanvasFiles` ruft `show` je Datei gleich nach dem Lesen auf, es entsteht keine Sammlung aller Vorschauen mehr; eine Nachricht trägt höchstens eine Vorschau (bis `PREVIEW_IMAGE_BYTES`, 20 MiB). Der Entwurf lässt "ein Ereignis je Datei" ausdrücklich zu, die Grenze von 20 MiB je Ereignis ist damit annehmbar. `CanvasView.vue` führt je Ereignis zusammen (`{ ...files.value, ...update.files }`), ohne Verlust bei mehreren Ereignissen. `canvas-watch.test.ts` und `CanvasView.test.ts` grün (40 Tests). Gegenprobe: Mit der alten Sammlung in einem Ereignis schlagen drei Tests fehl, darunter der neue Test mit 50 Bildern; danach zurückgesetzt. Keine Änderung außerhalb des Tickets, keine gelockerten Regeln oder neuen Unterdrückungen. Erstes und drittes Kriterium halten (`npm run check` am Wellenende `5b1443a` grün).
  Offen ist das zweite Kriterium, und es braucht weder Windows noch macOS: (1) Komponententest fehlt. `CanvasView.test.ts` sendet `canvas.files` nur einmal mit einer Datei und prüft nicht, dass mehrere Ereignisse nacheinander alle Vorschauen zeigen. Nötig ist ein Test mit mindestens zwei Dateiknoten und zwei Ereignissen mit je einer Datei, der danach beide Vorschauen in der Canvas findet (und dass ein späteres Ereignis die frühere Vorschau nicht verdrängt). (2) E2E-Stufe `fake`: Sie lief am Wellenende grün, deckt aber keine Vorschau ab. `plan.canvas` in `tests/e2e/fixtures.mjs` hat nur Textknoten, und kein Fall öffnet eine Canvas mit Dateiknoten. Nötig ist ein Fall (oder eine erweiterte Fixture) mit mehreren Dateiknoten, der alle Vorschauen sichtbar prüft.
- 2026-12-09, Nacharbeit nach dem Review: (1) Komponententest in `CanvasView.test.ts` ("Vorschauen der Dateiknoten"): zwei Dateiknoten, zwei Ereignisse `canvas.files` mit je einer Datei; nach dem zweiten stehen beide Einträge im Stand, die frühere ist nicht verdrängt, ein drittes Ereignis ersetzt nur den Eintrag seiner Datei. (2) E2E-Fall "Canvas: mehrere Dateiknoten zeigen alle ihre Vorschau (63)" in `tests/e2e/minimap.e2e.mjs`: eine Canvas mit drei Markdown-Dateiknoten, jeder zeigt seinen Inhalt; Fixtures unverändert (Datei und Canvas legt der Fall selbst an und räumt sie weg). Lauf: `MINIMAP_E2E_GREP='mehrere Dateiknoten zeigen alle' npm run test:e2e -- --stage=fake` auf Linux, 1 Fall bestanden. `VITEST_MAX_WORKERS=1 npm run check` grün und `npm run quality:change -- --base feature/fundament` ohne Befund (Linux). Windows und macOS nicht geprüft; die übrigen E2E-Fälle liefen nicht (die Koordination führt sie je Welle aus).
- 2026-12-09, Review: Die Nacharbeit (`66812b6`) schließt das zweite Kriterium. (1) Komponententest "Vorschauen der Dateiknoten" in `CanvasView.test.ts`: zwei Dateiknoten, zwei Ereignisse `canvas.files` mit je einer Datei, danach stehen beide Einträge im Stand, ein drittes Ereignis ersetzt nur den Eintrag seiner Datei. Er prüft `files` am Komponentenzustand statt gezeichneter Knoten, weil `@xyflow/vue` im Test nachgebildet ist; das ist annehmbar, denn aus genau diesem Stand liest der Canvas-Kontext (`file`, `resolved`) die Vorschau, und das Zeichnen deckt der E2E-Fall ab. Gegenprobe: Mit `files.value = update.files` (ersetzen statt zusammenführen) schlägt der Test fehl; danach zurückgesetzt, Datei grün (32 Tests). (2) E2E-Fall "Canvas: mehrere Dateiknoten zeigen alle ihre Vorschau (63)": drei Markdown-Dateiknoten, je Knoten wird der eigene Inhalt in `.file-body` mit exaktem Text geprüft (`toHaveText`, "Inhalt der Vorschau 1" bis 3), Datei und Canvas legt der Fall selbst an und räumt sie im `finally` weg; Fixtures unverändert. Einzellauf `MINIMAP_E2E_GREP='mehrere Dateiknoten zeigen alle' npm run test:e2e -- --stage=fake` auf Linux: 1 Fall bestanden. Keine neuen Unterdrückungen, keine gelockerten Tests, nichts außerhalb des Tickets. `npm run check` nicht erneut gelaufen (Umsetzung grün nach Rebase, die Koordination prüft am Wellenende). Alle Kriterien halten.
