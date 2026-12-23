# Entwicklungsmetriken

`npm run metriken -- [--wochen=<1–26>] [--repo=<besitzer>/<repo>]` liest Pull Requests, CI-Läufe und Releases über die GitHub CLI sowie Bug-Tickets aus dem Git-Verlauf. Der Befehl ändert nichts auf GitHub. Er schreibt `dist/metriken/metriken.md` und `metriken.json` (Felder: `Report` in `scripts/lib/metriken.d.mts`). Der Workflow „Entwicklungsmetriken“ läuft montags und von Hand; die Tabelle steht in seiner Zusammenfassung, die Dateien im Artefakt `metriken`.

Bis auf die Coverage rechnet jeder Aufruf den Verlauf neu aus den Quellen. Wochen beginnen montags um 00:00 UTC, die laufende ist unvollständig.

## Definitionen

| Metrik | So gemessen | Grenze |
| --- | --- | --- |
| Durchsatz | Gemergte PRs, nach Merge-Zeitpunkt | PRs sind verschieden groß |
| Cycle Time | Erster Commit, spätestens Eröffnung, bis Merge | Gestapelte Branches erben alte Commits (länger), ein Rebase verdeckt den Anfang (kürzer) |
| PR Cycle Time | Eröffnung bis Merge | Entwürfe zählen ab ihrer Eröffnung |
| Review-Zeit | Letztes „bereit zum Review“ bis Merge | Fehlt bei PRs, die nie Entwurf waren |
| Arbeitszeit-Anteil (Value-Added Time vs Wait Time) | Zeit in `stage:ideation` bis `stage:in-development` gegen `stage:in-review` und `blocked` | Obergrenze: Nächte und Pausen in einer aktiven Stufe zählen als Arbeit. Erst seit den Stufen-Labels, nur PRs mit Stufe |
| CI Build Time | Dauer grüner Läufe von „Prüfungen“, getrennt nach `main` und PRs | In PRs samt Wartezeit auf Runner für macOS und Windows |
| CI-Fehlerrate in PRs | Rote Läufe je rotem oder grünem Lauf | Abgebrochene Läufe zählen nicht; ein Neustart ersetzt das Ergebnis |
| Change Failure Rate | Anteil der Pushes auf `main`, deren Lauf rot endet | Zeigt rote Builds, keine Fehler bei Nutzern |
| Wiederherstellung (Mean Time to Recover) | Ende des ersten roten bis Ende des nächsten grünen Laufs auf `main` | Median statt Mittelwert; ein offener Ausfall zählt erst nach seinem Ende |
| main grün | Zeitanteil ohne solchen Ausfall | Ersatz für Uptime, keine Verfügbarkeit der App |
| Deployment Frequency | Veröffentlichte Releases, Betas eingeschlossen | Auf GitHub gelöschte Releases fehlen |
| Neue Defekte | Tickets mit `**Type:** bug` nach Anlage in Git | Zählt gemeldete, nicht vorhandene Fehler |
| Test Coverage | Ausgeführte Anweisungen, letzter Lauf auf `main` je Woche | Verlauf erst ab Einführung, Artefakte bleiben 90 Tage |

Nicht gemessen werden **Uptime** (Desktop-App ohne Dienst) und die **Fehlerrate im Betrieb** (keine Telemetrie).

Die Zahlen beschreiben den Ablauf des Projekts, nicht die Leistung Einzelner; der Bericht nennt darum keine Personen.

<!-- Probe testarchitektur/99, wird nicht gemergt. -->
