# 03: Farben und Aussehen der Terminals unter Windows (Arbeitspaket 0.0)

**Früher:** `architektur/01`

**What to build:** Unter Windows erscheint der Inhalt der Terminals ohne Farben und ohne Gestaltung (Befund D0 im [Review](../../../docs/review/review.md)). Erst die Ursache auf einem Windows-Rechner mit echtem `claude` eingrenzen, dann beheben. Bezug: [Plan](../../../docs/review/spec.md), Phase 0, Arbeitspaket 0.0.

Eingrenzen:

1. Eine Session in Minimap öffnen und die rohe Ausgabe der PTY mitschreiben. Enthält sie Farbfolgen wie `ESC[38;…m`?
2. Dieselbe Session in Windows Terminal mit `claude attach <kurze ID>` öffnen. Hat sie dort Farben?

Die Tabelle im Plan ordnet dem Ergebnis Ursache und Abhilfe zu. Danach, unabhängig vom Ergebnis:

3. xterm.js auf ConPTY einstellen (`windowsPty: { backend: 'conpty', buildNumber }`). Die Build-Nummer kommt aus dem Hauptprozess.
4. Das Aussehen ganz festlegen: Vordergrund, Schreibmarke, Auswahl und die 16 Grundfarben in `terminal-look.ts`, Schrift je Plattform.
5. Die Umgebung für `claude` an einer Stelle bauen (heute `claudeTerminal` und `run` getrennt). Vorgriff auf 2.2.
6. Im Test absichern: Das nachgebaute `attach` gibt eine farbige Zeile aus, ein E2E-Fall prüft die Farbe der Zelle, ein Unit-Test die Umgebung unter Windows.

**Blocked by:** None (can start immediately)

**Status:** ready-for-human — Luis: auf Maschine 2 die gepackte App aus dem Explorer starten und eine Session neben Windows Terminal vergleichen; auf einem Mac den Farbfall der E2E laufen lassen (`terminal/12`).

- [x] Die Ursache ist auf Windows mit echtem `claude` eingegrenzt und unter „Comments“ festgehalten (rohe PTY-Ausgabe, Vergleich mit Windows Terminal)
- [x] Die zur Ursache passende Abhilfe aus der Tabelle im Plan ist umgesetzt (`NO_COLOR` heraus; die Tabelle selbst kennt diese Ursache noch nicht, siehe Comments)
- [x] xterm.js bekommt unter Windows `windowsPty` mit `backend: 'conpty'` und der Build-Nummer aus dem Hauptprozess
- [x] `terminal-look.ts` legt Vordergrund, Schreibmarke, Auswahl und die 16 Grundfarben fest, passend zu den Farben der App; die Schrift ist je Plattform gewählt
- [x] Die Umgebung für `claude` entsteht an einer Stelle, für die PTY wie für Aufrufe über Pipes
- [x] Unit-Test: Die Umgebung unter Windows enthält `TERM`
- [ ] Das nachgebaute `attach` gibt eine farbige Zeile aus; ein E2E-Fall prüft auf macOS und Windows, dass die Zelle in xterm.js die Farbe trägt, und ist grün
- [ ] Eine Session sieht in Minimap unter Windows so aus wie in Windows Terminal

## Comments

- Die Zeilenangaben im Review gelten für Commit `0b6253e`. Auf dem Branch `codex/windows-diagnostics` startet die PTY unter Windows inzwischen in einem eigenen Prozess (`windows-pty.ts`).
- Die Schritte 3 bis 5 fließen später in 2.2, 2.3 und 6.2 ein und werden dort nicht noch einmal gebaut.
- **Eingrenzung, Maschine 1 (3. Dezember 2026, Windows 10.0.26300, `claude` 2.1.322, node-pty 1.1.0):** Fehler nicht nachstellbar.
  - Rohe PTY-Ausgabe von `claude attach` (node-pty, Name `xterm-256color`, Umgebung ohne `TERM` wie aus dem Explorer, nur `COLORTERM=truecolor`): über 100 Truecolor-Folgen (`ESC[38;2;215;119;87m` usw.). Gleich mit `TERM`, gleich bei Start der Session über Pipes ohne `TERM`/`COLORTERM`, gleich bei kaltem Start ohne laufenden Hintergrund-Dienst, gleich mit `TERM=dumb`, `NO_COLOR=1` oder `FORCE_COLOR=0`.
  - In Minimap (Dev-Build und gepackte App `build:win` dieses Branches) mit mitgeschriebener PTY-Ausgabe: Farbfolgen kommen an, xterm.js zeigt Kopfzeile und Antworten farbig. Windows Terminal mit `claude attach` zeigt dieselbe Session gleich.
  - Der Nutzer hat Schwarz-Weiß auf einer **anderen** Windows-11-Maschine gesehen. Dort zu prüfen: [d0-diagnose-prompt.md](../../architecture/specs/architektur-d0-diagnose-prompt.md) mit `scripts/diagnose-terminal-colors.mjs`.
  - Nebenbefunde: Text, den Windows über die Zwischenablage mit Strg+V einfügt, kommt im Terminal nicht an (passt zu D2). Laufwerk D: dieser Maschine ist exFAT: Verknüpfungen gehen nicht, darum scheitert `file-list.test.ts` hier mit `EPERM: symlink`.
- **Schritte 3 bis 6 umgesetzt (3. Dezember 2026), unabhängig von der Ursache:**
  - Umgebung: `claudeEnvironment` in `platform/windows.ts` setzt immer `TERM=xterm-256color` und `COLORTERM=truecolor`, auch über ein vorhandenes `TERM` wie `dumb`. Sie gilt für die PTY und für die Aufrufe über Pipes (`--bg`, `agents`, `stop`). Die macOS-Seite bleibt unverändert; dort setzt node-pty `TERM`. Beide Wege zusammenzuführen ist Teil von 2.2.
  - Build-Nummer: kommt aus dem Preload-Skript (`process.getSystemVersion()`), nicht über IPC vom Hauptprozess. Abweichung vom Wortlaut „aus dem Hauptprozess“: Das Preload-Skript gehört zur Seite des Hauptprozesses, und das Terminal braucht den Wert schon beim Anlegen, ohne zu warten. Neu: `window.minimap.host` (`shared/host.ts`), passt zu `platform.id` aus 2.3.
  - Aussehen: `terminalLookFor(host)` mit allen Farben, abgeleitet aus den Farben in `App.vue`. Hintergrund bleibt `#1e1e1e`. Schrift unter Windows `"Cascadia Mono", Consolas`, unter macOS weiter Menlo.
  - Tests: Unit-Tests für Umgebung, Aussehen und Build-Nummer. Das nachgebaute `attach` gibt eine Truecolor-Zeile aus. Der E2E-Fall „zeigt die Farben aus claude attach …“ liest die Zelle über einen Zugang, den nur der E2E-Build hat (`__MINIMAP_E2E__`), weil xterm.js mit WebGL Farben nur im Canvas zeichnet.
  - Geprüft auf Windows (Maschine 1): `npm run typecheck` grün; `npm test` 332 bestanden, `file-list.test.ts` scheitert an exFAT (siehe oben); `npm run test:e2e` 48 bestanden, 1 gescheitert: „speichert eine Diagnoseaufzeichnung …“ scheitert genauso ohne diese Änderungen (Gegenprobe mit `git stash`), ist also vorher schon rot. Sichtprüfung mit echtem `claude`: neue Schrift und Farben wie in Windows Terminal.
  - **Nicht geprüft:** E2E und Aussehen auf macOS. Die zweite Windows-Maschine mit Schwarz-Weiß. Darum bleiben die Kriterien zu Ursache, Abhilfe, E2E auf beiden Systemen und „sieht aus wie Windows Terminal“ offen.
- **Nachtrag auf Wunsch des Nutzers (3. Dezember 2026):** Hintergrund der Terminals wie `--base` der App (`#111419` statt `#1e1e1e`), auch in der Kachel. 12px Innenabstand im Rahmen; `--terminal-frame-inset` rechnet ihn mit (42px), damit Kachel und Vollbild dieselbe Spaltenzahl haben. Der E2E-Fall zum Teiler erlaubt darum 50px statt 20px Unterschied zwischen Hälfte und Terminal. Geprüft auf Windows: Typprüfung grün, `npm test` wie oben, E2E 48 bestanden, nur der schon vorher rote Diagnose-Fall scheitert. Sichtprüfung mit echtem `claude` in der gebauten App.
- **Eingrenzung, Maschine 2 (3. Dezember 2026, Windows 10.0.26300, `claude` 2.1.335, node-pty 1.1.0, Node 24.20.0, `theme` in `~/.claude.json` nicht gesetzt):** Schwarz-Weiß nachgestellt. Ursache: `NO_COLOR=1` in der Umgebung von `claude attach`.
  - Farbrelevante Variablen laut `bericht.json`: nur `NO_COLOR=1`. Sie steht weder in der Benutzer- noch in der Systemumgebung, sondern kommt aus der Shell von Claude Code (der Agent lief im Code-Tab der Desktop-App). Das Terminal-Panel der App und eine Explorer-Umgebung haben sie nicht.
  - `scripts/diagnose-terminal-colors.mjs` (Ordner `C:\Projects`): `wie-minimap-heute` 38 Farbfolgen, `mit-TERM` 0. Das Skript entfernt `NO_COLOR` und `CLAUDE*` nicht, sein Fall „wie aus dem Explorer“ ist aus einer Agent-Shell darum verfälscht.
  - Abgewandeltes Skript, `NO_COLOR`/`CLAUDE*` entfernt, Start der Session immer ohne `NO_COLOR`, nur die Umgebung von `attach` geändert, je zwei Läufe à 15 s: ohne `NO_COLOR` 207/285 (ohne `TERM`) und 272/286 (mit `TERM`) Farbfolgen; mit `NO_COLOR` 0/0 (ohne `TERM`), 0/38 (mit `TERM`), 0/0 (mit `CLAUDE*`-Variablen). Vorher, `NO_COLOR` nur beim Start von `claude --bg`: 142 Farbfolgen; nur bei `attach`: 0. Es zählt also allein die Umgebung von `attach`, `TERM` spielt keine Rolle.
  - Die Ausreißer (38 Farbfolgen trotz `NO_COLOR`) stehen nur im ersten Bild; danach meldet `attach` „Waiting for session to redraw“ und zeichnet alles ohne Farben neu. Sichtbar bleibt Schwarz-Weiß.
  - Windows Terminal (`wt.exe -w new claude attach <ID>`): aus der Shell mit `NO_COLOR=1` gestartet schwarz-weiß (das neue Fenster erbt die Umgebung des Aufrufers), nach `Remove-Item env:NO_COLOR` farbig.
  - Minimap (`npm run dev` dieses Branches, PTY-Ausgabe mitgeschrieben, Session im Vollbild, kurze Nachricht geschickt): aus dem Terminal-Panel ohne `NO_COLOR` farbig, 234 Truecolor-Folgen, keine Fehler in den DevTools. Aus der Agent-Shell mit `NO_COLOR=1` schwarz-weiß, 7 Truecolor-Folgen (nur erstes Bild), keine `ESC[3xm`. Geprüft auf dem Stand vor 821a5ac: Minimap gibt unter Windows `process.env` ungefiltert an `claude attach` weiter, `NO_COLOR` kommt also durch. Auch das neue `claudeEnvironment` (821a5ac) übernimmt `NO_COLOR` und setzt nur `TERM`/`COLORTERM` darüber.
  - Zuordnung zur Tabelle in 0.0: am nächsten Zeile 2 (Umgebung von `claude attach`), aber die dortige Abhilfe trifft nicht: `TERM` zu setzen ändert nichts. Passende Abhilfe: `NO_COLOR` (und vorsorglich `FORCE_COLOR=0`) aus der Umgebung der PTY nehmen, wenn die Umgebung für `claude` an einer Stelle entsteht (Schritt 5). Die Tabelle im Plan sollte diese Zeile bekommen.
  - Offen: Der Nutzer hat das Schwarz-Weiß nach eigener Angabe bei Start aus dem Explorer gesehen. Dort ist `NO_COLOR` auf dieser Maschine nicht gesetzt; ob die App damals doch aus einer Umgebung mit `NO_COLOR` kam (etwa von Claude Code gestartet), ist nicht geklärt. Ebenfalls offen: Auf Maschine 1 (`claude` 2.1.322) blieben die Farben mit `NO_COLOR=1`; ob das an der Version liegt, ist nicht getrennt geprüft.
  - Nebenbefund: `claude --bg` in `C:\Projects\Minimap` meldet „Workspace not trusted“, obwohl `c:/Projects/Minimap` (kleines `c`) als vertraut eingetragen ist; in `C:\Projects` ging es.
- **Abhilfe für Maschine 2 umgesetzt (3. Dezember 2026):** `claudeEnvironment` nimmt `NO_COLOR` und `FORCE_COLOR` heraus, ohne Rücksicht auf Groß- und Kleinschreibung, ebenso abweichend geschriebene `TERM`/`COLORTERM` (sonst stünde etwa `Term` neben `TERM`). Unit-Test dazu in `windows.test.ts`. Geprüft auf Maschine 2: Typprüfung grün, `npm test` 333 bestanden, nur `file-list.test.ts` scheitert an `EPERM: symlink` wie auf Maschine 1. Minimap (`npm run dev`) aus der Shell mit `NO_COLOR=1` gestartet: jetzt farbig, 136 Truecolor-Folgen in der mitgeschriebenen PTY-Ausgabe (vorher 7, nur erstes Bild); Sichtprüfung durch den Nutzer. Die Tabelle in 0.0 sollte noch eine Zeile für `NO_COLOR` bekommen.
- **Gegenprobe „normaler Weg“, Maschine 1 (3. Dezember 2026, Stand d262446, `claude` 2.1.322):** `npm run build:win`, dann `dist\win-unpacked\Minimap.exe` über den Explorer gestartet wie per Doppelklick. Ergebnis: alles in Ordnung, die Session ist farbig.
  - Paket: `app.asar` enthält `claudeEnvironment` mit dem Herausnehmen von `NO_COLOR`/`FORCE_COLOR`. `conpty.dll` und `OpenConsole.exe` liegen in `app.asar.unpacked`. Der Bau backt keine Variablen ein: Im gebauten Code steht `NO_COLOR` nur in der Liste zum Herausnehmen. Dass der Bau selbst aus einer Shell mit `NO_COLOR=1` lief, hat keine Wirkung.
  - Umgebung, aus den laufenden Prozessen gelesen: Hauptprozess von Minimap 49 Variablen, keine zu Farbe oder Terminal, keine `CLAUDE*`. `claude.exe attach` darunter: `TERM=xterm-256color`, `COLORTERM=truecolor`, sonst nichts dergleichen.
  - Der Explorer gibt seine eigene Umgebung nicht weiter, er baut sie für jedes gestartete Programm neu aus Benutzer- und Systemvariablen. Belegt: Der Explorer-Prozess, der die EXE startete, stammte selbst aus einer Shell mit `NO_COLOR=1` und 102 Variablen; die App bekam trotzdem die saubere. Dauerhaft gesetzt ist `NO_COLOR` auf dieser Maschine weder für den Benutzer noch für das System.
  - Schwarz-Weiß nach Doppelklick im Explorer lässt sich damit über die Umgebung nicht erklären. Was `NO_COLOR` trägt: jede Shell von Claude Code (hier `NO_COLOR=1` und rund 30 `CLAUDE*`-Variablen) und alles, was von dort startet, also `npm run dev`, ein direkter Aufruf der EXE, auch ein Start durch die Claude-App selbst (dann mit `CLAUDE_AGENT_SDK_VERSION` in der Umgebung, hier ohne `NO_COLOR`). Die App hat keine Sperre gegen eine zweite Instanz: Lief schon ein Fenster aus so einem Start, stehen danach zwei gleich aussehende Fenster nebeneinander, eines davon schwarz-weiß.
  - Das Paket, das vor dieser Probe in `dist` lag (21:20 Uhr), war älter als 821a5ac: ohne `TERM`, mit ungefilterter Umgebung. Wer nach `git pull` nicht neu baut, startet den alten Stand.
  - Nicht geprüft: derselbe Weg auf Maschine 2. Dort hilft, bei einem schwarz-weißen Fenster die Umgebung des Prozesses `claude.exe attach` auszulesen, statt die der Shell.
- Feinschliff 23 (4. Dezember 2026): Erstes Kriterium abgehakt. Die Ursache ist belegt: `NO_COLOR=1` in der Umgebung von `claude attach`, nachgestellt auf Maschine 2 mit roher PTY-Ausgabe und Windows Terminal (Eingrenzung oben). Offen und nur von einem Menschen zu prüfen: der Farbfall der E2E unter macOS (unter Windows grün, `quality/04`) und der Vergleich mit Windows Terminal auf Maschine 2. `platform/windows.ts` in den Kommentaren oben ist der Name von damals; heute `adapters/platform/win32.ts`.
- Gebündelt (6. Dezember 2026): Die Prüfung unter Windows ist Teil der [Windows-Abnahme in einer Sitzung](../../testarchitektur/issues/09-windows-abnahme-in-einer-sitzung.md) und wird hier abgehakt.
- Gebündelt (6. Dezember 2026): Die Prüfung unter macOS ist Teil der [macOS-Abnahme in einer Sitzung](../../testarchitektur/issues/10-macos-abnahme-in-einer-sitzung.md) und wird hier abgehakt.
