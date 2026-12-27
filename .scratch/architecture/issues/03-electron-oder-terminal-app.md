---
description: "Bleibt die App bei Electron, oder wird sie als Terminal-App gebaut?"
---

# 03: Electron oder Terminal-App?

**Früher:** `technik/04`, davor `session-app/12`

Map: [Session-App](../../sessions/specs/session-app-map.md)

**Type:** grilling

**Status:** resolved

**Blocked by:** 02

## Question

Bleibt es bei Electron aus [Technik festlegen](01-technik-festlegen.md) (siehe ADR 0001), oder wird die App als Terminal-App gebaut? Grundlage ist [Lässt sich die Oberfläche als Terminal-App umsetzen?](02-oberflaeche-als-terminal-app.md).

Zu klären:
- Welche Abstriche bei Layout und Explorer sind für eine Terminal-App akzeptabel?
- Wiegen die Vorteile (klein, läuft über SSH, kein Electron) die Abstriche auf?
- Falls Wechsel: Welche Teile von „Technik festlegen“ gelten weiter, welche werden ersetzt (neue ADR, die ADR 0001 ablöst)?

## Answer

- **v1 bleibt bei Electron**, so wie in [Technik festlegen](01-technik-festlegen.md) und [ADR 0001](../../../docs/adr/0001-electron-statt-tauri.md) festgelegt. Alles aus „Technik festlegen“ gilt unverändert, eine neue ADR braucht es nicht.
- **Terminal-App wird zurückgestellt** und bleibt eine Idee für später. Sie ist nicht Teil von v1.
- Die Abstriche einer Terminal-App (Live-Kacheln, Bilder, Cmd+P, Rechtsklick, Ziehen) wurden deshalb nicht weiter abgewogen. Die Grundlage dafür steht in [Lässt sich die Oberfläche als Terminal-App umsetzen?](02-oberflaeche-als-terminal-app.md).
