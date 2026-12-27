# Impeccable · User-Flow-Editor

Ausgangsstand 900e8079e, Demo Wareneingang. Drei unabhängige Prüfungen mit Chromium bei 1030 bis 1280 px Breite. Die Hierarchie im Einstieg ist ruhig, die drei Ausgänge sind gut unterscheidbar. Beim Bearbeiten und Testen gehen Bedeutungen und Bezugspunkte verloren.

| Heuristik | Punkte von 4 |
|---|---|
| Systemstatus | 3 |
| Alltagssprache | 3 |
| Kontrolle | 3 |
| Konsistenz | 2 |
| Fehlerprävention | 3 |
| Wiedererkennen | 2 |
| Effizienz | 2 |
| Gestaltung | 3 |
| Fehlerbehebung | 2 |
| Hilfe | 2 |

25/40. Die Arbeitsfläche passt zu Minimap. Spezifische Begriffe wie Doppelscan und Buchung offen tragen die Orientierung. Wer mehrere Wege vergleicht, muss den geänderten Weg suchen. Neue Knotentypen lassen inhaltliche Änderungen vermuten. Bei Tastaturbedienung geht der Fokus verloren.

## Schwerpunkte

1. Vergleich und Test müssen den sichtbaren Stand bewahren.
2. Bestehende Wege, Knotentypen und Vorschläge müssen im Kontext erreichbar bleiben.
3. Der Versionseditor darf überholte Schritte nicht zur Freigabe anbieten.

## Befunde vor der Überarbeitung

| ID | Priorität | Beobachtung und Korrektur |
|---|---|---|
| F1 | P1 | Nach einer Verzweigung verschwinden Randwege. Übersicht und Detail umschaltbar machen. |
| F2 | P1 | System und Fehlerpfad wechseln beim Vergleich den Typ. Semantik und Nummern bewahren. |
| F3 | P1 | Original startet den Vorschautest. Stand explizit anzeigen und beibehalten. |
| F4 | P1 | Nach einer Chatantwort rutscht der Vorschlag aus dem Blick. Direktzugriff anbieten. |
| F5 | P1 | Versionen zeigt unerreichbare Ergebnisse. Den gespeicherten Ablauf heranziehen. |
| F6 | P2 | Fokus springt auf den Dokumentkörper oder zur Testaktion. Aktiviertes Element erhalten. |
| F7 | P2 | Test zählt ab 1 statt Knoten 3. Knotennummer und Einstieg beibehalten. |
| F8 | P2 | Doppelscan meldet vor Bestätigung das Ende. Offene Aktion kenntlich machen. |
| F9 | P2 | Der letzte Ausgang verliert die Bearbeitung. Im Inspektor zugänglich halten. |
| F10 | P2 | Gleiche Ziele werden bei der Anlage anders behandelt als beim Ändern. Konvergenz erlauben. |

## Einordnung

Erste Messung dieser Route. Detector auf der gesamten HTML-Datei liefert fünf Schriftfunde in eingebetteten Ressourcen und eine Seitenmarkierung in einem anderen Muster. Keiner dieser sechs Treffer ist ein editorbezogener Defekt.

Die Detailansicht soll per Übersicht alle Wege zeigen. Der Test ab der Entscheidung hat Vorrang vor dem gesamten Ablauf.

## Nachprüfung am 17.12.2026

- [Wareneingang öffnen](../../design-studio/prototype/produktstudio-gesamt/clickdummy.html?bestand=flows#demo=scan), Flow prüfen und „Vorschlag 1 zurück zu Schritt 1“ senden. Der Zugriff auf den Vorschlag bleibt über dem Composer. Bei 390 px Breite bleibt nach dem Verkleinern die Antwort sichtbar.
- Detail und Übersicht wechseln. Bei 1030 px passen in der Übersicht sieben Knoten einschließlich des neuen Endes auf die Fläche, wenn man den ersten Vorschlag unverändert öffnet. Größere Graphen können in der Übersicht kleine Schrift haben. Für die Bearbeitung gibt es die Detailansicht.
- Original ab der Entscheidung testen. Der neue Ausgang fehlt dort und steht erst im Vorschautest zur Wahl. Nach dem Doppelscan ist die Bestätigung noch offen. Ein Neustart kehrt zur Entscheidung zurück.
- Zwei Wege zum selben Ergebnis führen und die Versionsliste öffnen. Das abgetrennte Ergebnis fehlt. Frühere Versionen bleiben erreichbar.

Die [Browser-Tests](../../design-studio/prototype/produktstudio-gesamt/studio-flow.test.mjs) prüfen die zentralen Zustandswechsel. Die Bewertung oben gilt für den Ausgangsstand. Eine zweite Punktebewertung erfolgte nicht.
