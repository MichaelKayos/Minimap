---
title: "Laufgrenzen und Isolation"
description: "Grenzen für Agentenläufe festlegen, die ohne Aufsicht laufen: Zeit, Turns, Kosten, Umgebungsvariablen und auf Wunsch eine abgeschottete Ausführung."
epic: "agent-harness"
---

# Laufgrenzen und Isolation

Der Autopilot setzt Tickets ohne Aufsicht um, Workflows sollen unbeaufsichtigt laufen, und Agents mit Always-on arbeiten ihr Backlog ab. Heute endet so ein Lauf durch den Agenten selbst, durch einen roten Check oder durch Stopp. Workflows prüfen schon Kosten- und Tokenbudgets je Knoten und Lauf (`workflows/14`), die Agent-Inbox begrenzt Zustellungen, der Autopilot hält nach 3 gescheiterten Starts an (Q14). Zeit-, Zug- und Kostengrenzen für Autopilot- und Terminal-Sessions fehlen: Autopilot-Q28 hat sie ausgeschlossen, der Product Owner hat Q28 am 2026-12-18 für unbeaufsichtigte Läufe wieder geöffnet. FreeHand setzt Grenzen je Lauf (`max_cost_usd`, `max_turns`), filtert Geheimnisse aus der Umgebung und empfiehlt einen Container, weil es selbst keinen Sandbox hat ([Recherche](../agent-harness/research/freehand/uebernahme.md), B9 bis B11).

**Stand 18. Dezember 2026.** Idee und offene Fragen, noch nicht gegrillt. Gehört zum Epic [Agent Harness](../agent-harness/spec.md).

## Abgrenzung

- [kosten](../kosten/spec.md) zeigt Verbrauch und schließt Budgets und Warnungen bisher aus. Hier geht es um Grenzen eines Laufs, nicht um Auswertung.
- M15 (Draft-PR #100) plant Hinweise zur Kontextmessung bei 70, 85 und 95 % ohne automatische Aktion. Diese Linie bleibt der Maßstab für Hinweise.
- Ein Worktree trennt die Dateien, aber nicht die Rechte des Prozesses ([worktree-management](../worktree-management/spec.md)).

## Abgrenzung zu `kosten` und M15 (Laufgrenzen)

Freigegeben vom Nutzer am 2026-12-19 ([01](issues/01-grenzen-je-ebene.md)).

**Kosten.** `kosten` zeigt Verbrauch nach dem Lauf und kennt keine Budgets und Warnungen. Laufgrenzen beenden einen Lauf, sie rechnen kein Geld ab. Eine Kostengrenze für den Autopilot gibt es erst, wenn `kosten` den Verbrauch von Hintergrund-Sessions verlässlich misst, dann nur zuschaltbar und in der Form des Workflow-Budgets (`cost`, `tokens`). Die Zahlen liefert `kosten`, die Grenze und ihr Ergebniswort dieser Bereich.

**M15.** Die Kontextmessung von M15 (#100, Ticket 52) zeigt Hinweise bei 70, 85 und 95 % und löst nichts aus. Dieser Bereich setzt keine Kontextgrenze und stoppt nie wegen einer Kontextschätzung. Hinweise sind keine Grenzen: Eine Grenze beendet den Lauf mit dem Wort *an Grenze gestoppt*, ein Hinweis lässt ihn laufen.

## Was je Ebene möglich ist

| Ebene | Grenze |
|---|---|
| T · Terminal | Nur von außen: Zeit, Stopp, Umgebung beim Start |
| N · nativ | Was der Anbietervertrag kennt, etwa Turns, Abbruch oder Freigaben |
| M · eigener Aufruf | Alles: Kosten, Turns, Zeit, Werkzeuge |
| H · Host | Gleichzeitigkeit (Autopilot Q8), Reihenfolge, Stopp, Isolation |

## Zuständigkeit

Workflows behalten ihre Budgets ([workflows/14](../workflows/issues/14-lokale-rechte-kosten-und-geheimnisse.md)), Agentenaufträge ihre Grenzen ([agents-actors-and-personas/48](../agents-actors-and-personas/issues/48-auftragsgrenzen.md)), die Delegation ihr Budget je Freigabe (PR #111 (gemergt am 18. Dezember 2026)). Dieser Bereich legt die Grenzen für Autopilot- und Terminal-Sessions fest und sorgt dafür, dass alle dieselben Begriffe und Gründe zeigen. Last auf dem Rechner bleibt bei [infrastructure/27](../infrastructure/issues/27-pruefschleife-nacharbeit.md).

## Tickets

- [01 · Grenzen je Ebene](issues/01-grenzen-je-ebene.md)
- [02 · Umgebung und Isolation gestarteter Sessions](issues/02-umgebung-und-isolation.md)
- [03 · Zählen, wie unbeaufsichtigte Läufe enden](issues/03-laufende-zaehlen.md) (entschieden: Schwelle 60 Minuten, Maß ohne *Check rot*, Wort `limit-stopped`)
- [04 · Zählprotokoll der Autopilot-Läufe](issues/04-zaehlprotokoll.md)
- [05 · Zeitgrenze für Autopilot-Läufe](issues/05-zeitgrenze-fuer-autopilot-laeufe.md) (entschieden am 2026-12-19: nur Zeit, 120 Minuten ab Werk, Stopp nur auf *läuft*)
