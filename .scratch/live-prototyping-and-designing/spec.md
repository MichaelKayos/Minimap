---
title: "Live Prototyping and Designing"
description: "Create self-contained clickdummies for your features and iterate on them to further inform your tickets and implementation."
epic: "agentic-development"
---

# Live Prototyping and Designing

## Hinweise aus der Produktrecherche (nicht entschieden)

Aus der Produktrecherche vom 2026-12-10 (lokal unter `docs/research/`, nicht versioniert), Research-ID G15.

- **Offene Frage zum Zuschnitt:** Die Recherche liest den Bereich als **Live-Vorschau der laufenden App** (Dev-Server mit URL und Port, Start und Stopp aus Minimap, Bezug zum Worktree, Screenshot als Nachweis für die Review). Die Beschreibung oben meint **Clickdummies**, wie sie der Skill `ui-clickdummy` heute unter `.scratch/<area>/prototype/` baut. Zu entscheiden: beides hier, oder die Live-Vorschau als eigener Bereich.
- **Wenn Live-Vorschau:** die Vorschau getrennt von der App sandboxen; Port aus dem Block des Worktrees (`MINIMAP_PORT_BASE`, `worktree-management`); Screenshots als Nachweis an das Ticket (`verified-delivery`). Claude Code Desktop und Conductor bieten eine App-Vorschau an (C1, C3).

## Abgrenzung

- Die Live-Vorschau der laufenden App, das Markieren und Kommentieren und die Übergabe an eine Session liegen im Bereich [Design Studio](../design-studio/spec.md) (dort Q1, 2026-12-11). Dieser Bereich behält das Erstellen und Iterieren von Clickdummies; das Studio öffnet sie.

## Tickets

[issues/](issues/)
