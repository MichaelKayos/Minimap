---
stage: verify
---

# 30: Der Explorer hängt Wächter bei jeder Meldung neu an

**What to build:** Der Explorer hängt Wächter bei jeder Meldung neu an.

**Type:** bug

**Blocked by:** –

**Status:** ready-for-agent

Plan: [Politur](../../architecture/specs/politur.md), Paket 1.10. Belege im [Review](../../../docs/review/foundation-review-2.md).

## Was passiert

Der Explorer hängt Wächter bei jeder Meldung neu an. Belege im Review, Abschnitt laut Bezug unten.

## Entwurf

Bezug: Review 3.7 (*Wirkung inferred*). **Was:** Zuerst zählen (Test mit gezähltem Wächter), dann nur neu anhängen, wenn sich die Identität des Ordners geändert hat, und über den Sammler.

## Abnahmekriterien

- [x] Ein Test zählt: 100 Meldungen unter einem aufgeklappten Ordner führen zu höchstens einem neuen Anhängen. Scheitert vorher oder das Ticket endet mit „nicht nachstellbar“.

## Comments

- 2026-12-09, angelegt aus dem Plan Politur, Welle 1.
- 2026-12-09, umgesetzt (Kriterium noch nicht abgehakt, zur Prüfung). Befund: nachstellbar. `entryTouched` rief bei jeder Meldung für einen Eintrag im Ordner darüber `FolderView.reattach()` auf, das den Wächter schloss und neu anhängte: 100 Meldungen führten zu 100 neuen Anhängen (Zahl vorher: 100, mit dem Test in `tests/unit/main/explorer/watch.test.ts` gezählt). Änderung: `reattach()` geht über einen Sammler (`collect`, 50 ms); danach wird nur neu angehängt, wenn sich die Kennung des Ordners (aufgelöster Pfad plus dev/ino aus `EnvironmentFiles.stat`) geändert hat; neu gelesen wird weiter. Zahl nachher: 0 neue Anhängen bei gleichem Ordner, 1 bei einem umgebogenen Verweis (eigener Test). Der bestehende Test zum Neuanhängen bei gleichem Ordner erwartet nun keinen zweiten Wächter.
- 2026-12-10, Abschluss Welle 1: `npm run check` grün (488 Testdateien, 5431 Tests), `npm run quality:change -- --base origin/feature/new-areas-codebase-quality-session-templates` ohne neuen Befund, `npm run test:e2e` grün (alle vier Stufen), CI auf PR 20 (Stand `82069c59`) grün unter Windows und macOS ([Prüfungen](https://github.com/MichaelKayos/Minimap/actions/runs/48430841464), [Electron E2E](https://github.com/MichaelKayos/Minimap/actions/runs/48430841478); unter macOS im zweiten Lauf, der erste scheiterte am Wackelfall aus terminal/31). Alle Kriterien abgehakt, in die Prüfspalte.
