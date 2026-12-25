---
title: "Agent Harness"
description: "Grundsätze, Ebenen und gemeinsame Bausteine, mit denen Minimap die Schleifen der Agenten umgibt, ohne eine eigene zu bauen; Ausnahme ist Ollama (ADR 0029)."
epic: "agentic-development"
---

# Agent Harness

Ein Agent besteht aus Modell und Harness. Der Harness ist alles um das Modell herum: was es sieht, was es darf, was gemessen wird, wer wann eingreift und wie ein Lauf beginnt und endet. Minimap ist die Entwicklungsumgebung, und sie trägt den Harness für unsere Agenten. Die Schleife selbst führen Claude Code, Codex und Antigravity. Ausnahme ist Ollama: Für diesen Anbieter führt Minimap die Schleife selbst ([ADR 0029](../../docs/adr/0029-ollama-als-eigener-anbieter.md), [ollama-integration](../ollama-integration/spec.md)), siehe [Für Ollama: die eigene Schleife](#für-ollama-die-eigene-schleife).

**Stand 23. Dezember 2026.** Gegrillt am 19. Dezember 2026 ([01](issues/01-harness-grundsaetze-grillen.md)), Entscheidungen unten; was danach dazukam, steht unter [Seither entschieden](#seither-entschieden). Ausgangspunkt ist die [FreeHand-Recherche](research/freehand/uebernahme.md). Der Harness steht verteilt in vielen Bereichen. Dieser Bereich hält die Grundsätze H1 bis H7 fest und nennt je Anliegen den Zuständigen. Er baut keinen zweiten Weg daneben und ist kein Epic mehr (H8).

**Ergebnis der Recherche (ITER-01, 18. Dezember 2026, lokal unter `docs/research/feature-research/agent-harness/`, nicht versioniert):** umformen, Zuversicht niedrig. Der Bedarf ist nur aus unseren eigenen Tickets belegt. Ein eigener Harness-Layer mit Ereigniskatalog und Prüfstand ist dadurch nicht gedeckt. Gedeckt ist:

- **Ein Zuständiger je Anliegen.** Wo zwei Bereiche dieselbe Regel festlegen, wird sie dort mit einer gemeinsamen Funktion zusammengeführt, wo sie auseinanderläuft. So wurde `always-on-agents/13` in fünf Tagen gelöst. Kein gemeinsamer Laufzeitkern, kein Ordner `src/main/harness` ([04](issues/04-gemeinsame-bausteine.md)).
- **Zuerst zwei kleine Schnitte:** Grenzen für unbeaufsichtigte Läufe aus den vorhandenen Budgetmodellen ([laufgrenzen/01](../laufgrenzen/issues/01-grenzen-je-ebene.md)) und ein Filter für geerbte Zugangsdaten ([laufgrenzen/02](../laufgrenzen/issues/02-umgebung-und-isolation.md)).
- **Werkzeuge von Agenten** nur deklarativ und mit höchstens den Rechten des aufrufenden Agenten, zuerst als Spike ([agentenwerkzeuge](../agentenwerkzeuge/spec.md)).
- **Später:** ein Katalog für Laufereignisse ([03](issues/03-gemeinsame-laufereignisse.md)), der Prüfstand ([harness-evaluation](../harness-evaluation/spec.md)) und die Wahl des nächsten Auftrags durch Verhaltensbaum oder GOAP ([02](issues/02-waehlen-statt-lenken.md)).
- **Nicht im Umfang:** FreeHand als Anbieter ([06](issues/06-freehand-als-anbieter.md)) und Budgeterinnerungen in der Schleife des Modells.

## Entscheidungen (Grilling 19. Dezember 2026)

- **H1 Rund um die Schleife:** angenommen (Leitidee 1). Grund: deckt sich mit `PRODUCT.md`, ADR 0028 und den Gurten der Erweiterungen. Nachtrag (M3, 20. Dezember 2026): Ausnahme ist Ollama ([ADR 0029](../../docs/adr/0029-ollama-als-eigener-anbieter.md)). Das Big-Brain eines Minimap-Agenten ist eine Session eines Anbieters, dazu kurze eigene Modellaufrufe auf Ebene M; eine eigene Werkzeugschleife gibt es nur über Ollama. Nachtrag (24. Dezember 2026, [Zielarchitektur](../architecture/specs/zielarchitektur.md) E25): Die eigene Schleife gilt für jedes Modell-Backend mit API-Schlüssel, nicht nur für Ollama; mit einem Abo bleibt das unveränderte Programm des Herstellers.
- **H2 Wählen statt Lenken:** verbindlich (Leitidee 2, nach [02](issues/02-waehlen-statt-lenken.md) am 19. Dezember 2026 geschärft): zehn Fälle aus agents-actors-and-personas/49 getragen, das Verhaltensmodell greift in keinem in einen Turn ein. Zielwechsel: Stopp nur vorschlagen, die Person bestätigt. Grenzen und Rechtemodus nur enger. Ein Actor am Board ist ein Lauf je Beitrag (Ebene M). Nachträge:
  - **M2, M4 (20. Dezember 2026):** Das Mini-Brain eines Minimap-Agenten ist ein Behavior Tree aus Daten mit festem Knotensatz, ohne GOAP. Es führt lesende Operationen der Agenten-API und Antworten aus Vorlagen selbst aus, Operationen mit Wirkung nur bis zur erteilten Stufe; darüber stellt es eine Anfrage. Weiter gilt: nie Freigaben, nie Eingriffe in einen Turn, Grenzen nur enger.
  - **Abgeleitet am 23. Dezember 2026:** „Rechtemodus nur enger“ bindet das Verhaltensmodell, nicht die Person. Sie darf für unbeaufsichtigte Wege auch einen lockereren Modus einstellen ([cli-aufrufe](../cli-aufrufe/spec.md) Q49).
  - **Nutzer, 24. Dezember 2026** ([Zielarchitektur](../architecture/specs/zielarchitektur.md) E26): Für native Sessions fällt „greift nie in einen Turn ein“. Der Harness darf an festen Punkten eingreifen (vor dem Prompt, bei einer Freigabe, nach einem Turn, durch Unterbrechen mit neuer Nachricht), nie verdeckt, jeder Eingriff im Journal. Weiter gilt: Grenzen nur enger, Stopp nur vorschlagen, das Mini-Brain erteilt keine Freigaben. Terminal-Sessions bleiben unberührt.
- **H3 Daten statt Code:** angenommen (Leitidee 3). Code kommt nur über vertraute Erweiterungen (erweiterungen Q7), nie aus Projektdateien des Harness.
  - **Nutzer, 24. Dezember 2026** ([Zielarchitektur](../architecture/specs/zielarchitektur.md) E52, E55 bis E61): Ein Agent darf für ein Werkzeug Code schreiben. Der Code wirkt erst, wenn der Nutzer ihn für genau diesen Inhalt aktiviert, und läuft in einem eigenen Prozess. Für Profile, Bäume, Grenzen und Vorlagen bleibt H3.
- **H4 Eine Sprache für Läufe:** geändert (Leitidee 4). Autopilot, Workflows, Agentenaufträge und Arbeitsstände melden ihre Läufe über den einen Ereigniskatalog ([ADR 0027](../../docs/adr/0027-ereignisse-als-typisierter-strom-mit-journal.md), [ADR 0033](../../docs/adr/0033-ereignisse-gehoeren-ihrer-erweiterung.md)), jeder Bereich unter eigenem Namen (`workflow.*`, `autopilot.*` …) mit einer gemeinsamen Grundform: Lauf begonnen, wartet, beendet mit Ergebniswort. Die Journale der Bereiche bleiben die Quelle der Wahrheit. Die Recherche hatte „nur zusätzliche Sicht“ empfohlen; der Katalog aus architecture/128 macht eine eigene Sicht überflüssig. Stand 23. Dezember 2026: Der Katalog und `workflow.run-*` sind gebaut (architecture/123, 125, 128), native Sessions melden `session.run-finished`. `autopilot.run-*` gibt es nicht, `agent.run-*` für native Sessions ist geparkt ([native-agent-sessions/101](../native-agent-sessions/issues/101-laeufe-nativer-sessions-als-ereignisse.md)).
- **H5 Messen vor Ändern:** angenommen mit Stufe (Leitidee 5). Empfehlung, bis [harness-evaluation/01](../harness-evaluation/issues/01-wiederholbare-tickets-als-pruefstand.md) einen Prüfstand liefert; danach Regel in `AGENTS.md` für ausgelieferte Vorlagen und Skills. Bis dahin gilt die Regel des Skills [improve-value-stream](../../.claude/skills/improve-value-stream/SKILL.md) (abgeleitet am 23. Dezember 2026): Jede Änderung nennt die Zahl oder Beobachtung, an der man ihre Wirkung sieht, und das Datum dafür.
- **H6 Bausteine:** Die Tabelle B1–B15 der [Recherche](research/freehand/uebernahme.md#übernahme-je-baustein) gilt mit Ebene und Urteil. B7 zeigt auf den einen Katalog (H4) statt auf ein eigenes Format mit `schema: 1`.
- **H7 Begriff:** „Harness“ ist ein interner Begriff im `GLOSSARY.md`, nie in der Oberfläche.
- **H8 Epic:** Zum Epic gehören `laufgrenzen`, `agentenwerkzeuge`, `harness-evaluation`, `session-templates`, `agents-actors-and-personas` und `dreaming-and-agentic-improvement` (die letzten beiden kamen aus „Agentic Development“). Der Autopilot (`always-on-agents`) gehört seit PR #266 zum eigenen Epic „Autopilot“; entschieden am 20. Dezember 2026, ersetzt die Zuordnung vom 18. Dezember.
  - **Ersetzt durch die Entscheidung des Nutzers vom 23. Dezember 2026:** Das Epic „Agent Harness“ ist aufgelöst, weil seine Themen inzwischen meist andere Besitzer haben. Dieser Bereich bleibt als Ort der Grundsätze H1 bis H7. `laufgrenzen` gehört zum Epic „Autopilot“, `agent-harness`, `agentenwerkzeuge` und `harness-evaluation` gehören zu „Agentic Development“, `agents-actors-and-personas`, `dreaming-and-agentic-improvement` und `session-templates` stehen wieder wie vor diesem Epic.

## Leitidee

Der Harness soll so leicht wie möglich sein. FreeHand zeigt mit eigenen Messungen: Starke Modelle arbeiten besser und günstiger, wenn der Harness den Lösungsweg nicht vorgibt. Dazu bekommen sie eine Shell, ihren eigenen Kontext und einen Zähler. Schwächeren Modellen hilft Vorgabe dagegen. Für Minimap heißt das:

1. **Rund um die Schleife, nie in ihr.** Minimap baut keine eigene Agentenschleife für Code-Arbeit, setzt keine Hooks ein und ändert die Konfiguration der Anbieter nicht (`PRODUCT.md`). Bewusste Ausnahme auf Ebene M ist Ollama: Minimap ist dort die Laufzeit und führt Modellaufruf, Werkzeuge, Freigaben und Verlauf im Hauptprozess ([ADR 0029](../../docs/adr/0029-ollama-als-eigener-anbieter.md)). Für Claude Code, Codex und Gemini gilt die Leitidee unverändert.
2. **Wählen statt Lenken.** Ein Behavior Tree (M2) oder einfache Regeln wählen an den Entscheidungspunkten eines Laufs (begonnen, wartet, beendet) den nächsten Auftrag: Auftrag, Agent, Rolle, Ausschnitt, Grenzen und Zeitpunkt. Grenzen setzen sie nur enger, als die Person sie vorgegeben hat; das gilt auch für den Rechtemodus des Autopiloten. Es bindet das Verhaltensmodell, nicht die Person. Wie der Auftrag gelöst wird, entscheidet das Modell. Freigaben, Antworten auf offene Fragen eines Laufs, Inhalte eines Turns und das Anwenden von Vorschlägen gehören nicht zum Aktionsraum. Das Mini-Brain eines Minimap-Agenten führt dazu lesende Operationen und Antworten aus Vorlagen selbst aus und Wirkungen bis zur erteilten Stufe (M4). Das Verhaltensmodell greift nie in einen Lauf ein; bei einem Zielwechsel darf es einen Stopp vorschlagen, den die Person bestätigt. Im Lauf greift nur die Person ein (Lenken, Einreihen, Unterbrechen, Stopp, Widerruf); den Widerruf setzt der Rechtebesitzer im Host durch ([02](issues/02-waehlen-statt-lenken.md)).
3. **Daten statt Code.** Profile, Verhaltensbäume, Grenzen und Vorlagen sind Dateien mit Schema. Aus Projektdateien wird kein Code ausgeführt.
4. **Eine Sprache für Läufe.** Autopilot, Workflows, Agentenaufträge und Arbeitsstände melden ihre Läufe über den einen Ereigniskatalog mit gemeinsamer Grundform (H4). Die Journale der Bereiche bleiben die Quelle der Wahrheit. Gebaut ist das für Workflows ([03](issues/03-gemeinsame-laufereignisse.md)).
5. **Messen vor Ändern.** Wer ändert, was das Modell sieht (Vorlagen, Skills, `AGENTS.md`, Verhaltensregeln), legt einen wiederholbaren Vergleich vor ([Harness-Prüfstand](../harness-evaluation/spec.md)).

## Ebenen

| Ebene | Was Minimap steuert |
|---|---|
| **T** · Terminal-Session | Nur die erste Nachricht, Session-Vorlagen und Repo-Dateien |
| **N** · native Session | Was der Anbietervertrag erlaubt: Start, Freigaben, Unterbrechen, Kontextübergabe |
| **M** · eigener Modellaufruf | Prompt, Werkzeuge, Kontext und Grenzen vollständig (Interview, Konsultation; seit ADR 0029 auch die Schleife der Ollama-Sessions) |
| **H** · Host | Board, Worktrees, Aufträge, Beobachtung, Journal, Freigaben, Kosten |

Jeder Harness-Baustein nennt seine Ebene. Hat ein Baustein keine Ebene, ist er für Minimap nicht übernehmbar.

## Der Harness heute, verteilt

Die Tabelle ordnet zu, wer am 23. Dezember 2026 zuständig ist.

| Harness-Anliegen | Heute zuständig | Lücke |
|---|---|---|
| Steuerung durch den Menschen: Lenken, Einreihen, Unterbrechen, Bezüge | Composer: [NativeComposer](../../src/renderer/src/components/sessions/NativeComposer.vue), G8–G10 und G27 sowie [57](../agents-actors-and-personas/issues/57-profil-composer.md) in agents-actors-and-personas, Board-Chat in Draft-PR #79 | Rücknahme nach Shell-Befehlen und nach einem Neustart, siehe [08](issues/08-ruecknahme-je-turn.md) |
| Was das Modell auf Ebene T sieht | [session-templates](../session-templates/spec.md), [always-on-agents/05](../always-on-agents/issues/05-vorlagen-fuer-den-autopilot.md), Skills und `AGENTS.md` im Repo | keine Messung, siehe [harness-evaluation](../harness-evaluation/spec.md) |
| Auftrag, Versuch, Wirkung, Wiederanlauf | [agents-actors-and-personas](../agents-actors-and-personas/specs/agent-runtime.md) 54–56, für Minimap-Agenten das eigene Modul aus [M1](../agents-actors-and-personas/specs/minimap-agenten.md) | Laufzeit noch nicht gebaut |
| Verhaltensmodell (Mini-Brain, Behavior Tree) | [agents-actors-and-personas](../agents-actors-and-personas/specs/minimap-agenten.md) M2 und M4, Spike [70](../agents-actors-and-personas/issues/70-spike-takt-und-nachspielen.md) | noch nicht gebaut |
| Unbeaufsichtigtes Abarbeiten | [always-on-agents](../always-on-agents/spec.md) (Autopilot, Epic „Autopilot“) | — |
| Grenzen je Lauf | Autopilot: Zeitgrenze ([laufgrenzen/05](../laufgrenzen/issues/05-zeitgrenze-fuer-autopilot-laeufe.md)); Workflows: Budget je Knoten und Lauf ([workflows/14](../workflows/issues/14-lokale-rechte-kosten-und-geheimnisse.md)); Agent-Inbox: Zustellgrenzen; Aufträge: [agents-actors-and-personas/48](../agents-actors-and-personas/issues/48-auftragsgrenzen.md); Delegation: Budget je Freigabe (#111) | Terminal-Sessions ohne Grenze, siehe [laufgrenzen](../laufgrenzen/spec.md) |
| Last auf dem Rechner | [infrastructure/27](../infrastructure/issues/27-pruefschleife-nacharbeit.md), `MINIMAP_TEST_WORKERS`, Ressourcenbudget in `AGENTS.md` | keine: bleibt bei infrastructure/27 wie in [laufgrenzen](../laufgrenzen/spec.md#zuständigkeit); der Autopilot prüft vor einem Start keine freie Last, es reicht die Gleichzeitigkeit (Q8), entschieden am 2026-12-20 in [09](issues/09-last-auf-dem-rechner.md) |
| Abläufe mit Menschen und Agenten | [workflows](../workflows/spec.md) 12, 14, 24 | Journal je Bereich |
| Anbieter, Verträge, Verbrauch | [agent-providers](../agent-providers/spec.md), [native-agent-sessions](../native-agent-sessions/spec.md) | — |
| Kontext und Gedächtnis über Sessions hinweg | [native-agent-sessions](../native-agent-sessions/spec.md) M15 (#100, gemergt) | — |
| Kosten und Zähler für Menschen | [kosten](../kosten/spec.md), M15 ([ADR 0031](../../docs/adr/0031-kontext-und-verdichtung.md)), Verlauf je Session aus #324 ([Doku](../../docs/harness-details.md)) | Zähler für das Modell nur auf N und M |
| Verbesserung aus eigener Arbeit | [dreaming-and-agentic-improvement](../dreaming-and-agentic-improvement/spec.md) | keine Messung, siehe [harness-evaluation](../harness-evaluation/spec.md) |
| Ereignisse und Journal | ein Katalog mit Journal ([ADR 0027](../../docs/adr/0027-ereignisse-als-typisierter-strom-mit-journal.md), [ADR 0033](../../docs/adr/0033-ereignisse-gehoeren-ihrer-erweiterung.md)); Laufjournale je Bereich | der Autopilot meldet seine Läufe nicht, siehe [03](issues/03-gemeinsame-laufereignisse.md) |
| Werkzeuge für Agenten (MCP) | [agenten-zugriff](../agenten-zugriff/spec.md): ein Server `minimap`, Werkzeuge als Operationen des Katalogs ([ADR 0034](../../docs/adr/0034-agenten-api-nach-anwendungsfaellen.md), [ADR 0047](../../docs/adr/0047-ein-server-minimap-fuer-agenten-api-und-interaktionen.md)) | Werkzeuge, die Agenten selbst bauen, siehe [agentenwerkzeuge/02](../agentenwerkzeuge/issues/02-rechte-eines-werkzeugs-grillen.md) |

### Für Ollama: die eigene Schleife

Stand 19. Dezember 2026, PR #126 (gemergt am 20. Dezember 2026). Weil Minimap hier die Schleife besitzt, liegen Anliegen, die bei fremden Laufzeiten beim Anbieter liegen, bei [ollama-integration](../ollama-integration/spec.md). Die Harness-Bereiche behalten die gemeinsame Linie (Begriffe, Wörter, Rechteregel). Ollama ist nur als nativer Chat registriert, nicht in `AGENT_PROVIDER_IDS` (G29).

| Harness-Anliegen | Für Ollama zuständig | Gebaut |
|---|---|---|
| Steuerung durch den Menschen | ollama-integration (Schleife), Composer unverändert | Unterbrechen nach G16: Stream endet, offene Freigaben gelten als abgelehnt, ein begonnenes Werkzeug endet noch (`src/main/adapters/ollama/conversation.ts:209`) |
| Was das Modell sieht | ollama-integration; Messung bei [harness-evaluation](../harness-evaluation/spec.md) | Kurzer eingebauter Systemprompt plus gekürzte `AGENTS.md`, nie `CLAUDE.md` (G17, G36, `src/main/adapters/ollama/prompt.ts:37`) |
| Auftrag, Versuch, Wirkung, Wiederanlauf | agents-actors-and-personas | Noch kein `AgentTurns` für Ollama ([ollama-integration/14](../ollama-integration/issues/14-inbox-und-autopilot.md)) |
| Verhaltensmodell | agents-actors-and-personas | H2 nennt für die eigene Schleife keine Ausnahme |
| Unbeaufsichtigtes Abarbeiten | always-on-agents | Autopilot startet keine Ollama-Läufe (G29, [ollama-integration/14](../ollama-integration/issues/14-inbox-und-autopilot.md)) |
| Grenzen je Lauf | gebaut in ollama-integration, Begriffe bei [laufgrenzen](../laufgrenzen/spec.md) | Schrittgrenze 25 Werkzeugaufrufe (G27, `STEP_LIMIT` in `src/main/adapters/ollama/run.ts:27`); „Kontext voll“ beendet den Lauf (G7, G33, `run.ts:240–243`); keine Zeit- oder Kostengrenze je Lauf, nur eine Ruhefrist von 5 Minuten ohne Daten im Stream (`IDLE_TIMEOUT_MS`, `src/main/adapters/ollama/chat-stream.ts:21`) |
| Last auf dem Rechner | ollama-integration | Absturz des Servers ohne Wiederholung, Wort „Ollama abgestürzt (vermutlich zu wenig Speicher)“ (G18) |
| Anbieter, Verträge, Verbrauch | ollama-integration, [ADR 0029](../../docs/adr/0029-ollama-als-eigener-anbieter.md) | `src/main/adapters/ollama/`; Tokens je Lauf, Kosten „lokal“ (G21, G32, [ollama-integration/17](../ollama-integration/issues/17-tokens-in-summen-je-ticket.md)) |
| Kontext und Gedächtnis | ollama-integration | Voller Modellkontext je Gespräch in `ollama/<threadId>.json` unter den App-Daten (G10, `src/main/adapters/ollama/context-store.ts:2`) |
| Werkzeuge für Agenten | ollama-integration (Register der eigenen Schleife), Katalog der Agenten-API für Minimaps eigene (ADR 0034) | Werkzeugregister mit geschlossenen Quellen (G8, G28, `src/main/local-agent/registry.ts`); Minimaps Werkzeuge direkt im Prozess statt über einen stdio-Server ([ollama-integration/10](../ollama-integration/issues/10-minimap-mcp-werkzeuge.md)) |
| Freigaben | ollama-integration im gemeinsamen Freigabeweg | Schreiben mit Diff (G3), fremde MCP-Werkzeuge fragen immer (G13), „Für diese Session erlauben“ je Werkzeug, nie gespeichert (G15, G35, `src/main/sessions/native-answers.ts:20`) |
| Umgebung und Isolation | ollama-integration (Arbeitsordner), [laufgrenzen/02](../laufgrenzen/issues/02-umgebung-und-isolation.md) (Umgebung) | Eigene Werkzeuge nur im Arbeitsordner (G4); fremde MCP-Server laufen mit den Rechten des Nutzers (G38) |
| Ereignisse und Journal | [03](issues/03-gemeinsame-laufereignisse.md) | nicht eigens geprüft |

Das Studio-Werkzeug `report_result` ist verdrahtet, aber erst erreichbar, wenn das Studio Ollama-Sessions startet ([ollama-integration/18](../ollama-integration/issues/18-studio-freigabe-im-prozess.md), [19](../ollama-integration/issues/19-studio-startet-ollama.md), nach design-studio/23; G38).

## Seither entschieden

Stand 23. Dezember 2026. #49, #75, #100, #111, #126 und #280 sind gemergt; #61, #72 und #79 sind offene Entwürfe.

Vom Nutzer entschieden:

- **Minimap-Agenten M1–M11** (20. Dezember, [Entwurf](../agents-actors-and-personas/specs/minimap-agenten.md)): Wo sie diesem Bereich widersprechen, gelten sie. Eingearbeitet in H1 und H2. M1 gibt Minimap-Agenten ein eigenes Modul (`src/shared/agents/`, `src/main/agents/`). Einen gemeinsamen Laufzeitkern und `src/main/harness` gibt es weiter nicht ([04](issues/04-gemeinsame-bausteine.md)).
- **Agent-Runtime und Harness** (24. Dezember, [Zielarchitektur](../architecture/specs/zielarchitektur.md#agent-runtime-und-harness) E25 bis E33): ein Modul mit zwei Ebenen. Die obere führt Agenten, die untere jeden Lauf zum Modell, auch die Läufe von Composer, Workflows und Autopilot. Das ersetzt „kein gemeinsamer Laufzeitkern“ (Ticket 04) und M1. Nichts davon ist gebaut; Tickets folgen nach einem eigenen Grilling.
- **Agenten-API** (20. Dezember, [ADR 0034](../../docs/adr/0034-agenten-api-nach-anwendungsfaellen.md)) und **ein Server `minimap`** (22. Dezember, [ADR 0047](../../docs/adr/0047-ein-server-minimap-fuer-agenten-api-und-interaktionen.md)): Damit ist die Frage nach einem Register für Minimaps eigene Werkzeuge beantwortet.
- **Native Claude-Sessions ohne `--safe-mode`** (21. Dezember, [agenten-zugriff/11](../agenten-zugriff/issues/11-native-sessions-blick-und-werkzeuge.md)): nur noch eine Einstellung, ab Werk aus.
- **Epic aufgelöst** (23. Dezember, H8). Agenten sollen eigene Werkzeuge bauen können; das bleibt als [eine offene Frage](../agentenwerkzeuge/issues/02-rechte-eines-werkzeugs-grillen.md).
- **H7 bleibt** (23. Dezember): Die Seite „Harness-Details“ aus #324 bekommt einen anderen Namen ([native-agent-sessions/102](../native-agent-sessions/issues/102-seite-harness-details-umbenennen.md)).

Daraus abgeleitet:

- **Ereignisse:** Der Katalog aus ADR 0027 und 0033 steht, Workflows nutzen ihn (H4).
- **Gemeinsame Bausteine:** Zustellung genau einmal und der Ticket-Anspruch sind gebaut ([agent-inbox/59](../agent-inbox/issues/59-gemeinsame-funktion-fuer-zustellung-genau-einmal.md), [workflows/28](../workflows/issues/28-ein-ticket-anspruch-fuer-autopilot-und-workflow-ausloeser.md)). Die Bestätigung bleibt die der Workflows ([workflows/27](../workflows/issues/27-gemeinsames-schema-fuer-bestaetigung.md)). Kontextpaket und Identität sind zurückgestellt ([agent-inbox/58](../agent-inbox/issues/58-gemeinsames-schema-fuer-kontextpaket.md), [agents-actors-and-personas/68](../agents-actors-and-personas/issues/68-gemeinsames-schema-fuer-identitaet.md)).

## Offene Fragen

- 2026-12-19: Gelten die Wörter der Laufgrenzen (*an Grenze gestoppt* mit Art der Grenze, [laufgrenzen/03](../laufgrenzen/issues/03-laufende-zaehlen.md)) auch für „Schrittgrenze erreicht“ und „Kontext voll“ der Ollama-Schleife, oder bleiben das eigene Wörter des Anbieters?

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
- 05 · verschoben nach [agentenwerkzeuge/03](../agentenwerkzeuge/issues/03-werkzeugregister.md) (entfällt)
- [06 · FreeHand als Anbieter über ACP](issues/06-freehand-als-anbieter.md) (nicht im Umfang)
- [07 · Das Problem außerhalb des Teams prüfen](issues/07-problem-ausserhalb-des-teams.md)
- [08 · Rücknahme je Turn](issues/08-ruecknahme-je-turn.md) (nur noch der Rest, zuständig native-agent-sessions)
- [09 · Last auf dem Rechner: Zuständigkeit](issues/09-last-auf-dem-rechner.md) (entschieden: bleibt bei infrastructure/27, keine Lastprüfung vor dem Start)

Verwandte Bereiche: [Autopilot](../always-on-agents/spec.md), [Laufgrenzen und Isolation](../laufgrenzen/spec.md), [Werkzeuge von Agenten](../agentenwerkzeuge/spec.md), [Harness-Prüfstand](../harness-evaluation/spec.md).
