---
title: "Workflow-Board für Markdown-Tickets"
description: "Das Workflow-Board zeigt die Features und Tickets eines Ordners als Kanban-Board und startet aus einer Karte eine Session mit dem passenden Auftrag."
---

# Workflow-Board für Markdown-Tickets

## Ziel

Minimap zeigt die Features und offenen Tickets eines Ordners neben dem Session-Raster. Ein Feature öffnet sein eigenes Kanban-Board. Aus einer Karte lässt sich eine Session mit dem richtigen Ticket, seinen Unterlagen und einem überprüfbaren Auftrag starten. Das Board stützt sich auf die bestehenden Markdown-Dateien, die Nutzer und Agenten ohnehin pflegen.

Der [Clickdummy](../prototype/ai-workflow/clickdummy.html) ist die Referenz für Bedienung und Oberfläche. Die [Hinweise zum Clickdummy](../prototype/ai-workflow/README.md) beschreiben die Prüfung und seine Grenzen. Der [AI-Workflow](../../../docs/ai-workflow.md), die [Tracker-Regeln](../../../docs/agents/issue-tracker.md) und die [Triage-Labels](../../../docs/agents/triage-labels.md) bleiben Grundlage für die Ticketführung.

## Feature-Übersicht und Board

- Das Session-Raster bleibt der Einstieg. **Features** öffnet die Übersicht mit Feature-Name, relativem Ordnerpfad und Ticket-Zahlen für offen, blockiert und geschlossen. Blockierte Tickets zählen zu den offenen. Die Übersicht nutzt die verfügbare Breite neben dem Explorer. Bei schmaler Ansicht wandern die Zähler unter den Namen.
- Ein Feature öffnet genau sein eigenes Board. Dort lassen sich Karten suchen und auf offene Tickets filtern. Neue Tickets landen im konfigurierten Eingang. Datei und Session behalten den Bezug zum selben Ticket, auch wenn sich die Spalte ändert.
- Die Ticket-Details bleiben neben dem Explorer bedienbar. **Übersicht** zeigt Auftrag, Spalte, Triage-Status, Blockaden, Dateireferenzen, Abnahmekriterien und Sessions. **Markdown** zeigt die zugehörige Datei. Die primäre Session-Aktion ist auch bei langen Tickets erreichbar.
- Die Workflow-Konfiguration ist über die Feature-Übersicht erreichbar. Die Übersicht selbst besteht aus Aktionen und Feature-Liste.

## Datenquelle und Konfiguration

- Voreingestellt ist `.scratch/` innerhalb der geöffneten Umgebung. Jedes unmittelbare Unterverzeichnis mit `spec.md`, `map.md` oder `issues/` ist ein Feature. Der Name kommt aus dem Titel der Spezifikation, ersatzweise aus dem Ordnernamen.
- Die Tickets eines Features liegen unter `issues/<NN>-<slug>.md`. Der Pfad relativ zur Umgebung identifiziert eine Karte. Nummerierte Abhängigkeiten beziehen sich auf das Feature des Tickets. Bei fehlenden oder offenen Abhängigkeiten zeigt das Board die Blockade.
- Die Einstellungen speichern je Umgebung den Ticket-Basisordner, stabile Spalten-IDs, Anzeigenamen, Reihenfolge, die Zuordnung der Triage-Status, eine Auffangspalte und die Vorlage für neue Sessions. Der Basisordner ist ein relativer Pfad in der Umgebung. Nach dem Wiederöffnen liest Minimap die Dateien erneut vom gespeicherten Pfad.
- Der Clickdummy zeigt als Ausgangspunkt **Eingang**, **Klären**, **Bereit**, **Bauen**, **Nachprüfen** und **Geschlossen**. Eine Umbenennung oder neue Reihenfolge ändert die Spalten-ID nicht. Für `resolved` gibt es eine geschlossene Spalte, die in der Konfiguration zugeordnet werden kann.

## Markdown als Arbeitsstand

Bestehende Tickets bleiben ohne Migration sichtbar. Minimap liest Überschrift, `What to build:`, `Type:`, `Status:`, `Blocked by:` und vorhandene Checklisten. Bei einem Kommentar hinter dem Status bestimmt das Statuswort die Zuordnung. Ohne verwertbaren Status landet die Karte im Eingang beziehungsweise in der konfigurierten Auffangspalte.

| Optionales Frontmatter | Verwendung |
| --- | --- |
| `title`, `description`, `type` | Angaben für Karte und Ticket-Details |
| `stage` | Stabile Spalten-ID, hat bei offenen Tickets Vorrang vor der Status-Zuordnung |
| `blocked_by` | Ticketnummern im selben Feature, `<feature>/NN` für ein Ticket in einem anderen |
| `references` | Dateipfade relativ zur Umgebung |
| `sessions` | IDs zugeordneter Sessions |

`Status:` bleibt der Triage-Status des Trackers. Beim Lesen unterstützt das Board auch einen `status`-Wert im Frontmatter. `resolved` hat bei der Spaltenzuordnung Vorrang. Beim Verschieben schreibt Minimap `stage`; zum Schließen müssen alle Abnahmekriterien geprüft und die Abhängigkeiten aufgelöst sein. Dabei wird der vorhandene Triage-Status an seiner Quelle aktualisiert. Andere Inhalte, Kommentare und unbekannte Frontmatter-Felder bleiben beim Schreiben erhalten. Ändert sich eine Datei parallel, zeigt Minimap den Konflikt und liest den aktuellen Stand neu ein, bevor weitere Änderungen gespeichert werden.

## Feature, Dateireferenzen und Sessions

- **Neues Feature** legt im eingestellten Basisordner einen neuen Unterordner mit `spec.md` und `issues/` an. Die Markdown-Spezifikation enthält Name und Beschreibung. Vorhandene Ordner oder Dateien bleiben bei Namenskollisionen erhalten. Ist es eingestellt (Standard), kommt das Ticket „Erstes Konzept“ dazu, und gleich startet daran eine Session, die den Nutzer nach dem Feature fragt. Ihre erste Nachricht ist je Umgebung einstellbar.
- Die Feature-Übersicht hat eine Suche nach Name, Ordner, Pfad und Beschreibung.
- **Neues Ticket** startet ebenso gleich eine Session am neuen Ticket, wenn der Haken im Dialog gesetzt ist; vorbelegt ist er mit der Einstellung (Standard: an). Sie hängt danach am Ticket.
- **Neuer Bug** legt ein Ticket vom Typ `bug` an. Statt einer Beschreibung fragt der Dialog, was passiert, und optional, was passieren sollte und welche Schritte den Fehler nachstellen; das steht als eigene Abschnitte vor den Abnahmekriterien, dazu Kriterien für die Behebung (das zu den Schritten nur mit Schritten). „Was passiert“ ist zugleich die Beschreibung auf der Karte, die den Typ rot markiert. Umgesetzt wird ein Bug, indem die Session ihn zuerst nachstellt und mit einem scheiternden Test belegt. Im Dialog **Neues Ticket** fehlt der Typ Bug.
- **Board | Liste** schaltet zwischen den Spalten und einer Liste derselben Tickets um: Nummer, Titel mit Beschreibung, Typ, Spalte und Stand samt Knopf für die Session, in der Reihenfolge der Spalten und darin nach Nummer. Suche, **Nur offene** und **Archiv zeigen** gelten auch hier, ein Klick auf den Titel öffnet die Details. Die Wahl gilt wie **Nur offene** für alle Boards (`workflowLayout` in `settings.json`).
- **Nur offene** blendet geschlossene Tickets und die geschlossene Spalte aus; der Zähler nennt, wie viele geschlossene fehlen. Der Schalter gilt für alle Boards und Fenster und bleibt über einen Neustart (`workflowOpenOnly` in `settings.json` im Profilordner).
- **Bearbeiten** im Board ändert Name und Beschreibung des Features im Frontmatter von `spec.md`; die Beschreibung steht nur dort. Der Ordner bleibt, damit Tickets, Sessions und Verweise gültig bleiben.
- **Neue Session** im Board startet ohne Dialog und ohne Ticket eine Session im Rahmen des Features, etwa für einen Screenshot aus dem Test. Sie wartet auf die nächste Nachricht; wird aus dem Befund mehr als eine kleine Korrektur, schlägt sie zuerst ein Ticket vor. Die erste Nachricht ist unter **Workflow konfigurieren** als eigene Vorlage einstellbar.
- **Archivieren** in den Ticket-Details setzt `Status: archived` und merkt den bisherigen Status in `archived_from`; ein offenes Ticket erst nach Rückfrage. Archivierte Tickets fehlen in Spalten und Zählern, **Archiv zeigen** blendet sie in einer eigenen Spalte ein. **Wiederherstellen** bringt den gemerkten Status zurück.
- **Feature einstellen** im Dialog **Bearbeiten** setzt nach Rückfrage die offenen Tickets auf `wontfix`, mit Vermerk unter „Comments“, und dann `Status: sunset` samt optionalem Grund in `spec.md`. Die Übersicht blendet eingestellte Features aus, **Eingestellte zeigen** zeigt sie. Ihr Board nimmt keine neuen Tickets, Verschiebungen oder Sessions an. **Wiederbeleben**, ebenfalls unter **Bearbeiten**, setzt `Status: active`.
- Der Auftrag einer Session folgt erst dem Status, dann dem Typ: Ein Ticket in `needs-triage` wird triagiert, eines in `needs-info` vervollständigt, eines in `ready-for-human` nur begleitet. Diese Tickets wechseln beim Start nicht in die Zielspalte. Erst `ready-for-agent`, `claimed` oder ein Ticket ohne Status wird umgesetzt.
- Dateien aus dem Minimap-Explorer lassen sich in ein geöffnetes Ticket ziehen oder per Dateiauswahl hinzufügen. Das Ticket speichert relative Pfade, zeigt eine Referenz je Datei und erlaubt das Entfernen der Verknüpfung. Die Dateivorschau und die Drag-and-drop-Ziele für Sessions bleiben nutzbar.
- **Session starten** öffnet die Startoptionen mit vorbefülltem Namen und erster Nachricht. Der Auftrag verlinkt auf Ticket, Spezifikation, vorhandene Dateireferenzen und die passende Agenten-Doku. Der Nutzer bestätigt den Start. Bei Erfolg erscheint die Session im Raster und am Ticket. Der Rücksprung funktioniert in beide Richtungen. Bei einem Startfehler bleibt die Karte in ihrer Spalte und erhält keine Session-ID.

## Umsetzung und Abnahme

Dateizugriffe laufen über die geöffnete Umgebung und die vorhandenen Hauptprozess-Grenzen. Neue IPC-Eingaben folgen der [Valibot-Entscheidung](../../../docs/adr/0002-valibot-fuer-den-ipc-vertrag.md). Dateipfade, Vorschau, Session-Start, Deutsch und Englisch und bestehende Tastaturwege knüpfen an die App an.

Die [Karte](ai-workflow-map.md) zeigt Reihenfolge und Abhängigkeiten der [Umsetzungstickets](../issues/). Das [Abnahmeticket](../issues/09-integrierte-abloeufe-pruefen.md) deckt alte Markdown-Dateien, Fehlerfälle, Wiederöffnen, Explorer und das bestehende Session-Raster ab. Für Tests werden Kopien von Tickets und eigene Wegwerf-Sessions oder ein nachgebautes `claude` verwendet.
