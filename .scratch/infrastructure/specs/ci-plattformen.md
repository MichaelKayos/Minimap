# CI nach Plattformen: robuste E2E unter Linux, Plattformtests je System

Folgt auf CI-Tempo (`ci-tempo.md`). Entscheidung: [ADR 0023](../../../docs/adr/0023-e2e-in-pull-requests-nur-unter-linux.md).

## Befund (15.12.2026)

- Pull Request MichaelKayos/Minimap#78 blieb dreimal rot, ohne dass ein Test scheiterte: Je zwei macOS-Jobs bekamen keinen Runner („The job was not acquired by Runner of type hosted even after multiple attempts“) und brachen ohne einen Schritt ab. Auf `main` war seit dem Vorabend kein Lauf von „Prüfungen“ grün.
- Je Pull Request liefen neun macOS-Jobs (ESLint/Unit/fallow, Node 26, Testbuild, drei Fake-Teile, weitere Stufen, Screenshots, Paket). Fünf macOS-Runner teilen sich alle Branches; gleichzeitig standen fünf E2E-Läufe anderer Branches an.
- Die Fake-Stufe ersetzt Plattform, `claude` und Terminal. Weichen nach dem System in der E2E-Suite: sieben Fälle nur unter Windows (Kürzel aus dem Terminal, je ein Fall in „Session öffnen und tippen“ und „Wenn das Anhängen scheitert“, Einfügen aus der Zwischenablage, ConPTY-Start in `real`, zwei Pixelprüfungen der Browser-Ansicht), drei nur unter macOS (WebGL in 20 Kacheln, F1 über das Menü, Cmd+C), dazu Weichen für Tasten, Pfad-Quoting, die Beenden-Frage unter Windows und Zeitgrenzen.

## Entscheidungen (Nutzer, 15.12.2026)

1. Je Pull Request: Linux mit Schnellprüfung, ESLint, Coverage, fallow, PTY, Browser und der ganzen E2E-Suite in drei Teilen samt weiteren Stufen und Paket; macOS und Windows je genau ein Job „Plattform“ mit Unit- und Komponententests, PTY-Konformität, Paket und Paketstart.
2. Fälle der E2E-Suite, die nur unter einem System laufen, wandern in Unit-, Komponenten- oder PTY-Tests; die Weichen `isMac`/`isWindows` verlassen die Journeys, die Tastenbelegung je System prüft ein Unit-Test der Kürzeltabelle. Die Pixelprüfungen der Browser-Ansicht bleiben als Stufe `real` im nächtlichen Lauf. Gebaut erst, wenn die Journeys (testing/41–60, Pull Request MichaelKayos/Minimap#73) auf `main` sind: testing/64.
3. Die ganze E2E-Suite unter macOS und Windows nachts auf `main` und bei einem Pull Request mit dem Label `alle-systeme`.
4. README-Screenshots nur unter macOS außerhalb von Pull Requests.
5. Erst CI-Tempo (MichaelKayos/Minimap#78) mergen, dieser Umbau auf eigenem Branch `feature/ci-plattformen`, danach die Journeys.

Nachtrag 15.12.2026 (erster Lauf, Pull Request MichaelKayos/Minimap#83): Der Rauchtest im Browser bleibt im Plattform-Job unter macOS statt unter Linux; unter Linux scheiterten drei Fälle an Layout und Fokus (testarchitektur/23). Weiter ein macOS-Job je Pull Request. Zwei Bildfälle der Stufe `real` überspringen Linux (testarchitektur/22).

## Tickets

- 22: Workflows nach Entscheidung 1, 3 und 4, Flake-Lauf auch unter Linux, Doku und ADR.
- testing/64: Plattformfälle aus den Journeys nach Entscheidung 2.
- testarchitektur/22: Bildaufnahme der Design-Studio-Ansicht unter Linux.
- testarchitektur/23: Rauchtest im Browser unter Linux.
