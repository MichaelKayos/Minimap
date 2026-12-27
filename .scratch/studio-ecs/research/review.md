Method: dual-agent (A: /root/design · B: /root/detector)

# Projektkarte und Studio · Impeccable-Review

Stand vor der Überarbeitung vom 21.12.2026. **24/40, akzeptabel mit deutlichem Verbesserungsbedarf.**

| Nielsen-Heuristik | /4 | Beobachtung |
|---|---:|---|
| Systemstatus | 3 | Aktiver Schritt sichtbar, Herkunft der Vorschau unklar |
| Alltagssprache | 3 | Zu viele technische Begriffe beim Einstieg |
| Kontrolle | 3 | Öffnen kann bereits ändern |
| Konsistenz | 2 | Uneinheitliche Bedeutung von Öffnen |
| Fehlervermeidung | 1 | Fremdes Beispiel wirkt wie ein eigener Test |
| Wiedererkennen | 2 | Auswahl und Detail zu weit getrennt |
| Effizienz | 3 | Suche und Kürzel funktionieren |
| Reduktion | 3 | Zehn gleichrangige Bereiche |
| Fehlerbehebung | 2 | Rückwege teilweise unklar, vorläufige Wertung |
| Hilfe und Dokumentation | 2 | Grenze zur Simulation fehlt am Einstieg |

Minimap ist an Herkunft, Statusworten und dem Vergleich von Original und Variante erkennbar. Sam verliert bei wenig Platz die Zuordnung zwischen Auswahl und Detail. Alex kann beim schnellen Öffnen das Modell verändern. Eine Entwicklerin kann die Prüfung der Kopie mit einer unabhängigen Beispielsimulation verwechseln. Fünf von acht Lastkriterien fallen auf, darunter Fokus, Portionierung, Auswahlmenge, Arbeitsgedächtnis und schrittweise Offenlegung. Der stärkste Moment ist der direkte Vergleich. Die größte Unsicherheit entsteht bei der vermeintlichen Abnahme im Canvas.

## Priority Issues

F1 und F2 sind vorrangig. Öffnen muss die Revision erhalten. Eine Prüfung braucht die korrekte Fassung als sichtbare Grundlage.

## All Findings

| ID | Priorität | Ort vor Änderung | Problem und Maßnahme |
|---|---|---|---|
| F1 | P1 [DRAFT] | WorkflowStudio.vue:94, SystemStudio.vue:81 | Öffnen fügt einen Schritt hinzu. Eigene Aktion zum Hinzufügen mit Rücknahme. Impeccable harden. |
| F2 | P1 [DRAFT] | WorkflowStudio.vue:70–73,120 | Unabhängiger Canvas als Hauptaktion. Eigene Simulation vorziehen und Beispiel beschriften. Impeccable clarify. |
| F3 | P2 [DRAFT] | SystemStudio.vue:149,195, WorkflowStudio.vue:125 | Bei 700 px sind Bedingung und Details kaum sichtbar. Mehrzeiliger Einstieg, Bereichsauswahl vereinfachen. |
| F4 | P2 [DRAFT] | KarteRaster.vue:188, KarteUebersicht.vue:142, Projektkarte.vue:167 | Unter Last überlagern Details und Übersicht die Karte. Kontrast 3,7:1. Eigene Fläche und besser lesbare Beschriftung. |
| F5 | P3 [DRAFT] | SystemStudio.vue:127 | Rückziel fehlt. Ziel im Knopf nennen. |

Quellscan von elf Vue-Dateien ohne Treffer. Zehn Browserprüfungen in Chromium über CDP bei 1280 und 700 Pixeln Breite. Die Karte unter Last erzeugte 4 und 25 Meldungen, mehrere je Überdeckung. Gekürzte Titel allein sind kein Beleg für Unerreichbarkeit. Designprüfung zusätzlich bei 900 Pixeln Höhe. Kein Screenreader-Test.

## Ergebnis der Verbesserungen

| ID | Änderung | Gegenprobe |
|---|---|---|
| F1 | Ein fehlender Schritt hat eine getrennte Vorschau mit „Am Ende hinzufügen“ und „Verwerfen“. | Beim Öffnen von workflows/09 bleibt Stand 1 bestehen. Erst beim Hinzufügen wird daraus Stand 2. |
| F2 | Der eigene Ablauf öffnet über die Hauptaktion. „Canvas-Beispiel öffnen“ trägt den Zusatz „Ohne eigene Änderungen“. | Der Beispielrahmen ist unabhängig und erhält keine Testdaten der Kopie. |
| F3 | Vier fachliche Einstiege, optionale Technik, mehrzeilige Idee, Bereichsauswahl zum Aufklappen und begrenzte Schrittliste auf schmalen Flächen. | Die Auswahl des Workflow-Tickets und die Beschreibung des Systems sind bei 700 × 900 gemeinsam sichtbar. |
| F4 | Übersicht in eigener Fläche, standardmäßig eingeklappt. Details stehen bei geringer Breite unter der Karte. Die Schrift unbeteiligter Knoten ist weniger stark abgedunkelt. | Bei 700 × 800 enden Karte und Beginn der Detailfläche an derselben Koordinate. Die Ansicht „Weit“ hat keinen horizontalen Überlauf. |
| F5 | Das Rückziel nennt Projektkarte, Markierungen oder Workflows. | Der Aufruf im Workflow verändert keine Fassung. |

## Feinschliff und Messung

Der erste Workflow-Eintrag stand bei 700 × 900 vorher 539 Pixel unter der Oberkante und danach bei 297 Pixeln. Bei 1030 und 1280 Pixeln Breite verschob er sich von 409 auf 297 Pixel. Unter Last war die Kartenfläche bei 700 Pixeln Breite zuvor 761 Pixel breit, danach 700. Die Browserprüfung der belasteten Karte meldete nach der Änderung bei 700 × 800 und 1280 × 800 keine Treffer mehr. Das ist keine neue heuristische Bewertung.

[Vorher · Workflows](../assets/review/workflows-vorher.png) · [Nachher · Workflows](../assets/review/workflows-nachher.png) · [Einträge und automatisch erzeugte Felder](../assets/review/eintraege.png)

Eigene Objekte stehen vorne. Der Index lässt sich ab zwei Einträgen filtern. Die Felder zeigen die verwendenden Aktionen. Der Ablauf zeigt konkrete Statuswörter und ordnet technische Kennungen der optionalen Ansicht zu.

Die Browserprobe hat alle 56 Workflow-Tickets ausgewählt, den Wechsel über den Grenzwert 30 geprüft, eine Anfrage angelegt, gelesen, geändert und nach Bestätigung gelöscht. In der Übergabe blieben unvollständige Angaben gesperrt. Eine Änderung nach Bestätigung setzte den Status zurück.

Offen bleiben Tests mit realen Fachanwendern, Screenreader, einer produktiven Agentenanbindung und einem tatsächlichen Orchestrator. Das JSON ist ein Entwurf, keine Ausführungsgarantie. Die nächste Prüfung sollte messen, ob eine fachfremde Person die Anfrage bis zur exportierten Übergabe ohne Hilfestellung formulieren kann.
