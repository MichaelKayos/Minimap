# 73: App-Daten-Speicher

**What to build:** Ein Port `src/main/ports/app-data.ts` liest und schreibt die Dateien der App im Nutzerdatenordner. `settings.json` hat heute sechs Schreiber mit je eigener Pfadfunktion, die alle lesen, ändern und zurückschreiben.

**Type:** task

**Blocked by:** 51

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

- [ ] Test: Zwei Schlüssel derselben Datei, direkt nacheinander gesetzt, bleiben beide erhalten.
- [ ] Test mit einer `settings.json` im heutigen Format: alle Werte werden gelesen wie vorher.
- [ ] Kein Aufrufer baut den Pfad einer App-Datei selbst.
- [ ] `npm run check` grün.

## Comments
