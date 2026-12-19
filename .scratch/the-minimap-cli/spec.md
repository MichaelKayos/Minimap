---
title: "The Minimap CLI"
description: "Die gesamte App muss über eine CLI bedienbar sein, die App selber muss dazu nicht laufen. Ziel muss sein, dass Agents nahtlos mit der App interagieren können."
---

# The Minimap CLI

## Hinweise aus der Produktrecherche (nicht entschieden)

Aus der Produktrecherche vom 2026-12-10 (lokal unter `docs/research/`, nicht versioniert), Research-ID G18. Noch kein Grilling; die Punkte sind Vorschläge.

- **Erst lesen, dann gezielt schreiben:** zuerst `list` und `show` für Features, Tickets, Sessions und Worktrees, dann einzelne Operationen an Ticket und Session (Status setzen, Session starten).
- **Für Agenten gebaut:** Ausgabe als JSON, stabile Exitcodes, eine Version des Formats.
- **Keine zweite Logik:** Die CLI nutzt dieselben Module wie die App (`src/shared`, Ports), keine eigene Geschäftslogik daneben.
- **Autorisierung:** Schreibende Befehle brauchen eine klare Regel, wer sie aufrufen darf; Repo-Inhalte und Agentenausgaben gelten als nicht vertrauenswürdig (Recherche 5.2).
- **Verwandt:** Der Autopilot (`always-on-agents`) und ein Betrieb ohne Fenster (`always-on-agents/09`) würden davon profitieren.

## Entschieden: Autopilot ohne Fenster (Grilling 2026-12-19)

Ein erster, enger Schnitt dieses Bereichs; alles andere bleibt ungegrillt. `minimap autopilot <Ordner>` startet denselben Hauptprozess ohne Fenster mit Sperre je Ordner, läuft im Vordergrund, nimmt Einstellungen als Schalter, prüft beim Start Git, Claude, Vertrauen und Upstream; `minimap autopilot status` liest den Verlauf ohne Verbindung zur App. Kein Dienst-Installer. Plan in [always-on-agents/specs/rechneruebergreifend.md](../always-on-agents/specs/rechneruebergreifend.md) (Q91, Q92, Q95, Q102, Q103), [ADR 0030](../../docs/adr/0030-minimap-ohne-fenster.md), Tickets 01–06.

## Tickets

[issues/](issues/)
