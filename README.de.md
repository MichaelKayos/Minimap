# Minimap

Deutsch · [English](README.md)

## Produktvision

**Minimap soll eine neue Art von AI-IDE werden: Du entwickelst dein Projekt gemeinsam mit deinen Agenten, und alles, was du dafür brauchst, liegt in einem Fenster.**

Du öffnest ein Projektverzeichnis, in Minimap eine **Umgebung**. Dort hast du zweierlei nebeneinander:

- **Dein Projekt.** Im Datei-Explorer bewegst du dich durch die Dateien und liest sie direkt in der App, etwa die Projektdokumentation in Markdown.
- **Deine Agenten.** Du siehst alle Claude-Code-**Sessions** in diesem Verzeichnis, egal ob sie in der App oder außerhalb gestartet wurden. Mit ihnen entwickelst du das Projekt weiter.

Beides greift ineinander: Soll ein Agent mit einer Datei arbeiten, ziehst du sie aus dem Explorer einfach in den Chat. Du musst dafür nicht mehrere Werkzeuge offen haben und zwischen ihnen wechseln.

Der Mittelpunkt ist dabei nicht der Code-Editor, sondern die Zusammenarbeit mit den Agenten. Du siehst sofort, wer dich braucht, und machst genau dort weiter.

Minimap ist eine Open-Source-Desktop-App (MIT-Lizenz). Version 1 entstand als private App für einen Nutzer; das Repository ist inzwischen öffentlich, und Minimap richtet sich an Entwicklerteams, die mit Claude-Code-Agenten arbeiten.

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
- **Ruhig statt aufdringlich:** Hinweise erscheinen im Fenster, ohne Mitteilungen und ohne Ton. Braucht dich eine Session, während Minimap nicht vorn ist, trägt der Fenstertitel die Zahl, und unter Windows blinkt der Knopf in der Taskleiste. Unter macOS springt das Dock-Symbol einmal und trägt die Zahl (nicht auf einem Mac geprüft). Der Status steht immer auch als Wort da, nie nur als Farbe.

### Was Minimap in Version 1 nicht ist

- kein Datei-Editor, keine Volltextsuche und keine Git-Oberfläche
- keine Ansicht für Cloud-Sessions
- keine Anzeige von Kosten oder Token-Verbrauch
- noch keine Team-Funktionen in der App: Jede Entwicklerin und jeder Entwickler nutzt Minimap auf dem eigenen Rechner; der Backlog ist über das Repository geteilt, Sessions im Team zu teilen ist aber noch nicht entworfen

Minimap läuft auf macOS mit Apple Silicon und auf Windows x64. Unter Linux (x64) läuft Minimap versuchsweise: Wie unter macOS fragt Minimap einmal die Login-Shell (bash oder zsh), wo `claude` liegt, und wie unter Windows gelten Kürzel mit Strg. Gebaut und geprüft wird zurzeit nur unter Windows, siehe [Stand](#stand-und-details).

Die Oberfläche gibt es auf Deutsch und Englisch. Ohne Wahl folgt sie der Sprache des Systems. Umschalten geht im Menü **Ansicht › Sprache** (macOS: **Darstellung › Sprache**) ohne Neustart; die Wahl bleibt über einen Neustart.

## Stand und Details

Stand 4. Dezember 2026. Version 1 ist gebaut. Danach kamen vier Pläne, jeder mit eigenen Tickets unter `.scratch/`:

| Plan | Worum es geht | Stand |
| --- | --- | --- |
| [Session-App](.scratch/session-app/spec.md) | Umfang von Version 1 | gebaut. Offen: beendete Sessions hinter einem Knopf (42) und Dateien bearbeiten (52 bis 55) |
| [Architektur](docs/review/spec.md), [Tickets](.scratch/architektur/issues/) | Grenzen im Code, IPC-Vertrag, Ports und Adapter, Tests | umgesetzt. Offen bleibt, was einen Menschen braucht: CI (siehe unten), macOS, ein Vergleich der Farben auf einer zweiten Windows-Maschine |
| [Terminal unter Windows](.scratch/windows-terminal/spec.md) | Start, Tastatur, Größe, ein PTY-Helfer, Schrift | umgesetzt. Offen: Messungen am Paket, echte Skalierung 125 % und 150 %, deutsche Tastatur, Abnahme (Ticket 10) |
| [Mehrsprachigkeit](.scratch/i18n/spec.md) | Deutsch und Englisch | umgesetzt. Offen: drei Kriterien in der laufenden App, die Abnahme durch einen Menschen |
| [Feinschliff](.scratch/feinschliff/spec.md) | Befunde aus der [Review](.scratch/feinschliff/review.md) vom 4. Dezember 2026 | in Arbeit |

Was in einem Ticket offen ist und warum, steht in seinen Kommentaren. `ready-for-human` heißt: Es fehlt nur noch, was ein Mensch, ein Mac oder der Besitzer des Repositorys tun muss; die Zeile mit dem Status sagt, wer was.

**Nicht geprüft:** macOS. Alles nach Version 1 wurde nur unter Windows gebaut und geprüft, darunter node-pty `1.2.0-beta.19` ([ADR 0006](docs/adr/0006-node-pty-1-2-beta-wegen-gemeinsamem-pty-helfer.md)) und das neue Auflösen von `claude` über die Login-Shell ([ADR 0007](docs/adr/0007-claude-einmal-ueber-die-login-shell-aufloesen.md)). Unter macOS belegen das nur Unit-Tests. **CI läuft nicht:** GitHub Actions legt für das Repository keine Jobs an; geprüft wird lokal mit `npm run check` (siehe unten).

Die Begriffe erklärt das [Glossar](GLOSSARY.md). Was die App heute kann, beschreiben die [User Flows](docs/user-flows.md) mit einer Sitemap und einer Tabelle der Kürzel. Entscheidungen stehen in [docs/adr/](docs/adr/).

## Lokal starten

Du brauchst Node.js 24 und ein lokal installiertes Claude Code mit `claude agents` und `claude attach`. Unter Windows sucht Minimap im `PATH` und in `%USERPROFILE%\.local\bin` nach `claude.exe` oder `claude.cmd`. Eine `claude.cmd`, wie sie eine Installation über npm anlegt, startet Minimap nicht über `cmd.exe`, sondern liest daraus das Ziel und startet das direkt. Unter macOS fragt Minimap einmal die Login-Shell, wo `claude` liegt; änderst du dort etwas, wirkt es nach **Erneut prüfen** oder einem Neustart der App. Melde dich bei Claude Code im Terminal an, wenn du dort noch kein Konto verbunden hast. [Claude Code installieren](https://code.claude.com/docs/en/setup#install-claude-code)

```sh
npm ci
npm run dev
```

Unter Windows erstellt `npm run build:win` eine lokal startbare x64-App. Öffne danach `dist/win-unpacked/Minimap.exe`. Lass die übrigen Dateien in diesem Ordner bei der EXE. Unter Linux erstellt `npm run build:linux` den Ordner `dist/linux-unpacked/minimap` und ein AppImage in `dist/`.

Für kurze Messungen öffne **Hilfe → Performance-Aufzeichnung starten**, wiederhole die langsame Aktion und wähle **Aufzeichnung speichern**. Über **Diagnoseordner öffnen** findest du `chromium.pftrace` für Perfetto und `operations.jsonl` mit Zeitmessungen, Electron-Prozesswerten und Verzögerungen im Hauptprozess. Fehler des Hauptprozesses stehen auch ohne Aufzeichnung in `main.log` im Protokollordner der App, unter Windows `%APPDATA%\Minimap\logs`, unter macOS `~/Library/Logs/Minimap`, unter Linux `~/.config/Minimap/logs`. Inhalte aus Transkripten oder Terminals stehen dort nicht.

### Vertrauen in den Ordner

Vor dem ersten Start im Hintergrund kann Claude Code eine Bestätigung verlangen, etwa ob du dem Startordner vertraust. Minimap startet die Session dann noch einmal in einem Terminal im selben Rahmen, und Claude Code fragt dort selbst. Entscheide dort; die Session startet danach von selbst. Lehnst du ab, steht am Schritt **In Minimap bestätigen** und **Erneut versuchen**.

### Tasten im Terminal unter Windows

Im Terminal gelten die Tasten von Windows Terminal und VS Code:

| Taste | Wirkung |
| --- | --- |
| Strg+V | fügt den Text der Zwischenablage ein. Liegt dort nur ein Bild, liest Claude Code es selbst (wie Alt+V) |
| Strg+C | mit Markierung: kopieren. Ohne: an `claude`, bricht ab oder leert die Eingabe |
| Strg+Umschalt+C | kopiert die Markierung, schickt nie Strg+C |
| Umschalt+Enter | neue Zeile in der Eingabe, ohne abzuschicken |
| Umschalt+Ziehen | markiert Text, auch wenn `claude` die Maus nutzt |
| Rechtsklick | mit Markierung: kopieren. Ohne: einfügen |
| Strg+Umschalt mit G, S, A, D, O, N | gehen ans Menü, nicht an `claude` (Tabelle in den [User Flows](docs/user-flows.md#tastenkürzel)) |

Alle anderen Tasten gehen an `claude`, auch Strg+O, Strg+N und Esc. AltGr-Zeichen und Akzent-Tasten fasst Minimap nicht an. Unter macOS bleibt es bei Cmd+C und Cmd+V, wie xterm.js sie behandelt.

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
npm run check
npm run test:e2e
npm run screenshots
```

`npm run test:e2e` prüft die wichtigsten Abläufe in Electron mit synthetischen Daten. `npm run screenshots` aktualisiert die vier README-Bilder nach einem erfolgreichen Testlauf. Werkzeugvergleich, CI und weitere Testfälle stehen in der [Electron-Testdokumentation](docs/electron-testing.md).
`npm run check` prüft Abhängigkeiten, Typen, ESLint und die Unit-Tests und nennt am Ende die übersprungenen Tests mit Grund. Weil CI nicht läuft, ist das der Ersatz. `npm run check:full` hängt E2E, `build:win` mit Paketprüfung und einen Start der paketierten App an (nur Windows). `npm run test:e2e` prüft die Abläufe in Electron in vier Stufen: mit nachgebauter Plattform, mit echter Plattform und nachgebautem `claude`, und zweimal für die Sprache. `npm run screenshots` aktualisiert die vier README-Bilder nach einem erfolgreichen Lauf der ersten Stufe. Stufen, Werkzeuge und CI beschreibt die [Electron-Testdokumentation](docs/electron-testing.md).

## Lizenz und Hinweise

- **Lizenz:** Minimap steht unter der [MIT-Lizenz](LICENSE).
- **Inoffiziell:** Minimap wird nicht von Anthropic entwickelt, unterstützt oder empfohlen. „Claude“ und „Claude Code“ sind Namen beziehungsweise Marken von Anthropic. Minimap startet das lokal installierte Claude Code, bringt es aber nicht mit.
- **Claude Agent SDK:** Minimap nutzt das Paket `@anthropic-ai/claude-agent-sdk`, um Sessions aufzulisten. Es gehört **nicht** zu diesem Repository und steht **nicht** unter der MIT-Lizenz. `npm ci` installiert es, und seine Nutzung unterliegt den [Bedingungen von Anthropic](https://code.claude.com/docs/en/legal-and-compliance).
- **Weitere Abhängigkeiten** behalten ihre eigenen Lizenzen.
