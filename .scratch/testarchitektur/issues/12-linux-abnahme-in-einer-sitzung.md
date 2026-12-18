# 12: Linux-Abnahme in einer Sitzung

**Früher:** `testing/07`, davor `technik/41`

**What to build:** Ein Mensch an einem Linux-Rechner mit echtem `claude` prüft in einer Sitzung, was die Windows- und die macOS-Abnahme für ihr System prüfen, mit dem gebauten Paket.

**Type:** review

**Blocked by:** prozesse-und-zusammenbau/10

**Status:** ready-for-human — Luis, an einem Linux-Rechner

## Warum

Linux wurde bisher nur mit `npm run dev` und einmal mit dem Paket geprüft (PR #13): `claude` gefunden, eine Session mit `bypassPermissions` gestartet. Alles andere lief unter Linux nie von Hand. Vorbild sind [09](09-windows-abnahme-in-einer-sitzung.md) und [10](10-macos-abnahme-in-einer-sitzung.md).

## Vorbereitung

1. `npm run build:linux`, das AppImage aus dem Dateimanager oder über den Starter öffnen (nicht aus einer Shell von Claude Code, die setzt `NO_COLOR`).
2. Ein Ordner mit zwei, drei Sessions, deutsche Tastatur. Wenn möglich je einmal unter X11 und Wayland.

## Abnahmekriterien

- [ ] Start aus dem Dateimanager: Sessions sind farbig, `claude` wird über die Login-Shell gefunden, auch wenn es dort ein Alias oder eine Funktion ist
- [ ] Neue Session per Schnellstart und über den Dialog, auch mit `bypassPermissions` auf einem Rechner, auf dem der Hinweis noch nicht bestätigt ist
- [ ] Kachel und Vollbild, geteilte Ansicht, Teiler ziehen, Fenster am Rand ziehen und maximieren
- [ ] Tastatur: Strg+V mit Text, mehreren Zeilen und Bild, Umschalt+Enter, Strg+C zum Abbrechen und mit Markierung zum Kopieren, Rechtsklick, AltGr-Zeichen `@ { } [ ] \ | ~ €`, die Kürzel mit Strg+Umschalt aus dem Terminal
- [ ] Datei aus dem Dateimanager (Nautilus oder Dolphin) aufs Terminal und auf ein Ticket gezogen; „Im Dateimanager zeigen“ öffnet den richtigen Ordner
- [ ] Wartet eine Session, während ein anderes Programm vorn ist, setzt das Fenster den Dringlichkeits-Hinweis, und er endet beim Wechsel zu Minimap
- [ ] Zwanzig Sessions: Jede Kachel behält Bild und Spaltenzahl (unter Windows gingen ab 16 die WebGL-Kontexte verloren, ADR 0003; Linux zeichnet mit WebGL)
- [ ] Bildschirm mit Skalierung 125 % und 150 %: Kacheln und Vollbild lesbar scharf
- [ ] Sprache folgt beim ersten Start dem System; das Workflow-Board mit Explorer-Drop, Tastatur und schmalem Fenster
- [ ] App mit offenen Terminals beenden: Kein `claude attach` und kein Minimap-Prozess bleibt übrig; eine zweite Instanz öffnet keine zweite App; was `npm run dev` neben dem Paket tut, steht unter „Comments“
- [ ] Jedes Ergebnis steht unter „Comments“; Auffälligkeiten sind neue Tickets im passenden Bereich

## Comments
