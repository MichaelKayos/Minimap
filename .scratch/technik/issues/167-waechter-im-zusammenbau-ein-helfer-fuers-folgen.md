# 167: Wächter über den Zusammenbau; ein Helfer fürs Folgen

**What to build:** Wächter über den Zusammenbau; ein Helfer fürs Folgen.

**Type:** task

**Blocked by:** [dateien/30](../../dateien/issues/30-explorer-haengt-waechter-neu-an.md)

**Status:** ready-for-agent

Plan: [Politur](../../technik/specs/politur.md), Paket 2.3, Größe M, Modell `opus`. Belege im [Review](../../../docs/review/foundation-review-2.md).

## Entwurf

Bezug: Review 5.3. **Was:** `FileWatcher` ist Teil von `AppParts`. Ein Helfer `follow({ read, same, publish })` (sammeln, ein Lesen zur Zeit, veraltet-Marke, gleich bleibt still, Stand-Zähler) ersetzt die drei Kopien; eine Variante mit Abfrage die vier Abfrage-Schleifen, mit längerem Abstand, solange sich nichts ändert. Ein Fake des Wächters unter `tests/fakes/` statt drei.

## Abnahmekriterien

- [ ] Keine Datei außerhalb von `app/` importiert den chokidar-Adapter.
- [ ] Die Schleife steht einmal; ein neues beobachtetes Ding braucht kein eigenes (Rezept in `docs/howto/`).
- [ ] Ein Leistungsvertrag: Abfragen je Minute einer unveränderten Vorschau.

## Comments

- 2026-12-10, angelegt aus dem Plan Politur, Welle 2.
