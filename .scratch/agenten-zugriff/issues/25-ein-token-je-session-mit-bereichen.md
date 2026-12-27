---
stage: verify
---

# 25: Ein Token je Session mit Bereich statt Token je Lauf

**What to build:** Das Token je Session (`MINIMAP_AGENT_TOKEN`), das bei Claude nativ schon je Turn neu kommt und mit ihm endet (21), bekommt aus dem Gateway der Interaktionen den kanonischen Arbeitsordner als Bereich und `lasting`/`bind` für Starts aus `claude --bg`; es ersetzt das Token je Lauf (einmaliges Einlösen an der Pipe) ([ADR 0047](../../../docs/adr/0047-ein-server-minimap-fuer-agenten-api-und-interaktionen.md)).

**Type:** task

**Blocked by:** 21

**Status:** ready-for-agent

Baut auf #280 auf. Offene Frage 5 der ADR (Neustart des MCP-Prozesses mitten im Lauf) vor dem Bau klären.

## Abnahmekriterien

- [x] Ein Token kann enger sein als seine Session: Bereich mit Arbeitsordner (kanonisch verglichen wie heute im Gateway) und Lauf; ein Aufruf aus einem fremden Ordner ist abgewiesen, ohne das Token zu beenden; nie weiter als Agent, Session und Umgebung.
  - Prüfung: standard · Unit-Test der Bindung mit fremdem Ordner, Symlink und anderer Schreibung · manual
  - Beleg: test · `token-hold.test.ts`: fremder Ordner und fehlender Ordner `outside-scope` ohne Ende des Tokens, andere Schreibung, Verweis auf den Arbeitsordner und aus ihm hinaus mit echten Ordnern; Umgebung und Session bleiben die des Tokens: bestanden · 14d9a9c07
- [x] Ein Token mit Lauf endet mit dem Lauf (`end`); danach antwortet das Tor `access-revoked`, offene lange Aufrufe brechen über ihr Signal ab.
  - Prüfung: standard · Test: Lauf endet während eines wartenden Aufrufs · manual
  - Beleg: test · `token-hold.test.ts`: Lauf endet während eines wartenden Aufrufs, dieser bricht ab, er und jeder weitere ist `access-revoked`: bestanden · 14d9a9c07
- [x] Start aus `claude --bg`: Token ohne Session vergeben, `bind` nennt sie nach, bis dahin wartet jeder Aufruf; ein neues Token für dieselbe Datei ersetzt das alte (`superseded`).
  - Prüfung: standard · Test wie `session-tool.test.ts` gegen das neue Token · manual
  - Beleg: test · `token-hold.test.ts`: Aufruf wartet bis `bind`, nur die erste Session zählt, Abbruch und Ende beim Warten, neues Token für dieselbe Datei ersetzt das alte: bestanden. Noch kein Start benutzt `file`, das schließt 27 an · 14d9a9c07
- [x] Minimaps eigener Speicher der Tokens hält nur den Hash im Hauptprozess (wie Ticket 15). Ob die Datei für `--mcp-config` eines Terminal-Starts das Token im Klartext trägt, entscheidet 27 nach 23 (offene Frage 9 der ADR).
  - Prüfung: review · Fundstellen der Tokens · manual
  - Beleg: review · `callers-session-tokens.ts` hält je Token nur den sha256-Hash mit Bindung und Halt, der Klartext geht einmal an den Starter; keine andere Fundstelle speichert ihn · 14d9a9c07

## Comments

2026-12-24 (Umsetzung, Claude): Gebaut in 14d9a9c07. Lokal belegt; CI und E2E stehen noch aus.

- Offene Frage 5 der ADR (Neustart des MCP-Prozesses mitten im Lauf) nach ihrer Entscheidung: Das Token gilt für die ganze Dauer des Laufs und mehrmals; einmaliges Einlösen gibt es nicht mehr.
- Ein fremder oder fehlender Ordner ist `outside-scope`; ein ersetztes oder beendetes Token `access-revoked`. Ein eigener Grund `superseded` entfällt.
- Den Arbeitsordner als Bereich bekommen nur Läufe, die Minimap selbst führt: Claude nativ und Codex. Sessions im Terminal bleiben ohne Einschränkung (Pro-Modus).
- Folge für Claude nativ und Codex: Ein Aufruf der CLI nach `cd` aus dem Arbeitsordner hinaus oder mit `--folder` auf einen fremden Ordner ist jetzt abgewiesen.
- Dauerhafte Tokens (`file`) ersetzt nur ein neues für dieselbe Datei; ein Turn derselben Session beendet sie nicht, und umgekehrt.

2026-12-24 (Korrektur, Claude): Der Arbeitsordner als Grenze gilt nur noch für Operationen nur für eigene Läufe (`callers: 'own-runs'`, die Interaktionsseiten).

- Für alle übrigen Operationen eines Laufs ist die Grenze seine Umgebung samt ihren Worktrees, auch denen neben ihr; gefragt wird die Liste der Worktrees bei jedem Aufruf. Ein Agent, der in einem Worktree arbeitet oder ihn mit `--folder` nennt, behält so seinen Zugang. Eine fremde Umgebung bleibt `outside-scope`. Damit ist die oben genannte Folge für Claude nativ und Codex aufgehoben.
- Ein dauerhaftes Token (`file`, Session im Terminal) ist nur für die Interaktionsseiten auf seinen Arbeitsordner beschränkt, sonst gar nicht (Pro-Modus).
- `innermostEnvironment` und `environmentOfRun` sind jetzt eine Funktion (`src/main/agent-api/environment-of.ts`). Neu bekommen dadurch auch Sessions in einem Worktree neben der Umgebung und in zuletzt geöffneten Umgebungen ohne Fenster ein Token; sonst verlöre eine im Hintergrund geweckte Session ihren Server. Ein Worktree, der selbst als Umgebung offen ist, gehört zu sich.
- Beleg: `token-hold.test.ts` (Umgebung, Worktree daneben, fremde Umgebung, Pro-Modus), `environment-of.test.ts`, `mcp-endpoint-parts.test.ts`: bestanden.
