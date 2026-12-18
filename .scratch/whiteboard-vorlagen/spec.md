---
title: "Whiteboard-Vorlagen"
description: "Wiederverwendbare Vorlagen aus Whiteboards erstellen, bearbeiten und für neue Boards auswählen."
epic: "whiteboards"
---

# Whiteboard-Vorlagen

## Entscheidungen

1. Die [Bibliothek](../whiteboards/spec.md) bietet eine Vorlagenverwaltung. Neue Boards nutzen den [Canvas-Editor](../whiteboard-canvas/spec.md).
2. Projektvorlagen werden über Git im Team geteilt. Persönliche Vorlagen bleiben im lokalen Profil.
3. Standard ist das statische Layout. Mit Name, optionaler Gruppe und Vorlage lässt sich ein Board direkt erstellen. Der einfache Weg braucht weder eine Moduswahl noch einen weiteren Dialog.
4. Arbeitsvorlagen bieten zusätzlich Platzhalter, Rollen, Aufgaben, Übergaberegeln und optionale Backlog-Strukturen. Erst „Arbeitsablauf hinzufügen“ öffnet die Konfiguration. Die Auswahl ist bei jedem Erstellen zunächst aus.
5. Vorlagen lassen sich gruppieren, kategorisieren, mit Labels versehen und favorisieren. Die Organisation ist über das Ordnersymbol oder das Kontextmenü erreichbar. Die einfache Erstellung behält ihren kurzen Weg.
6. Labels erscheinen auf den Kacheln als dezente, rahmenlose Tags mit einem vorangestellten #. Ein Klick filtert nach dem Tag. Nur aktive Tags, Fokus und Hover werden hervorgehoben.
7. Wie bei Whiteboards öffnen und schließen Pfeile die einzelnen Vorlagengruppen. Ein Knopf neben „Vorlagengruppen“ klappt alle Zweige zusammen oder auf.

8. Vorlagen brauchen keinen vorinstallierten Bestand. „Projektstart“ ist ein Testbeispiel. Beim normalen Sichern als Layout bleiben gültige, im Ziel zulässige Verweise erhalten. Nicht auflösbare Verweise erscheinen vor der Übernahme als neutrale Platzhalter. Weder private Dateien noch persönliche Ausgaben, Pfade oder Berechtigungen kopieren.
9. „Arbeitsablauf hinzufügen“ ist bei jeder Erstellung aus. Erst danach sind Rollen, Aufgaben und Ticketziele konfigurierbar. Vor dem Anlegen alle Ersetzungen und Ziele zeigen. Es startet keine Session. Wechsel zurück zur Layoutkopie verwirft den Ablauf für diesen Vorgang.
10. Eine Vorlage gehört höchstens einer eigenen Vorlagengruppe und einer Kategorie an. Labels sind beliebig kombinierbar und müssen beim Filtern alle zutreffen. Favoriten sind persönlich. Kategorien und Labels entstehen bei der Zuordnung.
11. In ein laufendes Board rechts neben den Bestand einfügen, mit neuen IDs und nur internen Verbindungen. Der separate Austausch zwischen Projekten verwendet ausschließlich neutrale Struktur, Gestaltung, Platzhalter und Rollenplätze. Keine Projektverweise übertragen. Bei Import das Schema prüfen und Ziele neu wählen. Die Vorschau zeigt Auslassungen und lässt sich abbrechen. Dieser Weg benötigt keine Studio-Anbindung.

[Abnahme und Übergabe des Epics](../whiteboards/specs/uebergabe.md)

## Tickets

- [01 · Vorlagen verwalten](issues/01-verwalten.md)
- [02 · Mit einer Vorlage beginnen](issues/02-verwenden.md)
- [03 · Arbeitsablauf an einer Vorlage einrichten](issues/03-arbeitsablauf.md)
- [04 · Arbeitsvorlage prüfen und anwenden](issues/04-arbeitsvorlage.md)
- [05 · Vorlagen organisieren](issues/05-organisation.md)
- [06 · Favoriten und Filter](issues/06-favoriten.md)
- [07 · Vorlagen in laufende Boards einfügen und teilen](issues/07-studio-vorlagen.md)

[Abgleich mit dem Produktstudio](../whiteboard-canvas/specs/produktstudio.md)

[Gemeinsamer Clickdummy](../whiteboards/prototype/bibliothek/clickdummy.html)
