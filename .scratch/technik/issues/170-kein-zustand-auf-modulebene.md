# 170: Kein Zustand auf Modulebene außerhalb der Adapter

**What to build:** Kein Zustand auf Modulebene außerhalb der Adapter.

**Type:** task

**Blocked by:** [technik/167](167-waechter-im-zusammenbau-ein-helfer-fuers-folgen.md), [technik/169](169-electron-aus-der-huelle.md), [sessions/48](../../sessions/issues/48-session-access-als-reine-funktion.md)

**Status:** ready-for-agent

Plan: [Politur](../../technik/specs/politur.md), Paket 2.7, Größe M, Modell `sonnet`. Belege im [Review](../../../docs/review/foundation-review-2.md).

## Entwurf

Bezug: Review 5.2. **Was:** Was übrig ist (`window-title`, `attention-window`, `stop`, `stop-from-window`, `workflow/watch`, Closures in `quit-question`, `leave`, `stop-question`, der Setter `onAttachmentsChanged`), entsteht im Zusammenbau. Der Zähltest wird zu einer ESLint-Regel für `let`, `new Map` und `new Set` auf Modulebene unter `src/main` außerhalb der Adapter.

## Abnahmekriterien

- [ ] Die Regel meldet null Stellen ohne Unterdrückung; der Zähltest ist gelöscht.
- [ ] Zwei Aufrufe von `compose` in einem Test teilen keinen Zustand.

## Comments

- 2026-12-10, angelegt aus dem Plan Politur, Welle 2.
