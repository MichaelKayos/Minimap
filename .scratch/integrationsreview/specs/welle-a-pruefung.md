# Welle A · Übergabe zur gemeinsamen Prüfung

14. Dezember 2026 · [PR 34](https://github.com/MichaelKayos/Minimap/pull/34) · geprüfter Code [b7a5d0ecf](https://github.com/MichaelKayos/Minimap/commit/b7a5d0ecff5b804e8012be1b63d227da71558a66) · [Änderungen gegenüber dem vorherigen PR-Stand](https://github.com/MichaelKayos/Minimap/compare/601145ea9...b7a5d0ecf).

**IR-01–05 liegen in der Prüfspalte.** Die Tickets bleiben offen. Die Umsetzung pausiert vor Welle B. M15–M17 bleiben angehalten. Das ursprüngliche NO-GO für die Gesamtfreigabe bleibt bestehen. Die unabhängige Prüfung nach A–C ist ein eigener, späterer Schritt.

## Gemeinsame Abnahme

| Ticket | Nachstellfolge mit Testdaten | Erwartetes Ergebnis |
|---|---|---|
| [IR-01](../issues/01-stopp.md) | Einen verzögert endenden Workflow-Schritt stoppen und in einem zweiten Fenster abgleichen und neu starten. Nach Ende klären und erneut starten. | Kein Überlappen. Derselbe Ausgangspunkt kann nur einmal einen Neustart erzeugen. Weitere bewusste Neustarts vom Folgelauf aus. |
| [IR-02](../issues/02-verlauf.md) | Schreibzugriff des Testspeichers beim Abschluss verweigern. Erneut sichern, Zugriff wiederherstellen und neu öffnen. | Antwort lesbar und kopierbar, Warnung vor Verlust, kein neuer Modellauftrag. Nach erfolgreicher Sicherung bleiben Text und Abschluss erhalten. |
| [IR-03](../issues/03-ticketfassung.md) | Für einen neuen Baum eine lesbare alte Version und fehlgeschlagene Übernahme simulieren. Danach Rechte entziehen, neu starten und Rechte wiedergeben. | Weiterhin kein Start mit alter Kopie. Erst bestätigte Fassung und aktuelle Eignung erlauben den Start. Keine Überschreibung einer eigenen Worktree-Fassung. |
| [IR-04](../issues/04-studiotext.md) | Mit Text und Aufnahme den Ursprungstab schließen, Nachbartabs wechseln, Studio neu öffnen und den Entwurf aufrufen. Bei Schreibfehler abbrechen. | Richtiger Prototyp, Route und Aufnahme bleiben erhalten. Abbruch lässt den Tab offen. Kein Versand durch Schließen. |
| [IR-05](../issues/05-reviewtext.md) | Markdown-Auftrag ergänzen und neu öffnen. Eine Notiz ändern, anschließend eine unveränderte Quelle und einen unklaren Versand getrennt prüfen. | Eigener Text bleibt erhalten. Erneute Prüfung vor Versand, kein automatisches Wiederholen. Angenommene und unklare Aufträge sind gegen erneutes Senden gesperrt. |

## Nachweise und Grenzen

- **Abschlusslauf unter Windows x64, Node 24.20.0.** `MINIMAP_TEST_WORKERS=7`, `npm run check` erfolgreich. 1.228 Testdateien bestanden, zwei übersprungen. 12.571 Tests bestanden, 40 übersprungen. Formatierung, Typprüfung, Lint, Build, Einstiegsbudget und Qualität bestanden. Keine Funktion oberhalb der Fallow-Grenzen. Der Build weist auf Chunks über 500 kB hin. Keine Grenzwerte geändert.
- **Änderungsprüfung.** `npm run quality:change -- --base 601145ea9` mit der Abdeckung des Abschlusslaufs erfolgreich. Vier geerbte CSS-Hinweise in StudioView und RunControls. Die zwischenzeitliche README-Ergänzung am PR blieb erhalten. Diese Prüfung bewertet die inkrementelle Welle A gegenüber dem PR, die Gesamtprüfung gegen aktuelles main bleibt Teil von C.
- **Browser.** Beim ersten gezielten Lauf blieb die Schaltfläche „Antworten“ in Chromium während laufender Änderungen deaktiviert (39/40). Ursache nicht belegt. Danach 40/40 im selben Umfang und 168/168 im vollständigen Chromium- und WebKit-Lauf nach der Korrektur für flüchtige Prüftabs. Die anschließende Umbenennung der internen Vertragsexporte war im vollständigen Repositorylauf enthalten.
- **Electron.** Windows-Testbau mit Ersatzdaten. Zwei Fälle „Start ohne Klick“, ein Wächterfall sowie Simulation und menschliche Abnahme im Workflow-Monitor bestanden. Diese fünf Fälle liefen vor der letzten Prüftab-Korrektur. Keine vollständige Electron- oder Paketabnahme und keine Live-Konten. Die Mehrfenster- und Ausfallbedingungen der [Ausgangsproben](pruefprotokoll.md) wurden mit kontrollierten Prozessen, Speichern, IPC- und Komponentenprüfungen abgedeckt.
- Die drei fehlgeschlagenen Zwischenläufe sind mit ihren Fehlerzeilen in den Ticketkommentaren dokumentiert. Die abschließende Prüfung lief mit unveränderten Qualitätsregeln. Ein dauerhaft nicht beschreibbarer Speicher kann bei hartem Prozessverlust keine Wiederherstellung ungesicherter Daten garantieren.
- Die gemeinsame Entscheidung über Welle B steht aus. [Plan und Abhängigkeiten](stabilisierung-plan.md) · [Spätere unabhängige Prüfung](stabilisierung-review.md).
