# 28: Von der Auswahl zum User-Flow

**What to build:** Einzelne Elemente oder Cluster als geordnete Auswahl zur Flow-Erstellung an das Produktstudio übergeben.

**Type:** task

**Blocked by:** 26, 27

**Status:** needs-info

Plan: [whiteboard-canvas/spec.md](../spec.md), Entscheidungen 25, 32, 39. [Studio-Abgleich](../../whiteboard-canvas/specs/produktstudio.md).

## Abnahmekriterien

- [ ] Ein Klick auf einen Text im Cluster übernimmt nur ihn. Über den Gruppentitel lässt sich die ganze Gruppe wählen. Die Reihenfolge ist vor Übergabe änderbar.
- [ ] Abbrechen lässt die Auswahl und Quellen erhalten. Erst die Bestätigung erzeugt im Studio einen Flow am Feature. Die ursprünglichen Nodes bleiben auf dem Board.
- [ ] Ziel, Schritte, Entscheidung, Systemreaktion und Fehlerpfad bleiben einzeln referenzierbar. Der Wechsel zwischen Übersicht, Wireframe und Clickdummy erhält den Schrittbezug.
- [ ] Zwei Boards können auf denselben Flow verweisen. Die Ableitung eines Flows erzeugt keine Ticketabhängigkeit und startet keine Automation.

## Comments

[Abgleich mit dem Produktstudio](../specs/produktstudio.md)

15.12.2026 · Zurückgestellt bis zur gemeinsamen Freigabe mit dem Produktstudio. Freigabe der Flow- und Schrittidentitäten fehlt. Kein automatischer Start.
