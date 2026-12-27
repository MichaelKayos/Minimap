# Welle C · R-03 · Wiederanbindung nach Verlust des ConPTY-Helfers

14. Dezember 2026 · [Ausgangsrisiko](zuverlaessigkeit-und-sicherheit.md) · [Terminal 70](../../terminal/issues/70-schreiber-erst-nach-exit-freigeben.md) · [Prüfauftrag](stabilisierung-plan.md)

## Ursache und Gegenprobe

Der [ursprüngliche Windows-Lauf](https://github.com/MichaelKayos/Minimap/actions/runs/49164095327/job/151239593467) meldete den Verlust des Helfers mit drei Terminals und nach 30 Sekunden fehlende neue Attach-Marker. Er enthält keine einzelnen Prozessnachweise. Deshalb bleibt die genaue Ursache dieses historischen Ausfalls offen.

Ein Fehler im Adapter ließ sich auf `ec7f59c3c` reproduzieren. Beim Helfer-Exit prüfte er jede bestätigte Job-PID nur einmal und verwarf sie dann. Während Windows den Job noch abbaut, kann die Wurzel weiter sichtbar sein. Ein sofort gemeldetes `host-lost` ohne Endnachweis führt dann zur bleibenden Schreibsperre. Der bisherige Wiederanbindungsversuch kommt zu früh.

Zwei deterministische Prüfungen im Windows-Adapter schlugen vor der Korrektur fehl. Die alte Implementierung meldete dem noch aktiven zweiten Terminal bereits das Ende ohne Prozessnachweis. Von drei Instanzen meldete nur 12001 die Freigabe. Als die zuvor unlesbare PID 12003 nachweislich endete, blieb die erwartete Folge `[12001, 12003]` aus.

## Korrektur

`src/main/adapters/node-pty/win32/pty.ts` trennt den verlorenen Helfer sofort vom Nachrichtenweg. Neue Helfer können parallel zur Klärung alter Job-PIDs öffnen. `helper-exits.ts` fragt jede belegte Wurzel mit Signal 0 ab. Beim bestätigten Ende (`ESRCH`) bekommt diese PTY genau einmal ihre Meldung mit Prozessnachweis. Eine noch lebende oder nicht lesbare PID wird unabhängig von den übrigen weiter geprüft. Der Abstand wächst bis auf eine Sekunde. Eine Frist erteilt keine Schreibfreigabe. Ohne bestätigte Job-Zuordnung bleibt die bisherige Sperre erhalten. Eine wiederverwendete PID kann die Wiederanbindung verzögern.

Die Prüfungen halten den Prozess nicht offen. `shutdown` räumt alle verbleibenden Prüfungen sofort ab und meldet das Ende ohne Freigabe. Die bestehenden Wartefristen für das Trennen und die App-Beendigung bleiben bestehen. Kein erneutes Senden eines Auftrags, kein Beenden des unabhängigen Claude-Dienstes.

## Nachweise

- 263 Tests in 13 Dateien bestanden mit zwei Vitest-Workern. Dazu gehören die unabhängige Freigabe in der Reihenfolge 12001, 12003, 12002, verweigerte PID-Abfrage, fremde und doppelte Meldungen, verspätete Meldungen nach Abbau, die Schreibsperre bei ungeklärtem Ende, Fensterwechsel, Quit-Drain und Renderer-Wiederanbindung. ESLint der betroffenen Dateien und die E2E-Typprüfung bestanden.
- Windows x64, gezielter Electron-Lauf mit lokalem Ersatz für Claude Code, echter ConPTY und drei Sessions. Der Fall in `tests/e2e/fake/07-terminal-anhaengen.e2e.mjs` bestand in 6,2 Sekunden. `tests/e2e/fixtures/terminal-fixture.cjs` zählt die tatsächlichen Starts und prüft beim nächsten Start die vorherige PID unabhängig vom Hauptprozess. Die Zeit bezieht sich auf den Aufruf zum Beenden des Helfers, der Prüfwert auf den Beginn der neuen Test-PTY.

| Session | Alte PID | Endnachweis beim neuen Start | Neue PID | Neuer Start nach |
|---|---:|---|---:|---:|
| helfer0 | 29620 | ESRCH | 22892 | 1.837 ms |
| helfer1 | 36220 | ESRCH | 41864 | 1.846 ms |
| helfer2 | 42448 | ESRCH | 10688 | 2.057 ms |

Alle drei Kacheln zeigten nach 2.282 ms wieder ihre Terminals. Pro Session genau ein neuer Start, leere Eingabedateien, insgesamt genau ein Hinweis. Der gezielte Lauf ist ein Nachweis für dieselbe Installation. Den Plattformvergleich und die vollständige Paketprüfung führt die gemeinsame Abnahme getrennt.
