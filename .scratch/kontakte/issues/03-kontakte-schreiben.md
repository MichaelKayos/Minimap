# 03: Kontakte anlegen, bearbeiten und löschen

**What to build:** Schreibweg für Kontakte über den Dateiport: anlegen, Felder und Text ändern, löschen nach Bestätigung.

**Type:** task

**Blocked by:** 02

**Status:** needs-triage — wartet auf Abnahme des Clickdummys 01

[Plan](../spec.md) V2, E4, V8, V12 · Vorbild: `src/main/agent-inbox/profile-writer.ts`

## Abnahmekriterien

- [ ] Anlegen schreibt atomar und ersetzt keine vorhandene Datei; eine belegte ID liefert `reason: 'exists'`.
- [ ] Bearbeiten erhält unbekannte Felder, Reihenfolge und Text, soweit sie nicht geändert wurden.
- [ ] Löschen nur nach Bestätigung; der Dialog sagt, dass die Git-Historie bleibt.
- [ ] Fehler kommen als Ergebnis mit `reason`, nie als geworfener Fehler oder freier Text.
- [ ] Minimap ändert `.gitignore` nicht.

## Comments
