# 03: Zuordnung der Metriken in ENVIRONMENT.md

**What to build:** `ENVIRONMENT.md` kennt den Abschnitt `metrics` mit CI-Workflow und Labels; Minimap liest ihn und schreibt ihn nach Ansicht der Änderung.

**Plan:** [Spezifikation](../spec.md), Entscheidung 3, Festlegung „Felder in `ENVIRONMENT.md`“, ADR 0038

**Type:** task

**Status:** ready-for-agent

Stellen: `src/shared/environment-file/` (`model.ts`, `read.ts`, `edit.ts`), `src/shared/contract/environment-file.ts`, Katalog `environment-file.ts` in Deutsch und Englisch. Ein eigenes Feld in den Einstellungen gehört nicht dazu; der Dialog entsteht in 06.

## Abnahmekriterien

- [ ] `workflow`, `active` und `waiting` werden gelesen; ein ungültiger Wert steht in `invalid` und verwirft die übrigen Felder nicht.
  - Prüfung: standard · Unit-Test grün · manual
- [ ] `workflow` nimmt nur einen Dateinamen auf `.yml` oder `.yaml` an, keinen Pfad.
  - Prüfung: standard · Unit-Test grün · manual
- [ ] Schreiben lässt Text, Kommentare, unbekannte Schlüssel und Reihenfolge unverändert; leere Angaben entfernen den Abschnitt.
  - Prüfung: standard · Unit-Test grün · manual
- [ ] Diff und Schreiben laufen über den vorhandenen Vertrag, mit Prüfung des gelesenen Stands; eine zwischendurch geänderte Datei wird nicht überschrieben.
  - Prüfung: standard · Unit-Test grün · manual
- [ ] Das Speichern in Einstellungen › Ordner erhält einen vorhandenen Abschnitt `metrics`.
  - Prüfung: standard · Unit-Test grün · manual

## Comments
