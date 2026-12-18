Method: dual-agent (A: /root/designreview · B: /root/detector)

# Canvas-Editor · Impeccable-Review

Stand 983f69bec vor der Bedienrunde am 15.12.2026. Ziel ist der [Whiteboards-Clickdummy](../../../whiteboards/prototype/bibliothek/clickdummy.html#editor) mit den Zuständen #editor, #frames und #epic. Zwei unabhängige Prüfungen für 1280, 1030 und 700 × 800 Pixel. Die Bewertung bezieht sich auf den Ausgangsstand. Die Korrekturen haben eigene Funktionstests, keine neue Punktwertung.

## Gestaltung und Bedienung

Ticket, Session und README machen den Bezug zu Minimap sichtbar. Statuswörter und ruhige, schattenfreie Flächen passen zur Anwendung. Die verschachtelten Rahmen helfen bei der Orientierung. Die größte Hürde war die erste Bewegung auf der Fläche. Trotz aktivem Auswahlpfeil verschob Ziehen das Board. Beim Verbinden fehlten sichtbare Anschlüsse.

| Nr. | Heuristik | Punkte | Wichtigster Befund |
|---|---|---:|---|
| 1 | Sichtbarer Systemstatus | 3/4 | Lange Texte endeten ohne Hinweis |
| 2 | Vertraute Sprache | 3/4 | Pfeil und Verknüpfen schwer zu unterscheiden |
| 3 | Kontrolle | 2/4 | Zoomsprung beim Verbinden |
| 4 | Konsistenz | 2/4 | Auswahlwerkzeug verschob die Ansicht |
| 5 | Fehlervermeidung | 2/4 | Unbeabsichtigte Eingaben und doppelte Pfeile |
| 6 | Erkennbarkeit | 2/4 | Anschlüsse fehlten |
| 7 | Effizienz | 1/4 | Tastaturweg unvollständig |
| 8 | Übersichtlichkeit | 3/4 | Im Epic etwa 2 Pixel Schrifthöhe |
| 9 | Fehlerbehebung | 1/4 | Zweiter Startklick beendet Verbindung still |
| 10 | Hilfe | 1/4 | Gesten nicht erklärt |
| **Gesamt** | **Akzeptabel** | **20/40** | **Bedienung hat Vorrang** |

## Prioritäten

1. F1 · P0 · Tastaturverbindung mit Start, Ziel und Abbruch ermöglichen. Impeccable audit.
2. F3/F8 · P1/P2 · Ziehen der Auswahl zuordnen und das Mausrad am Zeiger zoomen lassen. Impeccable shape.
3. F4/F6 · P1 · Sichtbare Punkte und Vorschau ergänzen. Deckungsgleiche Verbindungen abfangen. Impeccable harden.
4. F5 · P1 · Auswahl und Bearbeiten in zwei erkennbare Zustände trennen. Impeccable clarify.
5. F7 · P1 · Stark verkleinerte Inhalte durch lesbare Rahmennavigation ergänzen. Impeccable adapt.

## Beobachtungen aus Nutzersicht

Die kognitive Last war mittel. Drei von acht Kriterien waren schwach. Aufteilung, Anzahl gleichzeitiger Entscheidungen und schrittweise Offenlegung litten unter acht Werkzeugen, fünf Farbfeldern und acht sichtbaren Kanteneinstellungen. Alex verschob beim Auswählen ungewollt die Ansicht. Sam erreichte per Enter nur das Werkzeug. Riley erzeugte unbemerkt doppelte Kanten. Eine Entwicklerin, die zwischen Sessions und Ticketprüfung wechselt, konnte bei 17 % die Statuswörter nicht lesen.

## Detektor

Der statische Scan der temporären Ausgangskopie meldete keine Treffer. Der Browser-Scan über CDP meldete neunmal gray-on-color für die aktive Minimap-Schaltfläche und sechsmal flat-type-hierarchy für den App-Rahmen. Die Browserbefunde enthielten keine Quellzeilen. 5,66:1 ist für den gemessenen Text ausreichend. Der Abstand von 12 zu 13 Pixeln zwischen Überschriften ist in einer Desktop-App allein kein Nachweis für eine falsche Hierarchie. Die effektive Größe der Karteninhalte beim Herauszoomen bleibt entscheidend.

## All Findings

| ID | P | H | Ort | Beobachtung | Korrektur im Entwurf |
|---|---|---|---|---|---|
| F1 | P0 | 7 | Werkzeug und Karten | Enter verliert den Fokus | C, Pfeiltasten und Enter, Escape zum Werkzeug |
| F2 | P1 | 7 | Kartenkopf | Nur Ziehen am Kopf bewegt | Pfeiltasten, Umschalt für große Schritte |
| F3 | P1 | 4 | Freie Fläche | Ziehen verschiebt Kamera | Auswahlrahmen und additive Auswahl |
| F4 | P1 | 6 | Kartenrand | Keine Anschlüsse | Vier Punkte, Vorschau und Einrasten |
| F5 | P1 | 5 | Textkarte | Einfachklick startet Eingabe | Doppelklick, F2 oder Enter |
| F6 | P1 | 5 | Kanten | Zweiter identischer Pfeil unsichtbar | Bestehende Verbindung markieren |
| F7 | P1 | 8 | Epic | 17 % Zoom macht Text unlesbar | Rahmenliste mit Anzahl und Sprung, Detailtext bleibt zoomabhängig |
| F8 | P2 | 4 | Mausrad | Scrollt statt zu zoomen | Zeigerzentrierter Zoom und separates Verschieben |
| F9 | P2 | 9 | Startpunkt | Erneuter Klick beendet Modus | Im Modus bleiben und anderes Ziel anfordern |
| F10 | P2 | 3 | Inspektor | Nach erstem Pfeil 100 auf 80 % | Ausschnitt erhalten, Inspektor optional |
| F11 | P2 | 1 | Langtext | Überlauf unklar | Fortsetzung nach Bearbeitung markieren, Eingabefeld scrollbar |
| F12 | P2 | 10 | Werkzeugleiste | Gesten nicht ersichtlich | Beschriftung präzisieren, Hilfe mit ? |
| F13 | P2 | 6 | Zugängliche Namen | Detailknöpfe ohne Bezug | Kartentitel in zugängliche Namen aufnehmen |
| F14 | P3 | 2 | Kanteninspektor | Automatisch abgeschnitten | Anschlussfelder untereinander |

## Entscheidungen nach der Review

1. Von links nach rechts zählt vollständiger Einschluss, von rechts nach links genügt eine Berührung. Während des Ziehens wechseln die Kontur und das Statuswort mit der Richtung.
2. Stark verkleinerte Epics zeigen Rahmennamen und Elementzahlen mit direktem Sprung ins Detail.

## Nachprüfung der Änderungen

Der [Clickdummy](../../../whiteboards/prototype/bibliothek/clickdummy.html#bedienung) wurde mit Playwright in Chromium unter Windows geprüft. Die funktionalen Ergebnisse beziehen sich auf das HTML. Für den produktiven Vue-Editor stehen die Abnahmekriterien in den Tickets 18 bis 21.

| Prüfweg | Ergebnis |
|---|---|
| Rad und Schwenken | Bei 1280, 1030 und 700 Pixeln blieb die Position unter dem Zeiger bis auf weniger als einen Pixel erhalten. Leertaste und mittlere Maustaste verschoben die Ansicht. |
| Auswahl | Derselbe Bereich erfasste eine vollständig umschlossene Karte nach rechts und zwei Karten einschließlich einer angeschnittenen nach links. Vier Karten wurden zusammen verschoben und mit einem Schritt zurückgesetzt. Escape brach eine laufende Auswahl ab. |
| Text und Tastatur | Einfachklick ließ die Notiz schreibgeschützt. Doppelklick und F2 öffneten das Feld. Escape brachte den Fokus zur Karte. Ein langer Text behielt das Mausrad beim Scrollen. |
| Kanten | Ziehen und Zweiklick erzeugten Verbindungen. C, Pfeiltasten und Enter schlossen den Tastaturweg. Wiederholung, falsches Ziel und Abbruch wurden geprüft. Die rechte Leiste blieb bis zur Menüwahl geschlossen. |
| Geometrie | Acht Griffe in drei Breiten, Gegenkante, Seitenverhältnis und Zahlenwerte geprüft. Objektfang, sichtbare Hilfslinie, Raster und Alt zur Umgehung separat erprobt. |
| Formen und Kontext | Palette mit acht Umrissen, Drag-and-drop, Klickplatzierung, Tastatur, Typwechsel und Kantenleiste geprüft. |
| Bibliothek | Einzeln und gesammelt aufklappbare Vorlagengruppen, Kategorie, kombinierte Tags, Favoriten und leere Treffer geprüft. Beim Wechsel der Pin-Anzahl sank der gemessene Versatz des Gruppenbaums von 110 auf 0 Pixel. |

Die drei Breiten decken verschiedene Fenstergrößen ab. Native Trackpadgesten, Touchscreens, reale Screenreader und die vollständige Electron-App wurden in dieser Runde nicht geprüft. Die 20 Punkte sind der Ausgangswert. Es liegt keine zweite unabhängige Bewertung vor.
