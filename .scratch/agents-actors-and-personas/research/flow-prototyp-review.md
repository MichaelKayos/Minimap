Method: dual-agent (A: journey_a_fresh · B: journey_b_fresh)

# Vom User Flow zum spielbaren Clickdummy

Dritte unabhängige Prüfung zu Versionswechseln und Feedback durch journey_versions_fresh. Ausgangsstand ecd5d2b7a. Chromium bei 320, 390, 1030, 1280 und 1366 Pixeln. Erste Messung dieses Übergangs.

## Ergebnis vor der Überarbeitung

29/40 Punkte. Der Stand ist am aktuellen Weg und der Zahl gespielter Ausgänge gut ablesbar. Die fachlichen Oberflächen unterscheiden sich erkennbar. Am Übergang erschweren konkurrierende Aktionen und unklare Versionsbezüge den Vergleich.

| Heuristik | Punkte von 4 |
|---|---|
| Status | 4 |
| Realitätsnähe | 3 |
| Kontrolle | 3 |
| Konsistenz | 2 |
| Fehlervermeidung | 3 |
| Wiedererkennen | 3 |
| Effizienz | 3 |
| Minimalismus | 2 |
| Fehlerbehebung | 4 |
| Hilfe | 2 |

## Prioritäten

1. Diagrammtest und Erstellung unterscheiden. Den Einstieg ins Spiel und die Rückkehr zur Entscheidung verkürzen.
2. Quellversion und freigegebene Änderungen beim erneuten Öffnen und Erstellen nachvollziehbar halten.
3. Tastaturfokus und Bezeichnungen im Spiel und in der Wegübersicht vereinheitlichen.

## Befunde

| ID | Priorität | Beobachtung |
|---|---|---|
| 1 | P1 | Test starten und Prototyp erstellen öffnen zwei Simulationen mit unterschiedlichen Folgen. |
| 2 | P1 | Nach dem Wechsel von #2 zu #1 führt der Rückweg über dieselbe Flow-Fassung zu #2. |
| 3 | P1 | Die nächste Flow-Fassung lässt freigegebene Texte weg. Der Verlauf behauptet dennoch eine Abstammung. |
| 4 | P2 | Ein angepasster Titel weicht vom aktuellen Schritt unter „Dein Weg“ ab. |
| 5 | P2 | Zwei Neustarts konkurrieren. Bei 390 px liegt der Rücksprung unterhalb des sichtbaren Bereichs. |
| 6 | P2 | Die Kopfzeilen beanspruchen rund 160 px, der Fokus landet auf der Version. |
| 7 | P2 | „Erneut scannen“ im Spiel und „Doppelscan“ im Verlauf sind schwer zuzuordnen. |
| 8 | P2 | Nach Neustart und Quellenwechsel geht der Fokus verloren. Mengenaktionen heißen nur „+“ und „−“. |
| 9 | P3 | Die Versionsmeldung überlagert unter anderem „Persona prüfen“. |

Die Erstnutzung leidet unter der unklaren Wahl am Einstieg, Tastaturnutzer verlieren beim Wechsel die Orientierung. Bei wiederholten Tests ist der Versionsbezug besonders wichtig. Die automatische Prüfung der Sammeldatei meldete 95 Treffer zu Farben, Fonts, Größen, Radien und einer Seitenmarkierung. Keiner ließ sich direkt dem neuen Übergang zuordnen.

## Entscheidungen

„Im Flow testen“ bleibt die Nebenaktion. Am Wegende führt „Anderen Weg ausprobieren“ zur letzten Entscheidung. Bei der Neuerstellung werden eindeutig zuordenbare Anpassungen übernommen und Zweifelsfälle zur Prüfung gezeigt.

## Änderung und Nachprüfung

- Die Aktion „Im Flow testen“ bleibt im Diagramm. „Prototyp erstellen“ startet das Spiel mit Fokus auf der ersten Überschrift. Versionswahl, Neustart und Kommentieren teilen sich eine Werkzeugleiste. Die Versionsmeldung entfällt beim Öffnen.
- „Anderen Weg ausprobieren“ öffnet die letzte Entscheidung mit den damaligen Eingaben. Bei „Hier bleiben“ bleibt der Notiztext editierbar. Der Warenkorb benennt beide Mengenaktionen für die Tastaturbedienung.
- „Wege“ verwendet die sichtbaren Aktionsnamen und ergänzt bei Abweichungen die Bedingung im Flow. Ein freigegebener Ergebnistitel steht auch beim aktuellen Schritt.
- „Zum Flow“ merkt die geöffnete Prototyp-Version. Der Rückkehrbutton nennt deren Nummer. Der Versionswähler bietet weiterhin die übrigen Fassungen an.
- Beim Erzeugen aus einem geänderten Flow vergleicht die Simulation Schritt, Ausgang und Ziel. Bleibt „Verwerfen“ nach Entfernen von „Speichern“ erhalten, wandert seine freigegebene Beschriftung mit. Die nicht mehr passende Beschriftung für „Speichern“ erscheint unter „Zur Prüfung“. Die bisherige Version bleibt spielbar.

[Browserprobe](../../design-studio/prototype/produktstudio-gesamt/README.md#vom-flow-zum-spielbaren-prototyp) · [Automatisierte Prüfungen](../../design-studio/prototype/produktstudio-gesamt/studio-flow.test.mjs)

Die ursprüngliche Bewertung gilt für den Stand vor der Überarbeitung. Die Nachprüfung umfasst konkrete Abläufe ohne erneute Punktevergabe.
