---
stage: verify
---

# 03: `AppData` liefert Ergebnisse statt Ausnahmen

**What to build:** `read`, `setKey` und `update` des Ports `AppData` liefern ein Ergebnis aus einer geschlossenen Menge (geschrieben, unverändert, Grund), statt zu werfen oder `void` zu liefern; die Aufrufer mit Merkvariable und eigenem `try` werden darauf umgestellt.

**Type:** task

**Status:** needs-triage

## Befund

- `src/main/ports/app-data.ts:104`: `read` wirft bei einem Lesefehler („Nicht lesbar heißt nicht leer“); `setKey` (`:115`) und `update` (`:123`) geben `void` zurück, auch wenn eine neuere Fassung oder eine beschädigte Datei das Schreiben verhindert. Das widerspricht dem Muster „Ergebnisse, nicht Ausnahmen“ (`docs/architecture.md`, „Fehler und Ergebnisse“).
- Folge: Aufrufer merken sich mit einer Variablen, ob `change` lief, und fangen selbst: `src/main/windows/layout-store.ts:54`, `src/main/sessions/native-store.ts:98`, `src/main/studio/research-pool.ts:83`, `src/main/studio/interview-store.ts:58`, `src/main/studio/persona-evidence.ts:49`, `src/main/workflows/triggers/storage.ts:45`, `src/main/workflows/git/workspaces.ts:42`, `src/main/workflow/return-history.ts:100`. `return-history.ts:102` und `triggers/storage.ts:47` lesen vorher eigens `readChecked`, ein zweiter Zugriff.
- `src/main/workflow/config-store.ts:24` fängt den Wurf von `read` nicht; ein unlesbares `workflow.json` geht über `workflowConfigState` (`src/main/workflow/repo-config.ts:49`) als `unexpected` an die Oberfläche.

## Abnahmekriterien

- [x] `setKey` und `update` geben zurück, ob geschrieben wurde, und sonst einen Grund aus `'unchanged' | 'unsupported-version' | 'corrupt' | 'io'` (oder einer im Ticket begründeten Menge); kein Aufrufer braucht mehr eine Merkvariable dafür.
  - Prüfung: standard · Tests des Adapters und des Fakes decken jeden Grund ab · manual
  - Beleg: test · `app-data/index.test.ts`, `protection.test.ts` und `memory.fake.test.ts` decken die vier Gründe ab; CI-Lauf 51629476979 („CI grün“) · 2ab513aa3
- [x] Lesen wirft nicht mehr; die drei Lesewege (`read`, `inspect`, `readChecked`) sind auf so wenige wie nötig zusammengeführt, und die Wahl steht im Port.
  - Prüfung: standard · Port und Fake tragen dieselbe Form, Konformität grün · manual
  - Beleg: test · ein Leseweg `read` in `src/main/ports/app-data.ts`, Fake mit derselben Form; Konformität und Typen: CI-Lauf 51629476979 („CI grün“) · 2ab513aa3
- [x] Ein unlesbares `workflow.json` der App-Daten führt im Board zur Vorgabe-Konfiguration, nicht zu einem `unexpected`.
  - Prüfung: standard · Test an workflowConfigState mit unlesbarer Datei · manual
  - Beleg: test · `workflow.repo-config.test.ts`: unlesbare lokale Datei führt zur Vorgabe; CI-Lauf 51629476979 („CI grün“) · 2ab513aa3
- [x] Vorhandene Dateien werden unverändert gelesen und geschrieben.
  - Prüfung: standard · Test mit einer Datei des heutigen Stands · manual
  - Beleg: test · `app-data/index.test.ts`; Format der Dateien nicht geändert; CI-Lauf 51629476979 („CI grün“) · 2ab513aa3

## Comments

- 2026-12-24: Gebaut in Pull Request 344.
  - `AppData` hat einen Leseweg: `read` liefert `StoredRead`, `setKey` und `update` liefern `StoredWrite` (`src/main/ports/stored-content.ts`); `inspect` und `readChecked` sind weg. Gründe: `unchanged`, `unsupported-version`, `corrupt`, `io`. `corrupt` beim Schreiben gibt es nur mit `onCorrupt: 'preserve'`, sonst wird die Datei wie bisher gesichert und neu begonnen. Dieselbe Form haben `StoredFile` und `ProfileDocument`.
  - Geändertes Verhalten: Eine Datei einer neueren Fassung wurde an einigen Stellen noch gelesen; jetzt gilt dort die Vorgabe. Pins, Verknüpfungen, Vorlagen und Bausteine meldeten bei neuerer Fassung einen Erfolg, obwohl nichts geschrieben wurde; jetzt `unavailable`. Ein wartender Lauf der Inbox gilt nur als geändert, wenn die Datei geschrieben ist.
  - Wirft die Änderung in `update` selbst, bleibt das eine Ausnahme: Das ist ein Fehler im Code, kein Grund des Speichers.
  - Die Aufrufer aus dem Befund sind inzwischen nach `src/main/adapters/app-data/` umgezogen und dort umgestellt.
- 2026-12-24: In die Prüfspalte. Stand 2ab513aa3, CI-Lauf https://github.com/MichaelKayos/Minimap/actions/runs/51629476979 grün; auch die Plattform-Tests unter macOS und Windows. Auf Wunsch des Nutzers über die CI geprüft: `check:push` und die E2E liefen lokal nicht.
