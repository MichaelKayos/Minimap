# Review des Workspace-Clickdummys

[Clickdummy und Durchläufe](../prototype/gespeicherte-anordnungen/README.md) · [Plan](gespeicherte-anordnungen.md)

Zwei voneinander unabhängige Prüfungen bewerteten den Entwurf und die technische Umsetzung. Der Entwurfsreview betrachtete die Sessions-Übersicht, den Workspace, die Detailansicht, den Umschalter mit vielen Einträgen und das Öffnen einer zu kleinen Vorlage. Der technische Review verwendete Impeccable, prüfte die Semantik und untersuchte die Zustände im HTML. Reproduzierbare Interaktionen wurden zusätzlich im lokalen Chromium ausgeführt.

## Entwurfsbewertung vor der Politur

| Nielsen-Heuristik | Punkte von 4 | Schwerpunkt |
| --- | ---: | --- |
| Systemstatus | 2 | Aktive Ansicht außerhalb des Umschalters erkennbar machen |
| Übereinstimmung mit der Arbeitswelt | 3 | Quelle beim Speichern einer Ansicht zeigen |
| Kontrolle und Freiheit | 2 | Abbruch bei mehreren Entwürfen und Rückkehr zur aktiven Ansicht |
| Konsistenz und Standards | 2 | Menüansage, Tastaturbedienung und Drop-Vorschau zusammenführen |
| Fehlervermeidung | 2 | Zu kleine Vorlage und noch ausstehender Start |
| Wiedererkennen | 2 | Lange Namen und aktive Ansicht lesbar halten |
| Flexibilität und Effizienz | 2 | Felder ohne Ziehen bewegen und große Bibliotheken durchsuchen |
| Ästhetik und Minimalismus | 3 | Gliederung für viele Einträge mit bestehender Oberfläche verbinden |
| Fehler erkennen und beheben | 2 | Bei einem Kapazitätskonflikt zu passenden Vorlagen zurückkehren |
| Hilfe und Dokumentation | 1 | Wirkung der Speicheraktion im Dialog erkennbar machen |

Der Review vergab **21 von 40 Punkten** für den Ausgangsstand. Drei Perspektiven prägten die Politur. Beim ersten Anlegen einer Vorlage war die Abgrenzung zur gespeicherten Ansicht entscheidend. Beim Wechsel zwischen Agent-Sessions zählten Abbruch und Wiederfinden des Arbeitsstands. Bei Tastaturbedienung fielen vor allem die Feld- und Menüaktionen sowie der Weg durch die Stressliste auf.

## Befunde und Änderungen

| Priorität | Beobachtung | Änderung |
| --- | --- | --- |
| P1 | Beim Abbruch der zweiten Dateirückfrage blieb der erste verworfene Entwurf verloren. | Vor dem Wechsel alle Entscheidungen sammeln. Erst nach der letzten Bestätigung speichern oder verwerfen. |
| P1 | Die Kapazitätsprüfung kam nach der Anlage einer neuen Session oder Shell im „Daneben“-Ablauf. Ein Abbruch hinterließ einen Eintrag. | Platz vor dem Start prüfen. Der [Kapazitätsdialog](../prototype/gespeicherte-anordnungen/clickdummy.html#beside-capacity) zeigt Belegung und gewünschten Inhalt. Ein gezielt ausgewähltes Feld kann ersetzt werden. Zusätzliche Felder heben die feste Aufteilung nach Bestätigung auf. |
| P1 | Eine zu kleine Vorlage hatte „Leer öffnen“ als vorausgewählte Aktion. | „Andere Vorlage wählen …“ ist der sichere Primärweg. „Leer öffnen“ ist eine bewusste Alternative. Bei ausreichend Platz ist „Inhalte übernehmen“ vorausgewählt. |
| P1 | Eine zweite Vorlage konnte einen gefüllten, ungespeicherten Entwurf überschreiben. | Vor dem Ersetzen einen Entwurf mit geänderter Geometrie oder gespeicherter Belegung öffnen oder das Ersetzen ausdrücklich bestätigen. Abbruch lässt ihn stehen. |
| P1 | Der Umschalter konnte bei einem kleineren Fenster außerhalb des sichtbaren Bereichs bleiben. | Offene Menüs neu verankern und an der Höhe des sichtbaren Bereichs begrenzen. |
| P1 | Die Randvorschau zeigte eine andere Größe als der Drop in bestehenden Teilungen. | Vorschau und Drop verwenden im Workspace und in der Detailansicht denselben geplanten Baum mit denselben Mindestmaßen. |
| P1 | Ein vorhandenes Feld ließ sich nur durch Ziehen verschieben. | „Feld verschieben …“ bietet die Auswahl von Feld oder Workspace-Rand und Kante. Die Aktion verwendet dieselbe Geometrie wie ein Drop. |
| P2 | Feldmenüs kündigten eine Menürolle an, benutzten aber eine allgemeine Gruppe. Die Stressliste hatte für jeden Eintrag zwei Tabstopps. | Menürolle mit Pfeiltasten, Pos1, Ende und Fokusrückgabe. Die Bibliothek hat einen Tabstopp für die Liste. Alt+Pfeil springt zur nächsten oder vorigen Gruppe. Umschalt+F10 öffnet die Aktionen der aktiven Zeile. Suche meldet Treffer. |
| P2 | Die aktive Ansicht war außerhalb des Umschalters schwer wiederzufinden. Das Speichern aus der Detailansicht ließ die Quelle im Hintergrund offen. | Name und feste Geometrie stehen in der bestehenden Statusleiste. Die Speichervorschau zeigt die Arbeitsanordnung, die gespeichert wird. |
| P2 | Auswahl derselben Ansicht hob die Vergrößerung auf. Abgebrochene Drags konnten den Zoom oder den Fokus verlieren. | Eine erneut gewählte aktive Ansicht bleibt stehen. Ein abgebrochener Drag stellt seinen Ausgangsfokus und Zoom wieder her. |
| P2 | Strg+Umschalt+G scheiterte bei geöffnetem Explorer. Suchkürzel waren sichtbar, führten aber nicht zur Suche. | Übersicht und beide Suchwege direkt aufrufen. Im schmalen Fenster schließt Esc die Seitenleiste und gibt den Fokus zurück. |
| P3 | Ein kopierter Radius lag außerhalb der dokumentierten Skala. | Den App-Token verwenden. |

Die Gruppen **Arbeitsanordnung**, **Gespeicherte Ansichten** und **Anordnungsvorlagen** bleiben direkt in der Suchliste. Der aktuelle Gruppenname bleibt beim Scrollen sichtbar. Bei Tastaturfokus können sich lange Namen umbrechen. Der Plus-Knopf in der Workspace-Zeile bleibt entsprechend der gewählten Oberfläche erhalten. Sein zugänglicher Name und sein Tooltip lauten „Workspace wechseln“.

## Messwerte und Prüfung

| Vergleich | Zuvor | Nachher |
| --- | --- | --- |
| Abbruch bei zwei betroffenen Dateientwürfen | 1 von 2 Entwürfen erhalten | 2 von 2 Entwürfen erhalten |
| Beispielressourcen nach Abbruch eines Starts ohne freien Platz | 8 bei 7 Ausgangseinträgen | 7 bei 7 Ausgangseinträgen |
| Strg+Umschalt+G bei geöffnetem Explorer | JavaScript-Fehler | Sessions-Übersicht geöffnet |
| Vollständig sichtbare Listenzeilen im Stresszustand bei 900 px Höhe | 7 | 8 |
| Höhe des Umschalters im selben Stresszustand | 609 px | 659 px |
| Impeccable-Hinweise für das HTML | 1 | 0 |

Die Messung der Stressliste lief bei 700, 1030 und 1280 px Breite. Die sichtbaren Zeilen waren an allen drei Breiten gleich. Weitere Chromium-Durchläufe prüften den Wechsel mit ungespeicherten Dateien, die Detailansicht, Menü- und Tastaturinteraktionen, das Schließen leerer Felder und die Drag-and-drop-Pfade. Die Sichtprüfung verwendete Browseraufnahmen. Die statische Impeccable-Prüfung lief auf dem HTML. Ein Overlay wurde in der lokalen isolierten Browserprüfung nicht benutzt.

Der Clickdummy simuliert Dateien, Sessions und Prozesse. Dauerhafte Speicherung, echtes An- und Abhängen von Terminals und das Verhalten mit Betriebssystem-Screenreadern gehören zur späteren Implementierung und Abnahme.
