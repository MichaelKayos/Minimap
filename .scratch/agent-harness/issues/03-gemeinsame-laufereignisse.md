# 03: Ein Katalog für Laufereignisse

**What to build:** Können Autopilot, Workflows, Agentenaufträge und Arbeitsstände ihre Läufe mit einem typisierten Ereigniskatalog und einem Journal beschreiben, statt jeder Bereich mit einem eigenen?

**Type:** research

**Status:** resolved

[B7 der Recherche](../research/freehand/uebernahme.md#übernahme-je-baustein) · ADR-Entwurf 0027 „Ereignisse als typisierter Strom mit Journal“ (Draft-PR #49) · M15-Ticket 62 (Draft-PR #100) · [workflows/12](../../workflows/issues/12-laufjournal-und-wiederaufnahme.md) · always-on-agents/07 (Verlauf der Läufe, erledigt und entfernt) · [architecture/120](../../architecture/issues/120-logs-als-strom.md) · [ADR 0014](../../../docs/adr/0014-ausgaben-und-ereignisse-als-schemas.md)

## Abnahmekriterien

- [x] Die Ereignisse der genannten Quellen sind in einer Tabelle gegenübergestellt: Name, Nutzlast, Zustellung, Aufbewahrung.
  - Prüfung: standard · jede Quelle mit Stand und Commit oder Branch · manual
  - Beleg: manuell · Tabelle mit 11 Quellen in [Ergebnis, Abschnitt 1](../research/laufereignisse/ergebnis.md#1-gegenüberstellung), Stände `main` b81bb1bce, `minimap/architecture/feature` 33d7f1bc5, `codex/m15-arbeitsstand` 75ff93c93; `mail-journal` aus #111 nicht gesichtet
- [x] Ein Vorschlag für die Laufereignisse eines Agentenlaufs liegt vor: Start, Turn, Rückfrage, Freigabe, Grenze erreicht, Ende mit Ergebnis. Er nennt eine Schemaversion und die Regel, dass Leser unbekannte Felder ignorieren.
  - Prüfung: review · Vorschlag passt in den Katalog aus #49 oder benennt den Konflikt · manual
  - Beleg: manuell · [Ergebnis, Abschnitt 3](../research/laufereignisse/ergebnis.md#3-vorschlag-ereignisse-eines-agentenlaufs): `native.run-*` nach dem Wortschatz von architecture/128, Turn und Grenze begründet ohne eigenes Ereignis, Schemaversion 1 im Manifest; Konflikte benannt (neue Picklisten-Wörter, `schema` je Zeile gegen die Hülle, strikte Laufjournale); Review steht aus
- [x] Der Ereignisstrom aus #49 und die Ereigniszuordnung aus M15-Ticket 62 sind aufeinander bezogen: ein Katalog, ein `EventSink`, oder ein benannter Grund für zwei.
  - Prüfung: review · Ergebnis als Kommentar für beide PRs vorbereitet · manual
  - Beleg: manuell · ein Katalog und ein `EventSink`; M15 hält nur ein Zuordnungsbuch. Kommentartexte für #49 und #100 in [Ergebnis, Abschnitt 4](../research/laufereignisse/ergebnis.md#4-ereignisstrom-49-und-m1562), nicht gepostet; Review steht aus
- [x] Ergebnis und offene Fragen stehen in der Spec. Eine entschiedene Umsetzung bekommt ein eigenes Bauticket im zuständigen Bereich.
  - Prüfung: standard · Link vom Ergebnis zum Bauticket · manual
  - Beleg: manuell · Nutzer am 2026-12-19; Bauticket [native-agent-sessions/101](../../native-agent-sessions/issues/101-laeufe-nativer-sessions-als-ereignisse.md), Zeile unter „Pläne und Recherche“ in [spec.md](../spec.md)

## Comments

2026-12-19 (Recherche-Agent): Kriterien 1 bis 3 erfüllt, Ergebnis in [research/laufereignisse/ergebnis.md](../research/laufereignisse/ergebnis.md). Kriterium 4 ist offen und braucht den Nutzer: Gebaut wird erst nach einer Entscheidung, und die Zeile in der Spec trägt der Orchestrator nach. Bis dahin bleibt der Status `needs-triage`. Offen für den Nutzer:

1. Schemaversion nur im Manifest und in `list_events` (Vorschlag) oder zusätzlich als Literal `schema: 1` in jeder Nutzlast?
2. Bereichsname der Agentenläufe: `native.run-*` (Besitzer, ADR 0033) oder neutral `agent.run-*`?
3. Grenze erreicht nur über `for: 'limit'` und `outcome: 'stopped'` mit Feld `limit` (Vorschlag), oder doch ein eigenes Ereignis, mit dem Preis einer doppelten Meldung? Die Wörter hängen an laufgrenzen/01.
4. Testergebnisse für M15/62: „unbekannt“ lassen oder einen Testbefehl im nativen Lauf erkennen?
5. Ziehen architecture/127 bis 132 in ihre Bereiche? Davon hängt ab, wo die Bautickets stehen.
6. Soll architecture/128 vor dem Bau `outcome: 'unknown'`, `for: 'limit'` mit Feld `limit` und `origin` bekommen? Das Ticket ist schon `ready-for-agent`.

2026-12-19 (Nutzer): Entscheidungen zu den Fragen oben:

1. **Schemaversion:** 1, nur im Manifest und in `list_events`, nicht in jeder Nutzlast.
2. **Bereichsname:** neutral `agent.run-*` (nicht `native.run-*`): `agent.run-started`, `agent.run-waiting` (`for`), `agent.run-resumed`, `agent.run-ended` (`outcome` einschließlich `unknown`).
3. **Grenze erreicht:** nur als `for: 'limit'` oder `outcome: 'stopped'` mit dem Feld `limit`, kein eigenes Ereignis.
4. bis 6. nicht entschieden; sie gehören zum Bau und zu den Tickets architecture/127 bis 132.

Bauticket: [native-agent-sessions/101 · Läufe nativer Sessions als Ereignisse (`agent.run-*`)](../../native-agent-sessions/issues/101-laeufe-nativer-sessions-als-ereignisse.md), blockiert von architecture/123, 125 und 128. Die Bautickets für Autopilot (`autopilot.run-*`) und für Schemaversion und Leseregel des Katalogs sind noch nicht angelegt. In der Antwort unten steht `native.run-*` als Vorschlag; maßgeblich ist `agent.run-*`.

- 2026-12-20, Triage: Frage 6 (`outcome: 'unknown'`, `for: 'limit'` mit Feld `limit` und `origin` in architecture/128) wird entschieden, wenn architecture/128 gebaut wird. Das Ende eines Agentenlaufs meldet das gebaute `session.run-finished`, kein `agent.run-ended`; [native-agent-sessions/101](../../native-agent-sessions/issues/101-laeufe-nativer-sessions-als-ereignisse.md) ist entsprechend angepasst.
- 2026-12-23, Stand nach dem Bau von architecture/128 (`src/shared/contract/events/workflow.ts`):
  - **Frage 6 beantwortet:** `outcome: 'unknown'` und `for: 'limit'` mit dem Feld `limit` (`steps`, `budget`) sind gebaut, `origin` nicht. Bisher braucht es niemand; hier ist dafür nichts offen.
  - **Rest:** Läufe nativer Sessions sind geparkt ([native-agent-sessions/101](../../native-agent-sessions/issues/101-laeufe-nativer-sessions-als-ereignisse.md)). `autopilot.run-*` ist nicht gebaut und hat kein Ticket; es bekommt eines in always-on-agents, sobald jemand die Ereignisse braucht. Das Gleiche gilt für die Schemaversion in Manifest und `list_events`.
  - **Name (Vorschlag):** `agent.run-*` ist inzwischen für Minimap-Agenten vorgesehen; native Sessions brauchen einen anderen, siehe 101.

## Answer

**Kurz:** Ein Katalog, ein `EventSink`. Laufereignisse werden Einträge des Katalogs aus ADR 0027 (auf `main` seit #49) nach ADR 0033: Jeder Bereich meldet seine Läufe unter eigenem Namen, mit einem gemeinsamen Wortschatz. Die Journale der Bereiche bleiben, der Katalog ist eine zusätzliche Sicht mit Kennungen statt Inhalten. Damit ist Annahme A-03 der FreeHand-Recherche widerlegt: Ein gemeinsames Format ersetzt die Journale nicht. Einzelheiten, Tabelle und Kommentartexte: [research/laufereignisse/ergebnis.md](../research/laufereignisse/ergebnis.md).

- **Gegenüberstellung:** Kern-Katalog, Ereignisse der Erweiterungen und der Kern-Erweiterungen, `workflow.*` (architecture/128) und `git.*` (131) teilen Hülle, Sink und Journal (7 Tage, 50 MB). Die Laufjournale (Workflows `workflow-runs.json` strikt und ohne gefundene Grenze, Autopilot 50 Läufe je Ordner, Inbox JSONL mit `version` 1 und 2, nativer Strom `native.updated` mit Inhalten) halten Zustand und Inhalte und bleiben eigene Speicher. Die Logs aus architecture/120 sind für Menschen, keine Ereignisse.
- **Agentenlauf** heißt ein Turn einer nativen Session (Ebene N, eine `runId`). Vorschlag: `native.run-started`, `native.run-waiting` (`for`, `ask`), `native.run-resumed` (`decision`), `native.run-ended` (`outcome`: `completed`, `failed`, `stopped`, `cancelled`, `unknown`, bei `failed` mit `reason`). **Grenze erreicht bekommt kein eigenes Ereignis:** `run-waiting` mit `for: 'limit'` oder `run-ended` mit `outcome: 'stopped'`, beide mit dem Feld `limit`. Ein eigenes `limit.reached` meldete ein Ende zweimal (ADR 0027) und bräuchte eine gemeinsame Stelle für alle Bereiche (gegen `ORIGINS` und die Spec). Gemeinsam sind Endungen und Feldnamen aus architecture/128. Die Wortmengen gehören dem Bereich, gleiche Bedeutung heißt gleiches Wort (`for: 'human'` wie in 128, dazu `ask`: `question`, `command`, `file`). Der Autopilot behält seine eigenen Ergebniswörter. **Turn bekommt kein eigenes Ereignis:** Der Turn ist der Lauf. Werkzeuge, Textstücke und Kontextstände wären hochfrequent (Q34) und bräuchten Zahlen. Auf Ebene T sieht Minimap keine Turns. Der Autopilot meldet `autopilot.run-started` und `autopilot.run-ended`, aber kein Warten, weil `session.status-changed` *braucht dich* schon meldet.
- **Schemaversion 1** steht im Manifest und in `list_events`, nicht in der Hülle: Die Hülle `{name, id, at, payload}` ist Schnittstelle der CLI. **Leser ignorieren unbekannte Felder.** Im Kern gilt das durch `v.object` schon (aus dem Code von Valibot 1.6.0 gelesen, nicht durch einen Test belegt). Benannter Konflikt: Ein neues Wort in einer Pickliste lässt ältere Leser die Zeile überspringen und gilt deshalb als Bruch (`breaking-changes.md`). Eine geänderte Bedeutung bekommt einen neuen Namen. Die strikten Laufjournale fallen nicht unter die Regel.
- **#49 und M15/62:** M15 ist Leser des Katalogs. `name` und `at` liefern Herkunft und Zeitpunkt, verarbeitete `id`s sichern „höchstens einmal“. Der Grund für ein zweites Ding ist nur die Zuordnung: M15 braucht eine Bindungsgeschichte (Session oder Arbeitskopie → Arbeitsstand, mit Zeitspanne) und ordnet nach `at` zu. Das reicht nicht für `git.*`, `ticket.*` und `files.*`: Sie tragen keine Session. Arbeiten zwei Sessions in einer Arbeitskopie für verschiedene Arbeitsstände, entscheidet nach M15-ADR 0027 der Nutzer. Weitere Lücken: Tests und CI haben keine Quelle, Merge ist in `git.head-moved` nicht erkennbar, und nach mehr als 7 Tagen Pause ist der Cursor abgelaufen. Dann vergleicht M15 den Zustand einmal (wie architecture/129). Die ADR-Nummern 0027 und 0028 von M15 stoßen mit `main` zusammen, auf dem Architektur-Branch ist auch 0033 belegt; die neuen Nummern vergibt der Merge. Die Kommentare für beide PRs stehen im Ergebnis, nicht gepostet.
- **Bautickets (vorgeschlagen, nicht angelegt, erst nach Entscheidung):**
  - architecture/128 vor dem Bau ergänzen: `unknown` als Ergebnis, `limit` für `for` und als Feld, `origin`, `source` als Lauf-ID jeder Art. Agentenläufe erweitern 128, indem sie dessen Endungen und Felder übernehmen. Ein Workflow, der einen Agenten startet, steht als `source` in `native.run-started`.
  - native-agent-sessions: „Läufe nativer Sessions als Ereignisse (`native.run-*`)“
  - always-on-agents: „Läufe des Autopiloten als Ereignisse“
  - laufgrenzen/01 legt nur die Wörter für `limit` fest, kein eigenes Ereignis.
  - erweiterungen oder architecture/126: „Schemaversion und Leseregel des Ereigniskatalogs“
  - M15/62 bekommt kein neues Ticket, sondern geänderte Kriterien in #100.
- **Für die Spec (Zeile unter „Pläne und Recherche“, trägt der Orchestrator nach):** „[Laufereignisse: Vergleich und Vorschlag](../research/laufereignisse/ergebnis.md): ein Katalog und ein Sink, Wortschatz `run-*` aus architecture/128, Journale bleiben, M15 führt nur ein Zuordnungsbuch.“
