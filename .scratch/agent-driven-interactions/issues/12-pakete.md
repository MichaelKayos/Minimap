---
stage: verify
---

# 12: Arbeitsbereich und Veröffentlichungsprüfung bereitstellen

**What to build:** Überführe lokale Pakete in eine geprüfte, unveränderliche Fassung. Nutze für die Inhaltsprüfung die Regeln aus 26 und 27. Automatisiere Fremdpfad- und Fehlerfälle.

**Type:** task

**Blocked by:** 09, 10, 26, 27

**Status:** needs-triage

Plan: [Q30, Q62–64, Q81](../specs/entscheidungen.md) · [Auftrag 12](../specs/uebergabe.md#auftrag-12) · [Rechte und Isolation](../specs/sicherheit.md) · [Abnahme](../specs/umsetzung.md#gemeinsame-abnahme)

## Abnahmekriterien

- [x] Inline und isoliertes Paket liefern dieselbe Darstellung. Pfadausbrüche und fremde Ressourcen werden abgelehnt.
- [ ] Ein Testlauf prüft Antwortweg, Fehler, Ressourcen und mehrere Breiten. Funktions- und Sicherheitsfehler sperren die Veröffentlichung.
- [ ] Entwurf zeigt Fortschritt und Gestaltungshinweise. Die bisherige Version bleibt bis zum erfolgreichen Wechsel bedienbar.
- [ ] Die Vorschau meldet Zyklen, ungültige Sprünge, unerreichbare Pflichtaufgaben und widersprüchliche Bewertung. Ausgelassene Prüfungen sind als solche sichtbar.

## Comments

**2026-12-21, Übergabe (implement-feature):** Kriterien geprüft, Ticket in der Prüfspalte. Kriterium 1: gleicher Stand für Inline und Paket (`tests/unit/main/adapters/node-files/interaction-package-drafts.test.ts:34`, `tests/unit/main/interaction-mcp/publication.test.ts:117`), Pfadausbruch und fremde Ressource gesperrt (`src/shared/interactions/package-resources.ts:123`, `tests/unit/shared/interactions/package-resources.test.ts:27`, `:57`, `publication.test.ts:77`). Offen nach Nutzerentscheidung vom 21.12. (Gesamtreview B3/B5): Kriterium 2 (kein versteckter Testlauf, `render` immer `skipped` in `src/main/interaction-mcp/publication.ts`), Kriterium 3 (keine Entwurfsvorschau) und Kriterium 4 (`model` immer `not_applicable`, `model-check.ts`); alle drei übernimmt Folgeticket [64](64-pruflauf-eigene-seiten.md). Endstand auf feature/agent-driven-interactions (9e84d00a5): npm run check — Tests 25473 grün, Typecheck/Lint grün, Einstiegsbudget nach Fix 948945 von 960203 Bytes; npm run quality grün (dead-code, Zyklen, Grenzen, Duplikate, Komplexität/CRAP mit frischer Coverage); E2E fake parallel bis auf Zwischenablage-Fälle grün (Windows-Zwischenablage auf dem Rechner gesperrt, Get-Clipboard scheitert ebenfalls; im Lauf davor grün), Lastfälle einzeln grün, E2E real 32/32.
