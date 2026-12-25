---
title: "Whiteboard-Bibliothek"
description: "Whiteboards der Umgebung über das Ribbon erreichen, als Vorschau durchsuchen, in Gruppen ordnen und priorisieren."
epic: "whiteboards"
---

# Whiteboard-Bibliothek

## Entscheidungen

1. Whiteboards erhält einen eigenen Ribbon-Eintrag mit Übersichtsseite. Grundlage ist [PR 65](https://github.com/MichaelKayos/Minimap/pull/65), mit 6c1711875 in main übernommen.
2. Die Übersicht zeigt Vorschaukacheln und die Seitenleiste die Gruppen.
3. Die Reihenfolge ist manuell. Einzelne Whiteboards lassen sich anheften.
4. [Canvas](../whiteboard-canvas/spec.md) bleibt der Editor. [Vorlagen](../whiteboard-vorlagen/spec.md) sind ein eigener Teil des Epics.
5. Jede Gruppe hat ihre eigene Reihenfolge und ihre eigenen angehefteten Whiteboards. „Alle Whiteboards“ und „Ohne Gruppe“ sind ebenfalls unabhängig.
6. Gruppen lassen sich wie in einem Dateibaum verschachteln. Untergruppen haben eine eigene Reihenfolge und eigene Anheftungen.
7. Whiteboards haben zwei getrennte Speicherbereiche. „Persönlich“ liegt im lokalen Minimap-Profil, „Projekt“ in der jeweiligen Umgebung unter `.minimap/whiteboards/`. Projektdateien können über Git geteilt werden. Überholt für neue Projektboards: Sie liegen am Speicherort aus `ENVIRONMENT.md`, siehe [Gemeinsames System](specs/gemeinsames-system.md).
8. Im Kachelmenü lassen sich Whiteboards in beide Richtungen kopieren oder verschieben. Eine Kopie bleibt unabhängig vom Original.
9. Das Team teilt Projektboards, Gruppenbaum, Zuordnungen und Projektvorlagen über Git. Anheftungen und manuelle Reihenfolgen liegen pro Person und Projekt im lokalen Profil.
10. „Ansicht anpassen“ steuert persönlich sichtbare Werkzeuge, Integrationen, Abschnitte der Seitenleiste und Schnellaktionen. Ausgeblendete Funktionen bleiben über das jeweilige Menü erreichbar. Die Voreinstellung hält den Einstieg einfach.
11. Das Whiteboards-Panel folgt der bestehenden Minimap-Seitenleiste. Die Kopfzeile bündelt Suche und Anlegen. Darunter stehen Projekt und Persönlich, Bibliothek, angeheftete Boards und der aufklappbare Gruppenbaum.
12. Anheften und Loslösen sind auf jeder aktiven Whiteboard-Kachel direkt erreichbar. Bearbeiten, Duplizieren und das Kontextmenü sitzen bei der Kachel. Das Menü öffnet an der Karte oder am Mauszeiger.
13. Die Gruppenliste behält Position und Scrollstand beim Wechsel zwischen Gruppen mit unterschiedlich vielen angehefteten Boards. Nur der Pfeil klappt einen Zweig auf und zu. Der Gruppenname öffnet die Ansicht.

14. Eine Gruppe zählt direkt zugeordnete Boards. Jedes Board gehört höchstens einer Gruppe an. Beim Auflösen rücken Untergruppen eine Ebene nach oben und direkt zugeordnete Boards wechseln zu „Ohne Gruppe“. Ein Wechsel beginnt im Ziel ohne Pin. Anheftung und Reihenfolge anderer Ansichten bleiben erhalten. Gruppen sind unabhängig von Dateiordnern.
15. Der Einstieg startet im Projekt. Die Bibliothek führt stabile Board- und Gruppen-IDs. Ein Projektindex unter `.minimap/whiteboards/` enthält nur geteilte Metadaten und umgebungsrelative Ziele. Persönliche Boards, lokale Ansichten und Prioritäten liegen im Profil. Für vorhandene Dateien erfolgt die Zuordnung ohne Verschieben und ohne automatisches Umschreiben beim Öffnen.
16. Beim Kopieren und Verschieben gültige Verweise erhalten. Die Vorschau zeigt ersetzte Verweise vor der Freigabe. Nur wenn das Ziel dieselbe erlaubte Quelle erreicht, den relativen Pfad bei Bedarf neu berechnen. Sonst einen neutralen Platzhalter ohne Quellinhalt oder privaten Pfad verwenden. Keine referenzierte private Datei mitkopieren. Danach das Ziel ohne Pin öffnen.
17. Ein Feature kann über das Ribbon und den Feature-Kontext dieselbe Arbeitsfläche nutzen. Fokusboards erhalten einen Rückweg zur Ausgangsauswahl. Die [Studio-Integration](../whiteboard-canvas/specs/produktstudio.md) bleibt bis zur gemeinsamen Freigabe zurückgestellt. Die Bibliothek, der Editor und Vorlagen funktionieren unabhängig davon.

[Abnahme und Übergabe des Epics](specs/uebergabe.md)

## Tickets

- [01 · Wie arbeiten wir mit Whiteboards?](issues/01-clickdummy.md)
- [02 · Whiteboards im Ribbon öffnen](issues/02-ribbon.md)
- [03 · Boards finden und öffnen](issues/03-uebersicht.md)
- [04 · Gruppen verwalten](issues/04-gruppen.md)
- [05 · Anheften und manuell sortieren](issues/05-prioritaet.md)
- [06 · Persönliche und projektbezogene Whiteboards speichern](issues/06-speicherbereiche.md)
- [07 · Whiteboards kopieren und verschieben](issues/07-uebertragen.md)
- [08 · Whiteboards in der Seitenleiste](issues/08-seitenleiste.md)
- [09 · Persönliche Ansicht anpassen](issues/09-ansicht.md)
- [10 · Schnellaktionen und Kontextmenü](issues/10-kachelaktionen.md)
- [11 · Feature und Fokusboards verbinden](issues/11-feature-boards.md)
- [12 · Bibliothek lesen und beobachten](issues/12-bibliothek-lesen-und-beobachten.md) (Umbau der [Zielarchitektur](../architecture/specs/zielarchitektur.md), Schritt 9)
- [13 · Bibliothek schreiben](issues/13-bibliothek-schreiben.md) (Umbau, Schritt 9)

[Abgleich mit dem Produktstudio](../whiteboard-canvas/specs/produktstudio.md)

[Gemeinsamer Clickdummy](../whiteboards/prototype/bibliothek/clickdummy.html)
