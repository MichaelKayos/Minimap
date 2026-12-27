---
stage: verify
---

# 12: Umgebung gestarteter Sessions: zwei Lecks

**What to build:** Zwei Lecks in der Umgebung, die Minimap gestarteten Sessions mitgibt, schließen: `MINIMAP_MCP_TOKEN` fehlt als Geheimnis im Katalog, und `claudeEnvironment` lässt Kennungen fremder Claude-Sessions durch.

**Type:** task

**Status:** ready-for-agent

[laufgrenzen/02](../../laufgrenzen/issues/02-umgebung-und-isolation.md) · [Ergebnis der Recherche](../../laufgrenzen/research/umgebung/ergebnis.md) (Abschnitt 2, Stand `main` @ b81bb1bce) · `src/shared/env-catalog.ts` (architecture/119)

## Befund

1. **`MINIMAP_MCP_TOKEN` fehlt als Geheimnis.** `ENV_HANDOFFS` (`src/shared/env-catalog.ts:62-83`) führt die Variablen, die Minimap Kindprozessen setzt, mit `secret`: `MINIMAP_INBOX_CLIENT`, `MINIMAP_INBOX_TURN`, `MINIMAP_STUDIO_TOKEN`. `MINIMAP_MCP_TOKEN` und `MINIMAP_MCP_PORT` fehlen, obwohl jede Session sie bekommt (`src/main/mcp-endpoint/environment.ts:18-36`, `src/main/app/compose.ts:114`). `claudeEnvironment` und `shellEnvironment` entfernen keine `MINIMAP_*`-Namen, ein im Terminal einer Session gestartetes Werkzeug erbt den Token. Das ist gewollt: Jede PTY und jeder Agent bekommt Token und Port, damit der Projekteintrag `${MINIMAP_MCP_TOKEN}` lesen kann (Q9, `compose.ts:113`). Das Leck ist darum nur der fehlende Katalogeintrag `secret`, nicht die Weitergabe (Triage vom 2026-12-20).
2. **`claudeEnvironment` lässt Kennungen durch.** Es entfernt nur `CLAUDECODE` und `CLAUDE_CODE_ENTRYPOINT` (`FOREIGN_TERMINAL` in `src/main/adapters/platform/win32-launch.ts:175–188`, `claudeEnvironment` ab `:146`). Unter macOS und Linux filtert der Weg zu `claude` gar nichts, nicht einmal diese zwei (Stand 2026-12-20, siehe Kriterium 2). `CLAUDE_CODE_SESSION_ID`, `CLAUDE_CODE_MESSAGING_SOCKET` und `CLAUDE_CODE_MESSAGING_TOKEN` gehen weiter, wenn Minimap aus einer Claude-Code-Session gestartet wurde; Terminal-Sessions, `claude --bg` und der Autopilot erben Kennung, Socket und Token der Nachrichtenverbindung. Die nativen Filter (`printEnvironment`, `planEnvironment`) lassen sie schon weg. Ob Claude Code die Variablen im Kind auswertet, ist nicht geprüft.

## Abnahmekriterien

- [x] `MINIMAP_MCP_TOKEN` steht in `ENV_HANDOFFS` als Geheimnis (`secret: true`), und alles, was den Katalog für Maskierung oder Filter nutzt, behandelt ihn so. `MINIMAP_MCP_PORT` ist kein Geheimnis und steht dort mit `secret: false`. Die Weitergabe an jede PTY und jeden Agenten (Q9) bleibt.
  - Prüfung: standard · Unit-Test des Katalogs und des Filters · manual
  - Beleg: test · `env-catalog.test.ts`; CI grün, Lauf 51337730037 · 126997e51
- [x] `CLAUDE_CODE_SESSION_ID`, `CLAUDE_CODE_MESSAGING_SOCKET` und `CLAUDE_CODE_MESSAGING_TOKEN` (dazu `CLAUDECODE` und `CLAUDE_CODE_ENTRYPOINT`) fehlen in jeder Umgebung, mit der Minimap `claude` startet, auf jeder Plattform. Unter Windows ist das `claudeEnvironment` (`src/main/adapters/platform/win32-launch.ts:146`, Liste `FOREIGN_TERMINAL` `:175–188`, genutzt in `win32.ts:66`, `:182`, `:313`). Unter macOS und Linux, wo heute nichts gefiltert wird: `terminalEnvironment` (`src/main/adapters/platform/unix.ts:86–95`) für `claudeTerminal` (`:183` mit der Umgebung der Login-Shell, `:192` mit `process.env`), `runClaude` (`:152–158`, direkt mit `found.env` aus der Login-Shell `:155`, sonst über die Login-Shell) und `runInLoginShell` (`:306`, `{ ...process.env, ...options.env }`). Anmeldung beim Anbieter und Minimaps eigener MCP-Endpunkt (`withEnvironment`, `withAgentEnvironment` in `src/main/mcp-endpoint/environment.ts:18–37`, Zusätze nach dem Filter) funktionieren weiter.
  - Prüfung: review · Unit-Test je Plattform-Zweig (Windows, macOS/Linux direkt und über die Login-Shell), Gegenprobe an Terminal und `claude --bg` · manual
  - Beleg: manual · Gegenprobe in der Live-App unter Linux an Terminal und `claude --bg`, 2026-12-23 · c05a19059; Windows und macOS: Unit-Tests je Plattform
- [x] Ein Test belegt für beide Lecks, dass sie vorher bestanden und nachher geschlossen sind.
  - Prüfung: standard · Unit-Test zuerst rot, dann grün · manual
  - Beleg: test · `foreign-session.test.ts` und `env-catalog.test.ts`, vorher rot; CI grün, Lauf 51337730037 · 126997e51

## Comments

- 2026-12-20, Triage: `ready-for-agent`. Entschieden: `MINIMAP_MCP_PORT` ist kein Geheimnis (Kriterium 1). `MINIMAP_MCP_TOKEN` erreicht jede PTY mit Absicht (Q9, `compose.ts:113`); Leck 1 ist nur der Katalogeintrag `secret`. Kriterium 2 ist erweitert: Neben `claudeEnvironment` unter Windows auch die Wege unter macOS und Linux, die heute nichts filtern (`unix.ts` `terminalEnvironment`, `runClaude`, `runInLoginShell`). Pfade und Zeilen am 2026-12-20 im Code von PR #115 geprüft; die Dateien liegen unter `src/main/adapters/platform/`. Hinweis, nicht entschieden: `shellEnvironment` (`src/main/adapters/platform/shell-launch.ts:159`) nutzt dieselbe Liste `FOREIGN_TERMINAL`; stehen die drei Namen dort, fehlen sie auch in Shells, aus denen jemand `claude` von Hand startet.
- 2026-12-20 · Bezug: agenten-zugriff (#280)/15 und /16: `MINIMAP_AGENT_TOKEN` und `MINIMAP_CLIENT_TOKEN` stehen als `secret: true` in `ENV_HANDOFFS` (`src/shared/env-catalog.ts`), `MINIMAP_AGENT_DOOR` als `secret: false`. Kriterium 1 nennt sie mit; wer zuletzt zusammenführt, gleicht `ENV_HANDOFFS` ab. `claude --bg` bekommt dort noch kein Agenten-Token.
- 2026-12-23: Gebaut in Welle 1, Prüfung am Ende. Commits 5a7b1e77d, 58614a572. Tests vorher rot (12), danach grün. Die Liste `FOREIGN_SESSION` gilt auf allen Systemen, auch für einfache Shells. Offen: Gegenprobe an der laufenden App (Terminal und `claude --bg`). Rest: Ist `claude` ein Alias oder eine Funktion und setzt die eigene Startdatei der Shell einen der Namen, erreicht er `claude` noch. Weitere Kennungen aus der Recherche (`CLAUDE_CODE_CHILD_SESSION`, `CLAUDE_JOB_DIR`, `CLAUDE_PID`) nennt das Ticket nicht, sie gehen weiter durch.
- 2026-12-23, nach dem Review: Auch Vorbereitungsbefehle und `agy` bekommen die Kennungen nicht mehr (993fc4179).
- 2026-12-23, Abgleich mit ADR 0045: Die Liste liegt im Aufrufmodul (`src/shared/cli-calls/foreign-session.ts`), `launchEnvironment` lässt die Namen auf jedem Weg weg. Geschlossen sind damit auch Terminal und Proben von `agy` und die Kontingente von `agy` und Codex. Die Mess-Skripte laden `win32-launch.ts` wieder direkt. Tests vorher rot (15), danach grün. Offen: Die Vorschau der Aufrufe sagt weiter „Ganze Umgebung“. Commits 3e23c7f28, f8230ecfc.
- 2026-12-23, letzte Befunde des Reviews: Eine Funktion `withoutForeignSession` in `src/shared/cli-calls/foreign-session.ts` für alle Wege, auf jedem System ohne Groß und Klein. Commit 2384f099b.
- 2026-12-23, Prüfstand: CI grün, Lauf 51337730037 auf 126997e51. Offen ist nur die Gegenprobe an Terminal und `claude --bg` in der laufenden App (Kriterium 2): In der Live-App ließ sich über die Fernsteuerung kein Terminal öffnen. Die Unit-Tests je Plattform sind grün.
- 2026-12-23, Gegenprobe in der Live-App (Linux), gestartet aus einer Claude-Session mit allen fünf Kennungen: In der Umgebung des Terminals, von `claude --bg`, des dabei gestarteten Daemons und der Session selbst fehlen alle fünf, `MINIMAP_MCP_TOKEN` ist da. Unter Windows und macOS nicht von Hand geprüft, dort belegen es die Unit-Tests. In die Prüfspalte.
- 2026-12-24, Abgleich mit `main` (40fb0ec4e): Der neue Startweg mit dem selbst gewählten Claude-Programm (`unix.ts`) hätte die Kennungen durchgelassen, wenn die Login-Shell nicht lesbar ist; er filtert jetzt auch, mit Test in `foreign-session.test.ts`. Gegenprobe in der Live-App (Linux) wiederholt, gestartet mit allen fünf Kennungen: In `claude --bg`, dem Daemon, der Session und ihrem Terminal fehlen alle fünf, `MINIMAP_MCP_TOKEN` ist da. Eine einfache Shell wurde diesmal nicht geöffnet.
