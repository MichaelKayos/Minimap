# 35: Barrierefreiheit: Positionen im Dateibaum, Fokus im Session-Wähler, weniger Bewegung

**What to build:** Drei Lücken aus der Stichprobe des Reviews: Der Dateibaum zeigt nur einen Ausschnitt und nennt Screenreadern weder Anzahl noch Position; der Session-Wähler ist ein `div` mit `role="dialog"` ohne Fokusfalle; `MarkdownView.vue` hat als einzige animierte Datei keine Regel für reduzierte Bewegung.

**Type:** task

**Status:** ready-for-agent

Bezug: [Review](../../../docs/review/foundation-review.md), Abschnitt 7. Plan: [Fundament](../../technik/specs/fundament.md), Welle 4.

## Entwurf

- `FileExplorer.vue:366-392`: `aria-setsize` und `aria-posinset` je Zeile aus dem ganzen Baum, nicht aus dem Ausschnitt.
- `SessionPicker.vue:78`: natives `<dialog>` über die gemeinsame Basis, oder eine Fokusfalle mit Rückgabe des Fokus.
- `MarkdownView.vue`: `@media (prefers-reduced-motion: reduce)` wie die 14 anderen Dateien; ein Lint-Test in `tests/lint/` hält das für jede Datei mit `transition` oder `animation`.
- Der Ansager (`announcer.ts`) hat 5 Aufrufe gegen 37 `role="alert"` und 21 `role="status"`: nur prüfen und unter `## Comments` festhalten, ob eine Vereinheitlichung lohnt.

## Abnahmekriterien

- [ ] Komponententest: Eine Zeile des Dateibaums nennt Position und Anzahl.
- [ ] Komponententest: Tab verlässt den Session-Wähler nicht; Esc gibt den Fokus zurück.
- [ ] Der Lint-Test meldet eine animierte Datei ohne Regel für reduzierte Bewegung.
- [ ] `npm run check` grün.

## Comments

- 2026-12-08, angelegt aus dem Review `docs/review/foundation-review.md`, Abschnitt 7.
