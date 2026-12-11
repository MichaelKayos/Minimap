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

- [ ] Nach einem Merge im Hauptordner zeigt der Worktree „zusammengeführt“ innerhalb von 2 s.
- [ ] Ein Commit im Worktree ändert „n Commits voraus“ ohne Wartezeit des Abfrage-Takts.
- [ ] Ein Schnellstart in einem neuen Worktree zeigt ab dem Klick einen laufenden Schritt.
- [ ] Scheitert der Start des Zusammenführens, der Schnellstart oder das Öffnen, sieht der Nutzer eine Meldung oder einen gescheiterten Schritt.

## Comments

- 2026-12-11, aus dem UX-Review der Worktree-Abläufe. Die übrigen Befunde des Reviews (P2/P3: Terminal im Worktree, Link im Session-Kopf, Hinweis in den Ticket-Details, Rückweg im Kopf, „ungespeicherte Änderungen“ → „nicht committet“, „Basis n neuer“, Q17 „Ticket erledigt · n Commits voraus“) stehen in den Tickets 22–25; der Reiter „Work“ bleibt (bewusst so, Commit 9c18bc14).
