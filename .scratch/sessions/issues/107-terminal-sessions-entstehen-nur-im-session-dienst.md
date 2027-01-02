# 107: Terminal-Sessions entstehen nur im Session-Dienst

**What to build:** Der Start einer Terminal-Session (Hintergrunddienst von Claude oder direkte PTY) läuft für Dialog, Übergabe, Autopilot, Workflow und Katalog über denselben Weg im Session-Dienst.

**Type:** task

**Blocked by:** 106

**Status:** ready-for-agent

Plan: [Zielarchitektur](../../architecture/specs/zielarchitektur.md) · Schritt 5, [Paket 20](../../architecture/pakete/20-session-kern-zielbild.md) Schritt 2 · Entscheidungen 72, 374, 381

**Anforderungen:** A8, A9, A24

`startNewSession` (`src/main/sessions/new-session.ts`) rufen fünf Stellen mit eigenen Abhängigkeiten: `ipc/routes/new-session.ts`, `ipc/routes/handoff-terminal.ts`, `autopilot/start-ticket.ts`, `app/workflow-interactive.ts` und `app/catalog-session-commands.ts`. Die direkte PTY hat seit 79 ihren Start im Kern. Der Eintrag im Register entsteht erst, wenn die Kennung bekannt ist (`background` nach dem Start).

`startNewSession` und `launchDirect` werden Helfer des Dienstes. Das Start-Terminal mit seinen Rückfragen und der Fortschritt bleiben beim Fenster (85). Ablauf und Belege stehen im Entwurf [Session-Dienst](../../architecture/specs/session-dienst.md). Umgestellt wird wie in 106: je Aufrufer ein Commit, der alte Weg geht im selben.

## Abnahmekriterien

- [ ] Der Dienst hat einen Weg „Terminal anlegen“ für beide Arten des Starts; alle fünf Stellen und `shell.startAgent` rufen ihn. Ihre Einträge fallen aus der Liste in 103.
  - Prüfung: critical · Regeltest aus 103; Test je Aufrufer · manual
- [ ] Der Eintrag steht im Register, bevor der Prozess startet, und trägt dieselbe Kennung danach. Findet Minimap die Kennung des Anbieters nicht, steht die Session als „unklar“ da und verschwindet nicht.
  - Prüfung: critical · Test: Start ohne gefundene Kennung; Absturz zwischen Start und Kennung, danach ein Eintrag, kein zweiter Start · manual
- [ ] Prozessnummer und Startzeit stehen im Register, sobald der Prozess da ist, an derselben Stelle wie in 106. Startet der Hintergrunddienst des Anbieters den Prozess, kommen sie aus dessen Liste; fehlen sie, gilt das Ende als nicht belegbar.
  - Prüfung: critical · Test je Art des Starts; Test mit neu vergebener Prozessnummer · manual
- [ ] Taucht die Session danach in der Liste des Anbieters auf, ordnet der Dienst sie dem Eintrag zu und legt keinen zweiten an.
  - Prüfung: critical · Test mit Liste vor und nach der Zuordnung, auch mit zwei Starts im selben Ordner · manual
- [ ] Befehlszeile, Umgebungsvariablen und Art des Prozessbaums sind dieselben wie vorher; Minimap tippt nichts und begrenzt nichts (A8).
  - Prüfung: critical · Vergleich der Aufrufe vor und nach dem Umbau je Aufrufer · manual
- [ ] `beginStart` hält Anhängen in Umgebung und Worktree weiter auf; ein beendeter Start hält nicht für immer.
  - Prüfung: critical · Fälle in `fixtures/session-access/cases.json` laufen unverändert · manual
- [ ] Dialog und Übergabe können, was der alte Weg konnte: Rückfragen im Start-Terminal, Fortschritt, Anlegen eines Worktrees (`provision`), vorbereiteter Befehl einer direkten PTY (`directCommand`).
  - Prüfung: critical · Test je Punkt, alter und neuer Weg verglichen · manual
- [ ] Der Katalog kann, was der alte Weg konnte: `source`, Worktree, Pull Request, Wiedererkennen eines Aufrufs.
  - Prüfung: critical · Test je Punkt über CLI und MCP · manual
- [ ] Autopilot und Workflows können, was der alte Weg konnte: Limits, Zeitgrenze, belegter Ordner und ausgeschaltetes Konto, mit denselben Gründen.
  - Prüfung: critical · Bestehende Tests unter `tests/unit/main/autopilot/` und der Workflows; Test je Grund · manual

## Comments

- 2027-01-02 · In Fork #30 gebaut (`94bdcda451`). Über #32 in #30. `registered-terminal.ts` bindet Rückmeldungen an die Terminalkennung. `terminal-observer.test.ts` (3) und `cloud-terminal.test.ts` (24) bestanden, einschließlich frühem Prozessende, später Prozessnummer und abgewiesener Reservierung. Offen bleibt der Vergleich von Befehlszeile, Umgebung und Prozessbaum für direkte und im Hintergrund gestartete Terminals auf allen unterstützten Systemen. Der Nachweis der grünen PR-CI für diesen Stand steht aus.
