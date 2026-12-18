# 04: Öffnen der Umgebung ohne `node:fs`

**What to build:** `open-environment.ts` prüft und löst den gewählten Ordner über einen Port auf statt mit `node:fs`, meldet „kein Ordner“ als Grund statt als geworfenen Text, und der Eintrag in der Ratsche `eslint-suppressions.json` fällt weg.

**Type:** task

**Status:** needs-triage

## Befund

- `src/main/environment/open-environment.ts:5-6` importiert `node:fs` und `node:fs/promises`; die Ratsche zählt dafür zwei Ausnahmen (`eslint-suppressions.json:12-16`). Sonst steht `node:fs` im Hauptprozess nur in Adaptern, `app` und `src/main/diagnostics/logger.ts`.
- `isFolderNow` (`:44-50`) und das Öffnen (`:184-192`) rufen `stat`, `realpath` und `access` direkt; `:187` wirft `new Error(messages().dialogs.environment.notAFolder(path))`, also einen übersetzten Text als Ausnahme.
- Der Ordner gehört zu keiner Umgebung, darum nicht über `EnvironmentFiles` (Kommentar `:39-43`, architecture/54). Ein eigener, kleiner Port oder eine Methode an einem vorhandenen Host-Port fehlt.
- Folge: die einzige Funktion mit Dateisystem am Port vorbei; Tests brauchen ein echtes Dateisystem.

## Abnahmekriterien

- [ ] `open-environment.ts` importiert kein Node-Modul für Dateien; Auflösen (`realpath`), Art und Zugriffsrecht kommen über einen Port mit Adapter unter `src/main/adapters/`.
  - Prüfung: standard · `eslint-suppressions.json` ohne Eintrag für `open-environment.ts` · manual
- [ ] Der Port liefert den aufgelösten Pfad als `AbsolutePath` oder einen Grund aus geschlossener Menge (etwa fehlt, kein Ordner, kein Zugriff); `open-environment.ts` wirft keinen Text mehr und übersetzt den Grund an einer Stelle.
  - Prüfung: standard · Unit-Test je Grund mit Ersatzteil, ohne echtes Dateisystem · manual
- [ ] Die Markierung `absolutePath(...)` steht danach im Adapter; ob `open-environment.ts` in `brandFromString` (`eslint.config.js:451`) bleiben muss, ist entschieden und im Kommentar festgehalten.
  - Prüfung: standard · Liste in `eslint.config.js` und `docs/architecture.md` stimmen überein · manual
- [ ] Verhalten unverändert: Hinweis im Fenster bei einem ungültigen Ordner, „fehlt“ auf der Startseite.
  - Prüfung: standard · bestehende Tests von `open-environment` grün · manual

## Comments
