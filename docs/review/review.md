# Architektur-Review Minimap

Stand: 3. Dezember 2026, Commit `0b6253e`. Gelesen wurden der ganze Hauptprozess (`src/main`), `src/shared`, `src/preload`, die Stores und die tragenden Komponenten der Oberfläche, die Test-Umgebung unter `tests/e2e`, Build und CI sowie Spezifikation, Glossar und ADR 0001.

Der Plan dazu steht in [spec.md](spec.md).

## Kurzfassung

Die App ist fachlich weit und sorgfältig gebaut. Der Code erklärt fast überall, *warum* er etwas tut, und die schwierigen Stellen (zwei Schreiber, `/bg` mit neuer ID, veraltete Stände) sind durchdacht. Was fehlt, ist eine Struktur, die dieses Wissen an wenigen Stellen bündelt. Heute liegt es verteilt:

1. **Der Schutz vor zwei Schreibern** steckt in sechs Modulen mit je eigenem globalem Zustand. Das ist der Kern der App und zugleich ihr am wenigsten getesteter Teil.
2. **Das Wissen über die Claude-CLI** (Argumente, Ausgabeformate, IDs) steht in sechs Dateien. Die CLI ist die instabilste Abhängigkeit.
3. **Der Vertrag zwischen Hauptprozess und Oberfläche** wird an vier Stellen von Hand gepflegt, die Typen sind auf der Seite des Hauptprozesses nur behauptet.
4. **Der Baustein „Plattform“** mischt fünf Belange und wird für Tests per Build-Alias ausgetauscht.
5. **Der Store `terminals`** der Oberfläche trägt fünf Verantwortungen in 741 Zeilen.

Für Windows ist die Grundlage da (eigene Plattform-Datei, CI-Lauf, Paketbau). Es fehlen noch einige Punkte, die erst auf Windows auffallen, und eine Auslieferung, die über einen entpackten Ordner hinausgeht. Der sichtbarste davon: **Unter Windows erscheint der Inhalt der Terminals ohne Farben** (Befund D0). Er gehört vor allen Umbau.

## Geprüfter Ist-Zustand

| Prüfung | Ergebnis |
|---|---|
| `npm ci` mit Node 24 | läuft. Mit Node 22 scheitert es, weil die Lock-Datei nicht passt. Die Node-Version ist nirgends festgelegt (`engines`, `.nvmrc` fehlen). |
| `npm run typecheck` | ohne Fehler |
| `npm test` (hier: Linux, Benutzer root) | 314 von 315 Tests bestehen. Drei Dateien scheitern an der Umgebung, nicht am Code: `file-list.test.ts` (root darf jeden Ordner lesen), `new-session.test.ts` und `windows.test.ts` (node-pty hat keine Binärdatei für Linux). |
| `npm audit --omit=dev` | keine Meldungen |
| E2E | nicht gelaufen: braucht eine Desktop-Sitzung auf macOS oder Windows |

Ein Detail daraus ist ein Befund: `new-session.test.ts` prüft reine Argumentlisten, lädt aber über `new-session.ts → terminals.ts` das native Modul node-pty (`src/main/new-session.ts:11`). Reine Logik ist also nicht ohne die Technik darunter testbar.

## Was gut ist und bleiben soll

- **Begründete Kommentare.** Fast jede ungewöhnliche Zeile sagt, welchen Fall sie abfängt. Dieses Wissen muss jeden Umbau überleben.
- **Gemeinsame Typen** in `src/shared` für beide Seiten, ein einziger Einstieg `window.minimap`.
- **Reine Logik ist herausgelöst und getestet**, etwa `split-view.ts`, `insert-target.ts`, die JSONL-Leser und `prompt-screen.ts`. `continuations.ts` ist ebenso rein, hat aber noch keinen Test.
- **Abhängigkeiten als Parameter** bei `rename`, `resume` und `stop` (`RenameDependencies`, `ResumeDependencies`, `StopDependencies`). Das Muster ist richtig, nur nicht durchgezogen.
- **Sicherheit der Oberfläche.** Strenge CSP (`src/renderer/index.html`), Sandbox und Kontext-Isolation über die Vorgaben von Electron, Navigation und neue Fenster sind gesperrt (`src/main/windows.ts:24-33`), Dateizugriffe bleiben in der Umgebung (`resolveEntry`, `resolveFolder`), Text vom Model wird nur als Text gezeigt.
- **E2E mit nachgebautem `claude`** auf macOS und Windows, ohne Konto und ohne Installation.
- **Zurückhaltung gegenüber Claude Code.** Keine Hooks, undokumentierte Dateien werden nur gelesen, und nur einzelne Felder.

## Befunde

Gewichtung: **Hoch** = bremst Erweiterungen oder birgt Fehler im Kern. **Mittel** = lohnt sich beim nächsten Umbau der Stelle. **Niedrig** = bei Gelegenheit.

### A. Hauptprozess

**A1 (Hoch): Der Schutz vor zwei Schreibern ist über sechs Module verteilt.**
Die Regel „je Session höchstens ein `attach`, kein Anhängen während Start, Fortsetzen oder Beenden“ ergibt sich aus dem Zusammenspiel dieser globalen Zustände:

| Zustand | Ort |
|---|---|
| `attachments`, `ending` | `src/main/terminals.ts:31-33` |
| `pending`, `reserved` | `src/main/new-session.ts:14-19` |
| `claims` | `src/main/resume.ts:49` |
| `stopping`, `rounds` | `src/main/stop.ts:25-27` |
| `requested` | `src/main/stop-from-window.ts:7` |
| `renaming` | `src/main/rename/rename.ts:140` |
| `forgotten`, `attachQuery` | `src/main/sessions/activity.ts:177-180` |

Die Reihenfolge, in der sie abgefragt werden, steht in `src/main/index.ts:168-199` (`attach`, `attachNow`) und `:230-244` (`resumeFrom`), also im Einstieg der App. Einen Zustand je Session, an dem man ablesen kann, was gerade erlaubt ist, gibt es nicht. Für `terminals.ts`, `resume.ts`, `stop.ts`, `quit.ts` und das Zusammenspiel gibt es keine Unit-Tests. Jede neue Aktion an einer Session (etwa Archivieren, Löschen, Verschieben in ein anderes Fenster) muss alle diese Stellen kennen.

**A2 (Hoch): Das Wissen über die Claude-CLI ist verstreut.**

| Wissen | Ort |
|---|---|
| `agents --json`, `--all` und das Format der Liste | `sessions/activity.ts:109-146`, `:216`, `:308`, `claude-check.ts:24-29` |
| `--bg`, Schalter, Zeile „backgrounded · ID“, „Workspace not trusted.“ | `new-session.ts:29-86` |
| `--bg --resume`, „started a copy as“, `stop`, `rm` | `resume.ts:192-234` |
| `stop` | `stop.ts:108` |
| `attach` | `terminals.ts:69` |
| `attach --help`, „Usage: claude attach“ | `claude-check.ts:31-37` |
| Prüfung der kurzen ID `/^[\w-]+$/` | `terminals.ts:67`, `stop.ts:107`, `resume.ts:142` |

Ändert Claude Code eine Ausgabe, muss man an vielen Stellen suchen. Es gibt keinen Ort, an dem „was kann diese `claude`-Version“ festgehalten wird.

**A3 (Hoch): Der Baustein „Plattform“ mischt Belange und ist nur beim Bauen austauschbar.**
Das Interface `Platform` (`src/main/platform/index.ts:36-71`) hat 14 Mitglieder aus fünf Bereichen: Prozesse starten (`findClaude`, `runClaude`, `claudeTerminal`, `shellVariables`), Pfade (`claudeDir`, `managedSettingsDir`, `desktopSessionsDirs`), Fähigkeiten (`canSignalTerminalProcess`, `readsLocalSettingsAtRepositoryRoot`), Texte für die Oberfläche (`showInFolderLabel`, `claudeInstallCommand`, `claudeInFolderCommand`) und Tastenkürzel (`shortcutModifier`, `menuShortcut`). Dazu:

- Die macOS-Umsetzung steht in derselben Datei wie das Interface. Unter Linux gilt stillschweigend die macOS-Variante (`:223`).
- Vier Module importieren das fertige Objekt direkt (`index.ts`, `menu.ts`, `sessions/index.ts`, `explorer/context-menu.ts`), der Rest bekommt es als Parameter.
- `process.platform` wird außerhalb des Bausteins gefragt (`sessions/index.ts:18`, `index.ts:343`), die Oberfläche fragt einmal `navigator.userAgent` (`FileExplorer.vue:15`) und einmal den Hauptprozess (`NewSessionForm.shortcutModifier`).
- Die E2E-Tests ersetzen den Baustein über einen Vite-Alias mit regulärem Ausdruck (`tests/e2e/electron.vite.config.ts:8-9`). Die echte Plattform-Schicht läuft in E2E darum nie, und ein Import mit anderem Pfad fiele still aus dem Ersatz heraus.

**A4 (Mittel): Die Richtung der Abhängigkeiten ist uneinheitlich.**
`sessions/index.ts` ist das Lesemodell, hängt aber an Befehls- und Fenster-Modulen: `stop` (`isStopping`), `terminals` (`isAttached`), `windows`, `open-environment` (und darüber an `dialog` von Electron). `stop.ts` bekommt fünf Abhängigkeiten als Parameter und importiert die sechste, `closeTerminal`, direkt. `terminals.ts` importiert einen Typ aus `rename`. Es gibt keine Regel, wer wen kennen darf, und kein Werkzeug, das sie prüft.

**A5 (Mittel): Electron-Typen stecken in der Fachlogik.**
`WebContents` dient in `terminals.ts`, `new-session.ts`, `resume.ts`, `stop-from-window.ts` als „wer hat gefragt“. Die Fachlogik braucht davon nur eine Kennung und „lebt noch?“. Tests müssen so Electron-Objekte nachbauen (`new-session.test.ts:2`).

**A6 (Mittel): Aufräumen je Fenster ist eine handgepflegte Liste.**
`index.ts:311-325` ruft sechs Funktionen auf, wenn eine Seite verschwindet. Jede neue Funktion mit Zustand je Fenster muss dort nachgetragen werden. Vergisst man es, bleiben Wächter oder Prozesse stehen.

**A7 (Mittel): Jeder `claude`-Aufruf startet auf macOS eine Login-Shell.**
`runClaude` führt `zsh -l -i -c …` aus (`platform/index.ts:94`, `:175-221`), die Statusabfrage tut das alle 2 Sekunden (`activity.ts:10`). Die Kosten hängen von den Startdateien des Nutzers ab und sind bisher nicht gemessen. Die Shell ist fest `zsh`, unabhängig von `$SHELL`. Die Ausgabe der Startdateien muss mit Marken weggeschnitten werden (`wrapInMarkers`, `afterMarker`, `SHOW_ALL_AFTER_MS` in `terminals.ts:20`). Unter Windows startet die App `claude.exe` direkt. Die beiden Plattformen haben dadurch zwei verschiedene Wege, die sich nicht gegenseitig absichern.

**A8 (Mittel): Terminal-Daten fließen ungebündelt und ohne Bremse.**
Jedes Stück Ausgabe einer PTY geht einzeln per `webContents.send` an die Oberfläche (`terminals.ts:82-91`). Die App hängt sich an jede Session im Hintergrund, ohne Obergrenze. Schreiben mehrere Sessions viel, staut sich die Ausgabe in der Oberfläche, weil die PTY nicht gebremst wird. Dazu: Was ein Terminal zeigt, weiß nur xterm.js in der Oberfläche. Der Hauptprozess muss fürs Umbenennen dort nachfragen (`askScreen`, `terminals.ts:149-163`), und ein neu geladenes Fenster verliert den Bildschirm.

**A9 (Niedrig): Jede Änderung schickt die ganze Liste.**
`push` (`sessions/index.ts:191-213`) berechnet für jedes Fenster alle Sessions neu und schickt sie ganz, auch wenn sich nichts Sichtbares geändert hat. Bei vielen Sessions und einer, die ununterbrochen schreibt, sind das bis zu vier vollständige Listen je Sekunde und Fenster.

**A10 (Niedrig): Eigene Daten ohne Version, Protokoll nur auf der Konsole.**
`environments.json` und `new-session.json` haben kein Versionsfeld. Fehler landen in `console.error` (15 Stellen). Eine gepackte App unter Windows hat keine Konsole. `unhandledRejection` fängt niemand.

### B. Vertrag zwischen Hauptprozess und Oberfläche

**B1 (Hoch): Vier Stellen je Kanal, Typen nur behauptet.**
Ein neuer Aufruf braucht Einträge in `shared/channels.ts`, `shared/api.ts`, `preload/index.ts` und einen Handler in `main/index.ts`. Nichts erzwingt, dass sie zusammenpassen: `ipcMain.handle(channels.x, (event, sessionId: string) => …)` schreibt den Typ nur hin. Die Prüfung der Eingaben ist uneinheitlich. Manche Handler wandeln mit `String()` um (`index.ts:93-95`, `:246-256`), manche prüfen `unknown` gründlich (`:281-304`), manche vertrauen ganz (`:262-273`, etwa `size` für die PTY). Das Risiko ist gering, weil nur die eigene Oberfläche fragt. Es ist aber eine Fehlerklasse, die ein gemeinsamer Vertrag ganz beseitigt.

**B2 (Mittel): Eine flache Schnittstelle mit 43 Methoden.**
`MinimapApi` (`shared/api.ts:30-150`) mischt Sessions, Terminal, Explorer, Vorschau, Suche, Umgebungen und Menü-Ereignisse. Fehler kommen als fertige deutsche Sätze zurück (`failure: string`). Die Oberfläche kann darum nicht nach Art des Fehlers unterscheiden. Der eine Fall, der das braucht, hat schon ein Sonderfeld bekommen (`workspaceTrustCommand`, `shared/session.ts:111-116`).

**B3 (Niedrig): Ereignisse je Terminal werden in der Oberfläche gefiltert.**
`onTerminalExit` und `onReadTerminalScreen` melden jedem Terminal jedes Ereignis, jedes filtert selbst nach seiner Session (`TerminalPane.vue:136-146`). Darum steht in `preload/index.ts:10` `setMaxListeners(0)`. Für die Ausgabe ordnet das Preload-Skript schon zu (`:20-36`).

### C. Oberfläche

**C1 (Hoch): Der Store `terminals` hat fünf Verantwortungen.**
`src/renderer/src/stores/terminals.ts` (741 Zeilen, über 60 Exporte) hält

1. welche Terminals es gibt (`openIds`, `failed`, `tileSlots`, `insertables`),
2. was der Hauptbereich zeigt (`activeId`, `readingId`, `previewPath`, `newSessionShown`, `splitView`),
3. welche Dialoge offen sind (`dialogOpen`, `renameId`, `searchOpen`, `picker`),
4. den Stand beim Ziehen (`dragging`, Randzonen, Teiler),
5. die Befehle an Sessions (`resume`, `stop`, `startNewSession`, Menü) samt den Abos auf den Hauptprozess.

Der Inhalt der ersten Hälfte ist auf vier einzelne Felder verteilt, die sich gegenseitig ausschließen sollen („Dann sind `activeId` und das Raster leer“, `:55-63`). Die zweite Hälfte nutzt dagegen schon eine saubere Vereinigung (`split.Content`). Jede Funktion muss darum alle vier Felder richtig setzen (`activate`, `:205-219`). Der Store selbst hat keinen Test.

**C2 (Mittel): `window.minimap` ist überall.**
13 Dateien greifen direkt auf das globale Objekt zu, auch Komponenten. Stores und Komponenten lassen sich so nur in Electron prüfen. Es gibt keinen einzigen Komponenten- oder Store-Test, obwohl `docs/electron-testing.md` diese Ebene schon als sinnvoll nennt.

**C3 (Mittel): `EnvironmentView.vue` ist 938 Zeilen lang.**
Sie enthält Raster, Kopfzeile, Seitenleiste, Schublade für schmale Fenster, beide Hälften, Fokusführung und alle Dialoge.

**C4 (Mittel): Befehle und Tastenkürzel haben keinen gemeinsamen Ort.**
Ein Kürzel entsteht heute so: Eintrag im Menü des Hauptprozesses (`menu.ts`), ein eigener IPC-Kanal je Eintrag (`newSessionRequested`, `newSessionDialogRequested`, `fileSearchRequested`), ein Abo im Store (`terminals.ts:660-667`). Dazu kommen Tasten-Handler in einzelnen Komponenten. Für Ticket 52 („Cmd+S speichert die Datei der aktiven Hälfte, eine Session im Vollbild bekommt Cmd+S nicht“) fehlt die Stelle, die entscheidet, wer ein Kürzel bekommt.

### D. Plattform, vor allem Windows

Diese Punkte folgen aus dem Code. Auf einem Windows-Rechner geprüft wurden sie hier nicht.

**D0 (Hoch): Unter Windows erscheint der Inhalt der Terminals ohne Farben und ohne Gestaltung.**
Das ist beim Benutzen aufgefallen, nicht beim Lesen. Die Ursache steht noch nicht fest. Der Code zeigt aber vier Unterschiede zu macOS, von denen jeder dazu beitragen kann:

1. **`TERM` fehlt unter Windows.** `terminals.ts:70-76` übergibt node-pty `name: 'xterm-256color'`. Unter macOS setzt node-pty daraus `TERM` für den Prozess (`unixTerminal.js:61-62`). Unter Windows merkt es sich den Namen nur und setzt nichts (`windowsTerminal.js:44`). `claude attach` bekommt dort also nur `COLORTERM=truecolor` (`platform/windows.ts:71`).
2. **Die Session selbst startet ohne Terminal und ohne Farb-Variablen.** `claude --bg` läuft über `run()` mit Pipes und der unveränderten Umgebung von Electron (`platform/windows.ts:32-34`), also ohne `TERM` und ohne `COLORTERM`. Entscheidet die Session beim Start, ob sie Farben ausgibt, dann zeigt ein späteres `attach` nur, was sie schickt. Unter macOS gibt die PTY der Session ein `TERM`, unter Windows gibt es das nicht.
3. **xterm.js weiß nicht, dass dahinter ConPTY liegt.** Die Option `windowsPty` (`backend: 'conpty'`, `buildNumber`) ist nicht gesetzt (`TerminalPane.vue:34-40`). Ohne sie rechnet xterm.js bei Umbruch und Größenänderung wie für eine Unix-PTY. Das betrifft die Darstellung, nicht die Farben.
4. **Das Aussehen ist nur zur Hälfte festgelegt.** `terminal-look.ts` setzt die Schrift `Menlo` (gibt es unter Windows nicht, siehe D1) und nur die Hintergrundfarbe. Vordergrund, Schreibmarke, Auswahl und die 16 Grundfarben kommen aus den Vorgaben von xterm.js.

Die E2E-Tests fangen das nicht: Das nachgebaute `attach` gibt keine Farben aus (`tests/e2e/terminal-fixture.cjs`). Wie man die Ursache in wenigen Minuten eingrenzt, steht im Plan unter Arbeitspaket 0.0.

| # | Befund | Ort |
|---|---|---|
| D1 | Die Schrift der Terminals ist `Menlo, monospace`. Menlo gibt es unter Windows nicht. Die Zeichenbreite bestimmt die Spaltenzahl. | `renderer/src/terminal-look.ts:3` |
| D2 | Kopieren und Einfügen im Terminal: Auf macOS kommt Cmd+C/V über das Menü „Bearbeiten“. Unter Windows schickt xterm.js Strg+C und Strg+V als Steuerzeichen an die PTY. Ob Einfügen, Markieren und Kopieren dort wie erwartet gehen, ist zu prüfen. `macOptionClickForcesSelection` wirkt nur auf macOS. | `TerminalPane.vue:34-40` |
| D3 | Das Menü nutzt `role: 'appMenu'` (nur macOS) und mischt „File“ mit deutschen Einträgen. | `menu.ts:19-21` |
| D4 | App beenden: Unter Windows beendet das Schließen des letzten Fensters die App (`index.ts:342-345`). Die Rückfrage zählt nur Sessions offener Fenster (`quit.ts:22-25`), dann sind es null. Unter Windows kommt die Rückfrage aus Abschnitt 9.7 der Spezifikation also in diesem Fall nie. | `index.ts`, `quit.ts` |
| D5 | Gefunden wird nur `claude.exe`. Eine Installation über npm legt `claude.cmd` an. | `platform/windows.ts:9-24` |
| D6 | Pfade sind Schlüssel (`environmentWindows`, `new-session.json`, `environments.json`). Unter Windows und meist auch macOS sind Pfade ohne Groß- und Kleinschreibung gleich. Zwei Schreibweisen könnten zwei Fenster derselben Umgebung ergeben. | `windows.ts:9`, `recent-environments.ts` |
| D7 | Unbekannte Plattformen bekommen still die macOS-Variante. | `platform/index.ts:223` |
| D8 | Der Kopf des Glossars sagt noch „macOS now, Windows later“. | `GLOSSARY.md:3` |

### E. Tests, CI und Auslieferung

**E1 (Hoch): CI läuft nur von Hand.** `on: workflow_dispatch` (`.github/workflows/electron-e2e.yml:3`). Kein Push und kein Pull Request löst Typprüfung oder Tests aus. Für eine App, die auf zwei Systemen gleich laufen soll, ist das die größte Lücke im Ablauf.

**E2 (Mittel): Kein Linter, keine geprüften Grenzen.** Es gibt weder ESLint noch ein Werkzeug, das Importregeln prüft. Eine Schichtung ließe sich heute nur per Review halten.

**E3 (Mittel): Testlücken im Kern.** Ohne Unit-Test sind `terminals.ts`, `resume.ts`, `stop.ts`, `stop-from-window.ts`, `quit.ts`, `sessions/index.ts`, `sessions/continuations.ts`, `sessions/transcripts.ts`, `claude-settings.ts` (285 Zeilen Regeln über Einstellungsdateien), `claude-check.ts`, `open-environment.ts`, die macOS-Shell-Logik und alle drei Stores. `activity.test.ts` hat 24 Zeilen für 340 Zeilen Logik.

**E4 (Mittel): Eine E2E-Datei mit 2091 Zeilen.** `tests/e2e/minimap.e2e.mjs` läuft als Ganzes, die Fälle bauen aufeinander auf. Ein früher Fehler verdeckt alle späteren.

**E5 (Mittel): Auslieferung nur als Ordner.** `electron-builder.yml` baut für macOS und Windows je ein entpacktes Verzeichnis (`dir`), nur arm64 und x64. Es gibt kein Installationspaket für Windows, keinen Bau bei einem Tag, keine Prüfung der gepackten App, keine Electron-Fuses.

**E6 (Niedrig): Strengere Compiler-Schalter fehlen.** `noUncheckedIndexedAccess` und `exactOptionalPropertyTypes` sind aus. Der Code ist an vielen Stellen schon so geschrieben, als wären sie an.

### F. Sicherheit

Die Grundlage stimmt (siehe „Was gut ist“). Zu ergänzen:

- `webPreferences` setzt nur `preload` (`windows.ts:18-20`). `sandbox`, `contextIsolation` und `nodeIntegration` sollten ausdrücklich dastehen, damit ein Wechsel der Vorgaben von Electron nichts öffnet.
- Es gibt keinen `setPermissionRequestHandler`. Die Oberfläche braucht keine Rechte (Kamera, Mitteilungen), also alles ablehnen.
- Electron-Fuses sind nicht gesetzt (`RunAsNode`, `EnableNodeCliInspectArguments`, `OnlyLoadAppFromAsar`). Die E2E-Tests brauchen den Inspector, darum nur für den Auslieferungs-Bau.
- Handler prüfen nicht, von welchem Rahmen eine Nachricht kommt. Mit gesperrter Navigation ist das heute unkritisch. Ein gemeinsamer Router kann es nebenbei erledigen.

## Widersprüche zu bestehenden Entscheidungen

Der Plan lässt ADR 0001 (Electron) und die Grundsätze der README unberührt. An zwei Stellen schlägt er vor, eine festgehaltene Entscheidung neu zu öffnen:

- _Widerspricht der Spezifikation, Abschnitt 3 („alle `claude`-Befehle laufen in der Login-Shell“, aus [Technik festlegen](../../.scratch/architecture/issues/01-technik-festlegen.md)), lohnt aber neu zu öffnen, weil_ die Login-Shell alle 2 Sekunden startet, macOS und Windows dadurch zwei verschiedene Wege haben und das Wegschneiden der Shell-Ausgabe eigene Fehlerfälle hat. Der Vorschlag hält am Ziel fest (`PATH` und Variablen des Nutzers stimmen) und ändert nur, wie oft die Shell dafür läuft. Siehe Arbeitspaket 2.2 im Plan.
- _Berührt die README („kein Produkt zum Verkauf oder Verteilen“)._ Ein Installationspaket für Windows ist keine Verteilung an Dritte, aber mehr als bisher. Der Plan hält es klein und markiert es als Entscheidung. Siehe Arbeitspaket 6.4.
