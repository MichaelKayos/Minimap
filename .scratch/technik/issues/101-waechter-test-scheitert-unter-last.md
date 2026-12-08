# 101: Test „nimmt eine gemeldete Datei auf, nur wenn sie sich geändert hat“ scheitert unter Last

**What to build:** Der Test in `tests/unit/main/adapters/claude-data/watch-folder.test.ts` scheitert im vollen Lauf gelegentlich mit `size: 0` statt `3`; einzeln ist er grün.

**Type:** bug

**Status:** ready-for-agent

Bezug: [Review](../../../docs/review/foundation-review.md), Abschnitt 3.7. Plan: [Fundament](../specs/fundament.md), Welle 0.

## Was passiert

Der Test in `tests/unit/main/adapters/claude-data/watch-folder.test.ts` scheitert im vollen Lauf gelegentlich mit `size: 0` statt `3`; einzeln ist er grün.

## Was passieren sollte

Der Test ist auch unter Last grün.

## Schritte zum Nachstellen

1. `npm run check` auf einer ausgelasteten Maschine.
2. Gesehen am 8. Dezember 2026 im ersten Lauf; acht Einzelläufe und ein zweiter Gesamtlauf waren grün.

## Entwurf

- Zeile 95 meldet `touched` und schreibt gleich danach `writeFile(file, '123')`, ohne auf das eingereihte `stat` zu warten. Unter Last sieht `stat` die Datei gekürzt und noch nicht geschrieben; `waitFor(length 2)` fängt dann `[1, 0]`.
- Der Fehler liegt im Test, nicht in `watch-folder.ts`: Dort berichtigt die nächste Meldung den Stand. Der Test wartet, bis die erste Meldung ohne Änderung verarbeitet ist, bevor er schreibt.

## Abnahmekriterien

- [ ] Der Test ist so gebaut, dass die Reihenfolge feststeht (kein Schreiben, während ein `stat` aussteht).
- [ ] 50 Läufe der Datei nacheinander unter künstlicher Last (parallel laufender `npm test`) sind grün; das Ergebnis steht unter `## Comments`.
- [ ] `npm run check` grün.

## Comments

- 2026-12-08, angelegt aus dem Review `docs/review/foundation-review.md`, Abschnitt 3.7.
