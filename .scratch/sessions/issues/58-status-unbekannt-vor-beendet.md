---
stage: verify
---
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

- [x] Ein Test je Stelle (Raster, Umschalter, Board) zeigt eine Session ohne Status vor einer beendeten und hinter einer laufenden.
- [x] Der Rang für „Status unbekannt“ steht nur in `src/shared/session.ts` (Suche: kein `- 0.5`, kein `Object.keys(sessionRank).length`, kein `undefined` am Ende einer eigenen Reihenfolge).

## Comments

- 2026-12-10, angelegt aus dem Gespräch nach Welle 5 (Plan Politur, Welle 6).
- 2026-12-10, umgesetzt (Sonnet, Paket 6.3). `src/shared/session.ts` hat jetzt `unknownRank = 3` neben `sessionRank`; dafür steht `ended` bei 4 (Ränge 0 bis 4, lückenlos). Gelesen von `rasterRank` (damit auch der Store), `statusOrder` im Umschalter (nach Rang sortiert, der Eintrag `undefined` trägt `unknownRank`) und `urgency` im Board (`'none'` gibt `unknownRank`). Kommentare an allen vier Stellen angepasst.
- **Verhaltensänderung (Release-Notes):** Im Umschalter und in der Liste der Sessions am Ticket (`linkedSessions`, Board) steht eine Session ohne Status jetzt vor den beendeten, nicht mehr dahinter. Geändert bewusst: der Test `ordnet wie das Raster: …` in `tests/unit/renderer/src/sessions/session-switcher.test.ts` erwartete `…, 'ended', undefined`; jetzt `…, undefined, 'ended'`. Raster und Store verhalten sich wie zuvor.
- Mitgelöst: Punkt 6 aus codebase-quality/92 (`urgency` setzte lückenlose Ränge voraus, `Object.keys(sessionRank).length`): weg, `urgency` liest `unknownRank`. Ticket 92 nicht angefasst.
- Tests: Raster (`raster-tiles.test.ts`, neuer Fall), Umschalter (geänderter Fall), Board (neu: `tests/unit/shared/workflow/linked-sessions.test.ts`, eigene Datei, weil `board.test.ts` schon über der `max-lines`-Grenze liegt) zeigen je „ohne Status“ nach laufend und vor beendet; `session.test.ts` prüft `unknownRank` zwischen `running` und `ended`.
- Zahlen: `max-lines`-Warnungen 32 vorher, 32 nachher. Typecheck, Lint (0 Fehler) grün; `vitest` für `tests/unit/shared` und `tests/unit/renderer` 4138 Tests grün; `quality:change` ohne Befund bei den Grenzen (Lauf durch, Rest nicht einzeln gelesen). Nicht gelaufen: `npm run check`, E2E.
- Kriterien (nicht abgehakt): 1) erfüllt durch die drei Tests oben; 2) erfüllt, Suche in den vier Dateien: kein `0.5`, kein `Object.keys(sessionRank)`, kein `undefined` am Ende einer eigenen Reihenfolge.
- 2026-12-10, Abschluss Welle 6 (Koordinator): `npm run check` grün auf `a0e3dbe7` (6305 Tests bestanden, 3 erwartet gescheitert: die Windows-Lücken aus terminal/55, 19 übersprungen); `npm run test:e2e` grün auf `f4d0306e` (Stufe fake 143 bestanden, 7 übersprungen; Stufe real 3 bestanden, 1 übersprungen); `quality:change` gegen PR 20 ohne neuen Befund; Standards- und Spec-Review durch, Befunde behoben (`pol/review-6`); CI auf PR 20 grün (Stand `7d9a0ed8`, [Prüfungen](https://github.com/MichaelKayos/Minimap/actions/runs/48577649182), [Electron E2E](https://github.com/MichaelKayos/Minimap/actions/runs/48577648797), Windows und macOS). Kriterien 1 und 2 wie oben belegt. Verhaltensänderung für die Release-Notes: „Status unbekannt“ steht im Umschalter und am Ticket vor den beendeten Sessions. Alle Kriterien abgehakt, in die Prüfspalte.
