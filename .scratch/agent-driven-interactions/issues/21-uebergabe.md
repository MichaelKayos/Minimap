---
stage: verify
---

# 21: Agent Inbox für explizite Übergaben nutzen

**What to build:** Binde die Übergabe an einen explizit gewählten Empfänger über Agent Inbox. Prüfe Abbruch, ausstehende Zustellung und Rechtewechsel mit zwei Principals.

**Type:** task

**Blocked by:** 19

**Status:** needs-triage

Plan: [Q29, Q36, Q81](../specs/entscheidungen.md) · [Auftrag 21](../specs/uebergabe.md#auftrag-21) · [Systemgrenzen](../specs/architektur.md) · [Abnahme](../specs/umsetzung.md#gemeinsame-abnahme)

## Abnahmekriterien

- [x] Vorschau nennt Ziel, Fassung, Rechte und offene Zustellungen. Abbruch ändert nichts.
- [x] Nach Übergabe empfängt nur der gewählte Principal neue Antworten. Der bisherige Zugang kann keine Entscheidung übernehmen.
- [x] Ein Test belegt getrennte Rechte bei zwei parallelen Agenten.

## Comments

**2026-12-21, Übergabe (implement-feature):** Kriterien geprüft, Ticket in der Prüfspalte. Belege: K1 `tests/unit/main/interaction-frame/handover.test.ts:92/116/139` und `InteractionHandover.test.ts:52/89` (Abbrechen sendet nichts); K2 `handover.test.ts:123/154`, `handover-principals.test.ts:54` (der bisherige Principal liest und empfängt nichts mehr); K3 `handover-principals.test.ts:54/92` mit zwei parallelen Agenten, Zuordnung übersteht einen Neustart. Entscheidungen: `interaction-handover.confirm` verlangt die Version der Vorschau als Pflichtfeld; eine Übergabe gilt nur für diese Revision. Offene Zustellungen gehen nur mit ausdrücklicher Mitnahme mit. Die Nachricht `handoff` wird über die Agent Inbox zugestellt; scheitert sie, bleibt die Übergabe und das Scheitern steht als Wort (`handover.test.ts:166`). Endstand siehe unten.

Endstand auf feature/agent-driven-interactions (9e84d00a5): npm run check — Tests 25473 grün, Typecheck/Lint grün, Einstiegsbudget nach Fix 948945 von 960203 Bytes; npm run quality grün (dead-code, Zyklen, Grenzen, Duplikate, Komplexität/CRAP mit frischer Coverage); E2E fake parallel bis auf Zwischenablage-Fälle grün (Windows-Zwischenablage auf dem Rechner gesperrt, Get-Clipboard scheitert ebenfalls; im Lauf davor grün), Lastfälle einzeln grün, E2E real 32/32.
