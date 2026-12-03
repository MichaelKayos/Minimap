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
