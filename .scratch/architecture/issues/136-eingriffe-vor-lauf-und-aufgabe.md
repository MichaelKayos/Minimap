# 136: Eingriffe vor Lauf und Aufgabe

**What to build:** Bevor ein Workflow-Lauf beginnt und bevor eine Aufgabe ausgeführt wird, fragt der Kern die angemeldeten Eingreifer. Ein Eingreifer kann den Schritt ablehnen oder freigegebene Eingabefelder ändern. Was danach geschieht, melden die Ereignisse aus 128 (`workflow.run-started`, `workflow.task-started`, `workflow.task-ended`, `workflow.run-ended`).

**Type:** task

**Blocked by:** 124, 128

**Status:** ready-for-agent

Plan: [Ereignisse je Erweiterung, Workflows und Git](../specs/ereignisse-workflows-git.md) (E5), ADR 0033 (Nachtrag).

## Entscheidungen (Nutzer, 19. Dezember 2026)

- **Ereignis und Eingriff sind zwei Dinge.** Ereignisse bleiben Tatsachen nach dem Übergang und halten nichts auf. Eingriffe sind ein eigener, abwartender Aufruf an zwei Punkten: vor dem Lauf und vor jeder Aufgabe. Nach einer Aufgabe gibt es keinen Eingriff, nur `workflow.task-ended`.
- **Wer eingreifen darf:** jede Erweiterung, die Workflow-Ereignisse lesen darf, also Kern-Erweiterungen und Nutzer-Erweiterungen. Eingreifen ist kein eigenes Recht. Die Einstellungen zeigen je Erweiterung, dass sie in Workflows eingreift. Workflows selbst greifen nicht in andere Workflows ein.
- **Reihenfolge:** zuerst Kern-Erweiterungen, dann Nutzer-Erweiterungen in der Reihenfolge ihrer Installation. Jeder Eingreifer sieht das Ergebnis des vorigen. Die erste Ablehnung beendet die Kette. Die Reihenfolge steht im Laufjournal.
- **Ablehnen:** mit einem Grund aus einer geschlossenen Menge des Eingreifers, kein freier Text. Eine abgelehnte Aufgabe endet mit `task-ended` und `outcome: 'rejected'`. Ein abgelehnter Lauf beginnt nicht; er endet mit `run-ended` und `outcome: 'rejected'`.
- **Ändern:** nur die Eingabefelder, die eine Aufgabenart als änderbar deklariert, zum Beispiel den Auftragstext einer Agentenaufgabe, Labels oder den Branchnamen. Die Felder stehen als Valibot-Schema bei der Aufgabenart. Nie änderbar sind Rechte, Pfade außerhalb der Umgebung, der Actor und der Rechtemodus. Grenzen dürfen nur enger werden (agent-harness H2). Jede Änderung steht mit der Kennung des Eingreifers im Laufjournal, alter und neuer Wert ohne Geheimnisse.
- **Ausfall (fail-closed):** Antwortet ein Eingreifer nicht in 5 Sekunden, stürzt er ab oder ist seine Antwort ungültig, läuft der Schritt nicht. Der Lauf wartet mit `workflow.run-waiting`, `for: 'interceptor'` und dem Wort „Prüfung ausgefallen“. Die Person kann wiederholen oder den Eingreifer für diesen Schritt überspringen. Das Überspringen steht im Journal.
- **API:** `workflows.intercept('task', handler)` und `workflows.intercept('run', handler)`, gleich für Hauptteile von Kern-Erweiterungen und Nutzer-Erweiterungen. Der Handler bekommt eine typisierte Beschreibung des Schritts und antwortet mit `{ allow }`, `{ allow, change }` oder `{ reject: reason }`. Ein Eingreifer ist im Manifest beziehungsweise in `definePlugin` angemeldet, damit die Einstellungen ihn zeigen.
- Simulation und Testläufe fragen keine Eingreifer.

## Abnahmekriterien

- [ ] Vor dem Lauf und vor jeder Aufgabe ruft der Kern die Eingreifer in der festgelegten Reihenfolge auf. Ohne Eingreifer läuft alles wie vorher (keine messbare Verzögerung).
  - Prüfung: critical · Unit-Test der Kette mit drei Eingreifern (erlauben, ändern, ablehnen) und ohne Eingreifer · test
- [ ] Eine Ablehnung verhindert den Schritt und meldet `outcome: 'rejected'` mit Grund. Eine Änderung außerhalb der deklarierten Felder wird abgelehnt und gilt als Ausfall.
  - Prüfung: critical · Unit-Tests je Fall, auch Versuch, Rechtemodus, Actor oder Pfad zu ändern · test
- [ ] Zeitüberschreitung, Absturz und ungültige Antwort halten den Lauf mit „Prüfung ausgefallen“ an. Wiederholen und Überspringen gehen, beides steht im Journal.
  - Prüfung: critical · Unit-Test mit Uhr-Fake und abstürzendem Eingreifer · test
- [ ] Neustart und Abzweig eines Laufs gehen ebenfalls durch den Eingriff vor dem Lauf.
  - Prüfung: critical · Unit-Test · test
- [ ] Eine Nutzer-Erweiterung im Extension Host kann eingreifen. Ihr Ausfall stört weder andere Erweiterungen noch die App.
  - Prüfung: critical · Test über die Frame-Verbindung des Hosts · test
- [ ] Die Einstellungen zeigen, welche Erweiterung in Workflows eingreift. Das Laufjournal zeigt Eingriffe mit Eingreifer, Ergebnis und Änderungen.
  - Prüfung: standard · Komponententest · test
- [ ] `docs/erweiterungs-api.md`, `docs/ereignisse.md` (Abgrenzung Ereignis und Eingriff), `docs/breaking-changes.md`, Typenpaket und `GLOSSARY.md` (**Eingriff**, **Eingreifer**) sind nachgezogen. ADR 0033 hat einen Nachtrag.
  - Prüfung: standard · Review · manual

## Comments

2026-12-19 (Orchestrator): 128 hat die Stellen gebaut: `beforeTask` in `src/main/workflows/monitor/dispatch.ts:54` (abgewartet in Zeile 107) und `beforeRun` in `src/main/workflows/monitor/index.ts:98` (abgewartet in `index.ts:167`, `:201`, `triggers/index.ts:157`, `monitor/children.ts:77`). Nicht abgedeckt sind Neustart und Abzweig (`applyControl`, synchron). Sie müssen auch über `beforeRun` laufen, sonst umgeht ein Neustart den Eingriff (zusätzliches Kriterium). `task-ended` mit `rejected` gibt es schon im Katalog.

2026-12-19 (Orchestrator): Gebaut in Welle 4 (e203154e1, 8ddc0768d, 56f48a997, 0e304e08a, 429564080). Die Prüfung folgt am Ende. Offen für die Durchsicht:
1. **Lücke ohne Prüfung beim App-Start (P1, verletzt fail-closed):** Bevor der Host zum ersten Mal `refresh` gemacht hat, kennt die Kette die Nutzer-Eingreifer nicht.
2. **Unvollständiges Journal nach einem Absturz:** Erlaubte und geänderte Eingriffe einer Aufgabe fehlen, wenn die App mitten in der Aufgabe abstürzt.
3. **Reihenfolge der Nutzer-Erweiterungen:** Sie folgt dem Host (`hostOrder`), nicht der Installation; einen Installationszeitpunkt gibt es nicht.
4. **Neue Felder** `by` und `reason` in `run-ended` und `task-ended`.
