# Ereignisse gehören ihrer Erweiterung; Workflows hören auf Ereignisse; Git ist eine feste Kern-Erweiterung

Entschieden am 19. Dezember 2026 vom Nutzer. Plan: [Ereignisse je Erweiterung, Workflows und Git](../../.scratch/architecture/specs/ereignisse-workflows-git.md), Tickets architecture/123 bis 133. Ergänzt [ADR 0027](0027-ereignisse-als-typisierter-strom-mit-journal.md) und [ADR 0021](0021-eine-plugin-api-fuer-kern-und-nutzer.md). Für Git gelten weiter die Grenzen aus ADR 0016, 0017, 0022 bis 0026.

**Ausgangslage.**
- ADR 0027 legt eine geschlossene Liste von Ereignissen des Kerns an einer Stelle fest (`src/shared/contract/events/`). Kern-Erweiterungen erklären darin nichts. Eine Funktion, die zur Erweiterung wird, ließe ihre Ereignisse also im Kern zurück. Das widerspricht der Einheit je Erweiterung (erweiterungen/03).
- Workflow-Auslöser fragen den Zustand selbst ab und laufen neben dem Ereignissystem her.
- Git ist über viele Module des Kerns verteilt und meldet nichts.

**Entscheidung.**

- Eine Kern-Erweiterung erklärt ihre Ereignisse in `definePlugin` (`events`), mit demselben Baustein wie der Kern. Der Katalog ist die Vereinigung aus den Ereignissen des Kerns und denen aller Kern-Erweiterungen. Namen bleiben `<bereich>.<was-geschah>`; der Bereich einer Kern-Erweiterung ist ihre `id`. Nutzer-Erweiterungen bleiben bei `ext.<id>.*` (Q32).
- Eine abgeschaltete Kern-Erweiterung meldet nichts, und ihre Ereignisse fehlen im Katalog zur Laufzeit. Typen und Typenpaket bleiben vollständig.
- Workflows starten und warten auf Ereignisse des Katalogs, mit Filter auf die Nutzlast. Sie fragen dafür keinen Zustand mehr ab. Verpasstes lesen sie über den Cursor nach. Was ohne laufenden Wächter geschah (App zu, kein Fenster der Umgebung), findet ein einmaliger Vergleich des Zustands beim Öffnen der Umgebung. Läufe melden ihre Übergänge als `workflow.*`.
- Git wird die feste Kern-Erweiterung `git` und meldet `git.*`. Fest heißt: Sie erscheint in der Liste der Erweiterungen ohne Schalter.
- Alles andere aus ADR 0027 bleibt: nur zum Lesen, eine Stelle je Ereignis, Kennungen statt Inhalte, Journal mit Cursor, Gegendruck durch Trennen.

**Warum.**
- Eine Funktion samt ihren Ereignissen ist eine Einheit. Sie lässt sich hinzufügen, abschalten und später in den Erweiterungs-Host verschieben, ohne den Kern zu ändern (Q1, Q12).
- Ein Weg statt zwei: Was ein Workflow auslösen kann, kann auch eine Erweiterung oder die CLI abonnieren, und umgekehrt. Das Journal gibt Workflows nach einem Neustart denselben Weg zum Nachlesen; was ohne Wächter geschah, deckt der Vergleich beim Öffnen.
- Git meldet Änderungen aus Zuständen (Wächter), also auch die von Agenten und Terminals. Darauf bauen Workflows, Worktrees und Erweiterungen, ohne rohes Git in die API zu holen (Q21).

**Verworfen.**
- Der zentrale Katalog mit einer Datei je Erweiterung: weniger Umbau, aber die Erweiterung ist dann keine Einheit.
- Ereignis-Auslöser zusätzlich zum Abfragen: Das wären zwei Wege mit verschiedenem Verhalten bei Duplikaten und nach Neustart.
- Git abschaltbar oder mit den Worktrees in einer Erweiterung: Sessions, Autopilot und Workflows bräuchten dann einen Ersatzweg. Die Verwaltung der Worktrees bleibt eigenständig (erweiterungen/08).

**Folgen.**
- `ORIGINS`, `docs/ereignisse.md` und `list_events` werden nach Erweiterung gegliedert.
- Jede neue Kern-Erweiterung beantwortet im Rezept `docs/howto/neue-kern-erweiterung.md` die Frage, welche Ereignisse sie meldet.
- `docs/breaking-changes.md` nennt den Umbau der Auslöser (`trigger.kind`).

**Nachtrag: Eingriffe vor Lauf und Aufgabe** (architecture/136, Dezember 2026).

Ereignisse bleiben nur zum Lesen. Wer vor einem Schritt entscheiden soll, ist ein **Eingreifer**: `workflows.intercept('run' | 'task', handler)`, erklärt in `definePlugin` oder im Manifest unter `intercepts` mit der geschlossenen Menge seiner Gründe. Kern-Erweiterungen melden über ihren Bereich an (`scope.workflows`), Nutzer-Erweiterungen im Haupt-Teil über den Erweiterungs-Host. Der Kern fragt sie der Reihe nach, erst die Kern-Erweiterungen, dann die Nutzer-Erweiterungen, und wartet höchstens 5 s je Eingreifer.

- Lesen erlaubt noch keinen Eingriff: Der Eingreifer einer Nutzer-Erweiterung braucht die Freigabe des Nutzers je Lauf ([ADR 0040](0040-gefilterte-ereignissicht.md), 21. Dezember 2026; vorher galt das Leserecht auch für Eingriffe). Ändern darf ein Eingreifer nur Felder, die der Kern je Art der Aufgabe als Schema erklärt; Rechte, Akteur, Berechtigungsmodus und Pfade außerhalb der Umgebung nie, Grenzen nur enger.
- Fail-closed: Zeitüberschreitung, Absturz und ungültige Antwort halten den Lauf an (`workflow.run-waiting` mit `for: 'interceptor'`). Eine Person prüft erneut oder überspringt den Eingreifer; beides steht im Laufjournal.
- Was ein Eingreifer entschied, ist danach ein Ereignis wie jedes andere, aus dem Prüfpunkt abgeleitet (`rejected` in `workflow.task-ended` und `workflow.run-ended`). Die Regel „eine Stelle je Ereignis“ bleibt.
- Verworfen: Eingriffe über Ereignisse (ein Hörer, der antwortet). Ereignisse kommen nach dem Geschehen, ohne Warten und mit vielen Hörern; ein Veto darin hätte keine Reihenfolge und keinen Ausfall, der den Lauf anhält.
