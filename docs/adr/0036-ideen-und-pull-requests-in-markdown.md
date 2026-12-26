# Ideen und Pull Requests in Markdown, Kanten der Karte abgeleitet

Entschieden im Grilling vom 20. Dezember 2026 (Entscheidungen 7, 9, 11–13 und 24) für den Bereich [Projektkarte](../../.scratch/projektkarte/spec.md). Tickets: [projektkarte/02, 03, 08](../../.scratch/projektkarte/spec.md).

**Ausgangslage.** Die Projektkarte zeigt den Weg von der Idee bis zum Merge. Vieles davon ist schon verknüpft: Epic › Feature › Ticket, `sessions:` an Ticket und Feature, der Session-Baum, der Worktree über den Branchnamen `minimap/<feature>/<nn-slug>`, die Läufe des Autopiloten, die Fakten der Arbeitsstände. Es fehlen drei Dinge: eine Idee vor dem Feature, die Verbindung Pull Request → Ticket über das Entfernen des Worktrees hinaus und überhaupt eine Regel, was die Karte speichert und was sie ableitet.

**Entscheidung.**

- **Idee als Datei.** Eine Idee ist eine Markdown-Datei `.scratch/ideen/NN-slug.md` mit Frontmatter `title`, `description` und der Zeile `**Status:**`. Geschrieben werden nur `offen` und `verworfen`; *verfolgt* (ein Feature nennt sie) und *umgesetzt* (alle ihre Features geschlossen) leitet Minimap ab. Der Ordner hat keine `spec.md` und ist darum kein Feature des Boards.
- **Die Verknüpfung steht auf der Seite, die daraus wächst.** Ein Feature nennt seine Ideen in der `spec.md` als `ideas: ["ideen/03"]`, wie `epic:`. Die Idee selbst listet nichts; jede Verknüpfung steht an einer Stelle.
- **Ableiten vor Speichern.** Alle anderen Kanten der Karte entstehen beim Lesen aus dem, was es gibt: Board, Session-Baum (gestartet aus, abgezweigt, Nachfolge), Bindungen der Anbieter, Branchname und Zustand des Worktrees, Läufe des Autopiloten, Fakten der Arbeitsstände, `pr-link` aus Transkripten, wo ein Anbieter ihn liefert. Die Karte schreibt sie nicht, nirgends.
- **Gespeichert wird nur, was sonst verloren geht.** Ein Ticket nennt seine Pull Requests als `prs: [271]` im Frontmatter. Minimap schreibt das Feld, wenn es einen Pull Request zum Worktree eines Tickets kennt, mit `expect` auf den gelesenen Stand, und nie, solange eine Session an diesem Ticket *läuft* oder *dich braucht* und die Datei hält. Das Feld überdauert das Entfernen des Worktrees und gehört zu den Feldern, die das Board verwaltet (`docs/agents/issue-tracker.md`, „Fields the board manages“).
- **Lokale Daten bleiben lokal.** Pull-Request-Nummern stehen im Repository, URLs, Titel und CI-Ergebnisse nicht; die Karte zeigt sie mit „Stand hh:mm“ aus dem, was Minimap auf diesem Rechner weiß. Kein Abruf im Hintergrund; Ausnahme, solange ein Handy das Backlog zeigt: [ADR 0062](0062-uebergabe-an-den-autopiloten-ueber-github.md).

**Warum.** „Files are the truth“: Ideen und die Verbindung zum Merge sind Wissen des Teams und gehören wie Tickets ins Repository, lesbar ohne die App. Eine Verknüpfung an einer Stelle kann nicht auseinanderlaufen. Was sich ableiten lässt, doppelt zu speichern, ließe zwei Wahrheiten entstehen; darum speichert die Karte nur die eine Kante, die nach dem Aufräumen eines Worktrees sonst fehlt.

**Verworfen.**

- **Epic oder Feature als Idee:** Eine Idee kommt oft vor ihrem Bereich und kann zu mehreren Features führen (Nutzerwahl, Entscheidung 7).
- **Ideen unter `.scratch/<bereich>/ideas/`:** verlangt den Bereich, bevor es ihn gibt.
- **Die Idee listet ihre Features:** zwei Stellen für dieselbe Kante, sobald Features umbenannt werden.
- **Alle Kanten in den App-Daten speichern:** unsichtbar fürs Team und neben den Dateien eine zweite Wahrheit.
- **Pull Requests und CI von GitHub im Hintergrund holen:** widerspricht „kein Abruf im Hintergrund“; ein Knopf „Von GitHub aktualisieren“ ist ein späteres Ticket im Bereich `github`.

**Folgen.**

- `docs/agents/issue-tracker.md` beschreibt `.scratch/ideen/`, `ideas:` in der `spec.md` und `prs:` im Ticket (projektkarte/02, 08). Das Board muss den Ordner `ideen/` übergehen.
- Die Idee des Studios heißt in der Doku *Entwurf*; das Wort **Idee** im Glossar meint die Datei unter `.scratch/ideen/`.
- Kommt eine weitere gespeicherte Kante dazu, braucht sie eine Begründung wie hier: Sie ginge sonst verloren.
