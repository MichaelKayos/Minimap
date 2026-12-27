---
stage: verify
---

# 15: Kopieren im Übernahme-Hinweis über den Vertrag

**Früher:** `technik/47`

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

- Der Hauptprozess schreibt nur aus dem Fenster mit Fokus (security/02). E2E-Fall zur Übernahme beobachten.

## Abnahmekriterien

- [x] Komponententest: Klick auf Kopieren ruft `api.clipboard.writeText('/bg')` und zeigt die Bestätigung.
- [x] Die Seite bekommt keine Berechtigung mehr: `clipboard-sanitized-write` wird abgelehnt, mit Test in `permissions.test.ts`.
- [x] Kein `navigator.clipboard` mehr unter `src/renderer`.
- [x] `npm run check` grün.

## Comments

- `tests/e2e/minimap.e2e.mjs` (Probe der Seitenrechte, um Zeile 3360): die Probe erwartete bisher, dass `navigator.clipboard.writeText` gelingt; sie erwartet jetzt die Ablehnung und eine unveränderte Zwischenablage. E2E läuft beim Koordinator; dieser Fall und der Übernahme-Fall (Kopieren von `/bg`) sind zu beobachten.
- `copyFailed` (de/en) entfällt, `writeText` meldet nichts zurück.
- `src/main/permissions.ts` behält die Funktion `allowsPermission` (immer `false`), damit `compose.ts` und der Test unverändert angebunden bleiben. In `compose.ts` nur ein Kommentar.
