# E2E-Suite: Messung und Plan (14. Dezember 2026)

Gemessen unter Windows x64, 22 logische Kerne, 38 GB frei, auf dem Stand `d4a32d282` mit den Änderungen aus [199](../issues/36-e2e-rueckmeldung-beschleunigen.md). Zeiten je Datei und Fall liest `node scripts/measure/e2e-timings.mjs [<run-ordner>]` aus den Berichten unter `artifacts/e2e/run-*/`.

## Ausgangslage

`npm run test:e2e` (Build 12 s, danach `tests/e2e/run.mjs`): **20 min 10 s**, 233 Fälle grün, einer übersprungen.

| Stufe | Fälle | Zeit in Fällen |
| --- | --- | --- |
| fake | 227 | 1007 s in 60 Dateien |
| real | 4 | 16 s |
| sprache | 1 | 9 s |
| englisch | 1 | 8 s |

Die Fälle machen 1040 der 1210 s aus. Die übrigen etwa 170 s sind Starts, Abbau und Vorbereitung der vier Stufen. Die erste Stufe teilt sich eine App über alle Dateien. Ein Agent wartet bisher also zwanzig Minuten auf eine Rückmeldung, weil alles nacheinander läuft.

Die langsamsten Dateien: `28-shell-oeffnen` mit 44 s (davon 20 s ein Dauerlasttest „wie yes“), `07-terminal-anhaengen` mit 38 s, `31-workspace-ansichten` mit 37 s, `23-worktrees` mit 36 s, `45-agent-inbox-haertung` mit 35 s und `12-datei-aufs-terminal` mit 34 s. Mindestens acht der 60 Dateien starten die App über `restartApp` neu (07, 09, 22, 22b, 24, 31, 32, 45), weitere wie 14d und 41 prüfen ebenfalls etwas über einen Neustart. Unter den sieben langsamsten Einzelfällen sind drei solche Neustartfälle (14d, 41, 45).

Feste Wartezeiten (`pause`): 67 Stellen mit zusammen 32 s, das sind 3 % der Laufzeit. Sie sind kein Hebel für Geschwindigkeit, nur für Stabilität.

## Umgesetzt (Ticket 199)

| Maßnahme | Vorher | Nachher |
| --- | --- | --- |
| `npm run test:e2e:parallel`: erste Stufe in vier Teilen zugleich (eigene Profile und Apps), daneben die übrigen Stufen, mit Fokus-Emulation | 20 min 10 s | **6:45 bis 7:40** in drei Läufen, alle 233 grün, ein Fall dabei erst einzeln (nur unter Windows mit 22 Kernen gemessen) |
| `npm run test:e2e:kern`: Hauptwege (7 Dateien, 40 Fälle) für die innere Schleife | 20 min 10 s | **2 min 38 s** |
| `--files=07,22b` an `run.mjs`: nur die Dateien zur Änderung | 20 min 10 s | Summe der gewählten Dateien (Tabelle oben) plus Start |

Ohne Fokus-Emulation scheiterten im parallelen Lauf zwei Fälle (`16-popup-ziehen`, `05b-…-suche/07`), die einzeln bestanden. Mehrere Apps auf einem Bildschirm nehmen sich den Fokus des Systems. Mit `Emulation.setFocusEmulationEnabled` (gesetzt von `harness.mjs`, wenn `MINIMAP_E2E_FOCUS_EMULATION=1`) lief der parallele Lauf einmal ganz grün. Im Lauf danach scheiterte `05b-…-suche/07` erneut, das Terminal hing unter Last nicht innerhalb von 20 s an. Der Fall ist also lastempfindlich, nicht nur fokusempfindlich. Deshalb wiederholt `parallel.mjs` gescheiterte Fälle der ersten Stufe danach einzeln, ohne Last und mit echtem Fokus, höchstens fünf. Einzeln grün gilt als „unter Last gescheitert“ und steht in der Ausgabe; einzeln rot bleibt rot. Der serielle Lauf bleibt ohne Emulation, damit er weiter echten Fokus prüft.

Der längste Teil braucht 6:44, der kürzeste 3:38: Playwright teilt nach Fällen, nicht nach Zeit. Eine Aufteilung nach gemessener Dauer würde die Teile ausgleichen und brächte etwa 5 min (Ticket 202).

## Plan für den Rest

1. **Was in Komponenten- oder Store-Tests gehört** ([200](../issues/37-e2e-faelle-in-komponententests.md)): Fälle, die nur Darstellung oder Zustände der Oberfläche prüfen, etwa Breiten, Zähler, Tastaturwege in Listen oder Menüeinträge. Sie brauchen keinen Hauptprozess. Kandidaten nach Laufzeit: `14e-felder-per-tastatur` (10 Fälle), `14b-felder-teilen` (9), `22b-session-baum-menue` (Menüteil), `05c-raster-zwanzig-kacheln` (Zählerfilter). E2E behält je Weg einen Durchstich.
2. **Neustarts bündeln** ([201](../issues/38-e2e-neustarts-buendeln.md)): Die acht Dateien mit Neustart prüfen meist „bleibt nach dem Neustart erhalten“. Mehrere Merkpunkte pro Neustart prüfen, statt je Fall neu zu starten, spart je eingesparten Neustart einige Sekunden; wie viel genau, misst das Ticket.
3. **Teile nach Zeit, betroffene E2E** ([202](../issues/39-e2e-teile-nach-zeit-und-betroffene.md)): die gemessenen Zeiten für ausgeglichene Teile nutzen und aus dem Diff die Spec-Dateien ableiten, deren Bereiche berührt sind (Zuordnung Ordner unter `src/` zu Spec-Dateien). Das ersetzt die Handauswahl von `--files`.
4. **Eine App je Datei**: nicht gemessen, aber abgeschätzt und vorerst verworfen. Im parallelen Lauf brauchte der Teil mit drei Stufen 71 bis 78 s für 33 s in Fällen, also etwa 13 s je Start einer App. Über 60 Dateien wären das rund 13 Minuten mehr. Erst ein deutlich billigerer Start würde das ändern. Saubere Ausgangszustände je Datei sichern weiter `openProject` und die Fixtures.
5. **Rauchstufe**: `test:e2e:kern` ist diese Stufe. Die Liste steht in `scripts/lib/e2e-plan.mjs` (`KERN`).
