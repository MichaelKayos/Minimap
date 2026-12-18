# 21: Agent Inbox für explizite Übergaben nutzen

**What to build:** Binde die Übergabe an einen explizit gewählten Empfänger über Agent Inbox. Prüfe Abbruch, ausstehende Zustellung und Rechtewechsel mit zwei Principals.

**Type:** task

**Blocked by:** 19

**Status:** needs-triage

Plan: [Q29, Q36, Q81](../specs/entscheidungen.md) · [Auftrag 21](../specs/uebergabe.md#auftrag-21) · [Systemgrenzen](../specs/architektur.md) · [Abnahme](../specs/umsetzung.md#gemeinsame-abnahme)

## Abnahmekriterien

- [ ] Vorschau nennt Ziel, Fassung, Rechte und offene Zustellungen. Abbruch ändert nichts.
- [ ] Nach Übergabe empfängt nur der gewählte Principal neue Antworten. Der bisherige Zugang kann keine Entscheidung übernehmen.
- [ ] Ein Test belegt getrennte Rechte bei zwei parallelen Agenten.

## Comments
