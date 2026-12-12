---
stage: verify
---

# 20: „nicht vorbereitet“ als Zustand; zusammengeführte nicht mehr vorwählen

**What to build:** Ein Worktree, dessen Vorbereitung übersprungen wurde, scheiterte oder abgebrochen wurde, zeigt das als Zustand und lässt sich nachträglich vorbereiten; die Vorauswahl greift keinen zusammengeführten Worktree.

**Type:** task

**Blocked by:** 05, 06

**Status:** ready-for-agent

Priorität P1, aus dem UX-Review vom 11. Dezember 2026 (Befunde 5 und 14).

## Was passiert

- Nach „Abbrechen“, „Ohne Vorbereitung starten“ oder „Trotzdem starten“ bleibt der Worktree. Der nächste Start am selben Ticket wählt ihn vor (`src/shared/git/worktree-preselect.ts`), und ein Start in einem vorhandenen Worktree bereitet nie vor (`src/main/sessions/new-session.ts`). Der Agent arbeitet ohne Abhängigkeiten oder `.env`; weder Reiter noch Kopf noch Dialog zeigen es.
- `newestOf` überspringt nur „fehlt“: Eine Review-Session an einem Ticket landet im schon zusammengeführten Worktree und sperrt danach wieder sein Aufräumen. Ein Worktree vom Autopiloten oder von jemand anderem schaltet den Schalter des Tickets still ein.

## Entwurf

- Im Gedächtnis der Worktrees je Worktree merken, ob die Vorbereitung lief. Zustand „nicht vorbereitet“ / “not prepared” im Reiter und im Kopf der Ansicht.
- Aktion „Vorbereiten“ / “Prepare” im ⋯-Menü und im Kopf: dieselben Schritte wie beim Anlegen, mit der Zustimmung aus Q34.
- Vorauswahl ohne `merged`.
- Der Schalter bzw. das Kästchen nennt bei vorgewähltem Worktree dessen Zustand: „⑂ 07-slug · 2 Commits voraus“ / “⑂ 07-slug · 2 commits ahead”.

## Entscheidungen (Interview 2026-12-11)

- Abgebrochene, übersprungene und gescheiterte Vorbereitung ergeben gleichermaßen „nicht vorbereitet“; „Vorbereiten“ holt sie nach (Ticket 19).

## Abnahmekriterien

- [x] Ein Worktree ohne gelaufene Vorbereitung zeigt „nicht vorbereitet“ im Reiter und im Kopf.
- [x] „Vorbereiten“ führt die Vorbereitung nachträglich aus, mit Zustimmung nach Q34; danach verschwindet der Zustand.
- [x] Ein zusammengeführter Worktree wird nicht vorgewählt.
- [x] Ein vorgewählter Worktree nennt seinen Zustand am Einstieg.

## Comments

- 2026-12-11, aus dem UX-Review der Worktree-Abläufe.

**2026-12-11:** Gebaut in Welle 3, Prüfung am Ende (Commits `7e662b0e`, `873cc817`, `db9d2b43`, `a432ccd4`, `2bb9cfdf`, `a02c11bb`, `fa308e93`, `df5eaf8d`, `0e51ecdc`, `c26da5e7`, `31d1ac74`, `9e145231`, `ea931a61` auf `feature/worktree-ux-20`, dazu der Merge von `feature/worktree-ux` mit Ticket 25).
- `WorktreeView.unprepared` (Vertrag `exactOptional(literal(true))`) aus `isPrepared` des Gedächtnisses, nur mit Ordner (`withExtras` in `src/main/git/worktree-view-extras.ts`). `worktrees.markPrepared` lässt die Beobachter gleich nachsehen, so kommt und geht der Zustand sofort, auch beim Start. „nicht vorbereitet“ hängt `worktreeStateText` hinten an (nicht bei „fehlt“): Reiter, Kopf der Ansicht, Kopfzeile der Session.
- „Vorbereiten“: Anfragen `git.prepareWorktree` (mit `requestId`, ohne oder mit `approved`) und `git.cancelPreparation`, Ereignis `git.preparation` (Schritt). `createPrepareAgain` (`src/main/git/prepare-again.ts`) nutzt `preparation.prepare` wie beim Anlegen und prüft frisch: Worktree bekannt, Ordner da, nicht vorbereitet, nichts hält ihn, je Worktree eine. Gründe `PREPARE_AGAIN_REASONS` bzw. `approval`/`copy`/`setup` (`PrepareAgainAnswer`). Nur `ok` merkt „vorbereitet“.
- Entscheidung: Auch eine freie Session hält den Worktree für „Vorbereiten“ (`heldAtAll`), denn es gibt keine Rückfrage, die sie beendet; gesperrt mit Wort („Vorbereiten · 1 Session läuft“) im Menü ⋯ und im Kopf.
- Entscheidung: ein kleiner Dialog (`WorktreePrepareDialog.vue`) statt StartSteps.vue, denn es startet keine Session und StartSteps hängt am Aufbau (`Build`, „Ohne Vorbereitung starten“). Schritt als Wort mit Anzeige (`role="status"`), „Abbrechen“/Esc bricht ab, die Rückfrage ist StartApproval.vue mit neuer Eigenschaft `noStart`.
- Vorauswahl: `newestOf` überspringt `merged` (auch Squash); Fälle in `fixtures/git/worktree-preselect.json`.
- Schalter und Kästchen: „⑂ 07-slug · 2 Commits voraus“ über `worktreeStateAt` (dieselbe `worktreeStateText`), zugänglicher Name `switchNamedState`; Inhalt in `WorktreeSwitchLabel.vue`. (`c26da5e7` behebt einen Fehler aus `0e51ecdc`: ohne bekannten Zustand stand dort „Worktree“ neben dem Namen.)
- Umzüge für die Zeilengrenze: Menü ⋯ des Worktrees nach `src/shared/worktree-menu-commands.ts` (in `commands.ts` wieder exportiert), Zusätze der Sicht nach `worktree-view-extras.ts`.
- Vorhandene Dateien im Worktree (etwa eine dort geänderte `.env`) überschreibt „Vorbereiten“ nicht: Kopiert wird mit `COPYFILE_EXCL`, eine vorhandene gilt als übersprungen.
- Abweichungen: Die Ausgabe der Befehle zeigt der Dialog nicht (nur Schritt und Grund); die Meldung „nichts zu kopieren“ aus Ticket 25 (`nothing`) reicht „Vorbereiten“ nicht weiter. Ein Start oder Aufräumen aus einem anderen Fenster während einer laufenden Vorbereitung ist nicht gesperrt. Kein E2E-Fall.
Prüfungen: `check:fast -- feature/worktree-ux` grün (Exit 0; 507 Testdateien, 5886 Tests grün, 30 übersprungen); ESLint aller geänderten Dateien ohne Befund; `quality:change -- --base feature/worktree-ux` ohne neuen Befund (`fallow audit`: alles `*_introduced` 0). `tests/lint/feste-texte.test.ts` scheitert schon auf `feature/worktree-ux` (`stores/worktrees.ts:206, 245`, nicht von hier).

### Prüfung am Ende (2026-12-12, implement-feature)

Geprüft auf `feature/worktree-ux` mit 16–25 zusammen und den Review-Fixes:
- `npm run check`-Teile: Format, Typprüfung, Lint, Unit-Tests mit Coverage (690 Dateien, 8392 bestanden, 31 übersprungen), Build, Budget, Qualität (Deckel 35/35, lange Dateien 27/27) grün. Einzelne Zeitlimits unter Last (setup, ProjectSetup, MainPages, workflow) liefen allein grün.
- `npm run quality:change -- --base d31f5749`: keine neuen Funde (Hinweis `StartSteps.vue` css-dead-surface ist falsch positiv: Klassen über `:class="step.state"`).
- E2E fake: 170 bestanden, 20 rot; 17 davon schon auf `d31f5749` rot (Datei nach Esc öffnen, veraltete Erwartungen in 15/22, 03); 04:114 und 07:295 allein grün (Last); 25:143 (Squash) nach `update-ref` behoben und allein grün.
- Review (Spec, Zusammenspiel, Standards): P0/P1 behoben, siehe Commits auf dem Branch. Offen (P2): laufende Vorbereitung sperrt einen Session-Start nicht; der startende Worktree erscheint im Fenster nicht als gehalten (main lehnt ab); „Abbrechen“ kurz vor `launching` kann verloren gehen.

Von Hand prüfen: Aufräumen/Entfernen mit echtem `claude` und echtem Git (Windows), Abbrechen während `npm ci`, „Vorbereiten“, Squash-Aufräumen.
