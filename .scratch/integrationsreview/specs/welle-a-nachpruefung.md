# Welle A · Nachprüfung vom 14. Dezember 2026

[Änderungen gegenüber dem geprüften PR-Kopf](https://github.com/MichaelKayos/Minimap/compare/12e8b69dc...3a4ecaefa) · [Erste Abnahme](welle-a-pruefung.md)

**IR-01 und IR-03 sind nach Nutzerentscheidung geschlossen.** Die erneute Prüfung von Workflow-Monitor, Journal und Autopilot bestand mit 399 Tests in 31 Dateien. IR-10 bleibt eigenständig offen. **IR-02, IR-04 und IR-05 liegen erneut zur Prüfung vor.** B und C sind nicht begonnen. M15–M17 bleiben angehalten.

Die ursprüngliche Angabe „Prüfspalte“ war unvollständig. Der Tracker ordnet `needs-triage` vor `stage` ein. Die drei beauftragten Nachbesserungen wurden daher als `claimed` bearbeitet und mit `stage: verify` vorgelegt. Die übrigen 13 Vorschläge bleiben unverändert.

## Was gemeinsam nachprüfen?

| Ticket | Korrektur | Prüfung mit lokalen Testdaten |
|---|---|---|
| [IR-02](../issues/02-verlauf.md) · A-F2/3 | [2285d33b2](https://github.com/MichaelKayos/Minimap/commit/2285d33b2) | Bei anhaltendem Speicherfehler im letzten Fenster einmal „Trotzdem schließen“ wählen. Für dieselben Antworten keine zweite Frage beim unmittelbaren Beenden. Neue Antworten erfordern neue Zustimmung. Eine fehlgeschlagene Eröffnung erzeugt keinen Phantomchat. |
| [IR-04](../issues/04-studiotext.md) · A-F4/5 | [91c81de7e](https://github.com/MichaelKayos/Minimap/commit/91c81de7e) | Mobile Rückmeldung auf Desktopgröße umstellen und die gespeicherte Größe gezielt wiederherstellen. Verwerfen bei gesperrtem Speicher lässt Text und Aufnahme erhalten. Erst der bestätigte Versuch gibt die Aufnahme frei. |
| [IR-05](../issues/05-reviewtext.md) · A-F1 | [5b0fcef51](https://github.com/MichaelKayos/Minimap/commit/5b0fcef51) | Während einer laufenden Entwurfssicherung weiter tippen und schließen. Bei Schreibfehler zurückkehren, erneut speichern oder ausdrücklich verwerfen. Nach neuer Eingabe gilt eine alte Verwerfentscheidung nicht mehr. Die letzte gespeicherte Fassung bleibt bestehen. |

## Windows-Schließdialog · A-F6

Der [ursprüngliche CI-Fall](https://github.com/MichaelKayos/Minimap/actions/runs/49183218883/job/151300776465) zeigte eine Rückfrage zu einem laufenden Terminal. Sie unterschied sich von der neuen Warnung zum Chatverlauf. Die Ersatz-Shell meldete „WARTEN ENDE“ sofort nach der Aufforderung zum Beenden. Die echte Prozessabfrage kann zu diesem Zeitpunkt noch ein Kind sehen. Bei ergebnisloser Abfrage behandelt die App den Zustand vorsichtshalber ebenfalls als laufend.

[3a4ecaefa](https://github.com/MichaelKayos/Minimap/commit/3a4ecaefa) meldet das Ende erst nach dem close-Ereignis des Kindprozesses. Die Produktionsprüfung, Zeitgrenze und ursprüngliche Erwartung des Tests bleiben unverändert.

| Windows x64, isolierte Electron-Profile, dieselben sechs Fälle aus 27-shell-rueckfragen | Durchgang 1 | Durchgang 2 | Durchgang 3 |
|---|---:|---:|---:|
| Vor Welle A · 601145ea9 | 6/6 | 6/6 | 6/6 |
| Prüfstand · 12e8b69dc | 6/6 | 6/6 | 6/6 |
| Korrigierter Prüfaufbau | 6/6 | 6/6 | 6/6 |

Insgesamt 54 bestandene Fälle. Der ursprüngliche Ausfall ließ sich lokal nicht nachstellen. Die zeitliche Lücke im Test ist belegt, ihre Ursächlichkeit im CI-Lauf bleibt offen. Windows 3/3 auf dem neuen Kopf beobachten.

## Prüfergebnisse

- Windows x64, Node 24.20.0. Der erste Gesamtlauf scheiterte am Typ des wieder eingelesenen Testentwurfs. Die Testdaten werden jetzt mit dem echten Schema gelesen. Details stehen bei den drei betroffenen Tickets.
- `MINIMAP_TEST_WORKERS=7 npm run check` erfolgreich. 12.590 Tests bestanden, 40 übersprungen. 1.229 Testdateien bestanden, zwei übersprungen. Formatierung, Typprüfung, Lint, Build, Einstiegsbudget und Fallow bestanden. Größere Chunks meldet der Build weiterhin als Hinweis.
- `npm run quality:change -- --base 12e8b69dc` erfolgreich. Keine neuen Befunde, ein geerbter CSS-Hinweis in NativeQueue.vue.
- Webtests mit Chromium und WebKit, insgesamt 168/168. Electron gezielt wie oben. Fenster-, Versions- und Speicherfehler wurden mit kontrollierten Adaptern beziehungsweise Komponenten geprüft. Keine Live-Konten, keine eigene macOS- oder Linux-Abnahme. Kein Gesamturteil für die Veröffentlichung.
