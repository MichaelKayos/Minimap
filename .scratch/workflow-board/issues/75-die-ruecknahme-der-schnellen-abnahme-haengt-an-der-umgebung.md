# 75: Die Rücknahme der schnellen Abnahme hängt an der Umgebung, nicht an der Verbindung

**What to build:** Das Token, mit dem eine schnelle Abnahme zurückgenommen wird, führt ein Dienst der Umgebung; heute hält es eine `WeakMap` je Verbindung eines Fensters (`src/main/ipc/routes/quick-accept.ts`).

**Type:** task

**Blocked by:** agenten-zugriff/54

**Status:** ready-for-agent

Plan: [Zielarchitektur](../../architecture/specs/zielarchitektur.md) · Schritt 4 · Entscheidungen 76, 107, 124

**Anforderungen:** A2, A4

Erhebung: [Board und Workflows](../../architecture/research/einordnung/a-board-workflows.md), „Tiefe Bindung an ein Fenster“ (3). Heute gilt „genau eine Rücknahme je Fenster“ (`src/main/workflow/quick-accept.ts`). Die Operationen dazu stehen in 82 (`undoQuick`) und 86 (`quickAccept`).

## Abnahmekriterien

- [ ] Der Dienst der Umgebung führt die Rücknahmen nach Token, jede mit ihrer Frist von 15 Sekunden. Abnahme und Rücknahme nehmen keine Verbindung eines Fensters mehr entgegen.
  - Prüfung: standard · Unit-Test des Dienstes; Test: kein Parameter vom Typ `Connection` · manual
- [ ] Eine Rücknahme mit gültigem Token stellt den Text des Tickets von vor der Abnahme wieder her, auch wenn die Verbindung, die abnahm, inzwischen geschlossen ist. Nach der Frist, mit unbekanntem Token oder für eine andere Umgebung antwortet sie mit `expired`.
  - Prüfung: critical · Test je Fall; Test mit geschlossenem Fenster innerhalb der Frist · manual
- [ ] Zwei Abnahmen aus zwei Fenstern derselben Umgebung bleiben innerhalb ihrer Frist beide zurücknehmbar; ein Token gilt genau einmal.
  - Prüfung: standard · Test mit zwei Abnahmen und drei Rücknahmen · manual
- [ ] Hat sich das Ticket seit der Abnahme geändert oder gilt inzwischen eine andere Fassung (Worktree), antwortet die Rücknahme wie heute mit `changed` und überschreibt nichts.
  - Prüfung: critical · Test mit einer Änderung zwischen Abnahme und Rücknahme · manual
- [ ] Der Vorzustand eines Tickets verlässt den Kern nie; nach dem Ende der Umgebung hält der Dienst kein Token und keinen Vorzustand mehr.
  - Prüfung: standard · Test: Antwort ohne Text des Tickets; Umgebung schließen, Speicher des Dienstes leer · manual
- [ ] Die Routen `workflow.quickAccept` und `workflow.undoQuick` rufen den Dienst; Abnahme und „Rückgängig“ im Fenster arbeiten unverändert.
  - Prüfung: standard · Bestehende Tests der Route und der Prüfansicht laufen · manual

## Comments
