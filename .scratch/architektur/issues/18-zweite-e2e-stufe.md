# 18: Zweite E2E-Stufe: echte Plattform, nachgebautes `claude` (Arbeitspaket 2.5)

**What to build:** Ein kleines Programm namens `claude` (unter Windows `claude.exe`) liegt im `PATH` des Testlaufs und antwortet wie die CLI. So laufen Auflösen, Starten und PTY durch den echten Code, ohne dass ein Port ersetzt ist. Heute ersetzt E2E die ganze Plattform; die Wege zum Prozess, die sich unter macOS und Windows unterscheiden, prüft kein Test. Bezug: [Plan](../../../docs/review/spec.md), Phase 2, Arbeitspaket 2.5.

**Blocked by:** [15](15-umgebung-einmal-aufloesen.md), [17](17-zusammenbau-an-einer-stelle.md)

**Status:** ready-for-agent

- [ ] Ein nachgebautes `claude` antwortet auf die Aufrufe, die der Adapter aus [14](14-claude-cli-als-adapter.md) macht, nach den aufgezeichneten Beispielausgaben
- [ ] Ein E2E-Fall je System startet eine Session und hängt sich an, ohne dass ein Port ersetzt ist

## Comments

- Die heutigen Hilfen `tests/e2e/fake-claude-prompt.cjs` und `terminal-fixture.cjs` sind ein Anfang für die Antworten in der PTY.
- Unter Windows muss es eine echte `.exe` sein, wenn der Fall `claude.exe` prüfen soll; für `claude.cmd` reicht eine Batch-Datei. Beide Fälle gehören dazu (Befund D5).
- Der Fall unter macOS lässt sich nur auf einem Mac oder in der CI prüfen; die CI läuft im Repository noch nicht (Ticket [02](02-ci-bei-push-und-pull-request.md)).
