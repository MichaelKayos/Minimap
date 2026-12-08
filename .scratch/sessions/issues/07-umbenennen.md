---
description: "Wie benennt die App eine Session um, und geht das in jedem Ort (App, Hintergrund, Terminal, beendet) ohne zwei Schreiber?"
---

# 07: Wie benennt die App eine Session um?

**Früher:** `session-app/14`

Map: [Session-App (Minimap)](../specs/session-app-map.md)

**Type:** research

**Status:** resolved

## Question

Das [Fenster-Layout](../../app-rahmen/issues/01-fenster-layout.md) sieht ✎ Umbenennen auf jeder Kachel und im Vollbild vor, aber kein Ticket legt fest, wie das technisch geht. Gefunden beim [Spezifikation zusammensetzen](06-spezifikation-zusammensetzen.md).

Zu prüfen (Claude Code 2.1.x, offizielle Doku zuerst):
- Gibt es im Agent SDK eine Funktion zum Umbenennen (neben `listSessions` / `getSessionInfo`)?
- Gibt es einen CLI-Weg (`/rename` im laufenden `claude`, ein Schalter, ein Unterbefehl)?
- Wo wird der Titel gespeichert, den `listSessions` liefert (JSONL, eigene Datei)?
- Geht Umbenennen je Ort: *App* (über `claude attach`), *Hintergrund*, *Terminal* (fremd, laufend), *nirgends* (beendet)? Ohne dass zwei Prozesse in dasselbe Transkript schreiben?

Ergebnis: in [spec.md](../specs/session-app.md) Abschnitt 9.5 eintragen und die ⚠️-Markierung entfernen.

## Answer

- Das Agent SDK kann umbenennen: `renameSession(id, titel, { dir })` hängt eine `custom-title`-Zeile ans Transkript an. Der letzte Eintrag gewinnt, `listSessions` zeigt ihn als `customTitle` / `summary`. Einen CLI-Unterbefehl `rename` gibt es nicht, nur `-n`/`--name`, `/rename` und `Ctrl+R`.
- *App* (über `claude attach`): `/rename <name>` in die eigene PTY tippen. So schreibt nur der Session-Prozess selbst.
- *Hintergrund*: `claude --resume <id> "/rename …"` geht nicht, weil Slash-Prompts nicht gesendet werden. Möglich ist kurz anhängen, `/rename` tippen und lösen (nicht getestet). Sonst Umbenennen bis zum Ende sperren.
- *Terminal* (fremd, laufend): Es gibt keinen Weg von außen. Den Button sperren und den Hinweis zeigen: „im Terminal `/rename` tippen oder `/bg`“.
- *nirgends* (beendet): `renameSession()`. Kein zweiter Prozess, dokumentiert.
- `renameSession()` nicht auf laufende Sessions anwenden: Der Prozess schreibt seinen alten Titel lokal beobachtet immer wieder neu und würde den neuen wohl überschreiben.

[Rechercheergebnis](../research/session-app/14-umbenennen.md)
