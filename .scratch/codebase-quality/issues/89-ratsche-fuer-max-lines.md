# 89: Ratsche für `max-lines`

**What to build:** Die Zahl der `max-lines`-Warnungen ist ein Deckel als Zahl: mehr lässt `npm run check` scheitern, weniger meldet, dass der Deckel sinken soll.

**Type:** task

**Blocked by:** [codebase-quality/90](90-workflow-katalog-teilen.md)

**Status:** ready-for-agent

Plan: [Politur](../../technik/specs/politur.md), Paket 6.4, Größe S, Modell `sonnet`.

## Entwurf

Bezug: Entscheidung 6 im Gespräch nach Welle 5 (große Dateien über `max-lines` abbauen, keine eigenen Pakete); [codebase-quality/85](85-zeilen-je-datei.md); Vorbild `MAX_HEALTH_FINDINGS` (`scripts/quality/quality.mjs:39`, Urteil in `scripts/lib/health-ceiling.mjs`).

**Heute:** `max-lines` ist eine Warnung (`eslint.config.js:494-501`: 400 Codezeilen unter `src/`, 450 unter `tests/`); `npm run lint` scheitert nie daran. Am 10. Dezember 2026 sind es 32 Warnungen (15 `src/`, 17 `tests/`). Nach [codebase-quality/90](90-workflow-katalog-teilen.md) fallen die beiden Sprachkataloge weg; erst danach wird gezählt, damit der Deckel nicht mit dem Wert vor dem Teilen startet.

**Was:**
- Eine Zahl als Deckel für die `max-lines`-Warnungen, im Muster von `MAX_HEALTH_FINDINGS`: mehr Warnungen beendet die Prüfung in `npm run check` mit Fehler und nennt die Dateien; weniger meldet „senken“ mit der neuen Zahl, ohne Fehler; gleich ist in Ordnung.
- Der Startwert ist die Zahl nach codebase-quality/90, gezählt und im Ticket belegt.
- Regel dazu (Entscheidung 6): Jede Änderung an einer Datei über der Grenze teilt sie mit. Sie steht im Kommentar am Deckel und in [codebase-quality/85](85-zeilen-je-datei.md).

## Abnahmekriterien

- [ ] `npm run check` scheitert, wenn eine Warnung `max-lines` dazukommt (Probe im Ticket oder Test des Urteils wie `health-ceiling`), und meldet „senken“, wenn eine wegfällt.
- [ ] Der Deckel steht auf der gezählten Zahl nach codebase-quality/90, mit Datum im Kommentar.

## Comments

- 2026-12-10, angelegt aus dem Gespräch nach Welle 5 (Plan Politur, Welle 6).
