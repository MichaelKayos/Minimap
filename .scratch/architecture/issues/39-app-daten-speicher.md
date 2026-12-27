---
stage: verify
---

# 39: App-Daten-Speicher

**Früher:** `technik/73`

**What to build:** Ein Port `src/main/ports/app-data.ts` liest und schreibt die Dateien der App im Nutzerdatenordner. `settings.json` hat heute sechs Schreiber mit je eigener Pfadfunktion, die alle lesen, ändern und zurückschreiben.

**Type:** task

**Blocked by:** 19

**Status:** ready-for-agent

Bezug: [Review](../../../docs/review/tauri-readiness.md), Abschnitt D9. Plan: [Tauri-Bereitschaft](../specs/tauri-readiness.md).

## Entwurf

- `interface AppData { read(file: AppFile): unknown; setKey(file: AppFile, key: string, value: unknown | undefined): void; replace(file: AppFile, value: unknown): void }`. Der Port reiht Schreibzugriffe je Datei.
- Adapter über das vorhandene `json-file.ts`.
- Aufrufer: `auto-save.ts`, `language.ts`, `workflow/preferences.ts`, `sidebar-width.ts`, `ipc/routes/setup.ts:34-55`, `window-state-store.ts`, `workflow/config-store.ts`, `new-session-choices.ts`, `recent-environments.ts`, `sessions/started-from.ts`.

## Dateien

- `src/main/ports/app-data.ts` (neu), Adapter (+ Test)
- die genannten Aufrufer und ihre Tests
- `src/main/app/compose.ts`

## Risiken

- Format und Schlüssel der Dateien dürfen sich nicht ändern: vorhandene Einstellungen der Nutzer müssen weiter gelesen werden.

## Abnahmekriterien

- [x] Test: Zwei Schlüssel derselben Datei, direkt nacheinander gesetzt, bleiben beide erhalten.
- [x] Test mit einer `settings.json` im heutigen Format: alle Werte werden gelesen wie vorher.
- [x] Kein Aufrufer baut den Pfad einer App-Datei selbst.
- [x] `npm run check` grün.

## Comments

- Port `src/main/ports/app-data.ts` mit `AppData` (`read`, `setKey`, `replace`) und `APP_FILES` (die sechs Dateinamen, darunter `settings.json` genau einmal; `AppFile` ist daraus abgeleitet). Adapter `src/main/adapters/app-data/index.ts` (`createAppData(pathOf)`) über `json-file.ts`, das dafür von `src/main/` nach `adapters/app-data/` zog (Adapter importieren nur Ports und `shared`). `asObject` zog nach `src/shared/as-object.ts`.
- Eingesetzt in `app/compose.ts`: `provideAppData(createAppData(appFile))` (`src/main/app-data.ts` hält den Speicher, `appData()` wirft davor). Die reinen Module (`recent-environments`, `new-session-choices`, `workflow/config-store`, `workflow/repo-config`, `sessions/started-from`) nehmen statt einer Dateipfad-Zeichenkette den `AppData`.
- Abweichung vom Ticket 19: `SETTINGS_FILE` in `app-files.ts` entfällt, der Name steht jetzt nur in `APP_FILES.settings`.
- Reihung der Schreibzugriffe: Der Adapter arbeitet durchweg synchron; Lesen, Ändern und Schreiben von `setKey` kann kein anderer Aufruf unterbrechen. Eine eigene Warteschlange gibt es nicht. Ein zweiter Prozess schreibt nicht mit (Einzelinstanz-Sperre in `compose`).
- `workflow/preferences.ts` setzt mehrere Schlüssel jetzt mit je einem `setKey` (bis zu vier Schreibvorgänge statt einem). Dateiformat und Atomarität je Schreibvorgang bleiben (`writeJsonFile` unverändert); ein Abbruch mitten dazwischen könnte aber einen Teil der Wahl speichern.
- `window-state-store.ts` nutzt `replace` mit dem bisherigen Lesen-und-Zusammenführen statt `setKey`, damit das Verhalten bei einer nicht lesbaren Datei gleich bleibt (bisher fing `readAll` den Fehler und schrieb den einen Eintrag neu).
- Das dritte Kriterium gilt für die Dateien der App (`AppFile`). Drei Ordner im Nutzerdatenordner baut `appFile()` weiter: `diagnostics`, die lokalen Session-Vorlagen und die Setup-Vorlagen. Das sind keine JSON-Dateien des Ports.
- `ipc/routes/new-session.ts` (Ticket 21 arbeitet parallel daran): nur `choicesFilePath()` wurde durch `appData()` ersetzt.
- E2E nicht gelaufen (läuft beim Koordinator): Fälle zu Einstellungen in `settings.json` (Sprache, Seitenleistenbreite, Board-Einstellungen, Setup-Angebot), zuletzt geöffnete Umgebungen, `new-session.json`, Fensterlage.
