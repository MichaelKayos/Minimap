# Review der Testsuite: Strategie, Architektur, Laufzeit

Stand 18. Dezember 2026, auf `6b987b634`. Die Frage: Unterstützt die Testsuite eine schnelle, von Agenten getriebene Weiterentwicklung, und laufen die schweren Tests in der CI statt auf dem Rechner?

Grundlage: [e2e-teststrategie.md](../e2e-teststrategie.md), [electron-testing.md](../electron-testing.md), ADR 0010, 0022 und 0023, `vitest.config.ts`, `tests/e2e/` samt Läufer, die Workflows unter `.github/workflows/`, die offenen Tickets unter `.scratch/testing/` und die CI-Läufe vom 16. und 17. Dezember (Prüfungen 50210325880 und 50201066342, Electron E2E 50000350955, Flakes 50009872152). Gemessen ist, was eine Zahl trägt; Vermutungen sind als solche markiert. Nichts lief lokal außer `playwright test --list`.

## Ergebnis

Das Fundament ist gut: Schichten mit klarer Regel (der Skill `testing`), Ports mit Conformance-Suites, die auch die Fakes durchlaufen (`conformance.fake.test.ts`), E2E nach Jobs und Journeys mit vier Bedingungen und Größengrenzen, `retries: 0`, ein Flake-Lauf mit Quarantäne-Regel und Lint, `--kern`, `--affected` und Teile nach Zeit, `check:fast` mit `vitest --changed`, Vertragsprüfung unter jeder E2E-Stufe.

Die Schwächen liegen nicht in der Strategie, sondern im Betrieb:

1. Die schweren Läufe liegen beim Agenten auf dem Rechner, nicht in der CI.
2. Rote Nachtläufe bleiben liegen.
3. Die Sicherheitsnetze der Suite (Mindestzahl, Laufzeiten, Zuordnung für `--affected`, Backlog) sind veraltet.
4. Die Unit-Tests laufen in der CI in einem Job.
5. Grüne Läufe sind voller Fehlermeldungen des Hauptprozesses.

## Zahlen

| Was | Wert |
| --- | --- |
| Quelltext | 2809 Dateien `.ts`/`.vue` unter `src/` |
| Vitest | 1701 Testdateien: 571 Hauptprozess, 187 `shared`, 870 Oberfläche (davon 347 `*.node.test.ts`, 31 SSR), 36 Lint, 5 PTY |
| E2E Stufe `fake` | 172 Fälle in 105 Dateien (17 Jobs, 11 Eigenschaften); dazu 8 Dateien `real`, 3 `sprache`, Messungen |
| PR-Lauf gesamt (Wand) | 11 bis 13 min, mit Doku-Erkennung und Abbruch alter Läufe |
| `npm test` mit Coverage, Linux | 305 s (Tests 60 %, Import 15 %, Umgebung 13 %, Transform 7 %) |
| `vitest run`, Windows / macOS | 445 s / 458 s |
| E2E Linux, drei Teile | 144 s, 164 s, 223 s; Stufe `real` 174 s |
| Flake-Lauf Linux | 340 Fälle (fake und web), 5 Durchgänge |

## Befunde

### 1. Die schweren Läufe liegen beim Agenten, nicht in der CI

- `checks.yml` fährt die E2E nur bei bereiten Pull Requests (`!github.event.pull_request.draft`). Ein Pull Request bleibt nach Absprache Entwurf, bis das Inkrement vollständig ist. Während der Arbeit gibt die CI also kein E2E-Signal.
- `AGENTS.md` verlangt vor der Prüfspalte lokal `npm run check` (bis etwa 10 GB) und den parallelen oder vollen E2E-Lauf (je etwa 4 GB und 4 Kerne). Mehrere Agenten zugleich teilen sich damit den Rechner für Arbeit, die die CI ohnehin wiederholt.
- **Empfehlung:** Lokal bleibt die schnelle Schleife: `check:fast` und `run.mjs --affected` (sonst `--kern`), unter drei Minuten. Die CI fährt bei jedem Push, auch auf Entwürfe, die Linux-E2E mit `--affected`; bei bereiten Pull Requests die ganze Stufe. Vor der Prüfspalte zählt der grüne CI-Lauf des Commits, nicht ein lokaler `check`. Ticket [testarchitektur/65](../../.scratch/testarchitektur/issues/65-e2e-bei-jedem-push-und-lokale-schleife.md).
- Was ein Agent aus einem roten Lauf lesen kann, ist heute eine Liste und ein Protokoll. Playwright-Traces zeichnet das Gerüst nicht auf (`harness.mjs` startet kein `context.tracing`). Ein Trace je gescheitertem Fall und ein Skript, das die Fehler eines CI-Laufs samt `error-context.md` holt, machen den Fehler ohne Nachstellen lesbar. Ticket [testarchitektur/73](../../.scratch/testarchitektur/issues/73-traces-und-fehler-aus-der-ci-holen.md).

### 2. Rote Nachtläufe bleiben liegen

- **Flake-Lauf** (17.12., Linux): vier Fälle des Rauchtests im Browser, drei davon in fünf von fünf Durchgängen: `markdown-split.web.mjs` „Teilung bleibt bei 200 Prozent Zoom …“ (Chromium und WebKit, `Error: .split-tools`) und `markdown-table.web.mjs` „Tabellenkopf und Tastaturfokus …“ (WebKit, `toBeFocused`). Das ist kein Wackeln, sondern ein dauerhafter Fehler. Der Rauchtest gilt laut testing/66 nur unter macOS; der Flake-Lauf fährt ihn trotzdem unter Linux. Entweder ist es ein echter Befund oder Lärm, der den Flake-Lauf dauerhaft rot färbt. dateien/47 und dateien/67 nennen die Fälle als bestanden. Ticket [testarchitektur/67](../../.scratch/testarchitektur/issues/67-rauchtest-im-browser-scheitert-unter-linux.md).
- **Nächtliche E2E** (17.12., macOS, Teil 3/3): `jobs/16-minimap-einstellen/knopf-schliessen-beendet.e2e.mjs` scheitert mit „Der absichtlich abgestürzte Hauptprozess wurde nicht beendet.“ Es gab bisher nur diesen einen geplanten Lauf. Ticket [testarchitektur/68](../../.scratch/testarchitektur/issues/68-knopf-schliessen-scheitert-nachts-unter-macos.md).
- Kein Mechanismus macht aus einem roten Nachtlauf Arbeit. Die Quarantäne-Regel setzt voraus, dass jemand die Flake-Liste liest. **Empfehlung:** Ein roter Nachtlauf auf `main` legt ein Ticket an oder ergänzt ein offenes (Fall, System, Meldung, Lauf), das der Autopilot aufgreifen kann. Ticket [testarchitektur/66](../../.scratch/testarchitektur/issues/66-roter-nachtlauf-legt-ticket-an.md).

### 3. Die Sicherheitsnetze sind veraltet

- **Mindestzahl:** `minimumPassed.fake = 131` in `tests/e2e/run.mjs`, berechnet aus 146 Fällen. Heute sind es 172 (`playwright test --list`). 41 Fälle können verschwinden, ohne dass ein Lauf rot wird. Eine Zahl, die man von Hand nachzieht, veraltet mit jeder Journey. **Empfehlung:** Den Lauf gegen die Liste prüfen, die Playwright für dieselbe Auswahl meldet: Jeder gelistete Fall muss bestanden sein. Ticket [testarchitektur/69](../../.scratch/testarchitektur/issues/69-mindestzahl-durch-fallliste-ersetzen.md).
- **Laufzeiten:** `tests/e2e/timings.json` fehlt für 17 der 105 Dateien, darunter alle neun Dateien von Job 17 und neue in 01, 07, 08, 12 und 16. Die Teile laufen ungleich (223 s gegen 144 s). **Empfehlung:** Der Nachtlauf schreibt die Zeiten aus `result.json` fort. Ticket [testarchitektur/70](../../.scratch/testarchitektur/issues/70-laufzeiten-der-e2e-automatisch-nachziehen.md).
- **Zuordnung für `--affected`:** `scripts/lib/e2e-affected.mjs` ist eine handgeschriebene Tabelle von Pfaden zu Jobs. Studio (Job 17, neun Dateien) fehlt; jede Änderung unter `src/*/studio/` fährt die ganze Stufe. Die Tabelle ist sicher (Unbekanntes fährt alles), aber sie wird mit jedem Bereich ungenauer, und Befund 1 macht sie zum Kern der CI. **Empfehlung:** Die Zuordnung nachts aus Daten erzeugen, etwa aus der V8-Coverage des E2E-Baus je Spec-Datei (Test-Impact-Analyse), und die Tabelle nur als Rückfall behalten. Ticket [testarchitektur/71](../../.scratch/testarchitektur/issues/71-affected-zuordnung-aus-daten.md).
- **Backlog:** testing/84, testing/99 und die davon blockierenden Tickets 85 bis 98 verweisen auf `tests/e2e/minimap.e2e.mjs`, die es seit dem Umzug nach Jobs (testing/41 bis 55, ADR 0022) nicht mehr gibt, und zielen auf etwa 46 Fälle. Ein Autopilot, der sie aufgreift, arbeitet gegen die geltende Strategie. Ticket [testarchitektur/74](../../.scratch/testarchitektur/issues/74-alte-e2e-tickets-gegen-adr-0022-pruefen.md).

### 4. Die Unit-Tests laufen in einem Job

- `npm test` braucht unter Linux 305 s, `vitest run` unter Windows 445 s und macOS 458 s, jeweils in einem Job. Der PR-Lauf wartet darauf; der E2E-Strang ist mit etwa vier Minuten je Teil schneller.
- **Empfehlung:** `vitest --shard=<i>/<n>` auf drei Runner, mit `--reporter=blob` und `--merge-reports` in einem Sammeljob, damit `coverage-final.json` für fallow vollständig bleibt. Dasselbe für die Jobs „Plattform“. Erwartet (nicht gemessen): etwa zwei Minuten je Teil. Ticket [testarchitektur/72](../../.scratch/testarchitektur/issues/72-unit-tests-in-der-ci-auf-teile-verteilen.md).

### 5. Grüne Läufe sind voller Fehlermeldungen

- Das Protokoll des Flake-Laufs unter Linux enthält 419 Zeilen `[main:error]`, etwa „Session anhängen … Keine kurze ID für 00000000-0000-4000-8000-000000000009“, dazu `404` im Renderer, bei grünen Fällen. Welche davon ein Fall absichtlich auslöst, steht nirgends.
- Für einen Agenten, der einen roten Lauf liest, ist der echte Fehler darin nicht zu finden, und ein neuer Fehler im Hauptprozess bleibt unbemerkt, solange die Oberfläche stimmt.
- **Empfehlung:** Ein Fehler im Protokoll des Hauptprozesses lässt die Journey scheitern, die ihn ausgelöst hat; eine Journey, die einen Fehler absichtlich auslöst, erwartet ihn ausdrücklich. Ticket [testarchitektur/75](../../.scratch/testarchitektur/issues/75-unerwartete-fehler-lassen-journey-scheitern.md).

## Zweite Reihe

- **Property-based Tests:** Es gibt keine (`fast-check` fehlt). Gute Kandidaten sind Leser fremder oder gespeicherter Daten: Frontmatter und Tracker-Zeilen der Tickets, Session-JSONL, Quoting für die Shell, Pfade. Sie finden Grenzfälle, die weder Mensch noch Agent aufzählt. Ticket [testarchitektur/76](../../.scratch/testarchitektur/issues/76-property-based-tests-fuer-leser.md).
- **Mutationstests:** Stryker läuft nur von Hand, nach der Entscheidung vom 10. Dezember (testing/103). Sobald die Unit-Tests in Teilen laufen, wäre ein nächtlicher, inkrementeller Lauf auf `src/shared` und `src/main/ports` ohne Schwelle ein Trend, der zeigt, ob von Agenten geschriebene Tests etwas prüfen. Eine neue Entscheidung, darum kein Ticket.
- **Coverage-Schwellen:** nur für `src/shared` und `src/main/ports`. Für Änderungen durch Agenten passt eine Schwelle auf die geänderten Zeilen in `quality:change` besser als globale Werte; CRAP über fallow deckt einen Teil davon ab.
- **Struktur der Oberfläche:** Pixelvergleiche gibt es nicht, und das ist richtig so. `toMatchAriaSnapshot` für die Kernansichten wäre robust, für Agenten lesbar und deckt fehlende Namen und Rollen ab, die heute erst beim Finden auffallen.
- **Echtes Warten in Unit-Tests:** 53 Dateien warten mit `setTimeout` (85 Stellen) neben 127 Dateien mit Fake-Timern. Kandidaten für Fake-Timer oder `expect.poll`.
- **Drift der Fakes zu `claude` (nicht geprüft):** Fixtures neuer Claude-Versionen zieht man nach `docs/howto/fixtures-neue-claude-version.md` von Hand nach. Ein nächtlicher Vertragslauf gegen die echte CLI würde zeigen, wann ein Fake veraltet.

## Zielbild

| Wo | Was | Ziel |
| --- | --- | --- |
| Lokal (Agent) | `check:fast`, E2E `--affected` (sonst `--kern`) | unter 3 min, keine schweren Läufe nebeneinander |
| Jeder Push, auch Entwurf | Schnellprüfung, Unit-Tests in Teilen, Linux-E2E `--affected` | unter 8 min |
| Bereiter Pull Request | ganze Linux-E2E, `real`, Rauchtest im Browser bei betroffenen Dateien | Pflicht vor der Prüfspalte |
| Nachts auf `main` | alle Systeme, Flakes, Laufzeiten und Zuordnung fortschreiben, Ticket bei Rot | grün als Regel |

## Tickets

| Ticket | Befund |
| --- | --- |
| [testarchitektur/65](../../.scratch/testarchitektur/issues/65-e2e-bei-jedem-push-und-lokale-schleife.md) | E2E bei jedem Push, lokale Schleife ohne schwere Läufe |
| [testarchitektur/66](../../.scratch/testarchitektur/issues/66-roter-nachtlauf-legt-ticket-an.md) | Roter Nachtlauf legt ein Ticket an |
| [testarchitektur/67](../../.scratch/testarchitektur/issues/67-rauchtest-im-browser-scheitert-unter-linux.md) | Rauchtest im Browser scheitert unter Linux dauerhaft |
| [testarchitektur/68](../../.scratch/testarchitektur/issues/68-knopf-schliessen-scheitert-nachts-unter-macos.md) | „Knopf Schließen“ scheitert nachts unter macOS |
| [testarchitektur/69](../../.scratch/testarchitektur/issues/69-mindestzahl-durch-fallliste-ersetzen.md) | Mindestzahl durch Fallliste ersetzen |
| [testarchitektur/70](../../.scratch/testarchitektur/issues/70-laufzeiten-der-e2e-automatisch-nachziehen.md) | Laufzeiten der E2E automatisch nachziehen |
| [testarchitektur/71](../../.scratch/testarchitektur/issues/71-affected-zuordnung-aus-daten.md) | Zuordnung für `--affected` aus Daten |
| [testarchitektur/72](../../.scratch/testarchitektur/issues/72-unit-tests-in-der-ci-auf-teile-verteilen.md) | Unit-Tests in der CI auf Teile verteilen |
| [testarchitektur/73](../../.scratch/testarchitektur/issues/73-traces-und-fehler-aus-der-ci-holen.md) | Traces und Fehler aus der CI holen |
| [testarchitektur/74](../../.scratch/testarchitektur/issues/74-alte-e2e-tickets-gegen-adr-0022-pruefen.md) | Alte E2E-Tickets gegen ADR 0022 prüfen |
| [testarchitektur/75](../../.scratch/testarchitektur/issues/75-unerwartete-fehler-lassen-journey-scheitern.md) | Unerwartete Fehler lassen die Journey scheitern |
| [testarchitektur/76](../../.scratch/testarchitektur/issues/76-property-based-tests-fuer-leser.md) | Property-based Tests für Leser |
