---
title: "Autopilot ohne Fenster"
description: "Der Wächter arbeitet weiter, wenn kein Fenster des Ordners offen ist."
epic: "autopilot"
---

# Autopilot ohne Fenster

Nach Q10 läuft der Wächter nur, solange ein Fenster des Ordners offen ist. Dieses Feature lässt ihn weiterlaufen, wenn kein Fenster offen ist. Seit [ADR 0025](../../docs/adr/0025-schliessen-legt-das-fenster-in-den-tray.md) zählt ein verborgenes Fenster als offener Ordner. Die Entscheidungen des Autopiloten stehen in [Autopilot: Abholen und Starten](../always-on-agents/spec.md).

Das Ticket kam am 2026-12-20 aus `always-on-agents` (09); die alte Nummer steht in seiner Zeile **Früher:**.

## Verwandt

- [app-rahmen/77](../app-rahmen/issues/77-clickdummy-tray.md), [78](../app-rahmen/issues/78-tray-der-app.md) und [79](../app-rahmen/issues/79-schliessen-verbirgt-das-fenster.md): ein Tray für die App; Schließen verbirgt das Fenster.
- [The Minimap CLI](../the-minimap-cli/spec.md): Minimap ohne Fenster über die Kommandozeile.

## Tickets

[issues/](issues/)
