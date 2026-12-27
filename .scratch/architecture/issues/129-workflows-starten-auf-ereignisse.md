# 129: Workflows starten und warten auf Ereignisse

**What to build:** Start- und Warteereignisse eines Workflows nennen ein Ereignis des Katalogs mit einem Filter `where` (124). Die Auslöser hören auf den Strom, statt bei jedem `tick` den Zustand abzufragen, und lesen Verpasstes über ihren Cursor nach. Die heutigen Arten `file`, `ticket`, `feature`, `git` und `completion` werden auf Ereignisse abgebildet.

**Type:** task

**Blocked by:** 124, 128, 131

**Status:** ready-for-agent

Plan: [Ereignisse je Erweiterung, Workflows und Git](../specs/ereignisse-workflows-git.md) (E2, Offen 2), workflows/20 (Auslöser), workflows Q43–45, Q71–72, `src/main/workflows/triggers/`, `src/shared/workflows/triggers.ts`.

## Entscheidungen

Vorschlag, bei der Triage zu bestätigen; vom Nutzer entschieden ist nur E2 des Plans.

- Neue Art `{ kind: 'event', event: '<name>', where: { … } }` für Start und Warten. Die alten Arten bleiben als Kurzform im Modell und werden beim Lesen abgebildet:
  - `ticket`: `ticket.moved` oder `ticket.changed` mit `where.ticket`;
  - `feature`: `files.changed` mit dem Ordner des Features, danach die Prüfung, ob `spec.md` da ist (wie heute in `sources.ts`; `ticket.created` meldet keine `spec.md`);
  - `file`: `files.changed` mit dem Ordner der Datei, danach eine Prüfung des Stempels wie heute, weil `files.changed` nur Ordner kennt. Pfade, die der Wächter der Umgebung nicht sieht (unter `.minimap/`, `.claude/`, `.git/`, `node_modules/` oder tiefer als 7 Ebenen), weist die Modellprüfung mit dem Grund `unwatched-path` ab; eine gespeicherte Aktivierung mit so einem Pfad wird ausgesetzt (wie Q71), statt still zu verstummen;
  - `git`: `git.head-moved`;
  - `completion`: `workflow.run-ended` mit `outcome: 'completed'`.
  So bleiben gespeicherte `.bpmn` gültig.
- Ein Ereignis weckt, die Prüfung entscheidet: Wo die Kurzform einen Zustand meint (Ticket `ready-for-agent`, Stempel der Datei), liest der Auslöser ihn nach dem Ereignis einmal. Kein `tick` fragt mehr ab; Zeitplan und Zeitgeber bleiben an der Uhr.
- Jede Aktivierung speichert ihren Cursor und behält ihren Stempel (`storage.ts`). Beim Öffnen der Umgebung liest sie mit `events.since` nach **und** vergleicht den Zustand einmal mit dem Stempel: Was geschah, während die App zu war oder kein Fenster offen war, steht in keinem Ereignis. Bei `expired` gilt nur der Vergleich. Zeitpläne fragen nach Q72.
- Duplikate: Schlüssel ist die `id` des Ereignisses; ein Vergleich beim Öffnen und ein nachgelesenes Ereignis für dieselbe Änderung starten einen Lauf, nicht zwei (Schlüssel aus dem neuen Stempel).
- Zyklen: `workflow.*` trägt `source`. Für `git.*` und `ticket.*` gleicht `cycles.ts` mit dem Laufjournal der Herkunftskette ab (Commit-Hash einer Git-Aktion gegen `to` von `git.head-moved`, Pfad eines geschriebenen Tickets gegen `ticket`); die Ereignisse selbst tragen kein Feld `run`, weil ihre Wächter den Schreiber nicht kennen. Offen, ob der Abgleich über Pfade für Tickets genügt.
- Auslöser auf `ext.<id>.*` gibt es nur, solange die Erweiterung läuft und vertraut ist (Q7). Sonst steht die Aktivierung als „braucht X“, wie eine Erweiterung (Q22).
- Unverändert: Nur lokal aktivierte, veröffentlichte Fassungen starten automatisch; Zuständigkeit (Q70) und Aussetzen bei externen Änderungen (Q71) gelten weiter.

## Abnahmekriterien

- [ ] Ein Workflow mit `kind: 'event'` startet einmal je passendem Ereignis. Ein nicht passendes `where` startet nichts.
  - Prüfung: standard · Unit-Test mit Fake-Strom · manual
- [ ] Gespeicherte Definitionen mit `file`, `ticket`, `feature`, `git` und `completion` laufen unverändert weiter; der Modelltest liest sie und bildet sie ab.
  - Prüfung: critical · Fixtures aller fünf Arten unter `fixtures/workflows/` starten wie vorher; der Mensch bestätigt einen echten Lauf · manual
- [ ] Der `tick` liest keinen Zustand mehr ab (kein `stat`, kein `git head` ohne vorheriges Ereignis); Zeitpläne laufen weiter.
  - Prüfung: review · Unit-Test mit zählendem Fake für Dateien und Git · manual
- [ ] Beim Öffnen der Umgebung holt eine Aktivierung verpasste Ereignisse über den Cursor nach und vergleicht den Zustand einmal mit ihrem Stempel; eine Änderung bei geschlossener App startet genau einen Lauf. Bei `expired` gilt nur der Vergleich.
  - Prüfung: review · Unit-Tests mit Fixture-Journal, abgelaufenem Cursor und einer Änderung ohne Ereignis · manual
- [ ] Ein Lauf, der durch seinen eigenen Commit oder sein Ticket ein passendes Ereignis auslöst, startet sich nicht erneut.
  - Prüfung: review · Unit-Test über `cycles.ts` mit Commit-Hash aus dem Laufjournal · manual
- [ ] Ein Pfad außerhalb des Wächters wird beim Modellieren mit `unwatched-path` abgewiesen; eine gespeicherte Aktivierung damit steht ausgesetzt mit diesem Grund als Wort.
  - Prüfung: standard · Unit-Test der Modellprüfung und der Aktivierung · manual
- [ ] Der Aufgabeninspektor bietet als Auslöser „Ereignis“ mit einer Auswahl aus `list_events` und Feldern für `where`. Texte kommen aus dem Katalog in Deutsch und Englisch.
  - Prüfung: standard · Komponententest; Live-Prüfung im Workflow-Modus · studio
- [ ] `docs/breaking-changes.md` und `docs/workflows.md` sind nachgezogen.
  - Prüfung: standard · Einträge vorhanden · manual

## Comments

2026-12-19 (Orchestrator): Nutzerentscheidung vor implement-feature: Vorschläge in den Entscheidungen abgenommen, Status ready-for-agent; Blocker aus der parallelen Erweiterungs-Architektur gelockert (Bau auf main).

2026-12-19 (Orchestrator), Hinweise aus 124, 128 und 131 für den Bau:
- Der Filter `where` ist `matchesWhere` und `whereSchema` aus `src/shared/contract/events/where.ts` (124). Ihn nutzen, keinen zweiten bauen.
- Den Haltepunkt `beforeRun` hat 128 gebaut (`src/main/workflows/monitor/index.ts:98`). Auslöser laufen über `triggers/index.ts:157`.
- Die Git-Ereignisse aus 131 (`git.branch-changed`, `head-moved`, `status-changed`, `upstream-changed`, jeweils mit `environment` und `checkout`) melden nur, solange ein Fenster die Umgebung zeigt. Ohne Fenster meldet Git nichts. Darum muss der Abgleich mit dem gespeicherten Stand beim Öffnen auch Git abdecken. Ein Commit in einem neuen Repo meldet kein `head-moved`.
- In verknüpften Worktrees gibt es nur `branch-changed` und `head-moved`.

2026-12-19 (Orchestrator): Gebaut in Welle 3 (9b1121aea, 18b53d217, 99c9f769f). Die Prüfung folgt am Ende. Offene Punkte für die Durchsicht:
- Der Inspektor bietet nur den festen Kernkatalog an, keine `ext.*`-Namen und keine Präfix-Filter.
- Für `ext.*`-Auslöser fehlt der Zustand „braucht X“.
- Ticket-Auslöser prüfen ihren Pfad nur statisch.
- `verify()` läuft erst beim nächsten Ereignis, nicht mehr alle 5 Sekunden.
- Jedes Ereignis liest `workflow-triggers.json` und die Liste der Läufe.
- Commits in verknüpften Worktrees wecken `git` nicht.
- Die Tests sind nach dem Code entstanden.
