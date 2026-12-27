Method: dual-agent (A: stars_design · B: stars_evidence)

# Studio-Favoriten · Impeccable-Review

16. Dezember 2026 · Erste Fassung vor dem Polishing · 33/40 · gut

Das Sternmuster aus dem Direktchat passt zur Studio-Navigation. Separate Klickflächen, gefüllte Sterne und der programmatisch erkennbare Zustand geben Orientierung. Interviews, Features und Prototypen bleiben ihren Abschnitten zugeordnet. Die Auswahl der neuesten Prototypversion erhält den Favoriten.

| Heuristik | Punkte | Nächster Punkt |
|---|---:|---|
| Status | 3 | F1 → 4 |
| Verständlichkeit | 4 | – |
| Kontrolle | 3 | F2 → 4 |
| Konsistenz | 4 | – |
| Fehlervermeidung | 3 | F2 → 4 |
| Wiedererkennen | 3 | F3 → 4 |
| Effizienz | 3 | F1 → 4 |
| Visuelle Ruhe | 4 | – |
| Fehlerbehebung | 3 | F4 → 4 |
| Hilfe | 3 | F3 → 4 |

## Prioritäten

1. F1 · P2 · adapt. Am Ende der Liste mit 38 Interviews kann der fokussierte Stern hinter der festen Überschrift verschwinden. Den Scrollabstand absichern.
2. F2 · P2 · harden. Nach dem Scrollsprung trifft der nächste Klick womöglich einen anderen Stern. Leseposition bei Mausbedienung schützen.
3. F4 · P2 · harden. Eine entfavorisierte Zeile kann aus der Kurzliste verschwinden. Direktes Rückgängigmachen anbieten.

## Perspektiven

Alex verliert die Arbeitsstelle beim Markieren benachbarter Einträge. Sam braucht einen sichtbaren Tastaturfokus. Eine Entwicklerin, die zwischen Demo und eigenem Projekt wechselt, kann das Zurücksetzen für Datenverlust halten. Bei 38 Interviews, 27 Features inklusive Beispiel und 15 Prototypzeilen helfen die kurzen Listen und die Suche. Neun Favoriten im ersten Abschnitt verdrängen erneut die Prototypen.

Wie viele Favoriten sollen unmittelbar sichtbar bleiben? Soll die Ansicht dem Stern oder der Leseposition folgen?

## All Findings

| ID | P | H | Ort | Problem | Maßnahme |
|---|---|---|---|---|---|
| F1 | P2 | 1,7 | Feste Überschrift | Erster Favorit beim Sprung verdeckt | Tastaturziel vollständig zeigen |
| F2 | P2 | 3,5 | Lange Liste | Scrollsprung und Fehlklick | Position erhalten |
| F3 | P3 | 6,10 | Beispielbestand | Zurücksetzen unerwartet | Speichergrenze kenntlich machen |
| F4 | P2 | 9 | Kurzliste | Entfernter Eintrag verschwindet | Rückgängig anbieten |
| F5 | P3 | 6 | Stern | Kleine Kontur schwer zu erkennen | Kontrast prüfen |
| F6 | P2 | 8 | Viele Favoriten | Kurzliste wird wieder lang | Kürzung und Zugriff abstimmen |

## Überarbeitung

- **F1 und F2** Bei Mausbedienung dient ein Nachbareintrag als Bezug für die Scrollposition. Bei Tastaturbedienung folgt der Fokus dem Stern mit Abstand zur festen Überschrift.
- **F3** Der Beispielbestand kennzeichnet seine Lebensdauer im Kopf der Sidebar. Projektbezogene Favoriten für gespeicherte Interviews und Features bleiben im Browser erhalten. Frei erzeugte Prototypen und ihre Markierungen leben nur im Tab.
- **F4** Die Bestätigung am unteren Rand bietet „Rückgängig“. Sie stellt auch die vorherige Reihenfolge wieder her.
- **F5** Der Stern behält die Größe aus dem Direktchat. Eine kräftigere Kontur und ein höherer Kontrast bei Mausbedienung helfen, ihn zu erkennen. Die Klickfläche bleibt 29 × 29 Pixel groß.
- **F6** In der Kurzliste stehen bis zu drei Einträge, jeweils die zuletzt gesetzten Sterne zuerst. „Alle anzeigen“ und Suche erschließen die weiteren Favoriten.

## Prüfweg

Im [großen Bestand](../../../design-studio/prototype/produktstudio-gesamt/clickdummy.html?bestand=gross#ideas) das letzte von 38 Interviews markieren, den Vorgang rückgängig machen und mit Leertaste wiederholen. Einen Prototyp markieren, über den Verlauf zu einer älteren Version wechseln und über die favorisierte Zeile wieder die neueste öffnen. Die [Browserprobe](../../../design-studio/prototype/produktstudio-gesamt/studio-flow.test.mjs) enthält zusätzlich die Isolation zwischen Projekten und das Anlegen einer zweiten Version.

Die Bewertung gilt vor der Überarbeitung. Die Nachprüfung bewertet konkrete Abläufe ohne neue Punktzahl.
