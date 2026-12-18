---
stage: build
---

# 67: Terminalleistung in kontrollierten und echten Läufen messen

**What to build:** Eine reproduzierbare Basislinie misst Eingabe, Ausgabe und Speicher bei kontrollierter Last sowie echter Claude-Arbeit auf den Zielplattformen.

**Type:** research

**Status:** ready-for-human

Priorität P2. [Bestätigter Plan](../../terminal/research/terminal-session-p2-leistung-und-aufmerksamkeit.md).

## Entwurf

Den historischen Linux-Versuch aus `terminal/51`, kontrollierte Last im App-Pfad und echte Claude-Arbeit getrennt ausweisen. Vorhandene Scripts, Fake-E2E-Flood und Diagnosepfade nutzen. Hardware, OS, Paket, CLI, Renderer und Profil festhalten. Ergebnis ist eine Entscheidungsvorlage für `terminal/68`.

## Abnahmekriterien

- [ ] Für 1, 5 und 10 Terminals sind Leerlauf, Burst und kontrollierte Dauerlast belegt. Windows x64, macOS Apple Silicon und ein Linux-Smoke sind getrennt ausgewiesen.
- [ ] Angebotener Durchsatz, verarbeitete Ausgabe, Backlog und Speicher werden neben Tastendruck bis sichtbarem Echo getrennt gemessen. Median und p95 erfassen. p99 mit ausgewiesener Stichprobe, sofern ausreichend Daten vorliegen.
- [x] Die Auswertung nennt beobachteten Verlust, eine Latenz- oder Speicherabweichung oder das Einhalten des vereinbarten Budgets. Sie hält ausdrücklich fest, ob ein interner ACK-Pilot gerechtfertigt ist.

## Comments

- 2026-12-11, aus dem bestätigten Grilling zur technischen Terminal- und Session-Integration. Die bestehende Oberfläche ist der Abnahmestand.

- 2026-12-11, Teilbefund als eigener Messstrang auf Basis `10cf78cf` (Produktcode unverändert in `03a2dd46`), Windows 11 Pro x64 10.0.26300, Core Ultra 9 185H, Testbau mit Electron und parallelen Entwicklungsprüfungen. Fake-Electron, drei Sessions mit je 5 MiB: Ende in allen drei Puffern sichtbar, 4,359 s, IPC-Echo Median 43 ms, Maximum 154 ms, Main-Event-Loop p99 25 ms. Der Fall misst keine vollständige Ausgabebilanz. Reale ConPTY-Strecke mit nachgebautem Claude-Code-Echo: Taste bis gemaltes Zeichen bei Leerlauf Median 63,2 ms/p95 245,1 ms, mit separater Shell-Flut 43,8/134,5 ms (je n=80, kein p99). Der Shell-Messpunkt fand das aktive Terminal nicht und ist verworfen. Die Folge wurde nach 15 s von der Testhülle beendet. Ein einzelner Level und zwei Wiederholungen mit Nebenlast reichen nicht zur Ursachen-Zuordnung. Kein belegter Attach-Rückstau. Gepaarte Windows- und macOS-Paketprofile mit 1/5/10 Terminals, echte Claude-Arbeit, Speicher-/Rückstandsmetriken und Linux-Smoke bleiben offen.

- 2026-12-11, ergänzender Windows-Teillauf der integrierten Shell. Fake Electron mit ConPTY, 15 s Dauerstrom, Echo p95 82 ms bei 48 Antworten. Beobachteter Renderer-Arbeitssatz 148,3 bis 206,2 MiB; Ctrl+C bis zum Ende der Flut 71 ms. Dieser Fall misst die bestehende Shell-Bremse. Er begründet keinen Attach-ACK-Pilot.

## Windows-x64-Paketmessung auf `4b0781fb`

Windows 11 Pro x64 10.0.26300, Core Ultra 9 185H (22 logische Prozessoren, 64 GB RAM), Electron 45.7.0, mitgeliefertes ConPTY und node-pty 1.2.0-beta.19. Windows zeichnet xterm im DOM. Auflösung für den Vergleich 1920 × 1080 bei Skalierungsfaktor 1. Pro App-Start ein vorbereitetes temporäres Profil, ein aktives Session-Feld und die übrigen Terminals in der Vorschau. Mess-Build desselben Commits, der die xterm-Instanz für Messung am `write`-Callback und am sichtbaren Ausschnitt zugänglich macht. Main, IPC, Renderer und PTY liefen im Windows-Paket. Die kontrollierte Quelle war ein Ersatz-CLI, die echte Reihe lief mit Claude Code 2.1.345.

### Kontrollierte Last

Ein nicht gewerteter Warmlauf je Terminalanzahl, dann je fünf gepaarte Wiederholungen pro Lastart mit wechselnder Reihenfolge der Lastarten. Kalt startet einen neuen Paketprozess, warm wiederholt die Last in derselben Ansicht. Im Leerlauf gibt es nur Tastaturechos. Burst bietet je Terminal 256 KiB an. Dauerlast hat ein Ziel von 256 KiB/s je Terminal für acht Sekunden, begrenzt auf 1.900 Zeilen à 1 KiB. Der Erzeuger meldet geplante, abgesetzte, angenommene und bestätigte Bytes getrennt. Jede Zeile trägt eine laufende Kennung. Der Renderer zählt UTF-8-Bytes und UTF-16-Einheiten beim Eingang und nach dem xterm-Callback. Die Differenz ist der beobachtete Parser-Rückstand. Das Echo misst ab Chromium-`keydown` bis zur zugehörigen Kennung im sichtbaren xterm-Ausschnitt bei `onRender` mit zwei weiteren Frames. p95 und p99 beziehen sich auf bestätigte Echos. Ein fehlender Sichtbarkeitsnachweis innerhalb von 900 ms zählt separat.

| Terminals | Last | Kalt (Median / p95) | Warm (Median / p95) | Parser-Spitze kalt/warm (KiB) | Renderer-Spitze kalt/warm (MiB) |
| ---: | --- | --- | --- | ---: | ---: |
| 1 | Leerlauf | 49,2 / 67,3 ms, 62 Echos, 0 unbest. | 47,5 / 54,6 ms, 62 Echos, 0 unbest. | <1 / <1 | 137,8 / 141,3 |
| 1 | Burst | 48,8 / 85,2 ms, 70 Echos, 1 unbest. | 48 / 86,7 ms, 79 Echos, 0 unbest. | 16 / 14 | 180,2 / 193,1 |
| 1 | Dauerlast | 56,8 / 88,6 ms, 99 Echos, 1 unbest. | 53 / 84,4 ms, 100 Echos, 0 unbest. | 19 / 12 | 202,5 / 285,2 |
| 5 | Leerlauf | 49,1 / 67,9 ms, 63 Echos, 0 unbest. | 48 / 76,1 ms, 64 Echos, 0 unbest. | <1 / <1 | 147,1 / 150,9 |
| 5 | Burst | 47,5 / 207,6 ms, 52 Echos, 3 unbest. | 48,6 / 103,9 ms, 51 Echos, 4 unbest. | 172 / 169 | 211,3 / 247,7 |
| 5 | Dauerlast | 69,6 / 161 ms, 89 Echos, 6 unbest. | 68,5 / 171,5 ms, 87 Echos, 5 unbest. | 233 / 136 | 339,5 / 366,3 |
| 10 | Leerlauf | 49,3 / 142 ms, 58 Echos, 0 unbest. | 49,2 / 86 ms, 59 Echos, 0 unbest. | <1 / <1 | 164 / 166,2 |
| 10 | Burst | 46,3 / 385,4 ms, 46 Echos, 4 unbest. | 48 / 192,7 ms, 53 Echos, 3 unbest. | 865 / 560 | 272,2 / 302 |
| 10 | Dauerlast | 162,9 / 388,6 ms, 51 Echos, 11 unbest. | 168 / 375,8 ms, 50 Echos, 11 unbest. | 607 / 479 | 386,8 / 400,8 |

- In 90 Phasen wurden im Burst 40.574.976 von 41.943.040 geplanten Nutzbytes und in Dauerlast 274.085.888 von 311.296.000 geplant abgesetzt, angenommen und am Erzeuger bestätigt. Der Erzeuger erreichte in einzelnen zeitbegrenzten Phasen sein Soll nicht. Alle bestätigten Nutzbytes sind durch die geordnet verarbeiteten Zeilenkennungen belegt. Keine doppelten Kennungen und keine Reihenfolgeabweichung. Nach Phasenende war kein gemessener xterm-`write`-Callback offen. Bei zehn Terminals lagen die Mediane der abgesetzten Dauerlast je Quelle bei 0,21–0,22 MiB/s. Die letzte Burst-Kennung verarbeitete der Renderer spätestens 2,44 s nach dem Scharfschalten des Messpunkts. Das schließt die Ausgabezeit der Quelle ein.
- Die warme p95-Kalibrierung von 150 ms wurde bei 5× Dauerlast und bei 10× Burst und Dauerlast überschritten. Der einzige Echo-p99 mit genügend Stichproben ist 207,8 ms (ein Terminal, warm, Dauerlast, n=100). Über alle Reihen betrug der größte zusätzliche Renderer-Arbeitssatz in einer Phase 171,5 MiB. Der kleinste gemessene Commit-Spielraum war 11,4 % und unterschritt den vorgeschlagenen 15-%-Schutzwert. Es gab keinen automatischen Grenzwertabbruch. Die Werte der betroffenen Läufe gelten für einen ausgelasteten Windows-Host. Es fehlt eine Trennung von Transport, Parser, Layout und knappen Host-Ressourcen.
- In einer nachträglichen Teilstichprobe mit mindestens 15 % Commit-Spielraum in jeder erfassten Speicherprobe blieb der warme Verstoß bei zehn Terminals bestehen. Beim Burst lag p95 bei 169,6 ms (vier Phasen, 44 Echos, zwei unbestätigt), bei Dauerlast bei 320,0 ms (drei Phasen, 33 Echos, acht unbestätigt).

### Echte Claude-Sessions

1, 5 und 10 echte Hintergrundsessions in drei getrennten temporären Projekten. Alle 16 Sessions lasen jeweils die harmlose `bench-note.txt` und lieferten die geprüfte Sortierantwort „Alpha, Beta, Gamma“. Die Eingabemessung erfolgte danach in der echten Claude-TUI. Pro Phase wurde ein lokaler Testpräfix eingegeben, dann wurden zwölf weitere Tasten vom Renderer bis zum sichtbaren Echo gemessen. Zu Projektöffnung, erstem nichtleerem Inhalt in allen erwarteten Vorschauen und erstem interaktiven Fokus wurden getrennte Zeitpunkte erfasst. Das Angebot der echten Claude-Prozesse ist nicht vollständig sichtbar. Die Reihe erfasst die im App-Pfad beobachteten Bytes und UTF-16-Einheiten, verarbeitete Ausgabe, Backlog, Arbeitssatz und System-Commit.

Nach drei vollständigen Fünfer-Paaren kam der nächste Paketstart vor Verfügbarkeit des Renderers nicht innerhalb der ursprünglichen Frist zustande. Die vollständigen Paare blieben in der Auswertung. Für die restlichen Fälle erhielt der Messaufbau eine längere Startfrist und konnte das CDP-Ziel neu auswählen.

| Sessions | Kalt (Median / p95) | Warm (Median / p95) | Erste nichtleere Vorschauen / erster Fokus (Median nach Projektöffnung) |
| ---: | --- | --- | --- |
| 1 | 65,7 / 126,2 ms, 60 Echos, 0 unbest. | 65,2 / 97,7 ms, 60 Echos, 0 unbest. | 19.301 / 19.434 ms |
| 5 | 58,3 / 97,6 ms, 60 Echos, 0 unbest. | 59,2 / 87,3 ms, 60 Echos, 0 unbest. | 45.771 / 45.847 ms |
| 10 | 49,4 / 61,3 ms, 48 Echos, 12 unbest. | 48,5 / 56,4 ms, 48 Echos, 12 unbest. | 61.687 / 61.763 ms |

Fünf Paare pro Anzahl, 30 gewertete Phasen, 336 bestätigte Echos von 360 Versuchen. Alle 24 unbestätigten Echos entfielen auf ein einziges Paar mit zehn Sessions. Nachweis der richtigen Eingabe oder Ursache war dort mit der vorhandenen Messung nicht möglich. In der Zehnerreihe gelten die p95-Werte für die bestätigten Echos. Ohne das ausgefallene Paar beträgt die Stichprobe hierfür je 48. Der Messaufbau veröffentlicht für die echte Reihe keinen p99.

In den Eingabephasen wurden 1.084.055 UTF-8-Bytes und 708.046 UTF-16-Einheiten verarbeitet. Am Phasenende blieb kein gemessener Parser-Callback aus. Parser-Spitze 4,8 KiB, Renderer-Spitze 164 MiB. Der summierte Arbeitssatz der anhand der Fixture-IDs zugeordneten Claude-Prozesse erreichte bei zehn Sessions rund 4.003 MiB. Der kleinste gemessene Commit-Spielraum war 10,7 % in der warmen Fünferreihe.

Im zusätzlichen echten Arbeitsablauf blieb die eigene Hintergrundsession beim Quit erhalten und wurde mit identischer ID erneut angehängt. Eine sichtbare Testfrage erhielt einen Enter-Tastendruck. Die erwartete Antwort und das Ende durch die App wurden im Beobachtungsfenster nicht bestätigt (`real-lifecycle-direct.log`). Dieser Lauf zählt nicht zu den 30 Eingabephasen.

### Zusätzliche Windows-Paketfälle

Im instrumentierten Windows-Paket lief die markierte Ausgabe über Resize (211 auf 150 Spalten), eine Shell im zweiten Fenster und Minimieren/Wiederherstellen weiter. Nach Reload kam die erste Ausgabe der neuen Attach-PTY nach 828 ms. Der gezielt beendete, dem Paket zugeordnete ConPTY-Helfer startete im beobachteten Wiederverbindungsversuch innerhalb von 18 s keine neue nachgewiesene PTY. Automatische Wiederherstellung nach Helferverlust bleibt ungeklärt. Protokoll `artifacts/windows-acceptance-4b0781fb/resilience-rerun.log`.

### Entscheidung

Windows zeigt einen Latenzverstoß unter kontrollierter Mehrfachlast und eine lange Wartezeit auf die ersten echten Vorschauen. Der Lastversuch belegt keinen Verlust bestätigter Ausgabe. Der Rückstand wurde für den Renderer insgesamt gemessen, und die echten TUI-Eingabephasen hatten einen kleinen Parser-Rückstand. Das reicht noch nicht, um den Latenzverstoß einer begrenzbaren Attach-Warteschlange zuzuordnen. [terminal/68](68-attach-ack-mit-messnachweis-erproben.md) bleibt geparkt. macOS Apple Silicon und der ergänzende Linux-Smoke bleiben offen.

Lokale Rohdaten, Messhüllen und Auswertung unter `artifacts/windows-acceptance-4b0781fb/`: `controlled-results.jsonl`, `real-results.jsonl`, `real-task-results.json` und `windows-results-summary.json`.

- Windows-Paketnachlauf: Der neue Helfer zeigte nach gezieltem Verlust des alten ConPTY-Helfers nach 2.355 ms wieder markierte Ausgabe. Quit mit weiterlaufender Session, Reattach und anschließendes „Session beenden“ sind als getrennte Paketfälle belegt. Die Leistungsmesswerte bleiben die Basiswerte vor dieser Reparatur. Siehe [terminal/57](57-prozessbaum-von-hand-pruefen.md).

- 2026-12-12, Zweiter Windows-Vergleich auf `589b7634` mit echter ConPTY-Strecke, Ersatz-CLI und dem Renderer von `out-e2e-real`. Zehn Terminals, je fünf Paare kalt/warm, acht Sekunden Last mit höchstens 256 KiB/s je Terminal. Bis zum sichtbaren Echo lagen Median/p95 im Leerlauf bei 62,5/249,2 ms (112 bestätigt), unter Dauerlast bei 248,8/511,4 ms (83 bestätigt, 29 ohne Sichtbarkeitsnachweis binnen 900 ms). Vom Eingang in xterm bis zum Schreib-Callback betrug p95 0,4 bzw. 99,9 ms. Maximal 94.208 UTF-16-Einheiten je Verbindung warteten gleichzeitig. Alle 137.701.376 vom Erzeuger bestätigten Nutzbytes waren anhand ihrer Kennungen geordnet und ohne Duplikate erfasst, nach Phasenende war kein Callback offen. Ein verspäteter Quellenbericht wurde aus dem Testprofil nachgelesen. Unter Nebenlast lag schon der Leerlauf über dem Zielwert. Lokale Rohdaten in `artifacts/next/accounted.jsonl`. macOS und Linux fehlen weiterhin.

- 2026-12-12, `npm run check` auf `8c9ba442` mit vier Vitest-Workern bestanden. 719 Dateien, 8.469 Tests bestanden, 34 übersprungen. Build, Einstiegsbudget und Qualität grün. `npm run quality:change -- --base 324d9e2c` ohne neuen Befund.

- 2026-12-12, Zusatzprobe unter Windows auf `313e791e6`, Electron-Testbau mit echter ConPTY und nachgebauter CLI, 1920 × 1080, Nebenlast. [18 Phasen mit 1, 5 und 10 Terminals](../../quality/assets/feinschliff/terminal-67-windows-2026-12-12.jsonl), jeweils einmal kalt und warm. Die erste Fünfer-Reihe brach nach Leerlauf bei Runtime.evaluate ab. Die fehlenden Paare wurden mit jeweils frischem Prozess nachgeholt. Bei 5× Dauerlast waren am ersten Messende 6.302.891 UTF-16-Einheiten noch ohne Callback. Beim zweiten Messende waren es 9.252.030 aus dieser Phase. Bei 10× Leerlauf wurden dagegen in beiden Phasen alle 190 Einheiten verarbeitet und kein sichtbares Echo bestätigt. Das Messwerkzeug prüfte den Fokus der Eingabe, nicht die Sichtbarkeit des Fensters. Die Phasen trennten die Zähler vor dem vollständigen Abbau des Rückstands. Keine Addition der Rückstände, kein Nachweis verworfener Daten oder eines spezifischen ACK-Nutzens. Diese Zusatzprobe ersetzt nicht die fünf Wiederholungen der früheren Reihe.

- 2026-12-12, [Gegenprobe mit Sichtbarkeits- und Fokusmessung](../../quality/assets/feinschliff/terminal-67-fokus-2026-12-12.jsonl). Gleicher Windows-Aufbau, fünf und zehn Terminals, je ein Warmlauf, Referenz und fünf Lastphasen mit je acht Sekunden bis 256 KiB/s pro Terminal. Alle 143.523.840 bestätigten Nutzbytes in Reihenfolge, keine doppelten Marker, keine offenen Schreib-Callbacks am Messende. Fünf Terminals: drei Phasen mit Fokus zu Beginn und Ende, 38 bestätigte Echos, 9 nicht binnen 900 ms bestätigt, Median/p95 114,6/206,9 ms. Zwei weitere Phasen begannen ohne Fensterfokus. Zehn Terminals: alle fünf Phasen mit Fokus zu Beginn und Ende, 50 bestätigte Echos, 10 nicht binnen 900 ms bestätigt, Median/p95 225,2/335,7 ms. Im Leerlauf 13 bestätigte Echos, 45,8/60,5 ms. Spitzen je Verbindung 57.344 und 81.920 UTF-16-Einheiten. Die Latenz liegt über dem Ziel, ohne nachgewiesenen dauerhaften Rückstand. Die unbestätigten Echos sind in den Quantilen nicht enthalten. Die Fokusprobe prüft Start und Ende, nicht ununterbrochenen Fokus.
