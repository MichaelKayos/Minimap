# 52: Overlays: ein Zustand für den offenen Dialog; eine Rückfrage

**What to build:** Overlays: ein Zustand für den offenen Dialog; eine Rückfrage.

**Type:** task

**Blocked by:** [app-rahmen/49](49-befehle-und-tasten-aus-dem-register.md)

**Status:** ready-for-agent

Plan: [Politur](../../technik/specs/politur.md), Paket 4.7, Größe M, Modell `opus`. Belege im [Review](../../../docs/review/foundation-review-2.md).

## Entwurf

Bezug: Ausblick 3.7; Review 6, 8.2. **Was:** Welcher Dialog offen ist, ist ein Zustand (eine Vereinigung) statt Marken mit handgeschriebenem Ausschluss; das Overlay ist angemeldet, sobald der Zustand gesetzt ist, auch während der Dialog nachlädt. Die Abfragen `dialog[open]` (heute 4; Ausblick: drei, Review: fünf) fragen den Stapel. Eine Rückfrage `confirm({ title, body, action, destructive })` als Baustein für die Dialoge, die nur fragen.

## Abnahmekriterien

- [ ] Ein neuer Dialog braucht keine Zeile Ausschluss gegen andere.
- [ ] Keine Abfrage des DOM nach offenen Dialogen (Lint).
- [ ] E2E `06-rueckfragen` unverändert grün.

## Comments

- 2026-12-10, angelegt aus dem Plan Politur, Welle 4. Zahlen auf `1d08ee9e` (nach dem Merge der Felder) nachgezählt, siehe Spalte „Nach Welle 3“ der Messlatte.
