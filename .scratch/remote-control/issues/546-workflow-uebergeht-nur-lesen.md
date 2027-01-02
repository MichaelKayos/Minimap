---
stage: verify
---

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
  - Beleg: `tests/unit/main/app/workflow-reuse-access.test.ts`, mit dem alten Code rot, auch die Wahl während der Rückfrage und über echtes Sichern und Laden

## Comments

- 01.01.2027, Projektleitung: Angelegt. Ob vor dem ersten Release, entscheidet der Nutzer; empfohlen.
- 01.01.2027, Projektleitung: Der Nutzer hat zugestimmt: vor dem ersten Release.
- 01.01.2027, Umsetzung: Befund am Code belegt (`workflow-native-delivery.ts`, `reuse`) und behoben.
- 01.01.2027, Projektleitung: Zweites Kriterium („braucht der Schritt mehr, startet er nicht“) gestrichen. Jeder Schritt an eine bestehende Session trägt „Vollzugriff“, auch ein lesender; der Bedarf ist daran nicht erkennbar.
- 02.01.2027, Umsetzung: Fund der Leitung behoben. Das Chatfeld sichert „Arbeitsordner“ und „Vollzugriff“ als „Nur lesen“ und fällt nach jedem solchen Auftrag selbst darauf zurück. Der Workflow hielt das für die Wahl des Nutzers und lief still nur lesend. Die wirkliche Wahl steht jetzt vor der Kennung der Fassung (`draftRevision` in `src/shared/sessions/native-draft.ts`). Das Format bleibt, ältere Fassungen lesen den Entwurf weiter. Ein Entwurf ohne diese Angabe gilt als unklar: Der Schritt beginnt nicht, bis der Nutzer den Zugriff im Chat einmal wählt.
- 02.01.2027, Umsetzung: Vom Handy galt dasselbe. „Erst fragen“ im letzten Auftrag und „Arbeitsordner“ nur gewählt: Der Auftrag läuft mit „Erst fragen“ (`tests/unit/main/sessions/device-orders.test.ts`). Bei einem unklaren alten Entwurf liest er nur.
- 02.01.2027, Umsetzung: Unverändert gilt das Recht des letzten eigenen Auftrags als Obergrenze. Sendet der Nutzer nach „Arbeitsordner“ eine Nachricht mit „Nur lesen“, liest danach auch der Workflow nur. Eine Rückfrage aus dem Chat heraus (`use-native-text.ts`) wirkt ebenso. Der abgelehnte Schritt nennt den Grund noch nicht.
- 02.01.2027, Umsetzung: Ein eigenes Feld im Entwurf geht vorerst nicht, nachgestellt: Eine ältere App zeigt den Entwurf dann nicht, und ein dort neu getippter Text ersetzt ihn. Darum bleibt der Vorsatz; das eigene Feld ist `remote-control/551`. Dass der Schritt Zugriff und Grund nennt, ist `remote-control/550`.
