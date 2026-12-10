# Sessions im Hauptprozess: Regeln und Fallen

Gilt zusammen mit `src/main/terminal/CLAUDE.md` (dort die Fallen am Terminal). Begriffe: [GLOSSARY.md](../../../GLOSSARY.md) (Session, Ort, Fortsetzen, Reservierung). Architektur: [docs/architecture.md](../../../docs/architecture.md).

## Regel: nie zwei Prozesse in eine Session

Zu jeder Zeit höchstens ein Prozess, der in eine Session schreibt: ein angehängtes `claude attach`, ein endendes oder ein laufendes Fortsetzen. Seit sessions/48 entscheidet das eine Stelle:

- `nextAccess` in `src/shared/sessions/session-access.ts`: Starts, Reservierung, Fortsetzen, Beenden, Umbenennen und die Stufen des Anhängens, mit dem Lebenszyklus der Terminals (`next` in `src/shared/terminal/terminal-lifecycle.ts`) im Zustand. Invariante im Kopf der Datei, Fälle in `fixtures/session-access/cases.json`, nach jedem Schritt geprüft.
- Ausgeführt von `createTerminals` in `src/main/terminal/terminals.ts`, einmal in `src/main/app/compose.ts` gebaut und an Route, Start, Fortsetzen, Beenden und Umbenennen gereicht (`terminals` in deren Abhängigkeiten). Kein Zustand dafür auf Modulebene.
- Die Route `attach` in `src/main/ipc/routes/terminal.ts` liefert nur Nachschlagen (`lookUp`) und Prüfen (`check`) zu `attachSession`; die Reihenfolge der Stufen steht in der reinen Funktion.

Eine neue Aktion, die in eine Session schreibt oder `claude` für sie startet, bekommt ein Ereignis in `nextAccess` und einen Fall in der Tabelle, keinen eigenen Halter. Der Eintrag entsteht vor dem ersten `await` (`beginStart`, `beginResume`, `stopSession`).

## Bekannte Fallen

- **Neuladen des Fensters beim Anhängen.** Die Seite, die gefragt hat, kann beim Warten weg sein; ein PTY für sie bleibt leer. `attachSession` hält `scopeOf(asking)` vor dem ersten `await` fest; endet der Bereich, wird das Anhängen `gone` und startet keine PTY. Reservierung, Fortsetzen und Terminals eines Fensters enden mit seinem Bereich (Ereignis `window-gone`). Quelle: `.scratch/terminal/issues/23-anhaengen-waehrend-des-neuladens.md`, Commit `dbaf34dd`.
- **`/clear` im Hintergrund.** Die Session läuft unter neuer ID weiter, mit derselben ID für `claude attach`; kein Transkript vermerkt das. Ohne Gegenmaßnahme sah Minimap die neue ID als fremde Session, hängte sich an und warf das offene `attach` hinaus. `clearedFrom` in `src/main/sessions/activity.ts` merkt den Wechsel; das alte `attach` zählt nicht mehr als Ort *App*. Quelle: Commit `e3698ec2` (beobachtet mit `claude` 2.1.340). Mit 2.1.341 wirft ein neues `attach` das alte nicht mehr hinaus; nach `/clear` laufen sonst zwei `attach` für einen Job: siehe `src/main/terminal/CLAUDE.md` (terminal/28).
- **Ein Start hält das Anhängen auf, aber nur, wo seine Session hingehören kann.** Das Anhängen (Stufe `starts` in `nextAccess`) wartet auf offene Starts anderer Fenster in der Umgebung des Fragenden, in einem Ober- oder Unterordner davon (Regel von `cwdMatches`, nicht exakter Vergleich: eine Session in `/a/b` gehört auch zu `/a`), auch auf einen, der im Start-Terminal auf den Nutzer wartet; Anhängen in diesem Umfeld hängt dann (gewollt: erst danach steht fest, welche Session neu ist). Starts fremder Umgebungen halten nicht auf; ohne bekannte Umgebung des Fragenden wartet es auf alle. Ein beendeter Start hält nicht für immer auf: Überlebt sein Prozess das harte Beenden, endet er nach der Frist (`lost`) mit Code 1, also ohne ID und ohne Reservierung (terminal/29). Quelle: `docs/review/foundation-review-2.md` 3.4, Ticket `.scratch/sessions/issues/46-offener-start-blockiert-anhaengen.md`.
- **Anhängen wartet auf alle Fortsetzen.** Stufe `resumes` wartet auf jedes laufende, auch das anderer Sessions, damit keine Kopie bleibt; beginnt eines der Session später, wartet es kurz vor dem Anhängen noch einmal. Ein Fortsetzen wartet auf ein endendes `attach` der Session. Quelle: `.scratch/sessions/issues/17-fortsetzen.md`, sessions/48.
