# 546: Ein Workflow, der einen Chat weiterverwendet, achtet auf „Nur lesen“

**What to build:** Verwendet ein Workflow einen bestehenden Chat weiter, startet er dort höchstens mit dem Zugriff, den der Nutzer im Chatfeld zuletzt gewählt hat.

**Type:** task

**Blocked by:** 545

**Status:** ready-for-agent

Verwandt: 545 (Wahl übersteht den Neustart)

## Anlass

Fund der Umsetzung am 01.01.2027 bei der Sicherheitsprüfung von 545.

**Nutzen:** Ein auf „Nur lesen“ gestellter Chat ändert auch dann keine Dateien, wenn ein Workflow ihn weiterverwendet.

## Befund

Gemeldet von der Umsetzung, von der Projektleitung nicht nachgelesen: Der Workflow startet mit dem Zugriff des letzten Laufs, auch wenn im Chatfeld inzwischen „Nur lesen“ steht. Das war schon vor 545 so.

## Abnahmekriterien

- [x] Steht im Chatfeld „Nur lesen“, startet der Workflow in diesem Chat mit „Nur lesen“; es gilt der engere der beiden Zugriffe, nach derselben Regel wie in 545.
  - Prüfung: critical · Test, vorher rot
  - Beleg: `tests/unit/main/app/workflow-session-delivery.test.ts`, zwei Fälle mit dem alten Code rot, auch die Wahl während der Rückfrage
- [ ] Braucht der Schritt mehr, als der Chat erlaubt, startet er nicht, und der Lauf nennt den Grund.
  - Prüfung: critical · Test am Hauptprozess

## Comments

- 01.01.2027, Projektleitung: Angelegt. Ob vor dem ersten Release, entscheidet der Nutzer; empfohlen.
- 01.01.2027, Projektleitung: Der Nutzer hat zugestimmt: vor dem ersten Release.
- 01.01.2027, Umsetzung: Befund am Code belegt (`workflow-native-delivery.ts`, `reuse`) und behoben. Offen ist das zweite Kriterium: Ein Schritt an eine bestehende Session braucht immer das Recht „Vollzugriff“ (`permitsSessionReuse`), auch wenn er nur liest. Ob er mehr braucht, als der Chat erlaubt, ist daran nicht zu erkennen.
