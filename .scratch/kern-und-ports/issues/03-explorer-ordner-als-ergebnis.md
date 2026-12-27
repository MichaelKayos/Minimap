# 03: Explorer liest einen Ordner als Ergebnis statt mit Ausnahme

**What to build:** `readEntries` gibt die Einträge oder ein `Refused` mit dem Grund des Datei-Ports zurück, statt aus dem Grund einen Text zu werfen; der Beobachter protokolliert den Grund als Wert.

**Type:** task

**Status:** needs-triage

## Befund

- `src/main/explorer/entries.ts:31` macht aus dem `Refused` von `listWithLinks` ein `throw new Error(\`${found.reason}: ${folder}\`)`.
- `src/main/explorer/watch.ts:153-168` fängt jede Ausnahme gleich und protokolliert nur Text; ob der Ordner fehlt, außerhalb liegt oder gesperrt ist, geht verloren.
- `tests/unit/main/explorer/entries.test.ts:96-99` hält die Ausnahme als Verhalten fest.
- Das widerspricht dem Muster „Ergebnisse statt Ausnahmen“ (`docs/architecture.md`, „Fehler und Ergebnisse“): Ports liefern `Refused<R>`, geprüft mit `'reason' in result`.

## Abnahmekriterien

- [ ] `readEntries` liefert `ExplorerEntry[]` oder `Refused<FileReason>` und wirft nicht mehr.
  - Prüfung: standard · Unit-Test erwartet je Grund (`missing`, `outside`) ein Ergebnis statt `rejects` · manual
- [ ] `watch.ts` protokolliert einen abgelehnten Ordner mit dem Grund als Feld, weiterhin nur beim ersten Mal; das Verhalten gegenüber der Oberfläche (`ExplorerListing` ohne `entries`) bleibt gleich.
  - Prüfung: standard · bestehende Tests von `watch.ts` grün, neuer Fall für den Grund im Protokoll · manual
- [ ] Ein echter Fehler des Systems, der kein Grund ist, wird weiter gefangen und protokolliert.
  - Prüfung: standard · Test mit werfendem Ersatzteil · manual

## Comments
