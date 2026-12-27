# Git-Integration · Welle 2

15. Dezember 2026 · [Commit und Amend](../issues/14-commit-amend.md) · [Push-Ziele](../issues/15-push-ziel.md) · [Publizieren](../issues/16-publizieren.md) · [ADR 0025](../../../docs/adr/0025-manuell-committen-und-pushen.md)

## Prüfbasis und Umfang

Nach ausdrücklicher Abnahme von Welle 1 wurden 12 und 13 mit 3c895c374 geschlossen. Der Produktstand der zweiten Welle ist `694f2b41880341525d8d13f2fce5837184c81eb6`. Die frühere Implementierung von PR #56 bleibt die Bedienreferenz. Gegenüber dem Stabilisierungslauf sind drei zuvor gesperrte Wege wieder erreichbar. Im Menü stehen Commit, Commit & Push und Amend. Nach einer geeigneten Push-Ablehnung kann die Anwendung einen Force Push mit expliziter Lease anbieten.

| Fall | Nachweis | Grenze |
|---|---|---|
| Commit | Erster Commit in leerem Testrepository. Tastatur und Klick mit der angezeigten Auswahl. Der Bestätigungsstand enthält Arbeitskopie, Branch, Elternstand und vorgemerkte Änderungen. | Kein freies Committen während einer laufenden Integration, bei Konflikten oder ohne sichere Zuordnung zum Checkout. |
| Native Projektregeln | Signierter Commit und signiertes Amend mit temporärem SSH-Schlüssel in echtem Git geprüft. Fehlender Schlüssel und ablehnender Hook lassen HEAD und vorgemerkte Datei erhalten. | Kein Test mit persönlichem Schlüssel, Hardware-Token oder realem GPG-Dialog. |
| Amend | Lokaler Commit behält Autor und Nachricht ohne zusätzliche Frage. Bereits veröffentlichte Spitze erfordert Zustimmung. Bei Abbruch und Branchwechsel keine Umschreibung. | Maßgeblich sind lokale Remote-Referenzen und Tracking-Informationen. Kein automatischer Fetch. |
| Index und Hook | Der Hook ändert den Baum. Die geänderte Datei steht im Commit, der Index ist danach sauber. Ein zweiter Git-Schreiber kann nicht vorzeitig in den eigentlichen Index schreiben. Die ursprünglich unversionierte Datei bleibt erhalten. | Während des nativen Commits können andere Programme die Indexsperre sehen. Bei Verlust des Prozessnachweises können eine Sperre und ein manuell zu klärender Stand verbleiben. |
| Push | Erstveröffentlichung mit nachfolgender Upstream-Verknüpfung. Separater Push-Remote und anders benannte Zielreferenz getestet. Ein konfigurierter Löschauftrag bleibt ohne Wirkung. Bei Wechsel der Adresse keine Veröffentlichung. | Eindeutiges einzelnes Ziel erforderlich. Der konfigurierte Name wird unmittelbar vor der Wirkung erneut geprüft. Keine atomare Sperre gegen externe Konfigurationsänderungen. |
| Commit & Push | Genau ein neuer Commit bei Ablehnung durch den Empfänger. Ein anschließender Push aktualisiert den Branch ohne zweiten Commit. Bei geändertem Inhalt kein automatischer Push. | Der Hinweis auf einen abweichenden Commit gilt innerhalb des laufenden Hauptprozesses. Nach Neustart erfolgt keine automatische Fortsetzung. |
| Force Push | Die Leiste ermittelt nach Ablehnung die konkrete Remote-Spitze. Ein weiterer Commit und ein zwischenzeitlicher Fetch verhindern das Überschreiben des neuen Stands. Bei erneuter Prüfung und frischer Zustimmung Erfolg. Auch Branchwechsel und neue Adresse während der Frage verweigert. | Kein unbeschränktes Force Push. Keine Eskalation bei Ablehnung durch einen serverseitigen Hook, unlesbarer Spitze oder abweichender Lese- und Schreibadresse desselben Remotes. |

## Direkte Prüfung im laufenden Programm

Windows 11 x64, Node 24.20.0, Git 2.48.1.windows.1, Electron 45.7.0. Zwei getrennte Profile, temporäre lokale Repositories und je ein lokaler Bare-Remote. Nur das Dateiprotokoll war für diese Git-Proben freigegeben. Keine Nutzer-Sessions und keine externen Remotes verwendet.

1. Im englischen Menü war der erste Commit mit „Commit & Push“ möglich. Ohne vorhandenen Commit blieb Amend gesperrt. Lokale und entfernte Spitze nach dem ersten Schritt `6d2d62a`, Upstream origin/main.
2. Die Änderung der veröffentlichten Nachricht öffnete die Rückfrage. Amend ersetzte die lokale Spitze durch `b70f140`. Ein gewöhnlicher Push wurde abgelehnt. Die Folgefrage zeigte Ziel und beide vollständigen Objekt-IDs. Erst nach Bestätigung stand der Remote ebenfalls auf `b70f140`.
3. Ein temporärer pre-commit-Hook änderte test.txt. Die Leiste öffnete den tatsächlich entstandenen Commit `e68c28e` im Verlauf. Die Arbeitskopie blieb sauber. Der Remote blieb auf `b70f140`.
4. Beim nächsten Push wurde die erneute Prüfung verlangt. Abbrechen ließ den Remote unverändert. Separate Zustimmung beim folgenden Versuch veröffentlichte genau `e68c28e`. Die Historie enthielt weiterhin zwei Commits.

## Prüfverlauf

- Die erste Auswahl der Regressionstests zeigte einen fehlenden Fehlertext beim Push und einen veralteten Test für den Stand ohne vorgemerkte Dateien. Nach der Zielbindung musste der erwartete zusätzliche lokale Git-Leseaufruf in der Arbeitskopieprüfung ergänzt werden.
- Die frühe Änderungsprüfung mit der älteren Abdeckung meldete unter anderem zu hohe Komplexität in der Commit-Steuerung und im sichtbaren Lauf. Die Prüfung der Eingaben, die lokale Wirkung, die Veröffentlichung und die Ergebnisdarstellung wurden getrennt.
- Erster Gesamtlauf abgebrochen, weil das IPC-Schema die Prüfsumme der für die Erstauswahl verfügbaren Remotes noch nicht abbildete. Zweiter Lauf bei oxlint wegen eines fehlenden ausdrücklichen Rückgabewertes im berechneten Zustand der Laufzeile abgebrochen. Die Meldungen stehen an den Tickets.
- 1.055 fokussierte Tests in 70 Dateien bestanden. Darin zwölf Fälle mit echten Git-Prozessen, auf denen der kontrollierte Terminalanschluss die Ausgaben und das Ende an den Produktdienst vermittelt. Ergänzend echte PTY im Live-Test. Der isolierte Force-Push-Auftrag ohne gebundene Bestätigung bleibt auch über IPC gesperrt.
- Der vollständige Browserlauf bestand 168/168 einschließlich beider Breiten in Chromium und WebKit. Der vollständige Windows-Electron-Lauf bestand 231 Fälle mit Ersatzplattform, 32 mit realer Plattform und Ersatz-CLI und beide Sprachprüfungen. Ein Linux-PTY-Fall wurde unter Windows ausgelassen. Die Läufe wurden während der Korrektur des impliziten Rückgabewerts gestartet. Die abschließende Live-Prüfung verwendete den festgehaltenen Quellstand.

- Dritter Gesamtlauf mit 13.386 bestandenen Tests, 40 übersprungenen Tests und einer Abweichung im IPC-Test von git-bar. Bei sauberem Checkout liefert die Leiste jetzt den bestätigten Stand für ein Amend ohne neue Vormerkungen. Der korrigierte Test überprüft explizit den Branch, die Eltern-ID, die Ortskennung und den SHA-256-Wert der leeren Auswahl. Die drei Routentests bestanden einzeln und im nächsten Gesamtlauf. Nur die Testerwartung änderte sich in `be6cc8fa7091c79339fe93804aef6acd10fbd698`.

## Abschließende Ergebnisse

| Prüfung | Ergebnis |
|---|---|
| npm run check | Exit 0. 13.387 bestanden, 40 übersprungen, 1.327 Testdateien bestanden. Format, Typen, Lint, Build und Einstiegsbudget bestanden. Keine blockierenden Funde für toten Code, Zyklen, Grenzen, Duplikate oder Funktionsgrenzen. |
| npm run quality:change -- --base 3c895c374 | Exit 0 mit gemessener Abdeckung gegen die tatsächliche Basis von Welle 2 |
| npm run quality:change -- --base a59cd3420 | Exit 0 gegen die gemeinsame Basis mit main. Kein Test des kombinierten Dateibaums mit PR #69. |
| npm run test:web -- --workers=2 | 168 bestanden, beide Browser |
| npm run test:e2e | 265 bestanden, nur der Linux-Fall für zwanzig PTYs unter Windows übersprungen |

Die Änderungsprüfungen nennen unverbindliche CSS-Hinweise. Die Klasse git-publish-confirm wird dynamisch über den Namen der Frage gesetzt. Die Bestätigungsdialoge mit getrennten Zeilen wurden in der App geprüft. Keine Qualitätsgrenze angehoben.

## Abgrenzung zur Integration

Während der Prüfung erreichte main mit PR #69 den Stand `601bad207323748725e555037ad852f40457d36a`. Die Vorprüfung mit git merge-tree ergab zwei Konfliktdateien aus früheren Änderungen. In App.vue müssen GitRequirement und KeyOverviewDialog beide erhalten bleiben. In EnvironmentView.vue verwenden die beiden Seiten funktional gleiche Berechnungen mit verschiedenen Namen. Die Funktionen für Fokus und Tastatur aus main verwenden overviewHidden und showLayout. Bei der Integration diese Namen einheitlich verwenden und die doppelten Berechnungen gridHidden und layoutVisible entfernen. Die automatische Zusammenführung von dialogs.ts zusätzlich mit Escape und Fokus prüfen.

Zur Abnahme empfohlen für den geprüften Windows-Umfang. Keine Zusammenführung in main, kein Push des Entwicklungsbranches und keine gehostete CI für diese SHA. Geräte-, macOS- und Linux-Qualifikation sowie externe Authentifizierung bleiben offen. Vor Freigabe den tatsächlichen Integrationsstand erneut prüfen.

Welle 3 wartet auf die gemeinsame Prüfung. Pop, Drop, Remote-Löschung und die beiden Verwerfwege mit unversionierten Dateien bleiben unverändert gesperrt. M15–M17 bleiben angehalten.
