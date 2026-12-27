---
title: "Sessions"
description: "Sessions finden, starten, im Raster und im Vollbild bedienen, fortsetzen, übernehmen, umbenennen und beenden."
sessions: ["9ff3ff21-b488-4329-a84e-d303a528d8d9","72636722-ac44-4bb7-a074-2c69e949b0c9","c7947b76-2476-48d9-8f20-f6924a777ee6"]
---

# Sessions

Der Bereich sammelt die Tickets mehrerer früherer Features. Jedes Ticket nennt unter **Früher:** seine alte Nummer.

## Spezifikationen

- [Agent Providers](../agent-providers/spec.md) – Anbieterwahl, gemeinsame Session-Verwaltung und Codex im Terminal.
- [Minimap – Spezifikation v1](specs/session-app.md) (früher `session-app`): Minimap zeigt die lokalen Claude-Code-Sessions einer Umgebung, startet neue und stellt jede in einem eingebetteten Terminal samt Datei-Explorer dar.
- [Herkunft einer Session](specs/herkunft.md) (früher `herkunft`): Jede Session zeigt, aus welcher Oberfläche sie gestartet wurde: App, VS Code oder CLI, in Raster, Kopfzeile, Auswahl und Umschalter.
- [Einzeilige Kopfzeile und Fußzeile eines Feldes](specs/fusszeile.md): Angaben der Session wie die Statuszeile von Claude Code unter dem Terminal (Ticket 65).

Dazu:

- [session-app-map.md](specs/session-app-map.md) (früher `session-app/map.md`)

Tickets aus Features, deren Spezifikation in einem anderen Bereich liegt:

- `windows-terminal` ([Spezifikation](../terminal/specs/windows-terminal.md)): 28
- `feinschliff` ([Spezifikation](../quality/specs/feinschliff.md)): 29, 30, 31, 32, 33, 34, 35

## Hinweise aus der Produktrecherche (nicht entschieden)

Aus der Produktrecherche vom 2026-12-10 (lokal unter `docs/research/`, nicht versioniert). Vorschläge, keine Entscheidungen; die Research-IDs stehen in Klammern.

- **Versionen von Claude Code** (G19, R09): Kompatibilitätsmatrix, Prüfung der Fähigkeiten beim Start und ein verständlicher eingeschränkter Modus; eine unbekannte Version weder blind annehmen noch ablehnen. Grundlage: `sessions/52`, `sessions/57`, `sessions/58` und die Fixtures unter `fixtures/claude-cli/`.
- **Last** (R09): Start, Anhängen, Stopp und Neustart mit 1, 5 und 10 Sessions auf festgelegten Rechnern messen und die Grenzen veröffentlichen; Messungen in `terminal/17` bis `terminal/21`.
- **Zweiter Anbieter** (G20, G21, später): etwa Codex, erst nach der Nutzerprobe (`release/07`); Claude-first bleibt für das erste Release. Unterschiede der Fähigkeiten zeigen statt auf den kleinsten gemeinsamen Nenner zu gehen.
- **Remote, SSH, Cloud** (G30, später): nur mit Bedarf aus der Probe und einem Sicherheitskonzept.
