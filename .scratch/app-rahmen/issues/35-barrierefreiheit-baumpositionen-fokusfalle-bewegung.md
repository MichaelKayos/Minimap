---
stage: verify
---

# 35: Barrierefreiheit: Positionen im Dateibaum, Fokus im Session-Wähler, weniger Bewegung

**What to build:** Drei Lücken aus der Stichprobe des Reviews: Der Dateibaum zeigt nur einen Ausschnitt und nennt Screenreadern weder Anzahl noch Position; der Session-Wähler ist ein `div` mit `role="dialog"` ohne Fokusfalle; `MarkdownView.vue` hat als einzige animierte Datei keine Regel für reduzierte Bewegung.

**Type:** task

**Status:** resolved

Bezug: [Review](../../../docs/review/foundation-review.md), Abschnitt 7. Plan: [Fundament](../../architecture/specs/fundament.md), Welle 4.

## Entwurf

- `FileExplorer.vue:366-392`: `aria-setsize` und `aria-posinset` je Zeile aus dem ganzen Baum, nicht aus dem Ausschnitt.
- `SessionPicker.vue:78`: natives `<dialog>` über die gemeinsame Basis, oder eine Fokusfalle mit Rückgabe des Fokus.
- `MarkdownView.vue`: `@media (prefers-reduced-motion: reduce)` wie die 14 anderen Dateien; ein Lint-Test in `tests/lint/` hält das für jede Datei mit `transition` oder `animation`.
- Der Ansager (`announcer.ts`) hat 5 Aufrufe gegen 37 `role="alert"` und 21 `role="status"`: nur prüfen und unter `## Comments` festhalten, ob eine Vereinheitlichung lohnt.

## Abnahmekriterien

- [x] Komponententest: Eine Zeile des Dateibaums nennt Position und Anzahl.
- [x] Komponententest: Tab verlässt den Session-Wähler nicht; Esc gibt den Fokus zurück.
- [x] Der Lint-Test meldet eine animierte Datei ohne Regel für reduzierte Bewegung.
- [x] `npm run check` grün.

## Comments

- 2026-12-08, angelegt aus dem Review `docs/review/foundation-review.md`, Abschnitt 7.
- 2026-12-09, umgesetzt. `VITEST_MAX_WORKERS=1 npm run check` grün (440 Testdateien, 4842 Tests; fallow berichtet nur), `npm run quality:change -- --base feature/fundament`: "No issues in 8 changed files" (die CSS-Hinweise sind geerbte Altlast, advisory). Alles nur unter Linux geprüft, nichts für Windows oder macOS, kein Screenreader, nicht die gestartete App.
- Dateibaum: reine Funktion `siblingPlaces` in `explorer-keys.ts` rechnet Stelle und Zahl der Geschwister je Ordner über alle `store.rows`; `FileExplorer.vue` setzt `aria-posinset` und `aria-setsize` je sichtbarer Zeile daraus. Hinweiszeilen (`note`) tragen keine Zahlen und zählen nicht mit. Test auch im gescrollten Ausschnitt.
- Abweichung vom Entwurf: Der Session-Wähler wurde kein natives `<dialog>`, sondern bekam eine Fokusfalle (Tab/Umschalt+Tab im vorhandenen Fenster-keydown, Fokus von draußen kommt hinein). Grund: Das Popup wird beim Ziehen unsichtbar, bleibt aber im Dokument; ein modales `<dialog>` und die gemeinsame Basis (user-interface/03) gibt es noch nicht. Esc gibt den Fokus schon vorher zurück (bestehender Test "gibt den Fokus an den zurück, der das Popup geöffnet hat"); die Falle ist neu. Wechselt user-interface/03 auf die gemeinsame Basis, entfällt `trapTab`.
- Bewegung: `MarkdownView.vue` hat die Regel für `.properties > summary::before`. Neuer Lint-Test `tests/lint/reduzierte-bewegung.test.ts` prüft jede `.vue`/`.css` unter `src/renderer/src` mit `transition`/`animation` als Eigenschaft (Kommentare ausgenommen) auf `@media (prefers-reduced-motion: reduce)`; ein Fall mit Sonden zeigt, dass er eine Datei ohne Regel meldet. Er prüft nur das Vorhandensein einer Regel in der Datei, nicht, ob sie jede Bewegung abdeckt.
- Ansager (`announcer.ts`): nur geprüft, nicht angefasst, ein Zählstand ohne eigene Messung hier; die Zahlen aus dem Entwurf (5 Aufrufe, 37 `role="alert"`, 21 `role="status"`) wurden nicht neu gezählt. Eine Vereinheitlichung lohnt wohl erst nach user-interface/04 (`stores/notices.ts`), das die Meldungen bündelt; hier nicht entschieden.
- 2026-12-09, Review: hält. Die vier genannten Testdateien laufen grün (58 Tests). `siblingPlaces` zählt je Ordner über alle `store.rows`, Hinweiszeilen zählen nicht mit; `FileExplorer.vue` greift mit `first + offset` auf den ganzen Baum zu, der Test prüft das im gescrollten Ausschnitt. Tab/Umschalt+Tab bleiben im Session-Wähler, Esc gibt den Fokus zurück (bestehender Test). Die Fokusfalle statt `<dialog>` ist zulässig: Kein Kriterium verlangt `<dialog>`, der Entwurf erlaubt die Falle ausdrücklich, und der Review (Abschnitt 7.8) bemängelt nur die fehlende Fokusfalle. Mutation: Ohne die Regel in `MarkdownView.vue` meldet der Lint-Test die Datei, danach zurückgesetzt. Der Ansager steht nur im Entwurf, nicht in den Kriterien. Keine neuen eslint-disable, fallow-ignore oder Suppressions, kein Test geschwächt. `npm run check` übernimmt der Koordinator am Wellenende.
