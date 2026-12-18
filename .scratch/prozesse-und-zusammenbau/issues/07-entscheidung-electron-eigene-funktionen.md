# 07: Entscheidung: Funktionen, die es nur in Electron gibt

**Früher:** `architecture/50`, davor `technik/90`

**What to build:** Vier Funktionen haben unter Tauri keinen oder nur einen teilweisen Ersatz. Je Funktion ist zu entscheiden: behalten (über einen nativen Haken der Webview), vereinfachen oder streichen.

**Type:** grilling

**Status:** ready-for-human — Entscheidung

Bezug: [Review](../../../docs/review/tauri-readiness.md), Abschnitt B4. Plan: [Tauri-Bereitschaft](../../architecture/specs/tauri-readiness.md).

## Entwurf

- Wiederherstellung nach einem Absturz der Seite (`render-process-gone`, `unresponsive`: `page-health.ts`, `windows.ts:87`, `ipc/window-scope.ts:103`). Unter Tauri wurde kein Haken dafür gefunden.
- Berechtigungen der Seite (`compose.ts:188,192`, `permissions.ts`). Tauri hat `on_permission_request`; nach Ticket 15 erlaubt Minimap ohnehin nichts mehr.
- Diagnoseaufzeichnung mit `contentTracing` und `getAppMetrics` (`diagnostics.ts:37,57,92`). Kein Ersatz; `sysinfo` deckt die Prozesswerte.
- Die übrigen Systemmeldungen (`message-box.ts`, sechs Aufrufer, zwei davon mit drei Knöpfen). plugin-dialog erlaubt nur drei feste Knopfformen; ADR 0011 nennt die übrigen Meldungen schon als Kandidaten für Rückfragen in der App.

## Abnahmekriterien

- [ ] Je Funktion steht die Entscheidung in einem ADR oder als Nachtrag zu ADR 0011.
- [ ] Folgetickets sind angelegt, wo sich daraus Arbeit ergibt.

## Comments
