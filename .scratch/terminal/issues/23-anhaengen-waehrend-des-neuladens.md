# 23: Anhängen während des Neuladens: Das Terminal bleibt vermutlich leer

**What to build:** Lädt die Oberfläche neu, während ein Anhängen an eine Session noch läuft, startet der Hauptprozess das PTY vermutlich für einen Seitenaufruf, den es nicht mehr gibt. Das Anhängen der neu geladenen Seite meldet Erfolg ohne neuen Prozess, und das erste Bild fehlt. Aus dem Code gelesen, kein Test.

**Type:** bug

**Status:** ready-for-human

Bezug: [Review](../../../docs/review/foundation-review.md), Abschnitt 3.6. Plan: [Fundament](../../architecture/specs/fundament.md), Welle 0.

## Was passiert

Lädt die Oberfläche neu, während ein Anhängen an eine Session noch läuft, startet der Hauptprozess das PTY vermutlich für einen Seitenaufruf, den es nicht mehr gibt. Das Anhängen der neu geladenen Seite meldet Erfolg ohne neuen Prozess, und das erste Bild fehlt. Aus dem Code gelesen, kein Test.

## Was passieren sollte

Nach dem Neuladen zeigt das Terminal den Stand der Session.

## Schritte zum Nachstellen

1. Eine Session öffnen und sofort neu laden (Strg+R), bevor das Terminal etwas zeigt.

## Entwurf

- `src/main/ipc/routes/terminal.ts:48-69,112` prüft nach seinen `await` nicht, ob der Bereich des Fensters noch lebt. `terminals.ts:89-90` gibt für die neu geladene Seite `true` zurück, ohne neu zu starten. Der Hauptprozess hält keinen Bildschirminhalt.
- Den Bereich mit `scopeOf(asking)` vor dem ersten `await` festhalten und danach abbrechen, wenn er nicht mehr lebt.
- Zuerst mit einem Unit-Test gegen das Fake-PTY nachstellen. Lässt es sich nicht nachstellen: unter `## Comments` festhalten und Status `needs-info`.

## Abnahmekriterien

- [x] Ein Test stellt den Fehler nach und läuft nach der Behebung durch: Für einen beendeten Seitenaufruf startet kein PTY.
- [ ] Mit den Schritten zum Nachstellen tritt der Fehler nicht mehr auf (E2E-Stufe `fake`, einmal von Hand).
- [x] `npm run check` grün.

## Comments

- 2026-12-08, angelegt aus dem Review `docs/review/foundation-review.md`, Abschnitt 3.6.
- 2026-12-08, umgesetzt: `attach` in `src/main/ipc/routes/terminal.ts` hält `scopeOf(asking)` vor dem ersten `await` fest. `attachNow` gibt `false` zurück, ohne `attachTerminal` aufzurufen, wenn dieser Bereich nach dem letzten `await` nicht mehr lebt. Test in `tests/unit/main/ipc/routes/terminal.test.ts` (Bereich endet während `listedNow`); vor der Behebung rot (`true` statt `false`), danach grün. Der Fehler war damit im Unit-Test nachstellbar.
- Abweichung vom Entwurf: Geprüft wird nur kurz vor dem Start der PTY, nicht schon direkt nach dem ersten `await`. Ein zugegangenes Fenster wirft dort weiter „elsewhere“ (bestehender Test); `scopeOf` beendet den Bereich einer zerstörten Seite sofort, eine frühe Prüfung hätte das geändert. Der alte Aufruf gibt bei Neuladen `false` zurück; seine Antwort erreicht die alte Seite nicht mehr.
- Offen, nicht geprüft: Das Kriterium „Schritte zum Nachstellen / E2E-Stufe `fake`, einmal von Hand“ braucht die gestartete App und bleibt ungehakt.
- `npm run check` wurde mehrfach vom Speicher beendet (Exit 137, `Killed`, 7 GB RAM mit anderen Agenten); der Lauf nach Wartezeit war grün (Exit 0, 4377 Tests). fallow meldet nur berichtend `health` für `src/renderer/src/stores/terminals.ts`, nicht aus diesem Diff.
- Nur auf Linux geprüft, nichts für Windows oder macOS behauptet.
- 2026-12-08, Review: Commit `dbaf34d` geprüft. Die Prüfung `scope.alive` steht synchron direkt vor `attachTerminal`, nach dem letzten `await`; eine PTY, die vorher schon lief, endet wie bisher mit dem Bereich (`terminals.ts:134`). Der neue Test in `tests/unit/main/ipc/routes/terminal.test.ts` läuft durch (15/15) und wird rot, wenn man die Prüfung entfernt. `npm run check` grün (Exit 0; fallow nur berichtend). Keine Änderungen außerhalb des Tickets, keine abgeschwächten Tests, keine neuen Ausnahmen für Lint oder fallow. Offen bleibt nur das Kriterium „Schritte zum Nachstellen, E2E-Stufe `fake`, einmal von Hand“: Es braucht die gestartete App (Session öffnen, sofort Strg+R, Terminal zeigt danach den Stand). Der E2E-Lauf auf `dbaf34d` (Linux, alle Stufen grün) deckt es nicht ab, kein Fall lädt während eines Anhängens neu. Darum nicht `resolved`.
- 2026-12-10, Ende Welle 3: Offen ist nur Kriterium 2 (einmal von Hand mit der E2E-Stufe `fake` nachstellen); das kann nur ein Mensch. Status `ready-for-human`.
