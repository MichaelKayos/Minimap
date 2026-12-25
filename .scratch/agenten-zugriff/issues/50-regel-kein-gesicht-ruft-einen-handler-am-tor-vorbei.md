# 50: Regel: Kein Gesicht ruft einen Handler am Tor vorbei

**What to build:** Eine Lint-Regel oder ein Grenztest stellt sicher, dass die Gesichter (Fenster-Route auf den Katalog, CLI, MCP, später HTTP) Handler von Operationen nur über das Tor erreichen.

**Type:** task

**Blocked by:** 43, 24

**Status:** ready-for-agent

Plan: [Zielarchitektur](../../architecture/specs/zielarchitektur.md) · Schritt 3 · Entscheidungen 84, 206

**Anforderungen:** A3

Stand nach Pull Request #351: Die Gesichter sind der Server am Endpunkt (`src/main/agent-api/mcp-server.ts`), die Tür (`src/main/agent-api/door.ts`) und hinter ihr das Programm der CLI (`src/main/app/minimap-cli.ts`) und der stdio-Server (`src/main/adapters/agent-api-stdio/`). Handler liegen an zwei Orten: die des Kerns in `src/main/agent-api/handlers.ts`, die der Kern-Erweiterungen in deren Haupt-Teil (`operations` in `defineMainPlugin`, etwa `src/main/ipc/plugins/interactions/operations.ts`), gesammelt in `src/main/agent-api/contributed-operations.ts`. Die Regel deckt beide Orte.

**Wartet auf:** Pull Request #351 in `main` (E109, E143)

## Abnahmekriterien

- [ ] Importiert ein Gesicht den Handler einer Operation direkt, scheitert die Prüfung und nennt Datei und Import.
  - Prüfung: standard · Regeltest unter `tests/lint/` mit einem guten und einem schlechten Fall · manual
- [ ] Die benannte Ausnahme aus A3 (`serve`, `autopilot`, `stop`, `token …`, Rückfrage; dazu `/pair`, `/health` und die Handyseite von Remote Control, E206) steht als Liste in der Regel; ein neuer Eintrag braucht eine Entscheidung im Plan.
  - Prüfung: review · Liste in der Regel, Verweis auf A3 · manual
- [ ] `docs/architecture.md` nennt die Regel in der Tabelle „welches Werkzeug prüft welche Regel“.
  - Prüfung: standard · Zeile in der Tabelle · manual

## Comments
