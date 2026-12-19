---
title: "Agent Harness"
description: "Grundsätze, Ebenen und gemeinsame Bausteine, mit denen Minimap die Schleifen der Agenten umgibt, ohne eine eigene zu bauen."
epic: "agent-harness"
---

# Agent Harness

Ein Agent besteht aus Modell und Harness. Der Harness ist alles um das Modell herum: was es sieht, was es darf, was gemessen wird, wer wann eingreift und wie ein Lauf beginnt und endet. Minimap ist die Entwicklungsumgebung, und sie trägt den Harness für unsere Agenten. Die Schleife selbst führen Claude Code, Codex und Antigravity.

**Stand 19. Dezember 2026.** Gegrillt am 19. Dezember 2026 ([01](issues/01-harness-grundsaetze-grillen.md)), Entscheidungen unten. Ausgangspunkt ist die [FreeHand-Recherche](research/freehand/uebernahme.md). Bisher steht dieser Harness verteilt in vielen Bereichen und Draft-PRs. Der Bereich soll ihn als ein Ganzes beschreiben, Doppelungen sichtbar machen und eine gemeinsame Linie festlegen. Er baut keinen zweiten Weg daneben.

**Ergebnis der Recherche (ITER-01, 18. Dezember 2026, lokal unter `docs/research/feature-research/agent-harness/`, nicht versioniert):** umformen, Zuversicht niedrig. Der Bedarf ist nur aus unseren eigenen Tickets belegt. Ein eigener Harness-Layer mit Ereigniskatalog und Prüfstand ist dadurch nicht gedeckt. Gedeckt ist:

- **Ein Zuständiger je Anliegen.** Wo zwei Bereiche dieselbe Regel festlegen, wird sie dort mit einer gemeinsamen Funktion zusammengeführt, wo sie auseinanderläuft. So wurde `always-on-agents/13` in fünf Tagen gelöst. Kein gemeinsamer Laufzeitkern, kein Ordner `src/main/harness` ([04](issues/04-gemeinsame-bausteine.md)).
- **Zuerst zwei kleine Schnitte:** Grenzen für unbeaufsichtigte Läufe aus den vorhandenen Budgetmodellen ([laufgrenzen/01](../laufgrenzen/issues/01-grenzen-je-ebene.md)) und ein Filter für geerbte Zugangsdaten ([laufgrenzen/02](../laufgrenzen/issues/02-umgebung-und-isolation.md)).
- **Werkzeuge von Agenten** nur deklarativ und mit höchstens den Rechten des aufrufenden Agenten, zuerst als Spike ([agentenwerkzeuge](../agentenwerkzeuge/spec.md)).
- **Später:** ein Katalog für Laufereignisse ([03](issues/03-gemeinsame-laufereignisse.md)), der Prüfstand ([harness-evaluation](../harness-evaluation/spec.md)) und die Wahl des nächsten Auftrags durch Verhaltensbaum oder GOAP ([02](issues/02-waehlen-statt-lenken.md)).
- **Nicht im Umfang:** FreeHand als Anbieter ([06](issues/06-freehand-als-anbieter.md)) und Budgeterinnerungen in der Schleife des Modells.

## Entscheidungen (Grilling 19. Dezember 2026)

- **H1 Rund um die Schleife:** angenommen (Leitidee 1). Grund: deckt sich mit `PRODUCT.md`, ADR 0028 und den Gurten der Erweiterungen.
- **H2 Wählen statt Lenken:** verbindlich (Leitidee 2, nach [02](issues/02-waehlen-statt-lenken.md) am 19. Dezember 2026 geschärft): zehn Fälle aus agents-actors-and-personas/49 getragen, das Verhaltensmodell greift in keinem in einen Turn ein. Zielwechsel: Stopp nur vorschlagen, die Person bestätigt. Grenzen und Rechtemodus nur enger. Ein Actor am Board ist ein Lauf je Beitrag (Ebene M).
- **H3 Daten statt Code:** angenommen (Leitidee 3). Code kommt nur über vertraute Erweiterungen (erweiterungen Q7), nie aus Projektdateien des Harness.
- **H4 Eine Sprache für Läufe:** geändert (Leitidee 4). Autopilot, Workflows, Agentenaufträge und Arbeitsstände melden ihre Läufe über den einen Ereigniskatalog ([ADR 0027](../../docs/adr/0027-ereignisse-als-typisierter-strom-mit-journal.md), ADR 0033 auf `minimap/architecture/feature`), jeder Bereich unter eigenem Namen (`workflow.*`, `autopilot.*` …) mit einer gemeinsamen Grundform: Lauf begonnen, wartet, beendet mit Ergebniswort. Die Journale der Bereiche bleiben die Quelle der Wahrheit. Die Recherche hatte „nur zusätzliche Sicht“ empfohlen; der Katalog aus architecture/128 macht eine eigene Sicht überflüssig.
- **H5 Messen vor Ändern:** angenommen mit Stufe (Leitidee 5). Empfehlung, bis [harness-evaluation/01](../harness-evaluation/issues/01-wiederholbare-tickets-als-pruefstand.md) einen Prüfstand liefert; danach Regel in `AGENTS.md` für ausgelieferte Vorlagen und Skills.
- **H6 Bausteine:** Die Tabelle B1–B15 der [Recherche](research/freehand/uebernahme.md#übernahme-je-baustein) gilt mit Ebene und Urteil. B7 zeigt auf den einen Katalog (H4) statt auf ein eigenes Format mit `schema: 1`.
- **H7 Begriff:** „Harness“ ist ein interner Begriff im `GLOSSARY.md`, nie in der Oberfläche.
- **H8 Epic:** Zum Epic gehören `always-on-agents`, `laufgrenzen`, `agentenwerkzeuge`, `harness-evaluation`, `session-templates`, `agents-actors-and-personas` und `dreaming-and-agentic-improvement` (die letzten beiden kamen aus „Agentic Development“).

## Leitidee

Der Harness soll so leicht wie möglich sein. FreeHand zeigt mit eigenen Messungen: Starke Modelle arbeiten besser und günstiger, wenn der Harness den Lösungsweg nicht vorgibt. Dazu bekommen sie eine Shell, ihren eigenen Kontext und einen Zähler. Schwächeren Modellen hilft Vorgabe dagegen. Für Minimap heißt das bis zum Grilling:

1. **Rund um die Schleife, nie in ihr.** Minimap baut keine eigene Agentenschleife für Code-Arbeit, setzt keine Hooks ein und ändert die Konfiguration der Anbieter nicht (`PRODUCT.md`).
2. **Wählen statt Lenken.** Behavior Tree, GOAP oder einfache Regeln wählen an den Entscheidungspunkten eines Laufs (begonnen, wartet, beendet) den nächsten Auftrag: Auftrag, Agent, Rolle, Ausschnitt, Grenzen und Zeitpunkt. Grenzen setzen sie nur enger, als die Person sie vorgegeben hat; das gilt auch für den Rechtemodus des Autopiloten. Wie der Auftrag gelöst wird, entscheidet das Modell. Freigaben, Antworten auf offene Fragen eines Laufs, Inhalte eines Turns und das Anwenden von Vorschlägen gehören nicht zum Aktionsraum. Das Verhaltensmodell greift nie in einen Lauf ein; bei einem Zielwechsel darf es einen Stopp vorschlagen, den die Person bestätigt. Im Lauf greift nur die Person ein (Lenken, Einreihen, Unterbrechen, Stopp, Widerruf); den Widerruf setzt der Rechtebesitzer im Host durch ([02](issues/02-waehlen-statt-lenken.md)).
3. **Daten statt Code.** Profile, Verhaltensbäume, Grenzen und Vorlagen sind Dateien mit Schema. Aus Projektdateien wird kein Code ausgeführt.
4. **Eine Sprache für Läufe.** Autopilot, Workflows, Agentenaufträge und Arbeitsstände sollen dieselben typisierten Laufereignisse melden. Nach der Recherche geht das nur als zusätzliche Sicht neben den bestehenden Journalen, nicht als Ersatz. Es kommt später ([03](issues/03-gemeinsame-laufereignisse.md)).
5. **Messen vor Ändern.** Wer ändert, was das Modell sieht (Vorlagen, Skills, `AGENTS.md`, Verhaltensregeln), legt einen wiederholbaren Vergleich vor ([Harness-Prüfstand](../harness-evaluation/spec.md)).

## Ebenen

| Ebene | Was Minimap steuert |
|---|---|
| **T** · Terminal-Session | Nur die erste Nachricht, Session-Vorlagen und Repo-Dateien |
| **N** · native Session | Was der Anbietervertrag erlaubt: Start, Freigaben, Unterbrechen, Kontextübergabe |
| **M** · eigener Modellaufruf | Prompt, Werkzeuge, Kontext und Grenzen vollständig (Interview, Konsultation) |
| **H** · Host | Board, Worktrees, Aufträge, Beobachtung, Journal, Freigaben, Kosten |

Jeder Harness-Baustein nennt seine Ebene. Hat ein Baustein keine Ebene, ist er für Minimap nicht übernehmbar.

## Der Harness heute, verteilt

Die Tabelle ordnet zu, wer heute zuständig ist. Jeder Bereich gehört zu genau einem Epic. Ob einer der genannten Bereiche in dieses Epic wechselt, entscheidet der Nutzer. Am 18. Dezember 2026 hat er entschieden, dass der Autopilot (`always-on-agents`) zum Epic Agent Harness gehört und dass Autopilot-Q28 (keine Zeit- und Kostengrenzen) für unbeaufsichtigte Läufe wieder offen ist.

| Harness-Anliegen | Heute zuständig | Lücke |
|---|---|---|
| Steuerung durch den Menschen: Lenken, Einreihen, Unterbrechen, Bezüge | Composer: [NativeComposer](../../src/renderer/src/components/sessions/NativeComposer.vue), G8–G10 und G27 sowie [57](../agents-actors-and-personas/issues/57-profil-composer.md) in agents-actors-and-personas, Board-Chat in Draft-PR #79 | Rücknahme je Turn (B6) |
| Was das Modell auf Ebene T sieht | [session-templates](../session-templates/spec.md), [always-on-agents/05](../always-on-agents/issues/05-vorlagen-fuer-den-autopilot.md), Skills und `AGENTS.md` im Repo | keine Messung, siehe [harness-evaluation](../harness-evaluation/spec.md) |
| Auftrag, Versuch, Wirkung, Wiederanlauf | [agents-actors-and-personas](../agents-actors-and-personas/specs/agent-runtime.md) 54–56 | Laufzeit offen |
| Verhaltensmodell (Regeln, Behavior Tree, GOAP) | [agents-actors-and-personas](../agents-actors-and-personas/spec.md) 49, 58 | Abgrenzung zur Schleife, siehe [02](issues/02-waehlen-statt-lenken.md) |
| Unbeaufsichtigtes Abarbeiten | [always-on-agents](../always-on-agents/spec.md) (Autopilot, im Epic) | Grenzen über den Stopp hinaus, siehe [laufgrenzen](../laufgrenzen/spec.md) |
| Grenzen je Lauf | Workflows: Budget je Knoten und Lauf ([workflows/14](../workflows/issues/14-lokale-rechte-kosten-und-geheimnisse.md), freigegeben); Agent-Inbox: Zustellgrenzen; Aufträge: [agents-actors-and-personas/48](../agents-actors-and-personas/issues/48-auftragsgrenzen.md); Delegation: Budget je Freigabe in PR #111 (gemergt am 18. Dezember 2026) | Autopilot und Terminal ohne Grenzen, siehe [laufgrenzen](../laufgrenzen/spec.md) |
| Last auf dem Rechner | [infrastructure/27](../infrastructure/issues/27-pruefschleife-nacharbeit.md), `MINIMAP_TEST_WORKERS`, Ressourcenbudget in `AGENTS.md` | ob der Harness dafür zuständig ist, ist offen |
| Abläufe mit Menschen und Agenten | [workflows](../workflows/spec.md) 12, 14, 24 | Journal je Bereich |
| Anbieter, Verträge, Verbrauch | [agent-providers](../agent-providers/spec.md), [native-agent-sessions](../native-agent-sessions/spec.md) | — |
| Kontext und Gedächtnis über Sessions hinweg | native-agent-sessions M15 (Draft-PR #100) | — |
| Kosten und Zähler für Menschen | [kosten](../kosten/spec.md), M15 ADR 0031 (Entwurf) | Zähler für das Modell nur auf N und M |
| Verbesserung aus eigener Arbeit | [dreaming-and-agentic-improvement](../dreaming-and-agentic-improvement/spec.md) | keine Messung, siehe [harness-evaluation](../harness-evaluation/spec.md) |
| Ereignisse und Journal | Erweiterungen, ADR 0027 (#49, gemergt am 18. Dezember 2026), [architecture](../architecture/spec.md) 120; Journale je Bereich (Autopilot, Workflows, Inbox, Studio, in #111 dazu `mail-journal`) | ein Katalog für alle Läufe, siehe [03](issues/03-gemeinsame-laufereignisse.md) |
| Werkzeuge für Agenten (MCP) | Studio-Server (freigegeben); #49 (gemergt) sowie die Draft-PRs #75, #100 je mit eigenem Server; Host-Werkzeuge für Codex in #111 | Werkzeuge, die Agenten selbst bauen, Register und Rechte, siehe [agentenwerkzeuge](../agentenwerkzeuge/spec.md) |

## Bezug zu laufender Arbeit

Gesichtet wurden am 18. Dezember 2026 sechs Draft-PRs: #49, #61, #72, #75, #79 und #100. Sie enthielten nur Pläne, Tickets, ADR-Entwürfe und Clickdummies, keinen Code unter `src/`. Alle sechs greifen in den Harness ein. **#49 und #111 sind seit dem 18. Dezember 2026 gemergt**; #61, #72, #75, #79 und #100 sind offene Drafts. In der Recherche kam PR #111 dazu; er ändert `src/` (siehe unten). #110 ist kein Draft und betrifft den Harness nicht; #60 und #108 sind nur nach Dateipfaden gesichtet.

- **#100 M15 Arbeitsstände.** Ein langlebiger Arbeitskontext je Projekt mit Rechten je Abschnitt, Vorschlag oder direktem Beitrag, Kontextmessung mit Hinweisen bei 70, 85 und 95 % und einem Dienst, der jede Operation prüft (ADR-Entwürfe 0027 bis 0032).
- **#49 Erweiterungen (gemergt am 18. Dezember 2026).** Typisierter Ereignisstrom mit JSONL-Journal und Cursor. Ereignisse tragen nur IDs und verändern nichts (ADR-Entwurf 0027). Dazu MCP-Werkzeuge für Agenten.
- **#75 Agent Driven Interactions.** Rückfragen als typisierte Antworten über MCP. Freigaben bleiben bei der nativen Karte.
- **#79 Whiteboards.** Board-Chat mit Modi, Actor-Rechte und eine automatische Übergabe, die genau einmal startet.
- **#72 Multiplayer.** Tickets über Rechner hinweg belegen, Übergabepakete im Team.
- **#61 Todos.** Assistent über die Agent Inbox mit fester Thread-Bindung.
- **#111 Delegation über Sessions (gemergt am 18. Dezember 2026).** Drei feste Host-Werkzeuge für Codex (`dynamicTools`, nur mit Codex 0.175.0 und experimenteller API), eine Freigabe je Session mit Budget (10 Aktionen, 3 neue Sessions, 8 Stunden) und ein eigenes Zustelljournal.

Mehrere PRs legen dieselben Bausteine je für sich fest: Vorschlag und Bestätigung mit erneuter Prüfung, ein ausgewähltes Kontextpaket ohne Session und Konto, Zustellung genau einmal mit stabiler ID, Identität getrennt nach Agent, Rolle, Anbieter-Session und Konto, und je einen stdio-MCP-Server nach dem Studio-Muster. Diese Doppelungen sind der eigentliche Anlass für den Bereich ([04](issues/04-gemeinsame-bausteine.md)).

Der Ereignisstrom aus #49 und die Zuordnung technischer Ereignisse in M15-Ticket 62 (#100) verweisen nicht aufeinander, obwohl beide dieselben Läufe beschreiben ([03](issues/03-gemeinsame-laufereignisse.md)). #49 und #100 vergeben dazu beide die ADR-Nummer 0027; auf `main` sind doppelte Nummern üblich, beim Zusammenführen ist trotzdem eine neu zu vergeben.

## Begriffe (im Glossar seit 19. Dezember 2026, H7)

**Harness** (_English_: harness): Alles, was ein Agent außer dem Modell bekommt: Beschreibung der Umgebung, Kontext, Werkzeuge, Rechte, Grenzen, Zähler, Ereignisse und die Steuerung durch den Menschen. In Minimap trägt die App den Harness rund um die Schleife des Anbieters. Im Unterschied dazu ist die **Laufzeit** die konkrete Ausführung einer Session. _Avoid_: Framework, Agent-Runtime (für das Ganze)

Der Begriff ist doppelt belegt: In Doku und Tests heißt die Testumgebung schon Harness, und Anbieter nennen ihre Schleife so. Er bleibt deshalb ein interner Begriff und erscheint nicht in der Oberfläche.

## Pläne und Recherche

- [FreeHand: was Minimap übernehmen kann](research/freehand/uebernahme.md)
- [Laufereignisse: Vergleich und Vorschlag](research/laufereignisse/ergebnis.md): ein Katalog und ein Sink, Wortschatz `run-*`, Journale bleiben, M15 führt nur ein Zuordnungsbuch.
- Feature-Discovery-Recherche ITER-01 mit Dossier, Experimenten EXP-01 bis EXP-19 und Story-Vorschlägen (lokal unter `docs/research/feature-research/agent-harness/`, nicht versioniert)

## Tickets

- [01 · Grundsätze und Ebenen des Harness grillen](issues/01-harness-grundsaetze-grillen.md)
- [02 · Wählen statt Lenken: Verhaltensmodell und freie Schleife](issues/02-waehlen-statt-lenken.md)
- [03 · Ein Katalog für Laufereignisse](issues/03-gemeinsame-laufereignisse.md)
- [04 · Gemeinsame Bausteine aus den Draft-PRs](issues/04-gemeinsame-bausteine.md)
- 05 · verschoben nach [agentenwerkzeuge/03](../agentenwerkzeuge/issues/03-werkzeugregister.md)
- [06 · FreeHand als Anbieter über ACP](issues/06-freehand-als-anbieter.md) (nicht im Umfang)
- [07 · Das Problem außerhalb des Teams prüfen](issues/07-problem-ausserhalb-des-teams.md)
- [08 · Rücknahme je Turn](issues/08-ruecknahme-je-turn.md)
- [09 · Last auf dem Rechner: Zuständigkeit](issues/09-last-auf-dem-rechner.md)

Verwandte Bereiche im Epic: [Autopilot](../always-on-agents/spec.md), [Laufgrenzen und Isolation](../laufgrenzen/spec.md), [Werkzeuge von Agenten](../agentenwerkzeuge/spec.md), [Harness-Prüfstand](../harness-evaluation/spec.md).
