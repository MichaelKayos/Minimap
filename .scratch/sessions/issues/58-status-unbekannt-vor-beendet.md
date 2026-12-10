# 58: „Status unbekannt“ steht überall vor `ended`

**What to build:** Umschalter und Board stellen eine Session ohne bekannten Status vor die beendeten, wie Raster und Store; der Rang dafür steht einmal neben `sessionRank`.

**Type:** task

**Blocked by:** –

**Status:** ready-for-agent

Plan: [Politur](../../technik/specs/politur.md), Paket 6.3, Größe S, Modell `sonnet`.

## Entwurf

Bezug: Entscheidung 5 im Gespräch nach Welle 5; offene Frage aus [sessions/53](53-rangfolge-der-status.md) (Comments).

**Heute** (auf `4a1d3d96`): Raster und Store stellen „Status unbekannt“ vor `ended` (`rasterRank` in `src/renderer/src/sessions/raster-tiles.ts:16-19`: `sessionRank.ended - 0.5`; gelesen von `src/renderer/src/stores/sessions.ts:28`). Der Umschalter stellt ihn hinter alle (`statusOrder` in `src/renderer/src/sessions/session-switcher.ts:5-13`, `undefined` am Ende), das Board ebenso (`urgency` in `src/shared/workflow/board.ts:266-268`: `'none'` bekommt `Object.keys(sessionRank).length`). Der Kommentar an `sessionRank` (`src/shared/session.ts:10-15`) sagt: „wo ‚Status unbekannt‘ steht, regelt jede Stelle selbst“.

**Was:**
- Der Rang für „Status unbekannt“ steht einmal neben `sessionRank` in `src/shared/session.ts`, zwischen `running` und `ended`.
- `rasterRank`, `statusOrder` im Umschalter und `urgency` im Board lesen ihn; keine Stelle rechnet ihn selbst aus.
- Die Kommentare an `sessionRank`, `rasterRank`, `statusOrder` und `urgency` sagen die eine Regel.
- Verhaltensänderung für die Release-Notes: Im Umschalter und in der Liste der Sessions am Ticket steht eine Session ohne Status jetzt vor den beendeten.

## Abnahmekriterien

- [ ] Ein Test je Stelle (Raster, Umschalter, Board) zeigt eine Session ohne Status vor einer beendeten und hinter einer laufenden.
- [ ] Der Rang für „Status unbekannt“ steht nur in `src/shared/session.ts` (Suche: kein `- 0.5`, kein `Object.keys(sessionRank).length`, kein `undefined` am Ende einer eigenen Reihenfolge).

## Comments

- 2026-12-10, angelegt aus dem Gespräch nach Welle 5 (Plan Politur, Welle 6).
