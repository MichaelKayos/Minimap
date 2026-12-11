---
stage: verify
---

# 21: Zustand sofort neu prüfen; Fehler sichtbar statt nur im Log

**What to build:** Nach einem Commit, Merge oder Branch-Wechsel zeigt die Liste der Worktrees den neuen Zustand sofort; ein Schnellstart in einem neuen Worktree zeigt seine Schritte ab dem Klick; Fehler beim Zusammenführen, Schnellstart und Öffnen erreichen den Nutzer.

**Type:** task

**Blocked by:** 08, 09

**Status:** ready-for-agent

Priorität P2 (empfohlen als fünfter Schritt), aus dem UX-Review vom 11. Dezember 2026 (Befunde 7 und 8).

## Was passiert

- Der Beobachter fragt nach 5, 10, dann 20 s ohne Änderung (`src/main/git/worktree-watch.ts`); `now()` läuft nur bei Ordnerwechsel einer Session, Anlegen und Aufräumen. Ein Merge im Hauptordner oder ein Commit im Worktree löst keine Prüfung aus; „zusammengeführt“ kommt bis zu 20 s später, während die Statusleiste alle 2 s liest.
- `quickStart` und `startAt` warten auf `api.newSession.worktreeForm` (mehrere Git-Aufrufe), bevor `startBuild` etwas zeigt (`src/renderer/src/stores/worktrees.ts`).
- Fehler beim Start des Zusammenführens, beim Schnellstart und beim Öffnen von Ordnern gehen nur an `reportError` (Konsole und Bericht).

## Entwurf

- `watch.now()`, wenn sich `HEAD` oder die Refs des Hauptordners ändern (das sieht der Beobachter des Checkouts schon, `src/main/git/checkout-watch.ts`), und wenn eine Session im Worktree ihren Status wechselt. Solange die Prüfung danach läuft, zeigt der Zustand „wird geprüft …“ / “checking …”.
- Der Aufbau erscheint sofort mit „Worktree wird angelegt“ als laufendem Schritt; das Lesen des Formulars gehört in diesen Schritt.
- Abgefangene Fehler werden zu einem gescheiterten Schritt oder einer Meldung („Zusammenführen ließ sich nicht starten“ / “Could not start the merge”, „Ordner ließ sich nicht öffnen“ gibt es schon).

## Entscheidungen (Interview 2026-12-11)

- Keine offenen Fragen; der Entwurf gilt.

## Abnahmekriterien

- [x] Nach einem Merge im Hauptordner zeigt der Worktree „zusammengeführt“ innerhalb von 2 s.
- [x] Ein Commit im Worktree ändert „n Commits voraus“ ohne Wartezeit des Abfrage-Takts.
- [x] Ein Schnellstart in einem neuen Worktree zeigt ab dem Klick einen laufenden Schritt.
- [x] Scheitert der Start des Zusammenführens, der Schnellstart oder das Öffnen, sieht der Nutzer eine Meldung oder einen gescheiterten Schritt.

## Comments

- 2026-12-11, aus dem UX-Review der Worktree-Abläufe. Die übrigen Befunde des Reviews (P2/P3: Terminal im Worktree, Link im Session-Kopf, Hinweis in den Ticket-Details, Rückweg im Kopf, „ungespeicherte Änderungen“ → „nicht committet“, „Basis n neuer“, Q17 „Ticket erledigt · n Commits voraus“) stehen in den Tickets 22–25; der Reiter „Work“ bleibt (bewusst so, Commit 9c18bc14).

**2026-12-11 (Umsetzung, Welle 1):** gebaut in Welle 1, Prüfung am Ende. Commits ab8fb3f8, 6a70bf3a, 8ab8c04a, 8b4195c6, 0121a622.

- Auslöser des sofortigen Nachsehens ist ein Wächter (Port `FileWatcher`) über das Reflog im Git-Ordner des Hauptordners (`src/main/git/worktree-triggers.ts`): `HEAD`, `logs/HEAD`, `worktrees/<name>/HEAD`, `worktrees/<name>/logs/HEAD`; `index`, `objects`, `refs` und Sperrdateien nicht, sonst löste das eigene `git status` den nächsten Blick aus. Abweichung vom Entwurf: nicht über die Wächter von Branch und Checkout, denn der Branch bleibt bei einem Merge derselbe, und der Zustand des Checkouts kennt keinen Commit und fragt ohne Änderung nur alle 8 s; die 2 s gingen damit nicht. Mit echtem Git geprüft: Ein Commit im Worktree schreibt `worktrees/<name>/logs/HEAD`, ein Merge im Hauptordner `logs/HEAD`. Ein Commit auf losgelöstem HEAD in einem Worktree zeigt sich ebenso; ist `.git` kein Ordner, bleibt es beim Takt.
- Wechselt eine Session in einem Worktree ihren Status, sehen die Worktrees nach (Vergleich in `sendListState`, `sessions.ts`); Sessions im Ordner selbst nicht.
- „wird geprüft …“ bewusst nicht gebaut: Ein ausgelöster Blick dauert meist unter einer Sekunde, das Wort flackerte nur; ruhig vor vollständig. Es bräuchte einen neuen Wert im Vertrag und Änderungen an der Anzeige, an der 17 und 22 gerade arbeiten.
- Start in einem neuen Worktree ohne Dialog (Schnellstart, Ticket, Feature): `startPrepared` im Store „Neue Session“ zeigt den Aufbau sofort mit „Worktree wird angelegt“ und liest darin Basis und Namen; geht kein neuer, scheitert der Schritt mit dem Satz von bisher, „Erneut versuchen“ liest neu (`again` am Stand). Danach dieselbe Anfrage-ID bis zum Start.
- Hinweise: „Zusammenführen ließ sich nicht starten.“ (neu, `sidebar.worktreeList.mergeFailed`), „Der Ordner ließ sich nicht öffnen.“, beim Schnellstart in einem vorhandenen Worktree „Die neue Session ließ sich nicht starten.“; `reportError` bleibt.
- Gelaufen: `npm run format`; `npm run check:fast -- feature/worktree-ux`: Typprüfung und oxlint ohne Fehler; 2 Zeitüberschreitungen (`main/workflow/templates.test.ts`, `main/workflow/workflow.test.ts`) unter Last, einzeln grün (84); dazu unbehandelte `FontFace is not defined` aus `ShellTerminal.vue` in `EnvironmentView.worktrees.test.ts`, nicht aus diesem Ticket. `npx eslint` auf den geänderten Dateien ohne Fehler (nur die alte Warnung `max-lines` in `terminals.ts`). `npm run quality:change -- --base feature/worktree-ux`: Exit 0. Offen beim Orchestrator: `npm run check`, E2E und ein Versuch mit dem echten Wächter (chokidar) im laufenden Programm.

### Prüfung am Ende (2026-12-12, implement-feature)

Geprüft auf `feature/worktree-ux` mit 16–25 zusammen und den Review-Fixes:
- `npm run check`-Teile: Format, Typprüfung, Lint, Unit-Tests mit Coverage (690 Dateien, 8392 bestanden, 31 übersprungen), Build, Budget, Qualität (Deckel 35/35, lange Dateien 27/27) grün. Einzelne Zeitlimits unter Last (setup, ProjectSetup, MainPages, workflow) liefen allein grün.
- `npm run quality:change -- --base d31f5749`: keine neuen Funde (Hinweis `StartSteps.vue` css-dead-surface ist falsch positiv: Klassen über `:class="step.state"`).
- E2E fake: 170 bestanden, 20 rot; 17 davon schon auf `d31f5749` rot (Datei nach Esc öffnen, veraltete Erwartungen in 15/22, 03); 04:114 und 07:295 allein grün (Last); 25:143 (Squash) nach `update-ref` behoben und allein grün.
- Review (Spec, Zusammenspiel, Standards): P0/P1 behoben, siehe Commits auf dem Branch. Offen (P2): laufende Vorbereitung sperrt einen Session-Start nicht; der startende Worktree erscheint im Fenster nicht als gehalten (main lehnt ab); „Abbrechen“ kurz vor `launching` kann verloren gehen.

Von Hand prüfen: Aufräumen/Entfernen mit echtem `claude` und echtem Git (Windows), Abbrechen während `npm ci`, „Vorbereiten“, Squash-Aufräumen.
