---
stage: verify
---

# 97: Test der Übergabe besteht nicht immer

**What to build:** Der Test „trennt eine Absatzfrage vom zitierten Markdown und zeigt den Pfad und die Zeilen“ in `tests/unit/renderer/src/components/preview/ReviewHandoff.test.ts` besteht immer oder scheitert aus einem echten Grund.

**Type:** bug

**Status:** needs-triage

Plan: [Teststufen](../specs/teststufen.md)

**Anforderungen:** A6, A9

Lauf 51349514846 auf `main` (`4cab527bf`), Job „Unit-Tests (Linux, 1/3)“: `expected 'Warum?' to contain '~~~~\nPlan.md\nZeilen 1–2'`. Derselbe Dateistand war im Pull Request grün.

## Abnahmekriterien

- [x] Die Ursache steht im Ticket: Test oder Oberfläche
  - Prüfung: review · benannte Stelle im Code · manual
- [x] Der Test besteht 50-mal hintereinander, auch unter Last
  - Prüfung: standard · 50 von 50 · manual
- [x] Liegt der Fehler in der Oberfläche, geht die Absatzfrage nie ohne Zitat hinaus
  - Prüfung: standard · Test zeigt den Fall vorher rot · manual

## Comments

- 2026-12-23, Ursache: der Test, nicht die Oberfläche. `ReviewQuestion.vue` baut den Kontext erst, wenn die Prüfsumme des Dokuments steht (`crypto.subtle.digest` in `review-anchor.ts`). Sie rechnet außerhalb der Microtasks; `flushPromises` wartet darauf nicht. Unter Last las der Test die Vorschau zu früh.
- 2026-12-23, nachgestellt: Mit einer um 50 ms verzögerten Prüfsumme scheiterte der alte Test mit der Meldung aus der CI, der neue besteht (alle 14 Tests der Datei).
- 2026-12-23, behoben: Der Test wartet auf die Übergabe (`ReviewHandoff`). Sie erscheint in der Oberfläche erst mit dem Kontext; eine Frage ohne Zitat lässt sich darum nicht übergeben. Danach 200 von 200 Durchgängen grün (viermal 50 nebeneinander).
