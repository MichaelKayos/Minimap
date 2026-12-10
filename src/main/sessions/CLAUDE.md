# Sessions im Hauptprozess: Regeln und Fallen

Gilt zusammen mit `src/main/terminal/CLAUDE.md` (dort die Fallen am Terminal). Begriffe: [GLOSSARY.md](../../../GLOSSARY.md) (Session, Ort, Fortsetzen, Reservierung). Architektur: [docs/architecture.md](../../../docs/architecture.md).

## Regel: nie zwei Prozesse in eine Session

Zu jeder Zeit höchstens ein Prozess, der in eine Session schreibt: ein angehängtes `claude attach`, ein endendes oder ein laufendes Fortsetzen. Wer sie heute durchsetzt (kein einzelner Ort, prüfe alle, wenn du eine Kette änderst):

- Entscheidung „offen, endend, anderes Fenster“: `next` in `src/shared/terminal/terminal-lifecycle.ts` (Invariante im Kopf der Datei, Fälle in `fixtures/terminal-lifecycle/cases.json`), ausgeführt von `attachTerminal` in `src/main/terminal/terminals.ts`.
- Reservierung nach einem Start: `mayAttach` in `src/main/sessions/new-session.ts`.
- Reservierung beim Fortsetzen: `resumeClaimFor`, `releaseResume`, `isResuming` in `src/main/sessions/resume.ts`.
- Beenden: `isStopping` in `src/main/quit/stop.ts`. Umbenennen lehnt ab, solange Fortsetzen oder Beenden läuft (`isChanging` in `src/main/rename/rename.ts`).
- Der Weg dorthin: `attach` in `src/main/ipc/routes/terminal.ts` ruft sie in dieser Reihenfolge.

Eine neue Aktion, die in eine Session schreibt oder `claude` für sie startet, muss sich in diese Kette einhängen. Einen Eintrag vor dem ersten `await` anlegen, nicht danach (`resumeSession` in `resume.ts`: „Der Eintrag entsteht ohne Warten“).

## Bekannte Fallen

- **Neuladen des Fensters beim Anhängen.** Die Seite, die gefragt hat, kann beim Warten weg sein; ein PTY für sie bleibt leer. `attach` hält `scopeOf(asking)` vor dem ersten `await` fest und prüft es kurz vor dem Start. Eine Reservierung gehört dem Bereich des Fensters und endet mit ihm (`WindowPart`). Quelle: `.scratch/terminal/issues/23-anhaengen-waehrend-des-neuladens.md`, Commit `dbaf34dd`.
- **`/clear` im Hintergrund.** Die Session läuft unter neuer ID weiter, mit derselben ID für `claude attach`; kein Transkript vermerkt das. Ohne Gegenmaßnahme sah Minimap die neue ID als fremde Session, hängte sich an und warf das offene `attach` hinaus. `clearedFrom` in `src/main/sessions/activity.ts` merkt den Wechsel; das alte `attach` zählt nicht mehr als Ort *App*. Quelle: Commit `e3698ec2` (beobachtet mit `claude` 2.1.340). Mit 2.1.341 wirft ein neues `attach` das alte nicht mehr hinaus; nach `/clear` laufen sonst zwei `attach` für einen Job: siehe `src/main/terminal/CLAUDE.md` (terminal/28).
- **Ein Start hält das Anhängen auf, aber nur, wo seine Session hingehören kann.** `mayAttach` wartet auf offene Starts anderer Fenster in der Umgebung des Fragenden, in einem Ober- oder Unterordner davon (Regel von `cwdMatches`, nicht exakter Vergleich: eine Session in `/a/b` gehört auch zu `/a`), auch auf einen, der im Start-Terminal auf den Nutzer wartet; Anhängen in diesem Umfeld hängt dann (gewollt: erst danach steht fest, welche Session neu ist). Starts fremder Umgebungen halten nicht auf; ohne bekannte Umgebung des Fragenden wartet es auf alle. Ein beendeter Start hält nicht für immer auf: Überlebt sein Prozess das harte Beenden, endet er nach der Frist (`lost`) mit Code 1, also ohne ID und ohne Reservierung (terminal/29). Quelle: `docs/review/foundation-review-2.md` 3.4, Ticket `.scratch/sessions/issues/46-offener-start-blockiert-anhaengen.md`.
- **Fortsetzen wartet auf alle Fortsetzen.** `resumeClaimFor` wartet auf jedes laufende, auch das anderer Sessions, damit keine Kopie bleibt. Quelle: Kommentar an der Funktion, Ticket `.scratch/sessions/issues/17-fortsetzen.md`.
