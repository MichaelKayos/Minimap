---
stage: verify
---

# 36: Vergleich und Diff bedienbar machen

**What to build:** Baue den Vergleich für zwei Fassungen auf dem Komponentenbaum aus 11 auf. Nutze den Navigationsvergleich als Beispiel.

**Type:** task

**Blocked by:** 11

**Status:** needs-triage

Plan: [Q14, Q55, Q81](../specs/entscheidungen.md) · [Auftrag 36](../specs/uebergabe.md#auftrag-36) · [Bedienkonzept](../specs/bedienung.md) · [Abnahme](../specs/umsetzung.md#gemeinsame-abnahme)

## Abnahmekriterien

- [x] Ausrichtung, Größenverhältnis, Synchronisierung, Ausblenden und Vollbild funktionieren auch per Tastatur.
- [x] Der Vergleich hebt geänderte Inhalte hervor. Ein Diff bleibt ohne Farbinformation lesbar.
- [x] Bei schmaler Breite gibt es keine wirkungslose Umschaltung. Layoutwechsel erhält Auswahl und Fokus.

## Comments

**2026-12-21, Übergabe (implement-feature):** Kriterien geprüft, Ticket in der Prüfspalte. Belege: 1 `CompareTools.vue` und `CompareField.vue`, `CompareField.test.ts` („bedient Ausrichtung, Aufteilung, gleiches Rollen, Ausblenden und Vollbild per Tastatur“, Esc und Fokusrückkehr); die Lücke aus dem Review (36/1 Tastatur) ist auf Komponentenebene geschlossen, happy-dom löst native Tastenwirkungen nicht selbst aus, ein Test im echten Browser fehlt; 2 Markierung geänderter Inhalte (`compare-view.ts`, `ComparePanes.vue`, `compare-view.node.test.ts`), Diff mit ＋/− statt nur Farbe (`CompareField.test.ts`); 3 keine wirkungslose Umschaltung bei schmaler Breite, Auswahl und Fokus bleiben beim Layoutwechsel (`CompareField.test.ts`, `compare-view.node.test.ts`). Keine Kriterien offen. Endstand auf feature/agent-driven-interactions (9e84d00a5): npm run check — Tests 25473 grün, Typecheck/Lint grün, Einstiegsbudget nach Fix 948945 von 960203 Bytes; npm run quality grün (dead-code, Zyklen, Grenzen, Duplikate, Komplexität/CRAP mit frischer Coverage); E2E fake parallel bis auf Zwischenablage-Fälle grün (Windows-Zwischenablage auf dem Rechner gesperrt, Get-Clipboard scheitert ebenfalls; im Lauf davor grün), Lastfälle einzeln grün, E2E real 32/32.
