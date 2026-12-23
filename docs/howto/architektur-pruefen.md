# Eine Architekturänderung prüfen

Der Maßstab ist die nächste fachliche Änderung. Wie viele Stellen muss jemand verstehen, welche Rechte braucht die Änderung und woran erkennt man ihre Wirkung? Für ein Fundament-Review gelten die [Arbeitsanleitung](../../.claude/skills/foundation-review/SKILL.md) und die [Architektur](../architecture.md).

## Ziel und Ist getrennt festhalten

Für jede Behauptung die Basis und den geprüften Commit nennen. Einen realen Weg vom Auslöser bis zum Ergebnis verfolgen, einschließlich Abmeldung und Fehlerfall. Ergebnisse mit Datei, Zeile und Test belegen. Eine statisch vermutete Wirkung ausdrücklich als Vermutung kennzeichnen. Ein Ticket in der Prüfspalte wartet auf Abnahme.

| Verantwortung | Prüffrage | Gegenprobe |
| --- | --- | --- |
| App und Adapter | Wählt der Zusammenbau konkrete Infrastruktur aus, während der Fachcode nur seine Ports sieht? | Einen Adapter durch einen Testersatz austauschen. Welche fachlichen Dateien ändern sich? |
| Kern und Host | Wer bindet Projekt, Instanz, Rechte und Lebensdauer? | Projekt wechseln, während eine Antwort aussteht. Ein alter Aufruf darf keine Wirkung mehr haben. |
| Erweiterung | Welche Dienste fordert sie an und welche Beiträge gehören ihr? | Zweiten Anbieter einsetzen. Aktivieren, abschalten und neu starten. Abos, Timer und Antworten der alten Instanz zählen. Die Entfernungsprobe prüft Typgrenzen, die Laufzeit braucht eine eigene Gegenprobe. |
| Produktmodell | Welche Daten bestimmen die Entscheidung? | Eine Bedingung ändern. Vorschau, Erklärung und Produkt müssen dieselbe Auswertung nutzen. Die reine Entscheidung liest weder Uhr noch Dateien und startet keine Agenten. |
| Workflow und Ereignisse | Wer darf aus einer Tatsache einen Auftrag machen? | Doppelte Meldung, Cursorlücke, Wartepunkt, entzogene Freigabe und Wiederholung prüfen. Ein erneutes Anzeigen einer Prüfspur darf nichts ausführen. |
| Studio und Zugänge | Ist die Ansicht aus derselben fachlichen Quelle abgeleitet? | Ansicht, CLI und MCP nur für bereits implementierte Operationen vergleichen. Fehlende Zugänge als Lücke dokumentieren. |
| Nachweise und Diagnose | Welche Fassung und welchen Geltungsbereich belegt die Messung? | Eine Quelle ändern oder entfernen, das Projekt neu öffnen und erneut prüfen. Ein gefundener Test ist kein bestandener Test. Diagnosemeldungen dürfen keine Workflow-Befehle erzeugen. |

## Änderungskosten messen

Zwei Fälle auf demselben Stand durchspielen. Erst einen neuen Vertrag einführen, dann eine zweite fachliche Verwendung ergänzen. Pro Fall getrennt zählen, welche Dateien für Fachlogik, Infrastruktur, reine Weiterleitung, Verträge, Übersetzungen und Prüfungen geändert wurden. Jede zusätzliche Liste braucht einen konkreten Grund. Bei einer Abstraktion nennen, welche doppelte Entscheidung oder Weiterleitung sie entfernt. Eine einzelne große Sammeldatei kann trotz kleiner Dateizahl teuer bleiben.

## Code und Abnahme

- Englische Bezeichner, deutsche Kommentare und Testnamen. Sichtbare Texte in beiden Sprachkatalogen pflegen. Fremde Daten an der Grenze mit Valibot lesen. Fachfehler als Ergebnis mit geschlossenen Gründen liefern. Technische Fehler nach den bestehenden Regeln für Ports und IPC behandeln.
- Ein Fachbereich besitzt seine Schreibwege. Die App verdrahtet, der Host begrenzt den Kontext, der Renderer zeigt den Stand. Ein Katalogeintrag erteilt keine Berechtigung. Siehe [Ereignissichten](../adr/0040-gefilterte-ereignissicht.md) und [deklarative Entscheidungen](../adr/0041-deklarative-entscheidungen.md).
- Reine Renderer-Module importieren weder Vue noch Pinia. Auch ein Vue-Typ wie `InjectionKey` gehört zum Composable, das den reaktiven Vertrag besitzt. Der Vergleich zweier Versionskennungen braucht kein Framework.
- Tests unter `tests/unit` spiegeln den Quellpfad. Reine Renderer-Logik bekommt einen Node-Test. Ein neuer Nutzerweg über Prozessgrenzen erhält eine [Journey](e2e-journey.md). Eine geänderte Oberfläche in der isolierten Live-App prüfen. Keine echten Nutzersessions verändern.
- Die geltenden [Ticketregeln](../agents/issue-tracker.md) und die [Definition of Done](../../DEFINITION_OF_DONE.md) lesen. Prüfbefehle, Basis, Commit, Fehler und Nachlauf protokollieren. Die Akzeptanzkriterien erst nach den vorgeschriebenen Prüfungen markieren. Ein Review schließt keine Tickets.

## Beispiel für eine prüfbare Empfehlung

Beim Hinzufügen einer beobachteten Quelle darf der Plugin-Autor weder die zentrale Routenliste noch den Inventar-Renderer erweitern müssen, solange eine vorhandene Art ausreicht. Im Test die Quelle zweimal schließen, dann eine verspätete Meldung schicken. Die Bilanz muss genau eine beendete Registrierung zeigen und der Zähler muss unverändert bleiben.
