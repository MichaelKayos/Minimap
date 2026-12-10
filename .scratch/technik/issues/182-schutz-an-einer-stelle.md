# 182: Schutz für jede Seite an einer Stelle; Ladefehler und hängende Seite sichtbar

**What to build:** Schutz für jede Seite an einer Stelle; Ladefehler und hängende Seite sichtbar.

**Type:** task

**Blocked by:** [technik/181](181-app-schema-statt-file.md)

**Status:** ready-for-agent

Plan: [Politur](../../technik/specs/politur.md), Paket 5.2, Größe S, Modell `opus`. Belege im [Review](../../../docs/review/foundation-review-2.md).

## Entwurf

Bezug: Ausblick 4.2; Review 8.1. **Was:** Navigation, neue Fenster und `webview` werden in `web-contents-created` für jede Seite verboten. **Geprüft:** Heute stehen `will-navigate` und `setWindowOpenHandler` je Fenster in `adapters/electron/windows.ts`. Sie ziehen an die eine Stelle; `web-contents-created` hört schon der Fensterbereich (`page/window-scope.ts`). `did-fail-load` zeigt eine Meldung statt eines leeren Fensters. Bei `unresponsive` (heute nur protokolliert, `page/page-health.ts`) bietet die App Neuladen an, über die vorhandene Rückfrage. Rechtschreibprüfung im Fenster aus. Entwicklerwerkzeuge sind im ausgelieferten Paket aus; das Menü „Diagnose“ hat einen Weg, sie zu öffnen (entschieden am 10. Dezember 2026).

## Abnahmekriterien

- [ ] Ein Test mit falscher Hülle: Eine Seite, die nicht über `createWindows` entstand, ist geschützt.
- [ ] Ein Test: Scheitert das Laden, sieht der Nutzer eine Meldung mit dem Ordner der Protokolle.
- [ ] Im ausgelieferten Paket öffnen sich die Entwicklerwerkzeuge nur über das Menü „Diagnose“ (Test an der Hülle).

## Comments

- 2026-12-10, angelegt aus dem Plan Politur, Welle 5.
