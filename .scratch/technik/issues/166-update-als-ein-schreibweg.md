# 166: `update` als der eine Schreibweg

**What to build:** `update` als der eine Schreibweg.

**Type:** task

**Blocked by:** [dateien/28](../../dateien/issues/28-neue-datei-atomar.md), [dateien/29](../../dateien/issues/29-reste-textschreiber-app-daten.md)

**Status:** ready-for-agent

Plan: [Politur](../../technik/specs/politur.md), Paket 2.1, Größe L, Modell `opus`. Belege im [Review](../../../docs/review/foundation-review-2.md).

## Entwurf

Bezug: Review 5.1, 8.2. **Was:** `update(environment, entry, fn, { expect?, create? })` mit einem Ergebnistyp. Die acht Abläufe „lesen, Hash vergleichen, rechnen, `writeText`“ (Ticket, Spezifikation, Epic, Sunset, Repo-Konfiguration, Vorlage, Canvas, Editor) gehen darüber; für Tickets ein Helfer, der das Frontmatter ändert. `serially` in `write-queue.ts` bleibt nur für die Vergabe von Nummern. Das Speichern im Editor behält `version` und Form und wird ein Aufruf statt fünf; `writing()` mit `realpathSync` entfällt, wenn die Vorschau es nicht mehr braucht. `Resolved.target` verlässt den Port nicht mehr, außer für Papierkorb, Öffnen und Wächter, und heißt dort so.

## Abnahmekriterien

- [ ] `writeText` hat außerhalb der Adapter keinen Aufrufer mehr, oder jeder verbliebene ist im Ticket begründet.
- [ ] Die Zahl der Ergebnis-Typen und Übersetzer aus `FileReason` vorher und nachher steht im Ticket (heute 8 und 5).
- [ ] Die Konformität (`fixtures/files/`) deckt `update` mit `expect` und `create`; `memoryFiles` besteht dieselbe Suite für die Methoden, die es anbietet.
- [ ] Die vorhandenen Wettlauf-Tests laufen unverändert grün.

## Comments

- 2026-12-10, angelegt aus dem Plan Politur, Welle 2.
