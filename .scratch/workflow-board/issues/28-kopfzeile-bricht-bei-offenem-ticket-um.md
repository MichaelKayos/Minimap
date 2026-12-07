# 28: Kopfzeile des Boards bricht bei offenem Ticket um

**Früher:** `ai-workflow/28`

**What to build:** Sind die Ticket-Details offen, rutscht im Board-Kopf **Neues Ticket** bei 1200 px Fensterbreite in eine eigene zweite Zeile, und der Zähler steht unter der Suche.

**Type:** bug

**Status:** resolved

## Was passiert

Sind die Ticket-Details offen, rutscht im Board-Kopf **Neues Ticket** bei 1200 px Fensterbreite in eine eigene zweite Zeile, und der Zähler steht unter der Suche.

## Was passieren sollte

Die Aktionen bleiben bei offenem Ticket in einer ruhigen Anordnung: in einer Zeile, oder sie brechen als Gruppe um, nicht ein einzelner Knopf.

## Schritte zum Nachstellen

1. Fenster 1200 × 800, Feature Alpha öffnen.
2. Ticket #02 öffnen.
3. **Bearbeiten**, **Neue Session** und **Neuer Bug** stehen in einer Zeile, **Neues Ticket** allein darunter.

## Abnahmekriterien

- [x] Ein Test stellt den Fehler nach und läuft nach der Behebung durch.
- [x] Mit den Schritten zum Nachstellen tritt der Fehler nicht mehr auf.

## Comments

- Zu sehen in `docs/screenshots/workflow-ticket.png` vor und nach dem Redesign (`6e170d2`). Die Kopfzeile kommt aus `.workflow-page .actions` in `WorkflowView.vue`.
- Behoben (7. Dezember 2026, Board-Runde): Die Aktionen sind nur noch zwei („Neue Session“ und der geteilte Knopf „Neues Ticket ▾“), stehen mit `flex-wrap: nowrap` zusammen und brechen nur als Gruppe unter den Titel; unter 520 px Board-Breite zeigt „Neue Session“ nur das Symbol. Der Zähler steht in einer eigenen Zeile über den Filtern. Kein Komponententest möglich (kein Vue-Test-Setup); vorgeschlagener E2E-Schritt: Fenster 1200 × 800, Alpha öffnen, #02 öffnen, dann prüfen, dass `.board-page .actions` genau eine Zeile hoch ist (Höhe ≤ 36 px) und `top` von „Neue Session“ und „Neues Ticket“ gleich ist. Nicht im Fenster geprüft.
- Behoben in der UI/UX-Runde vom 7. Dezember 2026; der E2E-Fall `Workflow-Board (workflow-board/09)` stellt die Schritte nach und läuft durch. Geprüft unter Linux (7. Dezember 2026): Typecheck, Lint, Unit-Tests, E2E `Workflow-Board (workflow-board/09)` in der Stufe `fake` und Screenshots aller Zustände vor und nach der Überarbeitung. Nicht unter macOS und Windows geprüft.
