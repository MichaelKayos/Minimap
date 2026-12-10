# 81: Ein Alias für `src` in Tests

**What to build:** Ein Alias für src in Tests.

**Type:** task

**Blocked by:** [dateien/31](../../dateien/issues/31-update-lehnt-schreibgeschuetzt-ab.md), [technik/174](../../technik/issues/174-besitz-primitiv-und-window-part.md), [sessions/49](../../sessions/issues/49-sessionliste-ueber-follow.md), [technik/175](../../technik/issues/175-terminals-teilen-follow-workflow-write-queue.md), [sessions/50](../../sessions/issues/50-busy-als-ergebnis.md), [codebase-quality/78](78-sperrliste-alte-ergebnisformen.md), [codebase-quality/79](79-eslint-config-aus-tabelle.md), [codebase-quality/80](80-ordnerregel-der-oberflaeche.md)

**Status:** ready-for-agent

Plan: [Politur](../../technik/specs/politur.md), Paket 3.9, Größe S, Modell `sonnet`. Belege im [Review](../../../docs/review/foundation-review-2.md).

## Entwurf

Bezug: Ausblick 3.11 (der Teil, der fast jede Datei berührt). **Was:** Ein Alias für `src` in Tests (Vitest und `tsconfig` der Tests), statt bis zu sechs `../`. Eine Regel verbietet neue Importe mit vier oder mehr `../` unter `tests/`. Mechanisch, ein Commit.

## Abnahmekriterien

- [ ] Kein Import in `tests/` mit vier oder mehr `../`; eine Probe mit einem neuen scheitert an der Regel.
- [ ] Die Zahl der Testdateien und Tests ist vorher und nachher gleich (im Ticket).

## Comments

- 2026-12-10, angelegt aus dem Plan Politur, Welle 3.
