---
description: "Wie und bei welchen Statuswechseln gibt die App Bescheid, wenn eine Session auf den Nutzer wartet, und welche Farben gelten dafür?"
---

# 05: Benachrichtigungen, wenn eine Session wartet

**Früher:** `session-app/09`

Map: [Session-App](../specs/session-app-map.md)

**Type:** grilling

**Status:** resolved

## Question

Soll die App Bescheid geben, wenn eine Session auf dich wartet, und wenn ja, wie? Der Status kommt laut [Technik festlegen](../../architecture/issues/01-technik-festlegen.md) alle 2 Sekunden aus `claude agents --json`, ohne Hooks.

Zu klären:
- Welche Übergänge lösen etwas aus (wartet auf Erlaubnis, wartet auf Eingabe, beendet)?
- Form: macOS-Mitteilung, Zahl am Dock-Symbol, Ton, nur die Rahmenfarbe der Kachel?
- Nur wenn das Fenster nicht im Vordergrund ist, oder immer?
- Gilt das auch für fremde Sessions, die außerhalb der App laufen?

## Answer

Die App gibt **nur über Farben im Fenster** Bescheid. Ziel ist, auf einen Blick zu sehen, welche Session dich braucht und welche frei ist. Außerhalb des Fensters passiert in v1 nichts: keine macOS-Mitteilung, keine Zahl am Dock-Symbol, kein Ton.

**Vier Status** (Begriff siehe [GLOSSARY.md](../../../GLOSSARY.md)), abgeleitet aus `claude agents --json`:

| Status | Wert | Farbe | Zusatz |
|---|---|---|---|
| *braucht dich* | `status: waiting` (jeder `waitingFor`-Grund) | Orange `#f0a03c` | Rahmen leuchtet, Hintergrund leicht getönt |
| *frei* | `status: idle` | Grün `#89d185` | ruhiger Rahmen |
| *läuft* | `status: busy` | Blau `#3794ff` | Rahmen pulsiert langsam |
| *beendet* | nicht gelistet | Grau `#6e7681` | ganze Kachel blasser |

- Rot ist bewusst nicht vergeben (liest sich als Fehler). Die Töne folgen den Standardfarben von VS Code im Darkmode.
- Der Status steht immer zusätzlich als Wort auf der Kachel (nicht nur Farbe).
- **Kein Flackern:** *frei* gilt erst, wenn es mindestens 5 Sekunden am Stück gemeldet wird (bei 2 s Abfrage: drei Abfragen hintereinander). *braucht dich* und *läuft* gelten sofort.
- **Reihenfolge im Raster ändert sich nicht durch den Status.** Kacheln stehen nach Startzeit, älteste zuerst; neue Sessions kommen hinten dazu, direkt vor „＋ Neue Session“. Beendete behalten ihren Platz.
  > **Korrigiert durch [Raster nach Status sortieren](23-raster-nach-status-sortieren.md):** Das Raster ist nach Status sortiert: *braucht dich*, *frei*, *läuft*, *beendet*. Die Startzeit entscheidet nur innerhalb eines Status.
- **Überall dieselben Farben:** Kachelrahmen, Statusstreifen und Wechsel-Kästchen in der Vollbild-Ansicht, Zählzeile über dem Raster (vier Zahlen). Auf der Startseite bekommt die Karte einer Umgebung die dringendste Farbe ihrer Sessions (Orange vor Grün vor Blau).
- **Fremde Sessions** werden genauso eingefärbt.
- **Subagents** bekommen keine eigenen Rahmenfarben; ihr Status steht nur als Wort in der Liste.

**Ersetzt in [Fenster-Layout](../../app-rahmen/issues/01-fenster-layout.md):** die drei Status, „wartende zuerst“ und Orange für *wartet auf dich*.
