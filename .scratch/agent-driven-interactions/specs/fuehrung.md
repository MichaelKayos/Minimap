# Leselast reduzieren und Entscheidungen prüfbar machen

Erweiterung vom 16. Dezember 2026 auf Grundlage der [Webrecherche](../research/auswahlseiten/leselast.md). Für den Agenten zählt die Aufgabe des Nutzers. Eine kurze Antwort bleibt im Gespräch. Bei mehreren Abhängigkeiten, Übungsaufgaben oder einer prüfbaren Analyse stellt der Agent eine interaktive Ansicht bereit.

| Aufgabe | Erste Ansicht | Abschluss |
| --- | --- | --- |
| Entscheiden | Eine konkrete Frage mit Folgen | Geprüfte Antworten senden |
| Lernen | Lernziel, Modus und Bewertung | Lokal auswerten, optional teilen |
| Prüfen | Ergebnis, Stand, Risiko und fehlende Nachweise | Lesen, Befunde auswählen oder Folgeauftrag vorbereiten |

## Leitlinien für den Agenten

1. Bekannte Fakten aus Code und Dokumenten selbst ermitteln. Eine bereits bestätigte Angabe nur bei geänderter Grundlage wieder vorlegen.
2. Pro Ansicht ein Ziel und eine vorrangige Aktion. Zeige die wichtigste Konsequenz und den relevanten Nachteil je Alternative. Begründe die Empfehlung auf Nachfrage. Kritische Risiken, widersprüchliche Belege und nicht ausgeführte Prüfungen sind immer erkennbar.
3. Kurze Zusammenfassung im Gespräch mit Verweis zur richtigen Fassung. Details, Belege und vollständige Textansicht gezielt öffnen. Wiederholte Werkzeugausgaben gruppieren. Eine belastbare Aussage muss bis zur Quelle zurückverfolgbar sein.
4. Keine automatische Navigation bei Auswahl. „Weiter“ arbeitet lokal. Jede Übermittlung benennt Ziel und Inhalt. Bei risikoreichen Entscheidungen kann die eigene Einschätzung vor Anzeige der Empfehlung abgefragt werden. Keine automatische Freigabe über Quiz, Bericht oder Sammelauswahl.
5. Beim Wiedereinstieg erscheinen letzter bestätigter Stand, geänderte Voraussetzungen und nächste offene Aufgabe. Änderungen an Daten oder Lösungsschlüssel erzeugen eine neue Fassung.

## Grilling

Der Agent ordnet die offenen Fragen nach Abhängigkeiten und beginnt mit derjenigen, die wichtige Verzweigungen klärt. Eng gekoppelte Felder dürfen zusammenstehen. Übersichts- und Einzelansicht lesen denselben Entwurf. Die Übersicht zeigt Antworten, Abweichungen, offene Punkte und Annahmen mit direktem Bearbeiten. Kommentare gehören zu genau einer Frage und deren Zweig. Eigene Antwort, fehlende Information recherchieren, vertagen und ablehnen sind verschiedene Aktionen.

Bei geänderter Voraussetzung verliert ein inaktiver Zweig seine Wirkung auf Fortschritt, Pflichtprüfung, Vorschau und Versand. Beim Rückwechsel bleiben Entwürfe erhalten und müssen neu bestätigt werden. Neue Pflichtfragen sperren den Abschluss. Freitext, der keinem Zweig entspricht, geht ausdrücklich als solcher zur Klärung an den Agenten. Eine frühere Auswahl darf daraus nicht abgeleitet werden. Bei geänderten Empfehlungen zeigt die App den Unterschied und verlangt erneute Bestätigung. Auch nach einer abgeschlossenen Runde bleibt die Übernahme in ein Dokument separat prüfbar.

**Prüfbeispiel** – „Pilotteam“ führt zur Dauer. Nach dem Wechsel zu „Alle Nutzer“ zählt nur der Starttag. Ein Kommentar zur Dauer erscheint weder in der Zusammenfassung noch im Ereignis. Beim Rückwechsel kann der Nutzer Dauer und Kommentar erneut bestätigen.

## Quiz

Der Autor legt Lernziel, Quelle, Version, Aufgabenpool, Abschnitte, Modellösung, Punkte und gegebenenfalls Bestehensgrenze fest. Zeitlimits sind optional und zugänglich verlängerbar. Eine zufällige Reihenfolge muss pro Versuch reproduzierbar bleiben.

- **Pool** (Ticket 32) schränkt die Aufgaben nach Lernziel und Schwierigkeitsgrad ein. Ein Versuch zieht eine feste Zahl Gruppen; eine Gruppe ist eine Aufgabe ohne Bedingung mit den Aufgaben, deren Bedingungen auf sie zurückführen. Auswahl und Reihenfolge folgen aus einem am Versuch gespeicherten Samen. Beim Anlegen prüft der Host, dass jede Aufgabe des Pools auf einem Pfad erreichbar ist, Bedingungen nicht aus dem Pool hinauszeigen und genug Gruppen da sind. Pool, Lernziel, Schwierigkeitsgrad und Zeitgrenze ändern weder Bewertung noch Schlüssel. Adaptiv heißt hier: Pool und bedingte Pfade, keine Auswahl nach bisheriger Leistung.
- **Zeitgrenze** gilt nur im Selbsttest. Der Nutzer verlängert sie per Knopf, vor und nach Ablauf, bis zu zehnmal. Nach Ablauf nimmt der Versuch keine neue Antwort an, gibt aber nicht von selbst ab und teilt nichts; abgeben geht auch mit fehlenden Antworten.
- **Widerspruch** zu einer Aufgabe mit gezeigter Lösung geht nach Bestätigung als `request` mit `action: quiz_objection` an die Session: Quiz, Fassung, Aufgabe, Gegenstand (Lösung oder Beleg), Beleg der Fassung und Begründung, nie Antworten oder Punkte. Die Korrektur ist eine neue Fassung; der Nutzer bewertet einen älteren Versuch ausdrücklich dagegen neu. Die Bewertung bei der Abgabe bleibt stehen, die Neubewertung steht daneben, je Aufgabe mit früherem Stand. Geteilt wird weiterhin die Bewertung bei der Abgabe.

- **Lernen** bietet Hinweise, explizites Prüfen, richtige Lösung, Erklärung zu Fehlern und Beleg. Fehler lassen sich gezielt wiederholen. Erster Versuch und Wiederholung bleiben getrennt.
- **Selbsttest** lässt Antworten ändern und markieren. Die Übersicht zeigt fehlende Pflichtfragen. Erst nach Abgabe werden Lösung und Ergebnis sichtbar. Ein lokaler Lösungsschlüssel eignet sich für Selbsttests. Für beaufsichtigte Prüfungen gibt es keine Manipulationsgarantie.
- **Aufgaben** umfassen Einzelwahl, Wahr/Falsch, Mehrfachwahl, Kurztext, Zahl mit Einheit und Toleranz sowie manuell bewertbaren Freitext. Erweiterungen sind Zuordnung, Reihenfolge, Lücken, Bildmarkierungen mit Tastaturalternative und bedingte Szenarien.
- **Bewertung** verlangt standardmäßig bei Mehrfachwahl die exakte Menge. Bei Teilpunkten müssen Gewichtung, Abzug, Rundung, Unter- und Obergrenze vorab feststehen. Normalisierung von Text, Sprache, Dezimaltrennzeichen, leeren Antworten und Hinweisen ist explizit. Nur aktive Aufgaben zählen. Offene manuelle Prüfung zeigt ein vorläufiges Ergebnis ohne Bestehensaussage. Bei leerem Nenner „Keine bewertbaren Fragen“ anzeigen.
- **Selbstbestimmung** umfasst Widerspruch gegen Lösung oder Beleg, geprüfte Neubewertung bei neuer Version und lokale Speicherung. Freigabestufen sind kein Versand, aggregiertes Ergebnis oder ausdrücklich ausgewählte Einzelantworten. Vorschau benennt Empfänger und Umfang. Ein Fehler oder Neustart darf keine zusätzliche Abgabe auslösen.

## Bericht

Ein Bericht bündelt Befunde, Quellen und Prüfungen einer konkreten Revision. Zusammenfassung, Tabelle, Diagramm, Codeausschnitt und Export verwenden dieselben IDs. Unterschiedliche Darstellungen dürfen einander nicht widersprechen. Diagramme brauchen eine lesbare Alternative. Ein Filter ändert die Ansicht, nicht die Auswahl. Versteckte ausgewählte Einträge bleiben über Anzahl und Vorschau erkennbar.

Ein Befund enthält Beobachtung, Wirkung, Beleg oder benannte Beleglücke, Unsicherheit und nächsten Schritt. Die App öffnet die konkrete Quellstelle und kennzeichnet abweichende Arbeitsstände. Vergleichsregeln unterscheiden neu, unverändert, nachweislich behoben, nicht erneut geprüft und nicht mehr nachweisbar. Ein fehlender Befund beweist keine Behebung. Getrennt ausweisen, welche Tests liefen und welche Anforderung tatsächlich geprüft wurde.

Der Nutzer kommentiert einzelne Befunde und wählt sie für einen Ticketentwurf aus. Nur ausgewählte Befunde samt Revision und freigegebenen Kommentaren erscheinen in der Vorschau. Die App prüft Ziel, bestehende Dateien und Aktualität vor der Übernahme. Ein Bericht ohne explizite Frage hat keinen offenen Entscheidungsstatus. Eine daraus erzeugte Rückfrage wird separat referenziert und nur einmal gezählt.

## Produktprobe

Vergleiche bei gleichwertigen Aufgaben eine Chat-Runde mit zehn Fragen, die kompakte Liste und die geführte Ansicht. Variiere Reihenfolge, Unterbrechung, abhängigen Zweig und bewusst schwache Empfehlung. Messe Zeit bis zur begründeten Wahl, Fehler, unbegründete Zustimmung, Korrekturen und Wiederaufnahme. Beim Bericht müssen fehlende Prüfungen auffallen und Belege auffindbar sein. Beim Quiz mit zeitlichem Abstand erneut prüfen. Eine schnellere Bearbeitung bei mehr übersehenen Folgen gilt als Verschlechterung. Ergebnisse und Grenzen ohne Inhaltsprotokolle dokumentieren.
