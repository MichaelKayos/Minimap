# Das Projekt-Kit: eine lesende, ausführbare Datei im Projekt

24. Dezember 2026 · Angenommen (E160), nach den Entscheidungen E68, E94 und E141 im Plan [Zielarchitektur](../../.scratch/architecture/specs/zielarchitektur.md). Erhebung: [Projekt-Kit](../../.scratch/architecture/research/einordnung/g-projekt-kit.md). Tickets: geteilte-domaene/10 und die folgenden.

**Ausgangslage.** Ein Projekt, das Minimap verwaltet, liegt als Dateien im Repository: Tickets, Board-Konfiguration, Akten der Pull Requests, Workflows, Agentenprofile. Wer es klont und Minimap nicht installiert hat, kann diese Dateien lesen, aber nicht abfragen. Minimap schreibt bisher keinen Code in ein Projekt: [ADR 0028](0028-eigene-eintraege-in-projektdateien-von-agenten.md) erlaubt nur eigene Einträge in Projektdateien von Agenten, [ADR 0035](0035-eigene-skill-ordner-fuer-workflows.md) eigene Skill-Ordner „ohne Rechte und ohne Code“.

**Entscheidung.**

- **Eine Datei.** Das Projekt-Kit ist `.minimap/kit.mjs`: ein Skript für Node ohne Abhängigkeiten, gebündelt aus den reinen Lesefunktionen in `src/shared`.
- **Nur lesen.** Es beantwortet zwölf Befehle (Stand, Board, Tickets, Blocker, Pull Requests, Workflows, Agenten, Spur, Umgebung), als Text und mit `--json`. Es schreibt nichts, startet nichts und öffnet keine Verbindung. Was Zustand außerhalb des Ordners braucht, nennt es als Wort: „Minimap nötig“, im Text in `hilfe` und `stand`, in `--json` bei jedem Befehl (E254).
- **Deutsch.** Das Kit antwortet auf Deutsch, passend zu den Namen seiner Befehle; die Schlüssel in `--json` bleiben englisch (E246).
- **Lesbar, mit Kopf.** Die Datei ist nicht minifiziert. Ihr Kopf trägt Fassung, Prüfsumme und die Lizenzen der gebündelten Pakete. Sie enthält keinen Pfad des Baurechners.
- **Nur auf Klick, mit Diff.** Minimap schreibt und aktualisiert die Datei nur, wenn der Mensch es im Fenster auslöst, nach einem Diff. Es kennt vier Zustände, je als Wort: nicht eingerichtet, aktuell, veraltet, abweichend. Eine abweichende Datei überschreibt es nie still; „Entfernen“ löscht nur eine Datei mit dem Marker des Kits.
- **Minimap führt das Kit nie aus.** Auch nicht das eigene. In einem fremden Klon ist die Datei fremder Code, und die [Dokumentation](../projekt-kit.md) sagt das.
- **Was unberührt bleibt.** Kein Eintrag in `package.json`, `.mcp.json`, `AGENTS.md` oder unter `.claude/`. Kein MCP-Server ohne die App.

**Warum.** Ein Projekt soll ohne Minimap nutzbar bleiben (A13): Ein Kollege oder ein Agent ohne die App sieht Board, Blocker und Spur mit einem Befehl. Eine einzelne lesbare Datei lässt sich prüfen, vergleichen und löschen. Weil sie aus denselben Funktionen gebündelt ist wie die App, liest sie die Formate gleich.

**Verworfen.**

- **Ein Paket auf npm:** braucht Netz und eine Installation, und die Fassung im Projekt wäre nicht die, mit der das Projekt geschrieben wurde.
- **Minifiziert ausliefern:** Der Diff wäre eine Zeile; niemand könnte prüfen, was er ausführt.
- **Schreibende Befehle:** Zwei Schreiber ohne Kern verlieren Änderungen; Schreiben bleibt Minimap vorbehalten (E68).
- **Ein `npm run`-Alias in `package.json`:** ein Eingriff in fremde Konfiguration.

**Folgen.**

- Das ist die erste ausführbare Datei, die Minimap in ein Projekt schreibt: eine benannte Ausnahme zu „kein Code“ aus [ADR 0035](0035-eigene-skill-ordner-fuer-workflows.md). Die Regeln aus [ADR 0028](0028-eigene-eintraege-in-projektdateien-von-agenten.md) (nur der eigene Eintrag, nur auf Klick mit Diff, nie still überschreiben, wieder entfernbar, ohne Pfad und ohne Geheimnis) gelten für die Datei.
- Die Parser für Akten, Agentenprofile und Workflow-Listen ziehen nach `src/shared`; Board und Überblick bekommen einen Ordnergang.
- Die Vorlage liegt eingecheckt im Repository von Minimap, ein Test vergleicht sie mit dem Bündel, und sie muss in die gepackte App.
- `docs/architecture.md` führt das Kit als Werkzeug ohne die App.
