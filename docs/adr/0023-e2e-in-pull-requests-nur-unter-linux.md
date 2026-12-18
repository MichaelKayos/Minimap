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
