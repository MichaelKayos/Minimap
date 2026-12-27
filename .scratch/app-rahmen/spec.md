---
title: "App-Rahmen"
description: "Startseite, Fenster, Menüs, Tastaturbedienung, Sprache, Barrierefreiheit und Statusleiste."
sessions: ["80c58031-b649-48f9-883f-6e2af2a39c90","beac6c67-bdda-4c10-98da-dc8c60cbe89c","6d4e4caf-3d8f-4ac6-8154-617432507be0","d16b49b3-3a46-4f83-9b66-4647cfef0a07","113470fe-452a-4bf8-a798-fd3adf264fde"]
---

# App-Rahmen

Der Bereich sammelt die Tickets mehrerer früherer Features. Jedes Ticket nennt unter **Früher:** seine alte Nummer.

## Spezifikationen

- [Mehrsprachigkeit: Deutsch und Englisch](specs/i18n.md) (früher `i18n`): Minimap spricht Deutsch und Englisch, folgt beim ersten Start der Systemsprache und lässt sich im Menü sofort umstellen.
- [Eigener Fensterrahmen](specs/fensterrahmen.md): Eine Titelzeile im Stil der App ersetzt Titelleiste, Menüleiste und Kopfzeile; Tickets 28 bis 31.
- [Felder im Hauptbereich](specs/felder.md): Der Hauptbereich lässt sich wie ein Terminal-Multiplexer beliebig oft neben- und untereinander teilen, je Feld eine Session oder Datei, gemerkt je Umgebung; Tickets 37 bis 44, entschieden in 36.
- [Feste Anordnungsvorlagen und gespeicherte Ansichten](specs/gespeicherte-anordnungen.md) (Entwurf) untersucht füllbare Vorlagen und den Wechsel zwischen benannten Ansichten.
- [Tabs im Hauptbereich](specs/tabs.md): Eine Leiste über dem Hauptbereich hält Workspaces und Seiten als Tabs, ein loser Tab ersetzt Detailansicht und behaltene Anordnung, gemerkt je Ordner; Tickets 91 bis 100, Folgetickets 102 bis 115, [ADR 0049](../../docs/adr/0049-tabs-im-hauptbereich.md).
- [Ribbon und Seitenleiste](specs/seitenleiste.md): Eine Symbolleiste links wird die Hauptnavigation, die Seitenleiste zeigt den Inhalt des gewählten Bereichs; Tickets 64 bis 77.
- [Einstellungen neu](specs/einstellungen-neu.md): Die Seite Einstellungen zeigt einen Abschnitt zur Zeit, die Inbox als eigene Gruppe, Autopilot und Workflow als Abschnitte und speichert sofort; Clickdummy in 83.
- [Schließen in den Tray](../../docs/adr/0025-schliessen-legt-das-fenster-in-den-tray.md) (ADR 0025): Der Knopf Schließen verbirgt das Fenster, ein Tray hält die App, Beenden nur über Tray, App-Menü oder Cmd+Q; Tickets 78 bis 81.

Tickets aus Features, deren Spezifikation in einem anderen Bereich liegt:

- `session-app` ([Spezifikation](../sessions/specs/session-app.md)): 01, 02, 03, 04, 05, 20
- `feinschliff` ([Spezifikation](../quality/specs/feinschliff.md)): 15, 16, 17, 18, 19

Die Tickets 22 bis 26 („Projekt einrichten“) stehen seit 2026-12-08 im Bereich [Setup & Onboarding](../setup-onboarding/spec.md) als 01 bis 05.
