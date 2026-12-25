# 76: `sessions.start` startet eine direkte Terminal-Session aus dem Fenster; ohne Fenster `no-window`

**What to build:** Der fachliche Teil von `shell.startAgent` (Richtlinie des Ordners, Reservierung des Schreibers, Start mit dem ersten Prompt) wird der Weg von `sessions.start` für Anbieter mit direktem Start; die PTY hängt weiter an der Seite des Fensters.

**Type:** task

**Blocked by:** 73

**Status:** ready-for-agent

Plan: [Zielarchitektur](../../architecture/specs/zielarchitektur.md) · Schritt 5 · Entscheidungen 92, 100, 117

**Anforderungen:** A2, A4, A11, A24

Rest der Gruppe SS1 der [Einordnung der Sessions](../../architecture/research/einordnung/b-sessions.md) und Empfehlung R3 der [Einordnung von Terminal und Shell](../../architecture/research/einordnung/b-terminal-shell.md): Von `shell.startAgent` wandert der fachliche Teil in `sessions.start`, der Eintrag selbst bleibt beim Fenster. Eine Terminal-Session eines Anbieters mit Hintergrunddienst (Claude Code, `strategy: 'background'`) hält der Dienst des Anbieters, nicht eine PTY des Fensters: Der Start ohne Aufsicht (`src/main/autopilot/start-ticket.ts`) bindet heute nur die Startsperre (`terminals.beginStart`) an eine Verbindung, im Lauf ohne Fenster an die lokale. Für sie gilt `no-window` hier nicht. Bei direktem Start ist die PTY der Agent selbst und hängt an der Seite: Codex startet als Shell mit `agent` (`parts.terminals.openShell(page, …)`), Gemini über einen `directCommand`, den der Kern für das rufende Fenster aufhebt, bis es anhängt. Nur für diesen Start gilt `no-window`. Der Zweig `handoff` von `startDirect` (Übergabe an einen direkten Anbieter) wandert mit; ihn ruft 86.

**Baut auf:** Pull Request #358 (Remote Control), seit dem 24. Dezember in `main`; #358 ändert `src/main/sessions/` und die Wege des Starts.

## Abnahmekriterien

- [ ] Für einen Anbieter mit direktem Start (`terminal.strategy: 'direct'`) geht `sessions.start` (73) den Weg, den heute `startDirect` in `src/main/ipc/routes/start-direct.ts` geht: Richtlinie des Ordners prüfen, Schreiber reservieren, mit dem ersten Prompt starten. Die Prüfungen stehen danach an einer Stelle, nicht in der Route.
  - Prüfung: standard · Test mit dem Fake-Anbieter: Eintrag im Register, Reservierung gehalten; die bestehenden Tests von `startDirect` laufen gegen den Handler · manual
- [ ] Die Route `shell.startAgent` ruft diese Operation durch das Tor und hängt die PTY danach als Shell-Tab des Fensters an; der Vertragseintrag bleibt `window` (E117). Der Start über `newSession.start`, der einen `directCommand` liefert, geht denselben Weg. Für den Nutzer ändert sich nichts.
  - Prüfung: standard · Bestehende Tests von `shell.startAgent` laufen; die betroffenen E2E-Journeys · manual
- [ ] Kommt der Aufruf nicht von einem Fenster, antwortet `sessions.start` für einen solchen Anbieter mit `no-window` (E117): Nichts startet, keine Reservierung und kein Eintrag bleibt. 79 hebt das auf.
  - Prüfung: critical · Test im Zusammenbau ohne Fenster; Test mit `external` neben einem offenen Fenster · manual
- [ ] Die Gründe sind eine geschlossene Menge: die heutigen (`no-environment`, `unavailable`, `permission-required`, `no-folder`) und `no-window`. Spricht die Richtlinie des Ordners oder das Konto gegen den Start, startet nichts.
  - Prüfung: standard · Test je Grund · manual
- [ ] Scheitert der Start nach der Reservierung, gibt der Weg sie frei; nie halten zwei Starts denselben Ordner als Schreiber.
  - Prüfung: critical · Test mit zwei gleichzeitigen Starts in denselben Ordner; Test mit Abbruch nach der Reservierung · manual

## Comments
