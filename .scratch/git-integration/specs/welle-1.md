# Git-Integration · Welle 1

15. Dezember 2026 · [Voraussetzung](../issues/12-git-voraussetzung.md) · [Manuelle Freigaben](../issues/13-manuelle-freigaben.md) · [ADR 0024](../../../docs/adr/0024-git-voraussetzung.md)

## Umfang und Prüfbasis

- Anwendung und Tests auf `1c02243976b2b016547fad2e7680c251d488a0e6`, ausgehend von `ae49e8c39c1f6f4ff8474b8d36a5a964b9aa25f9`. Der Ausgangsstand enthält die vorangegangene Stabilisierung. Remote main war `a59cd3420e661c8e3fd17af13a6904a09517fb42`.
- Windows 11 x64, Node 24.20.0, Electron 45.7.0. Nur Testprofile und Testprojekte. Keine externe Veröffentlichung, Änderung von Git-Vertrauensregeln oder Aktion an laufenden Nutzer-Sessions.
- Das Ziel von Welle 1 ist eine verlässliche Voraussetzung für Entwicklungsarbeit und die Unterscheidung zwischen ergänzender Vorschau und verbindlicher Belegung. Die acht im Produktvergleich fehlenden Bedienwege bleiben den folgenden Wellen vorbehalten.

## 1A · Installation und Wiederherstellung

Die gemeinsame Prüfung in `src/main/adapters/platform/required-git.ts` hält Pfad, Version und Zustand. Ein erneuter Versuch sucht das Programm erneut. Verspätete Ergebnisse einer älteren Prüfung können keine Freigabe zurückholen. Ein anderes Programm im sichtbaren Terminal wird abgewiesen. Beim Wechsel der Installation werden die Fenster und die Git-Beobachter benachrichtigt.

Die Startseite nennt Programm und Version. Probleme erscheinen auch in der Umgebung mit Installationshinweis und erneuter Prüfung. Ohne unterstütztes Git bleiben Öffnen, Dateiablage und das Anbinden laufender Terminals unter den geltenden Projektregeln möglich. Neue Aufträge in der Anbieterrichtlinie, Projekteinrichtung und Git-Ausführung werden eingeschränkt. Fehlende Berechtigung und tatsächliche Git-Installation bleiben getrennte Entscheidungen. Ein Ordner braucht kein Repository. Bei unbekannten Git-Fehlern bleibt die Aussage auf „Repository nicht lesbar“ beschränkt.

| Gegenprobe | Ergebnis |
|---|---|
| Keine ausführbare Git-Datei im PATH des Testprozesses | Live-App auf Englisch zeigt „Git not found“, Mindestversion und Recheck. Testprojekt und vorhandene Markdown-Datei ließen sich öffnen. |
| Git 2.44 → 2.45 | Electron-Ersatzplattform wechselt im offenen Fenster von 2.44.0 auf 2.45.0. Der Warnhinweis verschwindet nach erneuter Prüfung. Der gewöhnliche Ordner bleibt ohne Repository. |
| Reale Programme | Kontrollierte Auflösung der bereits geprüften MinGit-Versionen 2.44.0.windows.1 und 2.45.0.windows.1 aus Welle 0, mit echtem Git-Prozess. Auf 2.44 genau eine Versionsabfrage und weder Terminalfreigabe noch HEAD-Abfrage. Auf 2.45 erfolgreicher HEAD-Aufruf und derselbe Programmpfad im Terminal. Zusätzlich zeigte die gebaute Electron-App in zwei frischen Profilen mit den realen Programmen nach erneuter Prüfung „Git zu alt 2.44.0.windows.1“ bzw. „Git bereit 2.45.0.windows.1“. Kein Austausch der Systeminstallation. |
| Git 2.48.1.windows.1 | Live-App auf Deutsch zeigt das gefundene Programm. Derselbe Testordner wurde als gewöhnlicher Ordner, als Repository ohne ersten Commit und anschließend als Repository mit Commit erkannt. Das Repository wurde vom Prüflauf erstellt. Die Git-Leiste zeigte main und den sauberen Zustand. |
| Ablehnung und Wiederherstellung | Unit-Tests für unlesbare Ausgabe, fehlende Installation, Wechsel des Programmpfads, parallele Prüfungen, Anmeldung und Abmeldung von Fenstern, vertrauensbedingte Ablehnung und allgemeinen Lesefehler. |

## 1B · Handlungsfreigabe

- Normale Aktionen wie Vormerken, Commit, Fetch und Push erhalten keine zusätzliche Sitzungsfrage.
- Nur die ausdrücklich als ausgefallen gemeldete **Vorschau** bietet eine einmalige Fortsetzung. Abbrechen ist vorbelegt. Verlorene IPC-Verbindung, ungeklärte Belegung oder gescheiterte Reservierung geben keinen Schreibzugriff.
- Die verbindliche Frage nennt Git-Schritt, Ordner und Schreiber. Die Entscheidung gilt nur für die Anfrage des betreffenden Fensters. Bei erneuter Prüfung müssen die Belegung, ihre Teilbarkeit, die physische Identität und der vor der manuellen Bestätigung ermittelte Git-Status übereinstimmen.
- Die Prüfung des Git-Status ist keine Sperre gegenüber externen Programmen. Zwei ungesicherte Bearbeitungen können dasselbe Statusbild haben. Die spätere Zielprüfung für Commits, Veröffentlichungen und Dateientfernung bleibt eigenständig.
- Geprüft sind die bestehenden Gegenfälle für beide Startrichtungen, Unterordner, Aliasse, zweiten Schreiber, verspätete Programmauflösung, Seitenwechsel, Abbruch, ausstehendes Prozessende und Automatik. Hinzu kommen einmalige Vorschauentscheidung, verweigerte verbindliche Freigabe und geänderter Branch während der Bestätigung. Sieben zusätzliche Fälle prüfen die Texte und sichere Vorgabe für Tracking, Pull, Stash Apply/Push, Verwerfen, Abbruch und Fortsetzung.

## Prüfverlauf

Die erste gezielte Typprüfung erkannte einen optionalen Vue-Schlüssel. Der erste gezielte Lint-Lauf meldete 410 statt 400 Zeilen in compose.ts. Die Zusammensetzung der Richtlinie liegt nun bei den Anbietern, die Benachrichtigung der Fenster bei den Git-Routen. Die gezielten Läufe mit 130 und später 247 Tests bestanden. Bei der Live-Prüfung fiel eine fehlende Trennung zwischen Status und Version auf. Die Anzeige wurde korrigiert.

Der erste vollständige Lauf bestand 13.363 Tests, Build und Einstiegsbudget. Das Qualitätswerkzeug meldete den Aufbau der Vorlagenbedingungen, den Git-Ersatz und ungenügende Abdeckung der aktionsabhängigen Warnung. Auch der erste Änderungsvergleich war rot. Die Bedingungen wurden in berechnete Werte zerlegt, die Antwortauswahl im Git-Ersatz getrennt und sieben Verhaltensproben ergänzt. Grenzen und Zeitvorgaben blieben unverändert.

| Abschlussprüfung | Beleg |
|---|---|
| `npm run check` | Exit 0. 13.370 Tests bestanden, 40 übersprungen. 1.326 Dateien bestanden, zwei übersprungen. Formatierung, Typen, Lint, Build, Einstiegsbudget und Qualität bestanden. Keine Funktion über der Schwelle. |
| `npm run quality:change -- --base ae49e8c39` | Exit 0. Keine blockierenden Funde gegenüber der Stabilisierung. |
| `npm run quality:change -- --base a59cd3420` | Exit 0. Bestehende CSS-Hinweise zur Git-Leiste im Vergleich mit main. |
| `npm run test:web -- --workers=2` | Beide vollständigen Läufe je 168/168 einschließlich des Git-Dialogs im nativen Chat in beiden Breiten. |
| Electron, erste vollständige Prüfung | 231 Fälle mit Ersatzplattform, 32 mit realer Plattform und Ersatz-CLI, zwei Sprachfälle bestanden. Ein Linux-PTY-Fall unter Windows übersprungen. |
| Electron, erneuter paralleler Lauf | 230 Fälle der Ersatzplattform und 29 der realen Plattform bestanden. Ein Fenster öffnete nicht rechtzeitig. Drei Fälle im Studio-Gast scheiterten bei Absturzerkennung, Laden und Latenz. Der Messwert war 159,2 ms bei einer Grenze von 150 ms. Die Sprachstufen wurden in diesem Versuch nicht erreicht. |
| Electron, serieller Abschluss auf demselben Build | `node tests/e2e/run.mjs --skip-stage=fake` und danach `node tests/e2e/run.mjs --stage=fake`. Alle vier zuvor fehlgeschlagenen Fälle bestanden mit unveränderten Erwartungen. Insgesamt 32 + 1 + 1 + 231 = 265 bestanden. Die Linux-Prüfung mit zwanzig PTYs ist unter Windows ausgelassen. |

## Übergabe

Beide Arbeitspakete liegen zur gemeinsamen Prüfung vor. Die Ursache der vorübergehenden Ausfälle unter paralleler Last ist nicht abschließend belegt. Keine neue gehostete CI, keine Betriebssystemfreigabe für macOS oder Linux und kein Paket- oder Kontotest in dieser Welle. Die beiden Folgeentscheidungen für native Commits sowie für Pop und Drop ändern in Welle 1 keine produktiven Git-Aktionen. Die Fortsetzung mit Welle 2 und M15–M17 ist nicht freigegeben.
