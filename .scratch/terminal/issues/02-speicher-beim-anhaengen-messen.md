---
description: "Wie viel Speicher und CPU kostet es, an jede laufende Session per claude attach angehängt zu bleiben, und braucht es eine Obergrenze?"
---

# 02: Wie viel Speicher kostet es, an jede Session angehängt zu bleiben?

**Früher:** `session-app/17`

Map: [Session-App (Minimap)](../../sessions/specs/session-app-map.md)

**Type:** task

**Status:** resolved

## Question

In [Was zeigt eine Kachel?](../../sessions/issues/09-kachel-inhalt.md) ist entschieden: Die App bleibt an jede laufende Session angehängt (`claude attach`), damit jede Kachel ein echtes Live-Terminal zeigt. Laut [Recherche zum dauerhaften Anhängen](../../sessions/research/session-app/16-dauerhaft-anhaengen.md) ist der Speicherbedarf eines `attach`-Prozesses unbekannt; vermutlich ist es dasselbe Programm wie `claude` (eine Session belegt hier etwa 420–530 MB).

Zu tun:

1. In einem Wegwerf-Ordner (außerhalb dieses Projekts) 3 Sessions mit `claude --bg` starten.
2. An jede mit `claude attach <id>` anhängen, je in einem eigenen PTY (z. B. per `script` oder einem kleinen node-pty-Skript).
3. Speicher (RSS) und CPU im Leerlauf messen: Session-Prozess, `bg-pty-host`, `attach`-Prozess, jeweils einzeln.
4. Nebenbei prüfen: Zeichnet die TUI bei etwa 120 Spalten sauber, und kostet eine größere PTY spürbar mehr?
5. Alle drei Sessions beenden und den Ordner löschen.

Ergebnis: Messwerte pro Prozessart und eine Hochrechnung für 10 Sessions. Damit entscheidet [Was zeigt eine Kachel?](../../sessions/issues/09-kachel-inhalt.md), ob es eine Obergrenze für angehängte Sessions braucht.

## Answer

Gemessen am 2026-11-28 mit Claude Code 2.1.326 auf diesem Mac: 3 Sessions mit `claude --bg --model haiku` in einem Wegwerf-Ordner, je ein `claude attach` in eigener PTY (120×40, Python-`pty`), Leerlauf nach der ersten Antwort.

| Prozess | RSS | CPU im Leerlauf | Anzahl |
|---|---|---|---|
| `claude attach <id>` | **ca. 135 MB** | 0–0,3 % | einer pro angehängter Session |
| Session (`bg-spare`, belegt) | ca. 340–355 MB | 0,1–1,5 % | eine pro Session |
| `bg-pty-host` | ca. 74 MB | 0 % | einer pro Session |
| `claude daemon` (Hintergrund-Dienst) | ca. 150 MB | 0,1–0,3 % | einer |
| Reserve (`bg-pty-host` + freier `bg-spare`) | ca. 185 MB | 0 % | eine |

**Hochrechnung für 10 angehängte Sessions:** Das Anhängen kostet zusätzlich etwa **1,35 GB** (10 × 135 MB). Die Sessions selbst kosten etwa 4,2 GB; die fallen ohnehin an, ob angehängt oder nicht.

Weitere Befunde:
- **Größe ändern geht sauber.** Auf 34×20 verkleinert baut die TUI neu auf (Pfad gekürzt, Statuszeile abgeschnitten), zurück auf 120×40 wieder vollständig. Der `bg-pty-host` startet mit 200×50.
- **Hartes Beenden des `attach`-Prozesses (SIGTERM)** lässt alle Sessions weiterlaufen (`claude agents --json`: weiter `background`, `idle`).
- **`claude rm <id>` löscht das Transkript nicht.** Die JSONL-Dateien blieben in `~/.claude/projects/` liegen; ich habe sie danach von Hand gelöscht.
- Für den Test musste der Ordner vertrauenswürdig sein; ein Unterordner des Projekts zählte als vertraut, ein Ordner unter `/private/tmp` nicht.

Aufgeräumt: Sessions gestoppt und entfernt, Ordner und Transkripte gelöscht. Messskript und Rohausgabe waren nur im Scratchpad.

**Folgerung für [Was zeigt eine Kachel?](../../sessions/issues/09-kachel-inhalt.md):** Die Kosten des Anhängens sind klein gegen die Sessions selbst (etwa 40 % obendrauf, 135 MB statt 415 MB pro Session) und im Leerlauf ohne CPU-Last. Ob es trotzdem eine Obergrenze braucht, entscheidet dieses Ticket.
