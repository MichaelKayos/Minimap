# 07: Die Funktion `workflows` in Architektur und Glossar beschreiben

**What to build:** `docs/architecture.md` beschreibt `src/main/workflows/` (BPMN-Abläufe) mit Teilen, Richtung zu `workflow` und Speicherorten, `GLOSSARY.md` trennt den Begriff vom Workflow-Board, und `src/main/workflows/index.ts` bekommt seinen Kopfkommentar.

**Type:** task

**Status:** wontfix — doppelt zu geteilte-domaene/07

## Befund

- `src/main/workflows/` hat 38 Dateien und 3969 Zeilen (Bibliothek, Läufe, Freigaben, Auslöser, Überwachung, Ausführer, Pakete).
- `docs/architecture.md` nennt davon nur `src/main/workflows/review-journal.ts` (Zeile 109); die Tabelle der Ordner und „Was wohin gehört“ kennen die Funktion nicht.
- `GLOSSARY.md` hat **Workflow-Board** (Zeile 172), aber keinen Eintrag für einen Workflow als BPMN-Ablauf, Lauf oder Freigabe.
- `src/main/workflows/index.ts:1` beginnt ohne den Kopfkommentar, den die anderen Einstiegsdateien haben (etwa `src/main/git/index.ts:1`).
- `workflow` importiert aus `workflows` (`src/main/workflow/return-sources.ts:14`, `src/main/workflow/quick-check.ts:19`); die Namen unterscheiden sich nur im Plural.

## Abnahmekriterien

- [ ] `docs/architecture.md` hat einen Eintrag für `src/main/workflows/` mit seinen Unterordnern, der erlaubten Richtung `workflow → workflows → providers` und dem Verweis auf `docs/workflows.md`.
  - Prüfung: standard · Abgleich mit `.fallowrc.main.jsonc` und dem Ordner · manual
- [ ] `GLOSSARY.md` hat Einträge für die Begriffe der Abläufe (mindestens Workflow und Lauf) mit „_Avoid_“ zur Abgrenzung vom Workflow-Board.
  - Prüfung: standard · Begriffe stimmen mit den Namen im Code überein · manual
- [ ] `src/main/workflows/index.ts` beginnt mit einem Kommentar wie die anderen Einstiegsdateien.
  - Prüfung: standard · Kommentar vorhanden · manual

## Comments

- 2026-12-18, Konsolidierung ins Epic „Software Design“: doppelt zu [geteilte-domaene/07](../../geteilte-domaene/issues/07-workflows-beschreiben.md), das alle drei Schichten von `workflows` beschreibt. Die Kriterien zur Richtung `workflow → workflows → providers` und zum Kopfkommentar von `src/main/workflows/index.ts` stehen jetzt dort.
