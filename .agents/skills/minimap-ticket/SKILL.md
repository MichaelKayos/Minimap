---
name: minimap-ticket
description: Ein abgegrenztes Minimap-Ticket implementieren und die zugehörigen Prüfungen belegen.
---

Lies die [Arbeitsanleitung](../../../docs/agents/codex.md) und beachte [AGENTS.md](../../../AGENTS.md).

Lies die [Ticketregeln](../../../docs/agents/issue-tracker.md), die [Architektur](../../../docs/architecture.md) und das passende Rezept. Prüfe Blocker und Bereichsregeln vor dem Schreiben. Reproduziere den Fehler oder formuliere einen prüfbaren Fall. Setze nur das vereinbarte Ticket um. Prüfe gezielt, dann nach AGENTS.md mit check:fast, betroffenen E2E und quality:change. Bei UI-Änderungen die Live-Prüfung einbeziehen. Vor einem beauftragten Push check:push ausführen. Erst nach gültigem CI-Beleg für denselben Commit Kriterien abhaken und in die Prüfspalte verschieben. Offene Nachweise benennen. Der Nutzer schließt das Ticket.
