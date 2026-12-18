# 02: Zweite E2E-Stufe: echte Plattform, nachgebautes `claude` (Arbeitspaket 2.5)

**Früher:** `technik/22`, davor `architektur/18`

**What to build:** Ein kleines Programm namens `claude` (unter Windows `claude.exe`) liegt im `PATH` des Testlaufs und antwortet wie die CLI. So laufen Auflösen, Starten und PTY durch den echten Code, ohne dass ein Port ersetzt ist. Heute ersetzt E2E die ganze Plattform; die Wege zum Prozess, die sich unter macOS und Windows unterscheiden, prüft kein Test. Bezug: [Plan](../../../docs/review/spec.md), Phase 2, Arbeitspaket 2.5.

**Blocked by:** [architecture/10](../../architecture/issues/10-umgebung-einmal-aufloesen.md), [architecture/12](../../architecture/issues/12-zusammenbau-an-einer-stelle.md)

**Status:** ready-for-human

- [x] Ein nachgebautes `claude` antwortet auf die Aufrufe, die der Adapter aus [18](../../architecture/issues/09-claude-cli-als-adapter.md) macht, nach den aufgezeichneten Beispielausgaben
- [ ] Ein E2E-Fall je System startet eine Session und hängt sich an, ohne dass ein Port ersetzt ist

## Comments

- Die heutigen Hilfen `tests/e2e/fake-claude-prompt.cjs` und `terminal-fixture.cjs` sind ein Anfang für die Antworten in der PTY.
- Unter Windows muss es eine echte `.exe` sein, wenn der Fall `claude.exe` prüfen soll; für `claude.cmd` reicht eine Batch-Datei. Beide Fälle gehören dazu (Befund D5).
- Der Fall unter macOS lässt sich nur auf einem Mac oder in der CI prüfen; die CI läuft im Repository noch nicht (Ticket [06](../../infrastructure/issues/03-ci-bei-push-und-pull-request.md)).
- **Umgesetzt (4. Dezember 2026):** `tests/fake-claude/claude.cjs` ist das nachgebaute `claude`: `agents --json [--all]`, `attach --help`, `--bg …`, `attach <ID>` (farbige Zeile, „Bereit.“, Eingaben in `fake-input-<ID>`), `stop`, `rm`; die Texte kommen aus `src/main/adapters/claude-cli/samples/2.1.336/`, der Zustand liegt unter `CLAUDE_CONFIG_DIR` (`fake-agents.json`, `jobs/<ID>/state.json`), jeder Aufruf steht in `fake-calls.jsonl`. Unbekanntes endet mit Exit 2. `tests/fake-claude/install.mjs` legt es ab wie eine Installation: unter Windows `claude.cmd` von npm mit `node_modules/@anthropic-ai/claude-code/cli.js` (so läuft auch der Weg aus Ticket architecture/06), unter macOS ein ausführbares `claude`.
- **Zweite Stufe:** eigener Bau `tests/e2e/electron.vite.real.config.ts` → `out-e2e-real/` mit `tests/e2e/main-real.ts`, das `compose(hostParts())` aufruft wie `src/main/index.ts`; kein Port ist ersetzt. (Ein zweiter Einstieg im selben Bau ging nicht: Die geteilten Teile landeten in einem Chunk, und der Pfad zur Oberfläche stimmte nicht mehr.) `npm run test:e2e` läuft jetzt in zwei Stufen, je mit eigenem Testprofil; für die zweite steht das nachgebaute `claude` vorn im `PATH`. `node tests/e2e/run.mjs --real-only` führt nur sie aus. Fall `tests/e2e/real/start.e2e.mjs`: Prüfung beim Start über das nachgebaute Programm; Umgebung öffnen, „Neue Session“, `claude --bg` über Pipes, `claude attach` in der echten PTY, Ausgabe im Terminal, getipptes „hallo“ kommt im Programm an.
- **Geprüft:** `tests/fake-claude/claude.test.ts` (der echte Adapter liest die Antworten: Prüfung beim Start, Start, Liste, Stopp, Entfernen); `npm run typecheck`, `npm run lint` grün; `npm test` 667 bestanden, 7 übersprungen; `npm run test:e2e`: erste Stufe 59/59, zweite 2/2 unter Windows.
- **Offen:** Der Fall unter macOS (zweites Kriterium) ist nicht gelaufen: kein Mac, und CI startet keine Läufe ([06](../../infrastructure/issues/03-ci-bei-push-und-pull-request.md)). Dort hängt er auch davon ab, dass die Login-Shell den Ordner vorn im `PATH` behält. `claude.exe` als echtes Programm prüft die Stufe nicht; dafür bräuchte es eine gebaute `.exe` (Befund D5 ist mit `claude.cmd` abgedeckt).
- Gebündelt (6. Dezember 2026): Die Prüfung unter macOS ist Teil der [macOS-Abnahme in einer Sitzung](05-macos-abnahme-in-einer-sitzung.md) und wird hier abgehakt.
