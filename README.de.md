# Minimap

Deutsch · [English](README.md)

## Git als Voraussetzung

Für die Entwicklung braucht Minimap [Git](https://git-scm.com/downloads) ab Version 2.45. Die Startseite zeigt das gefundene Programm und die Version. Nach einer Aktualisierung **Erneut prüfen** wählen. Nach einer Änderung des Suchpfads Minimap neu starten. Auch ohne nutzbares Git kannst du Ordner öffnen, Dateien sichern und laufende Arbeit wieder anbinden. Minimap legt kein Repository an und erteilt Git kein automatisches Vertrauen. Die GitHub CLI ist davon unabhängig.

## Produktvision

**Minimap soll eine neue Art von AI-IDE werden: Du entwickelst dein Projekt gemeinsam mit deinen Agenten, und alles, was du dafür brauchst, liegt in einem Fenster.**

Du öffnest ein Projektverzeichnis, in Minimap eine **Umgebung**. Dort hast du zweierlei nebeneinander:

- **Dein Projekt.** Im Datei-Explorer bewegst du dich durch die Dateien und liest sie direkt in der App, etwa die Projektdokumentation in Markdown.
- **Deine Agenten.** Du siehst alle Agenten-**Sessions** in diesem Verzeichnis, von Claude Code, Codex, Gemini oder Ollama, egal ob sie in der App oder außerhalb gestartet wurden. Mit ihnen entwickelst du das Projekt weiter.

Beides greift ineinander: Soll ein Agent mit einer Datei arbeiten, ziehst du sie aus dem Explorer einfach in den Chat. Du musst dafür nicht mehrere Werkzeuge offen haben und zwischen ihnen wechseln.

Der Mittelpunkt ist dabei nicht der Code-Editor, sondern die Zusammenarbeit mit den Agenten. Du siehst sofort, wer dich braucht, und machst genau dort weiter.

Minimap ist eine Open-Source-Desktop-App (MIT-Lizenz). Version 1 entstand als private App für einen Nutzer; das Repository ist inzwischen öffentlich, und Minimap richtet sich an Entwicklerteams, die mit Coding-Agenten arbeiten. Heute mit Claude Code, Codex, Gemini und Ollama; alle großen Anbieter sind geplant.

### Was Minimap leisten soll

- **Überblick behalten.** Ein Fenster zeigt eine Umgebung mit ihren Sessions als Raster aus Kacheln. Was dich braucht, steht vorn.
- **Den Stand sofort verstehen.** Jede Session hat einen **Status** (*braucht dich*, *frei*, *läuft*, *beendet*) und einen **Ort**. Der Status ist an Farbe und Wort erkennbar. Auch die Helfer einer Session, ihre **Subagents**, sollen sichtbar sein.
- **Live zusehen.** Sessions im Hintergrund laufen sichtbar in ihrer Kachel mit. Ein Klick öffnet das Vollbild.
- **Arbeiten wie gewohnt.** Im eingebetteten Terminal läuft das normale Programm des Anbieters, etwa `claude` oder `codex`. Minimap baut die Agenten-Werkzeuge nicht nach.
- **Sessions steuern.** Neue Sessions starten, fremde Sessions lesen oder übernehmen, Sessions beenden, fortsetzen und umbenennen.
- **Am Handy weitermachen.** Mit Remote Control liest ein gekoppeltes Handy im selben WLAN laufende Sessions und die Pull Requests offener Projekte und sendet Aufträge, siehe [Remote Control](docs/remote-control.md).
- **Das Projekt im Blick.** Der Datei-Explorer steht neben den Sessions: Dateien finden, ansehen und in den Chat einer Session ziehen.

### Grundsätze

- **Zurückhaltend gegenüber den Agenten-Werkzeugen:** keine Hooks und keine Änderungen an der Konfiguration eines Anbieters.
- **Vorsicht mit laufender Arbeit:** Schließt du ein Fenster oder die App, laufen angehängte Sessions im Hintergrund weiter. Die App soll verhindern, dass zwei Prozesse in dieselbe Session schreiben.
- **Ruhig statt aufdringlich:** Hinweise erscheinen im Fenster, ohne Mitteilungen und ohne Ton. Braucht dich eine Session, während Minimap nicht vorn ist, trägt der Fenstertitel die Zahl, und unter Windows blinkt der Knopf in der Taskleiste. Unter macOS springt das Dock-Symbol einmal und trägt die Zahl (nicht auf einem Mac geprüft). Der Status steht immer auch als Wort da, nie nur als Farbe.

### Was Minimap in Version 1 nicht ist

- keine vollständige Entwicklungsumgebung mit Codevervollständigung, keine Volltextsuche und kein vollständiger Git-Client. Die Git-Leiste unterstützt die täglichen Schritte im Hauptordner.
- keine Ansicht für Cloud-Sessions
- keine Anzeige von Kosten oder Token-Verbrauch
- noch keine Team-Funktionen in der App: Jede Entwicklerin und jeder Entwickler nutzt Minimap auf dem eigenen Rechner; der Backlog ist über das Repository geteilt, Sessions im Team zu teilen ist aber noch nicht entworfen

Minimap läuft auf macOS mit Apple Silicon und auf Windows x64. Unter Linux (x64) läuft Minimap versuchsweise: Wie unter macOS fragt Minimap einmal die Login-Shell (bash oder zsh), wo `claude` liegt, und wie unter Windows gelten Kürzel mit Strg. Gebaut und geprüft wird zurzeit nur unter Windows, siehe [Stand](#stand-und-details).

Die Oberfläche gibt es auf Deutsch und Englisch. Ohne Wahl folgt sie der Sprache des Systems. Umschalten geht im Menü **Ansicht › Sprache** (macOS: **Darstellung › Sprache**) ohne Neustart; die Wahl bleibt über einen Neustart.

## Stand und Details

Stand 7. Dezember 2026. Version 1 ist gebaut. Der Arbeitsstand liegt unter `.scratch/`, aufgeteilt in Bereiche, jeder mit eigenem Board; die bisherigen Pläne stehen als Spezifikationen in dem Bereich, zu dem sie gehören.

| Bereich | Worum es geht | Pläne darin | Offen |
| --- | --- | --- | --- |
| [Sessions](.scratch/sessions/spec.md) | Sessions finden, starten, zeigen und bedienen | [Session-App (Version 1)](.scratch/sessions/specs/session-app.md), [Herkunft einer Session](.scratch/sessions/specs/herkunft.md) | 5: Start-Ansicht unter macOS und Zeichen in der Taskleiste mit echtem `claude` (beide Prüfungen durch einen Menschen), Anhängen ab der kurzen ID (Recherche), ein wackliger E2E-Fall unter macOS (zu sichten), das überarbeitete Session-Raster (`ready-for-agent`) |
| [Terminal](.scratch/terminal/spec.md) | Das eingebettete Terminal: PTY, Tasten, Zwischenablage, Schrift, Größe, Tempo | [Terminal unter Windows](.scratch/terminal/specs/windows-terminal.md) | 13: eine Messung mit zehn Sessions auf einem Rechner mit genug Speicher, zwei Entscheidungen danach, echte Skalierung 125 % und 150 %, deutsche Tastatur, Abnahme auf beiden Systemen, ein E2E-Fall, der die Start-Schritte nicht findet (zu sichten) |
| [Dateien und Vorschau](.scratch/dateien/spec.md) | Explorer, Suche, Vorschau, Bearbeiten | [HTML-Vorschau](.scratch/dateien/specs/html-vorschau.md), [Markdown in ganzer Breite](.scratch/dateien/specs/markdown-breite.md) | 8: die HTML-Vorschau, abgenommen und **noch nicht gebaut**, und der überarbeitete Explorer (`ready-for-agent`), zwei wacklige Tests (zu sichten) |
| [Workflow-Board](.scratch/workflow-board/spec.md) | Features und Kanban-Board für Markdown-Tickets; Vorlage ist der [Clickdummy](docs/clickdummy.html) | [Workflow-Board](.scratch/workflow-board/specs/ai-workflow.md) | 3: Prüfungen unter Windows und macOS durch einen Menschen, ein wackliger E2E-Fall (zu sichten), was dich braucht, im ganzen Workflow (`ready-for-agent`) |
| [App-Rahmen](.scratch/app-rahmen/spec.md) | Startseite, Fenster, Menüs, Tastatur, Sprache, Barrierefreiheit, Statusleiste | [Mehrsprachigkeit](.scratch/app-rahmen/specs/i18n.md) | 4: Abnahme der Sprache, Ziehen aus dem Explorer, Kontrastmodus, die überarbeitete Startseite (`ready-for-agent`) |
| [Git](.scratch/git/spec.md) (Epic Integrations) | Was Minimap aus Git liest und mit Git tut | [Git-Branch in der Statusleiste](.scratch/git/specs/git-branch.md) | 4: Branch live und Ordner aus Git klonen (`ready-for-agent`), ein wackliger Unit-Test und der Git-Stand im Dateibaum (zu sichten) |
| [GitHub](.scratch/github/spec.md) (Epic Integrations) | Geplant: Pull Requests, CI-Status und Issues von GitHub | – | 1: Umfang klären (Grilling, zu sichten) |
| [Technik](.scratch/architecture/spec.md) | Architektur, Tests, CI, Paket, Robustheit | [Architektur](.scratch/architecture/specs/architektur.md) ([Review-Plan](docs/review/spec.md)), [Feinschliff](.scratch/quality/specs/feinschliff.md) ([Review](.scratch/quality/specs/feinschliff-review.md), [Abschluss](.scratch/quality/specs/feinschliff-abschluss.md)), [Nachlauf](.scratch/quality/specs/nachlauf.md) | 16: CI (siehe unten), Prüfungen auf einem Mac, das Paket aus dem Explorer, zwei scheiternde Tests (zu sichten); die Windows- und die macOS-Abnahme bündeln jede Prüfung von Hand in je einer Sitzung (`testing/04`, `testing/05`); Linux: Stufe der Unterstützung, E2E und CI, Paket und Abnahme (`infrastructure/07` bis `41`) |

Jedes Ticket nennt unter `**Früher:**` seine Nummer von vor der Einteilung in Bereiche, etwa `feinschliff/24`. Was in einem Ticket offen ist und warum, steht in seinen Kommentaren. `ready-for-human` heißt: Es fehlt nur noch, was ein Mensch, ein Mac oder der Besitzer des Repositorys tun muss; die Zeile mit dem Status sagt, wer was.

**Nicht geprüft:** macOS. Alles nach Version 1 wurde nur unter Windows gebaut und geprüft, darunter node-pty `1.2.0-beta.19` ([ADR 0006](docs/adr/0006-node-pty-1-2-beta-wegen-gemeinsamem-pty-helfer.md)) und das neue Auflösen von `claude` über die Login-Shell ([ADR 0007](docs/adr/0007-claude-einmal-ueber-die-login-shell-aufloesen.md)). Unter macOS belegen das nur Unit-Tests. **CI läuft nicht:** GitHub Actions legt für das Repository keine Jobs an; geprüft wird lokal mit `npm run check` (siehe unten).

Die Begriffe erklärt das [Glossar](GLOSSARY.md). Was die App heute kann, beschreiben die [User Flows](docs/user-flows.md) mit einer Sitemap und einer Tabelle der Kürzel. Entscheidungen stehen in [docs/adr/](docs/adr/).

## Kosten und Verbrauch

Die Seite „Kosten“ zeigt, was deine Claude-Code-Sessions verbraucht haben. Die Zahlen kommen aus den Transkripten, die Claude Code auf diesem Rechner ablegt; Minimap liest sie nur und schreibt nie hinein.

- **Geld ist eine Schätzung.** Die Tokens werden zu den Listenpreisen der Claude API bewertet (US-Dollar je Million Tokens, mit dem Datum der Prüfung). Mit einem Abo zahlst du diesen Betrag nicht. Modelle ohne Preis und Tokens mit abweichender Stufe (`service_tier`), abweichendem Tempo (Fast Mode) oder Ort zeigen „Preis unbekannt“, nicht 0.
- **Gemeldete Kosten** gibt Claude Code selbst für eine Session an. Sie enthalten Aufrufe im Hintergrund wie Verdichtungen, die man den Tokens nicht ansieht; darum weichen beide Beträge ab. Beide stehen nebeneinander, nie vermischt.
- **Eigene Preise:** Lege eine `prices.json` in den Datenordner von Minimap (Electron-`userData`). Der Dialog „Preise konfigurieren“ schreibt dieselbe Datei. Format: `{ "models": { "<Modell-ID>": { "input": 4, "output": 20, "cacheWrite5m": 5, "cacheWrite1h": 8, "cacheRead": 0.2, "webSearchPer1k": 10, "provider": "bedrock", "asOf": "2026-12-20" } } }`. Alle Preise sind US-Dollar je Million Tokens (die Websuche je 1000 Anfragen). Ein Eintrag ersetzt das eingebaute Modell gleicher ID oder fügt eines hinzu. Ohne `provider` gilt er für alle Provider. Hat das Modell für diesen Provider einen eingebauten Preis, kommen fehlende Werte von dort; sonst braucht der Eintrag alle fünf Preise der Tokens. `asOf` ist ein Datum `JJJJ-MM-TT`. Ein ungültiger Eintrag wird übergangen (es gilt der eingebaute Preis), und die Seite weist darauf hin.
- **Fürs Team:** „Für das Team speichern“ schreibt die Summen dieses Rechners nach `.minimap/usage/<Bezeichnung>.json` im Ordner, nur auf diesen Klick und ohne Commit. Committest du sie, sehen andere nach dem Pull mit „Team“ die Kosten des ganzen Teams je Ticket und Feature. Die Datei enthält nur Zahlen, keine Titel, Prompts oder Pfade. Die Bezeichnung ist vorgegeben der Hostname des Rechners; wer ihn nicht im Repository haben will, ändert sie vor dem Speichern mit dem Knopf neben „Für das Team speichern“. Format in `docs/agents/issue-tracker.md`.

## Lokal starten

Du brauchst Node.js 24 oder 26 und ein lokal installiertes Claude Code mit `claude agents` und `claude attach`. Unter Windows sucht Minimap im `PATH` und in `%USERPROFILE%\.local\bin` nach `claude.exe` oder `claude.cmd`. Eine `claude.cmd`, wie sie eine Installation über npm anlegt, startet Minimap nicht über `cmd.exe`, sondern liest daraus das Ziel und startet das direkt. Unter macOS fragt Minimap einmal die Login-Shell, wo `claude` liegt; änderst du dort etwas, wirkt es nach **Erneut prüfen** oder einem Neustart der App. Melde dich bei Claude Code im Terminal an, wenn du dort noch kein Konto verbunden hast. [Claude Code installieren](https://code.claude.com/docs/en/setup#install-claude-code)

```sh
npm ci
npm run dev
```

Unter Windows erstellt `npm run build:win` eine lokal startbare x64-App. Öffne danach `dist/win-unpacked/Minimap.exe`. Lass die übrigen Dateien in diesem Ordner bei der EXE. Unter Linux erstellt `npm run build:linux` den Ordner `dist/linux-unpacked/minimap` und ein AppImage in `dist/`. Installierbare Testbuilds für alle drei Systeme liefert der manuelle Workflow `Pakete` auf GitHub Actions als Artefakte. Sie sind nicht signiert, darum warnen SmartScreen (Windows) und Gatekeeper (macOS).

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

Mit Node.js 24 oder 26 im Projektordner ausführen.

```sh
npm ci
npm run check
npm run test:e2e
npm run screenshots
```

`npm run test:e2e` prüft die wichtigsten Abläufe in Electron mit synthetischen Daten. `npm run screenshots` aktualisiert die sechs Bilder in `docs/screenshots/` nach einem erfolgreichen Testlauf. Werkzeugvergleich, CI und weitere Testfälle stehen in der [Electron-Testdokumentation](docs/electron-testing.md).
`npm run check` prüft Abhängigkeiten, Formatierung, Typen, oxlint und ESLint, die Unit-Tests (vier Vitest-Projekte: `node`, `lint`, `dom`, `ssr`), einen Build mit dem Budget des Einstiegs (`npm run budget`) und fallow und nennt nach den Unit-Tests die übersprungenen Tests mit Grund. fallow bricht ab bei totem Code, Import-Zyklen und verletzten Grenzen der Architektur; Duplikate, Komplexität und CRAP berichtet es nur. CI führt dieselben Prüfungen bei jedem Pull Request unter macOS und Windows aus.

`npm run check:full` ergänzt die PTY-Tests, den Rauchtest im Browser (einmal `npx playwright install chromium webkit` ausführen) und E2E. Danach baut, prüft und startet es das Paket für das aktuelle System.

| System | Bau | Paketprüfung | Starttest |
| --- | --- | --- | --- |
| macOS (Apple silicon) | `build:mac` | `scripts/package/check-mac-package.mjs` | `scripts/package/smoke-mac-package.mjs` |
| Windows x64 | `build:win` | `scripts/package/check-win-package.mjs` | `scripts/package/smoke-win-package.mjs` |
| Linux x64 | `build:linux` | `scripts/package/check-linux-package.mjs` | `scripts/package/smoke-linux-package.mjs` |

Auf einem Mac prüft der Lauf Programm und Electron-Fuses, `app.asar`, Lizenzen und das native Terminalmodul mit seinem Helfer. Er startet `dist/mac-arm64/Minimap.app` ohne Installation. Die Starttests nutzen ein frisches Profil und ein nachgebautes `claude`, lesen eine Zeile im angehängten Terminal und prüfen das Beenden. Linux braucht dafür eine Anzeige oder `xvfb-run`.

`npm run test:e2e` prüft die Abläufe in Electron in vier Stufen: mit nachgebauter Plattform, mit echter Plattform und nachgebautem `claude`, und zweimal für die Sprache. `npm run screenshots` aktualisiert die sechs Bilder in `docs/screenshots/` nach einem erfolgreichen Lauf der ersten Stufe. Stufen, Werkzeuge und CI beschreibt die [Electron-Testdokumentation](docs/electron-testing.md).

## Lizenz und Hinweise

- **Lizenz:** Minimap steht unter der [MIT-Lizenz](LICENSE).
- **Inoffiziell:** Minimap wird nicht von Anthropic entwickelt, unterstützt oder empfohlen. „Claude“ und „Claude Code“ sind Namen beziehungsweise Marken von Anthropic. Minimap startet das lokal installierte Claude Code, bringt es aber nicht mit.
- **Claude Agent SDK:** Minimap nutzt das Paket `@anthropic-ai/claude-agent-sdk`, um Sessions aufzulisten. Es gehört **nicht** zu diesem Repository und steht **nicht** unter der MIT-Lizenz. `npm ci` installiert es, und seine Nutzung unterliegt den [Bedingungen von Anthropic](https://code.claude.com/docs/en/legal-and-compliance).
- **Weitere Abhängigkeiten** behalten ihre eigenen Lizenzen.
