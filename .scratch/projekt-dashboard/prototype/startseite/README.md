# Startseite · Runde 2 von PR 60

[Recherche und Testplan](../../research/projekt-dashboard/iterations/ITER-02/research.md) · [Runde 1](../dashboard/README.md)

`npm run clickdummy -- projekt-dashboard/startseite` startet die Werkbank. Für eine einzelne Datei `npm run clickdummy:build -- projekt-dashboard/startseite` ausführen und [dist/clickdummy.html](dist/clickdummy.html) öffnen.

## Durchklicken

1. Direkt eine Aufgabe schreiben. Enter trennt Zeilen. Strg + Enter unter Windows und Linux oder Cmd + Enter unter macOS startet die simulierte native Session. Der Knopf zeigt das Kürzel des gewählten Systems. Die Vorgabe folgt dem Dialog für neue Sessions. Das vermeidet einen Start beim ersten Zeilenumbruch.
2. Projekt, Arbeitsordner und Anbieter am Composer wechseln. Ein Klick auf „Braucht dich“ öffnet die Rückfrage. Escape führt zurück. Der Entwurf bleibt je Projekt für die Dauer der Seite erhalten.
3. Ein Ticket direkt öffnen oder über „Alle anzeigen“ auswählen. Die Projektzeile führt zur Git-Änderungsliste und zum Workspace. „Alles gesehen“ blendet die Änderungen bis zum Neuladen aus.
4. Über „Projekte“ einen anderen Ordner mit seinen eigenen Zahlen wählen. Im neuen Ordner füllen die ersten Schritte den Composer vor.

## Zustände

| Hash | Prüffrage |
| --- | --- |
| `#start` | Kann ich sofort schreiben und den Zielordner erkennen? |
| `#auswahl` | Bleibt eine schon getippte Aufgabe bei der ersten Ordnerwahl erhalten? |
| `#ruhig`, `#neu` | Was hilft ohne offene Arbeit oder ohne Git? |
| `#start&last` | Bleibt die Rückfrage bei 15 Sessions und 23 Prüfungen sichtbar? |
| `#start&unbekannt` | Ist der fehlende Session-Status klar, bleiben Tickets nutzbar? |
| `#start&erstbesuch` | Fehlt der Vergleich ohne Besuchszeitpunkt? |
| `#start&ausblick` | Welche geplanten Bereiche verdienen später einen Platz? |
| `#start&panel` | Werkbank mit Schaltern öffnen. Wechsel der Randfälle lädt die Seite neu. |

## Grenzen

Die Startseite kombiniert die Projektwahl mit dem Überblick für **ein** ausgewähltes Projekt. Der Vergleich mit Runde 1 soll zeigen, ob diese Verdichtung hilft. Die frühere Dashboard-Variante bleibt unverändert. Kein Austausch der produktiven Startseite.

Werkbank, App-Stile, Logo und Anbieterzeichen stammen aus Minimap. Der deutsche Entwurf simuliert Projekte, Git, Verläufe, Zeiten, Anbieter und alle Aktionen im Arbeitsspeicher. Dialoge zeigen Zielausschnitte. Sie ersetzen weder den ganzen Workspace noch eine echte Session, Dateiauswahl oder Freigabeprüfung. Die Projektauswahl zeigt auch den Board-Fortschritt mit Beispieldaten. Der Ausblick bündelt Ideen aus PR 61, 68, 72, 75, 79, 100 und 107 separat. Keine dieser Ideen ist Voraussetzung für den Einstieg.
