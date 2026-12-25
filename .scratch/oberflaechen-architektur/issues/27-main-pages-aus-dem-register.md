# 27: `MainPages.vue` liest nur noch das Register

**What to build:** Jede Seite des Hauptbereichs ist eine Ansicht ihrer Erweiterung; `MainPages.vue` importiert keine Seite mehr.

**Type:** task

**Blocked by:** 04, 22, 24, 26, 34, 39

**Status:** ready-for-agent

Plan: [App-Rahmen als reine Hülle](../specs/app-rahmen-als-huelle.md) · Stufe 1, nach „weiter“ (Ticket 39) · Entscheidungen 1, 22, 51, 58, 95, 96, 104, 126, 129, 131

**Anforderungen:** A3, A4, A6, A21

Heute 10 Importe von Seiten aus 8 Bereichen. Kosten (`scope`) und Arbeitsstand (`id`) sind Seiten mit Angaben; dafür hat der Behälter `pages` keine Form, das Schema der Ansicht trägt sie.

**Geteilte Dateien:** `components/frame/MainPages.vue`, `frame/pages.ts`, `src/shared/contract/stored-tabs.ts`, `frame/tab-memory.ts`.

## Abnahmekriterien

- [ ] Jede der Seiten, die `MainPages.vue` heute direkt importiert, meldet ihre Erweiterung als Ansicht an; die Dateien der Seiten bleiben in ihrem Ordner.
  - Prüfung: standard · Importe von `MainPages.vue` in Bereiche: 0 · manual
- [ ] Seiten mit Angaben (Kosten mit Umfang, Arbeitsstand mit Kennung) öffnen mit ihren Angaben, auch aus „Gehe zu“, dem Verlauf und einem gemerkten Tab.
  - Prüfung: standard · Bestehende Tests der Navigation bleiben grün; ein neuer Test je Seite mit Angaben · test
- [ ] Die App schreibt weiter die heutigen Namen der Seiten; ein gemerkter Tab von vor der Änderung öffnet dieselbe Seite.
  - Prüfung: critical · Unit-Test liest einen gespeicherten Stand von vor der Änderung · test
- [ ] Nennt ein Manifest Seite, Ribbon-Bereich und Dateiansicht gleich, startet die Erweiterung: Die Seite behält ihren Namen, die beiden anderen bekommen intern einen festen Zusatz. Ein gemerkter Tab der Seite bleibt gültig (Entscheidung 131).
  - Prüfung: critical · Unit-Test mit einem solchen Manifest und einem gespeicherten Tab von vor der Änderung · test
- [ ] Fehlt die Erweiterung einer Seite, steht dort „nicht verfügbar“ (Ticket 24); der gemerkte Tab bleibt mit allen Angaben der Seite erhalten und zeigt nach dem Einschalten wieder die Seite.
  - Prüfung: critical · Unit-Test: Lesen und Schreiben eines Tabs mit unbekannter Seite und fremden Angaben verliert nichts · test
- [ ] Seiten aus dem Manifest einer Nutzer-Erweiterung stehen über denselben Weg im Register wie die des Kerns.
  - Prüfung: standard · Bestehende Tests der Nutzer-Seiten grün · test
- [ ] Gegenüber `main` ist keine `expect(`-Zeile und keine Eingabe eines Falls in bestehenden Tests entfernt oder geändert, in Unit-Tests und E2E; erlaubt sind Importpfade und Mocks der Listen, dazu die Ausnahmen unten (Entscheidung 95).
  - Prüfung: standard · `git diff main -- tests` zeigt keine entfernte oder geänderte `expect(`-Zeile außer den genannten · manual

Ausnahmen von der Testregel:

- `tests/unit/renderer/src/frame/tab-memory.node.test.ts`, Zeilen 225 bis 230 und 274: Sie prüfen, dass ein Tab mit unbekannter Seite wegfällt; A10 verlangt, dass er bleibt. Fehlende Dateien und Sessions in denselben Fällen fallen weiter weg. Zeilen nach dem Stand `76be9f239`, beim Bau neu abgleichen.

## Comments

- 2026-12-24, geschnitten mit `slice-tickets` aus dem Plan „App-Rahmen als reine Hülle“.
- 2026-12-25, nachgezogen mit den Entscheidungen 95 bis 110 (dritte Prüfung, Ticket 15).
- 2026-12-25, nachgezogen mit den Entscheidungen 112 bis 118 (Nachprüfung, Ticket 15).
- 2026-12-25, Abgleich mit `main` ([Bericht](../../../docs/review/abgleich-main-inhalte-app-rahmen-2026-12-25.md)), vor dem Bau zu klären: Ist ein Release oder Epic gelöscht, springt seine offene Seite heute still zur Liste (`stores/workflow-navigation.ts`), Zurück und Vor überspringen den Eintrag (`frame/pages.ts`). `resolve` gibt nur eine Antwort. Bis zu einer anderen Entscheidung gilt das heutige Verhalten, A6. Das Feature Backlog (`epic`, `releases`, `release`) ist auch eine Seite mit Angaben; ein `release` steht nie ohne `releases`. In `tab-memory.node.test.ts` wird mit #284 aus Zeile 274 die 283.
- 2026-12-25, zum Kriterium aus Entscheidung 126: Die Zeile kam nie auf die Liste, der Import ist schon beim Merge gelöst (Kommentar in Ticket 17). Die Zahl wurde nie gehoben und kann darum hier nicht sinken. Stimmt der Nutzer diesem Weg zu, ist das Kriterium gegenstandslos; bis dahin steht es unverändert (Frage aus RAHMEN336-2). Mit `resolve` entfällt dann auch `view.answerReleases`.
- 2026-12-25, Entscheidung 129: Das Kriterium zur Ausnahme aus Entscheidung 126 entfällt, die Ausnahme wurde nie eingetragen. Alter Wortlaut: „Die Zeile `src/renderer/src/composables/use-page-exists.ts` → `src/renderer/src/stores/releases.ts` steht nicht mehr auf der Ausgangsliste, die Zahl der Liste ist mitgesunken (Entscheidung 126).“ mit der Prüfung „standard · Diff der Ausgangsliste, `rahmen-liste.test.ts` grün · test“.
- 2026-12-25, Entscheidung 131: Kriterium zu gleichen Namen in einem Manifest ergänzt.
