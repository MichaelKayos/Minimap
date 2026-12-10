# 53: Leistungsvertrag: Sendungen an die Oberfläche je Ausgabe-Stoß

**What to build:** Leistungsvertrag: Sendungen an die Oberfläche je Ausgabe-Stoß.

**Type:** task

**Blocked by:** [terminal/51](51-dauerlast-messen.md)

**Status:** ready-for-agent

Plan: [Politur](../../technik/specs/politur.md), Paket 5.10, Größe S, Modell `sonnet`. Belege im [Review](../../../docs/review/foundation-review-2.md).

## Entwurf

Bezug: Ausblick 5.6; Review 8.3. **Was:** Ein Test mit falscher Uhr zählt die Sendungen an die Oberfläche für einen Stoß von 1 MB. Legt die Konvention fest: Dateien `*.performance.test.ts` zählen Vorgänge und messen nie Zeit. **Geprüft:** Den ersten Leistungsvertrag gibt es seit technik/167 (`tests/unit/main/explorer/preview-watch.test.ts`); er zieht in die Konvention um, ebenso der aus 3.3.

## Abnahmekriterien

- [ ] Der Test hält die heutige Zahl fest; die Konvention steht in `docs/architecture.md`.

## Comments

- 2026-12-10, angelegt aus dem Plan Politur, Welle 5.
