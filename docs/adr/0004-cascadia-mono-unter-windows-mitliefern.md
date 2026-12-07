# Cascadia Mono unter Windows mitliefern

Unter Windows liefert die App Cascadia Mono mit (`src/renderer/src/assets/fonts/CascadiaMono.woff2`, 210 KB, aus dem Release v2407.24 von microsoft/cascadia-code, SIL Open Font License 1.1, Lizenz daneben). Sie wird per `FontFace` unter dem Namen „Cascadia Mono“ geladen, bevor xterm.js ein Terminal öffnet. Unter macOS bleibt Menlo und wird nichts geladen.

Cascadia Mono kommt mit Windows Terminal, nicht mit jedem Windows. Fehlt sie, gilt Consolas: Deren Zeichen ist 7,15 px statt 7,62 px breit, also rund 6 % mehr Spalten und ein anderes Bild. Mit der mitgelieferten Schrift hängt beides nicht mehr davon ab, was installiert ist.

Die Schrift wird unverändert weitergegeben; der Name in CSS ist der Name der Schrift. Die vorbehaltene Bezeichnung „Cascadia Code“ betrifft nur veränderte Fassungen.

Grundlage: Entscheidung E-3 im [Plan](../../.scratch/terminal/specs/windows-terminal.md), Messung in Ticket 09; entschieden am 4. Dezember 2026.
