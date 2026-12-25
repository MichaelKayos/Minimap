---
title: "Agent Driven Interactions"
description: "Agenten führen Nutzer durch Entscheidungen, erstellen Quizze mit Feedback und zeigen prüfbare Berichte mit Quellen und Folgeaktionen."
epic: "agentic-development"
---

# Agent Driven Interactions

Die erste Ansicht beantwortet eine Frage. Was muss ich entscheiden, was kann ich lernen oder welchen Befund muss ich prüfen? Folgen und fehlende Prüfungen bleiben sichtbar. Die Session verlinkt auf die passende Stelle, ohne den ganzen Bericht im Gespräch zu wiederholen.

## Entwicklungsstand

Die [Umsetzung](specs/umsetzung.md#vor-dem-ersten-lauf) umfasst 63 Aufträge in diesem Bereich und acht im nativen Chat. Die [Übergabe](specs/uebergabe.md) enthält Abhängigkeiten, Prüfschritte und die vier manuellen Nachweise. Gebaut in PR #75 (2026-12-22): Die Aufträge stehen in der Prüfspalte (`stage: verify`); offen sind die Folgetickets 64 bis 68, die Prüfungen durch Personen (33, native N50) und die Produktfragen in den Kommentaren der Tickets.

## Pläne

- [Diagramme ohne laufende App](specs/diagramme-ohne-app.md) · [Clickdummy zum Systemkontext](prototype/systemkontext/README.md)

- [Dev-Browser und Agentenzugriff](specs/dev-browser.md) · [Vorschau](prototype/auswahlseiten/dev.html#stil)

- [Sechs Fachkomponenten und wiederverwendbare Agentendefinitionen](specs/komponenten.md) · [Komponentenbaukasten](prototype/auswahlseiten/index.html#baukasten)

- [Stilauswahl](prototype/auswahlseiten/index.html#stil) · [C4-Architektur](prototype/auswahlseiten/index.html#architektur) · [Zielbild](specs/gestaltung-c4.md) · [Wettbewerbsvergleich](research/auswahlseiten/wettbewerb.md)

- [Alltagskomponenten im Clickdummy](prototype/auswahlseiten/index.html#komponenten) · [MCP-Kurzformat für Agenten](specs/mcp/README.md) · [Werkzeugbeschreibungen und Beispiele](specs/mcp/quick.mjs)

- [Nativer Chatverlauf und Composer](specs/chatverlauf.md) · [Produktrecherche](research/auswahlseiten/chat.md) · [Komponenten und Tickets](../native-agent-sessions/spec.md)

- [Leselast bei Agentenantworten](research/auswahlseiten/leselast.md) mit [interaktiven Beispielen für Grilling, Quiz und Bericht](research/auswahlseiten/leselast.html) · Grundlage der [Erweiterung vom 16. Dezember](specs/fuehrung.md)

- [Entscheidungen in Minimap](specs/auswahlseiten.md) mit [den bestätigten Entscheidungen](specs/entscheidungen.md) und [Bedienkonzept](specs/bedienung.md)
- [Architektur](specs/architektur.md), [MCP- und SDK-Vertrag](specs/vertrag.md), [Sicherheitsmodell](specs/sicherheit.md) und [Webrecherche](research/auswahlseiten/vergleich.md)
- [Umsetzung in sieben Phasen](specs/umsetzung.md) mit einzeln prüfbaren Tickets
- [Native Agenten-Sessions](specs/native-sessions.md) mit vorhandenen Antwortwegen, Grenzen und Prüffällen

## Clickdummy

[Direkt im Chat entscheiden](prototype/auswahlseiten/index.html#session) · [Coding und Review](prototype/auswahlseiten/index.html#code) · [Daten und Übergabe](prototype/auswahlseiten/index.html#arbeit) · [Terminal mit Link](prototype/auswahlseiten/index.html#terminal)

[Zusammenhängenden Clickdummy öffnen](prototype/auswahlseiten/index.html) · [Prüfwege und Grenzen](prototype/auswahlseiten/README.md) · [Erster Variantenvergleich](prototype/auswahlseiten/clickdummy.html)

[Geführtes Grilling](prototype/auswahlseiten/index.html#grilling) · [Quiz](prototype/auswahlseiten/index.html#quiz) · [Bericht](prototype/auswahlseiten/index.html#report)

Der Nutzer hat die erste Fassung am 15. Dezember 2026 abgenommen. Die Erweiterung vom 16. Dezember ist als Designgrundlage bestätigt. Die Simulation startet keinen Agenten.
