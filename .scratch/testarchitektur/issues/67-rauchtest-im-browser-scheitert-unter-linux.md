# 67: Rauchtest im Browser scheitert unter Linux dauerhaft

**What to build:** Im Flake-Lauf unter Linux scheitern drei Fälle des Rauchtests im Browser in fünf von fünf Durchgängen.

**Type:** bug

**Status:** ready-for-agent

## Was passiert

Im Flake-Lauf unter Linux scheitern drei Fälle des Rauchtests im Browser in fünf von fünf Durchgängen.

Flake-Lauf 50009872152 vom 17. Dezember 2026 (Linux, Gruppe `web`):

- `markdown-split.web.mjs` „Teilung bleibt bei 200 Prozent Zoom und mit Tastatur bedienbar“, Chromium und WebKit, 5/5, `Error: .split-tools`
- `markdown-table.web.mjs` „Tabellenkopf und Tastaturfokus bleiben in einem schmalen Feld erreichbar“, WebKit, 5/5, `expect(locator).toBeFocused() failed`
- `markdown-overhaul.web.mjs` „Simulierte Übergabe …“, WebKit, 1/5

## Was passieren sollte

Der Flake-Lauf ist grün, oder er fährt den Rauchtest nur auf dem System, für das er gilt (testing/66: macOS).

## Abnahmekriterien

- [x] Geklärt, ob es ein Fehler der Oberfläche unter Linux ist oder der Rauchtest dort nicht gilt; das Ergebnis steht unter `## Comments`.
  - Prüfung: review · Vergleich mit einem macOS-Lauf derselben Fälle · manual
- [x] Ein Fehler der Oberfläche ist mit einem Test nachgestellt, der vor dem Fix scheitert und danach besteht.
  - Prüfung: standard · Test rot vor, grün nach dem Fix · manual
- [ ] Der nächste Flake-Lauf unter Linux meldet keinen dieser Fälle.
  - Prüfung: standard · Flake-Liste ohne die Fälle · manual

## Comments

- 2026-12-18: aus dem [Review der Testsuite](../../../docs/review/testsuite-review-2026-12-18.md). dateien/47 und dateien/67 nennen die Fälle am 13. Dezember als bestanden.

- 2026-12-18, Klärung (Welle 1, PR #108): Zwei Ursachen. (1) Oberfläche: Nach einer Überarbeitung verschwand „Zu Zeile“, weil die Stellen der Rückmeldungen auch bei unverändertem Text neu gesetzt wurden; behoben in `use-document-reviews.ts`, Test in `DocumentComparison.feedback.test.ts`. (2) Kein Fehler der App: Unter Linux ist die Schrift breiter (Verdana-ähnlich), `.split-tools` misst 68 statt 40 px, und WebKit verliert nach Esc in der großen Tabellenansicht den Fokus; die Maße des Rauchtests gelten für macOS und Windows. Darum fährt der Flake-Lauf unter Linux nur noch `fake` (`flakes.yml`, Matrix `groups`; Test `flakes-workflow.test.ts`). Die offene Fokus-Ursache unter WebKit/Linux ist testarchitektur/78.
  - Offen: Kriterium 3 zeigt erst der nächste Flake-Lauf.
- 2026-12-18, abgehakt: Kriterien 1, 2 von 3. CI grün: Lauf 50280265155 auf 28b79e4b6 (Linux-Prüfungen und Linux-E2E im Entwurf). Die übrigen bleiben offen (siehe oben).
