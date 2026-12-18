# 02: App-Daten mit `flush` schreiben und mit BOM lesen

**What to build:** `writeJsonFile` schreibt die Temp-Datei mit `flush` wie der Datei-Port, und `readJsonFileChecked` liest eine Datei mit BOM wie eine ohne.

**Type:** task

**Status:** needs-triage

## Befund

- `src/main/adapters/app-data/json-file.ts:49`: `writeFileSync(draft, JSON.stringify(value, null, 2))` ohne `flush`. Der Datei-Port (`src/main/adapters/node-files/write.ts:255`) und die Inbox (`src/main/adapters/app-data/inbox-host.ts:61`) schreiben mit `flush: true`. Nach einem Stromausfall kann die umbenannte Datei leer sein; der Adapter hält sie dann für kaputt und sichert sie weg, die Einstellungen sind auf Vorgabe.
- `src/main/adapters/app-data/json-file.ts:27`: `JSON.parse(text)` ohne `stripBom` (`src/shared/text-shape.ts:37`). Wer `settings.json` von Hand mit BOM speichert, verliert beim nächsten Setzen alle Schlüssel in die Sicherung `.corrupt-…` (`src/main/adapters/app-data/index.ts:47`). Für Projektdateien ist das gelöst (daten-und-persistenz/10).

## Abnahmekriterien

- [ ] Die Temp-Datei der App-Daten liegt vor dem Umbenennen auf der Platte (`flush`), auch auf dem Weg mit Wiederholen unter Windows.
  - Prüfung: standard · Test zeigt, dass writeJsonFile mit flush schreibt und das Ersetzen unverändert bleibt · manual
- [ ] Eine Datei der App-Daten mit UTF-8-BOM wird gelesen wie ohne und nicht als kaputt gesichert.
  - Prüfung: standard · Test mit einer Datei mit BOM liefert ihren Inhalt, keine .corrupt-Datei entsteht · manual
- [ ] Die bestehenden Tests unter `tests/unit/main/adapters/app-data/` bleiben grün.
  - Prüfung: standard · keine Änderung an bestehenden Erwartungen · manual

## Comments
