# Gemeinsame Bausteine aus den Draft-PRs

Ergebnis zu [agent-harness/04](../../issues/04-gemeinsame-bausteine.md), Stand 19. Dezember 2026. Gelesen aus `origin/main` (873ceb6f0) und den Branches der PRs, ohne Code zu ändern. Die Recherche ITER-01 mit EXP-03 lag in diesem Worktree nicht vor (`docs/research/feature-research/agent-harness/` ist nicht versioniert); das Urteil je Abweichung folgt der Frage aus dem Ticket.

## Stand der PRs

| PR | Titel (kurz) | Stand am 19.12.2026 | Branch |
|---|---|---|---|
| #49 | Erweiterungen, Ereignisse, MCP-Werkzeuge | **gemergt** am 18.12.2026 | `minimap/session-5704` |
| #61 | Todos mit Inbox-Assistent | Draft, offen (zuletzt 15.12.) | `worktree-user-tasks` |
| #72 | Multiplayer | Draft, offen (zuletzt 15.12.) | `codex/minimap-multiplayer` |
| #75 | Agent Driven Interactions | Draft, offen (zuletzt 18.12.) | `codex/agent-driven-interactions` |
| #79 | Whiteboards | Draft, offen (zuletzt 18.12.) | `codex/whiteboards` |
| #100 | M15 Arbeitsstände | Draft, offen (zuletzt 19.12.) | `codex/m15-arbeitsstand` |
| #111 | Session-Kommunikation | **gemergt** am 18.12.2026 | `codex/session-kommunikation` |

Alle sieben haben denselben Verantwortlichen. `spec.md` des Bereichs nennt #49 und #111 noch als Draft.

## 1. Baustein → PR und Datei → Abweichung

Pfade unter `.scratch/` relativ zum Branch des PRs; „main“ heißt Code auf `origin/main`.

### A. Vorschlag und Bestätigung mit erneuter Prüfung

| PR / Ort | Datei | Fassung |
|---|---|---|
| main, Workflows | `src/main/workflows/policy/index.ts` (`current`, `check`, `verify`), `src/shared/workflows/effects.ts` | Freigabe als Schlüssel je Datei (`grants`), vor der Wirkung zweimal geprüft: Lauf, Revision, Aufruf, Definition. Gründe aus geschlossener Menge: `stale`, `changed`, `denied`, `target`, `budget`, `duplicate` |
| main, Dateien | Port `files.update(…, { expect })` | `expect` = Version oder `absent`; ohne `expect` bei Erweiterungen abgewiesen (#49, `expect-required`) |
| #100 | `docs/adr/0028-revisionen-und-loeschung.md`, `0029-freigaben-und-herkunft.md`, `issues/61-agentenbeitraege.md`, `docs/arbeitsstaende-austausch.md` | Vorschlag ist eigener Beitrag mit Basisrevision; Annahme prüft Identität, Rechte, Lebenszyklus, Basis und Eintrags-IDs in einer Transaktion. „Auswahl, Bestätigung und Übermittlung sind getrennte Vorgänge.“ Vorschau bindet Prüfsumme |
| #75 | `specs/vertrag.md`, `specs/sicherheit.md` | Antwort an `version` gebunden; `update_interaction` mit `baseVersion`, `close_interaction` mit `revision`, sonst `conflict`. Freigabe einmalig (atomar verbraucht) oder bis Widerruf. „Programmatische Aufrufe ohne Freigabe erzeugen höchstens einen Vorschlag.“ |
| #79 | `.scratch/whiteboard-canvas/spec.md` (E34, E36), Tickets C05, C06, C29 | Vorschlag am Bezugsobjekt, Übernahme prüft IDs, Rechte und Stand erneut, „Neu prüfen“ führt zur Kontextwahl. Jede Aktion an Ticket, Datei, Session einzeln bestätigt. Kein Feldname für Revision |
| #111 (main) | `src/main/sessions/mail-delivery.ts` `send()`, `mail-grants.ts` `current()` | Freigabe je Session, vor jedem Start erneut: Erlaubnis, Konto (`wrong-account`), Ablauf, Besitzer. Freigabe nur im Speicher (`Map`), endet mit der App |
| #61 | `specs/umsetzung.md` Q21, Q22; Issue 31 | Vorschlag nur als Entwurf in leere Eingabe, kein automatischer Versand; erneute Prüfung an die Inbox-Regeln delegiert |
| #72 | `.scratch/teamuebergaben/spec.md:11` | Nur Vorschau vor dem Senden; erneute Prüfung nicht spezifiziert |
| Inbox (main) | `.scratch/agent-inbox/spec.md:314`, Issue 29 | Zusteller prüft Rechte, Pausen, Profil, Anbieter erneut; Profil-Fingerabdruck lokal bestätigt; sonst bewusst ohne Freigabe je Nachricht (Q3) |

**Abweichung:** Fünf Fassungen derselben Regel „gebunden an Ziel und Stand, vor der Wirkung neu prüfen“, mit drei Namen für den Stand (`revision`, `version`/`baseVersion`, Basisrevision) und drei Lebensdauern der Freigabe (einmalig, bis Widerruf, 8 h im Speicher). Gründe heißen `stale`/`changed` (Workflows), `conflict` (#75), ungenannt (#79, #100).

### B. Ausgewähltes Kontextpaket

| PR / Ort | Datei | Fassung |
|---|---|---|
| #100 | GLOSSARY-Diff **Grundkontext**, `issues/58-aktivierung.md`, `59-sessionuebergabe.md`, Review „Übernahmebeleg“ | Bestätigte Auswahl (Ziel, Prioritäten, Entscheidungen, offene Aufgaben, Kurzfortschritt), einmal mit dem ersten Auftrag gesendet, „keine stillschweigende Übertragung von Konto, Rechten oder Gesprächsdetails“; Beleg mit Quelle, Version, Einträgen, Ziel, Zustand |
| #111 (main) | `session-kommunikation.md:64`, `mail-journal.ts` `question()`, `synthesis()` | Ziel erhält nur Frage, eigene Rolle, ausgewählten Kontext; `references: []`, Profil `read-only`; Antworten auf 3600 Zeichen gekürzt |
| #61 | `specs/umsetzung.md` Q22, Issue 31 | Titel, Beschreibung, offene Schritte, Plan, Verknüpfung des Todos; relative Pfade nur per Einstellung; keine Dateiinhalte, keine absoluten Pfade; „für genau diese Nachricht festgehalten“ |
| #79 | E33, E36, C31, C05, `specs/produktstudio.md` | Sichtbarer, prüfbarer Umfang je Beitrag; Rahmen umfasst Inhalt, Kante beide Enden; keine Sitzung, Schlüssel oder Freigaben in Kopien |
| #75 | Quick-Typ `handoff` (`specs/mcp/README.md`), `vertrag.md` `scope` | `result`, `next`, `owner`, `open`; Quiz-Freigabe `aggregate`/`selected`; kein eigenes Paket |
| #72 | `.scratch/teamuebergaben/spec.md:11–17` | Commit, Testergebnisse, Frage; ohne Zugriff auf die Session |
| Inbox (main) | `.scratch/agent-inbox/spec.md:242, 315, 358` | `handoff`: Ziel, Quelle, Entscheidungen, Artefakte, offene Fragen, nächste Aktion; Kontext höchstens 50 Nachrichten / 64 KiB |
| #49 | – | nicht spezifiziert; Ereignisse tragen nur IDs |

**Abweichung:** Sieben Inhaltslisten. Einig sind alle in der Ausschlussliste (keine Session, kein Konto, keine Rechte, keine absoluten Pfade); verschieden sind Felder, Versionsbezug (nur #100 und #79) und Grenze (nur Inbox 64 KiB, #111 3600 Zeichen für Antworten).

### C. Zustellung genau einmal

| PR / Ort | Datei | Schlüssel und Regel |
|---|---|---|
| Inbox (main) | `src/main/agent-inbox/claim-ledger.ts`, `claims.ts:229–232`, `delivery-journal.ts`, Port `src/main/ports/inbox-journal.ts` | `(environment, message, recipient)`; gleiche ID + gleicher Fingerabdruck = No-op, sonst Konflikt; Lease mit `claimId`, `expiresAt`; Journal mit sha256-Kette |
| #111 (main) | `src/main/sessions/native-mail.ts:104–115`, `mail-grants.ts` `send()`, `mail-journal.ts` `reconcile()`, `src/shared/sessions/native-mail.ts` `mailTurnId`; Tickets `46-nachrichtenvertrag`, `52-ruecklauf`, `53-council` | eigenes Journal; `[runId, callId]` und Nachrichten-ID; gleiche Anfrage = gleicher Beleg, sonst `invalid-input`; Abgleich über `commandId`, sonst `unclear`; Ergebnis genau einmal, Council stellt an erfolgreiche Ziele nicht erneut zu |
| main, Workflows | `src/main/workflows/policy/ledger.ts` `conflict` | `(runId, invocationId, revision)` → `duplicate`; Auslöser reservieren Ereignisse mit `nonce` vor dem Start (`triggers/index.ts`) |
| main, Workflows → Inbox | `src/main/ipc/plugins/contributions.ts` `agentDelivery`, `src/main/app/workflow-actors.ts` | Workflow stellt über den Beitrag der Inbox zu: `{ ok, threadId } \| { failure: 'uncertain' }` |
| #49 (main) | `docs/adr/0027-ereignisse-als-typisierter-strom-mit-journal.md`, `docs/ereignisse.md` | Ereignis-ID = Cursor, JSONL-Journal, `since(cursor)`, `ack`; mindestens einmal mit Nachholen, kein Schlüssel für Befehle |
| #75 | `specs/vertrag.md`, `specs/architektur.md` Schritt 4–5 | `requestKey` je Umgebung, Principal, Session, Werkzeug; Outbox `(eventId, recipient)`; `ackThrough`; ausdrücklich keine Garantie für einmalige Verarbeitung beim fremden Agenten |
| #100 | ADR 0028, Issues `50-revisionen`, `59-sessionuebergabe`, `62-ereignisse` | Vorgangs-ID: gleich + gleicher Inhalt = vorhandenes Ergebnis, sonst abgewiesen; Fehler nach dem Schreiben führt zum Abgleich; kein Cursor |
| #79 | Ticket C32 | „Ereignisse pro Lauf und Ziel deduplizieren“; Mechanismus nicht spezifiziert, Zustellung über die vorhandene Inbox |
| #61 | Issues 30, 31 | „Erste Publikation bindet genau einen Thread … Idempotenz der Inbox nutzen.“ |

**Abweichung:** Die Regel „gleiche ID und gleicher Inhalt ergeben denselben Beleg, abweichender Inhalt ist ein Konflikt“ steht viermal im Code oder Plan (Inbox, #111, Workflows, #100) und dreimal als Absicht (#75, #79, #61), mit vier Antwortwörtern (No-op/Konflikt, `invalid-input`, `duplicate`, `conflict`). #49 ist ein anderer Baustein (Strom mit Cursor, mindestens einmal) und gehört zu [03](../../issues/03-gemeinsame-laufereignisse.md).

### D. Trennung von Agent, Rolle, Anbieter-Session und Konto

| PR / Ort | Datei | Fassung |
|---|---|---|
| Inbox (main) | `.scratch/agent-inbox/spec.md` Q8/Q15, Z. 88, 120, 124; `src/main/adapters/app-data/inbox-identity.ts`, `src/shared/agent-inbox/access.ts` | Agent = Profil `.minimap/agents/<id>.md` mit Rolle; Run mit Anbieter-Session-ID; kein Konto bei Minimap |
| #111 (main) | `src/shared/sessions/native-mail.ts`, `mail-grants.ts` `assignment()` | `actor: 'human' \| 'agent'`; neue Session mit `providerId`, `accountId`, `folder`, `model`, `role?`; muss Anbieter, Konto, Ordner der Quelle haben |
| #100 | `docs/adr/0029-freigaben-und-herkunft.md`, ADR 0027, Issue 69 | „Session, Anbieterinstanz, Agent und Konto werden getrennt geprüft“; Rolle je Session; kein Persona-Begriff |
| #79 | `.scratch/whiteboard-canvas/specs/produktstudio.md:30`, C29 | „Actor, Rolle, Persona, Simulation und Provider-Sitzung sind getrennt.“ Konto nicht spezifiziert |
| #75 | `specs/architektur.md` Schritt 1, Ticket 02, Q29, Q74 | Principal (`claude`) + Umgebung + Session; Konto nur für Codex (Ticket 25); Rolle nicht spezifiziert |
| #61, #72, #49 | – | #61 delegiert an Inbox-Profile; #72 nur „ohne Konto“; #49 nur Absender von Ereignissen |

**Abweichung:** Fünf Zerlegungen mit verschiedenen Achsen. Ein Konto führen #111 (`accountId`) und #100 (ADR 0029 prüft es getrennt); die Inbox nutzt nur die Anmeldung des Nutzers, #75 ein isoliertes Konto nur für Codex, #79 keines. #79 hat Persona und Simulation, sonst niemand; #75 nennt den Agenten Principal. Kein Schema in `src/shared` ist allen gemeinsam.

### E. Ein Ticket belegen

Drei verschiedene Dinge heißen heute „claim“; nur das erste ist das Belegen eines Tickets.

| Bedeutung | Ort | Fassung |
|---|---|---|
| Ticket belegen | `src/shared/autopilot/queue.ts` `ticketClaim`, `src/main/autopilot/start-ticket.ts:392` mit `reserveAutomaticFolder` (`src/main/app/autopilot-parts.ts`) | Autopilot: Ticket gehalten, wenn eine verknüpfte oder im Worktree lebende Session es hält; Start reserviert den Ordner |
| Ticket belegen | `src/main/workflows/triggers/sources.ts`, `triggers/index.ts` | Workflow-Auslöser feuert bei `ready-for-agent`, reserviert das Ereignis (`nonce`), fragt weder `ticketClaim` noch die Ordnerreservierung |
| Ticket belegen | `docs/agents/issue-tracker.md` (Wayfinding) | `**Status:** claimed` von Hand |
| Ticket belegen | #72 `.scratch/teamboard/spec.md:11–17` | Belegung über Rechner, Autopilot weicht aus; Lock oder Lease offen |
| Ticket belegen | #100 D12, Issue 76; ADR 0028 | ein Schreibziel je Session; gleiches Ticket in zwei Arbeitsständen zählt je Stand einmal; globale Sperre abgelehnt |
| Zustellung belegen | Inbox `claims.ts` `reserve()` | Lease je Empfänger mit `claimId`, `expiresAt`, `busy` |
| Wirkung/Budget belegen | Workflows `ledger.ts` `claim()` | Eintrag je Aufruf gegen Budget und Duplikat |
| – | #75, #79, #61, #111, #49 | nicht spezifiziert (#79, #75: „kein zweiter schreibender Prozess“) |

**Abweichung:** Vier Wege, ein Ticket als belegt zu sehen, die einander nicht kennen. Daraus folgt workflows/24.

## 2. Bekannte Abweichungen mit Urteil

| # | Ticket | Fassungen | Urteil |
|---|---|---|---|
| 1 | always-on-agents/13 (Stand `ready-for-agent`, `stage: verify`) | Dialog „Session starten“ und Autopilot wählten verschieden | **Durch eine gemeinsame Funktion in einem Bereich geschlossen**: `preferredOf` und `ticketWorktreeAmong` in `src/shared/git/worktree-preselect.ts` (Commit `219fb82f`). Vorbild für alle übrigen |
| 2 | always-on-agents/17 (Stand `needs-info`) | `preselectWorktree` filtert `missing` und `merged` (`selectable`); `ticketWorktree` in `src/main/git/ticket-worktree.ts` liefert nur `null` oder `missing`, nie `merged` | **Gemeinsame Funktion in einem Bereich genügt**, nach der offenen Entscheidung von 17: `ticketWorktree` reicht den Zustand `merged` mit, `ticketWorktreeAmong` filtert wie `existingOf`, der Autopilot hält mit eigenem Haltegrund. Bleibt im Bereich always-on-agents |
| 3 | workflows/24 (Stand `needs-triage`) | Autopilot: `ticketClaim` + Ordnerreservierung `reserveAutomaticFolder` (reserviert einen Ordner für einen Schreiber, kein Ticket; der Zusammenbau `src/main/app/autopilot-parts.ts` reicht sie als `claimAutomationFolder` hinein); Workflows: Auslöser auf `ready-for-agent` mit Reservierung je Ereignis (`nonce`) | **Bereichsübergreifende Änderung nötig**: Die Regel „wer hält das Ticket“ lässt sich als reine Funktion teilen, aber „höchstens einmal“ braucht eine Reservierung je Ticket, die beide bekommen. Nach `.fallowrc.main.jsonc` importieren sich `autopilot` (darf `sessions`, `workflow`) und `workflows` (darf `providers`) nicht gegenseitig; der Weg ist ein Anschluss, den der Zusammenbau beiden einsetzt, wie heute `claimAutomationFolder`. Betrifft always-on-agents, workflows und den Zusammenbau |
| 4 | Drei Budgetmodelle | Workflows: Kosten und Tokens je Lauf und Knoten, Schätzung gegen Messung (`ledger.ts` `fits`), gespeichert in `APP_FILES.workflowPolicy`. Inbox: Grenzen je Kausalkette, 8 Aktivierungen, 4 Hops, 30 min Kette, 10 min Turn, 2 parallel, ausdrücklich keine Kosten (`src/shared/agent-inbox/delivery.ts:64–71`, Spec Z. 358). #111: Aktionen je Freigabe, 10 Aktionen, 3 neue Sessions, 2 parallel, 8 h, nur im Speicher (`mail-grants.ts:83, 91, 119`, `mail-queue.ts:186`) | **Bereichsübergreifende Entscheidung nötig**, keine gemeinsame Funktion: Die Einheiten (Geld/Tokens, Aktivierungen, Aktionen) messen Verschiedenes. Zuständig ist [laufgrenzen/01](../../../laufgrenzen/issues/01-grenzen-je-ebene.md). Gemeinsam ist nur das Reservierungsmuster (atomar reservieren, nur bei sicher nicht erfolgtem Start freigeben, bei Unklarheit halten) |

Neu gefunden und mitgezählt (aus Abschnitt 1): A (fünf Fassungen), B (sieben Inhaltslisten), C (vier Antwortwörter für dieselbe Regel), D (fünf Zerlegungen). Davon schließt je eine gemeinsame Funktion oder ein Schema in `src/shared` A, B, C und D, sobald die offenen PRs vor dem Bau darauf zeigen; die beiden gemergten (#49, #111) brauchen dafür je ein Folgeticket.

## 3. Empfehlung je Baustein

Grundlage: `docs/architecture.md` auf `origin/main` (Entscheidung in `src/shared`, Ports nur für Fremdes oder Langsames, Funktionen nur über `index.ts` in fester Ordnung) und `.fallowrc.main.jsonc`. Unter den Funktionen `sessions`, `workflows`, `autopilot`, `agent-inbox` gibt es keinen Ordner, den alle importieren dürfen (`agent-inbox` darf nur `agent-profiles`). Ein gemeinsamer Anschluss im Hauptprozess ist deshalb nur über den Zusammenbau oder einen vorhandenen Weg möglich (Beitrag `agentDelivery`, eingesetzte Reservierung wie `claimAutomationFolder`). `src/shared/agent-inbox/` liegt in der allgemeinen Zone `shared` und ist vom Kern importierbar; die Daten der Kern-Erweiterung unter `src/shared/plugins/inbox/` sind es nicht. Kein Ordner `src/main/harness`.

| Baustein | Empfehlung | Zuständiger Bereich | Grund |
|---|---|---|---|
| A. Vorschlag und Bestätigung | **Gemeinsames Schema in `src/shared`**: Bestätigung gebunden an Ziel, Stand (ein Name: `revision`), Prüfsumme, Rechte, Ablauf; reine Prüfung `stillValid` mit Gründen `stale`, `changed`, `denied`, `expired`. Anwenden bleibt beim Besitzer des Ziels | **workflows** (neben `src/shared/workflows/effects.ts`) | Workflows hat die vollständigste Fassung mit geschlossener Grundmenge im Code; die Prüfung braucht den Zustand des Ziels, darum kein Port |
| B. Kontextpaket | **Gemeinsames Schema in `src/shared`**: Quellen mit Version, gewählte Einträge, Ziel, Grenze in Bytes; Ausschlussliste (Session, Konto, Rechte, absolute Pfade) als Teil des Schemas | **agent-inbox** (`src/shared/agent-inbox/`) | Die Inbox ist das Ziel von #61, #79 und des Workflows; ihr `handoff` und ihre 64-KiB-Grenze sind die einzige gebaute Fassung |
| C. Zustellung genau einmal | **Gemeinsame reine Funktion in `src/shared`** für den Beleg (gleiche ID und gleicher Fingerabdruck = derselbe Beleg, sonst `conflict`); Zustellung an Agenten über den vorhandenen Beitrag `agentDelivery`, kein neuer Port. #111 behält sein Journal für native Sessions, nutzt aber die Funktion | **agent-inbox** | Lease, Fingerabdruck und Journal sind dort gebaut; der Kern nutzt die Inbox laut Architektur nur als Beitrag. Der Ereignisstrom aus #49 bleibt getrennt ([03](../../issues/03-gemeinsame-laufereignisse.md)) |
| D. Agent, Rolle, Anbieter-Session, Konto | **Gemeinsames Schema in `src/shared`**: `actor` (Mensch, Agent), Agent-ID (Profil), Rolle, Anbieterinstanz, `SessionId`, Konto; Persona und Simulation nur als optionale Perspektive | **agents-actors-and-personas** | Der Bereich modelliert Akteure und Personas; Konto und Anbieterinstanz liest er aus `agent-providers`, die Marke `SessionId` gibt es schon (`src/shared/brands.ts`) |
| E. Ticket belegen | **Gemeinsame reine Funktion in `src/shared/workflow`** („wer hält das Ticket“: `ticketClaim` aus `src/shared/autopilot/queue.ts` dorthin) und **ein gemeinsamer Anschluss im Hauptprozess**: eine Reservierung je Ticket, die der Zusammenbau Autopilot und Workflows einsetzt (Muster `claimAutomationFolder`), ohne neuen Ordner | **workflows** (Ticket workflows/24) | Nur so beansprucht der Workflow ein Ticket höchstens einmal neben dem Autopiloten; die Ordnerreservierung schützt nur den Schreiber, nicht das Ticket. Zustellungs- und Budget-„claim“ bleiben getrennt und sollten umbenannt werden |
| Budget | **Getrennt lassen**, nur das Reservierungsmuster und die Wörter teilen | **laufgrenzen** (01) | Verschiedene Einheiten mit verschiedenem Zweck; eine gemeinsame Funktion würde sie gleichsetzen |

## 4. Nebenbefunde

- **Nummern doppelt:** #100 vergibt ADR 0027 und 0028, auf `main` stehen schon `0027-ereignisse-als-typisierter-strom-mit-journal.md` (#49) und `0028-eigene-eintraege-in-projektdateien-von-agenten.md` (die in AGENTS.md zitierte ADR 0028). Ebenso Tickets `native-agent-sessions/46–54`: auf `main` aus #111 (`46-nachrichtenvertrag` … `54-orchestrierung-pruefen`), in #100 andere Tickets unter denselben Nummern (`46-anbieter-nachweis` … `54-vorlagen-aufgaben`); der Branch von #100 enthält beide Sätze nebeneinander.
- **stdio-MCP nach dem Studio-Muster:** #49 startet mit `--strict-mcp-config`, #100 (Issue 69) ausdrücklich ohne `strict`, #75 als `--minimap-mcp-server=interactions`; der Schalter ist `src/shared/mcp/server-switch.ts`. Eine Regel dafür gehört zu [agentenwerkzeuge](../../../agentenwerkzeuge/spec.md).
- **#111 hält Freigaben nur im Speicher**; nach einem Neustart ist die Freigabe weg, das Zustelljournal bleibt.

## 5. Kommentare je PR (vorbereitet, nicht gesendet)

Freigabe durch den Nutzer steht aus. Alle sieben PRs haben denselben Verantwortlichen; für #49 und #111 (gemergt) ist statt eines PR-Kommentars auch ein Folgeticket im Bereich möglich.

### #49 Erweiterungen (gemergt)

> Ergebnis aus agent-harness/04 (gemeinsame Bausteine): Der Ereignisstrom mit Journal und Cursor (ADR 0027) ist ein eigener Baustein und wird in agent-harness/03 mit M15-Ticket 62 abgeglichen. Zwei Punkte betreffen diesen PR: (1) Der MCP-Server `extensions` startet mit `--strict-mcp-config`, M15 (#100, Issue 69) plant denselben Startweg ausdrücklich ohne `strict`; eine Regel für alle stdio-Server soll agentenwerkzeuge festlegen. (2) Die ADR-Nummer 0027 vergibt #100 ein zweites Mal. Keine Änderung an diesem PR nötig.

### #61 Todos

> Ergebnis aus agent-harness/04: Die Bindung „eine Inbox-Unterhaltung je Todo“ und der Versand genau einmal (Issues 30, 31) passen zur Inbox-Idempotenz, die künftig als gemeinsame Funktion in `src/shared/agent-inbox/` liegen soll. Bitte beim Bau den Kontext des Todos (Q22) als gemeinsames Kontextpaket der Inbox formen (Quellen mit Version, gewählte Einträge, Grenze in Bytes) statt einer eigenen Liste, und die Antwortwörter der Inbox übernehmen. Zuständig für das Schema: agent-inbox.

### #72 Multiplayer

> Ergebnis aus agent-harness/04: Die Belegung eines Tickets über Rechner hinweg (teamboard, Z. 11–17) ist die vierte Fassung von „Ticket belegen“ neben Autopilot (`ticketClaim`), Workflow-Auslöser und `Status: claimed`. Eine gemeinsame Regel „wer hält das Ticket“ ist in `src/shared/workflow` vorgesehen, mit einer Reservierung je Ticket, die der Zusammenbau Autopilot und Workflows einsetzt; zuständig workflows/24. Bitte die Teamfassung als Erweiterung dieser Regel planen (Lease mit Ablauf, zuletzt abgeglichen) und für Übergabepakete (teamuebergaben) das gemeinsame Kontextpaket der Inbox verwenden.

### #75 Agent Driven Interactions

> Ergebnis aus agent-harness/04: Drei Bausteine dieses PRs gibt es anderswo schon in Code. (1) `requestKey` und Outbox `(eventId, recipient)` entsprechen der Inbox-Regel „gleiche ID und gleicher Inhalt = derselbe Beleg“; bitte dieselbe Funktion und dasselbe Wort (`conflict`) nutzen, zuständig agent-inbox. (2) `version`/`baseVersion`/`revision` und die einmalige Freigabe entsprechen der Bestätigung mit erneuter Prüfung der Workflows (`stale`, `changed`, `denied`); ein gemeinsames Schema in `src/shared` ist vorgesehen, zuständig workflows. (3) Principal, Session und Konto bitte nach dem gemeinsamen Identitätsschema (agents-actors-and-personas) benennen. Der stdio-Server nach dem Studio-Muster soll derselben Startregel folgen wie `extensions` (#49).

### #79 Whiteboards

> Ergebnis aus agent-harness/04: Whiteboards trennt als einziger PR Persona und Simulation, aber kein Konto; das gemeinsame Identitätsschema (agents-actors-and-personas) soll beides tragen. Für C05/C29 (Übernahme mit erneuter Prüfung) gibt es keinen Feldnamen für den Stand; bitte `revision` und die Gründe der Workflows (`stale`, `changed`, `denied`) übernehmen. C32 („Ereignisse pro Lauf und Ziel deduplizieren“) ist ohne Mechanismus; da die Zustellung über die Inbox läuft, genügt deren Beleg-Funktion. Der ausgewählte Kontext (C31) soll das gemeinsame Kontextpaket der Inbox sein.

### #100 M15 Arbeitsstände

> Ergebnis aus agent-harness/04, zuerst zwei Kollisionen mit `main`: ADR 0027 und 0028 sind dort schon vergeben (0027 Ereignisse aus #49, 0028 eigene Einträge in Projektdateien, auf die AGENTS.md verweist), und `native-agent-sessions/46–54` sind auf `main` die Tickets aus #111. Beides braucht vor dem Merge neue Nummern. Inhaltlich hat M15 die klarste Fassung von Bestätigung mit erneuter Prüfung (ADR 0028/0029) und vom Grundkontext; bitte beim Bau die gemeinsamen Schemas in `src/shared` nutzen (Bestätigung: workflows; Kontextpaket: agent-inbox; Identität: agents-actors-and-personas) statt eigener unter `src/shared/work-contexts/`. Issue 69 startet MCP ohne `strict`, #49 mit; die Regel soll agentenwerkzeuge festlegen. Die Schwellen 70/85/95 % sind Hinweise, kein Budget, und bleiben getrennt.

### #111 Session-Kommunikation (gemergt)

> Ergebnis aus agent-harness/04: Das Aktionsbudget (10 Aktionen, 3 Starts, 2 parallel, 8 h) ist das dritte Budgetmodell neben Workflows (Kosten/Tokens) und Inbox (Grenzen je Kette); sie bleiben getrennt, die Einheiten entscheidet laufgrenzen/01. Die Freigabe liegt nur im Speicher und endet mit der App; das ist bewusst festzuhalten oder zu ändern. Das eigene Zustelljournal kann bleiben, sein Beleg (`[runId, callId]`, `invalid-input`) soll aber die gemeinsame Funktion der Inbox nutzen. `actor`, `providerId`, `accountId`, `role` bitte auf das gemeinsame Identitätsschema abbilden. Folgeticket statt Änderung am gemergten PR.
