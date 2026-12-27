---
title: "Laufgrenzen und Isolation"
description: "Grenzen für Agentenläufe festlegen, die ohne Aufsicht laufen: Zeit, Turns, Kosten, Umgebungsvariablen und auf Wunsch eine abgeschottete Ausführung."
epic: "autopilot"
---

# Laufgrenzen und Isolation

Der Autopilot setzt Tickets ohne Aufsicht um, Workflows sollen unbeaufsichtigt laufen, und Agents mit Always-on arbeiten ihr Backlog ab. Heute endet so ein Lauf durch den Agenten selbst, durch einen roten Check oder durch Stopp. Workflows prüfen schon Kosten- und Tokenbudgets je Knoten und Lauf (`workflows/14`), die Agent-Inbox begrenzt Zustellungen, der Autopilot hält nach 3 gescheiterten Starts an (Q14). Zeit-, Zug- und Kostengrenzen für Autopilot- und Terminal-Sessions fehlen: Autopilot-Q28 hat sie ausgeschlossen, der Product Owner hat Q28 am 2026-12-18 für unbeaufsichtigte Läufe wieder geöffnet. FreeHand setzt Grenzen je Lauf (`max_cost_usd`, `max_turns`), filtert Geheimnisse aus der Umgebung und empfiehlt einen Container, weil es selbst keinen Sandbox hat ([Recherche](../agent-harness/research/freehand/uebernahme.md), B9 bis B11).

**Stand 23. Dezember 2026.** Entschieden und gebaut sind die Zeitgrenze (05) und das Zählprotokoll (04), weitere Grenzen sind offen. Gehört zum Epic Autopilot; die Grundsätze stehen in [agent-harness](../agent-harness/spec.md).

## Abgrenzung

- [kosten](../kosten/spec.md) zeigt Verbrauch und schließt Budgets und Warnungen bisher aus. Hier geht es um Grenzen eines Laufs, nicht um Auswertung.
- M15 (#100, gemergt) plant Hinweise zur Kontextmessung bei 70, 85 und 95 % ohne automatische Aktion. Diese Linie bleibt der Maßstab für Hinweise.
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
| M · eigener Aufruf | Alles: Kosten, Turns, Zeit, Werkzeuge. Erste gebaute Instanz: die Ollama-Schleife (siehe unten) |
| H · Host | Gleichzeitigkeit (Autopilot Q8), Reihenfolge, Stopp, Isolation |

## Zuständigkeit

Workflows behalten ihre Budgets ([workflows/14](../workflows/issues/14-lokale-rechte-kosten-und-geheimnisse.md)), Agentenaufträge ihre Grenzen ([agents-actors-and-personas/48](../agents-actors-and-personas/issues/48-auftragsgrenzen.md)), die Delegation ihr Budget je Freigabe (PR #111 (gemergt am 18. Dezember 2026)). Dieser Bereich legt die Grenzen für Autopilot- und Terminal-Sessions fest und sorgt dafür, dass alle dieselben Begriffe und Gründe zeigen. Last auf dem Rechner bleibt bei [infrastructure/27](../infrastructure/issues/27-pruefschleife-nacharbeit.md); der Autopilot prüft vor einem Start keine freie Last, die Gleichzeitigkeit (Q8) reicht ([agent-harness/09](../agent-harness/issues/09-last-auf-dem-rechner.md), 2026-12-20).

## Erste gebaute Instanz auf Ebene M: Ollama

Stand 19. Dezember 2026. Für Ollama führt Minimap die Schleife selbst ([ADR 0029](../../docs/adr/0029-ollama-als-eigener-anbieter.md)); die Grenzen dort hat [ollama-integration](../ollama-integration/spec.md) gebaut. Tickets dieses Bereichs, die Grenzen auf Ebene M festlegen, gehen von diesen Werten aus, statt neue zu erfinden:

- **Schrittgrenze (G27):** 25 Werkzeugaufrufe je Lauf, dann endet der Lauf mit dem Wort „Schrittgrenze erreicht“; eine neue Nachricht setzt fort. `STEP_LIMIT` in `src/main/adapters/ollama/run.ts:27`, geprüft vor jedem Aufruf (`run.ts:180`). Gezählt werden Werkzeugaufrufe, nicht Turns. Später in den Einstellungen änderbar.
- **Kontext voll (G7, G33):** Minimap setzt `num_ctx` (Vorgabe 8192). Läuft der Kontext über oder hat Ollama den Prompt still gekürzt (Prompt-Tokens unter einem Achtel der gesendeten Zeichen), endet der Lauf mit „Kontext voll“ (`run.ts:240–243`), ohne Verdichtung. Das ist eine Grenze, kein Hinweis; die Linie „keine Kontextgrenze“ oben gilt für Autopilot und M15.
- **Unterbrechen (G16):** beendet den Stream, offene Freigaben gelten als abgelehnt, bisheriger Text bleibt als „unterbrochen“, ein begonnenes Werkzeug endet noch (`src/main/adapters/ollama/conversation.ts:209–215`).
- **Keine Zeit- und keine Kostengrenze je Lauf.** Es gibt nur eine Ruhefrist von 5 Minuten ohne Daten im Stream (`IDLE_TIMEOUT_MS`, `src/main/adapters/ollama/chat-stream.ts:21`). Kosten stehen als „lokal“, gezählt werden Tokens (G21).
- **Nicht unbeaufsichtigt:** Autopilot und Agent-Inbox starten noch keine Ollama-Läufe (G29, [ollama-integration/14](../ollama-integration/issues/14-inbox-und-autopilot.md)).


## Tickets

- [01 · Grenzen je Ebene](issues/01-grenzen-je-ebene.md)
- [02 · Umgebung und Isolation gestarteter Sessions](issues/02-umgebung-und-isolation.md) (die Filterfrage liegt seit 2026-12-23 bei `cli-aufrufe/12`)
- [03 · Zählen, wie unbeaufsichtigte Läufe enden](issues/03-laufende-zaehlen.md) (entschieden: Schwelle 60 Minuten, Maß ohne *Check rot*, Wort `limit-stopped`)
- [04 · Zählprotokoll der Autopilot-Läufe](issues/04-zaehlprotokoll.md) (nach 05; übernimmt das Messen statt EXP-01; „über 60 Minuten“ misst Arbeitszeit wie die Grenze)
- [05 · Zeitgrenze für Autopilot-Läufe](issues/05-zeitgrenze-fuer-autopilot-laeufe.md) (entschieden am 2026-12-19: nur Zeit, 120 Minuten ab Werk, Stopp nur auf *läuft*; am 2026-12-23: Wartezeit zählt nicht, und die Grenze gilt auch bei ausgeschaltetem Autopilot, solange ein Lauf arbeitet und ein Fenster mit dem Projekt offen ist; Triage am 2026-12-20: `lateReview` gilt auch für `limit-stopped`, ein `claude attach` von außen wird in v1 nicht beachtet und der Lauf trotzdem gestoppt, Rot unter „Hängengeblieben“; umgesetzt in `src/shared/autopilot/run-limit.ts`, `run-clock.ts` und `src/main/autopilot/time-limit.ts`)
- [06 · Zählprotokoll lesen](issues/06-zaehlprotokoll-lesen.md)
