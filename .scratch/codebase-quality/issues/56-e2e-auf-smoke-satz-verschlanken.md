# 56: E2E-Suite auf den Smoke-Satz verschlanken

**What to build:** Die Playwright-Suite prüft je Nutzerreise einen Fall im echten Fenster (Smoke-Satz im Bericht) plus wenige Layout-, Plattform- und Lastfälle; alles andere prüfen Unit- und Komponententests.

**Type:** task

**Blocked by:** 41, 42, 43, 44, 45, 47, 48, 49, 50, 51, 52, 53, 54, 55

**Status:** needs-triage

## Abnahmekriterien

- [ ] Der Smoke-Satz aus `../research/tests/e2e-zu-unit-2026-12-08.md` („Was E2E bleibt“) ist mit dem Nutzer abgestimmt; Abweichungen stehen unter `## Comments`.
- [ ] Gekürzt und zusammengelegt wie dort beschrieben, unter anderem: Terminalgröße (2279, 2309, 2616), viele Sessions (2475, 2761, 2798), Bearbeiten (4205, 4235, 4398, 4584), Split (5543, 5581, 5519), Beenden (2948, 3372, 3080, 3104), Neue Session starten (2225, 3128, 3178, 3210), Windows-Zwischenablage und Maus (5163, 5188, 5229), Ordner öffnen (6948, 6974), `real:41` mit `real:47`.
- [ ] Entfernt, was die Bereichstickets nicht schon entfernt haben, darunter die reine Messung 2368 und die Duplikate mit Rest 4584, 4971 und 6720 (auf den Weg über die Kopfzeile gekürzt).
- [ ] Jeder Dateiwächter und jede Fenstergrenze wird von mindestens einem verbleibenden Fall einmal echt durchlaufen (Liste unter `## Comments`).
- [ ] `npm run screenshots` erzeugt weiter alle sechs README-Bilder (`copyScreenshots` in `tests/e2e/run.mjs`).
- [ ] `docs/electron-testing.md` beschreibt die neue Aufteilung: was E2E prüft, was Vitest und Komponententests, und die Regel für neue Fälle (E2E nur für Fenster, OS, echte PTY, Layout und das Zusammenspiel über Prozesse).
- [ ] Die wackeligen Fälle sind nachgezogen: `sessions/39` und `sessions/41` sagen, was aus ihren Fällen wurde und ob die Frage im Split-Smoke weiter geprüft wird; `dateien/22` ist nach einem grünen macOS-Lauf geschlossen (Fix `c3f579c`); `workflow-board/45` nennt den gekürzten Fall.
- [ ] Laufzeit gemessen und hier notiert: Stufe `fake` vorher (Bericht: etwa 15,6 min ohne Last, 1451 s Fallzeit unter Last) und nachher, ebenso `npm test`. Erwartet: etwa 46 Fälle, 4,7 bis 5,4 min ohne Last (weniger, wenn Ticket 57 den festen Aufwand je Fall senkt).
- [ ] `npm run test:e2e` grün unter Windows; CI unter Windows und macOS grün.

## Comments

Aus `../research/tests/e2e-zu-unit-2026-12-08.md`. Die Bereichstickets entfernen ihre Fälle selbst; dieses Ticket kürzt, legt zusammen und prüft das Ganze. Ob der Lasttest 2656 in eine eigene, seltener laufende Stufe zieht, entscheidet der Nutzer. Ticket 46 steht nicht unter „Blocked by“, weil es keinen E2E-Fall allein entfernt.
