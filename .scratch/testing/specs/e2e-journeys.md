# E2E-Suite nach Jobs: Journeys statt Einzelfälle

Stand: 14. Dezember 2026, aus der Grilling-Session vom selben Tag. Die Strategie mit allen Regeln steht in [docs/e2e-teststrategie.md](../../../docs/e2e-teststrategie.md), das Rezept in [docs/howto/e2e-journey.md](../../../docs/howto/e2e-journey.md). Dieser Plan nennt nur Reihenfolge, Tickets und die Entscheidungen der Session.

## Ziel

Die 221 Fälle unter `tests/e2e/fake/` werden zu Journeys, gruppiert nach zwölf Jobs. Jede Journey prüft einen Weg des Nutzers über echte Grenzen (Fenster, IPC, Dateisystem, PTY). Was keine Grenze überquert, wandert zu den Unit- und Komponententests. Die Coverage bleibt deren Sache.

## Entscheidungen

1. Zwölf Jobs wie im Katalog der Strategie. Schutz ist kein eigener Job; die Journeys dazu liegen in den Jobs 03 und 04.
2. Der `describe` heißt `<Job> › <Use Case>`, die Journey heißt nach ihrem sichtbaren Ergebnis. Die Ich-Form steht nur in `job.md`.
3. `byRole(rolle, name)` in `harness.mjs` ist in Journeys Pflicht. CSS und XPath nur mit dem Kommentar `// ohne Namen: …`. Eine ESLint-Regel für `tests/e2e/jobs/**` prüft beides.
4. Eine App und ein Profil je Stufe. Jede Journey stellt ihre Ausgangslage selbst her und räumt danach auf.
5. Job, Use Case und Journey kommen ins Glossar (Abschnitt „Für Entwickler“). ADR 0022: „E2E prüft Journeys nach Jobs, nicht Coverage“.
6. Nordlicht bleibt das einzige Beispielprojekt. Was ein Job zusätzlich braucht, liegt in `jobs/<NN>-<job>/ausgangslage.mjs`.
7. Die Hilfen aus `fake/support/` ziehen nach `tests/e2e/support/`. Eine Journey hat 120 s. `test.fixme` ist nur mit Ticketnummer erlaubt, eine Lint-Regel prüft das.
8. Prüfungen ohne Auslöser durch den Nutzer kommen nach `tests/e2e/eigenschaften/` und laufen weiter in der Stufe `fake`.
9. README-Bilder entstehen mit `readmeShot(name)` in den Journeys.
10. Je Use Case eine Journey für den Hauptweg und höchstens drei Abzweige. Eine Journey hat höchstens zwölf Schritte.
11. Jedes Ticket eines Jobs führt eine Bestandstabelle (Fall → 1 Journey / 2 nach unten / 3 streichen → Ziel). Die Tests für Kategorie 2 schreibt es selbst, bevor es die alten Fälle löscht.
12. Die Agenten schneiden die Use Cases selbst, geprüft wird in der Prüfspalte. Ausnahme ist der Pilot (Job 05): Er hält nach `job.md` an, bis der Nutzer zustimmt.
13. `--shard=i/3` bleibt. `minimumPassed.fake` ist eine Untergrenze mit 10 % Puffer: Jedes Ticket setzt sie auf 90 % der im Lauf bestandenen Fälle und Journeys, 55 legt die endgültige fest. Weil jedes Ticket `run.mjs` ändert, werden die Tickets nacheinander gemergt.
14. Budget: Die Stufe `fake` dauert am Ende höchstens 10 % länger als der Grundwert aus 41.
15. `real/start.e2e.mjs` bleibt eine Datei und bekommt nur neue Titel und Schritte. `sprache/` und `messen/` bleiben unverändert.

## Wellen

| Welle | Tickets | Parallel |
| --- | --- | --- |
| 1 | [205 Gerüst](../issues/41-e2e-geruest-fuer-journeys.md) | allein |
| 2 | [206 Pilot: Job 05 Agenten Kontext geben](../issues/42-e2e-job-05-agenten-kontext-geben.md) | allein, hält nach `job.md` an |
| 3 | 207 bis 217: die übrigen elf Jobs | höchstens drei Writer zugleich, je ein eigener Worktree; Tickets, die gemeinsame Hilfen ändern, werden nacheinander gemergt |
| 4 | [218 Eigenschaften](../issues/54-e2e-eigenschaften-ohne-ausloeser.md) | allein |
| 5 | [219 Abschluss](../issues/55-e2e-abschluss-der-migration.md) | allein |

Tickets der dritten Welle: [207](../issues/43-e2e-job-01-projekt-aufnehmen.md), [208](../issues/44-e2e-job-02-sehen-wo-ich-gebraucht-werde.md), [209](../issues/45-e2e-job-03-mit-einer-session-arbeiten.md), [210](../issues/46-e2e-job-04-projektdateien-lesen-und-aendern.md), [211](../issues/47-e2e-job-06-nebeneinander-arbeiten.md), [212](../issues/48-e2e-job-07-backlog-steuern.md), [213](../issues/49-e2e-job-08-parallel-in-worktrees-arbeiten.md), [214](../issues/50-e2e-job-09-agenten-koordinieren.md), [215](../issues/51-e2e-job-10-etwas-finden.md), [216](../issues/52-e2e-job-11-eine-shell-nutzen.md), [217](../issues/53-e2e-job-12-nichts-verlieren.md).
