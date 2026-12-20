# 02: Modell, Lesen und Fälligkeit

**What to build:** Reine Funktionen in `src/shared/routines/` lesen eine Routinen-Datei mit Valibot je Feld, verstehen `every` und berechnen nächste Fälligkeit und Zustand als Wort, mit Unit-Tests.

Plan: [Routinen](../spec.md), D3, D4, D8, D10, V1–V6, V9. [ADR 0043](../../../docs/adr/0043-routinen-als-markdown-dateien-in-minimap.md).

**Type:** task

**Status:** ready-for-agent

## Abnahmekriterien

- [ ] `src/shared/routines/model.ts` liest die Frontmatter aus [Format](../spec.md#format) mit Valibot je Feld: `schema_version: 1`, `title`, `assignee` nach `participantSchema` (`human:` und `agent:`, D1, D8), `every`, `starts`, `last_done`, `last_done_by`, optional `workflow` oder `template`, `paused` (Vorgabe `false`). Die ID kommt aus dem Dateinamen nach `profileIdSchema` (V9). Kein Cast; das Objekt prüft `isRecord` aus `src/shared/util/as-object.ts`.
  - Prüfung: standard · Unit-Tests unter `tests/unit/shared/routines/` lesen eine gültige Datei je Feld und eine mit unbekannten Schlüsseln · manual
- [ ] Eine Datei, die nicht passt, liefert ein Ergebnis mit `reason` aus einer geschlossenen Menge (`unreadable`, `newer-version`, `invalid-title`, `invalid-assignee`, `invalid-every`, `invalid-date`, `missing-start`, `done-in-future`, `workflow-and-template`), nie eine Ausnahme (D3).
  - Prüfung: standard · je Grund ein Test, keiner wirft · manual
- [ ] `every` nimmt eine ganze Zahl von 1 bis 999 mit `d`, `w`, `m` oder `y` an (`3d`, `2w`, `1m`, `1y`); `0d`, `1.5w`, `3x`, `1 m`, `-1d` und leer sind ungültig (D10, V4).
  - Prüfung: standard · Tabelle gültiger und ungültiger Werte im Test · manual
- [ ] Die nächste Fälligkeit ist `last_done + every`, ohne `last_done` das Datum `starts` (D4). Gerechnet wird in Kalendertagen (V1); `1m` ab 2027-01-31 ergibt 2027-02-28, ab 2028-01-31 ergibt 2028-02-29, `1y` ab 2028-02-29 ergibt 2029-02-28 (V4).
  - Prüfung: standard · Tests mit diesen Daten und über einen Jahreswechsel · manual
- [ ] Der Zustand ist eine Funktion von Routine und heutigem Datum: *pausiert* vor allem anderen, *fällig* am Tag der Fälligkeit, *überfällig* ab dem Tag danach mit der Zahl der Tage, *erledigt* vor der Fälligkeit mit `last_done`, *geplant* vor `starts` ohne `last_done` (V2, V3), *ungültig* mit Grund. `last_done` nach heute ist *ungültig* (`done-in-future`, V5).
  - Prüfung: review · Tests für jeden Zustand und die Tage 0, 1 und 2 nach der Fälligkeit; Review prüft V2/V3 gegen die Spec · manual
- [ ] `workflow` und `template` zugleich ergeben `workflow-and-template` (V6).
  - Prüfung: standard · Test · manual
- [ ] Eine reine Funktion erzeugt die geänderte Datei für „Erledigt“ (`last_done`, `last_done_by`), „Neu zuweisen“ (`assignee`), „Ändern“ (alle Felder und die Schritte, auch `paused`, für den Editor aus 04) und „Anlegen“; Text, unbekannte Schlüssel und die Reihenfolge der bekannten bleiben erhalten (V9).
  - Prüfung: standard · Tests vergleichen Eingabe und Ausgabe Zeile für Zeile · manual
- [ ] Fixtures liegen unter `fixtures/routinen/`, nicht unter `src/`. Die Wörter der Zustände und die Texte der Gründe stehen im Katalog `src/shared/i18n/de/` und `src/shared/i18n/en/`.
  - Prüfung: standard · Katalogtest findet alle Schlüssel in beiden Sprachen · manual

## Comments

- 2026-12-20 · V1–V9 hat der Nutzer bestätigt (siehe Spec). Ändert die Abnahme des Clickdummys 01 eine davon, gilt die geänderte.

- 2026-12-20 · Übergabe an den Autopilot.
