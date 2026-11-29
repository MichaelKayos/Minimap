# Minimap

## Produktvision

**Alle Claude-Code-Sessions eines Projekts auf einen Blick: Du siehst sofort, wer dich braucht, und machst genau dort weiter.**

Minimap ist eine private Desktop-App für alle lokalen Claude-Code-Sessions in einem Projektordner, einer **Umgebung**. Dabei ist egal, ob eine Session in der App oder außerhalb gestartet wurde.

### Was Minimap leisten soll

- **Überblick behalten.** Ein Fenster zeigt eine Umgebung mit ihren Sessions als Raster aus Kacheln. Was dich braucht, steht vorn.
- **Den Stand sofort verstehen.** Jede Session hat einen **Status** (*braucht dich*, *frei*, *läuft*, *beendet*) und einen **Ort** (*App*, *Terminal*, *Hintergrund*, *nirgends*). Der Status ist an Farbe und Wort erkennbar. Auch die Helfer einer Session, ihre **Subagents**, sollen sichtbar sein.
- **Live zusehen.** Sessions im Hintergrund laufen sichtbar in ihrer Kachel mit. Ein Klick öffnet das Vollbild.
- **Arbeiten wie gewohnt.** Im eingebetteten Terminal läuft das normale `claude`-Programm. Minimap baut Claude Code nicht nach.
- **Sessions steuern.** Neue Sessions starten, fremde Sessions lesen oder übernehmen, Sessions beenden, fortsetzen und umbenennen.
- **Das Projekt im Blick.** Ein Datei-Explorer zum Ansehen steht neben den Sessions.

### Grundsätze

- **Zurückhaltend gegenüber Claude Code:** keine Hooks und keine Änderungen an der Claude-Konfiguration.
- **Vorsicht mit laufender Arbeit:** Schließt du ein Fenster oder die App, laufen angehängte Sessions im Hintergrund weiter. Die App soll verhindern, dass zwei Prozesse in dieselbe Session schreiben.
- **Ruhig statt aufdringlich:** Hinweise erscheinen nur im Fenster, ohne Mitteilungen, Dock-Zahl oder Ton. Der Status steht immer auch als Wort da, nie nur als Farbe.

### Was Minimap in Version 1 nicht ist

- kein Datei-Editor, keine Volltextsuche und keine Git-Oberfläche
- keine Ansicht für Cloud-Sessions
- keine Anzeige von Kosten oder Token-Verbrauch
- kein Werkzeug für mehrere Benutzer, kein Produkt zum Verkauf oder Verteilen

Version 1 ist für macOS auf Apple Silicon gedacht. Windows soll später ohne Neuschreiben möglich sein; Linux wird nicht verlangt.

## Stand und Details

Die Vision beschreibt das Ziel für Version 1. **Noch nicht alles davon ist gebaut.** Den geplanten Umfang beschreibt die [Spezifikation](.scratch/session-app/spec.md), die einzelnen Schritte stehen in den [Tickets](.scratch/session-app/issues/). Die Begriffe erklärt das [Glossar](GLOSSARY.md).
