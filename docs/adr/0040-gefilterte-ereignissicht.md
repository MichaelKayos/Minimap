# Gefilterte Ereignissichten für Anzeigen und deklarative Pakete

Entschieden am 21. Dezember 2026 durch den Nutzer für [Erweiterungen 50](../../.scratch/erweiterungen/issues/50-leserecht-und-eingriff.md). Ergänzt [ADR 0021](0021-eine-plugin-api-fuer-kern-und-nutzer.md) und [ADR 0033](0033-ereignisse-gehoeren-ihrer-erweiterung.md).

## Entscheidung

Der Host stellt reinen Anzeigen und deklarativen Paketen ausschließlich eine gefilterte Lesesicht zur Verfügung. Er leitet Identität, Umgebung und erlaubte Felder aus dem freigegebenen Kontext ab. Live-Ereignisse und nachgelesene Einträge verwenden dieselbe Auswahl. Der Host entfernt unzulässige Verweise bereits vor Suche, Zählung und Darstellung.

| Empfänger | Darf lesen | Darf eingreifen | Prüfung |
| --- | --- | --- | --- |
| Kern | Fachlich erlaubte Quellen seines Auftrags | Nur über den zuständigen Dienst und dessen Regeln | Dienst am Befehlseingang |
| Reine Anzeige, auch innerhalb einer Erweiterung | Freigegebene Projektion | Nein | Host beim Erzeugen und Aktualisieren der Ansicht |
| Deklaratives Paket | Freigegebene Projektion, lokale Beispieldaten | Nein, auch keine Registrierung eines Eingriffs | Host beim Laden und bei jeder Abfrage |
| Ausführbare Nutzererweiterung | Im freigegebenen Geltungsbereich | Nur für ausdrücklich freigegebene Eingriffe | Host bei Registrierung und unmittelbar vor der Wirkung |

Eine Prüfanzeige kann den Stand eines wartenden Laufs sehen. Sie erhält weder die Registrierungsfunktion noch ein Objekt, über das sie eine Antwort einspeisen könnte. Eine ausdrücklich freigegebene ausführbare Erweiterung muss den Eingriff für genau diesen Lauf durchführen dürfen. Bei Widerruf entfernt der Host die Registrierung, entzieht die Sicht und verwirft ausstehende Antworten vor ihrer Wirkung. Eine erforderliche Prüfung bleibt bei Ausfall offen.

## Kompatibilität und Grenzen

Eine ältere Lesefreigabe, die Installation oder eine neue Paketversion erteilen kein Eingriffsrecht. Für ältere Manifeste ohne passende explizite Freigabe bleibt der Eingriff bis zur Bestätigung gesperrt. Bereits genehmigte verpflichtende Prüfungen dürfen beim Wechsel nicht still entfallen. Unbekannte oder veraltete Zuweisungen liefern keine Daten. Der bestehende Ereignisstrom bleibt die einzige Quelle.

Die Trennung beschränkt die übergebenen Schnittstellen. Gemeinsame Prozesse bieten keine technische Isolation für beliebigen fremden Code. Veröffentlichung, Herausgeberprüfung und Rückruf eines Marktplatzpakets bleiben Gegenstand von Studio 45. [Erweiterungen 51](../../.scratch/erweiterungen/issues/51-lesende-projektion.md) setzt die Entscheidung am gemeinsamen Host um. Dieses Dokument erteilt keine Freigaben.

[Umsetzung, Migration und Prüfnachweise in #317](../../.scratch/studio-ecs/research/ereignisse-317.md).
