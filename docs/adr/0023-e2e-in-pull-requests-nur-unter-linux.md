# E2E in Pull Requests nur unter Linux, je System ein Plattform-Job

Folgt auf die Spec CI-Tempo (`.scratch/infrastructure/specs/ci-tempo.md`). GitHub stellt dem Repository fünf macOS-Runner, die sich alle Branches teilen. Mit neun macOS-Jobs je Pull Request warteten Jobs oft ohne Runner bis zum Abbruch, ohne einen Schritt zu laufen; der Pull Request blieb rot, obwohl kein Test gescheitert war.

## Entscheidung

Die E2E-Suite läuft bei Pull Requests nur unter Linux. Ihre Fake-Stufe ersetzt Plattform, `claude` und Terminal (`tests/fakes/platform.ts`, `terminal-fixture.cjs`) und prüft auf jedem System dasselbe Verhalten der Oberfläche. Linux-Runner gibt es reichlich.

Was ein System eigen hat (Pfade und ihr Quoting, Tastenbelegung, Prozessbaum, ConPTY, Fenster, Paket), prüfen Unit-, Komponenten- und PTY-Tests. Sie laufen unter macOS und Windows in genau einem Job „Plattform“ je System, zusammen mit dem Bau des Pakets und seinem Start. Auch der Rauchtest im Browser (`test:web`) misst Schrift und Layout des Systems und läuft darum unter macOS; unter Linux brach eine Leiste bei 200 % Zoom um (testarchitektur/23). Seit infrastructure/23 läuft er nachts und mit dem Label `alle-systeme`, nicht mehr in jedem Pull Request. ESLint, Coverage, fallow mit Coverage und der Lauf unter Node 26 ziehen nach Linux.

Unter macOS und Windows läuft die ganze E2E-Suite nachts auf `main`, von Hand und bei einem Pull Request mit dem Label `alle-systeme`. Die README-Screenshots entstehen nur unter macOS im nächtlichen Lauf. Der nächtliche Flake-Lauf misst auch Linux.

## Folgen

- Je Pull Request braucht die CI einen macOS-Job statt neun.
- Eine Regression, die nur unter macOS oder Windows auftritt und die kein Unit-, Komponenten- oder PTY-Test abdeckt, fällt erst in der Nacht auf. Wer Terminal, Pfade, Fenster oder Paket eines Systems ändert, setzt das Label `alle-systeme`.
- Fälle der E2E-Suite, die nur unter Windows oder macOS laufen, wandern in Unit-, Komponenten- oder PTY-Tests (testing/64); in Journeys stehen keine Weichen nach dem System mehr.
- Linux ist für Minimap experimentell. Ein Fehler nur unter Linux hält einen Pull Request trotzdem an; behoben wird er dort, wo er liegt: im Test, wenn er die Umgebung betrifft, sonst in der App.
- Coverage und CRAP misst die CI unter Linux; Zweige nur für Windows oder macOS zählen dort als nicht abgedeckt.

## Nachtrag: schonende Pipeline (infrastructure/23)

Nach einem Review der Läufe vom 11. bis 16.12.2026: Ein bereiter Push kostete unter macOS etwa 24 Minuten, davon 11 für `test:web`; `npm test` lief viermal mit Coverage, die Schnellprüfung zweimal, und jeder Push auf `main` startete macOS und Windows. Darum:

- Der Plattform-Job eines Pull Requests prüft unter macOS und Windows Unit- und Komponententests ohne Coverage, PTY und Paket, ohne `test:web`. Beim Push auf `main` startet er nicht; nachts läuft er auf `main` (checks.yml, 00:41 UTC) und füllt dabei die Caches.
- `test:web` läuft nachts, von Hand mit `systeme: alle` und mit dem Label `alle-systeme` (electron-e2e.yml).
- Ein Job „CI grün“ fasst die Linux-Prüfungen und die Linux-E2E zusammen und ist die Pflichtprüfung im Ruleset von `main`. macOS und Windows beraten: Ihr Rot hält den Merge nicht technisch an, verlangt aber dieselbe Klärung wie bisher.
- Pull Requests, die nur Doku ändern, bekommen nur die Schnellprüfung.
- Ein roter Lauf, dessen rote Jobs alle ohne Runner blieben, startet einmal neu (nachstarten.yml). Testfehler nie.

## Nachtrag 2026-12-18: E2E auch im Entwurf, lokal die schnelle Schleife (testarchitektur/65)

Aus dem Review der Testsuite (`docs/review/testsuite-review-2026-12-18.md`, Befund 1): Pull Requests bleiben bis zum vollen Inkrement Entwurf, und die E2E lief nur bei bereiten. Agenten fuhren darum vor der Prüfspalte lokal `npm run check` (bis 10 GB) und die ganze E2E. Entscheidung des Nutzers: Die schweren Läufe kommen aus der CI.

- Jeder Push auf einen Entwurf startet „E2E (Linux)“ mit `auswahl: affected`: nur die Spec-Dateien der Fake-Stufe, die der Diff gegen `origin/<Basis>` berührt (Zuordnung wie `run.mjs --affected`), ohne Treffer der Kern, bei Unbekanntem (`src/main/`, `src/shared/`, Harness) die ganze Stufe. Der Testbuild wählt einmal und legt die Zahl der Teile nach der gemessenen Zeit fest (etwa 160 s je Teil, höchstens drei, nie mehr Teile als Dateien; `scripts/quality/e2e-auswahl.mjs`).
- Im Entwurf laufen `real`, `sprache`, `englisch`, das Paket sowie macOS und Windows nicht: Sie kosten je Push die meisten Minuten (Paket und weitere Stufen zusammen gut die Hälfte eines bereiten Laufs, siehe Tabelle) und prüfen selten, was ein einzelner Commit eines Inkrements ändert. Ein bereiter Pull Request fährt weiter alles; vor dem Merge ist damit jede Stufe einmal gelaufen.
- „CI grün“ schließt damit auch im Entwurf eine E2E ein. Vor der Prüfspalte zählt der grüne CI-Lauf des Commits; lokal genügen `npm run check:fast`, `node tests/e2e/run.mjs --affected` und `npm run quality:change`, `npm run check` nur auf Verlangen oder ohne CI (AGENTS.md, „Closing implementation tickets“ in `docs/agents/issue-tracker.md`).

Kosten je Push in Runner-Minuten unter Linux, geschätzt aus den Laufzeiten (Einrichtung eines Jobs etwa 1 min, `build:e2e` etwa 1 min, ein Drittel der Fake-Stufe etwa 3 min samt Einrichtung, `timings.json`: ganze Stufe 477 s, Kern etwa 140 s; GitHub rechnet je Job auf volle Minuten auf):

| Fall | Jobs | Runner-Minuten |
| --- | --- | --- |
| Entwurf, Diff trifft wenige Specs oder keine (Kern) | Testbuild, 1 Teil | etwa 5 |
| Entwurf, Diff trifft viele Specs (etwa Sessions: 30 Dateien, 2 Teile) | Testbuild, 2 Teile | etwa 8 |
| Entwurf, Diff in `src/main/`, `src/shared/` oder Harness (ganze Stufe) | Testbuild, 3 Teile | etwa 11 |
| bereit (unverändert) | Testbuild, 3 Teile, weitere Stufen, Paket | etwa 25 |

Die Auswahl gilt dem ganzen Diff des Pull Requests gegen die Basis, nicht dem einzelnen Push: Berührt ein Entwurf einmal `src/main/`, `src/shared/`, `scripts/lib/` oder einen unbekannten Pfad, fährt jeder weitere Push die ganze Stufe. Für Inkrement-Pull-Requests, die lange Entwurf bleiben, ist darum die Zeile mit etwa 11 Minuten der erwartete Fall, ein Teil eher die Ausnahme kleiner Änderungen an der Oberfläche. Vorher kostete ein Entwurf 0 E2E-Minuten. Ein Entwurf mit zehn Pushes kostet danach etwa 50 bis 110 Runner-Minuten mehr, bei einem Inkrement eher 110; dafür entfallen am Rechner die lokalen Läufe von `npm run check` und der ganzen E2E (bis 10 GB Speicher, etwa 20 min). Die Wanduhr wächst je Push um Testbuild und einen Teil, etwa 5 min nach der Schnellprüfung, neben den Unit-Tests. Ein neuer Push bricht den Lauf des alten Stands ab (`concurrency` in `checks.yml`); abgebrochene Läufe zählen nur bis zum Abbruch. Die Zahlen sind eine Schätzung: Sie werden an drei Pull Requests (je ein Fall der Tabelle) aus den Laufzeiten der Jobs nachgemessen und hier ersetzt.

## Nachtrag 2026-12-23: Teststufen

Gemessen kostet ein Push auf einen Entwurf rund 90 Runner-Minuten, ein bereiter PR 133 bis 157. Der Nutzer hat darum gestufte Suites beschlossen; Plan, Messwerte und Tickets stehen in [Teststufen](../../.scratch/testarchitektur/specs/teststufen.md). Umgesetzt mit testarchitektur/99 bis 106; wo der Stand darüber anderes sagt, gilt dieser Nachtrag.

- Ein Entwurf fährt das erste Tor samt ESLint für geänderte Dateien, Build und PTY, die betroffenen Unit-Tests ohne Coverage und die betroffene E2E in höchstens zwei Teilen. Sein Tor heißt „Entwurf grün“ und gibt keinen Merge frei; Kriterien eines Tickets darf es belegen.
- Ein PR nur mit Doku prüft Format und die Tests, die Doku, Tickets oder Akten lesen, sonst nichts.
- Ein bereiter PR läuft nur unter Linux. Windows und macOS starten bei Änderungen an Abhängigkeiten, Paketbau, nativem Code oder Terminal, und dann nur mit den Tests, die vom System abhängen, PTY und Paket.
- Ein geplanter Lauf je Nacht (electron-e2e.yml), nur bei neuem Stand von `main`, ersetzt die drei bisherigen. Ein Push auf `main` fährt weder die Probe „Entfernen“ noch Node 26; beide laufen nachts.
- Die vollen Unit-Tests unter Windows und macOS und der Flake-Lauf laufen wöchentlich, die Unit-Tests zusätzlich vor einem Release. Ein Fehler, den nur ein nicht als plattformabhängig erkannter Test zeigt, fällt damit bis zu eine Woche später auf.
- `CI grün` ist entgegen dem Nachtrag zu infrastructure/23 bisher keine Pflichtprüfung im Ruleset von `main`. Das soll es werden (testarchitektur/107).
- Stryker läuft nachts, ohne Schwelle (testarchitektur/106). Das löst die Festlegung „nicht in der CI“ aus testing/103 ab.
