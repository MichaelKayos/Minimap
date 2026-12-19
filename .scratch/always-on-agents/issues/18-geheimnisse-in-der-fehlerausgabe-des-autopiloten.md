# 18: Geheimnisse in der Fehlerausgabe des Autopiloten

**What to build:** Die Ausgabe eines gescheiterten Starts geht ungeprüft in das Laufprotokoll `autopilot-runs.json` und in das Gedächtnis des Wächters `autopilot.json`, und die Oberfläche zeigt sie an. `keptOutput` (`src/shared/autopilot/unattended-start.ts:256-262`) kürzt nur auf 64 000 Zeichen. Der Weg führt über `start-ticket.ts:131,311,478` und `watcher.ts:342,348`, dann `startedRun` (`src/shared/autopilot/runs.ts:140-151`, `failureFacts`) nach `runs-store.ts:25-29`, und `storedFailureFacts` (`src/shared/autopilot/watch.ts:87-93`) nach `autopilot.json`. Enthält die Ausgabe ein Geheimnis (Token, Schlüssel, Kennwort), steht es im Klartext in beiden Dateien und im Dialog.

**Type:** bug

**Status:** needs-triage

[laufgrenzen/02](../../laufgrenzen/issues/02-umgebung-und-isolation.md) (Kriterium 4, Entscheidung des Nutzers vom 2026-12-19: maskieren, nicht verweigern) · [Ergebnis der Recherche](../../laufgrenzen/research/umgebung/ergebnis.md)

## Was passiert

Die Ausgabe eines gescheiterten Starts geht ungeprüft in das Laufprotokoll `autopilot-runs.json` und in das Gedächtnis des Wächters `autopilot.json`, und die Oberfläche zeigt sie an. `keptOutput` (`src/shared/autopilot/unattended-start.ts:256-262`) kürzt nur auf 64 000 Zeichen. Der Weg führt über `start-ticket.ts:131,311,478` und `watcher.ts:342,348`, dann `startedRun` (`src/shared/autopilot/runs.ts:140-151`, `failureFacts`) nach `runs-store.ts:25-29`, und `storedFailureFacts` (`src/shared/autopilot/watch.ts:87-93`) nach `autopilot.json`. Enthält die Ausgabe ein Geheimnis (Token, Schlüssel, Kennwort), steht es im Klartext in beiden Dateien und im Dialog.

## Was passieren sollte

Die Ausgabe wird vor dem Schreiben und vor der Anzeige maskiert, so wie Geheimnisse an anderen Stellen (Workflows prüfen mit `hasCredentials` und `secret-guard.ts`, `src/main/workflows/runs/storage.ts:18-31,54,70`). Der Nutzer hat am 2026-12-19 **Maskieren** gewählt, nicht Verweigern: Der Lauf wird weiter protokolliert, die Diagnose bleibt lesbar, nur der geheime Teil ist ersetzt.

## Abnahmekriterien

- [ ] Ein Test stellt den Fehler nach: Eine Fehlerausgabe mit einem Geheimnis kommt unmaskiert in `autopilot-runs.json` und `autopilot.json` an. Der Test besteht nach der Behebung.
  - Prüfung: standard · Unit-Test zuerst rot, dann grün · manual
- [ ] Die Ausgabe wird mit demselben Geheimnisschutz wie bei Workflows maskiert, bevor sie in eines der beiden Protokolle geschrieben oder in der Oberfläche gezeigt wird. Der Rest der Ausgabe bleibt lesbar; Kürzung auf 64 000 Zeichen bleibt.
  - Prüfung: review · Fundstelle im Code und Gegenprobe mit mehreren Geheimnisformen · manual
- [ ] Bereits geschriebene Verläufe werden beim Lesen nicht unmaskiert angezeigt, oder die Ausnahme ist vermerkt.
  - Prüfung: review · Test mit altem Verlauf oder Vermerk im Ticket · manual

## Comments
