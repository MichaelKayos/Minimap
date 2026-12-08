# 129: Terminal-Lebenszyklus als reine Funktion; ein Helfer fürs Beenden

**What to build:** Besitz, das gestufte Beenden (3 s, dann 1 s), Größe vor dem Start und das Freigeben nach 10 s stehen in `terminals.ts` auf Tabellen auf Modulebene. Das Start-Terminal beendet auf eigene Art und steigert nie. Die Entscheidungen ziehen als reine Funktion nach `src/shared`.

**Type:** task

**Blocked by:** 128, terminal/24, 114

**Status:** ready-for-agent

Bezug: [Review](../../../docs/review/foundation-review.md), Abschnitt 4.6. Plan: [Fundament](../specs/fundament.md), Welle 3.

## Entwurf

- `src/main/terminals.ts:23,34-44,115,219-249`; `start-terminal.ts:48-50` sendet einmal `terminate`.
- `src/shared/terminal-lifecycle.ts`: `next(state, event) → { state, effects }` mit Ereignissen (anhängen, trennen, Größe, gestartet, Ausgabe, Ende, Zeit abgelaufen) und Wirkungen (starten, schreiben, Größe setzen, Kill einer Art, Zeitgeber setzen und löschen, melden). `terminals.ts` führt nur noch die Wirkungen aus.
- Ein Helfer „bitten, nach N s hart beenden“ für Anhängen und Start-Terminal.
- Die Fälle als JSON-Tabelle (Folge von Ereignissen, erwartete Wirkungen).
- Die Regel „nie zwei Prozesse, die in eine Session schreiben“ steht als Invariante in der Tabelle.

## Abnahmekriterien

- [ ] `src/shared/terminal-lifecycle.ts` ist rein (keine Zeit, kein Node) und hat eine Tabelle mit den Fällen aus `tests/unit/main/terminals.test.ts`.
- [ ] `terminals.ts` hält keine Entscheidung über Reihenfolge oder Fristen mehr.
- [ ] Das Start-Terminal steigert zum harten Beenden (Test).
- [ ] E2E-Stufe `fake` ist grün.
- [ ] `npm run check` grün.

## Comments

- 2026-12-08, angelegt aus dem Review `docs/review/foundation-review.md`, Abschnitt 4.6.
