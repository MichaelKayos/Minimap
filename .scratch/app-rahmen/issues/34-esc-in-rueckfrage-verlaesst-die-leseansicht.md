---
sessions: ["cd137635-2712-4fff-8e8b-c836a04a4662"]
stage: verify
---

# 34: Esc in einer Rückfrage verlässt vermutlich auch die Leseansicht

**What to build:** Liegt über der Leseansicht eine Rückfrage (Beenden, Stoppen, Nachfrage, Fehlersuche) und der Nutzer drückt Esc, schließt sich vermutlich nicht nur der Dialog, sondern auch die Leseansicht. Aus dem Code gelesen, nicht nachgestellt.

**Type:** bug

**Status:** resolved

Bezug: [Review](../../../docs/review/foundation-review.md), Abschnitt 3.6. Plan: [Fundament](../../architecture/specs/fundament.md), Welle 0.

## Was passiert

Liegt über der Leseansicht eine Rückfrage (Beenden, Stoppen, Nachfrage, Fehlersuche) und der Nutzer drückt Esc, schließt sich vermutlich nicht nur der Dialog, sondern auch die Leseansicht. Aus dem Code gelesen, nicht nachgestellt.

## Was passieren sollte

Esc schließt nur den obersten Dialog.

## Schritte zum Nachstellen

1. Eine Session in der Leseansicht öffnen.
2. Die App beenden wollen, sodass die Rückfrage erscheint.
3. Esc drücken.

## Entwurf

- Der Esc-Schutz in `src/renderer/src/components/ReadingView.vue:179-181` nennt vier Schalter und lässt `dialog:modal` aus; `FilePreview.vue:182` prüft es. Die Dialoge für Beenden, Stoppen, Nachfrage und Fehlersuche halten das Tastenereignis nicht an.
- Zuerst nachstellen. Lässt es sich nicht nachstellen: unter `## Comments` festhalten, warum, und den Status auf `needs-info` setzen.
- Kleine Behebung hier: dieselbe Prüfung wie in `FilePreview.vue`. Die gemeinsame Lösung (Overlay-Stapel) ist ein eigenes Ticket.

## Abnahmekriterien

- [x] Ein Komponententest stellt den Fehler nach und läuft nach der Behebung durch.
- [x] Mit den Schritten zum Nachstellen tritt der Fehler nicht mehr auf. (Geprüft mit dem E2E-Fall in der gestarteten App, siehe Comments.)
- [x] `npm run check` grün.

## Comments

- 2026-12-08, angelegt aus dem Review `docs/review/foundation-review.md`, Abschnitt 3.6.
- 2026-12-08, Umsetzung (Linux): Test in `ReadingView.test.ts` stellt eine modale Rückfrage nach (`dialog:modal` per Spy auf `document.querySelector`, da kein Store-Schalter gesetzt ist); er schlug vor der Behebung fehl (`back` wurde emittiert) und läuft jetzt durch. Behebung: `ReadingView.vue` prüft wie `FilePreview.vue` zusätzlich `document.querySelector('dialog:modal')`. `npm run check` grün. Das Nachstellen mit der gestarteten App (Beenden-Rückfrage über der Leseansicht, Esc) ist nicht geprüft, daher bleibt das zweite Kriterium offen und die Stufe unverändert.
- 2026-12-08, Review: Behebung entspricht dem Entwurf (dieselbe `dialog:modal`-Prüfung wie in `FilePreview.vue`; Beenden, Stoppen, Nachfrage und Fehlersuche öffnen per `showModal`). Der neue Test in `ReadingView.test.ts` schlägt mit dem alten `ReadingView.vue` fehl und läuft mit der Behebung durch (18/18). `npm run check` grün. Keine Änderungen außerhalb des Tickets, keine abgeschwächten Tests oder neuen Unterdrückungen. Offen bleibt das zweite Kriterium: Nachstellen mit der gestarteten App (Session in der Leseansicht, Beenden-Rückfrage, Esc) – braucht die gestartete App.
- 2026-12-09, Nachstellen in der gestarteten App (Windows): neuer E2E-Fall „schließt mit Esc nur die Rückfrage zum Beenden, die Leseansicht bleibt (app-rahmen/34)“ in `tests/e2e/minimap.e2e.mjs`, nach den Schritten zum Nachstellen: die arbeitende Session läuft im Hintergrund statt im Terminal (Eintrag in `agents.json` ersetzt; der Fall wartet, bis der Hauptprozess sie so sieht, sonst zählt sie für die Rückfrage nicht), die beendete Session „Startseite entwerfen“ ist in der Leseansicht offen, `app.quit()` zeigt die Rückfrage `dialog.quit-question`, Esc. Ohne die `dialog:modal`-Prüfung in `ReadingView.vue` (zum Gegenprobe-Lauf vorübergehend entfernt) schlägt er fehl: Die Rückfrage schließt, die Leseansicht mit ihr (`h1` „Startseite entwerfen“ nicht mehr da). Mit der Behebung läuft er durch, allein (`MINIMAP_E2E_GREP="app-rahmen/34" npm run test:e2e`) und in der ganzen Suite (`npm run test:e2e`, Stufe fake: 107 bestanden, 1 fehlgeschlagen). Der eine Fehlschlag, „bewegt mit „weniger Bewegung“ nichts …“ (Feinschliff 21, blinkender xterm-Cursor), scheitert auch allein und hängt nicht an dieser Änderung.
  - **Ursache:** Die Rückfragen öffnen sich per `showModal()` und halten das Esc-Tastenereignis nicht an; es erreicht den `keydown`-Handler am `window` der Leseansicht, solange der Dialog noch offen ist. Der Esc-Schutz der Leseansicht kannte nur die Store-Schalter (`dialogOpen`, `pickerOpen`, `searchOpen`, `renameId`), nicht modale `<dialog>`-Elemente. Behoben in 12219350 mit derselben Prüfung wie in `FilePreview.vue`.
  - `npm run quality:change -- --base 24ddfae5`: keine Befunde.
  - `npm run check`: grün im vierten Lauf (456 Testdateien, 5043 Tests bestanden). Die drei Läufe davor scheiterten unter Last an Zeitüberschreitungen in jeweils anderen, nicht berührten Tests (`tests/lint/grenzen.test.ts`, `tests/lint/luecken-der-regeln.test.ts`, `tests/lint/oberflaeche-links.test.ts`: 30 s; `tests/unit/main/setup/setup.test.ts`: 5 s; `tests/unit/renderer/src/canvas/flow.test.ts`: Leistungsgrenze 50 ms); einzeln liefen sie durch.
- 2026-12-09, Review (zweites, 77803949): Der E2E-Fall in `tests/e2e/minimap.e2e.mjs` folgt den Schritten zum Nachstellen (beendete Session in der Leseansicht, arbeitende Session im Hintergrund, `app.quit()` zeigt `dialog.quit-question`, Esc) und prüft, dass die Rückfrage schließt, das Fenster bleibt und die Leseansicht (`h1` und Verlauf) weiter offen ist. Im `npm run check:full` des Koordinators auf 8836deab (enthält 77803949, Exit 0) lief er durch (E2E fake: 102 bestanden, 6 übersprungen; real, sprache, englisch grün). `ReadingView.test.ts` 18/18, die `dialog:modal`-Prüfung steht weiter in `ReadingView.vue`. Keine Änderungen außerhalb des Tickets, keine abgeschwächten Tests oder neuen Unterdrückungen. Alle Kriterien halten.
