# KI-Profile und Agent-Editor · Behavior Tree

16. Dezember 2026 · Vor der Überarbeitung · dce02fc07

**24/40 · akzeptabel.** Die Simulation reagiert auf veränderte Zielprioritäten. Beim Bearbeiten kann ein neuer Ast unbemerkt wirkungslos bleiben oder eine Eingabe beim Verschieben verloren gehen.

| # | Heuristik | Punkte | Nächster Punkt |
|---|---|---:|---|
| 1 | Systemstatus | 3 | F6 · Ausschlüsse sichtbar halten |
| 2 | Alltagssprache | 3 | F5, F9 · Rang und Sperren erklären |
| 3 | Kontrolle | 1 | F2, F3 · Änderungen schützen |
| 4 | Konsistenz | 2 | F4, F7 · Speichern und Fokus eindeutig machen |
| 5 | Fehlervermeidung | 1 | F1–F4 · Regeln und Entwürfe erhalten |
| 6 | Wiedererkennung | 2 | F1, F5, F8 · Ziele am Knoten zeigen |
| 7 | Effizienz | 3 | F7, F12 · Tastaturposition erhalten |
| 8 | Visuelle Ruhe | 3 | F8, F10 · Testszene kompakt halten |
| 9 | Fehlerbehebung | 3 | F1, F6 · Zum Grund springen |
| 10 | Orientierung | 3 | F9 · Mindestzahl zeigen |

## Einordnung

Das Projektgedächtnis, die Trennung von Werkzeug und Freigabe und die Simulation ohne Modellaufruf passen zu Minimap. Nummerierte Äste und der aktive Knoten geben Orientierung. Die Zuordnung von Zielrang, Status und Entscheidung erfordert beim Tabwechsel viel Arbeitsgedächtnis.

Vier Prioritäten betreffen direkt den Entwurf. Neue Äste brauchen einen erreichbaren Platz. Beim Ändern und Verschieben im selben Dialog darf die Eingabe nicht verloren gehen. Verwerfen braucht einen Schutz, Speichern beim Board-Einsatz einen eindeutigen Namen.

Alex kann eine Änderung beim Umordnen verlieren. Sam findet beim Testen per Tastatur die Position nicht wieder. Wer mehrere Agenten betreut, muss beim Board-Einsatz wissen, welcher Profilstand gespeichert wird. Der Höhepunkt ist die nachvollziehbare Gegenprobe. Die größte Frustration entsteht, wenn die eigene Regel still übersprungen wird.

## Befunde

| ID | P | H | Ort | Problem | Maßnahme |
|---|---|---|---|---|---|
| F1 | P1 | 5,9 | + Ast | Neuer Ast hinter Immer | Davor einsetzen und Verdeckung sichtbar machen |
| F2 | P1 | 3,5 | Knotendialog | Pfeiltaste verwirft Inhalt | Reihenfolge und Inhalt gemeinsam übernehmen |
| F3 | P1 | 3,5 | Verwerfen | Alle Bereiche sofort verworfen | Umfang vor Bestätigung zeigen |
| F4 | P1 | 4,5 | Board-Einsatz | Speichern implizit | Bedingte Beschriftung |
| F5 | P2 | 2,6 | Aktionskarte | Zielrang und Status fehlen | Rang, Gleichstand und Zustand anzeigen |
| F6 | P2 | 1,9 | Testergebnis | Ausschlussgründe fehlen am Ende | Zusammenfassung und Sprünge |
| F7 | P2 | 7,4 | Ziele, Knoten | Fokus nach Verschieben verloren | Element fokussieren und Position ansagen |
| F8 | P2 | 6,8 | 720 und 390 px | Testszene verdrängt Baum | Kompakt starten |
| F9 | P2 | 2,10 | Einzelnes Blatt | Sperre ohne Grund | Mindestzahl erklären |
| F10 | P3 | 4,8 | Persönlichkeit, Fähigkeiten | Lange ungewichtete Listen | Auswahl und Anzahl zuerst |
| F11 | P2 | 7,9 | 390 px | Zurück am Ende verdeckt | Navigation vom Inhalt trennen |
| F12 | P2 | 1,7 | Schrittmodus | Fokus fällt auf body oder wechselt die Richtung | Beim Auslöser bleiben, Grenze berücksichtigen |

## Fragen der Review

Was soll beim Verschieben hinter den Auffangast passieren? Wie ausführlich soll der Pfad zur Entscheidung sichtbar bleiben?

## Frühere Bewertungen

Erste Review für den Behavior Tree. Die beiden älteren, abgeschlossenen Berichte dieser HTML-Datei bewerteten Leitstelle und Direktchat. Die Werte sind deshalb nicht direkt vergleichbar.

## Überarbeitung und Nachprüfung

Zwei unabhängige Impeccable-Reviews (tree_independent_a und tree_independent_b) untersuchten alle fünf Bereiche. Drei weitere Teilaufträge deckten Knotendialog, Profilentwurf und Testablauf ab. Ein frischer Prüfer kontrollierte den gemeinsamen Stand. Die Punktzahl oben gilt für die Ausgangsversion. Es gab keine zweite Bewertung nach dem Umbau.

- **F1, F2, F9** Neue Äste stehen vor „Immer“. Manuelles Verschieben bleibt frei. Die Warnung bietet „Davor einordnen“ an. Im Dialog werden Position und Inhalt gemeinsam übernommen oder verworfen. Die letzte Bedingung und die letzte Aktion bleiben mit Begründung geschützt.
- **F3, F4, F10** Vor dem Verwerfen zeigt der Dialog die betroffenen Bereiche. Bei Änderungen kündigt der Board-Button das Speichern an. Die Fähigkeiten zeigen Auswahl und Anzahl.
- **F5, F6** Zielrang und Status stehen an der Aktion. Zuerst erscheinen gewählte Aktion, Ziel und Erfolgskriterium. Aufklappen zeigt geprüfte Alternativen mit Gründen und trennt sie von ungeprüften Aktionen. Sprünge führen zur zuständigen Einstellung.
- **F7, F8, F11, F12** Arbeitsmodi und Testszene lassen sich einklappen. Nach dem Verschieben bleibt der Fokus erhalten. Im Schrittmodus bleibt die Navigation erreichbar.

Die Chromium-Probe prüfte den aktiven Knoten und die Tastatursteuerung in sieben Schritten bei 390, 700, 720, 1030 und 1280 Pixeln Breite. Weitere Fälle waren eine verdeckte Regel, eine deaktivierte Fähigkeit, abgeschlossene Ziele und das Wiederöffnen eines gespeicherten Profils. Der [Clickdummy](../../../design-studio/prototype/produktstudio-gesamt/clickdummy.html#actors&tab=4) simuliert Entscheidungen lokal ohne Modellaufruf. Die offenen Produktfragen stehen in [Ticket 58](../../issues/58-agent-editor.md).
