# Minimap ohne Fenster

Entschieden im Grilling vom 19. Dezember 2026 (Q91, Q92, Q95, Q102, Q103) für den Bereich [The Minimap CLI](../../.scratch/the-minimap-cli/spec.md), Plan [Autopilot über Rechner hinweg](../../.scratch/always-on-agents/specs/rechneruebergreifend.md). Ergänzt [ADR 0024](0024-ein-vertrag-ueber-jede-verbindung-kein-daemon.md) und [ADR 0025](0025-schliessen-legt-das-fenster-in-den-tray.md).

**Ausgangslage.** Der Wächter des Autopilots lebt im Hauptprozess, solange ein Fenster des Ordners offen ist, auch ein verborgenes (always-on-agents Q10, ADR 0025). Auf einem Rechner ohne Bildschirm oder mit wenig Speicher soll der Autopilot trotzdem laufen, gestartet aus einer Shell im Ordner. ADR 0024 hält den Kern im Hauptprozess von Electron, ohne Daemon.

**Entscheidung.**

- **Dieselbe App, ein Modus ohne Fenster.** `minimap autopilot <Ordner>` startet das installierte Minimap mit einem Einstieg, der den Hauptprozess ohne `BrowserWindow` aufbaut: Wächter, Board-Lesen, Worktrees, Verlauf, Statusabfrage. Unter Linux ohne Display (Headless-Plattform von Chromium). Kein zweiter Kern in Node.
- **Ein Wächter je Ordner, auch über Prozesse.** Eine Sperrdatei je Ordner im Benutzerdatenordner hält den Ordner für einen Prozess. Hat die App mit Fenster den Ordner mit eingeschaltetem Autopilot offen, lehnt der Befehl ab; umgekehrt zeigt die App mit Fenster den Autopilot dieses Ordners als „läuft ohne Fenster“ und schaltet ihn dort nicht ein.
- **Vordergrund, Zeilen statt Oberfläche.** Der Prozess läuft im Vordergrund und schreibt je Ereignis eine Zeile (`--json`: JSON-Zeilen). Strg+C beendet ihn wie „Ausschalten“: nichts Neues, laufende Sessions laufen weiter (`claude --bg`).
- **Keine Verbindung von außen in v1.** `minimap autopilot status` liest `autopilot-runs.json`; es gibt keinen Socket und keinen lokalen Client nach ADR 0024. Das bleibt einem Grilling von `the-minimap-cli` vorbehalten.
- **Einstellungen wie mit Fenster.** Dieselbe lokale Datei wie der Dialog „Autopilot“; Schalter überschreiben sie, `--save` schreibt sie.
- **Kein Dienst.** Minimap richtet keinen Start beim Hochfahren ein; eine Anleitung zeigt systemd, launchd und die Aufgabenplanung von Windows.

**Warum.** Ein Modus derselben App hält eine Logik und einen Test-Satz. Ein Hauptprozess ohne Renderer braucht wenig Speicher; teuer sind die Sessions, und die begrenzt die Gleichzeitigkeit.

**Verworfen.**

- **Eigener Kern als Node-Prozess:** verdoppelt Wächter und Ports.
- **Verborgenes Fenster:** braucht ein Display und einen Renderer.
- **Daemon mit Socket für Fenster und CLI:** widerspricht ADR 0024 und ist für den Autopilot nicht nötig.

**Folgen.**

- `src/main/app/` bekommt einen zweiten Einstieg; was heute an „ein Fenster des Ordners ist offen“ hängt (Reservierung Q54, `no-window`), bekommt für diesen Modus eine Verbindung ohne Fenster nach ADR 0024 (`kind: 'local'` oder eine eigene Art).
- Das Paket liefert einen Befehl `minimap` im Pfad bzw. eine Anleitung dafür je System.

**Nachtrag (25. Dezember 2026, agenten-zugriff/31).** [`0059-kern-ohne-fenster-mit-lokaler-tuer`](0059-kern-ohne-fenster-mit-lokaler-tuer.md) ergänzt diesen ADR. „Keine Verbindung von außen in v1“ gilt nur noch für `minimap autopilot`. Daneben startet `minimap serve` den Kern ohne Fenster mit lokaler Tür, einen je Profil. Dieselbe App, Vordergrund und „kein Dienst“ bleiben.
