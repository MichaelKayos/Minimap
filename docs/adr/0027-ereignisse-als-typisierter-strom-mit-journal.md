# Ereignisse als typisierter Strom zum Lesen, mit Journal

Entschieden am 17. Dezember 2026 als Teil des Bereichs [Erweiterungen](../../.scratch/erweiterungen/spec.md) (Q29–Q37). Ergänzt [ADR 0014](0014-ausgaben-und-ereignisse-als-schemas.md), [ADR 0021](0021-eine-plugin-api-fuer-kern-und-nutzer.md) und [ADR 0024](0024-ein-vertrag-ueber-jede-verbindung-kein-daemon.md).

**Ausgangslage.** Erweiterungen und Integrationen wie die CLI wollen wissen, was in Minimap geschieht: Eine Session wartet, ein Ticket wurde verschoben, ein Ordner wurde geöffnet. Die API v1 aus PR #49 kennt dafür nur `follow` und `poll` auf Dateien. Wer mehr wollte, müsste Zustand abfragen und vergleichen oder an internen Stores hängen. Der Vertrag kennt Ereignisse schon als Richtung vom Hauptprozess zur Oberfläche (ADR 0014). Seit ADR 0024 gehen sie über jede Verbindung (`evt`), nicht nur an Fenster.

**Entscheidung.**

- Der Kern veröffentlicht eine **geschlossene Liste typisierter Ereignisse** als Einträge des Vertrags. Jedes hat ein Valibot-Schema und `clients` und heißt `<bereich>.<was-geschah>`. Die Nutzlast trägt nur Kennungen, Marken und Wörter aus geschlossenen Mengen, keine Inhalte.
- **Ereignisse sind nur zum Lesen.** Kein Abonnent kann eine Aktion verhindern oder Daten ändern. Gehandelt wird über Befehle und die API v1.
- Jedes Ereignis entsteht an **genau einer Stelle** im Kern über einen Port `EventSink`. Der Sink vergibt `id` und `at`, schreibt ins Journal und verteilt an die Abos der Verbindungen.
- **Live plus Journal:** Ein Journal mit JSON-Zeilen unter den Nutzerdaten hält höchstens 7 Tage und 50 MB. Der Cursor ist die `id` eines Ereignisses, `<startkennung>:<nummer>`. `events.since(cursor)` liest nach; ein abgelaufener oder unbekannter Cursor liefert `reason: 'expired'`. Die CLI liest die Datei ohne laufende App. Format und Ort: [docs/ereignisse.md](../ereignisse.md#journal-und-cursor).
- **Gegendruck durch Trennen:** Clients quittieren, was sie verarbeitet haben (`events.ack`). Wer zu viel unquittiert lässt, wird mit `slow-consumer` getrennt und liest über den Cursor nach. Ereignisse fallen nie still weg. Fenster sind davon ausgenommen (Nutzerentscheidung 2026-12-18): Sie lassen sich nicht trennen, ohne die Oberfläche zu verlieren, bekommen weiter alles und lesen nach einem Neuladen über `events.since`.
- Erweiterungen dürfen **eigene Ereignisse** unter `ext.<id>.*` mit Schema im Manifest senden, aber keine des Kerns.

**Warum.**

- Ein Strom zum Lesen hält die Invarianten im Kern. Weil niemand eingreifen kann, entsteht kein zweiter Schreiber in einer Session, keine Meldung, die den Nutzer stört, und keine Reihenfolge von Hooks, die man verstehen müsste.
- Kennungen statt Inhalte halten Ereignisse klein und das Journal frei von Code, Text und Terminal-Ausgabe. Wer Inhalte braucht, liest sie mit den Rechten seiner Verbindung über die API.
- Eine Stelle je Ereignis verhindert, dass dasselbe Geschehen zweimal mit verschiedener Nutzlast gemeldet wird. Ein Test kann das festhalten.
- Das Journal gibt Integrationen einen Weg ohne Lücken, ohne einen Daemon (ADR 0024). Der Stand bleibt in Dateien, SQLite und bei Claude Code; das Journal ist nur der Weg dorthin.

**Verworfen.**

- **Hooks, die vor einer Aktion eingreifen** (Veto beim Schließen, Daten anreichern): mächtiger, gefährdet aber Ruhe und Invarianten und macht Abläufe schwer vorhersagbar. Wiedervorlage nur für einen benannten Fall mit Grilling.
- **Nur live:** einfacher, aber jede Integration müsste nach dem Verbinden den ganzen Stand vergleichen, und die CLI ohne App sähe nichts.
- **Ein unbegrenztes Log als Quelle der Wahrheit** (Event Sourcing): würde den Stand zweimal halten und widerspricht den Dateien als Wahrheit (Board, Tickets) und Claude Code als Besitzer der Sessions.
- **Hochfrequente Ereignisse** (Terminal-Ausgabe, Tasten): gehören in eigene Ströme mit Flusskontrolle (ADR 0026), nicht in den Katalog.

**Folgen.**

- Tickets erweiterungen/14 (Katalog), 15 (Journal), 16 (Ereignisse in der API), 17 (MCP-Werkzeuge mit `list_events`).
- Jede Änderung an einem Ereignis steht in `docs/breaking-changes.md`.
- Die CLI (the-minimap-cli) bekommt das Format des Journals als Schnittstelle.
