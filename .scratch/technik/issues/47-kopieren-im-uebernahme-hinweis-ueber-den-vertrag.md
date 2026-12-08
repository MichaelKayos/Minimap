# 47: Kopieren im Übernahme-Hinweis über den Vertrag

**What to build:** `TakeOverHint.vue` kopiert `/bg` über `api.clipboard.writeText` statt über `navigator.clipboard`. Damit braucht die Seite keine Berechtigung mehr, und `clipboard-sanitized-write` fällt aus `permissions.ts`.

**Type:** task

**Status:** ready-for-agent

Bezug: [Review](../../../docs/review/tauri-readiness.md), Abschnitt A4. Plan: [Tauri-Bereitschaft](../specs/tauri-readiness.md).

## Entwurf

- `TakeOverHint.vue:20` ruft `api.clipboard.writeText('/bg')`, wie schon `StartupHint.vue:21` und `TerminalPane.vue:191`.
- `writeText` ist eine Nachricht ohne Antwort. Der Zustand „fehlgeschlagen“ der Komponente ist damit nicht mehr erreichbar und entfällt samt Text, falls sonst nichts ihn nutzt.
- `src/main/permissions.ts` erlaubt `clipboard-sanitized-write` nicht mehr; den Kommentar am Permission-Handler in `src/main/app/compose.ts` anpassen.

## Dateien

- `src/renderer/src/components/TakeOverHint.vue` (+ Test)
- `src/main/permissions.ts` (+ Test)
- `src/main/app/compose.ts` (nur Kommentar)

## Risiken

- Der Hauptprozess schreibt nur aus dem Fenster mit Fokus (technik/32). E2E-Fall zur Übernahme beobachten.

## Abnahmekriterien

- [ ] Komponententest: Klick auf Kopieren ruft `api.clipboard.writeText('/bg')` und zeigt die Bestätigung.
- [ ] Die Seite bekommt keine Berechtigung mehr: `clipboard-sanitized-write` wird abgelehnt, mit Test in `permissions.test.ts`.
- [ ] Kein `navigator.clipboard` mehr unter `src/renderer`.
- [ ] `npm run check` grün.

## Comments
