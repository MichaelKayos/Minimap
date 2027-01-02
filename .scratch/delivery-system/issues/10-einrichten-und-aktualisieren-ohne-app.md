# 10: Delivery System ohne App einrichten und aktualisieren

**What to build:** Ein Projekt ohne installiertes Minimap holt sich das Delivery System in einer bestimmten Version und stellt später auf eine neuere um.

**Type:** task

**Blocked by:** 01, 08

**Status:** needs-info — wartet auf eine Entscheidung des Nutzers

Plan: [Delivery System](../spec.md) · Entscheidungen D1, D4

**Was da ist:** „Projekt einrichten“ in der App legt Regeln und Ticket-Ordner an und merkt sich in `.minimap/setup.json` je Datei Vorlage und Nummer. Von den Skills kommt höchstens `minimap-tickets` mit. Ohne App gibt es keinen Weg.

**Zu entscheiden:**

1. **Wer schreibt ohne App?** ADR 0055 lässt das Projekt-Kit nur lesen, damit nicht zwei Programme dieselben Dateien ändern. Empfehlung: ein eigener Befehl zum Einrichten, der nur Dateien des Delivery Systems anlegt oder nach Ansicht der Änderung ersetzt. Das Kit bleibt lesend. Dagegen spricht: ein zweites ausführbares Stück im Projekt.
2. **Was kommt mit?** Empfehlung: Regeln, Ticket-Ordner und die Skills aus 08, alles andere als Zusatz. Dagegen spricht: Ein Team braucht dann einen zweiten Schritt.

Vorher sollten 01 und 08 gebaut sein. agent-driven-interactions/72 und workflows/56 gehen denselben Weg mit.

## Abnahmekriterien

- [ ] Beide Fragen sind entschieden und stehen als Entscheidung in der Spec, die erste auch als ADR.
  - Prüfung: critical · Eintrag mit Datum · manual
- [ ] Danach ist das Ticket in baubare Teile geschnitten.
  - Prüfung: standard · Tickets vorhanden · manual

## Comments
