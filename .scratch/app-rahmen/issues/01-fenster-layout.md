---
description: "Wie ist das Umgebungs-Fenster mit Explorer, Kachel-Raster, Vollbild und Startseite aufgebaut, und welche Layout-Variante wird gewählt?"
---

# 01: Fenster-Layout

**Früher:** `session-app/04`

Map: [Session-App](../../sessions/specs/session-app-map.md)

**Type:** prototype

**Status:** resolved

## Question

Wie ist ein Umgebungs-Fenster aufgebaut, und wie sieht die Startseite aus? Wo liegen:

- die Session-Übersicht mit eingerückten Subagents
- die Terminal-Tabs
- der Datei-Explorer
- die Aktionen (neu, fortsetzen, stoppen, umbenennen)

Ergebnis ist eine grobe, klickbare Skizze, auf die der Nutzer reagieren kann.

## Assets

- [Prototyp: drei Layout-Varianten](../../sessions/prototype/session-app/PROTOTYPE-fenster-layout.html) – Wegwerf-Code, umschaltbar mit `?variant=A|B|C`.

## Answer

> **Korrigiert durch [Benachrichtigungen, wenn eine Session wartet](../../sessions/issues/05-benachrichtigungen.md):** Es gibt vier Status (*braucht dich* Orange, *frei* Grün, *läuft* Blau, *beendet* Grau). Die Reihenfolge im Raster richtet sich nach der Startzeit (älteste zuerst), nicht nach dem Status. Die Startseiten-Karte zeigt die dringendste Farbe.
>
> **Korrigiert durch [Raster nach Status sortieren](../../sessions/issues/23-raster-nach-status-sortieren.md):** Das Raster ist wieder nach Status sortiert: *braucht dich*, *frei*, *läuft*, *beendet*. Die Startzeit entscheidet nur innerhalb eines Status.

Gewählt ist **Variante F** im [Prototyp](../../sessions/prototype/session-app/PROTOTYPE-fenster-layout.html) (`?variant=F`). Die App ist durchgehend im **Darkmode**.

**Umgebungs-Fenster**

- **Links, immer sichtbar: Datei-Explorer im Stil von VS Code.** Kopf „EXPLORER“ mit dem Namen der Umgebung. Ordner lassen sich auf- und zuklappen, Ordner stehen vor Dateien, es gibt Hilfslinien für die Einrückung und Symbole je Dateityp. Ein Knopf klappt alle Ordner zu. Nur zum Lesen.
- **Rechts, Hauptbereich: Raster aller Sessions als Kacheln,** mehrere Spalten nebeneinander, die Zahl passt sich der Fensterbreite an (Mindestbreite etwa 240 px). Darüber steht eine Zeile mit der Zahl der Sessions je Status.
- **Reihenfolge:** zuerst „wartet auf dich“, dann „läuft“, dann „beendet“.
- **Statusfarbe als Rahmen um die Kachel:** Orange = wartet auf dich (dazu Leuchten und getönter Hintergrund), Grün = läuft, Grau = beendet (dazu blasser).
- **Kachel, von oben nach unten:** Titel mit Kennzeichen „extern“ bei Sessions, die außerhalb der App gestartet wurden, sowie ✎ Umbenennen und ■ Stoppen. Darunter Status, Model und letzte Aktivität, dann die letzte Nachricht, dann ein Live-Ausschnitt des Terminals, ganz unten die Subagents als eingerückte Liste mit Status.
- **Letzte Kachel:** „＋ Neue Session“. Eine neue Session öffnet sich sofort im Vollbild.

**Vollbild einer Session** (Klick auf eine Kachel)

- Das Terminal füllt den Hauptbereich, der Explorer bleibt links stehen.
- Die Kopfzeile hat einen farbigen Statusstreifen und enthält: ◀ Raster (auch per Esc), Titel, Status, Model, Zahl der Subagents, kleine farbige Kästchen zum direkten Wechsel in andere Sessions, ✎ Umbenennen, ■ Stoppen bzw. ▶ Fortsetzen bei beendeten Sessions.
- Darunter steht eine Zeile mit den Subagents.
- Es gibt **keine Tabs.** Mehrere Sessions laufen über das Raster und die Wechsel-Kästchen.

**Datei ansehen**

- Ein Klick auf eine Datei zeigt sie nur lesend im Hauptbereich an, mit Name und Pfad. Mit ◀ Raster oder Esc geht es zurück.

**Startseite**

- Die zuletzt geöffneten Umgebungen erscheinen als Karten mit Name, Pfad, Zahl der Sessions und Zeitpunkt. Hat eine Umgebung eine wartende Session, bekommt die Karte einen orangen Rahmen.
- Oben rechts steht der Knopf „＋ Ordner öffnen“.

**Verworfen:** Variante A (drei Spalten mit Tabs), B (IDE-Stil mit wechselndem Seitenpanel) und C (Tabelle oben, Terminal unten), außerdem die reinen Raster D und E. Sie liegen noch im Prototyp, zum Vergleich.

**Prototyp sichern:** Das Projekt ist kein Git-Repository. Deshalb bleibt der Prototyp als Wegwerf-Datei in `.scratch/sessions/prototype/session-app/` und gehört nicht in den späteren Code.
