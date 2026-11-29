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

Minimap läuft auf macOS mit Apple Silicon und auf Windows x64. Linux ist außerhalb des geplanten Umfangs.

## Stand und Details

Die Vision beschreibt das Ziel für Version 1. **Noch nicht alles davon ist gebaut.** Den geplanten Umfang beschreibt die [Spezifikation](.scratch/session-app/spec.md), die einzelnen Schritte stehen in den [Tickets](.scratch/session-app/issues/). Die Begriffe erklärt das [Glossar](GLOSSARY.md).

## Lokal starten

Du brauchst Node.js 24 und ein lokal installiertes Claude Code mit `claude agents` und `claude attach`. Unter Windows verwendet Minimap `claude.exe` aus dem `PATH` oder aus `%USERPROFILE%\.local\bin`. Melde dich bei Claude Code im Terminal an, wenn du dort noch kein Konto verbunden hast. [Claude Code installieren](https://code.claude.com/docs/en/setup#install-claude-code)

```sh
npm ci
npm run dev
```

Unter Windows erstellt `npm run build:win` eine lokal startbare x64-App. Öffne danach `dist/win-unpacked/Minimap.exe`. Lass die übrigen Dateien in diesem Ordner bei der EXE.

Vor dem ersten Hintergrundstart kann Claude Code die Bestätigung des Startordners verlangen. Minimap zeigt den passenden Terminalbefehl an. Bestätige den Ordner in Claude Code, wenn du ihm vertraust, und starte die Session danach über **Erneut versuchen**.

## Einblick in die App

Die Screenshots zeigen das fiktive Projekt Nordlicht im Electron-Testbuild.

### Session-Raster und Explorer

![Session-Raster mit drei Sessions, Status und Explorer](docs/screenshots/session-raster.png)

<details>
<summary>Startseite, Leseansicht und Dialog für neue Sessions</summary>

![Startseite mit dem zuletzt geöffneten Beispielprojekt Nordlicht](docs/screenshots/startseite.png)

![Leseansicht mit dem Verlauf einer beendeten Session](docs/screenshots/leseansicht.png)

![Dialog zum Einrichten einer neuen Session](docs/screenshots/neue-session.png)

</details>

## Automatisiert testen

Mit Node.js 24 im Projektordner ausführen.

```sh
npm ci
npm run test:e2e
npm run screenshots
```

`npm run test:e2e` prüft die wichtigsten Abläufe in Electron mit synthetischen Daten. `npm run screenshots` aktualisiert die vier README-Bilder nach einem erfolgreichen Testlauf. Werkzeugvergleich, CI und weitere Testfälle stehen in der [Electron-Testdokumentation](docs/electron-testing.md).
