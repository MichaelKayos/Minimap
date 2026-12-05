# Minimap

## Produktvision

**Minimap soll eine neue Art von AI-IDE werden: Du entwickelst dein Projekt gemeinsam mit deinen Agenten, und alles, was du dafür brauchst, liegt in einem Fenster.**

Du öffnest ein Projektverzeichnis, in Minimap eine **Umgebung**. Dort hast du zweierlei nebeneinander:

- **Dein Projekt.** Im Datei-Explorer bewegst du dich durch die Dateien und liest sie direkt in der App, etwa die Projektdokumentation in Markdown.
- **Deine Agenten.** Du siehst alle Claude-Code-**Sessions** in diesem Verzeichnis, egal ob sie in der App oder außerhalb gestartet wurden. Mit ihnen entwickelst du das Projekt weiter.

Beides greift ineinander: Soll ein Agent mit einer Datei arbeiten, ziehst du sie aus dem Explorer einfach in den Chat. Du musst dafür nicht mehrere Werkzeuge offen haben und zwischen ihnen wechseln.

Der Mittelpunkt ist dabei nicht der Code-Editor, sondern die Zusammenarbeit mit den Agenten. Du siehst sofort, wer dich braucht, und machst genau dort weiter.

Minimap ist eine private Desktop-App.

### Was Minimap leisten soll

- **Überblick behalten.** Ein Fenster zeigt eine Umgebung mit ihren Sessions als Raster aus Kacheln. Was dich braucht, steht vorn.
- **Den Stand sofort verstehen.** Jede Session hat einen **Status** (*braucht dich*, *frei*, *läuft*, *beendet*) und einen **Ort**. Der Status ist an Farbe und Wort erkennbar. Auch die Helfer einer Session, ihre **Subagents**, sollen sichtbar sein.
- **Live zusehen.** Sessions im Hintergrund laufen sichtbar in ihrer Kachel mit. Ein Klick öffnet das Vollbild.
- **Arbeiten wie gewohnt.** Im eingebetteten Terminal läuft das normale `claude`-Programm. Minimap baut Claude Code nicht nach.
- **Sessions steuern.** Neue Sessions starten, fremde Sessions lesen oder übernehmen, Sessions beenden, fortsetzen und umbenennen.
- **Das Projekt im Blick.** Der Datei-Explorer steht neben den Sessions: Dateien finden, ansehen und in den Chat einer Session ziehen.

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

**Die Bau-Tickets für Version 1 (18 bis 39) sind umgesetzt.** Noch nicht alles ist unter echten Bedingungen geprüft: Manche Abläufe wurden nur mit einem nachgebauten `claude` oder nachgestellten Daten getestet, etwa die Anzeige der Subagents in der App und das Ziehen einer Datei ins Terminal. Auch die echte VS-Code-Erweiterung ist ungeprüft. Was offen ist und welche Grenzen bekannt sind, steht vor allem in den Kommentaren der jeweiligen Tickets.

Den Umfang beschreibt die [Spezifikation](.scratch/session-app/spec.md), die einzelnen Schritte stehen in den [Tickets](.scratch/session-app/issues/). Die Begriffe erklärt das [Glossar](GLOSSARY.md). Was die App heute kann, beschreiben die [User Flows](docs/user-flows.md) mit einer Sitemap.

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

![Session-Raster mit Statusübersicht, Explorer und Aktionen](docs/screenshots/session-raster.png)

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

## Lizenz und Hinweise

- **Lizenz:** Minimap steht unter der [MIT-Lizenz](LICENSE).
- **Inoffiziell:** Minimap wird nicht von Anthropic entwickelt, unterstützt oder empfohlen. „Claude“ und „Claude Code“ sind Namen beziehungsweise Marken von Anthropic. Minimap startet das lokal installierte Claude Code, bringt es aber nicht mit.
- **Claude Agent SDK:** Minimap nutzt das Paket `@anthropic-ai/claude-agent-sdk`, um Sessions aufzulisten. Es gehört **nicht** zu diesem Repository und steht **nicht** unter der MIT-Lizenz. `npm ci` installiert es, und seine Nutzung unterliegt den [Bedingungen von Anthropic](https://code.claude.com/docs/en/legal-and-compliance).
- **Weitere Abhängigkeiten** behalten ihre eigenen Lizenzen.
