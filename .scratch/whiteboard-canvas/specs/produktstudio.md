# Whiteboards im Produktstudio

Abgleich vom 15. Dezember 2026 mit der Session „Feature-User-Flows konzipieren“, [PR 71](https://github.com/MichaelKayos/Minimap/pull/71), Stand c680dfdef. Die Anforderungen sind abgestimmt. Die technische Aufteilung unten ist ein Vorschlag. Die beiden Clickdummys haben noch keinen gemeinsamen Speicher.

## Stand im Clickdummy

Das [Beispiel mit Terminal, Desktop und Browser](../../whiteboards/prototype/bibliothek/clickdummy.html#studio) simuliert die Übergänge auf einer gemeinsamen Fläche. Die [Anleitung](../../whiteboards/prototype/bibliothek/README.md) beschreibt den Prüfweg. Die Projektobjekte leben nur im Speicher des Clickdummys. Er liest weder Interviews noch echte Sitzungen. Die Actor-Prüfung arbeitet mit simulierten Zuständen. Die Freigabe schreibt ausschließlich ins simulierte Prüfticket. Der externe Vorlagenaustausch ist in whiteboard-vorlagen/07 erfasst. Die produktive Laufzeit und der gemeinsame Studio-Zugriff gehören zur zurückgestellten Integration.

## Gemeinsamer Ablauf

Ein Interview kann ohne Feature oder Board beginnen. Erst nach ausdrücklichem Start der Recherche darf der entsprechende Studio-Ablauf ein Feature anlegen. Der kurze Weg von einer Idee über einen Clickdummy und Feedback zur nächsten Version bleibt möglich. Weder ein formaler Flow noch ein Actor oder ein Board ist dafür Pflicht.

Über das Feature und den Ribbon-Eintrag Whiteboards öffnet sich derselbe Editor. Die Bibliothek organisiert Boards. Der Canvas organisiert Platzierungen. Das Studio verwaltet die fachlichen Inhalte am Feature. Eine Arbeitssitzung kann enden, während das Board bestehen bleibt.

| Einstieg im Whiteboards-Entwurf | Ergänzung für das Studio | Ticket |
| --- | --- | --- |
| Bibliothek und Projektablage | Hauptboard am Feature, mehrere Fokusboards aus Clustern mit Rückweg | [Bibliothek 11](../../whiteboards/issues/11-feature-boards.md) |
| Projektinhalte mit Suche und Vorschau | Geteilte Objekte, Stand und Herkunft, private Quellen schützen | [Canvas 27](../issues/27-studio-bezuege.md) |
| Gruppen, einzelne Nodes und Pfeile | Reihenfolge bestätigen und strukturierte Schritte samt Alternativen übergeben | [Canvas 28](../issues/28-flow-auswahl.md) |
| Agentenauftrag mit Auswahl | Actor auf leerem Board, Modi, Rechte und Konfliktprüfung | [Canvas 29](../issues/29-actor-freigabe.md) |
| Ticketvorschläge | Entscheidung und Abnahme bis zum konkreten Schritt zurückverfolgen | [Canvas 30](../issues/30-flow-abnahme.md) |
| Vorlagen zum Start | In laufende Arbeit einsetzen und bereinigt austauschen | [Vorlagen 07](../../whiteboard-vorlagen/issues/07-studio-vorlagen.md) |

## Vorschlag für die gemeinsame Schnittstelle

- Das Studio vergibt stabile Identitäten für Feature, fachliches Objekt, Variante, Schritt und Revision. Whiteboards vergibt Board- und Platzierungs-IDs. Derselbe Schritt kann an zwei Orten verschieden aussehen. Titel, Dateipfad, Listenindex und Koordinaten dienen nie als gemeinsame Identität.
- Eine aktuelle Referenz folgt dem gewählten Objekt. Eine fixierte Referenz benennt zusätzlich die konkrete Revision der Variante. Eine eigenständige Kopie bekommt eine neue Identität. Vor dem Übergang in ein anderes Projekt müssen Freigabe und Zielbezüge neu geprüft werden. Fehlt eine Quelle, bleibt der Platz sichtbar und kann bewusst neu verbunden werden.
- Der Flow behält Ziel, Schritte, Entscheidungen, Systemreaktionen und Fehlerpfade. Seine Übersicht, Wireframes, visuelle Entwürfe, Clickdummy und Abnahme teilen den Schrittbezug. Eine Auswahl erzeugt nach Vorschau einen neuen Entwurf und bewahrt die Ausgangsnotizen. Bestehende Ticketaktionen, freie Linien und Flow-Übergänge haben unterschiedliche Bedeutungen.
- Die lokale Recherche bleibt im Profil. Bei einem Interview darf nur der ausgewählte und in der Vorschau bestätigte Text ins Projekt. Einfügen erteilt keine Freigabe zum Versand an einen Actor. Bei Kopien und Vorlagen dürfen auch verschachtelte Metadaten und erzeugte Beschreibungstexte keine privaten Inhalte weitertragen.
- Actor, Rolle, Persona, Simulation und Provider-Sitzung sind getrennt. Das Studio liefert die Identität und den erlaubten Kontext. Whiteboards zeigt Umfang und Änderungsvorschau. Vor dem Anwenden müssen alle betroffenen Stände und Rechte noch stimmen. Bei Konflikten bleibt die Auswahl zur erneuten Prüfung erhalten.

## Gemeinsame Prüfung vor der Umsetzung

1. Im Feature „Dateien“ zwei Rückmeldungen zum Verlassen einer geänderten Datei gruppieren. Erst einen einzelnen Text auswählen, dann über den Titel den Cluster. Aus der Auswahl ein Fokusboard erzeugen und zum Ursprung zurückkehren.
2. Variante A fragt vor dem Verlassen nach, B bewahrt einen Entwurf. A2 mit der Begründung „B offen bei externer Änderung“ fixieren. Im Ticket auf „Abbrechen“ in A2 verweisen. Erwartet werden unveränderter Text und dieselbe Ansicht.
3. A3 veröffentlichen. Das Hauptboard mit aktuellem Bezug zeigt A3. Fokusboard und Ticket bleiben bei A2. Ein auf A2 erstellter Actor-Vorschlag für den inzwischen geänderten Arbeitsstand erfordert erneute Prüfung.
4. Bei Textverlust die Abweichung direkt am Schritt markieren, zum Ticket zurückkehren und erneut prüfen. Ein bestandener Test allein erteilt keine menschliche Freigabe.
5. In einem zweiten Profil ohne Recherchepool und nach Vorlagenexport prüfen, dass weder lokale Quellen noch Sitzung, Schlüssel oder frühere Freigaben übernommen wurden.

## Zurückgestellt bis zur gemeinsamen Freigabe

Am 15. Dezember 2026 hat der Nutzer die Studio-Integration zurückgestellt. Das betrifft whiteboards/11 und whiteboard-canvas/27 bis 30. Sie bleiben auf needs-info. Whiteboard-Chat, Vorlagenaustausch und Fensterrahmen werden unabhängig umgesetzt. Vor einer späteren Freigabe ein gemeinsames Beispiel mit zwei Platzierungen und zwei Revisionen speichern und erneut öffnen. Dabei JSON-Canvas-Erweiterung oder Begleitdatei, Vergabe der IDs, Verhalten bei fehlenden Versionen, Kopien und gleichzeitigen Änderungen festlegen. Die Actor-Laufzeit bleibt eine eigene Entscheidung. Der Studio-Entwurf bringt keinen zweiten produktiven Canvas mit.

## Quellen im Studio-Branch

[Studio-Spezifikation A1–A13 und I1–I14](https://github.com/MichaelKayos/Minimap/blob/c680dfdef1932bea802e58bc3102c6ab258a4921/.scratch/design-studio/spec.md), [Interview](https://github.com/MichaelKayos/Minimap/blob/c680dfdef1932bea802e58bc3102c6ab258a4921/.scratch/design-studio/specs/ideation-interview.md), [Recherche](https://github.com/MichaelKayos/Minimap/blob/c680dfdef1932bea802e58bc3102c6ab258a4921/.scratch/design-studio/specs/research-im-studio.md), [Produktstudio](https://github.com/MichaelKayos/Minimap/blob/c680dfdef1932bea802e58bc3102c6ab258a4921/docs/produktstudio.md), [Akteure](https://github.com/MichaelKayos/Minimap/blob/c680dfdef1932bea802e58bc3102c6ab258a4921/docs/produktstudio-akteure.md) und [Studio-Tickets 28, 35–38](https://github.com/MichaelKayos/Minimap/tree/c680dfdef1932bea802e58bc3102c6ab258a4921/.scratch/design-studio/issues). Im [Studio-Clickdummy](https://github.com/MichaelKayos/Minimap/blob/c680dfdef1932bea802e58bc3102c6ab258a4921/.scratch/design-studio/prototype/produktstudio-gesamt/clickdummy.html) sind die Einstiege `#board`, `#flow` und `#actors` relevant.
