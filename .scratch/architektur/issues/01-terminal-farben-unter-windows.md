# 01: Farben und Aussehen der Terminals unter Windows (Arbeitspaket 0.0)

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

**Status:** ready-for-agent

- [ ] Die Ursache ist auf Windows mit echtem `claude` eingegrenzt und unter „Comments“ festgehalten (rohe PTY-Ausgabe, Vergleich mit Windows Terminal)
- [ ] Die zur Ursache passende Abhilfe aus der Tabelle im Plan ist umgesetzt
- [ ] xterm.js bekommt unter Windows `windowsPty` mit `backend: 'conpty'` und der Build-Nummer aus dem Hauptprozess
- [ ] `terminal-look.ts` legt Vordergrund, Schreibmarke, Auswahl und die 16 Grundfarben fest, passend zu den Farben der App; die Schrift ist je Plattform gewählt
- [ ] Die Umgebung für `claude` entsteht an einer Stelle, für die PTY wie für Aufrufe über Pipes
- [ ] Unit-Test: Die Umgebung unter Windows enthält `TERM`
- [ ] Das nachgebaute `attach` gibt eine farbige Zeile aus; ein E2E-Fall prüft auf macOS und Windows, dass die Zelle in xterm.js die Farbe trägt, und ist grün
- [ ] Eine Session sieht in Minimap unter Windows so aus wie in Windows Terminal

## Comments

- Die Zeilenangaben im Review gelten für Commit `0b6253e`. Auf dem Branch `codex/windows-diagnostics` startet die PTY unter Windows inzwischen in einem eigenen Prozess (`windows-pty.ts`).
- Die Schritte 3 bis 5 fließen später in 2.2, 2.3 und 6.2 ein und werden dort nicht noch einmal gebaut.
- **Eingrenzung, Maschine 1 (3. Dezember 2026, Windows 10.0.26300, `claude` 2.1.322, node-pty 1.1.0):** Fehler nicht nachstellbar.
  - Rohe PTY-Ausgabe von `claude attach` (node-pty, Name `xterm-256color`, Umgebung ohne `TERM` wie aus dem Explorer, nur `COLORTERM=truecolor`): über 100 Truecolor-Folgen (`ESC[38;2;215;119;87m` usw.). Gleich mit `TERM`, gleich bei Start der Session über Pipes ohne `TERM`/`COLORTERM`, gleich bei kaltem Start ohne laufenden Hintergrund-Dienst, gleich mit `TERM=dumb`, `NO_COLOR=1` oder `FORCE_COLOR=0`.
  - In Minimap (Dev-Build und gepackte App `build:win` dieses Branches) mit mitgeschriebener PTY-Ausgabe: Farbfolgen kommen an, xterm.js zeigt Kopfzeile und Antworten farbig. Windows Terminal mit `claude attach` zeigt dieselbe Session gleich.
  - Der Nutzer hat Schwarz-Weiß auf einer **anderen** Windows-11-Maschine gesehen. Dort zu prüfen: [d0-diagnose-prompt.md](../d0-diagnose-prompt.md) mit `scripts/diagnose-terminal-colors.mjs`.
  - Nebenbefunde: Text, den Windows über die Zwischenablage mit Strg+V einfügt, kommt im Terminal nicht an (passt zu D2). Laufwerk D: dieser Maschine ist exFAT: Verknüpfungen gehen nicht, darum scheitert `file-list.test.ts` hier mit `EPERM: symlink`.
