---
stage: verify
---

# 53: Architekturentscheidungen begründen

**What to build:** Zeige Architekturvarianten mit Konsequenzen, Begründung und optionaler Wiedervorlage. Binde den geprüften ADR-Entwurf an das aktuelle Modell.

**Type:** task

**Blocked by:** 38, 42, 49

**Status:** needs-triage

Plan: [E11, Q85](../specs/entscheidungen.md) · [Fachregeln](../specs/komponenten.md) · [Auftrag 53](../specs/uebergabe.md#auftrag-53) · [Prüfwege](../prototype/auswahlseiten/index.html#adr) · [Abnahme](../specs/umsetzung.md#gemeinsame-abnahme)

## Umfang und Prüfung

Referenz mit `node .scratch/agent-driven-interactions/specs/mcp/quick.mjs adr` aus dem Projektordner. Die Produktprüfung nutzt lokale Fixtures und Test-Provider. Keine Importe aus .scratch im Produktcode. Registriere den Typ mit Eingabeschema, Antwortvertrag und Fehlerfällen für get_docs.

## Abnahmekriterien

- [x] Ohne Alternative oder nichtleere Begründung gibt es keine Abgabe. Eine geänderte Reihenfolge erhält die gewählte ID.
- [x] Vorschau nennt Nachteil und Modellstand. Der Rückweg liefert optionId, reason und revisit.
- [x] Abbruch und veraltete Referenz schreiben keine Datei. Nur die separate Übernahme aus 38 darf den ADR im Testprojekt speichern.

## Comments

**2026-12-21, Übergabe (implement-feature):** Kriterien geprüft, Ticket in der Prüfspalte. Belege: 1 `tests/unit/shared/interactions/quick/adr.test.ts:91`, `:100`, `:119`, `tests/unit/main/interaction-frame/quick-adr.test.ts:75`. 2 `tests/unit/main/interaction-frame/adr-adoption.test.ts:82`, `:93`, `tests/unit/renderer/src/interactions/adr-view.node.test.ts:34`. 3 Abbruch und veraltete Referenz schreiben nichts, nur die Übernahme aus 38 schreibt (`adr-adoption.test.ts:112-176`, `AdrBlock.test.ts:65`, `:83`). Endstand auf feature/agent-driven-interactions (9e84d00a5): npm run check — Tests 25473 grün, Typecheck/Lint grün, Einstiegsbudget nach Fix 948945 von 960203 Bytes; npm run quality grün (dead-code, Zyklen, Grenzen, Duplikate, Komplexität/CRAP mit frischer Coverage); E2E fake parallel bis auf Zwischenablage-Fälle grün (Windows-Zwischenablage auf dem Rechner gesperrt, Get-Clipboard scheitert ebenfalls; im Lauf davor grün), Lastfälle einzeln grün, E2E real 32/32.
