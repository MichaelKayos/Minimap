---
title: "Agenten-Anbindung"
description: "Wie Minimap Claude Code, Codex und Gemini anbindet: Sessions, Terminals, Anbieterregister, Autopilot, Agent Inbox und Studio-Werkzeuge."
epic: "software-design"
---

# Agenten-Anbindung

## Zweck

Dieser Baustein verbindet Minimap mit den Agentenanbietern. Er startet, findet, hängt an, setzt fort und beendet Sessions, führt die PTY jedes Terminals durch einen Lebenszyklus und hält die Regel „nie zwei Prozesse in eine Session“. Darauf bauen der Autopilot, die Agent Inbox, die unabhängige Review und die Werkzeuge des Studios auf.

## Umfang

- Hauptprozess: `src/main/sessions/`, `src/main/terminal/`, `src/main/claude-check/`, `src/main/providers/`, `src/main/autopilot/`, `src/main/independent-review/`, `src/main/agent-inbox/`, `src/main/studio/`, `src/main/host/`
- Geteilt: `src/shared/claude/`, `src/shared/claude-data/`, `src/shared/sessions/`, `src/shared/terminal/`
- Notizen im Code: `src/main/sessions/CLAUDE.md`, `src/main/terminal/CLAUDE.md`

## Abgrenzung

- **Prozesse und Zusammenbau** (`prozesse-und-zusammenbau`): verdrahtet diesen Baustein in `src/main/app/` (`compose.ts`, `provider-registry.ts`, `inbox-*.ts`, `autopilot-parts.ts`, `session-parts.ts`). Die Karte nennt diese Dateien als Naht, beschreibt sie aber nicht.
- **Vertrag und IPC** (`vertrag-und-ipc`): Routen unter `src/main/ipc/routes/` (`sessions.ts`, `terminal.ts`, `new-session.ts`, `inbox*.ts`, `studio*.ts` …) und der Vertrag in `src/shared/contract/`.
- **Kern, Ports und Adapter** (`kern-und-ports`): die Ports (`pty.ts`, `claude-cli.ts`, `claude-data.ts`, `agent-provider.ts`, `provider-instance.ts`, `native-agent-provider.ts`) und ihre Adapter (`node-pty`, `claude-cli`, `claude-data`, `claude-native`, `claude-provider`, `codex`, `gemini-provider`). Dieser Baustein nutzt sie.
- **Geteilte Domänenlogik** (`geteilte-domaene`): `src/shared/autopilot/`, `src/shared/agent-inbox/`, `src/shared/studio/`. Hier liegen nur `claude`, `claude-data`, `sessions` und `terminal` aus `src/shared/`.
- **Oberflächen-Architektur** (`oberflaechen-architektur`): Kacheln, `TerminalView`, Stores der Sessions und Terminals.
- **Daten und Persistenz** (`daten-und-persistenz`): Formate der gespeicherten Dateien (`autopilot.json`, Inbox-Journal, native Session-Speicher).

## Karte

[Baustein-Karte](specs/karte.md): Verantwortung, Aufbau, Schnittstellen, Abläufe, Regeln, Kennzahlen, Schulden und bestehende Tickets.

## Verwandte Entscheidungen und Rezepte

- ADR: [0007](../../docs/adr/0007-claude-einmal-ueber-die-login-shell-aufloesen.md), [0008](../../docs/adr/0008-ein-pty-helfer-fuer-alle-terminals-unter-windows.md), [0018](../../docs/adr/0018-der-prozessbaum-eines-terminals-endet-ganz.md), [0019](../../docs/adr/0019-ein-vertrag-fuer-agent-provider.md), [0020 Anbieter](../../docs/adr/0020-agent-provider.md), [0020 Inbox-Koordinator](../../docs/adr/0020-ein-koordinator-je-agent-inbox.md), [0026](../../docs/adr/0026-ein-terminal-modell.md)
- Rezepte: [Agentenanbieter ergänzen](../../docs/howto/agent-provider.md), [Neue Art von Terminal](../../docs/howto/neue-art-von-terminal.md), [Fixtures für eine neue Claude-Version](../../docs/howto/fixtures-neue-claude-version.md), [Session-Migration](../../docs/howto/session-migration.md)
- Pläne: [Anbieter-Architektur](../agent-providers/specs/architektur.md), [Inbox V2](../agent-inbox/specs/agent-inbox-v2.md), [Native Sessions](../native-agent-sessions/specs/agenten-sessions-plan.md)

## Wie man hier eine Verbesserungs-Session startet

Zuerst die [Karte](specs/karte.md) und die beiden `CLAUDE.md` unter `src/main/sessions/` und `src/main/terminal/` lesen. Dann ein Ticket unter `issues/` wählen; die Tickets ab `02` sind je eine Session groß. Eine Änderung an `nextAccess` oder `next` beginnt mit einem Fall in `fixtures/session-access/cases.json` bzw. `fixtures/terminal-lifecycle/cases.json`. Vor der Prüfspalte gelten `npm run check` und `npm run quality:change`; bei Änderungen am Start oder Anhängen zusätzlich `npm run test:e2e:kern`.
