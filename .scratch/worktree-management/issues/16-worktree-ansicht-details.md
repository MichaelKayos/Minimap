---
stage: verify
---

# 16: Worktree-Ansicht zeigt, was im Worktree passiert ist

**What to build:** Die Ansicht eines Worktrees zeigt seine Commits seit der Abzweigung, die dort geänderten Dateien, die offenen Änderungen und im Kopf Commit, Zeit, Abstand zur Basis und Ordner.

**Type:** task

**Blocked by:** 09

**Status:** ready-for-agent

Plan: [spec.md](../spec.md), Abschnitt „Anzeige und Verwaltung“, Entscheidung Q35. Befehle: [ADR 0016](../../../docs/adr/0016-git-nur-fuer-worktrees.md), „Umsetzung“.

## Abnahmekriterien

- [x] Im Kopf unter Zustand · Besitzer · Branch ← Basis eine zweite Zeile: kurzer Commit, wann der neueste Commit des Branches war (relativ, genaue Zeit im Tooltip wie anderswo), „n Commits zurück“ zur Basis, „gesperrt“ nur bei einer fremden Sperre, der Ordner mit „Pfad kopieren“.
- [x] Unter dem Raster, vor „n beendet“: „Commits“ seit der Abzweigung (Commit, Betreff, Autor, Zeit), „Geänderte Dateien“ seit der Abzweigung (`<basis>...<branch>`, Art als Wort, Zeilen dazu und weg, `alt → neu`) und „Offene Änderungen“ (aus `git status --porcelain=v2`: Art und Vormerkung), je mit Zahl in der Überschrift.
- [x] Lange Listen zeigen zuerst 10 Commits und 20 Dateien und „und n weitere“, das aufklappt; der Hauptprozess liest höchstens 100 Commits und gibt höchstens 500 Dateien weiter, die Zahl zählt alle.
- [x] Leer ein Wort („Keine Commits“, „Keine Änderungen“), was Git nicht lesbar sagt „nicht lesbar“, ein Grund als Wort („Worktree unbekannt“, „Git nicht lesbar“); beim Lesen „Wird gelesen …“ mit Kreis als Status. Keine erklärenden Sätze.
- [x] Der Hauptordner zeigt nur die offenen Änderungen; bei „fehlt“ entfallen sie.
- [x] Ein Klick auf eine Datei öffnet sie in der Vorschau, wenn sie in der Umgebung liegt, sonst (Worktree neben dem Ordner) mit dem Programm des Systems; eine gelöschte Datei und ein neuer Ordner öffnen nichts.
- [x] Gelesen wird beim Öffnen und bei jeder Meldung eines Beobachters (Worktrees, beim Hauptordner der Checkout), nicht solange die Übersicht verborgen ist, nie in einem eigenen Abstand. Die Sicht eines Worktrees trägt dafür seinen Commit.
- [x] Nur lesende Befehle mit Namen am Port (`commitLog`, `changedFiles`, `countCommits` in beide Richtungen, `status`), Leser in `src/shared/git/worktree-details.ts` mit Aufzeichnungen in `fixtures/git/worktree-details.json`, Ergebnis mit geschlossenen Gründen, Vertrag mit Valibot; in ADR 0016 dokumentiert.
- [x] Unit-Tests für Leser, Adapter, Hauptprozess, Route, reine Module und Komponenten; ein E2E-Fall in `tests/e2e/fake/23-worktrees.e2e.mjs`.

## Comments

**2026-12-11 (Umsetzung):**

- Ein Worktree neben dem Ordner liegt außerhalb der Umgebung, die Vorschau zeigt nur Einträge der Umgebung. Darum öffnet ein Klick dort die Datei mit dem Programm des Systems (neue Anfrage `git.openWorktreeFile`, der Hauptprozess prüft Worktree und Pfad), wie „Datei öffnen“ bei einem Ticket aus einem Worktree.
- Kein dritter Befehl für die Zeit des letzten Commits: Sie kommt vom neuesten Commit seit der Abzweigung; ohne eigene Commits steht keine Zeit da.
- Gelaufen: `npm run format`; `npm run check:fast -- origin/feature/new-areas-codebase-quality-session-templates`: Typprüfung und oxlint ohne Fehler, 5593 Tests grün, 13 rot. Davon war einer meiner (`tests/unit/shared/i18n/i18n.test.ts`, „kein Eintrag ist leer“: ein leeres Wort für „nicht vorgemerkt“), behoben und danach grün. Die übrigen 12 (`main/setup/setup.test.ts`, `main/workflow/templates.test.ts`, `main/workflow/workflow.test.ts`, `main/explorer/watch.test.ts`) liefen in 5 s ab, während die CPU bei 100 % lag; einzeln wiederholt grün, „liest alle Tracker-Dateien dieses Repos ohne Fehler“ mit längerer Frist in 3,4 s, mit diesem Ticket. Dazu `vue-tsc` und `tsc` ohne Fehler; `npx eslint` auf den geänderten Dateien ohne Fehler (nur die alte Warnung `max-lines` in `SessionTree.vue`); Unit-Tests der berührten Dateien grün (u. a. `tests/unit/shared/git/worktree-details.test.ts` 21, `tests/unit/main/git/worktree-details.test.ts` 14, `tests/unit/renderer/src/components/sessions/WorktreeDetails.test.ts` 11, `tests/unit/renderer/src/sessions/worktree-details.test.ts` 10, alle unter `tests/unit/renderer/src/components/sessions` 226); Lint-Tests `feste-texte`, `gestaltung`, `komponenten-ohne-schreiben`, `fixtures-ort`, `ergebnisformen`, `unterdrueckungen` grün; `npm run quality:change -- --base origin/feature/new-areas-codebase-quality-session-templates`: Exit 0, „No issues found“.
- Eine Datei, deren Name oder Ziel ein Programm starten könnte (`startsProgram`, wie im Explorer), öffnet die Ansicht nicht; anders als der Explorer fragt sie nicht nach.
- Offen beim Orchestrator: `npm run check` und der E2E-Lauf (der neue Fall in `23-worktrees` ist nicht gelaufen).

**2026-12-11 (Review, Kriterium 6):**

- Abweichung vom Wortlaut: Programmcode (`.ts`, `.vue`, `.py` …) in einem Worktree neben dem Ordner öffnete bisher gar nicht, weil das Programm des Systems ihn ausführen könnte (`.js`, `.py`, `.cmd` unter Windows). Jetzt öffnet ein Dokument weiter mit dem Programm des Systems, alles andere nur lesend in der Vorschau eines Feldes (`worktreeFile`, wie die Worktree-Kopie eines Tickets aus 23; neue Anfrage `git.showWorktreeFile`, der Hauptprozess prüft Worktree und Pfad). Nichts davon startet ein Programm.

### Prüfung am Ende (2026-12-12, implement-feature)

Geprüft auf `feature/worktree-ux` mit 16–25 zusammen und den Review-Fixes:
- `npm run check`-Teile: Format, Typprüfung, Lint, Unit-Tests mit Coverage (690 Dateien, 8392 bestanden, 31 übersprungen), Build, Budget, Qualität (Deckel 35/35, lange Dateien 27/27) grün. Einzelne Zeitlimits unter Last (setup, ProjectSetup, MainPages, workflow) liefen allein grün.
- `npm run quality:change -- --base d31f5749`: keine neuen Funde (Hinweis `StartSteps.vue` css-dead-surface ist falsch positiv: Klassen über `:class="step.state"`).
- E2E fake: 170 bestanden, 20 rot; 17 davon schon auf `d31f5749` rot (Datei nach Esc öffnen, veraltete Erwartungen in 15/22, 03); 04:114 und 07:295 allein grün (Last); 25:143 (Squash) nach `update-ref` behoben und allein grün.
- Review (Spec, Zusammenspiel, Standards): P0/P1 behoben, siehe Commits auf dem Branch. Offen (P2): laufende Vorbereitung sperrt einen Session-Start nicht; der startende Worktree erscheint im Fenster nicht als gehalten (main lehnt ab); „Abbrechen“ kurz vor `launching` kann verloren gehen.

Von Hand prüfen: Aufräumen/Entfernen mit echtem `claude` und echtem Git (Windows), Abbrechen während `npm ci`, „Vorbereiten“, Squash-Aufräumen.
