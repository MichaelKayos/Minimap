# Ein Rechner beansprucht einen Pull Request mit einer Markierung auf GitHub

24. Dezember 2026 · Vom Nutzer entschieden, für den Bereich [Workflows](../../.scratch/workflows/spec.md), Plan [Autopiloten](../../.scratch/workflows/specs/autopiloten.md), Ticket [85](../../.scratch/workflows/issues/85-anspruch-je-rechner.md). Ausnahme zu [ADR 0016](0016-git-nur-fuer-worktrees.md) und [ADR 0029](0029-der-autopilot-holt-und-spult-vor.md) („Minimap pusht nie“) und zu [ADR 0050](0050-github-regelmaessig-lesen-nur-fuer-autopiloten.md) („nur lesen“).

**Ausgangslage.** Auf mehreren Rechnern laufen Autopiloten für dasselbe Repository. Sie lesen dieselben Pull Requests und starten dieselbe Arbeit, denn der bisherige Anspruch hängt am GitHub-Konto: Mit einem gemeinsamen Konto sieht kein Rechner den anderen, mit verschiedenen Konten können sich zwei gleichzeitig zuweisen.

**Entscheidung.**

- **Eine Markierung je Pull Request.** Bevor ein eingeschalteter Autopilot einen Lauf an einem Pull Request startet, legt Minimap die Git-Referenz `refs/minimap/claims/pr-<Nummer>` an. GitHub legt eine Referenz nur einmal an; der zweite Rechner bekommt eine Absage und startet nichts.
- **Inhalt.** Die Referenz zeigt auf ein Tag-Objekt mit Fassung, Kennung und Name des Rechners und Zeitpunkt. Sonst steht nichts darin.
- **Name des Rechners.** Vorgabe ist der Rechnername, der Nutzer kann ihn ändern. Es ist dieselbe Bezeichnung wie in der Momentaufnahme fürs Team. Den eigenen Anspruch erkennt Minimap an der Kennung, nicht am Namen.
- **Dauer.** Der Anspruch gilt für alle Autopiloten des Rechners, von der ersten Arbeit bis nach der Retro. An einem geschlossenen Pull Request bleibt er 30 Tage stehen, damit kein Rechner dieselbe Retro noch einmal startet; danach löscht ihn der Rechner, der ihn angelegt hat.
- **Keine Übernahme von selbst.** Ein fremder Anspruch verfällt nicht. Ein Mensch gibt ihn frei, auf jedem Rechner.
- **Ohne Anspruch kein Start.** Offline, abgemeldet oder ohne Schreibrecht: Der Pull Request wartet, der Grund steht als Wort da.
- **Nur diese Referenzen.** Minimap schreibt von selbst nichts anderes auf GitHub: keine Branches, Labels, Zuweisungen oder Kommentare. Was ein Mensch anklickt, etwa das Label `fastlane` ([workflows/87](../../.scratch/workflows/issues/87-fastlane-markieren.md)), fällt nicht darunter. Es schreibt über die Anmeldung von `gh` und nur, solange ein Autopilot auf Pull Requests eingeschaltet ist.

**Warum.** Nur eine Stelle, die alle Rechner sehen und die genau einen gewinnen lässt, verhindert doppelte Arbeit. Referenzen außerhalb von `refs/heads` und `refs/tags` erscheinen nicht als Branch oder Tag.

**Nachweis.** Am 24. Dezember 2026 im Repository erprobt: Das zweite Anlegen endet mit 422 „Reference already exists“, das Tag-Objekt ist lesbar, nach dem Löschen ist die Referenz weg. GraphQL zeigt diese Referenzen nicht, gelesen wird über `git/matching-refs/…`.

**Verworfen.**

- **Zuweisung oder Label:** nicht unteilbar und ohne Rechner.
- **Übernahme nach Ablauf einer Frist:** Ein schlafender Rechner wacht auf und schreibt weiter; dann arbeiten zwei am selben Branch.
- **Ein eigener Branch je Anspruch:** sichtbar in jeder Branchliste.

**Folgen.**

- Fällt ein Rechner aus, bleibt sein Pull Request liegen, bis ein Mensch ihn freigibt.
- Der Ticket-Autopilot behält seinen Anspruch über den Remote-Branch (ADR 0029).

**Ergänzt am 24. Dezember 2026:** Ein Rechner beansprucht höchstens so viele Pull Requests zugleich, wie „Pull Requests zugleich“ erlaubt, Vorgabe 3; nur die Fastlane geht darüber hinaus (workflows/86).

**Ergänzt am 24. Dezember 2026:** Zwei Umgebungen am selben Repository sehen denselben Anspruch als eigenen. Auf einem Rechner arbeitet darum nur eine von ihnen an einem Pull Request, solange beide offen sind (workflows/88).
