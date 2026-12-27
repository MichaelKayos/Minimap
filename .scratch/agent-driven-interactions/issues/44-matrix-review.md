---
stage: verify
---

# 44: Matrix und Sammelreview bereitstellen

**What to build:** Implementiere matrix und batch über die Typregistrierung aus 42. Trenne berechnete Rangfolge, persönliche Wahl und bestätigte Entscheidungen. Nutze die Datensichten aus 37.

**Type:** task

**Blocked by:** 37, 42

**Status:** needs-triage

Plan: [Q14, Q38, Q55, E7–8, Q84](../specs/entscheidungen.md) · [MCP-Kurzformat](../specs/mcp/README.md) · [Clickdummy](../prototype/auswahlseiten/README.md#alltagskomponenten-ausprobieren) · [Auftrag 44](../specs/uebergabe.md#auftrag-44) · [Abnahme](../specs/umsetzung.md#gemeinsame-abnahme)

## Umfang und Prüfung

Reine Rechentests und bedienbare Komponenten mit lokalen Beispielen. Das Ergebnis beschreibt eine Absicht. Bestehende Review- und Freigabewege bleiben zuständig.

Beispielaufruf aus dem Projektordner mit `node .scratch/agent-driven-interactions/specs/mcp/quick.mjs matrix`. Die Beispiele ergänzen die Produkt- und Negativtests.

## Abnahmekriterien

- [x] Gewichtete Summe geteilt durch die Summe der Gewichte. Bei den Beispielgewichten 2, 4, 3 ergibt der Pilot 35/9. Nur die Anzeige rundet auf zwei Stellen. Bei Gleichstand bleibt die Eingabereihenfolge erhalten.
- [x] Alle Gewichte null, ungleiche Vektorlängen, unbekannte IDs und Werte außerhalb 0–5 scheitern. Ein einzelnes Nullgewicht ist erlaubt. Neusortierung setzt und ändert keine Auswahl.
- [x] matrix liefert variantId und genau ein Gewicht je Kriterien-ID. Der Nutzer darf ausdrücklich eine niedriger bewertete Alternative wählen. Die Vorschau zeigt seine Wahl.
- [x] batch gibt pro angebotener ID genau einmal accept, defer oder reject zurück. Ein fehlender oder doppelter Eintrag verhindert den Versand. Eine Änderung der Anzeige-Reihenfolge ändert keine Zuordnung. Kein Eintrag schreibt Dateien.

## Comments

**2026-12-21, Übergabe (implement-feature):** Kriterien geprüft, Ticket in der Prüfspalte. Belege: 1 `matrixRanking` in `quick/compose-matrix.ts`, `tests/unit/shared/interactions/quick/matrix.test.ts` (Pilot 35/9, stabile Reihenfolge bei Gleichstand), Rundung nur in der Anzeige (`matrix-view.ts`, `review-view.node.test.ts`); 2 Gewichte alle null, ungleiche Längen, Werte außerhalb 0–5 und unbekannte IDs abgewiesen, einzelnes Nullgewicht erlaubt, Neusortierung ändert keine Wahl (`matrix.test.ts`, `ReviewBlocks.test.ts`, `quick-review.test.ts`); 3 variantId und genau ein Gewicht je Kriterium, niedriger bewertete Wahl erlaubt und in der Vorschau (`matrix.test.ts`, `ReviewBlocks.test.ts`); 4 `quick/batch.ts`, `batch.test.ts` (genau ein Urteil je ID, fehlend oder doppelt sperrt, Anzeigereihenfolge ändert keine Zuordnung). „Kein Eintrag schreibt Dateien“ ist nur mittelbar belegt: der Typ liegt in `src/shared` ohne Node-Module (ESLint-Regel), ein Feld `files` ist `unknown_field`. Keine Kriterien offen. Endstand auf feature/agent-driven-interactions (9e84d00a5): npm run check — Tests 25473 grün, Typecheck/Lint grün, Einstiegsbudget nach Fix 948945 von 960203 Bytes; npm run quality grün (dead-code, Zyklen, Grenzen, Duplikate, Komplexität/CRAP mit frischer Coverage); E2E fake parallel bis auf Zwischenablage-Fälle grün (Windows-Zwischenablage auf dem Rechner gesperrt, Get-Clipboard scheitert ebenfalls; im Lauf davor grün), Lastfälle einzeln grün, E2E real 32/32.
