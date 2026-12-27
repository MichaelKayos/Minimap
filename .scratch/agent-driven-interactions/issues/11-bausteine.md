---
stage: verify
---

# 11: Quick und Compose mit lokalen Bausteinen rendern

**What to build:** Rendere Quick und den Compose-Grundbaum mit Auswahl, Schritten, Ranking und Slider. Versionierte Ressourcen und Theme aus dem lokalen Katalog liefern.

**Type:** task

**Blocked by:** 07, 10

**Status:** needs-triage

Plan: [Q14–16, Q61, Q65, Q81](../specs/entscheidungen.md) · [Auftrag 11](../specs/uebergabe.md#auftrag-11) · [Bedienkonzept](../specs/bedienung.md) · [Abnahme](../specs/umsetzung.md#gemeinsame-abnahme)

## Abnahmekriterien

- [x] Auswahl, Ranking, Slider und Schritte sind tastaturbedienbar und teilen den Rückweg mit Custom.
- [ ] Lokale Bibliotheksversionen, Theme und Viewport sind abrufbar. Größen- und Themewechsel erreichen die Seite.
- [x] Gruppierte Eingaben lösen durch Auswahl allein weder Versand noch Navigation aus.
- [x] Komponenten verwenden die Minimap-Tokens. Ein Test belegt den Wechsel von Sprache, Theme und Kachelbreite ohne Verlust von Antwort oder Fokus. Abweichende Gestaltung einer Custom-Seite verändert den App-Rahmen nicht.

## Comments

**2026-12-21, Übergabe (implement-feature):** Kriterien geprüft, Ticket in der Prüfspalte. Belege: (1) Tastatur: Ranking mit Alt+Pfeil, Slider mit Pos1, Schritte mit Weiter/Zurück in `tests/unit/renderer/src/components/interactions/ComposeBlock.test.ts`, Ziffern und Strg+Enter über den Rückweg des Rahmens in `QuickChoice.test.ts`. (3) Auswahl allein sendet und navigiert nicht: `QuickChoice.test.ts` („kein Versand, keine Navigation“), `ComposeBlock.test.ts` („sendet nie“, Schritte „ohne Versand“). (4) Tokens per Lint `tests/lint/gestaltung.test.ts`; Wechsel von Sprache, Theme und Kachelbreite ohne Verlust in `ComposeBlock.test.ts` und `QuickChoice.test.ts`; Custom-Seite mit eigener Gestaltung lässt den Rahmen unverändert in `tests/unit/main/interaction-frame/custom-style.test.ts`. Offen: Kriterium 2 nicht gebaut: Die Gast-Brücke bietet weder `context()` noch Ereignisse für Theme und Viewport, das Theme des Gastes ist fest, und kein Katalog-Host liefert Bibliotheksversionen (B2); weiter in Folgeticket 65 (`65-theme-viewport-bibliotheken.md`). Endstand auf feature/agent-driven-interactions (9e84d00a5): npm run check — Tests 25473 grün, Typecheck/Lint grün, Einstiegsbudget nach Fix 948945 von 960203 Bytes; npm run quality grün (dead-code, Zyklen, Grenzen, Duplikate, Komplexität/CRAP mit frischer Coverage); E2E fake parallel bis auf Zwischenablage-Fälle grün (Windows-Zwischenablage auf dem Rechner gesperrt, Get-Clipboard scheitert ebenfalls; im Lauf davor grün), Lastfälle einzeln grün, E2E real 32/32.
