---
title: "Agent and Session Organization"
description: "Organize and manage your agents and their sessions"
epic: "agentic-development"
---

# Agent and Session Organization

## Hinweise aus der Produktrecherche (nicht entschieden)

Aus der Produktrecherche vom 2026-12-10 (lokal unter `docs/research/`, nicht versioniert). Noch kein Grilling; die Punkte sind Vorschläge.

- **Fortsetzen mit Kontext** (G11, US05): Nach Absturz oder Sessionwechsel sind Ticket, Lauf, Basis-SHA, letzte Übergabe und offene Fragen wieder da. Ein Kontextmanifest hält Links, Version der Vorlage, Ausgangs-SHA und ein- oder ausgeschlossene Dateien fest. Fehlt der Worktree, startet nichts still neu.
- **Entscheidungen über alles** (G09, US04): eine Liste offener Entscheidungen über alle Features, mit Grund, letzter Aktivität und direktem Sprung; keine doppelte Entscheidung, wenn mehrere Statusquellen dieselbe melden, veraltete Daten erkennbar. Baut auf „braucht dich“ auf (`sessions/34`, `workflow-board/33`, `app-rahmen/20`), keine reine Zählerseite.
- **Rollen** (Recherche 5): Sessions tragen ihre Rolle (umsetzen, prüfen, klären), passend zu den Vorlagen in `session-templates`.
- **Last begrenzen** (U03): viele Agenten belasten den Rechner; Grenzen und übrig gebliebene Prozesse sichtbar (Messungen in `terminal/17` bis `terminal/21`).
- **Repo-übergreifend** (G32, P2): Überblick über mehrere Ordner erst, wenn Nutzer das nachweislich brauchen.

## Tickets

[issues/](issues/)
