# 03: `AppData` liefert Ergebnisse statt Ausnahmen

**What to build:** `read`, `setKey` und `update` des Ports `AppData` liefern ein Ergebnis aus einer geschlossenen Menge (geschrieben, unverändert, Grund), statt zu werfen oder `void` zu liefern; die Aufrufer mit Merkvariable und eigenem `try` werden darauf umgestellt.

**Type:** task

**Status:** needs-triage

## Befund

- `src/main/ports/app-data.ts:104`: `read` wirft bei einem Lesefehler („Nicht lesbar heißt nicht leer“); `setKey` (`:115`) und `update` (`:123`) geben `void` zurück, auch wenn eine neuere Fassung oder eine beschädigte Datei das Schreiben verhindert. Das widerspricht dem Muster „Ergebnisse, nicht Ausnahmen“ (`docs/architecture.md`, „Fehler und Ergebnisse“).
- Folge: Aufrufer merken sich mit einer Variablen, ob `change` lief, und fangen selbst: `src/main/windows/layout-store.ts:54`, `src/main/sessions/native-store.ts:98`, `src/main/studio/research-pool.ts:83`, `src/main/studio/interview-store.ts:58`, `src/main/studio/persona-evidence.ts:49`, `src/main/workflows/triggers/storage.ts:45`, `src/main/workflows/git/workspaces.ts:42`, `src/main/workflow/return-history.ts:100`. `return-history.ts:102` und `triggers/storage.ts:47` lesen vorher eigens `readChecked`, ein zweiter Zugriff.
- `src/main/workflow/config-store.ts:24` fängt den Wurf von `read` nicht; ein unlesbares `workflow.json` geht über `workflowConfigState` (`src/main/workflow/repo-config.ts:49`) als `unexpected` an die Oberfläche.

## Abnahmekriterien

- [ ] `setKey` und `update` geben zurück, ob geschrieben wurde, und sonst einen Grund aus `'unchanged' | 'unsupported-version' | 'corrupt' | 'io'` (oder einer im Ticket begründeten Menge); kein Aufrufer braucht mehr eine Merkvariable dafür.
  - Prüfung: standard · Tests des Adapters und des Fakes decken jeden Grund ab · manual
- [ ] Lesen wirft nicht mehr; die drei Lesewege (`read`, `inspect`, `readChecked`) sind auf so wenige wie nötig zusammengeführt, und die Wahl steht im Port.
  - Prüfung: standard · Port und Fake tragen dieselbe Form, Konformität grün · manual
- [ ] Ein unlesbares `workflow.json` der App-Daten führt im Board zur Vorgabe-Konfiguration, nicht zu einem `unexpected`.
  - Prüfung: standard · Test an workflowConfigState mit unlesbarer Datei · manual
- [ ] Vorhandene Dateien werden unverändert gelesen und geschrieben.
  - Prüfung: standard · Test mit einer Datei des heutigen Stands · manual

## Comments
